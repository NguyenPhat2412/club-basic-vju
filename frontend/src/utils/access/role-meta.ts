import type { Role, Scope } from "@/types";
import { getPresentationLocale } from "@/i18n/config";
import { translateUiText } from "@/i18n/translator";

export type SystemRoleMeta = {
  code: string;
  label: string;
  description: string;
  scope: Scope;
  weight: number;
};

export const SYSTEM_ROLE_META: Record<string, SystemRoleMeta> = {
  SYSTEM_ADMIN: {
    code: "SYSTEM_ADMIN",
    label: "Quản trị hệ thống",
    description: "Toàn quyền trên hệ thống",
    scope: "GLOBAL",
    weight: 5,
  },
  YOUTH_UNION_LEADER: {
    code: "YOUTH_UNION_LEADER",
    label: "Thường trực BCH Đoàn",
    description:
      "Bí thư, Phó Bí thư và Thường trực BCH Đoàn trường: ban hành kế hoạch chỉ đạo, phê duyệt sự kiện CLB, nghiệm thu kết quả, cấp chứng nhận và quản lý các ban trực thuộc Đoàn.",
    scope: "CLUB",
    weight: 4.5,
  },
  YOUTH_UNION_OFFICER: {
    code: "YOUTH_UNION_OFFICER",
    label: "Ủy viên BCH Đoàn",
    description:
      "Ủy viên BCH Đoàn phụ trách mảng: soạn thảo kế hoạch triển khai về CLB, theo dõi tiến độ, nghiệm thu báo cáo và tổ chức hoạt động cấp Đoàn.",
    scope: "CLUB",
    weight: 3.5,
  },
  CLUB_PRESIDENT: {
    code: "CLUB_PRESIDENT",
    label: "Chủ nhiệm CLB",
    description: "Quản lý thông tin, ban và thành viên của CLB",
    scope: "CLUB",
    weight: 4,
  },
  CLUB_VICE_PRESIDENT: {
    code: "CLUB_VICE_PRESIDENT",
    label: "Phó chủ nhiệm CLB",
    description: "Quản lý thành viên và phân ban của CLB",
    scope: "CLUB",
    weight: 3,
  },
  CLUB_SECRETARY: {
    code: "CLUB_SECRETARY",
    label: "Thư ký / Hành chính CLB",
    description:
      "Quản lý điểm danh sự kiện, báo cáo điểm rèn luyện (ĐRL), cấp chứng nhận và lưu trữ kho tài liệu, văn bản CLB.",
    scope: "CLUB",
    weight: 2.5,
  },
  CLUB_TREASURER: {
    code: "CLUB_TREASURER",
    label: "Thủ quỹ CLB",
    description:
      "Phụ trách quản lý quỹ, thu chi minh bạch, lưu trữ chứng từ tài chính và báo cáo định kỳ cho Ban Chủ nhiệm.",
    scope: "CLUB",
    weight: 2.5,
  },
  DEPARTMENT_HEAD: {
    code: "DEPARTMENT_HEAD",
    label: "Trưởng ban",
    description: "Quản lý thông tin và thành viên của ban",
    scope: "DEPARTMENT",
    weight: 2,
  },
  DEPARTMENT_DEPUTY: {
    code: "DEPARTMENT_DEPUTY",
    label: "Phó ban",
    description:
      "Hỗ trợ Trưởng ban điều phối công việc, tổ chức sinh hoạt và điểm danh trong phạm vi Ban.",
    scope: "DEPARTMENT",
    weight: 1.8,
  },
  CLUB_MEMBER: {
    code: "CLUB_MEMBER",
    label: "Thành viên CLB",
    description: "Xem thông tin CLB, các ban và danh sách thành viên",
    scope: "CLUB",
    weight: 1,
  },
  CLUB_COLLABORATOR: {
    code: "CLUB_COLLABORATOR",
    label: "Cộng tác viên / Tập sự",
    description:
      "Thành viên tập sự hoặc cộng tác viên sự kiện: xem lịch hoạt động, nhận công việc được giao và trao đổi nhóm.",
    scope: "CLUB",
    weight: 0.8,
  },
};

export function getSystemRoleMeta(roleCode?: string | null): SystemRoleMeta | undefined {
  if (!roleCode) return undefined;
  return SYSTEM_ROLE_META[roleCode.trim().toUpperCase()];
}

export function roleDisplayLabel(role: {
  code?: string;
  roleCode?: string;
  name?: string;
  roleName?: string;
}): string {
  const code = role.code ?? role.roleCode;
  const raw = role.name ?? role.roleName ?? getSystemRoleMeta(code)?.label ?? code ?? "";
  return translateUiText(raw, getPresentationLocale());
}

export function roleDescription(role: Pick<Role, "code" | "description">): string {
  const raw = role.description?.trim() || getSystemRoleMeta(role.code)?.description || "";
  return raw ? translateUiText(raw, getPresentationLocale()) : "";
}
