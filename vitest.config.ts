import { defineConfig } from "vitest/config";

// Separate from vite.config.ts, whose `root: "web"` is for the UI and would hide the tests.
export default defineConfig({
  test: { include: ["test/**/*.test.ts"], testTimeout: 30_000 },
});
