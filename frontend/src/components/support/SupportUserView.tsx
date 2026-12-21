"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bug, ExternalLink, Headphones, LifeBuoy, Mail, Plus } from "lucide-react";
import { apiModel, describeError } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { useSession } from "@/hooks/useSession";
import { usePublicSystemStatus } from "@/components/layout/SystemGlobalBanner";
import { ListPage } from "@/components/shared/ListPage";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";
import { SupportTicketDialog } from "./SupportTicketDialog";
import { SupportScreenshotPreview } from "./SupportScreenshotPreview";
import {
  sanitizeExternalSupportHref,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_SEVERITY_LABELS,
  SUPPORT_STATUS_LABELS,
} from "./support-utils";

export function SupportUserView() {
  const session = useSession();
  const status = usePublicSystemStatus();
  const [dialogOpen, setDialogOpen] = useState(false);

  const tickets = useQuery({
    queryKey: qk.mySupportTickets(),
    queryFn: () => apiModel.mySupportTickets(0, 30),
    enabled: session.ready,
  });

  const safeHref = sanitizeExternalSupportHref(status.data?.supportChannelUrl);
  const channelLabel = status.data?.supportChannelLabel?.trim() || "Kênh hỗ trợ VJU ClubHub";
  const contactEmail = status.data?.supportContactEmail?.trim() || null;

  return (
    <ListPage title="Hỗ trợ & Báo lỗi">
      <div className="w-full min-w-0 space-y-5 px-3 py-3 sm:px-5 sm:py-4 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Liên hệ kênh hỗ trợ dự án hoặc gửi báo cáo lỗi trực tiếp tới ban quản trị.
          </p>
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus size={14} /> Gửi báo lỗi mới
          </Button>
        </div>
        <section
          data-ui="user-support-channel-banner"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
              <Headphones size={18} />
            </span>
            <div>
              <h2 className="text-sm font-bold text-foreground">Kênh hỗ trợ chính thức của dự án</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {safeHref
                  ? "Kết nối trực tiếp qua kênh hỗ trợ chính thức hoặc gửi phiếu báo lỗi để được theo dõi tiến độ xử lý."
                  : "Quản trị viên chưa gắn đường dẫn kênh hỗ trợ ngoài. Bạn có thể gửi phiếu báo lỗi trực tiếp ngay bên dưới."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {safeHref && (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                <span>{channelLabel}</span>
                <ExternalLink size={13} />
              </a>
            )}
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <Mail size={13} className="text-primary" />
                <span data-no-i18n="true">{contactEmail}</span>
              </a>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-foreground">
              Phiếu hỗ trợ &amp; báo lỗi bạn đã gửi ({tickets.data?.total ?? 0})
            </h2>
          </div>

          {tickets.isPending ? (
            <LoadingRows rows={3} />
          ) : tickets.isError ? (
            <ErrorState message={describeError(tickets.error)} onRetry={() => tickets.refetch()} />
          ) : (tickets.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              icon={<LifeBuoy />}
              title="Chưa có phiếu hỗ trợ nào"
            />
          ) : (
            <div className="space-y-3">
              {tickets.data?.items.map((ticket) => (
                <article
                  key={ticket.id}
                  className="rounded-2xl border border-border bg-card p-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                        {ticket.ticketCode}
                      </code>
                      <Badge
                        tone={
                          ticket.status === "RESOLVED" || ticket.status === "CLOSED"
                            ? "primary"
                            : ticket.status === "IN_PROGRESS"
                              ? "pending"
                              : "neutral"
                        }
                        dot={false}
                      >
                        {SUPPORT_STATUS_LABELS[ticket.status]}
                      </Badge>
                      <Badge tone="neutral" dot={false}>
                        {SUPPORT_CATEGORY_LABELS[ticket.category]}
                      </Badge>
                      <Badge
                        tone={ticket.severity === "CRITICAL" || ticket.severity === "HIGH" ? "danger" : "neutral"}
                        dot={false}
                      >
                        {SUPPORT_SEVERITY_LABELS[ticket.severity]}
                      </Badge>
                    </div>
                    <span className="text-[11px] text-muted-foreground" data-no-i18n="true">
                      {formatDateTime(ticket.createdAt)}
                    </span>
                  </div>

                  <h3 className="mt-2 text-sm font-bold text-foreground">{ticket.title}</h3>
                  <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                    {ticket.description}
                  </p>

                  {ticket.pagePath && (
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      <Bug size={11} className="mr-1 inline text-primary" />
                      Trang gặp lỗi:{" "}
                      <code className="rounded bg-secondary px-1.5 py-0.5 font-mono" data-no-i18n="true">
                        {ticket.pagePath}
                      </code>
                    </p>
                  )}

                  <SupportScreenshotPreview ticket={ticket} />

                  {ticket.adminNote && (
                    <div className="mt-3 rounded-xl border border-primary/20 bg-accent/60 p-3 text-xs">
                      <p className="font-bold text-primary">Phản hồi từ Quản trị viên:</p>
                      <p className="mt-1 whitespace-pre-line text-foreground">{ticket.adminNote}</p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <SupportTicketDialog open={dialogOpen} defaultPagePath="/support" onClose={() => setDialogOpen(false)} />
    </ListPage>
  );
}
