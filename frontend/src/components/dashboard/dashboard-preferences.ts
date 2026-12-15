import type { ReactNode } from "react";

export type DashboardTheme = "crimson" | "ocean" | "forest" | "gold";
export type DashboardDensity = "comfortable" | "compact";
export type DashboardWidgetSize = "half" | "three-quarter" | "full";

export interface DashboardWidget {
  id: string;
  label: string;
  content: ReactNode;
}

export interface DashboardPreferences {
  order: string[];
  hidden: string[];
  sizes: Record<string, DashboardWidgetSize>;
  theme: DashboardTheme;
  density: DashboardDensity;
}

export function defaultDashboardPreferences(ids: string[]): DashboardPreferences {
  return {
    order: ids,
    hidden: [],
    sizes: {},
    theme: "crimson",
    density: "comfortable",
  };
}

export function parseDashboardPreferences(raw: string | null, ids: string[]): DashboardPreferences {
  const defaults = defaultDashboardPreferences(ids);
  if (!raw) return defaults;

  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return defaults;
    const stored = value as Partial<DashboardPreferences>;
    const validIds = new Set(ids);
    const order = Array.isArray(stored.order)
      ? [...new Set(stored.order.filter((id): id is string => typeof id === "string" && validIds.has(id)))]
      : [];
    const sizes: Record<string, DashboardWidgetSize> = {};
    if (stored.sizes && typeof stored.sizes === "object") {
      for (const [id, size] of Object.entries(stored.sizes)) {
        if (validIds.has(id) && (size === "half" || size === "three-quarter" || size === "full")) {
          sizes[id] = size;
        }
      }
    }

    return {
      order: [...order, ...ids.filter((id) => !order.includes(id))],
      hidden: Array.isArray(stored.hidden)
        ? [...new Set(stored.hidden.filter((id): id is string => typeof id === "string" && validIds.has(id)))]
        : [],
      sizes,
      theme: stored.theme === "ocean" || stored.theme === "forest" || stored.theme === "gold" ? stored.theme : "crimson",
      density: stored.density === "compact" ? "compact" : "comfortable",
    };
  } catch {
    return defaults;
  }
}
