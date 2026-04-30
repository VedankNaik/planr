# Code Style Conventions

- Prettier handles formatting — `editor.formatOnSave` is on (see `.vscode/settings.json`)
- ESLint for lint rules — config in `packages/config/eslint/`
- No default exports in library code — named exports only (exception: React route/page components)
- Imports ordered: external → internal (`@planr/*`) → relative
- No barrel `index.ts` re-exports that import everything — only export what external consumers need
- Boolean prop names prefixed with `is`, `has`, `can`, `should`
- Event handler props named `on<Event>` (e.g. `onClose`, `onSubmit`)
- Do not commit `console.log` — use `logger.debug()` in NestJS, remove from frontend
