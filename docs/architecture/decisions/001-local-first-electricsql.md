# ADR 001 — Local-First Sync with ElectricSQL

**Status:** Accepted

---

## Context

Planr requires real-time collaborative features: multiple users seeing issue status changes, new comments, and board updates without manually refreshing. The conventional approach is a WebSocket server with a manual pub/sub layer (e.g., Socket.io rooms keyed by workspace). This approach requires:

- Maintaining pub/sub channel registrations per connected client
- Publishing change events from every write path (or adding DB triggers)
- Re-fetching data on the client after receiving an event
- Handling reconnection, missed events, and offline states manually

We also want the app to work offline and to feel fast even on poor connections (optimistic UI).

---

## Decision

We will use **ElectricSQL** for real-time data synchronisation.

ElectricSQL sits in front of PostgreSQL and streams row-level changes to subscribed clients using a concept called "shapes." A shape is a scoped, filtered view of the database (e.g., "all issues in workspace X"). Clients subscribe to shapes and receive the initial snapshot plus all subsequent changes via a long-lived HTTP streaming connection.

On the client, synced data lives in **TanStack DB**, which stores it in IndexedDB and exposes reactive queries. Components subscribe to TanStack DB collections and re-render automatically when the underlying data changes — no manual state updates or cache invalidation.

**Shape scoping strategy:** Shapes are scoped per workspace slug. When a user navigates into a workspace, the app subscribes to shapes for that workspace's issues, projects, comments, and members. This keeps the synced dataset small and avoids syncing data the user does not have access to.

---

## Consequences

**Positive:**

- No manual pub/sub code — writing to Postgres is sufficient to propagate changes to all clients
- Offline support is built in; TanStack DB serves stale data while offline and reconciles on reconnect
- Optimistic mutations feel instant because TanStack DB updates locally before the server confirms
- Reduces backend complexity: no WebSocket server, no channel management, no missed-event handling

**Negative:**

- ElectricSQL is a relatively young project; API surface may change across versions
- Shape subscription latency adds a few hundred milliseconds on first load into a workspace
- The Electric sync service is an additional infrastructure component (runs as a Docker container locally, deployed separately in production)
- Not every data type should be synced via Electric — auth, billing, and AI endpoints remain plain REST (TanStack Query)

**Guidance:**

- Use TanStack DB + Electric for: issues, projects, sprints, comments, attachments metadata, workspace members
- Use TanStack Query for: auth operations, file upload URLs, billing, AI chat, search
