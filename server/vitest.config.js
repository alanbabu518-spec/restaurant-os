import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    setupFiles: ["./tests/setup.js"],

    // Run integration test files sequentially
    fileParallelism: false,
    maxWorkers: 1,
  },
});
