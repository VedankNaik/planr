/**
 * Planr Development Seed Script
 *
 * Creates a realistic workspace with users, projects, issues, cycles, modules, and comments.
 * Run: pnpm db:seed (from repo root or packages/db)
 *
 * All seeded users use password: planr1234
 */

import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(__dirname, "../../../.env") });

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import {
  accounts,
  comments,
  cycleIssues,
  cycles,
  issueLabels,
  issues,
  labels,
  moduleIssues,
  organizationMembers,
  organizations,
  projectMembers,
  projects,
  projectModules,
  states,
  users,
  workspaceMembers,
  workspaces,
} from "./schema";

// ─── @better-auth/utils password hashing ─────────────────────────────────────
// Uses the same scrypt implementation Better Auth uses internally so seeded
// passwords work with the real login flow.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { hashPassword } = require("@better-auth/utils/password");

const client = postgres(process.env.DATABASE_URL!);
const db = drizzle(client, { schema });

// ─── Helpers ──────────────────────────────────────────────────────────────────

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function pastDate(daysAgo: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d;
}

function futureDate(daysFromNow: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d;
}

// ─── Seed Data Definitions ────────────────────────────────────────────────────

const WORKSPACE_ID = "11111111-0000-4000-8000-000000000001";
const WORKSPACE_SLUG = "acme-corp";

const USERS = [
  {
    id: "22222222-0000-4000-8000-000000000001",
    name: "Alex Rivera",
    email: "alex@acme.dev",
    role: "owner" as const,
  },
  {
    id: "22222222-0000-4000-8000-000000000002",
    name: "Jordan Lee",
    email: "jordan@acme.dev",
    role: "admin" as const,
  },
  {
    id: "22222222-0000-4000-8000-000000000003",
    name: "Morgan Chen",
    email: "morgan@acme.dev",
    role: "member" as const,
  },
  {
    id: "22222222-0000-4000-8000-000000000004",
    name: "Casey Park",
    email: "casey@acme.dev",
    role: "member" as const,
  },
] as const;

const [ALEX, JORDAN, MORGAN, CASEY] = USERS;

const PROJECTS = [
  {
    id: "33333333-0000-4000-8000-000000000001",
    name: "Web Application",
    identifier: "WEB",
    description: "Customer-facing React frontend for the Planr platform.",
  },
  {
    id: "33333333-0000-4000-8000-000000000002",
    name: "Backend API",
    identifier: "API",
    description: "NestJS backend — REST API, auth, and background jobs.",
  },
] as const;

const WEB = PROJECTS[0];
const API = PROJECTS[1];

// State configs per project — each project gets its own state rows
const STATE_TEMPLATES = [
  {
    name: "Backlog",
    color: "#94a3b8",
    type: "backlog" as const,
    position: 0,
    isDefault: true,
  },
  { name: "Todo", color: "#6366f1", type: "unstarted" as const, position: 1 },
  {
    name: "In Progress",
    color: "#f59e0b",
    type: "started" as const,
    position: 2,
  },
  {
    name: "In Review",
    color: "#8b5cf6",
    type: "started" as const,
    position: 3,
  },
  { name: "Done", color: "#22c55e", type: "completed" as const, position: 4 },
  {
    name: "Cancelled",
    color: "#ef4444",
    type: "cancelled" as const,
    position: 5,
  },
];

const LABEL_TEMPLATES = [
  { name: "Bug", color: "#ef4444" },
  { name: "Feature", color: "#6366f1" },
  { name: "Improvement", color: "#f59e0b" },
  { name: "Documentation", color: "#0ea5e9" },
  { name: "Security", color: "#dc2626" },
  { name: "Performance", color: "#16a34a" },
  { name: "Design", color: "#ec4899" },
  { name: "Tech Debt", color: "#78716c" },
];

// ─── Main Seed ────────────────────────────────────────────────────────────────

async function seed() {
  console.log("🌱 Starting seed...\n");

  // ── 1. Users + Auth accounts ────────────────────────────────────────────────
  console.log("Creating users...");
  const passwordHash = await hashPassword("planr1234");

  await db.delete(workspaces); // cascades workspace-domain tables via FK
  // BA tables are not linked to workspaces via FK — delete explicitly in FK order
  await db.delete(organizationMembers);
  await db.delete(organizations);
  await db.delete(accounts);
  await db.delete(users);

  for (const u of USERS) {
    await db
      .insert(users)
      .values({
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: true,
        createdAt: pastDate(30),
        updatedAt: pastDate(30),
      })
      .onConflictDoUpdate({
        target: users.email,
        set: { name: u.name, emailVerified: true },
      });

    // Better Auth credential account — accountId matches user id (BA convention)
    await db
      .insert(accounts)
      .values({
        accountId: u.id,
        providerId: "credential",
        userId: u.id,
        password: passwordHash,
        createdAt: pastDate(30),
        updatedAt: pastDate(30),
      })
      .onConflictDoNothing();
  }
  console.log(`  ✓ ${USERS.length} users created (password: planr1234)\n`);

  // ── 2. Workspace + Better Auth organization ─────────────────────────────────
  console.log("Creating workspace...");

  await db
    .insert(organizations)
    .values({
      id: WORKSPACE_ID,
      name: "Acme Corp",
      slug: WORKSPACE_SLUG,
      createdAt: pastDate(30),
    })
    .onConflictDoNothing();

  await db
    .insert(workspaces)
    .values({
      id: WORKSPACE_ID,
      name: "Acme Corp",
      slug: WORKSPACE_SLUG,
      accentColor: "#6366f1",
      plan: "pro",
      createdAt: pastDate(30),
    })
    .onConflictDoNothing();

  for (const u of USERS) {
    // BA organization member
    await db
      .insert(organizationMembers)
      .values({
        organizationId: WORKSPACE_ID,
        userId: u.id,
        role: u.role,
        createdAt: pastDate(28),
      })
      .onConflictDoNothing();

    // Our domain workspace member
    await db
      .insert(workspaceMembers)
      .values({
        workspaceId: WORKSPACE_ID,
        userId: u.id,
        role: u.role,
        joinedAt: pastDate(28),
      })
      .onConflictDoNothing();
  }
  console.log("  ✓ Workspace 'Acme Corp' created\n");

  // ── 3. Projects, states, labels ─────────────────────────────────────────────
  console.log("Creating projects...");

  const stateIdsByProject: Record<string, Record<string, string>> = {};
  const labelIds: string[] = [];

  for (const p of PROJECTS) {
    await db
      .insert(projects)
      .values({
        id: p.id,
        workspaceId: WORKSPACE_ID,
        name: p.name,
        identifier: p.identifier,
        description: p.description,
        status: "active",
        createdAt: pastDate(25),
        updatedAt: pastDate(25),
      })
      .onConflictDoNothing();

    // Project members — add all workspace members
    for (const u of USERS) {
      await db
        .insert(projectMembers)
        .values({
          projectId: p.id,
          userId: u.id,
          role:
            u.role === "owner"
              ? "owner"
              : u.role === "admin"
                ? "admin"
                : "member",
          joinedAt: pastDate(25),
        })
        .onConflictDoNothing();
    }

    // States
    stateIdsByProject[p.id] = {};
    for (const s of STATE_TEMPLATES) {
      const [inserted] = await db
        .insert(states)
        .values({
          projectId: p.id,
          name: s.name,
          color: s.color,
          type: s.type,
          position: s.position,
          isDefault: s.isDefault ?? false,
        })
        .returning({ id: states.id });
      stateIdsByProject[p.id]![s.name] = inserted!.id;
    }
  }

  // Workspace-level labels
  for (const l of LABEL_TEMPLATES) {
    const [inserted] = await db
      .insert(labels)
      .values({
        workspaceId: WORKSPACE_ID,
        name: l.name,
        color: l.color,
      })
      .returning({ id: labels.id });
    labelIds.push(inserted!.id);
  }

  console.log(
    `  ✓ ${PROJECTS.length} projects, ${STATE_TEMPLATES.length * PROJECTS.length} states, ${LABEL_TEMPLATES.length} labels\n`,
  );

  // ── 4. Issues ───────────────────────────────────────────────────────────────
  console.log("Creating issues...");

  const userIds = USERS.map((u) => u.id);

  // Issue templates: [projectId, title, stateName, priority, labelNames]
  type IssueDef = [
    string,
    string,
    string,
    "urgent" | "high" | "medium" | "low" | "none",
    string[],
    number?, // daysAgo for createdAt
  ];

  const issueDefs: IssueDef[] = [
    // WEB project
    [
      WEB.id,
      "Set up Vite + React project structure",
      "Done",
      "high",
      ["Feature"],
      20,
    ],
    [
      WEB.id,
      "Configure TanStack Router with file-based routing",
      "Done",
      "high",
      ["Feature"],
      18,
    ],
    [
      WEB.id,
      "Implement authentication UI (login/register)",
      "Done",
      "urgent",
      ["Feature", "Bug"],
      16,
    ],
    [
      WEB.id,
      "Build workspace switcher component",
      "Done",
      "medium",
      ["Feature"],
      14,
    ],
    [
      WEB.id,
      "Implement kanban board with drag-and-drop",
      "In Progress",
      "high",
      ["Feature"],
      10,
    ],
    [
      WEB.id,
      "Add issue detail side panel",
      "In Progress",
      "high",
      ["Feature"],
      9,
    ],
    [
      WEB.id,
      "Implement TipTap rich text editor for descriptions",
      "In Progress",
      "medium",
      ["Feature"],
      8,
    ],
    [
      WEB.id,
      "Build filters and sorting for issue list",
      "In Review",
      "medium",
      ["Feature", "Improvement"],
      7,
    ],
    [
      WEB.id,
      "Fix keyboard navigation in command palette",
      "Todo",
      "medium",
      ["Bug"],
      5,
    ],
    [
      WEB.id,
      "Add dark mode support",
      "Todo",
      "low",
      ["Design", "Improvement"],
      4,
    ],
    [
      WEB.id,
      "Virtualise issue list for large datasets",
      "Todo",
      "high",
      ["Performance"],
      3,
    ],
    [
      WEB.id,
      "Write E2E tests for auth flow",
      "Backlog",
      "medium",
      ["Documentation"],
      2,
    ],
    [
      WEB.id,
      "Optimise bundle size — remove unused shadcn components",
      "Backlog",
      "low",
      ["Performance", "Tech Debt"],
      1,
    ],
    [
      WEB.id,
      "Accessibility audit on form components",
      "Backlog",
      "medium",
      ["Improvement"],
      1,
    ],

    // API project
    [
      API.id,
      "Bootstrap NestJS with Drizzle + PostgreSQL",
      "Done",
      "urgent",
      ["Feature"],
      22,
    ],
    [
      API.id,
      "Implement Better Auth with Organizations plugin",
      "Done",
      "urgent",
      ["Feature", "Security"],
      20,
    ],
    [
      API.id,
      "Define ts-rest contracts for all endpoints",
      "Done",
      "high",
      ["Feature"],
      18,
    ],
    [
      API.id,
      "Implement workspaces module (CRUD + members)",
      "Done",
      "high",
      ["Feature"],
      15,
    ],
    [
      API.id,
      "Implement projects module with states",
      "Done",
      "high",
      ["Feature"],
      13,
    ],
    [
      API.id,
      "Implement issues module with full-text search",
      "Done",
      "high",
      ["Feature"],
      11,
    ],
    [
      API.id,
      "Add BullMQ job queue for async tasks",
      "In Progress",
      "high",
      ["Feature"],
      8,
    ],
    [
      API.id,
      "Integrate Resend for transactional email",
      "In Progress",
      "medium",
      ["Feature"],
      7,
    ],
    [
      API.id,
      "Implement webhook delivery system",
      "In Review",
      "medium",
      ["Feature"],
      6,
    ],
    [
      API.id,
      "Add rate limiting via Redis + @nestjs/throttler",
      "Done",
      "high",
      ["Security"],
      10,
    ],
    [
      API.id,
      "Fix N+1 query in issue list endpoint",
      "Todo",
      "urgent",
      ["Bug", "Performance"],
      3,
    ],
    [
      API.id,
      "Add cursor-based pagination to activity feed",
      "Todo",
      "medium",
      ["Improvement"],
      2,
    ],
    [
      API.id,
      "Write integration tests for auth endpoints",
      "Backlog",
      "medium",
      ["Documentation"],
      1,
    ],
    [
      API.id,
      "Implement ElectricSQL sync shapes",
      "Backlog",
      "high",
      ["Feature"],
      1,
    ],
    [
      API.id,
      "Set up Sentry error tracking in production",
      "Backlog",
      "low",
      ["Improvement"],
      1,
    ],
  ];

  const labelIdsByName: Record<string, string> = {};
  for (let i = 0; i < LABEL_TEMPLATES.length; i++) {
    labelIdsByName[LABEL_TEMPLATES[i]!.name] = labelIds[i]!;
  }

  const issueIds: string[] = [];
  const issuesByProject: Record<string, string[]> = {
    [WEB.id]: [],
    [API.id]: [],
  };

  // Track sequence numbers per project
  const seqCounters: Record<string, number> = {};
  for (const p of PROJECTS) seqCounters[p.identifier] = 0;

  for (const [
    projectId,
    title,
    stateName,
    priority,
    issueLabelsNames,
    daysAgo = 5,
  ] of issueDefs) {
    const project = PROJECTS.find((p) => p.id === projectId)!;
    seqCounters[project.identifier] =
      (seqCounters[project.identifier] ?? 0) + 1;
    const sequenceId = `${project.identifier}-${seqCounters[project.identifier]!}`;
    const stateId = stateIdsByProject[projectId]![stateName]!;
    const assigneeId = randomItem([...userIds, null as unknown as string]);
    const createdBy = randomItem(userIds);

    const [inserted] = await db
      .insert(issues)
      .values({
        workspaceId: WORKSPACE_ID,
        projectId,
        sequenceId,
        title,
        stateId,
        priority,
        assigneeId: assigneeId ?? null,
        createdBy,
        position: seqCounters[project.identifier]! * 1000,
        createdAt: pastDate(daysAgo),
        updatedAt: pastDate(Math.max(0, daysAgo - 1)),
      })
      .returning({ id: issues.id });

    issueIds.push(inserted!.id);
    issuesByProject[projectId]!.push(inserted!.id);

    // Attach labels
    for (const labelName of issueLabelsNames) {
      const labelId = labelIdsByName[labelName];
      if (labelId) {
        await db
          .insert(issueLabels)
          .values({ workspaceId: WORKSPACE_ID, issueId: inserted!.id, labelId })
          .onConflictDoNothing();
      }
    }
  }

  console.log(`  ✓ ${issueDefs.length} issues created\n`);

  // ── 5. Cycles ────────────────────────────────────────────────────────────────
  console.log("Creating cycles...");

  for (const p of PROJECTS) {
    // Completed past cycle
    const [pastCycle] = await db
      .insert(cycles)
      .values({
        projectId: p.id,
        name: "Sprint 1",
        description: "Initial sprint — project setup and core infrastructure.",
        startDate: pastDate(28),
        endDate: pastDate(14),
        status: "completed",
        createdAt: pastDate(30),
      })
      .returning({ id: cycles.id });

    // Active current cycle
    const [activeCycle] = await db
      .insert(cycles)
      .values({
        projectId: p.id,
        name: "Sprint 2",
        description: "Core feature implementation.",
        startDate: pastDate(7),
        endDate: futureDate(7),
        status: "active",
        createdAt: pastDate(8),
      })
      .returning({ id: cycles.id });

    // Upcoming cycle
    await db.insert(cycles).values({
      projectId: p.id,
      name: "Sprint 3",
      description: "Polish, performance, and testing.",
      startDate: futureDate(8),
      endDate: futureDate(22),
      status: "draft",
      createdAt: pastDate(1),
    });

    // Assign issues to cycles using position-based slicing:
    const projectIssues = issuesByProject[p.id]!;

    // We don't have a direct map, so use position-based slicing:
    // first half → past cycle, second in-progress → active cycle
    const half = Math.floor(projectIssues.length / 2);
    for (const issueId of projectIssues.slice(0, half)) {
      await db
        .insert(cycleIssues)
        .values({ workspaceId: WORKSPACE_ID, cycleId: pastCycle!.id, issueId })
        .onConflictDoNothing();
    }
    for (const issueId of projectIssues.slice(half)) {
      await db
        .insert(cycleIssues)
        .values({
          workspaceId: WORKSPACE_ID,
          cycleId: activeCycle!.id,
          issueId,
        })
        .onConflictDoNothing();
    }
  }
  console.log("  ✓ 3 cycles per project (completed, active, draft)\n");

  // ── 6. Modules ───────────────────────────────────────────────────────────────
  console.log("Creating modules...");

  const moduleGroups = [
    {
      projectId: WEB.id,
      modules: [
        {
          name: "Authentication & Onboarding",
          status: "completed" as const,
          daysAgo: 20,
          issues: [0, 1, 2],
        },
        {
          name: "Issue Management",
          status: "in_progress" as const,
          daysAgo: 10,
          issues: [4, 5, 6, 7],
        },
        {
          name: "Analytics & Reporting",
          status: "backlog" as const,
          daysAgo: 2,
          issues: [12, 13],
        },
      ],
    },
    {
      projectId: API.id,
      modules: [
        {
          name: "Core Infrastructure",
          status: "completed" as const,
          daysAgo: 22,
          issues: [0, 1, 2, 3],
        },
        {
          name: "Real-time & Jobs",
          status: "in_progress" as const,
          daysAgo: 8,
          issues: [6, 7, 8],
        },
        {
          name: "Observability & Deploy",
          status: "backlog" as const,
          daysAgo: 2,
          issues: [12, 13, 14],
        },
      ],
    },
  ];

  for (const group of moduleGroups) {
    const projectIssues = issuesByProject[group.projectId]!;
    for (const m of group.modules) {
      const [mod] = await db
        .insert(projectModules)
        .values({
          projectId: group.projectId,
          name: m.name,
          status: m.status,
          startDate: pastDate(m.daysAgo + 5),
          targetDate:
            m.status === "completed" ? pastDate(m.daysAgo) : futureDate(14),
          createdAt: pastDate(m.daysAgo + 6),
        })
        .returning({ id: projectModules.id });

      for (const idx of m.issues) {
        const issueId = projectIssues[idx];
        if (issueId) {
          await db
            .insert(moduleIssues)
            .values({ workspaceId: WORKSPACE_ID, moduleId: mod!.id, issueId })
            .onConflictDoNothing();
        }
      }
    }
  }
  console.log("  ✓ 3 modules per project\n");

  // ── 7. Comments ──────────────────────────────────────────────────────────────
  console.log("Creating comments...");

  const commentData = [
    // Issue 0 (WEB-1 — project setup)
    {
      issueIdx: 0,
      userId: ALEX!.id,
      content:
        "<p>Done. Using Vite 6 with SWC for fast HMR. TypeScript strict mode enabled.</p>",
      daysAgo: 19,
    },
    {
      issueIdx: 0,
      userId: JORDAN!.id,
      content:
        "<p>LGTM — one thing to add: enable <code>isolatedModules</code> in tsconfig for faster type-checks.</p>",
      daysAgo: 19,
    },
    // Issue 4 (WEB-5 — kanban)
    {
      issueIdx: 4,
      userId: MORGAN!.id,
      content:
        "<p>Started with dnd-kit. Column drag works, card reorder almost ready.</p>",
      daysAgo: 8,
    },
    {
      issueIdx: 4,
      userId: ALEX!.id,
      content:
        "<p>Make sure we handle <strong>touch events</strong> — some users will be on iPad.</p>",
      daysAgo: 7,
    },
    {
      issueIdx: 4,
      userId: MORGAN!.id,
      content:
        "<p>dnd-kit has pointer sensor which covers touch. Added pointer + keyboard sensors both.</p>",
      daysAgo: 6,
    },
    // Issue 9 (WEB-10 — dark mode)
    {
      issueIdx: 9,
      userId: CASEY!.id,
      content:
        "<p>CSS variables approach via Tailwind + data-theme attribute on html element. Minimal JS.</p>",
      daysAgo: 3,
    },
    // API issue 4 (API-5 — N+1 fix)
    {
      issueIdx: issueDefs.findIndex(
        ([pid, t]) => pid === API.id && t.includes("N+1"),
      ),
      userId: JORDAN!.id,
      content:
        "<p>Reproducing with 50 issues. The <code>/api/workspaces/:id/issues</code> endpoint makes 1 + N state queries.</p>",
      daysAgo: 2,
    },
    {
      issueIdx: issueDefs.findIndex(
        ([pid, t]) => pid === API.id && t.includes("N+1"),
      ),
      userId: ALEX!.id,
      content:
        "<p>Fix: join states in the base query. Use Drizzle <code>with()</code> or a single select with leftJoin.</p>",
      daysAgo: 1,
    },
  ];

  let commentCount = 0;
  for (const c of commentData) {
    if (c.issueIdx >= 0 && c.issueIdx < issueIds.length) {
      await db.insert(comments).values({
        workspaceId: WORKSPACE_ID,
        issueId: issueIds[c.issueIdx]!,
        userId: c.userId,
        content: c.content,
        createdAt: pastDate(c.daysAgo),
        updatedAt: pastDate(c.daysAgo),
      });
      commentCount++;
    }
  }
  console.log(`  ✓ ${commentCount} comments\n`);

  // ── Summary ─────────────────────────────────────────────────────────────────
  console.log("────────────────────────────────────");
  console.log("✅ Seed complete!\n");
  console.log("Workspace:  Acme Corp  (slug: acme-corp)");
  console.log("Users:");
  for (const u of USERS) {
    console.log(`  ${u.email}  /  planr1234  (${u.role})`);
  }
  console.log("────────────────────────────────────");

  await client.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
