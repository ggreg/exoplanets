import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": resolve(__dirname) } },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 120_000 },
});
