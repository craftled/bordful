import { defineConfig } from "vitest/config";

// Only the CI service provisions one disposable database per pool slot.
const workers = Number(process.env.BORDFUL_INT_WORKERS ?? 1);
if (!Number.isSafeInteger(workers) || workers < 1) {
  throw new Error("BORDFUL_INT_WORKERS must be a positive integer");
}

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    fileParallelism: workers > 1,
    hookTimeout: 120_000,
    include: ["tests/int/**/*.int.test.ts"],
    maxWorkers: workers,
    setupFiles: workers > 1 ? ["tests/int/worker-db.ts"] : [],
    testTimeout: 120_000,
  },
});
