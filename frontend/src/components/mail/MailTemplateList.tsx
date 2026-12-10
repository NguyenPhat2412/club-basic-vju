"use client";

import { useMemo } from "react";
import type { EmailTemplateItem } from "@/lib/api";
import { cn } from "@/lib/utils";

interface MailTemplateListProps {
  templates: EmailTemplateItem[];
  selectedKey: string;
  scopeMode: "system" | "club";
  onSelect: (templateKey: string) => void;
}

export function MailTemplateList({
  templates,
  selectedKey,
  scopeMode,
  onSelect,
}: MailTemplateListProps) {
  const groups = useMemo(() => {
    const map = new Map<string, EmailTemplateItem[]>();
    for (const item of templates) {
      const groupTitle =
        scopeMode === "system"
          ? `${item.scope === "SYSTEM" ? "Hệ thống" : "Mặc định CLB"} · ${item.category}`
          : item.category;
      const list = map.get(groupTitle) ?? [];
      list.push(item);
      map.set(groupTitle, list);
    }
    return Array.from(map.entries());
  }, [templates, scopeMode]);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
      <div className="flex items-center justify-between border-b border-border bg-muted/30 px-3.5 py-2.5">
        <p className="text-xs font-bold text-foreground">Mẫu email</p>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">{templates.length}</span>
      </div>

      <div className="max-h-[640px] divide-y divide-border/60 overflow-y-auto">
        {groups.map(([groupLabel, items]) => (
          <div key={groupLabel} className="py-1.5">
            <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {groupLabel}
            </div>
            <div className="space-y-0.5 px-1.5">
              {items.map((tpl) => {
                const active = tpl.templateKey === selectedKey;
                return (
                  <button
                    key={tpl.templateKey}
                    type="button"
                    onClick={() => onSelect(tpl.templateKey)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors",
                      active ? "bg-primary/8 text-primary ring-1 ring-primary/20" : "text-foreground hover:bg-muted/40",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "size-1.5 shrink-0 rounded-full",
                          tpl.enabled ? "bg-primary" : "bg-muted-foreground/35",
                        )}
                        title={tpl.enabled ? "Đang bật" : "Đang tắt"}
                      />
                      <span className="truncate text-xs font-semibold">{tpl.displayName}</span>
                    </div>
                    {tpl.customized && (
                      <span className="shrink-0 text-[10px] font-semibold text-primary">Tùy biến</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
