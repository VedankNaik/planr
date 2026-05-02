import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tanstackRouter from "@tanstack/router-plugin/vite";

// tanstackRouter MUST come before react() — it generates routeTree.gen.ts
// which the React plugin then processes during transform.
export default defineConfig({
  plugins: [tanstackRouter({ autoCodeSplitting: true }), react()],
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
  },
});
