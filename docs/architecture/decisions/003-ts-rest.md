# ADR 003 — API Contracts with ts-rest

**Status:** Accepted

---

## Context

We need type-safe communication between the NestJS backend and the React frontend. Options evaluated:

| Option              | Summary                                                                                                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **tRPC**            | Excellent type safety, but couples frontend to the NestJS RPC layer. REST semantics (methods, paths, status codes) are lost. Third-party REST clients cannot consume the API.                                 |
| **OpenAPI + Orval** | Codegen from OpenAPI spec produces client hooks. Requires keeping the spec in sync; codegen step adds friction and generated files clutter the repo.                                                          |
| **ts-rest**         | Contracts are plain TypeScript objects defining REST endpoints (method + path + body/query/response schemas). NestJS and the frontend client both import the same contract — no codegen, full REST semantics. |
| **Manual typing**   | No shared types; drift between backend and frontend is inevitable.                                                                                                                                            |

---

## Decision

We will use **ts-rest** for all API endpoints that require frontend consumption.

Contracts are defined in `packages/contracts` (created in Task 5). Each contract is a `c.router({...})` object specifying:

- HTTP method and path (proper REST — `GET /issues`, `POST /issues/:id`)
- Zod schemas for request body, query params, path params, and response bodies
- Status codes for each response variant

The NestJS backend uses `@ts-rest/nest` to bind controllers to the contract. This gives compile-time errors if a handler returns the wrong shape or forgets a status code.

The frontend uses `@ts-rest/react-query` to create a typed query client from the same contract. Every contract endpoint becomes a typed `useQuery` / `useMutation` hook automatically — no boilerplate.

---

## Consequences

**Positive:**

- Single source of truth for request/response shapes — no drift
- No code generation step — the contract is live TypeScript that both sides import
- Proper REST semantics: routes have meaningful HTTP verbs and paths, status codes are typed
- The API is consumable by non-TypeScript clients (mobile apps, third-party integrations) because it is plain REST
- NestJS adapter validates requests and responses against Zod schemas at runtime, catching integration bugs early
- Frontend gets TanStack Query hooks from the contract with zero boilerplate

**Negative:**

- All API changes require updating the contract and bumping the package — adds a coordination step
- Endpoints outside ts-rest contracts (e.g., auth callbacks handled by Better Auth, file upload streaming) need separate handling
- ts-rest is less mature than OpenAPI tooling; fewer IDE plugins

**Guidance:**

- Every new API endpoint MUST have a contract entry before the controller is written
- Zod schemas for request/response bodies live in `packages/schemas` and are imported by `packages/contracts` — do not inline schemas in the contract file
- Do not use `fetch()` directly in the frontend — always use the ts-rest query client (`api.<resource>.<endpoint>`)
- Better Auth endpoints and Electric shape sync endpoints are exempt from ts-rest contracts (they have their own typed SDKs)
