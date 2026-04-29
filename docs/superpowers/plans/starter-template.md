# Starter App Template — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a flexible TypeScript monorepo template (Turborepo + pnpm) with Vite+React frontend, NestJS backend, Drizzle+Postgres DB package, shared types/config packages, Husky, ESLint+Prettier, Vitest, and GitHub Actions CI — usable as a starting point for any web app.

**Architecture:** Turborepo monorepo with two apps (`web`, `api`) and three shared packages (`config`, `types`, `db`). Tooling config lives in `packages/config` and is extended by all workspaces. No auth, no payments, no AI SDK — added per project.

**Tech Stack:** TypeScript, Vite, React, NestJS, Drizzle ORM, PostgreSQL, Vitest, ESLint, Prettier, Husky, lint-staged, Turborepo, pnpm, GitHub Actions

---

## Final Folder Structure

```
my-template/
├── apps/
│   ├── web/                    ← Vite + React + TS
│   │   ├── src/
│   │   │   ├── main.tsx
│   │   │   ├── App.tsx
│   │   │   └── App.test.tsx
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   └── api/                    ← NestJS + TS
│       ├── src/
│       │   ├── main.ts
│       │   ├── app.module.ts
│       │   ├── app.controller.ts
│       │   ├── app.controller.spec.ts
│       │   └── health/
│       │       ├── health.controller.ts
│       │       └── health.controller.spec.ts
│       ├── tsconfig.json
│       └── package.json
├── packages/
│   ├── config/                 ← shared tooling configs
│   │   ├── eslint/
│   │   │   └── index.js        ← base ESLint config
│   │   ├── prettier/
│   │   │   └── index.js        ← base Prettier config
│   │   ├── typescript/
│   │   │   ├── base.json       ← base tsconfig
│   │   │   ├── react.json      ← extends base, adds React JSX
│   │   │   └── nestjs.json     ← extends base, adds NestJS decorators
│   │   └── package.json
│   ├── types/                  ← shared TypeScript interfaces
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   └── api.ts          ← shared API contract types
│   │   └── package.json
│   └── db/                     ← Drizzle schema + client
│       ├── src/
│       │   ├── index.ts
│       │   ├── client.ts       ← Drizzle client (reads DATABASE_URL)
│       │   └── schema/
│       │       └── index.ts    ← table definitions
│       ├── drizzle.config.ts
│       └── package.json
├── .github/
│   └── workflows/
│       └── ci.yml
├── docs/
│   └── ai/
│       ├── CLAUDE.md           ← AI context placeholder
│       └── conventions.md      ← coding conventions placeholder
├── .husky/
│   ├── pre-commit              ← runs lint-staged
│   └── commit-msg              ← enforces conventional commits (optional)
├── .env.example                ← DATABASE_URL and other env vars
├── .gitignore
├── turbo.json                  ← pipeline: lint, typecheck, test, build
├── pnpm-workspace.yaml
└── package.json                ← root (private, devDeps: turbo, husky, lint-staged)
```

---

## Task 1: Initialize Root Monorepo

**Files:**

- Create: `package.json` (root)
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `.gitignore`

- [ ] **Step 1: Init git repo**

```bash
mkdir my-template && cd my-template
git init
```

- [ ] **Step 2: Create root package.json**

```json
{
  "name": "my-template",
  "version": "0.0.1",
  "private": true,
  "scripts": {
    "build": "turbo build",
    "dev": "turbo dev",
    "lint": "turbo lint",
    "typecheck": "turbo typecheck",
    "test": "turbo test",
    "format": "prettier --write \"**/*.{ts,tsx,js,json,md}\""
  },
  "devDependencies": {
    "turbo": "^2.0.0",
    "husky": "^9.0.0",
    "lint-staged": "^15.0.0",
    "prettier": "^3.0.0"
  },
  "lint-staged": {
    "**/*.{ts,tsx,js}": ["eslint --fix", "prettier --write"],
    "**/*.{json,md}": ["prettier --write"]
  },
  "engines": {
    "node": ">=20",
    "pnpm": ">=9"
  }
}
```

- [ ] **Step 3: Create pnpm-workspace.yaml**

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

This tells pnpm: every folder inside `apps/` and `packages/` is a workspace package. They can import each other by name.

- [ ] **Step 4: Create turbo.json**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "dev": {
      "persistent": true,
      "cache": false
    },
    "lint": {
      "dependsOn": ["^build"]
    },
    "typecheck": {
      "dependsOn": ["^build"]
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"]
    }
  }
}
```

`"^build"` means: build all dependencies first before running this task.

- [ ] **Step 5: Create .gitignore**

```
node_modules/
dist/
.turbo/
coverage/
.env
*.local
```

- [ ] **Step 6: Install root deps**

```bash
pnpm install
```

- [ ] **Step 7: Commit**

```bash
git add .
git commit -m "chore: init monorepo with turborepo and pnpm workspaces"
```

---

## Task 2: packages/config — Shared Tooling Configs

**Why this first:** All other packages/apps extend these configs. Must exist before they're referenced.

**Files:**

- Create: `packages/config/package.json`
- Create: `packages/config/eslint/index.js`
- Create: `packages/config/prettier/index.js`
- Create: `packages/config/typescript/base.json`
- Create: `packages/config/typescript/react.json`
- Create: `packages/config/typescript/nestjs.json`

- [ ] **Step 1: Create packages/config/package.json**

```json
{
  "name": "@my-template/config",
  "version": "0.0.1",
  "private": true,
  "exports": {
    "./eslint": "./eslint/index.js",
    "./prettier": "./prettier/index.js",
    "./typescript/base": "./typescript/base.json",
    "./typescript/react": "./typescript/react.json",
    "./typescript/nestjs": "./typescript/nestjs.json"
  },
  "devDependencies": {
    "@typescript-eslint/eslint-plugin": "^7.0.0",
    "@typescript-eslint/parser": "^7.0.0",
    "eslint": "^8.0.0"
  }
}
```

- [ ] **Step 2: Create ESLint base config**

`packages/config/eslint/index.js`:

```js
/** @type {import("eslint").Linter.Config} */
module.exports = {
  parser: "@typescript-eslint/parser",
  plugins: ["@typescript-eslint"],
  extends: ["eslint:recommended", "plugin:@typescript-eslint/recommended"],
  rules: {
    "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
    "@typescript-eslint/no-explicit-any": "warn",
  },
  ignorePatterns: ["dist/", "node_modules/"],
};
```

- [ ] **Step 3: Create Prettier base config**

`packages/config/prettier/index.js`:

```js
/** @type {import("prettier").Config} */
module.exports = {
  semi: true,
  singleQuote: true,
  trailingComma: "all",
  printWidth: 100,
  tabWidth: 2,
};
```

- [ ] **Step 4: Create base TypeScript config**

`packages/config/typescript/base.json`:

```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "compilerOptions": {
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

- [ ] **Step 5: Create React TypeScript config**

`packages/config/typescript/react.json`:

```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "extends": "./base.json",
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "noEmit": true
  }
}
```

- [ ] **Step 6: Create NestJS TypeScript config**

`packages/config/typescript/nestjs.json`:

```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "extends": "./base.json",
  "compilerOptions": {
    "target": "ES2021",
    "module": "commonjs",
    "moduleResolution": "node",
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "outDir": "./dist",
    "rootDir": "./src"
  }
}
```

`emitDecoratorMetadata` + `experimentalDecorators` are required for NestJS dependency injection to work.

- [ ] **Step 7: Install config deps**

```bash
pnpm install --filter @my-template/config
```

- [ ] **Step 8: Commit**

```bash
git add packages/config
git commit -m "chore: add shared eslint, prettier, and tsconfig packages"
```

---

## Task 3: packages/types — Shared TypeScript Types

**Files:**

- Create: `packages/types/package.json`
- Create: `packages/types/src/index.ts`
- Create: `packages/types/src/api.ts`
- Create: `packages/types/tsconfig.json`

- [ ] **Step 1: Create packages/types/package.json**

```json
{
  "name": "@my-template/types",
  "version": "0.0.1",
  "private": true,
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  },
  "devDependencies": {
    "@my-template/config": "workspace:*",
    "typescript": "^5.0.0"
  }
}
```

Using `workspace:*` means "use the local version of this package from our monorepo."

- [ ] **Step 2: Create tsconfig.json**

`packages/types/tsconfig.json`:

```json
{
  "extends": "@my-template/config/typescript/base",
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "noEmit": true,
    "rootDir": "./src"
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create shared API types**

`packages/types/src/api.ts`:

```ts
// Shared types between frontend and backend
// Add your API request/response shapes here

export interface ApiResponse<T> {
  data: T;
  message: string;
  success: boolean;
}

export interface HealthResponse {
  status: "ok";
  timestamp: string;
}
```

- [ ] **Step 4: Create index.ts**

`packages/types/src/index.ts`:

```ts
export * from "./api";
```

- [ ] **Step 5: Install and commit**

```bash
pnpm install --filter @my-template/types
git add packages/types
git commit -m "chore: add shared types package"
```

---

## Task 4: packages/db — Drizzle + Postgres

**Files:**

- Create: `packages/db/package.json`
- Create: `packages/db/tsconfig.json`
- Create: `packages/db/src/client.ts`
- Create: `packages/db/src/schema/index.ts`
- Create: `packages/db/src/index.ts`
- Create: `packages/db/drizzle.config.ts`

- [ ] **Step 1: Create packages/db/package.json**

```json
{
  "name": "@my-template/db",
  "version": "0.0.1",
  "private": true,
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:studio": "drizzle-kit studio"
  },
  "dependencies": {
    "drizzle-orm": "^0.30.0",
    "postgres": "^3.4.0"
  },
  "devDependencies": {
    "@my-template/config": "workspace:*",
    "drizzle-kit": "^0.21.0",
    "typescript": "^5.0.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

`packages/db/tsconfig.json`:

```json
{
  "extends": "@my-template/config/typescript/base",
  "compilerOptions": {
    "target": "ES2021",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "noEmit": true,
    "rootDir": "./src"
  },
  "include": ["src", "drizzle.config.ts"]
}
```

- [ ] **Step 3: Create Drizzle client**

`packages/db/src/client.ts`:

```ts
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// DATABASE_URL must be set in environment
// Format: postgresql://user:password@host:5432/dbname
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is not set");
}

const client = postgres(connectionString);

export const db = drizzle(client, { schema });
export type DbClient = typeof db;
```

- [ ] **Step 4: Create schema placeholder**

`packages/db/src/schema/index.ts`:

```ts
// Add your Drizzle table definitions here
// Example:
// import { pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
//
// export const users = pgTable('users', {
//   id: serial('id').primaryKey(),
//   email: text('email').notNull().unique(),
//   createdAt: timestamp('created_at').defaultNow().notNull(),
// });

export {};
```

- [ ] **Step 5: Create index.ts**

`packages/db/src/index.ts`:

```ts
export { db } from "./client";
export type { DbClient } from "./client";
export * from "./schema";
```

- [ ] **Step 6: Create drizzle.config.ts**

`packages/db/drizzle.config.ts`:

```ts
import type { Config } from "drizzle-kit";

export default {
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
} satisfies Config;
```

- [ ] **Step 7: Install and commit**

```bash
pnpm install --filter @my-template/db
git add packages/db
git commit -m "chore: add drizzle db package with postgres client and schema placeholder"
```

---

## Task 5: apps/api — NestJS Backend

**Files:**

- Create: `apps/api/package.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/src/main.ts`
- Create: `apps/api/src/app.module.ts`
- Create: `apps/api/src/app.controller.ts`
- Create: `apps/api/src/app.controller.spec.ts`
- Create: `apps/api/src/health/health.controller.ts`
- Create: `apps/api/src/health/health.controller.spec.ts`

- [ ] **Step 1: Create apps/api/package.json**

```json
{
  "name": "@my-template/api",
  "version": "0.0.1",
  "private": true,
  "scripts": {
    "build": "nest build",
    "dev": "nest start --watch",
    "start": "node dist/main",
    "lint": "eslint \"{src,test}/**/*.ts\"",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@nestjs/common": "^10.0.0",
    "@nestjs/config": "^3.0.0",
    "@nestjs/core": "^10.0.0",
    "@nestjs/platform-express": "^10.0.0",
    "@my-template/types": "workspace:*",
    "reflect-metadata": "^0.2.0",
    "rxjs": "^7.8.0"
  },
  "devDependencies": {
    "@my-template/config": "workspace:*",
    "@nestjs/cli": "^10.0.0",
    "@nestjs/testing": "^10.0.0",
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0",
    "vitest": "^1.0.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

`apps/api/tsconfig.json`:

```json
{
  "extends": "@my-template/config/typescript/nestjs",
  "compilerOptions": {
    "paths": {
      "@my-template/types": ["../../packages/types/src/index.ts"]
    }
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 3: Create main.ts**

`apps/api/src/main.ts`:

```ts
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: process.env.FRONTEND_URL ?? "http://localhost:5173",
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`API running on http://localhost:${port}`);
}

bootstrap();
```

- [ ] **Step 4: Create app.module.ts**

`apps/api/src/app.module.ts`:

```ts
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AppController } from "./app.controller";
import { HealthController } from "./health/health.controller";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // available in all modules without re-importing
    }),
  ],
  controllers: [AppController, HealthController],
})
export class AppModule {}
```

- [ ] **Step 5: Create app.controller.ts**

`apps/api/src/app.controller.ts`:

```ts
import { Controller, Get } from "@nestjs/common";

@Controller()
export class AppController {
  @Get()
  root(): string {
    return "API is running";
  }
}
```

- [ ] **Step 6: Write failing test for AppController**

`apps/api/src/app.controller.spec.ts`:

```ts
import { Test } from "@nestjs/testing";
import { AppController } from "./app.controller";
import { describe, it, expect, beforeEach } from "vitest";

describe("AppController", () => {
  let controller: AppController;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [AppController],
    }).compile();

    controller = module.get(AppController);
  });

  it("should return API is running", () => {
    expect(controller.root()).toBe("API is running");
  });
});
```

- [ ] **Step 7: Create health controller**

`apps/api/src/health/health.controller.ts`:

```ts
import { Controller, Get } from "@nestjs/common";
import type { HealthResponse } from "@my-template/types";

@Controller("health")
export class HealthController {
  @Get()
  check(): HealthResponse {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
    };
  }
}
```

- [ ] **Step 8: Write failing test for HealthController**

`apps/api/src/health/health.controller.spec.ts`:

```ts
import { Test } from "@nestjs/testing";
import { HealthController } from "./health.controller";
import { describe, it, expect, beforeEach } from "vitest";

describe("HealthController", () => {
  let controller: HealthController;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();

    controller = module.get(HealthController);
  });

  it("should return ok status", () => {
    const result = controller.check();
    expect(result.status).toBe("ok");
    expect(typeof result.timestamp).toBe("string");
  });
});
```

- [ ] **Step 9: Create vitest config for api**

`apps/api/vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: false,
    environment: "node",
  },
});
```

- [ ] **Step 10: Install and run tests**

```bash
pnpm install --filter @my-template/api
pnpm --filter @my-template/api test
```

Expected: 2 tests pass.

- [ ] **Step 11: Commit**

```bash
git add apps/api
git commit -m "feat: add nestjs api with health endpoint and vitest"
```

---

## Task 6: apps/web — Vite + React Frontend

**Files:**

- Create: `apps/web/package.json`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/vite.config.ts`
- Create: `apps/web/index.html`
- Create: `apps/web/src/main.tsx`
- Create: `apps/web/src/App.tsx`
- Create: `apps/web/src/App.test.tsx`

- [ ] **Step 1: Create apps/web/package.json**

```json
{
  "name": "@my-template/web",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "tsc && vite build",
    "dev": "vite",
    "lint": "eslint src",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "preview": "vite preview"
  },
  "dependencies": {
    "@my-template/types": "workspace:*",
    "react": "^18.0.0",
    "react-dom": "^18.0.0"
  },
  "devDependencies": {
    "@my-template/config": "workspace:*",
    "@testing-library/react": "^15.0.0",
    "@testing-library/user-event": "^14.0.0",
    "@types/react": "^18.0.0",
    "@types/react-dom": "^18.0.0",
    "@vitejs/plugin-react": "^4.0.0",
    "jsdom": "^24.0.0",
    "typescript": "^5.0.0",
    "vite": "^5.0.0",
    "vitest": "^1.0.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

`apps/web/tsconfig.json`:

```json
{
  "extends": "@my-template/config/typescript/react",
  "compilerOptions": {
    "paths": {
      "@my-template/types": ["../../packages/types/src/index.ts"]
    }
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 3: Create vite.config.ts**

`apps/web/vite.config.ts`:

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: [],
  },
});
```

The `proxy` block: requests to `/api/*` in dev get forwarded to NestJS on port 3000 — no CORS issues in dev.

- [ ] **Step 4: Create index.html**

`apps/web/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>App</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 5: Create main.tsx**

`apps/web/src/main.tsx`:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

- [ ] **Step 6: Write failing test for App**

`apps/web/src/App.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import App from "./App";

describe("App", () => {
  it("renders heading", () => {
    render(<App />);
    expect(screen.getByRole("heading")).toBeTruthy();
  });
});
```

- [ ] **Step 7: Create App.tsx to make test pass**

`apps/web/src/App.tsx`:

```tsx
function App() {
  return (
    <main>
      <h1>My App</h1>
    </main>
  );
}

export default App;
```

- [ ] **Step 8: Install and run tests**

```bash
pnpm install --filter @my-template/web
pnpm --filter @my-template/web test
```

Expected: 1 test passes.

- [ ] **Step 9: Commit**

```bash
git add apps/web
git commit -m "feat: add vite react frontend with vitest"
```

---

## Task 7: Husky + lint-staged

**Files:**

- Create: `.husky/pre-commit`

- [ ] **Step 1: Initialize Husky**

```bash
pnpm exec husky init
```

This creates `.husky/` folder and adds a `prepare` script to root `package.json`.

- [ ] **Step 2: Set pre-commit hook**

`.husky/pre-commit`:

```sh
pnpm exec lint-staged
```

- [ ] **Step 3: Verify lint-staged config exists in root package.json**

Should already be there from Task 1. Confirm:

```json
"lint-staged": {
  "**/*.{ts,tsx,js}": ["eslint --fix", "prettier --write"],
  "**/*.{json,md}": ["prettier --write"]
}
```

- [ ] **Step 4: Test hook**

```bash
git add .
git commit -m "chore: add husky pre-commit with lint-staged"
```

Expected: lint-staged runs on staged files before commit.

---

## Task 8: GitHub Actions CI

**Files:**

- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: Create CI workflow**

`.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  ci:
    name: Lint, Typecheck, Test, Build
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: 9

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: "pnpm"

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Lint
        run: pnpm lint

      - name: Typecheck
        run: pnpm typecheck

      - name: Test
        run: pnpm test

      - name: Build
        run: pnpm build
```

`--frozen-lockfile` ensures CI fails if `pnpm-lock.yaml` is out of sync — prevents "works on my machine" issues.

- [ ] **Step 2: Commit**

```bash
git add .github
git commit -m "ci: add github actions pipeline (lint, typecheck, test, build)"
```

---

## Task 9: Environment Config + AI Docs

**Files:**

- Create: `.env.example`
- Create: `docs/ai/CLAUDE.md`
- Create: `docs/ai/conventions.md`

- [ ] **Step 1: Create .env.example**

`.env.example`:

```env
# Database
DATABASE_URL=postgresql://postgres:password@localhost:5432/mydb

# API
PORT=3000

# Frontend (used by API for CORS)
FRONTEND_URL=http://localhost:5173
```

Copy to `.env` and fill values for local dev:

```bash
cp .env.example .env
```

- [ ] **Step 2: Create CLAUDE.md placeholder**

`docs/ai/CLAUDE.md`:

```markdown
# Project Context for AI

## What this project does

<!-- Describe the purpose of this app -->

## Tech stack

- Frontend: Vite + React + TypeScript (`apps/web`)
- Backend: NestJS + TypeScript (`apps/api`)
- Database: PostgreSQL + Drizzle ORM (`packages/db`)
- Monorepo: Turborepo + pnpm workspaces

## Key conventions

See `docs/ai/conventions.md`

## Important files

<!-- List files AI should be aware of -->

## Things to avoid

<!-- List patterns, packages, or approaches to avoid in this project -->
```

- [ ] **Step 3: Create conventions.md placeholder**

`docs/ai/conventions.md`:

```markdown
# Coding Conventions

## TypeScript

- Strict mode enabled everywhere
- No `any` — use `unknown` and narrow, or define proper types
- Shared types live in `packages/types`, never duplicated

## NestJS (apps/api)

- One module per feature domain
- Services hold business logic, controllers handle HTTP only
- Use `@nestjs/config` ConfigService for all env vars (no `process.env` directly in business logic)

## React (apps/web)

- Functional components only
- Co-locate component tests (`Component.test.tsx` next to `Component.tsx`)
- No default export for named components (exception: page-level components)

## Database (packages/db)

- Schema changes via Drizzle migrations only — never raw SQL edits
- Run `pnpm db:generate` after schema change, commit the migration file

## Testing

- Write the test before the implementation (TDD)
- Test behavior, not implementation details
- No mocking internal modules — mock at system boundaries only

## Git

- Conventional commits: `feat:`, `fix:`, `chore:`, `ci:`, `docs:`
- One logical change per commit
- Never commit `.env` files
```

- [ ] **Step 4: Commit**

```bash
git add .env.example docs/
git commit -m "docs: add env example and AI context placeholders"
```

---

## Task 10: Verify Full Pipeline

- [ ] **Step 1: Install all deps from root**

```bash
pnpm install
```

- [ ] **Step 2: Run full CI pipeline locally**

```bash
pnpm lint       # should pass (or warn, not error)
pnpm typecheck  # should pass
pnpm test       # should show 3 tests passing (2 api, 1 web)
pnpm build      # should build api and web
```

- [ ] **Step 3: Run dev servers**

In two terminals:

```bash
# Terminal 1
pnpm --filter @my-template/api dev

# Terminal 2
pnpm --filter @my-template/web dev
```

Visit `http://localhost:5173` — should see "My App" heading.
Visit `http://localhost:3000/health` — should see `{"status":"ok","timestamp":"..."}`.

- [ ] **Step 4: Final commit**

```bash
git add .
git commit -m "chore: verify full pipeline working — template complete"
```

---

## Flexibility Notes (per-project customization)

| Need                 | Add                                                                             |
| -------------------- | ------------------------------------------------------------------------------- |
| Auth                 | Install Clerk / Auth.js in `apps/web` + `apps/api`. No template changes needed. |
| Payments             | Add Stripe to `apps/api` as a NestJS module                                     |
| AI/LLM               | Install `@anthropic-ai/sdk` in `apps/api` or new `apps/worker`                  |
| Shared UI components | Add `packages/ui` with React components, import in `apps/web`                   |
| Multiple frontends   | Add `apps/admin` following same Vite pattern                                    |
| Docker               | Add `Dockerfile` per app + `docker-compose.yml` at root                         |
| Different DB         | Swap `postgres` driver in `packages/db/src/client.ts`, update drizzle dialect   |
| Remove DB entirely   | Delete `packages/db`, remove from `apps/api` deps                               |
