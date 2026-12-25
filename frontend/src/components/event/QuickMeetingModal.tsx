"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { QrCode } from "lucide-react";
import { apiModel, ClubEvent, Department } from "@/lib/api";
import { toLocalInput } from "@/forms/event/event-form";
import { ModalShell } from "@/components/shared/Overlays";
import { describeError } from "@/components/shared/ListPage";
import { FormField, Input, Select } from "@/components/ui/input";

const DEFAULT_MEETING_DURATION_MS = 90 * 60_000;

function defaultQuickStartInput(): string {
  const target = new Date(Date.now() + 15 * 60_000);
  const mins = Math.ceil(target.getMinutes() / 5) * 5;
  target.setMinutes(mins, 0, 0);
  return toLocalInput(target.toISOString());
}

type QuickMeetingModalProps = {
  clubId: string;
  open: boolean;
  canOpenDirectly: boolean;
  /** False for department officers: they may only create events for the listed departments. */
  allowClubWide: boolean;
  departments: Department[];
  onClose: () => void;
  onCreated: (ev: ClubEvent) => void;
  onError: (msg: string) => void;
};

export function QuickMeetingModal(props: QuickMeetingModalProps) {
  if (!props.open) return null;
  return <QuickMeetingModalForm {...props} />;
}

function QuickMeetingModalForm({
  clubId,
  canOpenDirectly,
  allowClubWide,
  departments,
  onClose,
  onCreated,
  onError,
}: QuickMeetingModalProps) {
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState(defaultQuickStartInput);
  const [location, setLocation] = useState("");
  const [departmentId, setDepartmentId] = useState(allowClubWide ? "" : (departments[0]?.id ?? ""));

  const [openedAt] = useState(() => Date.now());
  const startMs = startTime ? new Date(startTime).getTime() : NaN;
  const startInPast = !Number.isNaN(startMs) && startMs <= openedAt;
  const timeError = startInPast ? "Thời gian bắt đầu phải ở trong tương lai." : undefined;

  const createMutation = useMutation({
    mutationFn: () => {
      const startDate = new Date(startTime);
      const startIso = startDate.toISOString();
      const endIso = new Date(startDate.getTime() + DEFAULT_MEETING_DURATION_MS).toISOString();
      return apiModel.createEvent(clubId, {
        title: title.trim(),
        eventType: "MEETING",
        startTime: startIso,
        endTime: endIso,
        registrationDeadline: startIso,
        location: location.trim() || undefined,
        departmentId: departmentId || undefined,
        allowCtv: false,
        allowPublicAttendees: false,
        requiresSubmission: false,
        status: canOpenDirectly ? "OPEN_REGISTRATION" : "PENDING_APPROVAL",
      });
    },
    onSuccess: (created) => {
      onCreated(created);
      onClose();
    },
    onError: (err) => onError(describeError(err)),
  });

  const canSubmit = Boolean(title.trim() && startTime && !Number.isNaN(startMs) && !startInPast);

  return (
    <ModalShell
      open
      onClose={onClose}
      title="Họp nhanh & Điểm danh QR"
      icon={<QrCode />}
      onSubmit={() => createMutation.mutate()}
      submitLabel={canOpenDirectly ? "Tạo & Mở điểm danh QR" : "Tạo buổi họp nhanh"}
      submitLoading={createMutation.isPending}
      submitDisabled={!canSubmit}
    >
      {createMutation.error && (
        <div role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
          {describeError(createMutation.error)}
        </div>
      )}

      <FormField label="Tên buổi họp / sinh hoạt" required>
        <Input
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ví dụ: Họp BCN tuần 12, Sinh hoạt định kỳ…"
          autoFocus
        />
      </FormField>

      <FormField label="Thời gian bắt đầu" required error={timeError}>
        <Input
          type="datetime-local"
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
        />
      </FormField>

      <div className={departments.length > 0 ? "grid items-start gap-3 sm:grid-cols-2" : undefined}>
        <FormField label="Địa điểm">
          <Input
            value={location}
            maxLength={300}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Phòng 402 VJU / Google Meet…"
          />
        </FormField>
        {departments.length > 0 && (
          <FormField label="Ban tổ chức">
            <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              {allowClubWide && <option value="">Toàn câu lạc bộ</option>}
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </FormField>
        )}
      </div>

      <p className="rounded-lg bg-secondary/45 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
        {canOpenDirectly
          ? "Mặc định thời lượng 90 phút, phạm vi nội bộ CLB (thành viên quét QR không cần đăng ký trước) và mở thẳng ngăn điểm danh sau khi tạo."
          : "Mặc định thời lượng 90 phút, phạm vi nội bộ CLB. Lịch sẽ được gửi duyệt nhanh trước khi mở mã QR điểm danh."}
      </p>
    </ModalShell>
  );
}
