# TypeScript Conventions

- Strict mode everywhere (`strict: true` in all tsconfigs)
- No `any` — use `unknown` and narrow, or define a proper type
- Prefer `type` over `interface` for object shapes (interfaces for extension points only)
- Shared non-API types live in `packages/types` — never duplicate them
- No magic strings — repeated string literals that represent domain concepts must be constants. Define in `packages/types` and import. Examples: activity verbs (`ActivityVerb.*`), enum-like values, event names, status strings
- Zod schemas live in `packages/schemas` — infer TS types with `z.infer<>`
- API contract types come from `packages/contracts` — never hand-write request/response types for contracted endpoints
