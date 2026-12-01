import { defineConfig } from "vitest/config";
// Two projects. `unit` is the fast check run by `npm test`. `property` talks to
// the hosted Supabase database, so each test gets a long timeout and files run
// one at a time so transactions do not compete. Tests run once (no watch mode).
export default defineConfig({
  test: {
    watch: false,
    projects: [
      {
        resolve: { tsconfigPaths: true },
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        test: {
          name: "property",
          include: ["tests/property/**/*.test.ts"],
          environment: "node",
          testTimeout: 300_000,
          hookTimeout: 120_000,
          fileParallelism: false,
        },
      },
    ],
  },
});
