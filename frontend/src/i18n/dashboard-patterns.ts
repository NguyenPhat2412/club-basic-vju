import type { SupportedLocale } from '@/types';
import type { PatternRule } from './chat-patterns';

export function createDashboardDynamicPatterns(
  translate: (text: string, locale: SupportedLocale) => string,
): PatternRule[] {
  return [
    {
      pattern: /^(\d+)\s+lĩnh vực hoạt động$/i,
      en: (_, count) => `${count} activity fields`,
      ja: (_, count) => `${count} 活動分野`,
    },
    {
      pattern: /^(\d+)\s+đã duyệt\s*·\s*(\d+)\s+tổng đơn$/i,
      en: (_, approved, total) => `${approved} approved · ${total} total`,
      ja: (_, approved, total) => `承認 ${approved} 件 · 計 ${total} 件`,
    },
    {
      pattern: /^(\d+)\s+sự kiện toàn trường sắp tới$/i,
      en: (_, count) => `${count} upcoming campus events`,
      ja: (_, count) => `今後の全学イベント ${count} 件`,
    },
    {
      pattern: /^(\d+)\s+hoạt động\s*·\s*(\d+)\s+TB chưa đọc$/i,
      en: (_, active, unread) => `${active} active · ${unread} unread notices`,
      ja: (_, active, unread) => `稼働 ${active} 件 · 未読通知 ${unread} 件`,
    },
    {
      pattern: /^BIỂU ĐỒ MỨC ĐỘ THAM GIA THEO\s+(\d+)\s+ĐƠN VỊ$/i,
      en: (_, count) => `PARTICIPATION ACROSS ${count} UNITS`,
      ja: (_, count) => `${count} 団体の参加状況グラフ`,
    },
    {
      pattern: /^(\d+)\s+sự kiện\s*·\s*(\d+)\/(\d+)\s+lượt điểm danh thực tế$/i,
      en: (_, events, checked, reg) => `${events} events · ${checked}/${reg} actual check-ins`,
      ja: (_, events, checked, reg) => `イベント ${events} 件 · 実出席 ${checked}/${reg} 名`,
    },
    {
      pattern: /^Tổng hợp toàn trường\s*\((\d+)\s+đơn vị\)$/i,
      en: (_, count) => `Campus-wide summary (${count} units)`,
      ja: (_, count) => `全学集計（${count} 団体）`,
    },
    {
      pattern: /^(\d+(?:\.\d+)?)%\s+đã dùng$/i,
      en: (_, pct) => `${pct}% used`,
      ja: (_, pct) => `${pct}% 使用済み`,
    },
    {
      pattern: /^(\d+)\s+tháng$/i,
      en: (_, count) => `${count} months`,
      ja: (_, count) => `${count} か月`,
    },
    {
      pattern: /^Hoạt động thường niên\s+(.+)$/i,
      en: (_, club) => `Annual Activities — ${club}`,
      ja: (_, club) => `${club} の年間活動`,
    },
    {
      pattern: /^Khoảnh khắc hoạt động\s*\((\d+)\)$/i,
      en: (_, count) => `Activity Moments (${count})`,
      ja: (_, count) => `活動のひとコマ (${count})`,
    },
    {
      pattern: /^Sẵn sàng đồng hành cùng\s+(.+?)\s*\?$/i,
      en: (_, club) => `Ready to join ${club}?`,
      ja: (_, club) => `${club} と一緒に活動しませんか？`,
    },
    {
      pattern: /^Thực hiện bởi:\s*(.+)$/i,
      en: (_, actor) => `Performed by: ${actor}`,
      ja: (_, actor) => `実行者: ${actor}`,
    },
    {
      pattern: /^Quay lại\s+(.+)$/i,
      en: (_, dest) => `Back to ${translate(dest, 'en')}`,
      ja: (_, dest) => `${translate(dest, 'ja')} に戻る`,
    },
    {
      pattern: /^(\d+)\s+thông báo gần đây$/i,
      en: (_, count) => `${count} recent notifications`,
      ja: (_, count) => `最近の通知 ${count} 件`,
    },
    {
      pattern: /^Hiệu suất theo Ban\s*·\s*(.+)$/i,
      en: (_, unit) => `Department Performance · ${unit}`,
      ja: (_, unit) => `部署別パフォーマンス · ${unit}`,
    },
    {
      pattern: /^(\d+)\/(\d+)\s+CLB hoạt động$/i,
      en: (_, active, total) => `${active}/${total} active clubs`,
      ja: (_, active, total) => `活動中クラブ ${active}/${total}`,
    },
    {
      pattern: /^Trùng khung giờ\s*\((\d+)\s+sự kiện\)$/i,
      en: (_, count) => `Overlapping time slot (${count} events)`,
      ja: (_, count) => `日程重複（${count} 件）`,
    },
    {
      pattern: /^Xem thêm\s+(\d+)\s+CLB trùng giờ$/i,
      en: (_, count) => `Show ${count} more conflicting clubs`,
      ja: (_, count) => `他 ${count} 団体の重複を表示`,
    },
    {
      pattern: /^(\d+)\s+sự kiện trùng khung giờ liên đơn vị$/i,
      en: (_, count) => `${count} cross-unit overlapping events`,
      ja: (_, count) => `団体間重複イベント ${count} 件`,
    },
    {
      pattern: /^(\d+)\s+đơn vị\s*·\s*(\d+)\s+sự kiện$/i,
      en: (_, units, events) => `${units} units · ${events} events`,
      ja: (_, units, events) => `${units} 団体 · ${events} イベント`,
    },
    {
      pattern: /^Chứng nhận tham gia:\s*(.+)$/i,
      en: (_, title) => `Participation Certificate: ${title}`,
      ja: (_, title) => `参加証明書: ${title}`,
    },
    {
      pattern: /^Nhắc xác nhận chứng nhận:\s*(.+)$/i,
      en: (_, title) => `Certificate Confirmation Reminder: ${title}`,
      ja: (_, title) => `証明書確認リマインダー: ${title}`,
    },
    {
      pattern: /^Cập nhật tiến độ:\s*(.+)$/i,
      en: (_, title) => `Progress Update: ${title}`,
      ja: (_, title) => `進捗更新: ${title}`,
    },
    {
      pattern: /^Khám phá\s*\((\d+)\)$/i,
      en: (_, count) => `Discover (${count})`,
      ja: (_, count) => `探す (${count})`,
    },
    {
      pattern: /^Của tôi\s*\((\d+)\)$/i,
      en: (_, count) => `Mine (${count})`,
      ja: (_, count) => `参加予定 (${count})`,
    },
    {
      pattern: /^Tất cả\s+(\d+)\s+đơn vị$/i,
      en: (_, count) => `All ${count} units`,
      ja: (_, count) => `全 ${count} 団体`,
    },
    {
      pattern: /^Toàn trường\s*\((\d+)\s+đơn vị\)$/i,
      en: (_, count) => `University-wide (${count} units)`,
      ja: (_, count) => `全学（${count} 団体）`,
    },
    {
      pattern: /^(\d+)\s+CLB\s*·\s*(\d+)\s+ĐTN$/i,
      en: (_, clubs, yu) => `${clubs} Clubs · ${yu} Youth Union`,
      ja: (_, clubs, yu) => `${clubs} クラブ · ${yu} 青年団`,
    },
    {
      pattern: /^Hoạt động chung\s*\((\d+)\)$/i,
      en: (_, count) => `General Activities (${count})`,
      ja: (_, count) => `一般活動 (${count})`,
    },
    {
      pattern: /^Thường kỳ nội bộ\s*\((\d+)\)$/i,
      en: (_, count) => `Internal Recurring (${count})`,
      ja: (_, count) => `定例部内活動 (${count})`,
    },
    {
      pattern: /^Việc được giao\s*\((\d+)\)$/i,
      en: (_, count) => `Assigned Tasks (${count})`,
      ja: (_, count) => `担当タスク (${count})`,
    },
    {
      pattern: /^Lịch cá nhân\s*\((\d+)\)$/i,
      en: (_, count) => `Personal Schedule (${count})`,
      ja: (_, count) => `個人スケジュール (${count})`,
    },
    {
      pattern: /^Toàn bộ\s+(\d+)\s+phân hệ$/i,
      en: (_, count) => `All ${count} modules`,
      ja: (_, count) => `全 ${count} モジュール`,
    },
    {
      pattern: /^(\d+)\s+sự kiện đã chốt sổ$/i,
      en: (_, count) => `${count} locked events`,
      ja: (_, count) => `確定済イベント ${count} 件`,
    },
    {
      pattern: /^Cộng tác:\s*(.+)$/i,
      en: (_, partners) => `Co-hosts: ${translate(partners, 'en')}`,
      ja: (_, partners) => `共催: ${translate(partners, 'ja')}`,
    },
    {
      pattern: /^Đăng nhập bằng Google\s*\((@.+)\)$/i,
      en: (_, domain) => `Sign in with Google (${domain})`,
      ja: (_, domain) => `Google でログイン (${domain})`,
    },
    {
      pattern: /^PNG, JPG, WEBP, GIF\s*·\s*tối đa\s+(\d+)\s+MB$/i,
      en: (_, mb) => `PNG, JPG, WEBP, GIF · max ${mb} MB`,
      ja: (_, mb) => `PNG, JPG, WEBP, GIF · 最大 ${mb} MB`,
    },
  ];
}
