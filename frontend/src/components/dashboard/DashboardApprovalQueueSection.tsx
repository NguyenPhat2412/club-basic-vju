"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Calendar, CheckCircle2, ClipboardCheck, MapPin, MessageSquareWarning, X } from "lucide-react";
import { apiModel, type ClubEvent } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { useCanApproveEvents } from "@/hooks/useCanApproveEvents";
import { describeError } from "@/components/shared/ListPage";
import { CountBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EventConflictAlert } from "@/components/event/EventConflictAlert";
import { DetailList, EntityDrawer } from "@/components/shared/Overlays";
import { toast } from "@/components/ui/toast";
import { formatDateTime, safeExternalHref } from "@/lib/utils";

function ConflictAlert({ event }: { event: ClubEvent }) {
  return (
    <EventConflictAlert
      startTime={event.startTime}
      endTime={event.endTime}
      location={event.location}
      campusZone={event.campusZone}
      excludeEventId={event.id}
      clubId={event.clubId}
    />
  );
}

function DocumentLink({ url }: { url?: string | null }) {
  const href = safeExternalHref(url);
  if (!href) return <>—</>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
      Mở tài liệu
    </a>
  );
}

export function DashboardApprovalQueueSection() {
  const { canApprove, canApproveFor } = useCanApproveEvents();
  const qc = useQueryClient();
  const [revisionEventId, setRevisionEventId] = useState<string | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [viewing, setViewing] = useState<ClubEvent | null>(null);

  const queueQuery = useQuery({
    queryKey: qk.eventApprovalQueue("dashboard"),
    queryFn: () => apiModel.eventApprovalQueue(0, 10),
    enabled: canApprove,
    staleTime: 20_000,
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: qk.eventApprovalQueue() });
    void qc.invalidateQueries({ queryKey: qk.clubEvents() });
    void qc.invalidateQueries({ queryKey: qk.annualPlan() });
    void qc.invalidateQueries({ queryKey: qk.eventsTimeline() });
    void qc.invalidateQueries({ queryKey: qk.home() });
  };

  const approveMutation = useMutation({
    mutationFn: (ev: ClubEvent) => apiModel.approveEvent(ev.id, undefined, !(ev.startTime && ev.endTime)),
    onSuccess: (updated) => {
      toast.success(
        updated.status === "PLAN_APPROVED"
          ? `Đã phê duyệt kế hoạch "${updated.title}".`
          : `Đã phê duyệt sự kiện "${updated.title}" và mở đăng ký.`,
      );
      invalidate();
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const revisionMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => apiModel.requestEventRevision(id, note),
    onSuccess: (updated) => {
      toast.success(`Đã gửi yêu cầu chỉnh sửa cho "${updated.title}".`);
      setRevisionEventId(null);
      setRevisionNote("");
      invalidate();
    },
    onError: (err) => toast.error(describeError(err)),
  });

  if (!canApprove) return null;

  const items = queueQuery.data?.items ?? [];
  const total = queueQuery.data?.total ?? 0;

  return (
    <section
      data-ui="dashboard-approval-queue"
      className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-card shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <ClipboardCheck size={15} />
          </span>
          <h3 className="truncate text-xs font-bold uppercase tracking-wider text-foreground">
            Hàng đợi phê duyệt sự kiện
          </h3>
          <CountBadge>{total}</CountBadge>
        </div>
        <Link
          href="/management?tab=events"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          Quản lý sự kiện <ArrowUpRight size={13} />
        </Link>
      </div>

      <div className="p-4">
        {queueQuery.isPending ? (
          <p className="text-xs text-muted-foreground">Đang tải hàng đợi phê duyệt…</p>
        ) : queueQuery.isError ? (
          <p role="alert" className="text-xs text-destructive">{describeError(queueQuery.error)}</p>
        ) : items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
            Hiện không có kế hoạch sự kiện nào đang chờ Đoàn phê duyệt.
          </p>
        ) : (
          <div className="divide-y divide-border/70">
            {items.map((ev) => {
              const isRevising = revisionEventId === ev.id;
              return (
                <div key={ev.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 basis-full space-y-1 sm:basis-0">
                      <button
                        type="button"
                        onClick={() => setViewing(ev)}
                        className="block max-w-full truncate text-left text-[13.5px] font-semibold tracking-tight text-slate-900 transition-colors hover:text-primary"
                      >
                        {ev.title}
                      </button>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">{ev.clubCode || "CLB"}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={12} className="text-slate-400" />
                          {ev.startTime ? formatDateTime(ev.startTime) : (ev.tentativeTimeLabel || "Chưa chốt lịch")}
                        </span>
                        {ev.location && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin size={12} className="text-slate-400" /> {ev.location}
                            </span>
                          </>
                        )}
                        {ev.trainingPoints != null && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="font-semibold text-primary">+{ev.trainingPoints} ĐRL</span>
                          </>
                        )}
                      </div>
                      {ev.approvalNote && (
                        <p className="text-xs text-slate-600">Ghi chú CLB: {ev.approvalNote}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        size="sm"
                        className="h-8 px-2.5 text-xs"
                        disabled={approveMutation.isPending || !canApproveFor(ev.clubId)}
                        title={canApproveFor(ev.clubId) ? undefined : "Bạn đang điều hành CLB này, cần cán bộ Đoàn khác duyệt"}
                        onClick={() => approveMutation.mutate(ev)}
                      >
                        <CheckCircle2 size={13} /> {ev.startTime && ev.endTime ? "Duyệt mở ĐK" : "Duyệt kế hoạch"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-2.5 text-xs"
                        onClick={() => {
                          setRevisionEventId(isRevising ? null : ev.id);
                          setRevisionNote("");
                        }}
                      >
                        {isRevising ? <X size={13} /> : <MessageSquareWarning size={13} />}
                        {isRevising ? "Đóng" : "Yêu cầu sửa"}
                      </Button>
                    </div>
                  </div>

                  <ConflictAlert event={ev} />

                  {isRevising && (
                    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/50 p-2.5">
                      <Input
                        value={revisionNote}
                        maxLength={1000}
                        onChange={(e) => setRevisionNote(e.target.value)}
                        placeholder="Nhập nội dung cần CLB bổ sung / chỉnh sửa…"
                        className="h-8 flex-1 bg-white text-xs"
                      />
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-8 px-3 text-xs"
                        disabled={!revisionNote.trim() || revisionMutation.isPending}
                        onClick={() => revisionMutation.mutate({ id: ev.id, note: revisionNote })}
                      >
                        Gửi yêu cầu sửa
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <EntityDrawer
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.title ?? ""}
        subtitle={viewing?.clubName || viewing?.clubCode || undefined}
        icon={<Calendar />}
      >
        {viewing && (
          <div className="space-y-4">
            <ConflictAlert event={viewing} />
            <DetailList
              rows={[
                ["Bắt đầu", viewing.startTime ? formatDateTime(viewing.startTime) : viewing.tentativeTimeLabel || "Chưa chốt lịch"],
                ["Kết thúc", viewing.endTime ? formatDateTime(viewing.endTime) : "—"],
                ["Hạn đăng ký", viewing.registrationDeadline ? formatDateTime(viewing.registrationDeadline) : "—"],
                ["Địa điểm", viewing.location || "—"],
                ["Ban phụ trách", viewing.departmentName || "Toàn câu lạc bộ"],
                ["Giới hạn", viewing.maxParticipants ? `${viewing.maxParticipants} người` : "Không giới hạn"],
                ["Định mức ĐRL", viewing.trainingPoints != null ? `+${viewing.trainingPoints} điểm` : "—"],
                ["Kinh phí đề xuất", viewing.requestedBudgetVnd != null ? `${viewing.requestedBudgetVnd.toLocaleString("vi-VN")} đ` : "—"],
                ["Kế hoạch", <DocumentLink key="plan" url={viewing.planDocumentUrl} />],
                ["Dự trù kinh phí", <DocumentLink key="budget" url={viewing.budgetDocumentUrl} />],
                ["Ghi chú CLB", viewing.approvalNote || viewing.planNotes || "—"],
                ["Mô tả", <p key="d" className="whitespace-pre-line">{viewing.description || "—"}</p>],
              ]}
            />
          </div>
        )}
      </EntityDrawer>
    </section>
  );
}
