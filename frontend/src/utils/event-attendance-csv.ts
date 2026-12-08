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
    } else if (statusIdx === -1 && (norm.includes("trang thai") || norm.includes("diem danh") || norm.includes("status") || norm.includes("attendance"))) {
      statusIdx = idx;
    }
  });

  return { studentCodeIdx, emailIdx, fullNameIdx, statusIdx };
}

export function parseAttendanceStatusValue(raw?: string): AttendanceStatus {
  const norm = normalizeHeader(raw ?? "");
  if (!norm) return "PRESENT";
  if (norm === "late" || norm.includes("muon") || norm.includes("tre")) return "LATE";
  if (norm === "excused" || norm.includes("co phep") || norm.includes("phep")) return "EXCUSED";
  if (norm === "absent" || norm.includes("vang") || norm === "khong") return "ABSENT";
  return "PRESENT";
}

export function mapCsvRowsToAttendancePayload(
  rows: string[][],
  mapping: CsvColumnMapping,
): AttendanceImportRowInput[] {
  return rows
    .map((cells) => ({
      studentCode: mapping.studentCodeIdx >= 0 ? (cells[mapping.studentCodeIdx] ?? "").trim() || undefined : undefined,
      email: mapping.emailIdx >= 0 ? (cells[mapping.emailIdx] ?? "").trim() || undefined : undefined,
      fullName: mapping.fullNameIdx >= 0 ? (cells[mapping.fullNameIdx] ?? "").trim() || undefined : undefined,
      status: mapping.statusIdx >= 0 ? parseAttendanceStatusValue(cells[mapping.statusIdx]) : "PRESENT",
    }))
    .filter((r) => Boolean(r.studentCode || r.email));
}

export function buildAttendanceCsvTemplate(): string {
  return "\uFEFFMSSV,Email,Họ và tên,Trạng thái\r\n23110001,sv01@vju.ac.vn,Nguyễn Văn An,PRESENT\r\n23110002,sv02@vju.ac.vn,Trần Thị Bình,LATE\r\n";
}
