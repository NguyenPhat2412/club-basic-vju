import { ReactNode } from "react";
import { Building2, CalendarCheck2, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import { getPresentationLocale } from "@/i18n/config";
import { CLUB_MANAGEMENT_KEYS } from "@/hooks/useSession";
import { translateNavLabel } from "./navigation-labels";

export type SubNavItem = {
  href: string;
  label: string;
  tab?: string;
  tabs?: string[];
  tier?: "club" | "system";
  visible?: boolean;
};

export type NavParentGroup = {
  id: string;
  label: string;
  icon: ReactNode;
  items: SubNavItem[];
};

export type NavSection = {
  id: string;
  title?: string;
  groups: NavParentGroup[];
};

export function buildNavigationSections(params: {
  authenticated: boolean;
  mustChangePassword: boolean;
  can: (permissionKey: string) => boolean;
  hasGlobal?: (permissionKey: string) => boolean;
  isYouthUnionOfficer?: boolean;
  canViewUnionBook?: boolean;
  manageableClubCount?: number;
  chatEnabled?: boolean;
}): NavSection[] {
  const { authenticated, mustChangePassword, can, hasGlobal, manageableClubCount } = params;
  const { isYouthUnionOfficer = false, canViewUnionBook = false, chatEnabled = false } = params;
  const hasAnyPerm = (keys: string[]) => keys.some(can);
  const canGlobalRoleView = can("role.manage") || (hasGlobal ? hasGlobal("role.view") : can("role.view"));
  const canGlobalBroadcast = hasGlobal ? hasGlobal("notification.send") : can("notification.send");
  const canSystemDocuments = hasGlobal ? hasGlobal("document.view") : can("document.view");

  const canManageClub = CLUB_MANAGEMENT_KEYS.some(can);
  const canSystemAdmin =
    canGlobalRoleView || hasAnyPerm(["user.view", "audit.view", "setting.view", "support.ticket.view"]);
  const canClubDocs = hasAnyPerm(["document.view", "document.upload", "document.update", "document.delete", "document.restore"]);
  const canClubOrg =
    canManageClub ||
    hasAnyPerm(["club.create", "club.update", "club.active", "club.inactive", "department.create", "department.update", "department.activate", "department.inactive", "notification.send"]);
  const canClubMembers =
    canManageClub &&
    hasAnyPerm(["member.view", "member.view_detail", "member.add", "member.update", "member.remove", "department.member.view", "department.member.add", "department.member.remove", "permission.view", "permission.assign", "permission.revoke"]);
  const canClubRecruitment =
    canManageClub &&
    hasAnyPerm(["application.view", "application.view_detail", "application.review", "application.approve", "application.reject", "application.manage_form", "application.update"]);
  const canClubOps =
    canManageClub &&
    hasAnyPerm(["event.view", "event.create", "event.update", "event.attendance", "event.attendance_edit", "task.view", "task.create", "task.update", "task.verify", "chat.view", "chat.send", "chat.summarize"]);
  const canClubFinance = canManageClub && hasAnyPerm(["finance.view", "finance.manage"]);
  const canClubPolls = canManageClub && hasAnyPerm(["poll.view", "poll.create", "poll.vote"]);
  const canStudentClubSpace = hasAnyPerm(
    chatEnabled
      ? ["club.view", "member.view", "department.view", "event.view", "task.view", "chat.view", "chat.send"]
      : ["club.view", "member.view", "department.view", "event.view", "task.view"]
  );
  const showClubDirectory =
    canClubOrg &&
    (canSystemAdmin || can("club.create") || manageableClubCount === undefined || manageableClubCount > 1);

  // one sidebar entry per /management tab: that page has no tab bar of its own
  const mgmt = (tab: string, label: string, visible: boolean): SubNavItem => ({
    href: `/management?tab=${tab}`,
    tab,
    tabs: [tab],
    label,
    visible,
  });

  const rawSections: NavSection[] =
    isYouthUnionOfficer
      ? [
          {
            id: "sec-youth-union",
            groups: [
              {
                id: "grp-club",
                label: "Quản lý các CLB",
                icon: <Building2 size={15} />,
                items: [
                  mgmt("clubs", "Danh sách CLB", canClubOrg),
                  mgmt("overview", "Thống kê CLB", canClubOrg),
                ],
              },
              {
                id: "grp-activities",
                label: "Sự kiện & Chứng nhận",
                icon: <CalendarCheck2 size={15} />,
                items: [
                  {
                    href: "/management?tab=events",
                    tab: "events",
                    tabs: ["events", "annual-plan", "activity-types"],
                    label: "Sự kiện",
                    visible: canClubOps,
                  },
                  mgmt("certificates", "Chứng nhận", hasAnyPerm(["certificate.view", "certificate.issue"])),
                ],
              },
              {
                id: "grp-members",
                label: "Văn bản & Điều phối",
                icon: <UsersRound size={15} />,
                items: [
                  mgmt("directives", "Kế hoạch chỉ đạo", canClubOps || hasAnyPerm(["directive.view", "directive.create", "directive.manage"])),
                  mgmt("union-members", "Sổ Đoàn viên", canViewUnionBook),
                  mgmt("tasks", "Công việc", canClubOps),
                  mgmt("documents", "Tài liệu CLB", canManageClub && canClubDocs),
                  mgmt("departments", "Ban chuyên môn", canClubOrg || canClubMembers),
                ],
              },
              {
                id: "grp-personal",
                label: "Cá nhân",
                icon: <UserRound size={15} />,
                items: [
                  { href: "/profile", label: "Hồ sơ", visible: authenticated },
                  { href: "/schedule", label: "Lịch & Việc", visible: authenticated },
                  { href: "/notifications", label: "Thông báo", visible: authenticated },
                  { href: "/support", label: "Hỗ trợ", visible: authenticated },
                ],
              },
            ],
          },
        ]
      : canManageClub || canSystemAdmin
      ? [
          {
            id: "sec-admin",
            groups: [
              {
                id: "grp-club",
                label: "Câu lạc bộ",
                icon: <Building2 size={15} />,
                items: [
                  mgmt("clubs", "Danh sách CLB", showClubDirectory),
                  mgmt("overview", "Thống kê CLB", canClubOrg),
                  mgmt("settings", "Cài đặt CLB", canClubOrg),
                ],
              },
              {
                id: "grp-members",
                label: "Nhân sự & Tuyển quân",
                icon: <UsersRound size={15} />,
                items: [
                  {
                    href: canClubMembers ? "/management?tab=members" : "/management?tab=departments",
                    tab: canClubMembers ? "members" : "departments",
                    tabs: ["members", "departments"],
                    label: "Nhân sự",
                    visible: canClubMembers || canClubOrg,
                  },
                  {
                    href: "/management?tab=applications",
                    tab: "applications",
                    tabs: ["applications", "forms"],
                    label: "Tuyển thành viên",
                    visible: canClubRecruitment,
                  },
                ],
              },
              {
                id: "grp-activities",
                label: "Hoạt động CLB",
                icon: <CalendarCheck2 size={15} />,
                items: [
                  {
                    href: "/management?tab=events",
                    tab: "events",
                    tabs: ["events", "annual-plan", "certificates", "activity-types"],
                    label: "Sự kiện",
                    visible: canClubOps,
                  },
                  mgmt("tasks", "Công việc", canClubOps),
                  mgmt("directives", "Kế hoạch & Phối hợp", canClubOps || hasAnyPerm(["directive.view", "directive.respond", "event.cohost"])),
                  mgmt("finance", "Quỹ CLB", canClubFinance),
                  mgmt("polls", "Biểu quyết", canClubPolls),
                  mgmt("documents", "Tài liệu CLB", canManageClub && canClubDocs),
                ],
              },
              {
                id: "grp-sys",
                label: "Hệ thống",
                icon: <ShieldCheck size={15} />,
                items: [
                  { href: "/users", label: "Người dùng", visible: can("user.view") },
                  { href: "/roles", label: "Phân quyền", visible: canGlobalRoleView },
                  { href: "/notifications?tab=campaigns", label: "Phát thông báo", visible: canGlobalBroadcast },
                  { href: "/documents?tier=system", tier: "system", label: "Tài liệu hệ thống", visible: canSystemDocuments },
                  { href: "/audit-logs", label: "Nhật ký hệ thống", visible: can("audit.view") },
                  { href: "/support/admin", label: "Phiếu hỗ trợ", visible: can("support.ticket.view") },
                  { href: "/settings", label: "Cài đặt hệ thống", visible: can("setting.view") },
                ],
              },
              {
                id: "grp-personal",
                label: "Cá nhân",
                icon: <UserRound size={15} />,
                items: [
                  { href: "/profile", label: "Hồ sơ", visible: authenticated },
                  { href: "/clubs", label: "Khám phá CLB", visible: !canSystemAdmin },
                  { href: "/applications", label: "Đơn của tôi", visible: authenticated },
                  { href: "/schedule", label: "Lịch & Việc", visible: authenticated },
                  { href: "/notifications", label: "Thông báo", visible: authenticated },
                  { href: "/support", label: "Hỗ trợ", visible: authenticated },
                ],
              },
            ],
          },
        ]
      : [
          {
            id: "sec-student-clubs",
            groups: [
              {
                id: "grp-student-clubs",
                label: "Câu lạc bộ của tôi",
                icon: <Building2 size={15} />,
                items: [
                  { href: "/clubs", label: "Khám phá câu lạc bộ", visible: true },
                  { href: "/memberships", label: "CLB đang tham gia", visible: authenticated },
                  {
                    href: chatEnabled ? "/management?tab=chat" : "/management?tab=overview",
                    tab: chatEnabled ? "chat" : "overview",
                    tabs: chatEnabled
                      ? ["clubs", "overview", "members", "departments", "events", "tasks", "documents", "chat"]
                      : ["clubs", "overview", "members", "departments", "events", "tasks", "documents"],
                    label: chatEnabled ? "Không gian & Chat CLB" : "Không gian CLB",
                    visible: authenticated && canStudentClubSpace,
                  },
                  { href: "/applications", label: "Đơn ứng tuyển của tôi", visible: authenticated },
                ],
              },
            ],
          },
          {
            id: "sec-student-activities",
            groups: [
              {
                id: "grp-student-activities",
                label: "Hoạt động & Tài liệu",
                icon: <CalendarCheck2 size={15} />,
                items: [
                  { href: "/events", label: "Sự kiện các CLB", visible: true },
                  { href: "/schedule", label: "Công việc & Lịch cá nhân", visible: authenticated },
                  { href: "/documents", label: "Tài liệu & Quy chế", visible: authenticated },
                ],
              },
            ],
          },
          {
            id: "sec-student-personal",
            groups: [
              {
                id: "grp-student-personal",
                label: "Cá nhân",
                icon: <UserRound size={15} />,
                items: [
                  { href: "/notifications", label: "Thông báo của tôi", visible: authenticated },
                  { href: "/support", label: "Hỗ trợ & Báo lỗi", visible: authenticated },
                  { href: "/profile", label: "Hồ sơ cá nhân", visible: authenticated },
                ],
              },
            ],
          },
        ];

  const locale = getPresentationLocale();
  const tr = (text: string) => translateNavLabel(text, locale);

  return rawSections
    .map((sec) => ({
      ...sec,
      title: sec.title ? tr(sec.title) : undefined,
      groups: sec.groups
        .map((grp) => ({
          ...grp,
          label: tr(grp.label),
          items: grp.items
            .filter((item) => item.visible !== false && !mustChangePassword)
            .map((item) => ({ ...item, label: tr(item.label) })),
        }))
        .filter((grp) => grp.items.length > 0),
    }))
    .filter((sec) => sec.groups.length > 0);
}

export function isNavItemActive(
  item: SubNavItem,
  pathname: string,
  currentTab: string | null,
  currentTier?: string | null
): boolean {
  if (item.tabs && item.tabs.length > 0) {
    if (pathname !== "/management") return false;
    const effectiveTab = currentTab || "clubs";
    return item.tabs.includes(effectiveTab);
  }
  if (item.tab) {
    if (pathname !== "/management") return false;
    if (!currentTab) return item.tab === "clubs";
    return currentTab === item.tab;
  }
  if (item.href === "/notifications?tab=campaigns") {
    return pathname === "/notifications" && currentTab === "campaigns";
  }
  if (item.href === "/notifications") {
    return pathname === "/notifications" && currentTab !== "campaigns";
  }
  if (item.tier) {
    if (pathname !== "/documents") return false;
    return (currentTier === "system" ? "system" : "club") === item.tier;
  }
  if (item.href === "/support") {
    return pathname === "/support";
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

const MANAGEMENT_TAB_TITLES: Record<string, string> = {
  clubs: "Danh sách & Quản lý CLB",
  overview: "Thống kê hoạt động CLB",
  departments: "Các ban hoạt động",
  settings: "Thông tin & Cài đặt CLB",
  members: "Thành viên & Phân ban",
  applications: "Tuyển thành viên & Hồ sơ",
  forms: "Tuyển thành viên & Đợt tuyển",
  events: "Sự kiện & Điểm danh",
  "annual-plan": "Kế hoạch năm học",
  "union-members": "Sổ Đoàn viên",
  "activity-types": "Danh mục loại hoạt động",
  certificates: "Quản lý & Thống kê Chứng nhận",
  tasks: "Báo cáo công việc",
  finance: "Quỹ & Thu – Chi CLB",
  polls: "Biểu quyết nội bộ",
  documents: "Kho tài liệu & Văn bản",
  chat: "Kênh trao đổi & AI",
};

export function resolveActiveNavMeta(
  sections: NavSection[],
  pathname: string,
  currentTab: string | null,
  currentTier?: string | null
): { groupLabel: string; pageTitle: string } {
  const locale = getPresentationLocale();
  const tr = (text: string) => translateNavLabel(text, locale);

  if (pathname === "/dashboard") {
    return { groupLabel: tr("Bảng điều khiển"), pageTitle: tr("Tổng quan") };
  }
  if (pathname === "/management") {
    const tabKey = currentTab || "clubs";
    return {
      groupLabel: tr("Quản lý Câu lạc bộ"),
      pageTitle: tr(MANAGEMENT_TAB_TITLES[tabKey] ?? "Không gian quản lý CLB"),
    };
  }
  for (const sec of sections) {
    for (const grp of sec.groups) {
      for (const item of grp.items) {
        if (isNavItemActive(item, pathname, currentTab, currentTier)) {
          return { groupLabel: grp.label, pageTitle: item.label };
        }
      }
    }
  }
  if (pathname === "/events") {
    return {
      groupLabel: translateNavLabel("Hoạt động & Tài liệu", locale),
      pageTitle: translateNavLabel("Sự kiện các CLB", locale),
    };
  }
  if (pathname === "/notifications") {
    return { groupLabel: tr("Cổng cá nhân"), pageTitle: tr("Thông báo của tôi") };
  }
  if (pathname === "/profile") {
    return { groupLabel: tr("Cổng cá nhân"), pageTitle: tr("Hồ sơ cá nhân") };
  }
  return { groupLabel: tr("Cổng thông tin"), pageTitle: tr("Hệ thống CLB sinh viên") };
}
