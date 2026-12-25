import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildAttendanceCsvTemplate,
  detectAttendanceCsvColumns,
  mapCsvRowsToAttendancePayload,
  parseAttendanceStatusValue,
  parseCsvText,
} from "@/utils/event-attendance-csv";
import { buildNavigationSections } from "@/config/navigation";

test("parseCsvText handles UTF-8 BOM, quoted commas, and Google Forms Vietnamese headers", () => {
  const csv = [
    '\uFEFF"Dấu thời gian","Họ và tên","Mã sinh viên (MSSV)","Địa chỉ Email","Trạng thái điểm danh"',
    '"2026-12-07 10:00","Nguyễn Văn An","23110001","an@vju.ac.vn","Có mặt"',
    '"2026-12-07 10:15","Trần Thị Bình","23110002","binh@vju.ac.vn","Đi muộn"',
    '"2026-12-07 10:20","Lê Văn Cường","","cuong@vju.ac.vn","Vắng có phép"',
  ].join("\r\n");

  const table = parseCsvText(csv);
  assert.equal(table.headers.length, 5);
  assert.equal(table.rows.length, 3);

  const mapping = detectAttendanceCsvColumns(table.headers);
  assert.equal(mapping.fullNameIdx, 1);
  assert.equal(mapping.studentCodeIdx, 2);
  assert.equal(mapping.emailIdx, 3);
  assert.equal(mapping.statusIdx, 4);

  const payload = mapCsvRowsToAttendancePayload(table.rows, mapping);
  assert.equal(payload.length, 3);
  assert.equal(payload[0].studentCode, "23110001");
  assert.equal(payload[0].status, "PRESENT");
  assert.equal(payload[1].status, "LATE");
  assert.equal(payload[2].email, "cuong@vju.ac.vn");
  assert.equal(payload[2].status, "EXCUSED");
  assert.equal(parseAttendanceStatusValue("Vắng mặt"), "ABSENT");
  assert.ok(buildAttendanceCsvTemplate().startsWith("\uFEFFMSSV,Email"));
});

test("buildNavigationSections isolates Youth Union officer view from club-internal and technical tabs", () => {
  const sections = buildNavigationSections({
    authenticated: true,
    mustChangePassword: false,
    can: () => true,
    hasGlobal: () => false,
    isYouthUnionOfficer: true,
  });

  const hrefs = sections.flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.href)));
  assert.ok(hrefs.includes("/management?tab=clubs"));
  assert.ok(hrefs.includes("/management?tab=events"));
  assert.ok(hrefs.includes("/management?tab=certificates"));
  assert.ok(!hrefs.includes("/management?tab=finance"), "Youth Union view must hide club finance");
  assert.ok(!hrefs.includes("/management?tab=applications"), "Youth Union view must hide club recruitment");
  assert.ok(!hrefs.includes("/management?tab=chat"), "Youth Union view must hide club chat");
  assert.ok(!hrefs.includes("/management?tab=settings"), "Youth Union view must hide club SMTP/settings");
  assert.ok(!hrefs.includes("/settings"), "Youth Union view must hide system settings");
});

test("AppShell drops WorkspaceTabBar and all new/edited Phase 1 files stay strictly < 400 lines", () => {
  const appShellSrc = fs.readFileSync(path.join(process.cwd(), "src/components/layout/AppShell.tsx"), "utf8");
  assert.ok(!appShellSrc.includes("<WorkspaceTabBar"), "AppShell must not render accumulating horizontal WorkspaceTabBar");

  const files = [
    "src/components/layout/AppShell.tsx",
    "src/components/layout/SidebarNav.tsx",
    "src/components/management/ClubsDirectoryTab.tsx",
    "src/components/management/YouthUnionParentBanner.tsx",
    "src/components/dashboard/DashboardView.tsx",
    "src/components/dashboard/DashboardApprovalQueueSection.tsx",
    "src/components/event/EventManagementModals.tsx",
    "src/components/event/EventAttendanceDrawer.tsx",
    "src/components/event/EventApprovalBanner.tsx",
    "src/components/event/EventAttendanceLockPanel.tsx",
    "src/components/event/AttendanceCsvImportModal.tsx",
    "src/utils/event-attendance-csv.ts",
  ];
  for (const rel of files) {
    const lines = fs.readFileSync(path.join(process.cwd(), rel), "utf8").split("\n").length;
    assert.ok(lines < 400, `${rel} has ${lines} lines (must be < 400)`);
  }
});

test("Youth Union approval controls follow the club-wide permission the server checks", () => {
  const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), "src", rel), "utf8");
  const hook = read("hooks/useCanApproveEvents.ts");
  assert.match(hook, /canClubWide\(/);
  assert.doesNotMatch(hook, /canInClub\(/, "department heads must not be treated as approvers");
  for (const rel of ["components/event/EventApprovalBanner.tsx", "components/dashboard/DashboardApprovalQueueSection.tsx"]) {
    assert.match(read(rel), /useCanApproveEvents\(\)/, rel);
  }
  assert.match(read("components/directive/DirectiveEditorDrawer.tsx"), /issueImmediately: issueNow/);
});
