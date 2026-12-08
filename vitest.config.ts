import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Vercel builds run with NODE_ENV=production, which loads React's production build (no act()).
// Tests always use the development build. Set before Vitest spawns its workers.
(process.env as Record<string, string>).NODE_ENV = "test";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "tests/stubs/empty.ts") } },
  test: {
    // Some city-layout tests check thousands of shapes; give them room on slower build machines.
    testTimeout: 30_000,
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    environmentMatchGlobs: [["tests/components/**", "jsdom"], ["tests/lib/export/**", "jsdom"]],
    setupFiles: ["tests/setup.ts"],
  },
});
