"use client";

import { ExternalLink, Headphones, Mail, ShieldCheck } from "lucide-react";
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
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-accent text-primary">
            <Headphones size={17} />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Kênh Hỗ trợ & Liên hệ Dự án</h3>
            <p className="text-xs text-slate-500">
              Hiển thị trực tiếp ở nút nổi Hỗ trợ trên trang chủ, khu vực cá nhân của sinh viên và trang Báo lỗi.
            </p>
          </div>
        </div>
        {safeHref && (
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-accent px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
          >
            <span>Kiểm tra liên kết</span>
            <ExternalLink size={12} />
          </a>
        )}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <FormField
          label="Đường dẫn kênh Support (Facebook / Messenger / Telegram / Discord / Form)"
          hint="Chỉ chấp nhận https://, http:// hoặc mailto: để chống chèn mã độc XSS / chuyển hướng giả mạo."
          error={urlInvalid ? "URL không hợp lệ: chỉ cho phép https://, http:// hoặc mailto: và không chứa khoảng trắng." : undefined}
        >
          <Input
            type="url"
            maxLength={500}
            disabled={!canEdit}
            value={rawUrl}
            onChange={(e) => onChange({ ...draft, supportChannelUrl: e.target.value })}
            placeholder="https://m.me/vjuclubhub hoặc https://t.me/vju_support"
          />
        </FormField>

        <FormField
          label="Tên hiển thị của kênh Support"
          hint="Để trống sẽ hiển thị mặc định là “Kênh hỗ trợ VJU ClubHub”."
        >
          <Input
            maxLength={120}
            disabled={!canEdit}
            value={draft.supportChannelLabel ?? ""}
            onChange={(e) => onChange({ ...draft, supportChannelLabel: e.target.value })}
            placeholder="Kênh hỗ trợ kỹ thuật VJU ClubHub"
          />
        </FormField>

        <FormField
          label="Email liên hệ dự án / Quản trị viên"
          hint="Hiển thị kèm nút gửi email nhanh trong hộp thoại Hỗ trợ của người dùng."
        >
          <div className="relative">
            <Mail size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              type="email"
              maxLength={320}
              disabled={!canEdit}
              className="pl-9"
              value={draft.supportContactEmail ?? ""}
              onChange={(e) => onChange({ ...draft, supportContactEmail: e.target.value })}
              placeholder="support@vju.ac.vn"
            />
          </div>
        </FormField>

        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-600">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary" />
          <div className="space-y-1">
            <p className="font-semibold text-slate-900">Bảo vệ đầu vào & Phân quyền tự động</p>
            <p className="leading-relaxed">
              Mọi phiếu báo lỗi người dùng gửi đều được kiểm tra giới hạn độ dài, chống spam (tối đa 5 phiếu đang mở/tài khoản) và chỉ người có quyền <code className="font-mono text-[11px] text-primary">support.ticket.view</code> / <code className="font-mono text-[11px] text-primary">support.ticket.manage</code> trong Ma trận phân quyền mới xem và xử lý được.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
