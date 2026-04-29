# ADR 006 — Local-First Client State with TanStack DB

**Status:** Accepted

---

## Context

Planr's frontend needs to display and mutate collaborative data (issues, projects, comments) with:

- **Reactivity**: UI updates instantly when another user makes a change
- **Optimistic mutations**: user actions feel instantaneous — no waiting for server round-trips
- **Offline support**: the app remains usable when the network is unavailable
- **Persistence**: data survives page refresh without a full re-fetch

Traditional approaches and their shortcomings:

| Approach                       | Problem                                                                                                     |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| TanStack Query alone           | Polling or manual WebSocket invalidation required for real-time; no offline persistence; no local mutations |
| Redux / Zustand with WebSocket | Manual synchronisation logic; complex conflict resolution; large boilerplate                                |
| SWR + server push              | Similar limitations to TanStack Query; no native offline/persistence story                                  |
| TanStack DB                    | Purpose-built for local-first; integrates with Electric for sync; reactive queries; IndexedDB persistence   |

---

## Decision

We will use **TanStack DB** as the client-side data layer for all data that ElectricSQL syncs.

TanStack DB provides:

- **Collections**: typed, in-memory stores keyed by primary key, backed by IndexedDB for persistence
- **Reactive queries**: `useQuery(collection, (q) => q.where(...))` returns live results that re-render components when data changes
- **Optimistic mutations**: write to the collection locally, Electric reconciles the server state asynchronously
- **Electric integration**: an `ElectricSyncProvider` streams shape changes from the Electric HTTP API into collections automatically

**Sync flow:**

```
Postgres write (API or migration)
    ↓
ElectricSQL sync service
    ↓ (HTTP streaming / long-poll)
TanStack DB collection (memory + IndexedDB)
    ↓ (reactive)
React components
```

**Optimistic mutation flow:**

```
User action (e.g. close issue)
    ↓
collection.update({ id, status: 'done' })   ← UI updates immediately
    ↓
API call to persist (ts-rest mutation)
    ↓
Electric streams confirmed write back
    ↓
Collection reconciles (no visible change if optimistic was correct)
```

**What goes in TanStack DB vs TanStack Query:**

| Data                        | Store                 |
| --------------------------- | --------------------- |
| Issues, projects, sprints   | TanStack DB (synced)  |
| Comments, reactions         | TanStack DB (synced)  |
| Workspace members           | TanStack DB (synced)  |
| Auth session / user profile | TanStack Query (REST) |
| File upload pre-sign URLs   | TanStack Query (REST) |
| AI chat responses           | TanStack Query (REST) |
| Billing / subscription info | TanStack Query (REST) |

---

## Consequences

**Positive:**

- Real-time collaboration works without any manual pub/sub code — Electric + TanStack DB handles it
- Optimistic mutations make the UI feel as fast as a local app
- Offline persistence via IndexedDB means the app loads data instantly on revisit, even before the sync catches up
- Reactive query model eliminates the "refetch after mutation" pattern for synced data

**Negative:**

- TanStack DB is a newer library (alpha/beta as of project start); API may have breaking changes
- IndexedDB storage quota must be managed — large workspaces with many attachments could approach browser limits
- Conflict resolution is eventually consistent (last-writer-wins at the Electric layer); complex multi-user editing (e.g., concurrent rich-text edits) requires CRDT handling at the TipTap layer, not TanStack DB
- Debugging requires browser DevTools inspection of IndexedDB, which is less ergonomic than Redux DevTools

**Guidance:**

- Define one `Collection` per synced Drizzle table in `apps/web/src/db/collections/`
- Shape subscriptions are initialised in the workspace layout route loader — not in individual components
- Always use `collection.upsert` (not `insert`) in optimistic handlers to handle race conditions gracefully
- For data that is write-only from the frontend (e.g., creating a new issue), still write to the collection optimistically — Electric will sync the confirmed server record back within milliseconds
