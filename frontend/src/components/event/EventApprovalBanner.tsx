"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, MessageSquareWarning, Send, X } from "lucide-react";
import { apiModel, type ClubEvent } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { isYouthUnionCode } from "@/lib/club/youth-union";
import { useActiveUnit } from "@/hooks/useActiveUnit";
import { useSession } from "@/hooks/useSession";
import { describeError } from "@/components/shared/ListPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function EventApprovalBanner({
  clubId,
  event,
  canUpdate,
  onUpdated,
  onNotice,
  onError,
}: {
  clubId: string;
  event: ClubEvent;
  canUpdate: boolean;
  onUpdated: (updated: ClubEvent) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const session = useSession();
  const { units } = useActiveUnit();
  const [submitNote, setSubmitNote] = useState("");
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revisionNote, setRevisionNote] = useState("");

  const canApprove =
    session.hasGlobal("event.approve") ||
    session.hasGlobal("event.update") ||
    session.hasGlobal("club.update") ||
    session.hasGlobal("user.view") ||
    units.some((u) => isYouthUnionCode(u.clubCode) && u.isLeadership);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: qk.eventApprovalQueue() });
    void qc.invalidateQueries({ queryKey: qk.clubEvents() });
    void qc.invalidateQueries({ queryKey: qk.eventsTimeline() });
    void qc.invalidateQueries({ queryKey: qk.home() });
  };

  const submitMutation = useMutation({
    mutationFn: () => apiModel.submitEventForApproval(clubId, event.id, submitNote),
    onSuccess: (updated) => {
      setSubmitNote("");
      onError("");
      onNotice(`Đã gửi duyệt sự kiện "${updated.title}" lên Đoàn Thanh niên.`);
      onUpdated(updated);
      invalidate();
    },
    onError: (e) => onError(describeError(e)),
  });

  const approveMutation = useMutation({
    mutationFn: () => apiModel.approveEvent(event.id),
    onSuccess: (updated) => {
      onError("");
      onNotice(`Đã phê duyệt sự kiện "${updated.title}" và mở đăng ký.`);
      onUpdated(updated);
      invalidate();
    },
    onError: (e) => onError(describeError(e)),
  });

  const revisionMutation = useMutation({
    mutationFn: () => apiModel.requestEventRevision(event.id, revisionNote),
    onSuccess: (updated) => {
      setRevisionOpen(false);
      setRevisionNote("");
      onError("");
      onNotice(`Đã gửi yêu cầu chỉnh sửa cho sự kiện "${updated.title}".`);
      onUpdated(updated);
      invalidate();
    },
    onError: (e) => onError(describeError(e)),
  });

  if (event.status === "DRAFT" || event.status === "REVISION_REQUESTED") {
    if (!canUpdate) return null;
    return (
      <div
        data-ui="event-approval-banner"
        className="mb-4 space-y-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3 text-xs"
      >
        {event.status === "REVISION_REQUESTED" && event.approvalNote && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
            <p className="font-bold">Yêu cầu chỉnh sửa từ Đoàn Thanh niên:</p>
            <p className="mt-0.5">{event.approvalNote}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={submitNote}
            maxLength={1000}
            onChange={(e) => setSubmitNote(e.target.value)}
            placeholder="Ghi chú kèm theo khi trình Đoàn duyệt (tuỳ chọn)…"
            className="h-8 flex-1 bg-white text-xs"
          />
          <Button size="sm" className="h-8 shrink-0" disabled={submitMutation.isPending} onClick={() => submitMutation.mutate()}>
            <Send size={13} /> {submitMutation.isPending ? "Đang gửi…" : "Gửi Đoàn duyệt"}
          </Button>
        </div>
      </div>
    );
  }

  if (event.status === "PENDING_APPROVAL") {
    return (
      <div
        data-ui="event-approval-banner"
        className="mb-4 space-y-2.5 rounded-xl border border-primary/30 bg-rose-50/50 p-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold text-primary">
            <Clock size={14} /> Đang chờ Đoàn Thanh niên phê duyệt
          </div>
          {canApprove && (
            <div className="flex items-center gap-1.5">
              <Button size="sm" className="h-8 text-xs" disabled={approveMutation.isPending} onClick={() => approveMutation.mutate()}>
                <CheckCircle2 size={13} /> Duyệt mở ĐK
              </Button>
              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setRevisionOpen((v) => !v)}>
                {revisionOpen ? <X size={13} /> : <MessageSquareWarning size={13} />}
                {revisionOpen ? "Đóng" : "Yêu cầu sửa"}
              </Button>
            </div>
          )}
        </div>
        {event.approvalNote && <p className="text-slate-600">Ghi chú CLB: {event.approvalNote}</p>}
        {canApprove && revisionOpen && (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={revisionNote}
              maxLength={1000}
              onChange={(e) => setRevisionNote(e.target.value)}
              placeholder="Nhập lý do / yêu cầu chỉnh sửa…"
              className="h-8 flex-1 bg-white text-xs"
            />
            <Button
              size="sm"
              variant="destructive"
              className="h-8 text-xs"
              disabled={!revisionNote.trim() || revisionMutation.isPending}
              onClick={() => revisionMutation.mutate()}
            >
              Gửi yêu cầu
            </Button>
          </div>
        )}
      </div>
    );
  }

  return null;
}
