"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail, Save, Send, Server, ShieldCheck, Trash2 } from "lucide-react";
import {
  apiModel,
  ClubMailConfig,
  ClubMailTransportMode,
  MailAccentTone,
  UpdateClubMailConfigInput,
} from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, PasswordInput, Select, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

interface ClubMailConfigCardProps {
  clubId: string;
  config: ClubMailConfig;
  canEdit: boolean;
  defaultTestEmail: string;
}

const ACCENT_OPTIONS: { value: MailAccentTone; label: string }[] = [
  { value: "CRIMSON", label: "Đỏ VJU (Mặc định)" },
  { value: "SLATE", label: "Xám Đá (Trang trọng)" },
  { value: "EMERALD", label: "Xanh Ngọc (Học thuật)" },
  { value: "AMBER", label: "Hổ Phách (Sự kiện)" },
];

export function ClubMailConfigCard({
  clubId,
  config,
  canEdit,
  defaultTestEmail,
}: ClubMailConfigCardProps) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState({
    transportMode: config.transportMode as ClubMailTransportMode,
    fromName: config.fromName ?? config.clubName,
    replyToEmail: config.replyToEmail ?? "",
    signatureText: config.signatureText ?? "",
    accentTone: config.accentTone as MailAccentTone,
    showClubLogo: config.showClubLogo,
    enabled: config.enabled,
    smtpHost: config.smtpHost ?? "",
    smtpPort: config.smtpPort || 587,
    smtpUsername: config.smtpUsername ?? "",
    smtpPassword: "",
    clearSmtpPassword: false,
    smtpFromEmail: config.smtpFromEmail ?? "",
    smtpStartTls: config.smtpStartTls,
  });
  const [testEmail, setTestEmail] = useState(defaultTestEmail);

  const patch = (next: Partial<typeof draft>) => setDraft((prev) => ({ ...prev, ...next }));

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload: UpdateClubMailConfigInput = {
        transportMode: draft.transportMode,
        fromName: draft.fromName.trim() || null,
        replyToEmail: draft.replyToEmail.trim() || null,
        signatureText: draft.signatureText.trim() || null,
        accentTone: draft.accentTone,
        showClubLogo: draft.showClubLogo,
        enabled: draft.enabled,
        smtpHost: draft.smtpHost.trim() || null,
        smtpPort: draft.smtpPort,
        smtpUsername: draft.smtpUsername.trim() || null,
        smtpPassword: draft.smtpPassword.trim() || undefined,
        clearSmtpPassword: draft.clearSmtpPassword,
        smtpFromEmail: draft.smtpFromEmail.trim() || null,
        smtpStartTls: draft.smtpStartTls,
      };
      return apiModel.updateClubMailConfig(clubId, payload);
    },
    onSuccess: () => {
      patch({ smtpPassword: "", clearSmtpPassword: false });
      queryClient.invalidateQueries({ queryKey: qk.clubMailConfig(clubId) });
      toast.success("Đã lưu cấu hình email của câu lạc bộ.");
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const testSmtpMutation = useMutation({
    mutationFn: () => apiModel.testClubMailSmtp(clubId, testEmail.trim()),
    onSuccess: () => toast.success(`Đã gửi email kiểm tra tới ${testEmail.trim()}.`),
    onError: (err) => toast.error(describeError(err)),
  });

  const isCustomSmtp = draft.transportMode === "CLUB_SMTP";

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2">
          <Mail size={14} className="text-primary" />
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-primary">
            Hộp thư gửi đi & Nhận diện Email CLB
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={config.effectiveTransportSource === "CLUB_SMTP" ? "primary" : "success"}>
            {config.effectiveTransportSource === "CLUB_SMTP"
              ? "Đang dùng SMTP riêng của CLB"
              : config.systemSmtpReady
                ? "Đang dùng SMTP hệ thống (Reply-To CLB)"
                : "Chưa cấu hình SMTP"}
          </Badge>
          {canEdit && (
            <Button
              type="button"
              size="sm"
              className="h-8"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              <Save size={13} />
              {saveMutation.isPending ? "Đang lưu…" : "Lưu cấu hình"}
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.85fr)]">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-semibold text-slate-900">Bật gửi email tự động cho CLB</p>
              <p className="text-[11px] text-slate-500">
                Tắt nếu bạn chỉ muốn gửi thông báo trong ứng dụng mà không gửi email ra ngoài.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                disabled={!canEdit}
                checked={draft.enabled}
                onChange={(e) => patch({ enabled: e.target.checked })}
              />
              {draft.enabled ? "Đang bật" : "Đang tắt"}
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Tên người gửi hiển thị (From Name)">
              <Input
                maxLength={120}
                disabled={!canEdit}
                value={draft.fromName}
                onChange={(e) => patch({ fromName: e.target.value })}
                placeholder={config.clubName}
                className="h-9"
              />
            </FormField>
            <FormField label="Email nhận phản hồi (Reply-To)">
              <Input
                type="email"
                maxLength={320}
                disabled={!canEdit}
                value={draft.replyToEmail}
                onChange={(e) => patch({ replyToEmail: e.target.value })}
                placeholder="clb-contact@vju.ac.vn"
                className="h-9"
              />
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Tông màu nhận diện trong Email">
              <Select
                disabled={!canEdit}
                value={draft.accentTone}
                onChange={(e) => patch({ accentTone: e.target.value as MailAccentTone })}
                className="h-9"
              >
                {ACCENT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </Select>
            </FormField>
            <div className="flex items-end pb-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  disabled={!canEdit}
                  checked={draft.showClubLogo}
                  onChange={(e) => patch({ showClubLogo: e.target.checked })}
                />
                Hiển thị logo CLB ở đầu mỗi email
              </label>
            </div>
          </div>

          <FormField label="Chữ ký cuối thư CLB" hint="Hiển thị cuối nội dung mọi email của CLB (VD: Ban Chủ nhiệm, Fanpage, Hotline)">
            <Textarea
              rows={3}
              maxLength={500}
              disabled={!canEdit}
              value={draft.signatureText}
              onChange={(e) => patch({ signatureText: e.target.value })}
              placeholder={"Trân trọng,\nBan Chủ nhiệm Câu lạc bộ · Fanpage: fb.com/..."}
            />
          </FormField>
        </div>

        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Server size={14} className="text-primary" />
              Kênh gửi SMTP
            </div>
            {isCustomSmtp && canEdit && (
              <button
                type="button"
                onClick={() => patch({ smtpHost: "smtp.gmail.com", smtpPort: 587, smtpStartTls: true })}
                className="rounded-full border border-primary/25 bg-white px-2.5 py-0.5 text-[10.5px] font-bold text-primary hover:bg-primary/5"
              >
                Điền nhanh Gmail
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {([
              { id: "SYSTEM_FALLBACK", title: "SMTP Hệ thống", sub: "Mặc định, không cần cài đặt" },
              { id: "CLUB_SMTP", title: "SMTP riêng CLB", sub: "Gửi bằng Gmail riêng CLB" },
            ] as const).map((item) => {
              const active = draft.transportMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => patch({ transportMode: item.id })}
                  className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    active
                      ? "border-primary bg-rose-50/60 font-semibold text-primary"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <div>{item.title}</div>
                  <div className="mt-0.5 text-[10.5px] font-normal text-slate-500">{item.sub}</div>
                </button>
              );
            })}
          </div>

          {isCustomSmtp ? (
            <div className="space-y-2.5">
              <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_92px]">
                <FormField label="Host SMTP">
                  <Input
                    disabled={!canEdit}
                    value={draft.smtpHost}
                    onChange={(e) => patch({ smtpHost: e.target.value })}
                    placeholder="smtp.gmail.com"
                    className="h-9 bg-white"
                  />
                </FormField>
                <FormField label="Cổng">
                  <Input
                    type="number"
                    min={1}
                    max={65535}
                    disabled={!canEdit}
                    value={draft.smtpPort}
                    onChange={(e) => patch({ smtpPort: Math.max(1, Math.min(65535, Number(e.target.value) || 587)) })}
                    className="h-9 bg-white"
                  />
                </FormField>
              </div>
              <FormField label="Email đăng nhập SMTP">
                <Input
                  disabled={!canEdit}
                  value={draft.smtpUsername}
                  onChange={(e) => patch({ smtpUsername: e.target.value })}
                  placeholder="clb-vju@gmail.com"
                  className="h-9 bg-white"
                />
              </FormField>
              <FormField
                label="Mật khẩu ứng dụng (App Password)"
                hint={
                  draft.clearSmtpPassword
                    ? "Sẽ xoá mật khẩu cũ khi lưu"
                    : config.smtpPasswordConfigured
                      ? "Đã mã hoá AES-GCM an toàn — để trống nếu giữ nguyên"
                      : "Chưa lưu mật khẩu SMTP"
                }
              >
                <div className="flex items-center gap-1.5">
                  <PasswordInput
                    disabled={!canEdit}
                    value={draft.smtpPassword}
                    onChange={(e) => patch({ smtpPassword: e.target.value, clearSmtpPassword: false })}
                    placeholder={config.smtpPasswordConfigured ? "••••••••••••" : "Nhập App Password 16 ký tự"}
                    className="h-9 bg-white"
                  />
                  {canEdit && config.smtpPasswordConfigured && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 shrink-0 px-2.5"
                      onClick={() => patch({ smtpPassword: "", clearSmtpPassword: !draft.clearSmtpPassword })}
                      title="Xoá mật khẩu đã lưu"
                    >
                      <Trash2 size={13} />
                    </Button>
                  )}
                </div>
              </FormField>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <FormField label="Email gửi (From)">
                  <Input
                    type="email"
                    disabled={!canEdit}
                    value={draft.smtpFromEmail}
                    onChange={(e) => patch({ smtpFromEmail: e.target.value })}
                    placeholder="Mặc định lấy Username"
                    className="h-9 bg-white"
                  />
                </FormField>
                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      disabled={!canEdit}
                      checked={draft.smtpStartTls}
                      onChange={(e) => patch({ smtpStartTls: e.target.checked })}
                    />
                    Bật STARTTLS
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-600">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-800">
                <ShieldCheck size={14} className="text-primary" />
                Gửi qua máy chủ SMTP chung của VJU ClubHub
              </div>
              Email gửi ra sẽ hiển thị tên <strong>{draft.fromName || config.clubName}</strong> và mọi phản hồi của sinh viên sẽ tự động chuyển về{" "}
              <strong>{draft.replyToEmail || "email liên hệ CLB"}</strong>.
            </div>
          )}

          {canEdit && (
            <div className="border-t border-slate-200 pt-3">
              <p className="mb-1.5 text-[11px] font-semibold text-slate-700">Gửi email kiểm tra kết nối</p>
              <div className="flex items-center gap-2">
                <Input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="Email nhận thư test…"
                  className="h-8 bg-white text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 shrink-0"
                  disabled={!testEmail.trim() || testSmtpMutation.isPending}
                  onClick={() => testSmtpMutation.mutate()}
                >
                  <Send size={12} />
                  {testSmtpMutation.isPending ? "Đang gửi…" : "Gửi thử"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
