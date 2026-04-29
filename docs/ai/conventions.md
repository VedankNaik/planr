# Coding Conventions

## TypeScript

- Strict mode enabled everywhere
- No `any` — use `unknown` and narrow, or define proper types
- Shared types live in `packages/types`, never duplicated

## NestJS (apps/api)

- One module per feature domain
- Services hold business logic, controllers handle HTTP only
- Use `@nestjs/config` ConfigService for all env vars (no `process.env` directly in business logic)

## React (apps/web)

- Functional components only
- Co-locate component tests (`Component.test.tsx` next to `Component.tsx`)

## Database (packages/db)

- Schema changes via Drizzle migrations only — never raw SQL edits
- Run `pnpm db:generate` after schema change, commit the migration file

## Testing

- Write test before implementation (TDD)
- Test behavior, not implementation details
- NestJS: Jest. React: Vitest + Testing Library

## Git

- Conventional commits: `feat:`, `fix:`, `chore:`, `ci:`, `docs:`
- One logical change per commit
- Never commit `.env` files
