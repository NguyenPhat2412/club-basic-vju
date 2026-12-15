"use client";

import { ReactNode, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ChevronDown, ChevronUp, Eye, EyeOff, GripVertical, LayoutDashboard, RotateCcw, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  DashboardDensity,
  DashboardPreferences,
  DashboardTheme,
  DashboardWidget,
  DashboardWidgetSize,
  defaultDashboardPreferences,
  parseDashboardPreferences,
} from "./dashboard-preferences";

const THEMES: { id: DashboardTheme; label: string }[] = [
  { id: "crimson", label: "Đỏ VJU" },
  { id: "ocean", label: "Đại dương" },
  { id: "forest", label: "Rừng xanh" },
  { id: "gold", label: "Vàng đồng" },
];

const SIZES: { id: DashboardWidgetSize; label: string; className: string }[] = [
  { id: "half", label: "Nhỏ", className: "md:col-span-6" },
  { id: "three-quarter", label: "Vừa", className: "md:col-span-9" },
  { id: "full", label: "Rộng", className: "md:col-span-12" },
];

function moveWidget(order: string[], source: string, target: string): string[] {
  const next = [...order];
  const sourceIndex = next.indexOf(source);
  const targetIndex = next.indexOf(target);
  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return order;
  next.splice(sourceIndex, 1);
  next.splice(targetIndex, 0, source);
  return next;
}

const preferenceListeners = new Map<string, Set<() => void>>();

function subscribeToPreferences(storageKey: string, listener: () => void) {
  const listeners = preferenceListeners.get(storageKey) ?? new Set<() => void>();
  listeners.add(listener);
  preferenceListeners.set(storageKey, listeners);
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
    if (listeners.size === 0) preferenceListeners.delete(storageKey);
  };
}

function readPreferences(storageKey: string): string | null {
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function DashboardPersonalization({
  storageKey,
  widgets,
  toolbar,
  maxWidthClassName = "max-w-[1440px]",
}: {
  storageKey: string;
  widgets: DashboardWidget[];
  toolbar?: ReactNode;
  maxWidthClassName?: string;
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const idsKey = widgets.map(({ id }) => id).join("|");
  const ids = idsKey ? idsKey.split("|") : [];
  const subscribe = useCallback(
    (listener: () => void) => subscribeToPreferences(storageKey, listener),
    [storageKey],
  );
  const getSnapshot = useCallback(() => readPreferences(storageKey), [storageKey]);
  const storedPreferences = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const preferences = useMemo(
    () => parseDashboardPreferences(storedPreferences, idsKey ? idsKey.split("|") : []),
    [storedPreferences, idsKey],
  );

  useEffect(() => {
    try {
      window.localStorage.getItem(storageKey);
    } catch {
      toast.error("Không thể đọc cài đặt Dashboard đã lưu trên thiết bị này.");
    }
  }, [storageKey]);

  const save = (next: DashboardPreferences) => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      preferenceListeners.get(storageKey)?.forEach((listener) => listener());
    } catch {
      toast.error("Không thể lưu cài đặt Dashboard. Vui lòng kiểm tra dung lượng lưu trữ của trình duyệt.");
    }
  };

  const update = (patch: Partial<DashboardPreferences>) => save({ ...preferences, ...patch });
  const orderedWidgets = preferences.order
    .map((id) => widgets.find((widget) => widget.id === id))
    .filter((widget): widget is DashboardWidget => Boolean(widget));
  const visibleWidgets = orderedWidgets.filter((widget) => !preferences.hidden.includes(widget.id));

  const toggleWidget = (id: string) => {
    const hidden = preferences.hidden.includes(id)
      ? preferences.hidden.filter((hiddenId) => hiddenId !== id)
      : [...preferences.hidden, id];
    update({ hidden });
  };

  const reorder = (source: string, target: string) => {
    update({ order: moveWidget(preferences.order, source, target) });
    setDraggedId(null);
  };

  const resize = (id: string, size: DashboardWidgetSize) => {
    update({ sizes: { ...preferences.sizes, [id]: size } });
  };

  return (
    <div
      className="dashboard-theme flex min-h-full w-full min-w-0 max-w-full flex-1 flex-col"
      data-dashboard-theme={preferences.theme}
      data-dashboard-density={preferences.density}
    >
      {toolbar}
      <div className={`mx-auto w-full min-w-0 ${maxWidthClassName} px-4 py-5 sm:px-6`}>
        <div className="mb-4 flex justify-end">
          <Button
            type="button"
            variant={editorOpen ? "secondary" : "outline"}
            size="sm"
            aria-expanded={editorOpen}
            onClick={() => setEditorOpen((open) => !open)}
          >
            <Settings2 size={14} />
            {editorOpen ? "Đóng tùy chỉnh" : "Tùy chỉnh Dashboard"}
          </Button>
        </div>

        {editorOpen && (
          <section aria-label="Tùy chỉnh Dashboard" className="mb-5 rounded-xl border border-border bg-card p-4 shadow-2xs">
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <LayoutDashboard size={16} className="text-primary" />
                    Cá nhân hóa không gian
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Kéo thả để sắp xếp; chọn kích thước, ẩn hoặc hiện từng widget.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => save(defaultDashboardPreferences(ids))}
                >
                  <RotateCcw size={14} />
                  Khôi phục mặc định
                </Button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <fieldset>
                  <legend className="mb-2 text-xs font-semibold text-foreground">Màu chủ đạo</legend>
                  <div className="flex flex-wrap gap-2">
                    {THEMES.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        aria-pressed={preferences.theme === theme.id}
                        onClick={() => update({ theme: theme.id })}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          preferences.theme === theme.id
                            ? "border-primary bg-primary/8 text-primary"
                            : "border-border text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {theme.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="mb-2 text-xs font-semibold text-foreground">Mật độ hiển thị</legend>
                  <div className="flex gap-2">
                    {(["comfortable", "compact"] as DashboardDensity[]).map((density) => (
                      <button
                        key={density}
                        type="button"
                        aria-pressed={preferences.density === density}
                        onClick={() => update({ density })}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          preferences.density === density
                            ? "border-primary bg-primary/8 text-primary"
                            : "border-border text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {density === "compact" ? "Compact" : "Comfortable"}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {orderedWidgets.map((widget) => {
                  const hidden = preferences.hidden.includes(widget.id);
                  const currentSize = preferences.sizes[widget.id] ?? "full";
                  return (
                    <div
                      key={widget.id}
                      className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <GripVertical size={14} className="shrink-0 text-muted-foreground" />
                        <span className={`truncate text-xs font-semibold ${hidden ? "text-muted-foreground" : "text-foreground"}`}>
                          {widget.label}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {SIZES.map((size) => (
                          <button
                            key={size.id}
                            type="button"
                            aria-label={`${size.label}: ${widget.label}`}
                            aria-pressed={currentSize === size.id}
                            disabled={hidden}
                            onClick={() => resize(widget.id, size.id)}
                            className={`rounded px-2 py-1 text-[10px] font-semibold disabled:opacity-40 ${
                              currentSize === size.id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            {size.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          aria-label={hidden ? `Hiện ${widget.label}` : `Ẩn ${widget.label}`}
                          aria-pressed={!hidden}
                          onClick={() => toggleWidget(widget.id)}
                          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <div
          className={`dashboard-widget-grid grid grid-cols-1 gap-5 md:grid-cols-12 ${
            preferences.density === "compact" ? "dashboard-density-compact" : ""
          }`}
        >
          {visibleWidgets.map((widget) => {
            const size = preferences.sizes[widget.id] ?? "full";
            const sizeClass = SIZES.find((option) => option.id === size)?.className ?? "md:col-span-12";
            const orderIndex = preferences.order.indexOf(widget.id);
            return (
              <section
                key={widget.id}
                aria-label={widget.label}
                draggable={editorOpen}
                onDragStart={() => setDraggedId(widget.id)}
                onDragOver={(event) => {
                  if (editorOpen) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (draggedId) reorder(draggedId, widget.id);
                }}
                onDragEnd={() => setDraggedId(null)}
                className={`dashboard-widget min-w-0 ${sizeClass} ${
                  draggedId === widget.id ? "opacity-50" : ""
                }`}
              >
                {editorOpen && (
                  <div className="mb-2 flex items-center justify-between rounded-lg border border-dashed border-primary/30 bg-primary/5 px-2 py-1">
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold text-primary">
                      <GripVertical size={13} /> {widget.label}
                    </span>
                    <span className="flex gap-1">
                      <button
                        type="button"
                        aria-label={`Di chuyển ${widget.label} lên`}
                        disabled={orderIndex <= 0}
                        onClick={() => {
                          const previous = preferences.order[orderIndex - 1];
                          if (previous) reorder(widget.id, previous);
                        }}
                        className="rounded p-1 text-primary hover:bg-primary/10 disabled:opacity-40"
                      >
                        <ChevronUp size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Di chuyển ${widget.label} xuống`}
                        disabled={orderIndex >= preferences.order.length - 1}
                        onClick={() => {
                          const next = preferences.order[orderIndex + 1];
                          if (next) reorder(widget.id, next);
                        }}
                        className="rounded p-1 text-primary hover:bg-primary/10 disabled:opacity-40"
                      >
                        <ChevronDown size={14} />
                      </button>
                    </span>
                  </div>
                )}
                {widget.content}
              </section>
            );
          })}
          {visibleWidgets.length === 0 && (
            <p className="col-span-full rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Tất cả widget đang được ẩn. Hãy bật lại widget trong phần tùy chỉnh Dashboard.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
