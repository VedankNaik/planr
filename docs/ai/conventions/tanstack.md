# TanStack Conventions (Planr-specific)

> General TanStack best practices:
>
> - Router → `.agents/skills/tanstack-router/`
> - Query → `.agents/skills/tanstack-query/`
> - DB → `.agents/skills/tanstack-db/`
> - Form → `.agents/skills/tanstack-form/`
> - Table → `.agents/skills/tanstack-table/`
> - Virtual → `.agents/skills/tanstack-virtual/`
> - Pacer → `.agents/skills/tanstack-pacer/`
> - Ranger → `.agents/skills/tanstack-ranger/`

## Planr-specific Rules

### Query vs DB — When to use which

| Use TanStack DB                                                                                              | Use TanStack Query                                                     |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Issues, projects, states, labels, comments, activities, notifications, cycles, modules, members, saved_views | Auth, file uploads, audit logs, webhook configs, billing, AI responses |

Rule: if ElectricSQL syncs it → TanStack DB. REST-only → TanStack Query.

### Route Structure

```
apps/web/src/routes/
  __root.tsx
  _auth/login.tsx
  _auth/register.tsx
  _app/$workspaceSlug/index.tsx
  _app/$workspaceSlug/projects/$projectId/index.tsx
  _app/$workspaceSlug/projects/$projectId/issues/$issueId.tsx
  _app/$workspaceSlug/settings/...
```

### ts-rest + TanStack Query

Use the ts-rest query client — not plain `useQuery` — for all contracted API endpoints:

```ts
const { data } = api.issues.list.useQuery({ params: { workspaceId } });
```

### Form Validation

Always use `@planr/schemas` Zod schemas for form validation — never define schemas inline in component files. Pass the schema (or a `.pick()` of it) directly to `validators: { onChange: schema }` on `useForm()`. The `zodValidator` adapter and `validatorAdapter` option are deprecated — Zod 4 implements Standard Schema V1 natively. If a form only covers a subset of fields, use `Schema.pick({ field: true, ... })`. If the form needs a looser constraint than the API schema (e.g. allowing empty string on an optional live input), extend from `Schema.shape.field` rather than duplicating the validation logic.

To subscribe to a form value outside a `form.Field` render prop, use `useStore` from `@tanstack/react-form` — `form.useStore` no longer exists in v1.32+:

```ts
import { useStore } from "@tanstack/react-form";
const value = useStore(form.store, (s) => s.values.fieldName);
```

### Store Slices

```
apps/web/src/stores/
  ui.store.ts        → sidebar, command palette, modals
  workspace.store.ts → active workspace ID (persisted to localStorage)
  filters.store.ts   → ephemeral filter state per view
  selection.store.ts → bulk issue selection (Set of IDs)
```

### Virtual

Use TanStack Virtual for any list with 50+ potential items: issue lists, activity feeds, notification inbox.
