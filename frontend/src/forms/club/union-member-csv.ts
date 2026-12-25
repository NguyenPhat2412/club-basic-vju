import { normalizeHeader, splitDelimitedLine } from "@/forms/club/member-import-csv";
import type { UnionBookStatus, UnionMemberRow } from "@/types/union/union-member.types";

/** Matches the backend limit on ImportUnionMembersRequest.rows; longer files are sent in batches. */
export const UNION_IMPORT_BATCH = 500;

export const UNION_BOOK_LABELS: Record<UnionBookStatus, string> = {
  NOT_SUBMITTED: "Chưa nộp sổ",
  SUBMITTED: "Đã nộp sổ",
  RETURNED: "Đã rút sổ",
};

const STATUS_BY_TEXT: Record<string, UnionBookStatus> = {
  "chua nop": "NOT_SUBMITTED",
  "chua nop so": "NOT_SUBMITTED",
  "da nop": "SUBMITTED",
  "da nop so": "SUBMITTED",
  "da rut": "RETURNED",
  "da rut so": "RETURNED",
  "da tra": "RETURNED",
  "da tra so": "RETURNED",
};

const HEADERS: Record<keyof UnionMemberRow, string[]> = {
  studentCode: ["mssv", "ma sv", "ma sinh vien", "studentcode"],
  fullName: ["ho ten", "ho va ten", "fullname"],
  cohort: ["khoa", "khoa hoc", "nien khoa", "cohort"],
  branch: ["chi doan", "branch"],
  bookStatus: ["tinh trang so", "tinh trang", "trang thai", "so doan", "bookstatus"],
};
const FIELDS = Object.keys(HEADERS) as (keyof UnionMemberRow)[];

/** 1-based line in the pasted text or file, header included. */
export type ParsedUnionMemberRow = UnionMemberRow & { line: number };

export function parseUnionMembersCsv(rawText: string): ParsedUnionMemberRow[] {
  const lines = rawText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((text, i) => ({ text, line: i + 1 }))
    .filter((l) => l.text.trim());
  if (!lines.length) return [];
  const first = lines[0].text;
  const delimiter = first.includes("\t") ? "\t" : first.includes(";") ? ";" : ",";
  const headerCols = splitDelimitedLine(first, delimiter).map(normalizeHeader);
  const hasHeader = headerCols.some((c) => HEADERS.studentCode.includes(c));
  const indexOf = Object.fromEntries(
    FIELDS.map((f, i) => [f, hasHeader ? headerCols.findIndex((c) => HEADERS[f].includes(c)) : i]),
  ) as Record<keyof UnionMemberRow, number>;

  return (hasHeader ? lines.slice(1) : lines).map(({ text, line }) => {
    const cols = splitDelimitedLine(text, delimiter);
    const cell = (f: keyof UnionMemberRow) => cols[indexOf[f]] ?? "";
    const status = cell("bookStatus");
    return {
      line,
      studentCode: cell("studentCode"),
      fullName: cell("fullName"),
      cohort: cell("cohort"),
      branch: cell("branch"),
      // An unknown status is sent as typed, so the server reports that row instead of guessing.
      bookStatus: STATUS_BY_TEXT[normalizeHeader(status)] ?? status,
    };
  });
}

export const UNION_MEMBERS_SAMPLE_CSV =
  "\uFEFFMSSV,Họ tên,Khóa,Chi đoàn,Tình trạng sổ\n22110001,Nguyễn Văn A,K22,Chi đoàn BCSE 22,Đã nộp\n23110002,Trần Thị B,K23,Chi đoàn BJS 23,Chưa nộp\n";
