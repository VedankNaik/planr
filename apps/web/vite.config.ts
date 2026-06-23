import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tanstackRouter from "@tanstack/router-plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { visualizer } from "rollup-plugin-visualizer";
import path from "path";

// tanstackRouter MUST come before react() — it generates routeTree.gen.ts
// which the React plugin then processes during transform.
// VitePWA MUST come last — it generates the service worker after all other
// plugins have finished transforming assets.
// sentryVitePlugin MUST come after VitePWA — uploads source maps after all
// assets are finalised. Only active when SENTRY_AUTH_TOKEN is set (CI/prod).
export default defineConfig({
  // Load .env from monorepo root (apps/web runs with CWD = apps/web/)
  envDir: path.resolve(__dirname, "../../"),
  build: {
    sourcemap: true,
  },
  plugins: [
    tanstackRouter({ autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      workbox: {
        // Precache all static assets
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest}"],
        runtimeCaching: [
          {
            // NetworkFirst for API calls — serve cached response if network
            // times out (3 s), giving offline read access to recent data.
            urlPattern: /\/api\/.*/,
            handler: "NetworkFirst",
            options: {
              cacheName: "api-cache",
              networkTimeoutSeconds: 3,
            },
          },
        ],
      },
      manifest: false, // manifest is managed via public/manifest.webmanifest
    }),
    process.env.SENTRY_AUTH_TOKEN
      ? sentryVitePlugin({
          org: process.env.SENTRY_ORG,
          project: process.env.SENTRY_PROJECT,
          authToken: process.env.SENTRY_AUTH_TOKEN,
          sourcemaps: {
            assets: "./dist/**",
          },
          release: {
            name: process.env.GIT_SHA ?? process.env.npm_package_version,
          },
          telemetry: false,
        })
      : null,
    // Bundle analysis: run `ANALYZE=true pnpm build` to generate stats.html
    process.env.ANALYZE
      ? visualizer({
          open: true,
          filename: "dist/stats.html",
          gzipSize: true,
          brotliSize: true,
        })
      : null,
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
        rewrite: (reqPath) => reqPath.replace(/^\/api/, ""),
      },
      // Route Electric sync shapes through Vite proxy so all shape requests are
      // same-origin — no CORS preflight, session cookie always sent correctly.
      "/sync": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
  },
});
