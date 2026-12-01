"use client";

import { RefreshCw, RotateCw } from "lucide-react";
import type { EmailDeliveryLogPage, EmailTemplateItem, MailDeliveryStatus } from "@/lib/api";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";

interface MailDeliveryLogsTableProps {
  data: EmailDeliveryLogPage | undefined;
  loading: boolean;
  templates: EmailTemplateItem[];
  statusFilter: string;
  templateFilter: string;
  showClubColumn: boolean;
  canRetry: boolean;
  retryingId: string | null;
  onStatusChange: (status: string) => void;
  onTemplateChange: (templateKey: string) => void;
  onRefresh: () => void;
  onRetry: (logId: string) => void;
  onPageChange: (nextOffset: number) => void;
}

const STATUS_META: Record<MailDeliveryStatus, { label: string; tone: Tone }> = {
  SENT: { label: "Đã gửi", tone: "success" },
  FAILED: { label: "Thất bại", tone: "danger" },
  SKIPPED: { label: "Bỏ qua", tone: "neutral" },
  QUEUED: { label: "Đang chờ", tone: "pending" },
};

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function MailDeliveryLogsTable({
  data,
  loading,
  templates,
  statusFilter,
  templateFilter,
  showClubColumn,
  canRetry,
  retryingId,
  onStatusChange,
  onTemplateChange,
  onRefresh,
  onRetry,
  onPageChange,
}: MailDeliveryLogsTableProps) {
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const offset = data?.offset ?? 0;
  const limit = data?.limit ?? 20;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-primary">
            Nhật ký gửi Email ({total})
          </h3>
          <p className="text-[11px] text-slate-500">
            Theo dõi trạng thái gửi từng email, nguyên nhân lỗi SMTP và gửi lại nhanh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            className="h-8 w-36 bg-white text-xs"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="SENT">Đã gửi</option>
            <option value="FAILED">Thất bại</option>
            <option value="SKIPPED">Bỏ qua</option>
          </Select>

          <Select
            value={templateFilter}
            onChange={(e) => onTemplateChange(e.target.value)}
            className="h-8 w-48 bg-white text-xs"
          >
            <option value="">Tất cả mẫu email</option>
            {templates.map((t) => (
              <option key={t.templateKey} value={t.templateKey}>
                {t.displayName}
              </option>
            ))}
          </Select>

          <Button type="button" size="sm" variant="outline" className="h-8 px-2.5" onClick={onRefresh}>
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
          <thead className="bg-slate-50/50 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Thời gian</th>
              <th className="px-4 py-2.5">Người nhận</th>
              <th className="px-4 py-2.5">Mẫu & Tiêu đề</th>
              {showClubColumn && <th className="px-4 py-2.5">Phạm vi</th>}
              <th className="px-4 py-2.5">Kênh</th>
              <th className="px-4 py-2.5">Trạng thái</th>
              <th className="px-4 py-2.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={showClubColumn ? 7 : 6} className="px-4 py-10 text-center text-slate-500">
                  {loading ? "Đang tải nhật ký gửi email…" : "Chưa có lượt gửi email nào phù hợp bộ lọc."}
                </td>
              </tr>
            ) : (
              items.map((log) => {
                const statusInfo = STATUS_META[log.status] ?? { label: log.status, tone: "neutral" as Tone };
                return (
                  <tr key={log.id} className="hover:bg-slate-50/50">
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">
                      {formatDateTime(log.sentAt ?? log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{log.recipientEmail}</div>
                      {log.recipientName && log.recipientName !== log.recipientEmail && (
                        <div className="text-[11px] text-slate-500">{log.recipientName}</div>
                      )}
                    </td>
                    <td className="max-w-xs px-4 py-2.5">
                      <div className="truncate font-semibold text-slate-900" title={log.subject}>
                        {log.subject}
                      </div>
                      <div className="font-mono text-[10.5px] text-slate-400">{log.templateKey}</div>
                      {log.errorMessage && (
                        <div className="mt-0.5 line-clamp-2 text-[11px] text-rose-700" title={log.errorMessage}>
                          {log.errorMessage}
                        </div>
                      )}
                    </td>
                    {showClubColumn && (
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                        {log.clubName ?? "Hệ thống"}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <Badge tone={log.transportSource === "CLUB_SMTP" ? "primary" : "neutral"} dot={false}>
                        {log.transportSource === "CLUB_SMTP" ? "SMTP CLB" : "SMTP Hệ thống"}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
                      {log.retryCount > 0 && (
                        <span className="ml-1.5 text-[10px] text-slate-400">#{log.retryCount}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      {canRetry && log.canRetry && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 text-[11px]"
                          disabled={retryingId === log.id}
                          onClick={() => onRetry(log.id)}
                        >
                          <RotateCw size={11} className={retryingId === log.id ? "animate-spin" : ""} />
                          Gửi lại
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {total > limit && (
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-4 py-2 text-xs text-slate-600">
          <span>
            Hiển thị {offset + 1}–{Math.min(offset + items.length, total)} / {total}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs"
              disabled={offset === 0}
              onClick={() => onPageChange(Math.max(0, offset - limit))}
            >
              Trước
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs"
              disabled={offset + limit >= total}
              onClick={() => onPageChange(offset + limit)}
            >
              Sau
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
