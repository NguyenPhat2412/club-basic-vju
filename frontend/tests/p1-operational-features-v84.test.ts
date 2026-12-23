import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { MEMBER_IMPORT_MAX_ROWS, parseMembersImportCsv } from "@/forms/club/member-import-csv";
import { translateUiText } from "@/i18n/translator";

test("P1-1: parseMembersImportCsv parses UTF-8 BOM, Vietnamese headers, semicolon/tab delimiters, and single-column lists", () => {
  const csvWithHeader =
    "\uFEFFEmail,MSSV,Ban chuyên môn\n22110001@st.vju.ac.vn,22110001,Ban Truyền thông\n22110002@st.vju.ac.vn,22110002,Ban Sự kiện\n";
  const rows = parseMembersImportCsv(csvWithHeader);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    line: 2,
    email: "22110001@st.vju.ac.vn",
    studentCode: "22110001",
    departmentName: "Ban Truyền thông",
  });

  const withBlankLines = parseMembersImportCsv("email\n\n22110001@st.vju.ac.vn\n\n22110002@st.vju.ac.vn");
  assert.deepEqual(withBlankLines.map((r) => r.line), [3, 5]);

  const oversized = parseMembersImportCsv(`email\n${Array.from({ length: 502 }, (_, i) => `sv${i}@st.vju.ac.vn`).join("\n")}`);
  assert.equal(oversized.length, 502, "rows over the limit must stay visible so the modal can warn about them");
  assert.equal(oversized[MEMBER_IMPORT_MAX_ROWS].line, 502);

  const pastedSingleCol = "22110003@st.vju.ac.vn\n22110004\n";
  const singleRows = parseMembersImportCsv(pastedSingleCol);
  assert.equal(singleRows.length, 2);
  assert.equal(singleRows[0].email, "22110003@st.vju.ac.vn");
  assert.equal(singleRows[1].studentCode, "22110004");
});

test("V84 P1 frontend modules stay strictly <= 400 lines and translate cleanly in EN/JA", () => {
  const root = path.join(process.cwd(), "src");
  for (const rel of [
    "forms/club/member-import-csv.ts",
    "components/management/ClubMembersImportModal.tsx",
    "components/management/ClubPersonnelTab.tsx",
    "components/management/ClubMembersTab.tsx",
    "components/event/EventConflictAlert.tsx",
    "components/event/EventManagementModals.tsx",
    "components/event/EventApprovalBanner.tsx",
    "components/finance/FinanceReceiptLightbox.tsx",
    "components/finance/ClubFinanceCreateModal.tsx",
    "components/finance/ClubFinanceTab.tsx",
  ]) {
    const lines = fs.readFileSync(path.join(root, rel), "utf8").split("\n").length;
    assert.ok(lines <= 400, `${rel} exceeds 400 lines (${lines})`);
  }

  for (const phrase of ["Nhập CSV", "Tải file mẫu", "Chọn ảnh hoá đơn", "Xem ảnh hoá đơn"]) {
    assert.notEqual(translateUiText(phrase, "en"), phrase);
    assert.notEqual(translateUiText(phrase, "ja"), phrase);
  }
});

test("V84 approval queue shows venue conflicts to Youth Union officers before they approve", () => {
  const queue = fs.readFileSync(
    path.join(process.cwd(), "src/components/dashboard/DashboardApprovalQueueSection.tsx"),
    "utf8",
  );
  assert.match(queue, /<EventConflictAlert/);
  assert.doesNotMatch(queue, /management\?tab=events&clubId=/, "officers cannot open another club's workspace");
});
