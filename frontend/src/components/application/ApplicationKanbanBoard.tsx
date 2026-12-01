"use client";

import { DragEvent, useState } from "react";
import { Check, ChevronDown, ChevronRight, Eye, GripVertical, X } from "lucide-react";
import { Badge, CountBadge } from "@/components/ui/badge";
import { cn, formatDay } from "@/lib/utils";
import type { Application } from "@/types/application/application.types";

type ColumnStatus = "PENDING" | "APPROVED" | "REJECTED";

const COLUMNS: { status: ColumnStatus; title: string; accentClass: string }[] = [
  { status: "PENDING", title: "Chờ duyệt", accentClass: "bg-slate-400" },
  { status: "APPROVED", title: "Đã duyệt", accentClass: "bg-primary" },
  { status: "REJECTED", title: "Từ chối", accentClass: "bg-rose-600" },
];

export type ApplicantIdentity = {
  name: string;
  subtitle: string;
};

export function ApplicationKanbanBoard({
  applications,
  canViewDetail = true,
  canApprove = false,
  canReject = false,
  onView,
  onReview,
  resolveApplicant,
}: {
  applications: Application[];
  canViewDetail?: boolean;
  canApprove?: boolean;
  canReject?: boolean;
  onView?: (app: Application) => void;
  onReview?: (app: Application, approve: boolean) => void;
  resolveApplicant?: (app: Application) => ApplicantIdentity;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ColumnStatus | null>(null);
  const [showWithdrawn, setShowWithdrawn] = useState(false);

  const grouped: Record<ColumnStatus, Application[]> = {
    PENDING: [],
    APPROVED: [],
    REJECTED: [],
  };
  const withdrawn: Application[] = [];

  for (const app of applications) {
    if (app.status === "PENDING") grouped.PENDING.push(app);
    else if (app.status === "APPROVED") grouped.APPROVED.push(app);
    else if (app.status === "REJECTED") grouped.REJECTED.push(app);
    else withdrawn.push(app);
  }

  const getIdentity = (app: Application): ApplicantIdentity => {
    if (resolveApplicant) return resolveApplicant(app);
    const name = app.applicantName?.trim() || "Ứng viên";
    const subtitle =
      [app.applicantStudentCode, app.applicantEmail].filter(Boolean).join(" · ") ||
      app.applicantId.slice(0, 8);
    return { name, subtitle };
  };

  const canDropTo = (target: ColumnStatus) => {
    if (!draggingId || !onReview) return false;
    if (target === "APPROVED") return canApprove;
    if (target === "REJECTED") return canReject;
    return false;
  };

  const handleDragStart = (e: DragEvent<HTMLElement>, app: Application) => {
    if (app.status !== "PENDING" || !onReview || (!canApprove && !canReject)) return;
    e.dataTransfer.setData("text/plain", app.id);
    e.dataTransfer.effectAllowed = "move";
    setDraggingId(app.id);
  };

  const handleDragOver = (e: DragEvent<HTMLElement>, col: ColumnStatus) => {
    if (!canDropTo(col)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverCol !== col) setDragOverCol(col);
  };

  const handleDrop = (e: DragEvent<HTMLElement>, col: ColumnStatus) => {
    e.preventDefault();
    const appId = e.dataTransfer.getData("text/plain") || draggingId;
    setDraggingId(null);
    setDragOverCol(null);
    if (!appId || !onReview) return;
    const app = grouped.PENDING.find((item) => item.id === appId);
    if (!app) return;
    if (col === "APPROVED" && canApprove) onReview(app, true);
    if (col === "REJECTED" && canReject) onReview(app, false);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverCol(null);
  };

  const renderCard = (app: Application) => {
    const { name, subtitle } = getIdentity(app);
    const isPending = app.status === "PENDING";
    const isDraggable = isPending && Boolean(onReview && (canApprove || canReject));

    return (
      <article
        key={app.id}
        draggable={isDraggable}
        onDragStart={(e) => handleDragStart(e, app)}
        onDragEnd={handleDragEnd}
        className={cn(
          "rounded-xl border border-slate-200 bg-white p-3 transition-colors",
          isDraggable && "cursor-grab active:cursor-grabbing hover:border-primary/40",
          draggingId === app.id && "opacity-50",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-slate-900">{name}</p>
            <p className="truncate font-mono text-[10.5px] text-muted-foreground">{subtitle}</p>
          </div>
          {isDraggable && <GripVertical size={14} className="shrink-0 text-slate-400" />}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
          {app.preferredDepartmentName ? (
            <Badge tone="primary" dot={false}>
              <span className="max-w-36 truncate">{app.preferredDepartmentName}</span>
            </Badge>
          ) : (
            <span className="text-[11px] text-muted-foreground">Không chọn ban</span>
          )}
          <span className="font-mono text-[10.5px] text-slate-500">{formatDay(app.createdAt)}</span>
        </div>

        {app.message && (
          <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-slate-600" title={app.message}>
            {app.message}
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2">
          {canViewDetail && onView && (
            <button
              type="button"
              onClick={() => onView(app)}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:border-slate-300 hover:text-slate-900"
            >
              <Eye size={12} /> Xem
            </button>
          )}
          {isPending && canApprove && onReview && (
            <button
              type="button"
              onClick={() => onReview(app, true)}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary px-2.5 text-[11px] font-semibold text-white hover:bg-primary-hover"
            >
              <Check size={12} /> Duyệt
            </button>
          )}
          {isPending && canReject && onReview && (
            <button
              type="button"
              onClick={() => onReview(app, false)}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
            >
              <X size={12} /> Từ chối
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-3 p-3 sm:p-5">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const rows = grouped[col.status];
          const isDropTarget = dragOverCol === col.status && canDropTo(col.status);
          return (
            <section
              key={col.status}
              aria-label={col.title}
              onDragOver={(e) => handleDragOver(e, col.status)}
              onDragLeave={() => {
                if (dragOverCol === col.status) setDragOverCol(null);
              }}
              onDrop={(e) => handleDrop(e, col.status)}
              className={cn(
                "flex min-h-64 flex-col rounded-xl border bg-slate-50/70 p-2.5 transition-colors",
                isDropTarget ? "border-primary bg-rose-50/40" : "border-slate-200",
              )}
            >
              <header className="mb-2.5 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={cn("size-2 rounded-full", col.accentClass)} />
                  <h3 className="text-xs font-bold text-slate-900">{col.title}</h3>
                </div>
                <CountBadge>{rows.length}</CountBadge>
              </header>

              <div className="flex flex-1 flex-col gap-2">
                {rows.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200 px-3 py-8 text-center text-[11px] text-muted-foreground">
                    {col.status !== "PENDING" && draggingId && canDropTo(col.status)
                      ? `Thả đơn vào đây để ${col.status === "APPROVED" ? "duyệt" : "từ chối"}`
                      : "Không có đơn"}
                  </div>
                ) : (
                  rows.map(renderCard)
                )}
              </div>
            </section>
          );
        })}
      </div>

      {withdrawn.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-slate-50/60">
          <button
            type="button"
            onClick={() => setShowWithdrawn((v) => !v)}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700"
          >
            <span className="inline-flex items-center gap-1.5">
              {showWithdrawn ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              Đã rút / Đã huỷ
            </span>
            <CountBadge>{withdrawn.length}</CountBadge>
          </button>
          {showWithdrawn && (
            <div className="grid grid-cols-1 gap-2 border-t border-slate-200 p-3 md:grid-cols-2 lg:grid-cols-3">
              {withdrawn.map(renderCard)}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
