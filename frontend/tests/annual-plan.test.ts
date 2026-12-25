import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  buildAnnualPlanCsv,
  normalizeClubCodeAlias,
  parseAnnualPlanCsv,
  parseCampusZone,
  parseEventScale,
  parsePlanStatus,
  parseVndBudget,
} from "@/utils/annual-plan-csv";
import { EMPTY_EVENT_FORM, toCreateEventPayload } from "@/forms/event/event-form";
import type { ClubEvent } from "@/types/event/event.types";

const UNITS = new Set(["DOANVJU", "BIGHEART", "VAC", "SUNPINKEY", "VJUP"]);

test("parseAnnualPlanCsv parses Tab 1 (Hoạt động chung) with merged units, Vietnamese VND, co-hosts & external partners", () => {
  const csv = [
    '"ĐẠI DIỆN","STT","CLB CỘNG TÁC (nếu có)","HOẠT ĐỘNG","PHÂN LOẠI HOẠT ĐỘNG","MÔ TẢ HOẠT ĐỘNG","QUY MÔ","DỰ KIẾN YÊU CẦU HỖ TRỢ KINH PHÍ","THỜI GIAN CỤ THỂ","","Kế hoạch chi tiết","Dự trù chi tiết","Hiện trạng"',
    '"","","","","","","","","NGÀY THÁNG","Diễn ra trong mấy ngày","","",""',
    '"Ví dụ","0","","Chào mừng 20/11","HĐ nhỏ","Mẫu","Toàn trường","5.000.000đ","20/11/2026","1","File","File","Hoàn thành"',
    '"ĐTN","12","","Tháng thanh niên","HĐ lớn","Chuỗi HĐ tháng 3","Toàn trường","","~T3/2027","3 tháng","","","Chưa có kế hoạch"',
    '"BIGHEART","23","CLB VAC","Sắc ấm tình thương 2026","HĐ nhỏ","Gây quỹ","Toàn trường","2.000.000đ","17-24/12/2026","1 tuần","","","Đang duyệt"',
    '"","28","Đội Máu - Khoa Luật, Trường Đại học Luật, ĐHQGHN","Hoạt động Hiến máu Vân Thanh Niên Chí 2027","HĐ lớn","Hiến máu","VNU","5.000.000","Tháng 4/2027","2-3 tuần","","","Chưa có kế hoạch"',
  ].join("\r\n");

  const items = parseAnnualPlanCsv(csv, "GENERAL", UNITS);
  assert.equal(items.length, 3);

  assert.equal(items[0]!.clubCode, "DOANVJU");
  assert.equal(items[0]!.activityTier, "MAJOR");
  assert.equal(items[0]!.tentativeTimeLabel, "~T3/2027");
  assert.equal(items[0]!.status, "DRAFT");

  assert.equal(items[1]!.clubCode, "BIGHEART");
  assert.deepEqual(items[1]!.coHostClubCodes, ["VAC"]);
  assert.equal(items[1]!.requestedBudgetVnd, 2000000);
  assert.equal(items[1]!.status, "PENDING_APPROVAL");

  assert.equal(items[2]!.clubCode, "BIGHEART");
  assert.equal(items[2]!.eventScale, "VNU");
  assert.equal(items[2]!.requestedBudgetVnd, 5000000);
  assert.match(items[2]!.externalCoHosts ?? "", /Đội Máu/);
});

test("parseAnnualPlanCsv parses Tab 2 (Hoạt động thường kì nội bộ) with campus zone and exact dates", () => {
  const csv = [
    '"ĐẠI DIỆN TỔ CHỨC","STT","HOẠT ĐỘNG","MÔ TẢ","THỜI GIAN","","","Kế hoạch","Báo cáo","Ghi chú","Hiện trạng"',
    '"","","","","NGÀY THÁNG","Diễn ra","Địa điểm","","","",""',
    '"SunPinkey","55","Giải nội bộ lần thứ II","Chia bảng thi đấu","12/2026","1","Hoà Lạc","","","","Đang duyệt"',
    '"","56","Tập luyện giao lưu nội bộ","Huấn luyện","2/2027","1","Hoà Lạc","","","","Đã duyệt kế hoạch"',
    '"VJUP","100","1st meeting","","14/11/2026","1","Mỹ Đình","","","","Đang triển khai"',
  ].join("\r\n");

  const items = parseAnnualPlanCsv(csv, "RECURRING_INTERNAL", UNITS);
  assert.equal(items.length, 3);
  assert.equal(items[0]!.clubCode, "SUNPINKEY");
  assert.equal(items[0]!.campusZone, "HOA_LAC");
  assert.equal(items[0]!.status, "PENDING_APPROVAL");
  assert.equal(items[1]!.status, "PLAN_APPROVED");
  assert.equal(items[2]!.clubCode, "VJUP");
  assert.equal(items[2]!.campusZone, "MY_DINH");
  assert.equal(items[2]!.startTime, "2026-11-14T08:00:00+07:00");
});

test("helpers normalize aliases, budgets, zones, scales, statuses, and neutralize CSV formulas", () => {
  assert.equal(normalizeClubCodeAlias("ĐTN"), "DOANVJU");
  assert.equal(normalizeClubCodeAlias("CLB BigHeart"), "BIGHEART");
  assert.equal(parseVndBudget("35.000.000 đ"), 35000000);
  assert.equal(parseCampusZone("MĐ và HL"), "BOTH");
  assert.equal(parseEventScale("Ngoài trường"), "EXTERNAL");
  assert.equal(parsePlanStatus("Đã duyệt kế hoạch"), "PLAN_APPROVED");

  const sample: ClubEvent = {
    id: "e-1",
    clubId: "c-1",
    clubCode: "ARC",
    clubName: "ARC",
    title: "=HYPERLINK(\"evil\")",
    eventType: "CLUB_EVENT",
    allowCtv: true,
    status: "PLAN_APPROVED",
    planCategory: "GENERAL",
    activityTier: "MAJOR",
    eventScale: "VNU",
    tentativeTimeLabel: "~ T4/2027",
    requestedBudgetVnd: 1378000,
  };
  const csv = buildAnnualPlanCsv([sample], "GENERAL");
  assert.ok(csv.startsWith("\uFEFF"));
  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /1378000/);
});

test("parseAnnualPlanCsv handles empty, header-only, whitespace, and malformed rows gracefully", () => {
  assert.deepEqual(parseAnnualPlanCsv("", "GENERAL", UNITS), []);
  assert.deepEqual(parseAnnualPlanCsv("   \r\n  ", "RECURRING_INTERNAL", UNITS), []);
  assert.deepEqual(
    parseAnnualPlanCsv('"ĐẠI DIỆN","STT","CLB CỘNG TÁC","HOẠT ĐỘNG"\r\n"","","",""', "GENERAL", UNITS),
    [],
  );
  assert.equal(parseVndBudget("không có kinh phí"), undefined);
  assert.equal(parseVndBudget("-50000"), undefined);
  assert.equal(normalizeClubCodeAlias(""), "");

  const draft = { ...EMPTY_EVENT_FORM, title: "Test", tentativeMode: true, tentativeTimeLabel: "~ T11/2027" };
  const createPayload = toCreateEventPayload(draft);
  assert.equal(createPayload.clearConcreteTimes, undefined);
  assert.equal(createPayload.clearRequestedBudget, undefined);
  const updatePayload = toCreateEventPayload(draft, undefined, null, true);
  assert.equal(updatePayload.clearConcreteTimes, true);
  assert.equal(updatePayload.clearRequestedBudget, true);
});

test("all V80 Annual Plan frontend modules stay strictly < 400 lines", () => {
  const files = [
    "src/utils/annual-plan-csv.ts",
    "src/components/event/EventPlanningFields.tsx",
    "src/components/event/EventManagementModals.tsx",
    "src/components/event/AnnualPlanImportModal.tsx",
    "src/components/event/AnnualPlanTab.tsx",
    "src/components/event/AnnualPlanTable.tsx",
    "src/components/event/EventAttendanceDrawer.tsx",
    "src/components/event/EventAttendanceLockPanel.tsx",
    "src/components/event/ClubEventsWorkspaceTab.tsx",
    "src/components/event/EventApprovalBanner.tsx",
  ];
  for (const rel of files) {
    const lines = fs.readFileSync(path.join(process.cwd(), rel), "utf8").split("\n").length;
    assert.ok(lines < 400, `${rel} has ${lines} lines (must be < 400)`);
  }
});

test("a co-host is an internal club when the system knows its code, including newly created clubs", () => {
  const csv = '"ĐTN","1","CLB Robot, ABC","Ngày hội","HĐ lớn","","Toàn trường","","","","","",""';
  const [before] = parseAnnualPlanCsv(csv, "GENERAL", UNITS);
  assert.equal(before!.coHostClubCodes, undefined);
  const [after] = parseAnnualPlanCsv(csv, "GENERAL", new Set([...UNITS, "ROBOT"]));
  assert.deepEqual(after!.coHostClubCodes, ["ROBOT"]);
  assert.equal(after!.externalCoHosts, "ABC");
});
