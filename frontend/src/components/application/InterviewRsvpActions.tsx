"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, CheckCircle2, ClockAlert, Send } from "lucide-react";
import { apiModel, type ApplicationSummary } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import {
  buildGoogleCalendarInterviewUrl,
  interviewRsvpLabel,
} from "@/forms/application/invitation-helpers";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

export function InterviewRsvpActions({
  application,
  compact = false,
  onUpdated,
}: {
  application: ApplicationSummary;
  compact?: boolean;
  onUpdated?: () => void;
}) {
  const qc = useQueryClient();
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleNote, setRescheduleNote] = useState(application.interviewRsvpNote ?? "");

  const rsvpMutation = useMutation({
    mutationFn: (payload: { rsvpStatus: "CONFIRMED" | "RESCHEDULE_REQUESTED"; note?: string }) =>
      apiModel.respondInterviewRsvp(application.id, payload),
    onSuccess: (updated) => {
      setShowReschedule(false);
      qc.invalidateQueries({ queryKey: qk.myApplications() });
      qc.invalidateQueries({ queryKey: qk.myApplicationDetail(application.id) });
      toast.success(
        updated.interviewRsvpStatus === "CONFIRMED"
          ? "Đã xác nhận tham gia phỏng vấn với Ban Chủ nhiệm!"
          : "Đã gửi yêu cầu đổi lịch phỏng vấn tới Ban Chủ nhiệm!",
      );
      onUpdated?.();
    },
    onError: (err) => toast.error(describeError(err)),
  });

  if (!application.interviewAt) return null;

  const canRespond = application.status === "PENDING";
  const rsvpMeta = interviewRsvpLabel(application.interviewRsvpStatus);
  const rsvpTone =
    rsvpMeta.variant === "success"
      ? "success"
      : rsvpMeta.variant === "warning"
        ? "pending"
        : "neutral";
  const gcalUrl = buildGoogleCalendarInterviewUrl({
    clubName: application.clubName,
    interviewAt: application.interviewAt,
    interviewLocation: application.interviewLocation,
    interviewNote: application.interviewNote,
  });

  return (
    <div className="space-y-2 pt-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone={rsvpTone} dot={false}>
          {rsvpMeta.label}
        </Badge>
        {gcalUrl && (
          <a
            href={gcalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/5"
          >
            <CalendarPlus size={12} /> Lưu Google Calendar
          </a>
        )}
      </div>

      {application.interviewRsvpNote && (
        <p className="rounded-md bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
          Ghi chú đổi lịch của bạn: {application.interviewRsvpNote}
        </p>
      )}

      {canRespond && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={application.interviewRsvpStatus === "CONFIRMED" ? "outline" : "default"}
            className={compact ? "h-7 px-2.5 text-[11px]" : "h-8 px-3 text-xs"}
            disabled={rsvpMutation.isPending || application.interviewRsvpStatus === "CONFIRMED"}
            onClick={() => rsvpMutation.mutate({ rsvpStatus: "CONFIRMED" })}
          >
            <CheckCircle2 size={12} />
            {application.interviewRsvpStatus === "CONFIRMED" ? "Đã xác nhận" : "Xác nhận tham gia"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={compact ? "h-7 px-2.5 text-[11px]" : "h-8 px-3 text-xs"}
            disabled={rsvpMutation.isPending}
            onClick={() => setShowReschedule((v) => !v)}
          >
            <ClockAlert size={12} /> Xin đổi lịch
          </Button>
        </div>
      )}

      {showReschedule && canRespond && (
        <div className="flex flex-col gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 p-2 sm:flex-row">
          <Input
            maxLength={500}
            value={rescheduleNote}
            onChange={(e) => setRescheduleNote(e.target.value)}
            placeholder="Nhập khung giờ bạn rảnh / lý do đổi lịch..."
            className="h-8 bg-white text-xs"
          />
          <Button
            type="button"
            size="sm"
            className="h-8 shrink-0 px-3 text-xs"
            disabled={!rescheduleNote.trim() || rsvpMutation.isPending}
            onClick={() =>
              rsvpMutation.mutate({
                rsvpStatus: "RESCHEDULE_REQUESTED",
                note: rescheduleNote.trim(),
              })
            }
          >
            <Send size={12} /> Gửi đề xuất
          </Button>
        </div>
      )}
    </div>
  );
}
