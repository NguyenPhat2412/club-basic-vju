import { getPresentationLocale } from "@/i18n/config";
import { translateUiText } from "@/i18n/translator";

export const NAV_LABEL_FALLBACKS: Record<string, { en: string; ja: string }> = {
  "Sự kiện các CLB": { en: "Club Events", ja: "クラブイベント" },
  "Loại hoạt động": { en: "Activity Types", ja: "活動カテゴリ" },
  "Danh mục loại hoạt động": { en: "Activity Type Catalog", ja: "活動カテゴリ一覧" },
  "Chứng nhận": { en: "Certificates", ja: "証明書管理" },
  "Quản lý & Thống kê Chứng nhận": { en: "Certificate Management & Stats", ja: "証明書管理・統計" },
  "Công việc & Lịch cá nhân": { en: "Tasks & Personal Schedule", ja: "タスク・個人スケジュール" },
  "Lịch & Việc": { en: "Schedule & Tasks", ja: "予定・タスク" },
  "Nhân sự & Tuyển quân": { en: "Members & Recruitment", ja: "メンバー・募集" },
  "Thành viên & Tuyển quân": { en: "Members & Recruitment", ja: "メンバー・募集" },
  "Ban chuyên môn": { en: "Departments", ja: "専門部署" },
  "Các ban hoạt động": { en: "Departments", ja: "専門部署" },
  "Tuyển thành viên": { en: "Recruitment", ja: "部員募集" },
  "Tuyển thành viên & Hồ sơ": { en: "Member Recruitment & Applications", ja: "部員募集・入部申請" },
  "Tuyển thành viên & Đợt tuyển": { en: "Member Recruitment Rounds", ja: "部員募集期設定" },
  "Tài liệu CLB": { en: "Club Documents", ja: "クラブ資料" },
  "Kho tài liệu & Văn bản": { en: "Club Documents & Templates", ja: "クラブ資料・申請書類" },
  "Quỹ CLB": { en: "Club Finance", ja: "クラブ会計" },
  "Quỹ & Thu – Chi": { en: "Finance & Ledger", ja: "会計・収支" },
  "Quỹ & Thu – Chi CLB": { en: "Club Finance & Ledger", ja: "クラブ会計・収支管理" },
  "Biểu quyết": { en: "Polls", ja: "内部投票" },
  "Biểu quyết nội bộ": { en: "Club Internal Polls", ja: "クラブ内部投票" },
  "Không gian & Chat CLB": { en: "Club Workspace & Chat", ja: "クラブスペース・チャット" },
  "Đơn của tôi": { en: "My Applications", ja: "入部申請" },
  "Đơn ứng tuyển của tôi": { en: "My Applications", ja: "入部申請履歴" },
  "Hoạt động & Tài liệu": { en: "Activities & Documents", ja: "活動・資料" },
  "Cổng thông tin": { en: "Information Portal", ja: "情報ポータル" },
  "Hệ thống CLB sinh viên": { en: "Student Club System", ja: "学生クラブ管理システム" },
  "Không gian quản lý CLB": { en: "Club Management Workspace", ja: "クラブ管理ワークスペース" },
  "Người dùng": { en: "Users", ja: "ユーザー" },
  "Phân quyền": { en: "Roles & Permissions", ja: "権限管理" },
  "Phát thông báo": { en: "Broadcasts", ja: "一斉通知" },
  "Tài liệu hệ thống": { en: "System Docs", ja: "システム文書" },
  "Nhật ký hệ thống": { en: "Audit Logs", ja: "監査ログ" },
  "Phiếu hỗ trợ": { en: "Support Tickets", ja: "サポート管理" },
  "Hỗ trợ & Báo lỗi": { en: "Support & Bug Report", ja: "サポート・不具合報告" },
  "Hỗ trợ": { en: "Support", ja: "サポート" },
  "Hồ sơ": { en: "Profile", ja: "プロフィール" },
  "Thông báo": { en: "Notifications", ja: "通知" },
  "Văn bản & Điều phối": { en: "Documents & Coordination", ja: "文書・調整" },
  "Kế hoạch chỉ đạo": { en: "Directives", ja: "青年団計画" },
  "Kế hoạch & Phối hợp": { en: "Directives & Collab", ja: "計画・共催" },
  "Quản lý các CLB": { en: "Club Oversight", ja: "クラブ管理" },
  "Sự kiện & Chứng nhận": { en: "Events & Certificates", ja: "イベント・証明書" },
  "Quản lý Báo lỗi & Hỗ trợ": { en: "Support & Bug Reports", ja: "不具合報告・サポート管理" },
  "Thu gọn menu": { en: "Collapse sidebar", ja: "サイドバーを折りたたむ" },
  "Mở rộng menu": { en: "Expand sidebar", ja: "サイドバーを展開" },
  "Đóng menu": { en: "Close menu", ja: "メニューを閉じる" },
  "Kế hoạch năm": { en: "Annual Plan", ja: "年間計画" },
  "Kế hoạch năm học": { en: "Academic Year Plan", ja: "年間活動計画" },
};

export function translateNavLabel(text: string, locale: ReturnType<typeof getPresentationLocale>): string {
  if (locale === "vi") return text;
  const fallback = NAV_LABEL_FALLBACKS[text]?.[locale];
  if (fallback) return fallback;
  return translateUiText(text, locale);
}
