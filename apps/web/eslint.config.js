import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig([
  globalIgnores(["dist"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        tsconfigRootDir: __dirname,
      },
    },
  },
  {
    // Route files export `Route` (a router object, not a component) alongside
    // local component functions. TanStack Router's Vite plugin handles HMR for
    // route files — react-refresh doesn't need to.
    files: ["src/routes/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  {
    // Context files intentionally export both a Provider component and a
    // custom hook (e.g. WorkspaceProvider + useWorkspace). This is the
    // standard React context pattern — both belong in the same file.
    files: ["src/contexts/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  {
    // Column definition files for TanStack Table intentionally export both
    // inline cell-renderer components and non-component values (column arrays,
    // config constants, meta types). Vite/react-refresh does not need to handle
    // HMR for these files the same way as pure component files.
    files: ["src/components/**/*-columns.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
]);
