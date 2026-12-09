import { defineConfig } from "vitest/config";

export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  test: { include: ["client/**/*.test.tsx", "server/**/*.test.ts", "shared/**/*.test.ts"] },
});
