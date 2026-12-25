import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["vitest/**/*.spec.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov", "json-summary"],
      reportsDirectory: "./coverage",
      include: [
        "src/utils/event-attendance-csv.ts",
        "src/utils/task-kanban.ts",
        "src/lib/club/youth-union.ts",
        "src/forms/event/event-form.ts",
        "src/config/navigation-labels.ts",
        "src/utils/audit/audit-meta.ts",
      ],
      thresholds: {
        lines: 90,
        statements: 90,
        functions: 90,
        branches: 90,
      },
    },
  },
});
