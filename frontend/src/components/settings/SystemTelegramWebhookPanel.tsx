"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Link2, RefreshCw, Unlink } from "lucide-react";
import { apiModel, SystemSettings, SystemSettingsInput } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

interface SystemTelegramWebhookPanelProps {
  current: SystemSettings;
  draft: SystemSettingsInput;
  canEdit: boolean;
  hasUnsavedChanges: boolean;
  onChange: (next: SystemSettingsInput) => void;
}

export function SystemTelegramWebhookPanel({
  current,
  draft,
  canEdit,
  hasUnsavedChanges,
  onChange,
}: SystemTelegramWebhookPanelProps) {
  const qc = useQueryClient();
  const webhookQuery = useQuery({
    queryKey: qk.telegramWebhook(),
    queryFn: () => apiModel.inspectTelegramWebhook(),
    enabled: current.telegramConfigured,
    staleTime: 30_000,
  });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: qk.telegramWebhook() });
    void qc.invalidateQueries({ queryKey: qk.systemSettings() });
  };

  const registerMut = useMutation({
    mutationFn: () =>
      apiModel.registerTelegramWebhook({
        publicBaseUrl: typeof window !== "undefined" ? window.location.origin : undefined,
      }),
    onSuccess: (res) => {
      toast.success(`Đã đăng ký Webhook Telegram 2 chiều (${res.url || "HTTPS"}).`);
      onChange({ ...draft, telegramBotInteractiveEnabled: true });
      refreshAll();
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const deleteMut = useMutation({
    mutationFn: () => apiModel.deleteTelegramWebhook(),
    onSuccess: () => {
      toast.success("Đã gỡ Webhook và tắt nhận nút bấm trên môi trường này.");
      onChange({ ...draft, telegramBotInteractiveEnabled: false });
      refreshAll();
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const wh = webhookQuery.data;
  const active = Boolean(current.telegramBotInteractiveEnabled && current.telegramWebhookConfigured);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot size={14} className="text-primary" />
          <span className="text-xs font-bold text-slate-900">
            Điều khiển Admin 2 chiều trên Telegram (ChatOps)
          </span>
          <Badge tone={active ? "success" : "neutral"}>
            {active ? "Đang nhận nút bấm & lệnh" : "Chỉ gửi cảnh báo 1 chiều"}
          </Badge>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[11px]"
              disabled={!current.telegramConfigured || webhookQuery.isFetching}
              onClick={() => void webhookQuery.refetch()}
            >
              <RefreshCw size={12} /> Kiểm tra
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-7 px-2.5 text-[11px]"
              disabled={hasUnsavedChanges || !current.telegramConfigured || registerMut.isPending}
              onClick={() => registerMut.mutate()}
              title={hasUnsavedChanges ? "Lưu cài đặt trước khi đăng ký Webhook" : undefined}
            >
              <Link2 size={12} />
              {registerMut.isPending ? "Đang đăng ký…" : "Đăng ký Webhook"}
            </Button>
            {active && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-[11px] text-rose-700 hover:bg-rose-50"
                disabled={deleteMut.isPending}
                onClick={() => deleteMut.mutate()}
              >
                <Unlink size={12} /> Gỡ Webhook
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <FormField
          label="Telegram Admin User IDs"
          optional
          hint="Khuyến nghị nhập ID tài khoản Telegram của bạn (từ @userinfobot), phân cách bằng dấu phẩy để khóa quyền bấm nút."
        >
          <Input
            maxLength={500}
            disabled={!canEdit}
            value={draft.telegramAdminUserIds ?? ""}
            onChange={(e) => onChange({ ...draft, telegramAdminUserIds: e.target.value })}
            placeholder="Ví dụ: 5123456789, 5987654321"
            className="h-9 font-mono text-xs"
          />
        </FormField>

        <div className="space-y-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600">
          <p className="font-semibold text-slate-800">Trạng thái Webhook hiện tại</p>
          <p className="truncate font-mono text-slate-700">
            URL: {wh?.url ? wh.url : "Chưa đăng ký trên Telegram"}
          </p>
          <p>
            Lệnh hỗ trợ: <code data-no-i18n="true">/menu /status /tickets /queue /logs /security /maintenance</code>
          </p>
          {wh?.lastErrorMessage && (
            <p className="text-rose-700">Lỗi gần nhất: {wh.lastErrorMessage}</p>
          )}
        </div>
      </div>
    </div>
  );
}
