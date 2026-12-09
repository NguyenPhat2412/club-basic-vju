"use client";

import { useState } from "react";
import { CalendarClock, X } from "lucide-react";
import { Application } from "@/lib/api";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { interviewRsvpLabel } from "@/forms/application/invitation-helpers";
import { BatchInterviewModal } from "./BatchInterviewModal";

export function ApplicationStatusWithRsvp({ application }: { application: Application }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex flex-wrap items-center gap-1">
        <StatusBadge status={application.status} />
        {application.interviewAverageScore != null && (
          <Badge tone="primary" dot={false}>
            ★ {application.interviewAverageScore.toFixed(1)}
          </Badge>
        )}
      </div>
      {application.interviewAt && application.status === "PENDING" && (() => {
        const r = interviewRsvpLabel(application.interviewRsvpStatus);
        const tone = r.variant === "success" ? "success" : r.variant === "warning" ? "pending" : "neutral";
        return <Badge tone={tone} dot={false}>{r.label}</Badge>;
      })()}
    </div>
  );
}

export function BatchInterviewToolbar({
  clubId,
  selectedApps,
  onClear,
  onScheduled,
}: {
  clubId: string;
  selectedApps: Application[];
  onClear: () => void;
  onScheduled: (count: number) => void;
}) {
  const [open, setOpen] = useState(false);

  if (selectedApps.length === 0) return null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/20 bg-primary/5 px-3 py-2 text-xs sm:px-4">
        <span className="font-bold text-primary">
          Đã chọn {selectedApps.length} đơn để hẹn lịch phỏng vấn
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            className="h-7 px-2.5 text-xs font-bold"
            onClick={() => setOpen(true)}
          >
            <CalendarClock size={13} /> Hẹn phỏng vấn hàng loạt
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={onClear}
          >
            <X size={13} /> Bỏ chọn
          </Button>
        </div>
      </div>

      <BatchInterviewModal
        open={open}
        clubId={clubId}
        applications={selectedApps}
        onClose={() => setOpen(false)}
        onScheduled={(count) => {
          onClear();
          onScheduled(count);
        }}
      />
    </>
  );
}
