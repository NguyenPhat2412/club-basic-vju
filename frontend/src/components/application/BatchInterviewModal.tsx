"use client";

import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CalendarClock, Send } from "lucide-react";
import { apiModel, Application } from "@/lib/api";
import { ModalShell } from "@/components/shared/Overlays";
import { describeError } from "@/components/shared/ListPage";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { fromDateTimeLocalInput } from "@/forms/application/interview-scheduling";
import { formatDateTime } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

const INTERVAL_OPTIONS = [
  { value: "0", label: "Cùng 1 khung giờ (phỏng vấn nhóm / gặp mặt chung)" },
  { value: "15", label: "Tự động giãn ca 15 phút / ứng viên" },
  { value: "20", label: "Tự động giãn ca 20 phút / ứng viên" },
  { value: "30", label: "Tự động giãn ca 30 phút / ứng viên" },
  { value: "45", label: "Tự động giãn ca 45 phút / ứng viên" },
];

export function BatchInterviewModal({
  open,
  clubId,
  applications,
  onClose,
  onScheduled,
}: {
  open: boolean;
  clubId: string;
  applications: Application[];
  onClose: () => void;
  onScheduled: (count: number) => void;
}) {
  const [firstAtLocal, setFirstAtLocal] = useState("");
  const [intervalMinutes, setIntervalMinutes] = useState("20");
  const [location, setLocation] = useState("");
  const [note, setNote] = useState("");

  const previewSlots = useMemo(() => {
    const firstIso = fromDateTimeLocalInput(firstAtLocal);
    if (!firstIso) return [];
    const baseMs = new Date(firstIso).getTime();
    const stepMs = (Number(intervalMinutes) || 0) * 60_000;
    return applications.map((app, idx) => ({
      id: app.id,
      name: app.applicantName || app.applicantEmail || app.id.slice(0, 8),
      slotIso: new Date(baseMs + idx * stepMs).toISOString(),
    }));
  }, [applications, firstAtLocal, intervalMinutes]);

  const mutation = useMutation({
    mutationFn: () => {
      const firstIso = fromDateTimeLocalInput(firstAtLocal);
      if (!firstIso) throw new Error("Vui lòng chọn thời gian bắt đầu hợp lệ.");
      return apiModel.batchScheduleApplicationInterviews(clubId, {
        applicationIds: applications.map((a) => a.id),
        firstInterviewAt: firstIso,
        intervalMinutes: Number(intervalMinutes) || 0,
        interviewLocation: location.trim(),
        interviewNote: note.trim() || undefined,
      });
    },
    onSuccess: (res) => {
      toast.success(
        `Đã hẹn phỏng vấn & gửi thông báo email cho ${res.scheduled.length} ứng viên${res.skipped.length ? ` (bỏ qua ${res.skipped.length})` : ""}.`,
      );
      onScheduled(res.scheduled.length);
      onClose();
    },
    onError: (err) => toast.error(describeError(err)),
  });

  if (!open) return null;

  const canSubmit =
    applications.length > 0 &&
    Boolean(fromDateTimeLocalInput(firstAtLocal)) &&
    location.trim().length > 0;

  return (
    <ModalShell
      open={open}
      title={`Hẹn lịch phỏng vấn hàng loạt (${applications.length} ứng viên)`}
      onClose={onClose}
      size="lg"
    >
      <div className="space-y-3.5">
        <p className="text-xs text-muted-foreground">
          Hệ thống tự động gửi thông báo trong ứng dụng kèm Email mời phỏng vấn & nút Google Calendar.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Thời gian bắt đầu ca đầu tiên" required>
            <Input
              type="datetime-local"
              value={firstAtLocal}
              onChange={(e) => setFirstAtLocal(e.target.value)}
            />
          </FormField>
          <FormField label="Chia khung giờ tự động">
            <Select value={intervalMinutes} onChange={(e) => setIntervalMinutes(e.target.value)}>
              {INTERVAL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField label="Địa điểm hoặc đường dẫn Google Meet" required>
          <Input
            maxLength={500}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="VD: Phòng 305 - Cơ sở Mỹ Đình hoặc https://meet.google.com/xxx-xxxx-xxx"
          />
        </FormField>

        <FormField label="Ghi chú chuẩn bị gửi ứng viên">
          <Textarea
            rows={2}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: Vui lòng có mặt trước 10 phút, mang theo thẻ sinh viên và chuẩn bị phần giới thiệu 2 phút."
          />
        </FormField>

        {previewSlots.length > 0 && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-primary">
              <CalendarClock size={13} /> Xem trước lịch phân ca ({previewSlots.length} ứng viên)
            </p>
            <ul className="max-h-36 space-y-1 overflow-y-auto text-xs">
              {previewSlots.map((slot, idx) => (
                <li key={slot.id} className="flex items-center justify-between gap-2 rounded bg-white/80 px-2 py-1">
                  <span className="truncate font-medium text-foreground">
                    {idx + 1}. {slot.name}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-bold text-primary">
                    {formatDateTime(slot.slotIso)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Huỷ
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canSubmit || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            <Send size={13} />
            {mutation.isPending ? "Đang gửi lịch..." : `Gửi lịch cho ${applications.length} ứng viên`}
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
