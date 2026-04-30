# Drizzle ORM Conventions

## Workflow

```bash
# 1. Edit schema in packages/db/src/schema/
# 2. Generate migration
pnpm db:generate

# 3. Review generated SQL in packages/db/drizzle/
# 4. Apply to local DB
pnpm db:migrate

# 5. Explore data
pnpm db:studio
```

Always commit the generated migration files alongside the schema change.

## Schema File Layout

- One file per domain area in `packages/db/src/schema/`
- Export `$inferSelect` and `$inferInsert` types from every schema file
- snake_case column names in DB, camelCase TypeScript property names via Drizzle mapping

## Query Patterns

- Drizzle query builder only — no raw SQL strings
- `db.select().from(table).where(eq(table.id, id))` style
- Transactions: `db.transaction(async (tx) => { ... })`
- Use the relational query API (`db.query.issues.findMany({ with: { ... } })`) to avoid N+1 queries
- Select only needed columns — avoid `select *` on large tables

## Indexing Rules

- **Index every FK column** — foreign key columns are almost always used in WHERE filters; always add an index
- **Index frequently queried columns** — `workspace_id`, `project_id`, `assignee_id`, `created_at`, `state_id`
- **Composite indexes** for queries that filter on multiple columns together (e.g. `workspace_id + created_at`)
- **Partial indexes** for subsets (e.g. only unread notifications: `.where(sql\`read_at IS NULL\`)`)
- **GIN index** on tsvector columns for full-text search (issue title + description)

## Junction Tables

- Junction tables (`issue_labels`, `cycle_issues`, `module_issues`) use composite PKs — not a separate UUID `id`
- Example: `primaryKey({ columns: [table.issueId, table.labelId] })`

## Enums

- Use `pgEnum` for all categorical columns (roles, statuses, types, priorities) — never plain `text`
- Define enums at the top of the schema file, before the table that uses them

## JSON Columns

- Use `jsonb('col').$type<YourType>()` for typed JSON — never untyped `jsonb`
- Validate the shape at the application layer (Zod) before writing

## Pagination

- Use cursor-based pagination for feeds and large lists (last-seen `id` or `created_at`)
- Avoid `OFFSET` on large tables — performance degrades as offset grows
- `LIMIT/OFFSET` is acceptable only for small, bounded result sets (e.g. project states list)

## Arrays

- Use `text('col').array()` for PostgreSQL string arrays (e.g. webhook event subscriptions)
- Query with `arrayContains()` / `arrayContained()` operators
