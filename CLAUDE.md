# Planr — AI Assistant Context

## What Planr Is

Planr is a full-stack collaborative project management application inspired by Linear and Plane. It supports workspaces, projects, issues, sprints, and real-time collaboration. The architecture is local-first: data syncs through ElectricSQL so the UI stays reactive without manual WebSocket plumbing, and works offline via TanStack DB + IndexedDB.

---

## Tech Stack

**Backend (`apps/api`)**

- NestJS (modular, decorators-based)
- Drizzle ORM + PostgreSQL
- Redis + BullMQ (background jobs: emails, webhooks, AI tasks)
- Better Auth (authentication + Organizations plugin)
- ts-rest (typed REST contracts, NestJS adapter)
- ElectricSQL (Postgres → client sync)
- MinIO (dev) / Cloudflare R2 (prod) for file storage
- Sentry (error tracking)
- Resend (transactional email)
- Claude API (AI features)
- nestjs-pino (structured logging — pretty in dev, JSON in prod)
- @nestjs/throttler + ioredis (rate limiting — Redis-backed, shared across instances)
- helmet (security headers)
- Zod (validation)

**Frontend (`apps/web`)**

- React 19 + Vite
- TanStack Router (file-based routing)
- TanStack Query (server state for REST-only endpoints)
- TanStack DB (local-first reactive queries, synced via Electric)
- TanStack Form (form state)
- TanStack Table (data tables)
- TanStack Virtual (virtualised lists)
- TanStack Store (UI state)
- shadcn/ui + Tailwind CSS
- TipTap (rich-text editor)
- dnd-kit (drag and drop)
- Recharts (charts/analytics)
- Sentry (error tracking)
- Zod (client-side validation)
- Playwright (E2E tests)

**Shared / Infra**

- Turborepo + pnpm workspaces (monorepo)
- Docker + Docker Compose (local dev)
- Vercel (frontend hosting) + Railway (backend/database hosting)
- TypeScript strict mode everywhere

---

## Monorepo Package Structure

```
apps/
  api/          NestJS backend — port 3000
  web/          React + Vite frontend — port 5173

packages/
  db/           Drizzle schema definitions + database client (@planr/db)
  schemas/      Zod schemas — single source of truth for validation (NEW — Task 4)
  contracts/    ts-rest API contracts binding frontend + backend (NEW — Task 5)
  types/        Shared TypeScript types not tied to the API (@planr/types)
  config/       Shared ESLint, Prettier, and TypeScript configs (@planr/config)

docs/
  ai/           CLAUDE.md and conventions.md for AI assistants
  architecture/
    decisions/  ADR files (001-*.md, 002-*.md, …)
  deployment/   Deployment guides
```

---

## Key Architectural Decisions

### Local-First via ElectricSQL

Real-time sync is handled by ElectricSQL, not manual WebSocket pub/sub. When a Postgres row changes, Electric propagates it to subscribed clients automatically. The client stores synced data in TanStack DB (backed by IndexedDB) for offline persistence and reactive queries. Sync is scoped to the user's workspace via Electric "shapes."

### ts-rest Contracts

All API endpoints are defined as ts-rest contracts in `packages/contracts`. The NestJS backend binds controllers to the contract; the frontend creates a TanStack Query-integrated client from the same contract. There is no code generation step and no RPC — it is plain REST with full type safety on both sides.

### Better Auth

Authentication is handled by Better Auth with the Organizations plugin, which maps directly to Planr workspaces. Sessions use httpOnly cookies. OAuth providers and session management are built in, eliminating the need for custom JWT logic.

---

## NestJS Backend Module Structure

Each feature domain is a self-contained NestJS module:

```
apps/api/src/
  app.module.ts           Root module
  main.ts                 Bootstrap (port 3000)

  auth/                   Better Auth integration
  workspaces/             Workspace management + WorkspaceRoleGuard
  projects/               Projects, states, project members
  issues/                 Issues (CRUD, bulk update, FTS, sub-tasks)
  comments/               Issue comments (rich text, @mentions)
  activities/             Activity feed (append-only, cursor pagination)
  cycles/                 Cycles/sprints (time-boxed, progress tracking)
  modules-feature/        Feature modules (topical groupings); named to avoid NestJS @Module collision
  saved-views/            User-owned saved filter views (project-scoped, filters validated with IssueFiltersSchema)
  files/                  File uploads via presigned URLs (MinIO dev / R2 prod); S3Client via @aws-sdk/client-s3
  webhooks/               Webhook endpoint CRUD + async delivery (WebhookDispatcherService); admin/owner only
  common/                 Guards (AuthGuard), decorators (CurrentUser), services (ActivityService, AuditLogService — see Audit Log pattern below)
  config/                 NestJS ConfigModule setup (env validation)
  health/                 Health check endpoint
  throttler/              ThrottlerRedisStorageService (ioredis adapter) + ThrottlerConfigModule

  — Planned (Tasks 18+) —
  ai/                     Claude API integrations
  jobs/                   BullMQ queue definitions + processors
  mail/                   Resend email service
```

### Module Pattern (every feature module follows this)

```
feature/
  feature.module.ts       Imports, providers, exports
  feature.controller.ts   HTTP handlers — delegates to service
  feature.service.ts      Business logic — uses Drizzle via DatabaseService
  feature.guard.ts        Auth/permission guard (if needed)
```

---

## Frontend Routing Structure (TanStack Router)

File-based routing under `apps/web/src/routes/`:

```
__root.tsx                Root layout (providers, global error boundary)
_auth/                    Auth layout (no sidebar)
  login.tsx
  register.tsx
_app/                     Authenticated app layout (sidebar + nav)
  index.tsx               Redirect to last workspace
  $workspaceSlug/
    index.tsx             Workspace home / dashboard
    projects/
      index.tsx           Projects list
      $projectId/
        index.tsx         Project board
        issues/
          $issueId.tsx    Issue detail
    settings/
      index.tsx           Workspace settings
      members.tsx
      billing.tsx
    profile.tsx
```

---

## Installed Skills

Detailed best-practice rule sets are in `.agents/skills/`. **Before implementing any code, read the SKILL.md for the relevant domain below, then read the matching convention file for Planr-specific overrides.**

> **Every session:** At the start of any implementation task, identify all relevant skills from the table below and read each SKILL.md in full before writing a single line of code. Do not rely on memory of a skill from a prior session — always re-read the current version.

### Auto-load rules

| When you are about to...                            | Read this first                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Write any service method that mutates domain state  | `docs/ai/conventions/activity.md`                                                     |
| Write any NestJS module, service, controller, guard | `.agents/skills/nestjs-best-practices/SKILL.md`                                       |
| Implement auth (Tasks 6-7)                          | `.agents/skills/better-auth-best-practices/SKILL.md`                                  |
| Implement job queues (Task 18)                      | `.agents/skills/bullmq-specialist/SKILL.md`                                           |
| Implement ElectricSQL sync (Task 21)                | `.agents/skills/electricsql/SKILL.md` + `.agents/skills/local-first/SKILL.md`         |
| Implement TanStack DB collections (Task 22)         | `.agents/skills/tanstack-db/SKILL.md`                                                 |
| Implement routing (Task 23)                         | `.agents/skills/tanstack-router/SKILL.md`                                             |
| Implement API queries / mutations (Task 24)         | `.agents/skills/tanstack-query/SKILL.md`                                              |
| Build any UI component                              | `.agents/skills/ui-ux-pro-max/SKILL.md`                                               |
| Set up design system / Tailwind (Task 26)           | `.agents/skills/tailwind-design-system/SKILL.md` + `.agents/skills/shadcn/SKILL.md`   |
| Build forms (Task 27+)                              | `.agents/skills/tanstack-form/SKILL.md`                                               |
| Build rich text editor (Task 31)                    | `.agents/skills/tiptap/SKILL.md`                                                      |
| Build data tables (Task 32)                         | `.agents/skills/tanstack-table/SKILL.md` + `.agents/skills/tanstack-virtual/SKILL.md` |
| Write E2E tests (Task 42)                           | `.agents/skills/playwright-best-practices/SKILL.md`                                   |
| Deploy (Task 44)                                    | `.agents/skills/deploy-to-vercel/SKILL.md`                                            |
| Touch Turborepo config / pipelines                  | `.agents/skills/turborepo/SKILL.md`                                                   |
| Implement debounce / throttle / auto-save           | `.agents/skills/tanstack-pacer/SKILL.md`                                              |

| Skill                         | Path                                          | Use when                                                       |
| ----------------------------- | --------------------------------------------- | -------------------------------------------------------------- |
| `nestjs-best-practices`       | `.agents/skills/nestjs-best-practices/`       | Writing any NestJS module, service, controller, guard          |
| `better-auth-best-practices`  | `.agents/skills/better-auth-best-practices/`  | Tasks 6-7: auth config, sessions, OAuth, plugins               |
| `bullmq-specialist`           | `.agents/skills/bullmq-specialist/`           | Task 18: job queues, workers, Redis                            |
| `electricsql`                 | `.agents/skills/electricsql/`                 | Task 21: Electric sync configuration                           |
| `local-first`                 | `.agents/skills/local-first/`                 | Tasks 21-22: local-first architecture patterns                 |
| `tanstack-router`             | `.agents/skills/tanstack-router/`             | Task 23: file-based routing, loaders, guards                   |
| `tanstack-query`              | `.agents/skills/tanstack-query/`              | Task 24: server state, mutations, cache invalidation           |
| `tanstack-db`                 | `.agents/skills/tanstack-db/`                 | Task 22: collections, live queries, optimistic mutations       |
| `tanstack-form`               | `.agents/skills/tanstack-form/`               | Task 27: form state, Zod validation                            |
| `tanstack-table`              | `.agents/skills/tanstack-table/`              | Task 32: list view, virtual rows, column defs                  |
| `tanstack-virtual`            | `.agents/skills/tanstack-virtual/`            | Tasks 30-32: virtualised lists, kanban columns, activity feeds |
| `tanstack-pacer`              | `.agents/skills/tanstack-pacer/`              | Debounce/throttle patterns (auto-save, search)                 |
| `tanstack-ranger`             | `.agents/skills/tanstack-ranger/`             | Range inputs (date pickers, sliders)                           |
| `shadcn`                      | `.agents/skills/shadcn/`                      | Task 26+: component usage, composition                         |
| `tailwind-design-system`      | `.agents/skills/tailwind-design-system/`      | Task 26: design tokens, CSS variables, dark mode               |
| `ui-ux-pro-max`               | `.agents/skills/ui-ux-pro-max/`               | Tasks 27-38: UI design, layout, accessibility                  |
| `tiptap`                      | `.agents/skills/tiptap/`                      | Task 31: rich text editor, extensions, @mentions               |
| `playwright-best-practices`   | `.agents/skills/playwright-best-practices/`   | Task 42: E2E tests, POM, CI config                             |
| `playwright-cli`              | `.agents/skills/playwright-cli/`              | Task 42: browser automation, test debugging                    |
| `deploy-to-vercel`            | `.agents/skills/deploy-to-vercel/`            | Task 44: frontend deployment                                   |
| `vercel-react-best-practices` | `.agents/skills/vercel-react-best-practices/` | React performance, bundle optimization                         |
| `vercel-composition-patterns` | `.agents/skills/vercel-composition-patterns/` | Component composition patterns                                 |
| `turborepo`                   | `.agents/skills/turborepo/`                   | Monorepo pipeline, caching, task config                        |

---

## Conventions

Convention files in `docs/ai/conventions/` contain **Planr-specific rules and deviations only** — not general best practices (those live in `.agents/skills/`). Read the relevant skill first, then the convention file for project-specific overrides.

> **Every session:** At the start of any implementation task, read every convention file in `docs/ai/conventions/` that is relevant to the domain you are touching. Do not rely on memory from a prior session — conventions evolve and the file is the source of truth.

| File                                               | Skill reference                       | Contains                                                                                                                                    |
| -------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| [typescript.md](docs/ai/conventions/typescript.md) | —                                     | Type sources, strict rules                                                                                                                  |
| [nestjs.md](docs/ai/conventions/nestjs.md)         | `nestjs-best-practices`               | No repo pattern, Zod not class-validator, Better Auth not JWT                                                                               |
| [drizzle.md](docs/ai/conventions/drizzle.md)       | —                                     | Schema layout, indexing, migrations, query patterns                                                                                         |
| [ts-rest.md](docs/ai/conventions/ts-rest.md)       | —                                     | Contract patterns, NestJS binding, frontend client                                                                                          |
| [tanstack.md](docs/ai/conventions/tanstack.md)     | `tanstack-router/query/db/form/table` | DB vs Query decision, route structure, store slices                                                                                         |
| testing                                            | `playwright-best-practices` skill     | File locations: unit tests next to source, E2E in `apps/web/e2e/`. Each test creates own workspace via API. Run against local Docker stack. |
| [activity.md](docs/ai/conventions/activity.md)     | —                                     | Atomic activity writes, `ActivityService.record(tx, ...)`, verb naming table                                                                |
| [code-style.md](docs/ai/conventions/code-style.md) | —                                     | Prettier, ESLint, naming                                                                                                                    |
| [git.md](docs/ai/conventions/git.md)               | —                                     | Commit format, branch naming                                                                                                                |

---

## Important Patterns

### NestJS Module Pattern

Every feature = Module + Controller + Service + (optional) Guard. Controllers handle HTTP only and delegate all logic to services. Services use the injected `DatabaseService` (Drizzle client) directly — no repository pattern.

### ts-rest Contract Binding

1. Contract defined in `packages/contracts/src/<feature>.contract.ts`
2. NestJS controller uses `@TsRestHandler(contract.<endpoint>)` decorator
3. Frontend client created with `initQueryClient(contract, { baseUrl, ... })` — returns TanStack Query hooks automatically

### TanStack DB vs TanStack Query

- **TanStack DB**: use for data that Electric syncs (issues, projects, comments, workspace members). Queries are reactive and work offline.
- **TanStack Query**: use for REST-only endpoints that do not need real-time sync (auth, file uploads, billing, AI).

### TanStack Router Loaders

Route loaders prefetch data via the ts-rest client. For non-hook loader usage, pass `queryClient` explicitly:

```ts
const result = await api.workspaces.list.fetchQuery(queryClient, [
  "workspaces",
]);
```

`initQueryClient` is the correct export from `@ts-rest/react-query` — `initTsrReactQuery` does not exist in v3.x.

### Activity Recording

Every domain mutation (issue update, comment create, member invite, etc.) must call `ActivityService.record(tx, entry)` **inside the same `db.transaction()` block** — activity and mutation commit atomically or not at all. Never call `record()` outside a transaction when it accompanies a mutation. See [docs/ai/conventions/activity.md](docs/ai/conventions/activity.md) for the full pattern, verb table, and `ActivityService` signature.

### Webhook Dispatch

When a domain mutation should trigger webhook events, inject `WebhookDispatcherService` (from `WebhooksModule`) and call:

```ts
this.webhookDispatcher.dispatch(workspaceId, "issue.created", { ...payload });
```

`dispatch()` is fire-and-forget — non-blocking. Import `WebhooksModule` in the feature module and add `WebhookDispatcherService` to the constructor. Do not await. When BullMQ is added (Task 18), the implementation inside `dispatch()` will change — call sites stay the same.

### Logging (nestjs-pino)

Inject `PinoLogger` via `@InjectPinoLogger(ClassName.name)` — never use `console.log` or NestJS's built-in `Logger`. Log structured objects, not strings:

```ts
this.logger.info({ userId, issueId }, "issue updated"); // ✅
this.logger.info(`issue ${issueId} updated`); // ✗
```

`AppModule` configures `nestjs-pino` globally. All HTTP requests are auto-logged with timing. Sensitive headers (`authorization`, `cookie`) are redacted.

### Audit Log

Call `AuditLogService.log(entry)` for security-sensitive operations: role changes, deletions, member removal, permission changes. Do **not** use it for routine domain mutations (use `ActivityService` for those).

```ts
await this.auditLogService.log({
  workspaceId,
  actorId: currentUser.id,
  action: "deleted_issue",
  resourceType: "issue",
  resourceId: issue.id,
  oldData: { title: issue.title },
  newData: null,
  ipAddress: req.socket.remoteAddress ?? null,
});
```

`audit_logs` has RLS enforced at the DB level — no UPDATE or DELETE is possible, only INSERT and SELECT. Never wrap `auditLogService.log()` inside a `db.transaction()` — it uses its own DB call and should not roll back on domain errors (the audit record should survive even if the outer transaction fails).

### Rate Limiting

Two named throttlers are registered globally via `APP_GUARD: ThrottlerGuard` in `AppModule`:

| Name      | Limit       | Applies to                                     |
| --------- | ----------- | ---------------------------------------------- |
| `default` | 100 req/min | All routes (global via APP_GUARD)              |
| `auth`    | 5 req/min   | `AuthController` only (brute-force protection) |

State is stored in Redis (`ThrottlerRedisStorageService` in `apps/api/src/throttler/`) so limits are shared across all server instances.

To override the default on a controller or handler:

```ts
@Throttle({ auth: { ttl: 60_000, limit: 5 } })   // stricter
@SkipThrottle()                                    // opt out entirely
```

Security headers are added by `helmet()` in `main.ts` (CSP, HSTS, X-Frame-Options, etc.).

### Drizzle Usage

- Schema defined in `packages/db/src/schema/`
- No raw SQL — always use Drizzle query builder
- Transactions via `db.transaction(async (tx) => { ... })`

### Environment Variables

- All env vars accessed via NestJS `ConfigService` — never `process.env` directly in business logic
- Schema-validated with Zod in `apps/api/src/config/`

---

## Working Directory Conventions

- `pnpm dev` — starts all apps via Turborepo
- `pnpm --filter @planr/api dev` — start only the API
- `pnpm --filter @planr/web dev` — start only the web app
- `pnpm db:generate` — generate Drizzle migrations (run from repo root or `packages/db`)
- `pnpm db:migrate` — apply migrations
- `pnpm db:studio` — open Drizzle Studio
- `docker-compose up -d` — start PostgreSQL, Redis, MinIO locally

---

## Things to Avoid

- Do not access `process.env` directly outside `apps/api/src/config/`
- Do not use raw `fetch()` in the frontend — always use the ts-rest query client or TanStack Query
- Do not duplicate types between `packages/types`, `packages/schemas`, and `packages/contracts` — each has a distinct role
- Do not create `packages/schemas` or `packages/contracts` until Tasks 4 and 5 respectively
- Do not add repository pattern on top of Drizzle — services use the DB client directly
- Do not use WebSockets manually for real-time — Electric handles sync

---

## Agent skills

### Issue tracker

Issues live in GitHub Issues (`VedankNaik/app-name`), accessed via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default label vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: one `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
