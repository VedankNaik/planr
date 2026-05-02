# Activity Recording Convention

## Rule: Record activity inside the domain mutation transaction

Every write that changes domain state must record an activity row **in the same Drizzle transaction**. Activity + mutation commit together or rollback together — no orphaned mutations without a trail, no phantom activities.

```ts
// CORRECT — activity is inside the same tx
await db.transaction(async (tx) => {
  const [issue] = await tx
    .update(issues)
    .set({ status: dto.status })
    .where(eq(issues.id, dto.issueId))
    .returning();

  await activityService.record(tx, {
    workspaceId: issue.workspaceId,
    projectId: issue.projectId,
    issueId: issue.id,
    actorId: ctx.user.id,
    verb: 'issue.updated',
    objectType: 'issue',
    objectId: issue.id,
    oldValue: { status: existing.status },
    newValue: { status: issue.status },
  });
});

// WRONG — separate insert, can diverge on crash
await db.update(issues).set({ status }).where(eq(issues.id, id));
await activityService.record(db, { verb: 'issue.updated', ... }); // outside tx — not atomic
```

## ActivityService signature

`ActivityService.record` requires a Drizzle client or transaction as its first argument.
Always pass the `tx` from inside a `db.transaction()` block when the activity accompanies a mutation.
Pass the bare `db` client only for standalone activity writes that have no accompanying domain mutation (rare — e.g. a background job with no user-initiated transaction).

```ts
@Injectable()
export class ActivityService {
  async record(
    tx: PgTransaction | typeof db,
    entry: Omit<NewActivity, "id" | "createdAt">,
  ): Promise<void> {
    await tx.insert(activities).values(entry);
  }
}
```

`PgTransaction` is the type returned inside `db.transaction(async (tx) => { ... })`.
Import it from `drizzle-orm/pg-core` or infer it via `Parameters<Parameters<typeof db.transaction>[0]>[0]`.

## No ActivityBuilder needed

Unlike the other project's `InstrumentedCommandBus`, planr services own both the mutation and the activity write in the same method. There is no actor/verb split between layers. Drizzle's `NewActivity` inferred type already enforces required fields at compile time — a fluent builder adds no value here.

## Verbs

Use `object.action` format. All verbs are defined as constants in `packages/types/src/activity-verbs.ts` and exported from `@planr/types`. **Never hardcode a verb string — always use `ActivityVerb.*`.**

```ts
import { ActivityVerb } from '@planr/types';

await activityService.record(tx, {
  verb: ActivityVerb.ISSUE_UPDATED,
  ...
});
```

Add new verbs to `ActivityVerb` in `packages/types/src/activity-verbs.ts` before using them. TypeScript will error if you pass an unrecognised string.

| Action             | Constant                                     | Verb string                     |
| ------------------ | -------------------------------------------- | ------------------------------- |
| Create issue       | `ActivityVerb.ISSUE_CREATED`                 | `issue.created`                 |
| Update issue field | `ActivityVerb.ISSUE_UPDATED`                 | `issue.updated`                 |
| Delete issue       | `ActivityVerb.ISSUE_DELETED`                 | `issue.deleted`                 |
| Assign issue       | `ActivityVerb.ISSUE_ASSIGNED`                | `issue.assigned`                |
| Change status      | `ActivityVerb.ISSUE_STATUS_CHANGED`          | `issue.status_changed`          |
| Add comment        | `ActivityVerb.COMMENT_CREATED`               | `comment.created`               |
| Delete comment     | `ActivityVerb.COMMENT_DELETED`               | `comment.deleted`               |
| Create project     | `ActivityVerb.PROJECT_CREATED`               | `project.created`               |
| Archive project    | `ActivityVerb.PROJECT_ARCHIVED`              | `project.archived`              |
| Create workspace   | `ActivityVerb.WORKSPACE_CREATED`             | `workspace.created`             |
| Invite member      | `ActivityVerb.WORKSPACE_MEMBER_INVITED`      | `workspace.member_invited`      |
| Change member role | `ActivityVerb.WORKSPACE_MEMBER_ROLE_CHANGED` | `workspace.member_role_changed` |
| Remove member      | `ActivityVerb.WORKSPACE_MEMBER_REMOVED`      | `workspace.member_removed`      |

Add new verbs here as domains are implemented. Do not invent one-off strings inline — define in this table first.

## What triggers an activity write

- Any service method that mutates domain state (issues, projects, comments, workspace members)
- Bulk operations: one activity row per item (not one row for the whole batch)

## What does NOT trigger an activity write

- Auth operations (login, logout, token refresh)
- Read-only queries
- Internal background jobs that have no user actor (use `SYSTEM` actor type if needed in future)
- Notification delivery (notifications have their own table)
