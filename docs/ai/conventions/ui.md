# UI Conventions

Planr-specific UI rules. Read after `.agents/skills/ui-ux-pro-max/SKILL.md`.

---

## Mobile-First Layout

Every page and component must work at all three breakpoints:

| Breakpoint | Tailwind prefix | Width      | Behaviour                                          |
| ---------- | --------------- | ---------- | -------------------------------------------------- |
| Mobile     | _(none)_        | < 768px    | Full-width, no sidebar, Sheet drawers for overlays |
| Tablet     | `md:`           | 768–1023px | Sidebar visible but collapsed (icon-only)          |
| Desktop    | `lg:`           | ≥ 1024px   | Sidebar expanded                                   |

**Rule:** Write mobile styles first (no prefix), then override for `md:` and `lg:`. Never write desktop-only styles without a mobile fallback.

---

## Sidebar Pattern

The workspace sidebar follows a three-tier responsive pattern (established in Task 29):

```
Mobile  → hidden aside + MobileTopBar (hamburger) + MobileSidebar (Sheet)
Tablet  → aside shown, collapsed (icon-only), auto-set on viewport < 1024px
Desktop → aside shown, expanded, user can toggle collapse
```

### Components

| Component          | File                                      | Notes                                                    |
| ------------------ | ----------------------------------------- | -------------------------------------------------------- |
| `WorkspaceSidebar` | `components/layout/workspace-sidebar.tsx` | Desktop aside — wrap with `hidden md:flex` in layout     |
| `MobileTopBar`     | same                                      | `flex md:hidden` — hamburger + workspace name            |
| `MobileSidebar`    | same                                      | Sheet drawer, controlled via `open`/`onOpenChange` props |

### Auto-collapse logic

Use the `useMediaQuery` hook (`hooks/use-media-query.ts`) — never inline `matchMedia` + `useEffect` in layout files:

```tsx
const isDesktop = useMediaQuery("(min-width: 1024px)");
useEffect(() => {
  uiActions.setSidebarCollapsed(!isDesktop);
}, [isDesktop]);
```

The hook fires only on breakpoint crossing (not every resize tick) and handles SSR safely via `typeof window !== "undefined"`.

---

## shadcn / Base UI patterns

shadcn components in this project use `@base-ui/react` (not Radix UI). Key difference:

- **No `asChild` prop** — use `render` prop instead:

  ```tsx
  // ✗ Radix pattern (won't compile)
  <TooltipTrigger asChild><Link to="..." /></TooltipTrigger>

  // ✓ Base UI pattern
  <TooltipTrigger render={<Link to="..." />}>content</TooltipTrigger>
  ```

- **`DropdownMenuLabel` requires `DropdownMenuGroup` parent** — always wrap labels:
  ```tsx
  <DropdownMenuGroup>
    <DropdownMenuLabel>Section title</DropdownMenuLabel>
  </DropdownMenuGroup>
  ```

---

## Touch targets

All interactive elements must meet minimum tap-target size:

- Minimum **44×44px** hit area (Apple HIG / WCAG)
- Use `size-11` (44px) or add `p-2` padding to smaller icons
- Sidebar nav items use `py-1.5 px-2` — sufficient with text; icon-only buttons use `size-7`+`size-8` minimum

---

## Spacing scale

Use Tailwind's 4px spacing scale only. No arbitrary values except for exact pixel matches (e.g. `w-13` for 52px collapsed sidebar — a deliberate design token, not ad-hoc).

Common sidebar/layout tokens:

| Purpose                 | Class          |
| ----------------------- | -------------- |
| Collapsed sidebar width | `w-13` (52px)  |
| Expanded sidebar width  | `w-60` (240px) |
| Top bar height          | `h-12` (48px)  |
| Nav item padding        | `px-2 py-1.5`  |

---

## Empty states

Every data-driven list must have an empty state. Pattern:

```tsx
{items.length === 0 && (
  <p className="px-2 py-3 text-sm text-muted-foreground">
    No items yet. <Link ...>Create one</Link>
  </p>
)}
```

---

## Loading states

Use `Skeleton` for content areas that take > 300ms to load. Use `Loader2` (spinning) for small inline indicators (e.g. sidebar project list). Never show a blank area with no loading indicator.

---

## CSS variable tokens

All colors via semantic tokens — never raw hex in component code:

| Purpose            | Token                                                          |
| ------------------ | -------------------------------------------------------------- |
| Sidebar background | `bg-sidebar`                                                   |
| Sidebar text       | `text-sidebar-foreground`                                      |
| Sidebar hover      | `hover:bg-sidebar-accent hover:text-sidebar-accent-foreground` |
| Active nav item    | `data-[status=active]:bg-sidebar-accent`                       |
| Muted labels       | `text-muted-foreground`                                        |
| Dividers           | `border-border` / `border-sidebar-border`                      |

Dark mode works automatically because these tokens flip in `.dark` via `index.css`.
