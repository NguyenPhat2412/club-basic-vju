import type {
  SupportTicketCategory,
  SupportTicketSeverity,
  SupportTicketStatus,
} from "@/types";

export const SUPPORT_CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  BUG: "Báo lỗi kỹ thuật",
  ACCOUNT: "Tài khoản & Đăng nhập",
  PERMISSION: "Phân quyền & Truy cập",
  FEEDBACK: "Góp ý cải thiện",
  OTHER: "Hỗ trợ khác",
};

export const SUPPORT_SEVERITY_LABELS: Record<SupportTicketSeverity, string> = {
  LOW: "Thấp",
  MEDIUM: "Trung bình",
  HIGH: "Cao",
  CRITICAL: "Nghiêm trọng",
};

export const SUPPORT_STATUS_LABELS: Record<SupportTicketStatus, string> = {
  OPEN: "Mới tiếp nhận",
  IN_PROGRESS: "Đang xử lý",
  RESOLVED: "Đã khắc phục",
  CLOSED: "Đã đóng",
};

/**
 * Strictly validates an external support channel URL on the client as defense-in-depth
 * (mirrors SystemSettingsServiceImpl.sanitizeSupportUrl on the backend).
 * Rejects javascript:, data:, vbscript:, protocol-relative //, control characters, and spaces.
 */
export function sanitizeExternalSupportHref(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (/[\u0000-\u001f\u007f\s]/.test(trimmed)) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("https://") || lower.startsWith("http://")) {
    const rest = trimmed.slice(lower.indexOf("://") + 3);
    if (!rest || rest.startsWith("/")) return null;
    return trimmed;
  }
  if (lower.startsWith("mailto:") && trimmed.length > 7 && trimmed.includes("@")) {
    return trimmed;
  }
  return null;
}

/**
 * Strictly validates an internal page path (must start with single / and contain no angle brackets or spaces).
 */
export function sanitizeInternalPagePath(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) return null;
  const lower = trimmed.toLowerCase();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    lower.includes("javascript:") ||
    lower.includes("data:") ||
    lower.includes("vbscript:") ||
    /[<>"'\s\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}
