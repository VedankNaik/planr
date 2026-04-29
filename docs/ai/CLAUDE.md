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
  users/                  User CRUD
  workspaces/             Workspace management
  projects/               Projects within workspaces
  issues/                 Issues (tasks/tickets)
  sprints/                Sprint management
  comments/               Issue comments
  attachments/            File uploads via MinIO/R2
  notifications/          In-app + email notifications
  ai/                     Claude API integrations
  jobs/                   BullMQ queue definitions + processors
  common/                 Guards, interceptors, decorators, pipes
  config/                 NestJS ConfigModule setup (env validation)
  database/               Drizzle client provider
  storage/                MinIO/R2 abstraction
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

Route loaders prefetch data via TanStack Query. Use `ensureQueryData` in loaders so navigation is instant.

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
