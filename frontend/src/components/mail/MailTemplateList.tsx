"use client";

import { useMemo } from "react";
import { MailCheck, Shield, Sparkles } from "lucide-react";
import type { EmailTemplateItem } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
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
          ? `${item.scope === "SYSTEM" ? "Hệ thống" : "Mẫu mặc định CLB"} · ${item.category}`
          : item.category;
      const list = map.get(groupTitle) ?? [];
      list.push(item);
      map.set(groupTitle, list);
    }
    return Array.from(map.entries());
  }, [templates, scopeMode]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
      <div className="border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
          Danh mục mẫu email ({templates.length})
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {scopeMode === "system"
            ? "Chỉnh mẫu hệ thống & mẫu chuẩn mặc định cho các CLB."
            : "Chọn từng mẫu để tùy biến nội dung và UI/UX riêng của CLB."}
        </p>
      </div>

      <div className="max-h-[640px] divide-y divide-slate-100 overflow-y-auto">
        {groups.map(([groupLabel, items]) => (
          <div key={groupLabel} className="py-1.5">
            <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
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
                      "w-full rounded-lg px-2.5 py-2 text-left transition-colors",
                      active
                        ? "bg-rose-50/80 ring-1 ring-primary/25"
                        : "hover:bg-slate-50",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {tpl.sensitive ? (
                          <Shield size={13} className="shrink-0 text-primary" />
                        ) : tpl.customized ? (
                          <Sparkles size={13} className="shrink-0 text-primary" />
                        ) : (
                          <MailCheck size={13} className="shrink-0 text-slate-400" />
                        )}
                        <span
                          className={cn(
                            "truncate text-xs font-semibold",
                            active ? "text-primary" : "text-slate-900",
                          )}
                        >
                          {tpl.displayName}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "mt-1 size-2 shrink-0 rounded-full",
                          tpl.enabled ? "bg-primary" : "bg-slate-300",
                        )}
                        title={tpl.enabled ? "Đang bật" : "Đang tắt"}
                      />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-5">
                      <Badge tone={tpl.customized ? "primary" : "neutral"} dot={false} className="px-1.5 py-0 text-[9.5px]">
                        {tpl.customized ? "Đã tùy biến" : "Mặc định"}
                      </Badge>
                      {!tpl.enabled && (
                        <Badge tone="danger" dot={false} className="px-1.5 py-0 text-[9.5px]">
                          Đang tắt
                        </Badge>
                      )}
                    </div>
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
