# NestJS Conventions (Planr-specific)

> General NestJS best practices: `.agents/skills/nestjs-best-practices/rules/`
> Read relevant rules before implementing any module.

## Planr Deviations from the Skill

These rules **override** the skill where they conflict:

### No Repository Pattern

The skill recommends a repository layer (`arch-use-repository-pattern.md`). **Planr does not use it.**
Services inject and use the Drizzle `db` client directly — no TypeORM, no custom repository classes.

```ts
// Planr pattern — service uses Drizzle directly
@Injectable()
export class IssuesService {
  constructor(private readonly db: DatabaseService) {}

  async findById(id: string) {
    return this.db.query.issues.findFirst({ where: eq(issues.id, id) });
  }
}
```

### Validation via Zod, not class-validator

The skill uses `class-validator` DTOs + `ValidationPipe`. Planr uses **Zod schemas from `@planr/schemas`** via ts-rest — validation happens at the contract layer, not via decorators.

### Auth via Better Auth, not JWT guards

The skill's `security-auth-jwt.md` covers custom JWT. Planr uses **Better Auth** — session cookies, not JWTs. `AuthGuard` validates the Better Auth session, not a JWT token.

### Config via Zod, not Joi

The skill uses Joi for `ConfigModule` validation (`devops-use-config-module.md`). Planr uses **Zod** in `apps/api/src/config/env.schema.ts`.

## Planr Module Layout

Every feature = one folder:

```
feature/
  feature.module.ts
  feature.controller.ts   ← HTTP only, delegates to service
  feature.service.ts      ← all business logic, uses db directly
  feature.guard.ts        ← only if feature needs custom permission check
  feature.spec.ts         ← unit tests for service
```
