"use client";

import { ExternalLink, Headphones, Mail } from "lucide-react";
import { FormField, Input } from "@/components/ui/input";
import { sanitizeExternalSupportHref } from "@/components/support/support-utils";
import type { SystemSettingsInput } from "@/types";

export function SystemSupportChannelCard({
  draft,
  canEdit,
  onChange,
}: {
  draft: SystemSettingsInput;
  canEdit: boolean;
  onChange: (next: SystemSettingsInput) => void;
}) {
  const rawUrl = draft.supportChannelUrl ?? "";
  const safeHref = sanitizeExternalSupportHref(rawUrl);
  const urlInvalid = Boolean(rawUrl.trim()) && !safeHref;

  return (
    <section
      data-ui="system-support-channel-card"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2">
          <Headphones size={14} className="text-primary" />
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-primary">
            Kênh Hỗ trợ & Liên hệ Dự án
          </h3>
        </div>
        {safeHref && (
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-white px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/5"
          >
            <span>Kiểm tra liên kết</span>
            <ExternalLink size={12} />
          </a>
        )}
      </div>

      <div className="grid gap-3 p-4 sm:p-5 md:grid-cols-3">
        <FormField
          label="Đường dẫn kênh Support"
          error={
            urlInvalid
              ? "URL không hợp lệ: chỉ cho phép https://, http:// hoặc mailto: và không chứa khoảng trắng."
              : undefined
          }
        >
          <Input
            type="url"
            maxLength={500}
            disabled={!canEdit}
            value={rawUrl}
            onChange={(e) => onChange({ ...draft, supportChannelUrl: e.target.value })}
            placeholder="https://m.me/vjuclubhub hoặc https://t.me/..."
            className="h-9"
          />
        </FormField>

        <FormField label="Tên hiển thị của kênh Support">
          <Input
            maxLength={120}
            disabled={!canEdit}
            value={draft.supportChannelLabel ?? ""}
            onChange={(e) => onChange({ ...draft, supportChannelLabel: e.target.value })}
            placeholder="Kênh hỗ trợ kỹ thuật VJU ClubHub"
            className="h-9"
          />
        </FormField>

        <FormField label="Email liên hệ dự án / Quản trị viên">
          <div className="relative">
            <Mail
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <Input
              type="email"
              maxLength={320}
              disabled={!canEdit}
              className="h-9 pl-9"
              value={draft.supportContactEmail ?? ""}
              onChange={(e) => onChange({ ...draft, supportContactEmail: e.target.value })}
              placeholder="support@vju.ac.vn"
            />
          </div>
        </FormField>
      </div>
    </section>
  );
}
