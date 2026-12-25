"use client";

import { useMutation } from "@tanstack/react-query";
import { Ban, CheckCircle2, Eye, Lock, LockOpen, Pencil, Trash2 } from "lucide-react";
import { apiModel, ClubEvent } from "@/lib/api";
import { ModalShell } from "@/components/shared/Overlays";
import { RowAction } from "@/components/shared/TableRowActions";
import { describeError } from "@/components/shared/ListPage";

export type EventLifecycleIntent =
  | { kind: "delete"; event: ClubEvent }
  | { kind: "cancel"; event: ClubEvent };

export function buildEventRowActions({
  ev,
  canAttendance,
  canUpdate,
  onSelect,
  onEdit,
  onStatusChange,
  onRequestIntent,
}: {
  ev: ClubEvent;
  canAttendance: boolean;
  canUpdate: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onStatusChange: (event: ClubEvent, status: string, notice: string) => void;
  onRequestIntent: (intent: EventLifecycleIntent) => void;
}): RowAction[] {
  const actions: RowAction[] = [
    { icon: <Eye />, label: canAttendance ? "Xem & Điểm danh" : "Xem chi tiết", onClick: onSelect },
  ];
  if (!canUpdate) return actions;

  actions.push({ icon: <Pencil />, label: "Cập nhật thông tin", onClick: onEdit });

  const hasConcreteTimes = Boolean(ev.startTime && ev.endTime);

  if (ev.status === "OPEN_REGISTRATION") {
    actions.push({
      icon: <Lock />,
      label: "Khoá đăng ký",
      onClick: () => onStatusChange(ev, "CLOSED_REGISTRATION", `Đã khoá đăng ký sự kiện "${ev.title}".`),
    });
  } else if (
    ev.status === "CLOSED_REGISTRATION" ||
    ((ev.status === "DRAFT" || ev.status === "PLAN_APPROVED") && hasConcreteTimes)
  ) {
    actions.push({
      icon: <LockOpen />,
      label: ev.status === "CLOSED_REGISTRATION" ? "Mở khoá đăng ký" : "Mở đăng ký ngay",
      onClick: () => onStatusChange(ev, "OPEN_REGISTRATION", `Đã mở đăng ký sự kiện "${ev.title}".`),
    });
  }

  if (ev.status === "OPEN_REGISTRATION" || ev.status === "CLOSED_REGISTRATION") {
    actions.push({
      icon: <CheckCircle2 />,
      label: "Đánh dấu hoàn thành",
      onClick: () => onStatusChange(ev, "COMPLETED", `Đã đánh dấu hoàn thành sự kiện "${ev.title}".`),
    });
  }

  if (
    !ev.attendanceLockedAt &&
    (ev.status === "DRAFT" ||
      ev.status === "PLAN_APPROVED" ||
      ev.status === "OPEN_REGISTRATION" ||
      ev.status === "CLOSED_REGISTRATION")
  ) {
    actions.push({
      icon: <Ban />,
      label: "Huỷ sự kiện",
      danger: true,
      onClick: () => onRequestIntent({ kind: "cancel", event: ev }),
    });
  }

  if (!ev.attendanceLockedAt) {
    actions.push({
      icon: <Trash2 />,
      label: "Xoá sự kiện",
      danger: true,
      onClick: () => onRequestIntent({ kind: "delete", event: ev }),
    });
  }

  return actions;
}

export function EventLifecycleConfirmModal({
  clubId,
  intent,
  onClose,
  onDone,
  onError,
}: {
  clubId: string;
  intent: EventLifecycleIntent | null;
  onClose: () => void;
  onDone: (ev: ClubEvent, kind: EventLifecycleIntent["kind"]) => void;
  onError: (msg: string) => void;
}) {
  const mut = useMutation({
    mutationFn: async () => {
      if (!intent) return;
      if (intent.kind === "delete") {
        await apiModel.deleteEvent(clubId, intent.event.id);
      } else {
        await apiModel.updateEvent(clubId, intent.event.id, { status: "CANCELLED" });
      }
    },
    onSuccess: () => {
      if (!intent) return;
      onDone(intent.event, intent.kind);
      onClose();
    },
    onError: (e) => onError(describeError(e)),
  });

  const isDelete = intent?.kind === "delete";
  return (
    <ModalShell
      open={!!intent}
      onClose={onClose}
      title={isDelete ? "Xoá vĩnh viễn sự kiện" : "Xác nhận huỷ sự kiện"}
      icon={isDelete ? <Trash2 /> : <Ban />}
      size="sm"
      onSubmit={() => mut.mutate()}
      submitLabel={isDelete ? "Xoá sự kiện" : "Huỷ sự kiện"}
      submitDanger
      submitLoading={mut.isPending}
    >
      {intent && (
        <div className="space-y-2.5 text-sm text-foreground">
          <p>
            Bạn có chắc chắn muốn {isDelete ? "xoá vĩnh viễn" : "huỷ"} sự kiện{" "}
            <strong>{intent.event.title}</strong>?
          </p>
          <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-800">
            {isDelete
              ? "Hành động này không thể hoàn tác. Dữ liệu đăng ký và điểm danh chưa chốt của sự kiện này sẽ bị xoá theo."
              : "Sự kiện sẽ chuyển sang trạng thái Đã huỷ, gửi thông báo tới người đã đăng ký và huỷ các công việc mở liên quan."}
          </p>
          {mut.error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {describeError(mut.error)}
            </p>
          )}
        </div>
      )}
    </ModalShell>
  );
}
