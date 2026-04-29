# ADR 004 — Background Jobs with BullMQ and Redis

**Status:** Accepted

---

## Context

Planr has several operations that must not block the HTTP request/response cycle:

- Sending transactional emails (Resend) — e.g., issue assignment notifications, invite emails
- Dispatching outbound webhooks to external systems
- Running AI tasks via the Claude API (summarise issue, suggest priority, generate release notes)
- Processing file attachments (virus scan, thumbnail generation)
- Sending in-app notification fan-outs when an issue is updated

Options evaluated:

| Option                                   | Reason not chosen                                                                            |
| ---------------------------------------- | -------------------------------------------------------------------------------------------- |
| `setTimeout` / `setImmediate` in-process | No persistence; jobs lost on process crash or restart                                        |
| Database polling (custom job table)      | Adds polling load to Postgres; delays measured in seconds                                    |
| AWS SQS / Google Pub-Sub                 | Adds cloud vendor dependency to local dev; overkill for self-hostable app                    |
| BullMQ + Redis                           | Battle-tested in Node.js ecosystem, runs locally in Docker, automatic retries, job dashboard |

---

## Decision

We will use **BullMQ** backed by **Redis** for all background job processing.

BullMQ queues are defined in `apps/api/src/jobs/queues/`. Each domain has its own queue (e.g., `email`, `webhook`, `ai`, `notifications`). Workers are co-located in the same NestJS process during development but can be extracted to separate worker processes for scaling.

**Retry strategy:** All jobs are configured with exponential backoff:

```
attempts: 5
backoff: { type: 'exponential', delay: 2000 }
```

This handles transient failures (Resend API blip, Claude API rate limit) without manual intervention.

**Monitoring:** Bull Board is mounted at `/admin/queues` (protected by an admin guard) for local and production queue inspection. This provides a UI to view pending, active, completed, and failed jobs without SSH access.

**Redis instance:** The same Redis instance is shared by BullMQ and any future caching layer. Separate Redis databases (db 0 for cache, db 1 for queues) prevent key collisions.

---

## Consequences

**Positive:**

- HTTP responses return immediately; background work is decoupled from user-facing latency
- Jobs survive process restarts — Redis persists queue state
- Exponential backoff handles transient failures automatically without waking a developer
- Bull Board gives operational visibility without custom tooling
- BullMQ supports job prioritisation, rate limiting, and delayed jobs out of the box

**Negative:**

- Redis is an additional infrastructure dependency (Docker service locally, managed instance in production)
- Job failure debugging requires checking Bull Board or Redis directly — errors are not surfaced in the main application log unless explicitly forwarded
- Long-running AI jobs (Claude API calls) hold a worker slot; worker concurrency must be tuned to avoid starving email/webhook queues

**Guidance:**

- Define one queue constant per domain in `apps/api/src/jobs/queues/index.ts`
- Processors live in `apps/api/src/jobs/processors/<domain>.processor.ts`
- Always emit a structured log entry (`logger.log / logger.error`) at the start and end of each job
- AI jobs should have a longer timeout configured (`jobTimeout: 120_000` ms) to account for Claude API latency
