import type { AttendanceImportRowInput, AttendanceStatus } from "@/types/event/event.types";

export interface ParsedCsvTable {
  headers: string[];
  rows: string[][];
}

export interface CsvColumnMapping {
  studentCodeIdx: number;
  emailIdx: number;
  fullNameIdx: number;
  statusIdx: number;
}

export function parseCsvText(rawText: string): ParsedCsvTable {
  const text = rawText.replace(/^\uFEFF/, "").trim();
  if (!text) return { headers: [], rows: [] };

  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";

  const parsed: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) parsed.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) parsed.push(row);

  if (parsed.length === 0) return { headers: [], rows: [] };
  const [headers, ...rows] = parsed;
  return { headers, rows };
}

function normalizeHeader(h: string): string {
  return h
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d") // NFD does not decompose "đ"
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function detectAttendanceCsvColumns(headers: string[]): CsvColumnMapping {
  let studentCodeIdx = -1;
  let emailIdx = -1;
  let fullNameIdx = -1;
  let statusIdx = -1;

  headers.forEach((raw, idx) => {
    const norm = normalizeHeader(raw);
    if (studentCodeIdx === -1 && (norm.includes("mssv") || norm.includes("ma sv") || norm.includes("ma sinh vien") || norm.includes("student code") || norm.includes("student id"))) {
      studentCodeIdx = idx;
    } else if (emailIdx === -1 && (norm.includes("email") || norm.includes("mail"))) {
      emailIdx = idx;
    } else if (fullNameIdx === -1 && (norm.includes("ho ten") || norm.includes("ho va ten") || norm.includes("full name") || norm === "ten" || norm === "name")) {
      fullNameIdx = idx;
    } else if (statusIdx === -1 && !norm.includes("thoi gian") && (norm.includes("trang thai") || norm.includes("diem danh") || norm.includes("status") || norm.includes("attendance"))) {
      statusIdx = idx;
    }
  });

  return { studentCodeIdx, emailIdx, fullNameIdx, statusIdx };
}

const NEGATION = /\b(khong|chua|not|no)\b/;
const NEGATED_PRESENCE = /\b(khong|chua) (co mat|co phep|co ly do|tham gia|tham du|den|di|du|phep|xin phep|ly do)\b|\b(not|no) (present|attended|attend|show)\b|^(khong|chua|no)$/;
const LATE = /\b(muon|tre|late)\b/;
const EXCUSED = /\b(phep|excused)\b/;
const ABSENT = /\b(vang|nghi|absent)\b|^(0|false)$/;
const PRESENT = /\b(co mat|co di|tham gia|tham du|den|dung gio|present|attended)\b|^(co|x|1|yes|true)$/;

/** Returns null when the value is not recognised, so an absentee is never silently marked present. */
export function parseAttendanceStatusValue(raw?: string): AttendanceStatus | null {
  const norm = normalizeHeader(raw ?? "");
  if (!norm) return raw?.trim() ? null : "PRESENT";
  if (NEGATION.test(norm)) {
    if (LATE.test(norm)) return null;
    return NEGATED_PRESENCE.test(norm) || /^(vang|nghi|absent)\b/.test(norm) ? "ABSENT" : null;
  }
  if (LATE.test(norm)) return "LATE";
  if (EXCUSED.test(norm)) return "EXCUSED";
  if (ABSENT.test(norm)) return "ABSENT";
  if (PRESENT.test(norm)) return "PRESENT";
  return null;
}

function toImportRow(cells: string[], mapping: CsvColumnMapping) {
  const cell = (idx: number) => (idx >= 0 ? (cells[idx] ?? "").trim() || undefined : undefined);
  return {
    studentCode: cell(mapping.studentCodeIdx),
    email: cell(mapping.emailIdx),
    fullName: cell(mapping.fullNameIdx),
    status: mapping.statusIdx >= 0 ? parseAttendanceStatusValue(cells[mapping.statusIdx]) : ("PRESENT" as const),
  };
}

export function mapCsvRowsToAttendancePayload(
  rows: string[][],
  mapping: CsvColumnMapping,
): AttendanceImportRowInput[] {
  return rows.flatMap((cells) => {
    const { status, ...row } = toImportRow(cells, mapping);
    return status && (row.studentCode || row.email) ? [{ ...row, status }] : [];
  });
}

/** Rows naming a student whose status needs a human to correct the file. */
export function findUnrecognizedStatusRows(
  rows: string[][],
  mapping: CsvColumnMapping,
): { identifier: string; value: string }[] {
  return rows.flatMap((cells) => {
    const row = toImportRow(cells, mapping);
    const identifier = row.studentCode || row.email;
    return identifier && !row.status ? [{ identifier, value: cells[mapping.statusIdx] ?? "" }] : [];
  });
}

export function buildAttendanceCsvTemplate(): string {
  return "\uFEFFMSSV,Email,Họ và tên,Trạng thái\r\n23110001,sv01@vju.ac.vn,Nguyễn Văn An,PRESENT\r\n23110002,sv02@vju.ac.vn,Trần Thị Bình,LATE\r\n";
}
