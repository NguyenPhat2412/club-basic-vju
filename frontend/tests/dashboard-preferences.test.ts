import assert from "node:assert/strict";
import test from "node:test";
import { defaultDashboardPreferences, parseDashboardPreferences } from "@/components/dashboard/dashboard-preferences";

test("dashboard preferences default to the full widget order and comfortable VJU theme", () => {
  assert.deepEqual(defaultDashboardPreferences(["welcome", "activity"]), {
    order: ["welcome", "activity"],
    hidden: [],
    sizes: {},
    theme: "crimson",
    density: "comfortable",
  });
});

test("stored dashboard preferences are sanitized and retain newly-added widgets", () => {
  const parsed = parseDashboardPreferences(
    JSON.stringify({
      order: ["activity", "removed", "activity"],
      hidden: ["welcome", "removed"],
      sizes: { activity: "half", welcome: "invalid", removed: "full" },
      theme: "ocean",
      density: "compact",
    }),
    ["welcome", "activity", "notifications"],
  );

  assert.deepEqual(parsed, {
    order: ["activity", "welcome", "notifications"],
    hidden: ["welcome"],
    sizes: { activity: "half" },
    theme: "ocean",
    density: "compact",
  });
});

test("invalid saved dashboard data falls back to defaults", () => {
  assert.deepEqual(parseDashboardPreferences("{", ["welcome"]), defaultDashboardPreferences(["welcome"]));
});
