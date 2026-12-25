"use client";

import { CheckCircle2, ExternalLink, Send } from "lucide-react";
import type { ClubEvent } from "@/lib/api";
import { DataTable } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ACTIVITY_TIER_LABELS,
  CAMPUS_ZONE_LABELS,
  EVENT_SCALE_LABELS,
} from "@/utils/annual-plan-csv";
import { isYouthUnionCode } from "@/lib/club/youth-union";

const formatVnd = (n?: number | null) =>
  n && n > 0 ? `${n.toLocaleString("vi-VN")} đ` : "—";

export function AnnualPlanTable({
  items,
  canApprove,
  canApproveFor,
  canUpdateInClub,
  busyAction,
  onSubmitPlan,
  onApprovePlan,
  onOpenRegistration,
  onEdit,
}: {
  items: ClubEvent[];
  canApprove: boolean;
  canApproveFor: (clubId: string) => boolean;
  canUpdateInClub: (clubId: string) => boolean;
  busyAction: boolean;
  onSubmitPlan: (ev: ClubEvent) => void;
  onApprovePlan: (ev: ClubEvent) => void;
  onOpenRegistration: (ev: ClubEvent) => void;
  onEdit: (ev: ClubEvent) => void;
}) {
  return (
    <DataTable
      ariaLabel="Kế hoạch năm học"
      minWidth="min-w-[920px]"
      rows={items}
      rowKey={(ev) => ev.id}
      columns={[
        {
          key: "unit",
          header: "Đơn vị",
          className: "whitespace-nowrap",
          sortValue: (ev) => ev.clubCode ?? "",
          render: (ev) => (
            <span
              className={
                isYouthUnionCode(ev.clubCode)
                  ? "font-mono text-xs font-bold text-primary"
                  : "font-mono text-xs font-semibold text-slate-700"
              }
            >
              {ev.clubCode ?? "CLB"}
            </span>
          ),
        },
        {
          key: "title",
          header: "Hoạt động & Cộng tác",
          sortValue: (ev) => ev.title,
          render: (ev) => (
            <div className="min-w-48 max-w-sm space-y-0.5">
              <p className="font-semibold text-foreground">{ev.title}</p>
              {((ev.coHosts && ev.coHosts.length > 0) || ev.externalCoHosts) && (
                <p className="text-[11px] text-muted-foreground">
                  Cộng tác:{" "}
                  {[...(ev.coHosts ?? []).map((c) => c.clubCode), ev.externalCoHosts ?? ""]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {ev.description && (
                <p className="line-clamp-1 text-[11px] text-muted-foreground">{ev.description}</p>
              )}
            </div>
          ),
        },
        {
          key: "tierScale",
          header: "Phân loại / Quy mô",
          render: (ev) => {
            const tier = ev.activityTier ? ACTIVITY_TIER_LABELS[ev.activityTier] : null;
            const scale = ev.eventScale ? EVENT_SCALE_LABELS[ev.eventScale] : null;
            if (!tier && !scale) return <span className="text-xs text-muted-foreground">—</span>;
            return (
              <div className="space-y-0.5 text-xs">
                {tier && (
                  <p className={ev.activityTier === "MAJOR" ? "font-semibold text-primary" : "font-medium text-slate-700"}>
                    {tier}
                  </p>
                )}
                {scale && (
                  <p className={ev.eventScale === "VNU" ? "text-[11px] font-semibold text-primary" : "text-[11px] text-slate-500"}>
                    {scale}
                  </p>
                )}
              </div>
            );
          },
        },
        {
          key: "schedule",
          header: "Thời gian & Cơ sở",
          sortValue: (ev) => ev.startTime ?? ev.tentativeTimeLabel ?? "",
          render: (ev) => (
            <div className="space-y-0.5 text-xs">
              <p className="font-medium text-foreground">
                {ev.tentativeTimeLabel || (ev.startTime ? ev.startTime.slice(0, 10) : "Chưa chốt")}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {[
                  ev.durationLabel,
                  ev.campusZone ? CAMPUS_ZONE_LABELS[ev.campusZone] : ev.location,
                ]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </p>
            </div>
          ),
        },
        {
          key: "budget",
          header: "Kinh phí đề xuất",
          className: "text-right whitespace-nowrap",
          sortValue: (ev) => ev.requestedBudgetVnd ?? 0,
          render: (ev) => (
            <span className="font-mono text-xs font-semibold text-foreground">
              {formatVnd(ev.requestedBudgetVnd)}
            </span>
          ),
        },
        {
          key: "docs",
          header: "Tài liệu",
          render: (ev) => {
            const links = [
              ev.planDocumentUrl ? { label: "KH", href: ev.planDocumentUrl } : null,
              ev.budgetDocumentUrl ? { label: "Dự trù", href: ev.budgetDocumentUrl } : null,
              ev.postReportUrl ? { label: "Báo cáo", href: ev.postReportUrl } : null,
            ].filter((x): x is { label: string; href: string } => Boolean(x));
            if (!links.length) return <span className="text-xs text-muted-foreground">—</span>;
            return (
              <div className="flex flex-wrap gap-1">
                {links.map((l) => (
                  <a
                    key={l.label}
                    href={l.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 rounded border border-border px-1.5 py-0.5 text-[10.5px] font-medium text-primary hover:bg-primary/5"
                  >
                    {l.label} <ExternalLink size={10} />
                  </a>
                ))}
              </div>
            );
          },
        },
        {
          key: "status",
          header: "Hiện trạng",
          sortValue: (ev) => ev.status,
          render: (ev) => <StatusBadge status={ev.status} />,
        },
        {
          key: "actions",
          header: "Thao tác",
          className: "text-right whitespace-nowrap",
          render: (ev) => (
            <div className="flex justify-end gap-1">
              {ev.status === "DRAFT" && canUpdateInClub(ev.clubId) && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-[11px]"
                  disabled={busyAction}
                  onClick={() => onSubmitPlan(ev)}
                >
                  <Send size={11} /> Gửi duyệt
                </Button>
              )}
              {ev.status === "PENDING_APPROVAL" && canApproveFor(ev.clubId) && (
                <Button
                  size="sm"
                  className="h-7 px-2 text-[11px]"
                  disabled={busyAction}
                  onClick={() => onApprovePlan(ev)}
                >
                  <CheckCircle2 size={11} /> Duyệt KH
                </Button>
              )}
              {ev.status === "PLAN_APPROVED" &&
                Boolean(ev.startTime && ev.endTime) &&
                canUpdateInClub(ev.clubId) && (
                  <Button
                    size="sm"
                    className="h-7 px-2 text-[11px]"
                    disabled={busyAction}
                    onClick={() => onOpenRegistration(ev)}
                  >
                    Mở ĐK
                  </Button>
                )}
              {(canUpdateInClub(ev.clubId) || canApprove) && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-[11px]"
                  onClick={() => onEdit(ev)}
                >
                  Sửa
                </Button>
              )}
            </div>
          ),
        },
      ]}
    />
  );
}
