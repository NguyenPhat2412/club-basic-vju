"use client";

import { FilterX, RefreshCw, RotateCw } from "lucide-react";
import type { EmailDeliveryLogPage, EmailTemplateItem, MailDeliveryStatus } from "@/lib/api";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Select } from "@/components/ui/input";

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
  const activeFilterCount = (statusFilter ? 1 : 0) + (templateFilter ? 1 : 0);

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-bold text-foreground">Nhật ký gửi email</h3>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">({total})</span>
        </div>

        <div className="flex items-center gap-1.5">
          <FilterPopover
            activeCount={activeFilterCount}
            onClear={() => {
              onStatusChange("");
              onTemplateChange("");
            }}
            title="Lọc nhật ký email"
          >
            <FormField label="Trạng thái" hideIndicator>
              <Select
                aria-label="Lọc trạng thái gửi mail"
                value={statusFilter}
                onChange={(e) => onStatusChange(e.target.value)}
                className="h-8 text-xs"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="SENT">Đã gửi</option>
                <option value="FAILED">Thất bại</option>
                <option value="SKIPPED">Bỏ qua</option>
              </Select>
            </FormField>
            <FormField label="Mẫu email" hideIndicator>
              <Select
                aria-label="Lọc theo mẫu email"
                value={templateFilter}
                onChange={(e) => onTemplateChange(e.target.value)}
                className="h-8 text-xs"
              >
                <option value="">Tất cả mẫu email</option>
                {templates.map((t) => (
                  <option key={t.templateKey} value={t.templateKey}>
                    {t.displayName}
                  </option>
                ))}
              </Select>
            </FormField>
          </FilterPopover>
          {activeFilterCount > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              title="Xoá bộ lọc"
              aria-label="Xoá bộ lọc"
              className="size-8 p-0"
              onClick={() => {
                onStatusChange("");
                onTemplateChange("");
              }}
            >
              <FilterX size={14} />
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            title="Làm mới nhật ký"
            aria-label="Làm mới nhật ký"
            className="size-8 p-0"
            onClick={onRefresh}
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-border/70 text-left text-xs">
          <thead className="bg-muted/30 text-[11px] font-semibold text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5">Thời gian</th>
              <th className="px-4 py-2.5">Người nhận</th>
              <th className="px-4 py-2.5">Tiêu đề</th>
              {showClubColumn && <th className="px-4 py-2.5">Phạm vi</th>}
              <th className="px-4 py-2.5">Kênh</th>
              <th className="px-4 py-2.5">Trạng thái</th>
              <th className="px-4 py-2.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {items.length === 0 ? (
              <tr>
                <td colSpan={showClubColumn ? 7 : 6} className="px-4 py-10 text-center text-muted-foreground">
                  {loading ? "Đang tải nhật ký gửi email…" : "Chưa có lượt gửi email nào phù hợp bộ lọc."}
                </td>
              </tr>
            ) : (
              items.map((log) => {
                const statusInfo = STATUS_META[log.status] ?? { label: log.status, tone: "neutral" as Tone };
                return (
                  <tr key={log.id} className="hover:bg-muted/20">
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground tabular-nums">
                      {formatDateTime(log.sentAt ?? log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-foreground">{log.recipientEmail}</div>
                      {log.recipientName && log.recipientName !== log.recipientEmail && (
                        <div className="text-[11px] text-muted-foreground">{log.recipientName}</div>
                      )}
                    </td>
                    <td className="max-w-xs px-4 py-2.5" title={log.templateKey}>
                      <div className="truncate font-semibold text-foreground" title={log.subject}>
                        {log.subject}
                      </div>
                      {log.errorMessage && (
                        <div className="mt-0.5 line-clamp-2 text-[11px] text-rose-700" title={log.errorMessage}>
                          {log.errorMessage}
                        </div>
                      )}
                    </td>
                    {showClubColumn && (
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {log.clubName ?? "Hệ thống"}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {log.transportSource === "CLUB_SMTP" ? "SMTP CLB" : "Hệ thống"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
                      {log.retryCount > 0 && (
                        <span className="ml-1.5 text-[10px] text-muted-foreground">#{log.retryCount}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      {canRetry && log.canRetry && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          title="Gửi lại email"
                          aria-label="Gửi lại"
                          className="size-7 p-0"
                          disabled={retryingId === log.id}
                          onClick={() => onRetry(log.id)}
                        >
                          <RotateCw size={12} className={retryingId === log.id ? "animate-spin" : ""} />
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
        <div className="flex items-center justify-between border-t border-border bg-muted/20 px-4 py-2 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {offset + 1}–{Math.min(offset + items.length, total)} / {total}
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
