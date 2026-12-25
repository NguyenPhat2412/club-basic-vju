import { ReactNode } from "react";
import { getPresentationLocale } from "@/i18n/config";
import { translateKey, translateUiText } from "@/i18n/translator";
import { cn } from "@/lib/utils";

const tones = {
  // Restrained 60/30/10 chips (White + Structural Slate + VJU Crimson) — calm, rectangular, no oval pillitis
  primary: { box: "bg-primary/8 text-primary", text: "text-primary font-semibold", dot: "bg-primary" },
  success: { box: "bg-slate-100 text-slate-800", text: "text-slate-800 font-medium", dot: "bg-slate-800" },
  pending: { box: "bg-slate-100 text-slate-600", text: "text-slate-600 font-medium", dot: "bg-slate-400" },
  danger: { box: "bg-rose-50 text-rose-700", text: "text-rose-700 font-semibold", dot: "bg-rose-600" },
  neutral: { box: "bg-slate-100/80 text-slate-600", text: "text-slate-500 font-medium", dot: "bg-slate-300" },
} as const;

export type Tone = keyof typeof tones;

export function Badge({ tone = "neutral", children, className, dot = false }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap", tones[tone].box, className)}>
      {dot && <span className={cn("size-1.5 rounded-full", tones[tone].dot)} />}
      {children}
    </span>
  );
}

const STATUS: Record<string, { tone: Tone; label: string }> = {
  ACTIVE: { tone: "success", label: "Hoạt động" },
  APPROVED: { tone: "success", label: "Đã duyệt" },
  PENDING: { tone: "pending", label: "Chờ duyệt" },
  REJECTED: { tone: "danger", label: "Từ chối" },
  CANCELLED: { tone: "neutral", label: "Đã huỷ" },
  INACTIVE: { tone: "danger", label: "Vô hiệu hoá" },
  LOCKED: { tone: "pending", label: "Tạm khoá" },
  LEFT: { tone: "neutral", label: "Đã rời" },
  SUSPENDED: { tone: "pending", label: "Tạm đình chỉ" },
  DELETED: { tone: "danger", label: "Đã xoá" },
  DRAFT: { tone: "neutral", label: "Bản nháp" },
  PENDING_APPROVAL: { tone: "primary", label: "Chờ Đoàn duyệt" },
  REVISION_REQUESTED: { tone: "danger", label: "Yêu cầu sửa" },
  PLAN_APPROVED: { tone: "primary", label: "Đã duyệt kế hoạch" },
  OPEN_REGISTRATION: { tone: "success", label: "Đang mở đăng ký" },
  CLOSED_REGISTRATION: { tone: "pending", label: "Đã đóng đăng ký" },
  COMPLETED: { tone: "success", label: "Đã hoàn thành" },
  REGISTERED: { tone: "success", label: "Đã đăng ký" },
  PRESENT: { tone: "success", label: "Có mặt" },
  LATE: { tone: "pending", label: "Đi muộn" },
  EXCUSED: { tone: "pending", label: "Vắng có phép" },
  ABSENT: { tone: "danger", label: "Vắng mặt" },
  CTV: { tone: "pending", label: "Cộng tác viên" },
  MEMBER: { tone: "success", label: "Thành viên CLB" },
  ORGANIZER: { tone: "primary", label: "Ban tổ chức" },
  ATTENDEE: { tone: "neutral", label: "Người tham dự" },
  ISSUED: { tone: "success", label: "Đã cấp chứng nhận" },
  REVOKED: { tone: "danger", label: "Đã thu hồi" },
  TODO: { tone: "neutral", label: "Chưa bắt đầu" },
  IN_PROGRESS: { tone: "pending", label: "Đang thực hiện" },
  DONE: { tone: "primary", label: "Chờ nghiệm thu" },
  OVERDUE: { tone: "danger", label: "Quá hạn" },
  LOW: { tone: "neutral", label: "Thấp" },
  MEDIUM: { tone: "pending", label: "Trung bình" },
  HIGH: { tone: "danger", label: "Cao" },
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const known = STATUS[status] ?? { tone: "neutral" as Tone, label: status };
  const locale = getPresentationLocale();
  const resolvedLabel = label
    ? translateUiText(label, locale)
    : translateKey(locale, `status.${status}`, undefined, known.label);
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs whitespace-nowrap", tones[known.tone].text)}>
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", tones[known.tone].dot)} />
      {resolvedLabel}
    </span>
  );
}

export function CountBadge({ children }: { children: ReactNode }) {
  return <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-xs font-semibold text-secondary-foreground">{children}</span>;
}
