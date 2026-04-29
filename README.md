# web-starter

Fullstack TypeScript monorepo starter. Turborepo + pnpm workspaces.

## Stack

- **Frontend:** Vite + React (`apps/web`)
- **Backend:** NestJS (`apps/api`)
- **Database:** PostgreSQL + Drizzle ORM (`packages/db`)
- **Shared:** Types (`packages/types`), Tooling configs (`packages/config`)

## Setup

```bash
pnpm install
cp .env.example .env   # fill in DATABASE_URL
```

## Dev

```bash
pnpm dev               # starts all apps
```

Or individually:

```bash
pnpm --filter @web-starter/web dev
pnpm --filter @web-starter/api dev
```

## Commands

| Command          | Description                  |
|------------------|------------------------------|
| `pnpm dev`       | Start all apps in watch mode |
| `pnpm build`     | Build all apps               |
| `pnpm test`      | Run all tests                |
| `pnpm lint`      | Lint all packages            |
| `pnpm typecheck` | Typecheck all packages       |

## Structure

```
apps/
  web/        Vite + React frontend
  api/        NestJS backend
packages/
  config/     Shared ESLint, Prettier, TypeScript configs
  types/      Shared TypeScript types (FE + BE)
  db/         Drizzle schema and client
docs/
  ai/         AI context and conventions (fill per project)
```

## New project from this template

1. Clone and rename — update `name` in all `package.json` files
2. Fill `docs/ai/CLAUDE.md` and `docs/ai/conventions.md`
3. Add schema to `packages/db/src/schema/index.ts`
4. Run `pnpm db:generate` then `pnpm db:migrate`
