import assert from "node:assert/strict";
import test from "node:test";
import { computeVisibleClubTabs } from "@/forms/club/club-form";
import { parseUnionMembersCsv, UNION_MEMBERS_SAMPLE_CSV } from "@/forms/club/union-member-csv";

test("the sample file parses with its Vietnamese headers and statuses", () => {
  assert.deepEqual(parseUnionMembersCsv(UNION_MEMBERS_SAMPLE_CSV), [
    { line: 2, studentCode: "22110001", fullName: "Nguyễn Văn A", cohort: "K22", branch: "Chi đoàn BCSE 22", bookStatus: "SUBMITTED" },
    { line: 3, studentCode: "23110002", fullName: "Trần Thị B", cohort: "K23", branch: "Chi đoàn BJS 23", bookStatus: "NOT_SUBMITTED" },
  ]);
});

test("columns follow the header order, blanks stay blank, unknown statuses are kept for the server to reject", () => {
  const rows = parseUnionMembersCsv('Tình trạng sổ;MSSV\nĐã rút sổ;1\n\n;2\nMất sổ;3');
  assert.deepEqual(rows.map((r) => [r.line, r.studentCode, r.bookStatus, r.fullName]), [
    [2, "1", "RETURNED", ""],
    [4, "2", "", ""],
    [5, "3", "Mất sổ", ""],
  ]);
});

test("without a header the columns are read in the sample order", () => {
  const [row] = parseUnionMembersCsv("22110001,Nguyễn Văn A,K22,Chi đoàn BCSE 22,Đã nộp");
  assert.equal(row.branch, "Chi đoàn BCSE 22");
  assert.equal(row.bookStatus, "SUBMITTED");
});

test("the member book tab shows only when the caller allows it", () => {
  const has = (unionBook: boolean) => computeVisibleClubTabs("c", () => true, { unionBook }).some((t) => t.value === "union-members");
  assert.equal(has(true), true);
  assert.equal(has(false), false);
});
