"use client";

import { DragEvent, useState } from "react";
import { Check, ChevronDown, ChevronRight, Eye, GripVertical, X } from "lucide-react";
import { Badge, CountBadge } from "@/components/ui/badge";
import { cn, formatDay } from "@/lib/utils";
import type { Application } from "@/types/application/application.types";

type ColumnStatus = "PENDING" | "APPROVED" | "REJECTED";

const COLUMNS: { status: ColumnStatus; title: string; dotClass: string; borderTop: string }[] = [
  { status: "PENDING", title: "Chờ duyệt", dotClass: "bg-slate-400", borderTop: "border-t-slate-400" },
  { status: "APPROVED", title: "Đã duyệt", dotClass: "bg-primary", borderTop: "border-t-primary" },
  { status: "REJECTED", title: "Từ chối", dotClass: "bg-rose-600", borderTop: "border-t-rose-600" },
];

export type ApplicantIdentity = {
  name: string;
  subtitle: string;
};

function initialsOf(name: string): string {
  const clean = name.replace(/\([^)]*\)/g, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (!parts.length) return "UV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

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
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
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

  const renderCard = (app: Application, idx: number, rows: Application[], stacked: boolean) => {
    const { name, subtitle } = getIdentity(app);
    const isPending = app.status === "PENDING";
    const isDraggable = isPending && Boolean(onReview && (canApprove || canReject));
    const isLast = idx === rows.length - 1;
    const isActive = hoveredId === app.id || focusedId === app.id || draggingId === app.id;
    const isExpanded = !stacked || isLast || isActive || rows.length === 1;
    const prev = stacked && idx > 0 ? rows[idx - 1] : null;
    const prevExpanded =
      prev !== null && (hoveredId === prev.id || focusedId === prev.id || draggingId === prev.id);

    return (
      <article
        key={app.id}
        data-ui="kanban-deck-card"
        data-expanded={isExpanded ? "true" : "false"}
        draggable={isDraggable}
        onMouseEnter={() => setHoveredId(app.id)}
        onFocusCapture={() => setFocusedId(app.id)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setFocusedId((curr) => (curr === app.id ? null : curr));
          }
        }}
        onDragStart={(e) => handleDragStart(e, app)}
        onDragEnd={handleDragEnd}
        style={stacked ? { zIndex: isActive ? 30 : idx + 1 } : undefined}
        className={cn(
          "relative rounded-xl border bg-white p-3 transition-all duration-200 ease-out",
          stacked && idx > 0 && (prevExpanded ? "mt-2" : "-mt-2.5 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]"),
          isActive ? "border-primary/45 shadow-md" : "border-slate-200/95 shadow-2xs hover:border-slate-300",
          isDraggable && "cursor-grab active:cursor-grabbing",
          draggingId === app.id && "opacity-50",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-bold text-slate-900">{name}</p>
            <p className="truncate font-mono text-[10.5px] text-slate-500">{subtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[9.5px] font-bold text-primary ring-1 ring-primary/15">
              {initialsOf(name)}
            </span>
            <span className="font-mono text-[10.5px] text-slate-500">{formatDay(app.createdAt)}</span>
            {isDraggable && <GripVertical size={13} className="text-slate-400" />}
          </div>
        </div>

        <div
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
            isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="overflow-hidden">
            <div className="pt-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {app.preferredDepartmentName ? (
                  <Badge tone="primary" dot={false}>
                    <span className="max-w-44 truncate">{app.preferredDepartmentName}</span>
                  </Badge>
                ) : (
                  <span className="text-[11px] text-muted-foreground">Không chọn ban</span>
                )}
              </div>

              {app.message && (
                <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-slate-600" title={app.message}>
                  {app.message}
                </p>
              )}

              <div className="mt-2.5 flex items-center divide-x divide-slate-100 border-t border-slate-100 pt-2 text-[11px] font-semibold">
                {canViewDetail && onView && (
                  <button
                    type="button"
                    onClick={() => onView(app)}
                    className="inline-flex flex-1 items-center justify-center gap-1 py-0.5 text-slate-600 transition-colors hover:text-primary"
                  >
                    <Eye size={12} /> Xem
                  </button>
                )}
                {isPending && canApprove && onReview && (
                  <button
                    type="button"
                    onClick={() => onReview(app, true)}
                    className="inline-flex flex-1 items-center justify-center gap-1 py-0.5 text-primary transition-colors hover:text-primary-hover"
                  >
                    <Check size={12} /> Duyệt
                  </button>
                )}
                {isPending && canReject && onReview && (
                  <button
                    type="button"
                    onClick={() => onReview(app, false)}
                    className="inline-flex flex-1 items-center justify-center gap-1 py-0.5 text-rose-700 transition-colors hover:text-rose-800"
                  >
                    <X size={12} /> Từ chối
                  </button>
                )}
              </div>
            </div>
          </div>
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
                "flex min-h-64 flex-col rounded-xl border border-t-2 p-2.5 transition-colors",
                isDropTarget ? "border-primary bg-rose-50/40" : "border-slate-200 bg-slate-50/75",
                col.borderTop,
              )}
            >
              <header className="mb-2.5 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={cn("size-2 rounded-full", col.dotClass)} />
                  <h3 className="text-xs font-bold text-slate-900">{col.title}</h3>
                  <CountBadge>{rows.length}</CountBadge>
                </div>
              </header>

              <div
                data-ui="kanban-deck-column"
                className="flex flex-1 flex-col"
                onMouseLeave={() => setHoveredId(null)}
              >
                {rows.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white/50 px-3 py-8 text-center text-[11px] font-medium text-slate-400">
                    {col.status !== "PENDING" && draggingId && canDropTo(col.status)
                      ? `Thả đơn vào đây để ${col.status === "APPROVED" ? "duyệt" : "từ chối"}`
                      : "Trống"}
                  </div>
                ) : (
                  rows.map((app, idx) => renderCard(app, idx, rows, true))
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
              {withdrawn.map((app, idx) => renderCard(app, idx, withdrawn, false))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
