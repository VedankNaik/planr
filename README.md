# Planr

Planr is a full-stack collaborative project management app inspired by Linear and Plane. It supports workspaces, projects, issues, sprints, and real-time collaboration with a local-first architecture powered by ElectricSQL and TanStack DB.

## Prerequisites

- **Node.js 20+**
- **pnpm** (`npm install -g pnpm`)
- **Docker + Docker Compose**

## Setup

```bash
# 1. Start infrastructure (PostgreSQL, Redis, MinIO, ElectricSQL)
docker-compose up -d

# 2. Install dependencies
pnpm install

# 3. Start all apps in development mode
pnpm dev
```

Copy `.env.example` to `.env` and fill in the required values before running.

## Apps

| App        | Description                                                     | Port |
| ---------- | --------------------------------------------------------------- | ---- |
| `apps/api` | NestJS backend — REST API, BullMQ workers, Better Auth          | 3000 |
| `apps/web` | React + Vite frontend — TanStack Router, TanStack DB, shadcn/ui | 5173 |

## Packages

| Package              | Description                                                                     |
| -------------------- | ------------------------------------------------------------------------------- |
| `packages/db`        | Drizzle ORM schema definitions and database client (`@planr/db`)                |
| `packages/types`     | Shared TypeScript types used across frontend and backend (`@planr/types`)       |
| `packages/config`    | Shared ESLint, Prettier, and TypeScript configuration presets (`@planr/config`) |
| `packages/schemas`   | Zod validation schemas — single source of truth (Task 4)                        |
| `packages/contracts` | ts-rest API contracts binding NestJS and React (Task 5)                         |

## Commands

| Command            | Description                                    |
| ------------------ | ---------------------------------------------- |
| `pnpm dev`         | Start all apps in watch mode                   |
| `pnpm build`       | Build all apps and packages                    |
| `pnpm test`        | Run all tests                                  |
| `pnpm lint`        | Lint all packages                              |
| `pnpm typecheck`   | Typecheck all packages                         |
| `pnpm db:generate` | Generate Drizzle migration after schema change |
| `pnpm db:migrate`  | Apply pending migrations                       |
| `pnpm db:studio`   | Open Drizzle Studio                            |

## Filtering by app/package

```bash
pnpm --filter @planr/api dev
pnpm --filter @planr/web dev
pnpm --filter @planr/db db:studio
```

## Tech Stack

**Backend:** NestJS · Drizzle ORM · PostgreSQL · Redis · BullMQ · Better Auth · ts-rest · ElectricSQL · MinIO/R2 · Resend · Claude API · Zod · Sentry

**Frontend:** React 19 · Vite · TanStack (Router · Query · DB · Form · Table · Virtual · Store) · shadcn/ui · Tailwind CSS · TipTap · dnd-kit · Recharts · Playwright

**Infra:** Turborepo · pnpm workspaces · Docker · Vercel (web) · Railway (api + db)

## Documentation

- `docs/ai/CLAUDE.md` — full project context for AI assistants
- `docs/ai/conventions.md` — coding conventions and patterns
- `docs/architecture/decisions/` — Architecture Decision Records (ADRs)
