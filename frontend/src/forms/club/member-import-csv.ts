/** Matches the backend limit on ImportMembersRequest.rows. */
export const MEMBER_IMPORT_MAX_ROWS = 500;

export type ParsedMemberImportRow = {
  /** 1-based line in the pasted text or file, header included. */
  line: number;
  email?: string;
  studentCode?: string;
  departmentName?: string;
};

const EMAIL_HEADERS = new Set(["email", "mail", "email truong", "email vju", "dia chi email"]);
const CODE_HEADERS = new Set(["mssv", "ma sv", "ma sinh vien", "studentcode", "student_code", "student code"]);
const DEPT_HEADERS = new Set(["ban", "ban chuyen mon", "department", "departmentname", "department_name", "phong ban"]);

export function normalizeHeader(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim()
    .toLowerCase();
}

export function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cols.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

export function parseMembersImportCsv(rawText: string): ParsedMemberImportRow[] {
  const lines = rawText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((text, index) => ({ text: text.trim(), line: index + 1 }))
    .filter((l) => l.text);
  if (!lines.length) return [];

  const firstLine = lines[0].text;
  const delimiter = firstLine.includes("\t") ? "\t" : firstLine.includes(";") ? ";" : ",";
  const firstCols = splitDelimitedLine(firstLine, delimiter);
  const normCols = firstCols.map(normalizeHeader);

  let emailIdx = normCols.findIndex((c) => EMAIL_HEADERS.has(c));
  let codeIdx = normCols.findIndex((c) => CODE_HEADERS.has(c));
  let deptIdx = normCols.findIndex((c) => DEPT_HEADERS.has(c));
  const hasHeader = emailIdx >= 0 || codeIdx >= 0 || deptIdx >= 0;

  if (!hasHeader) {
    emailIdx = 0;
    codeIdx = 1;
    deptIdx = 2;
  }

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const rows: ParsedMemberImportRow[] = [];

  for (const { text, line } of dataLines) {
    const cols = splitDelimitedLine(text, delimiter);
    let email = emailIdx >= 0 ? (cols[emailIdx] ?? "").trim() : "";
    let studentCode = codeIdx >= 0 ? (cols[codeIdx] ?? "").trim() : "";
    const departmentName = deptIdx >= 0 ? (cols[deptIdx] ?? "").trim() : "";

    if (!hasHeader && cols.length === 1) {
      const single = cols[0].trim();
      if (single.includes("@")) {
        email = single;
        studentCode = "";
      } else {
        email = "";
        studentCode = single;
      }
    }

    if (!email && !studentCode) continue;
    rows.push({
      line,
      email: email || undefined,
      studentCode: studentCode || undefined,
      departmentName: departmentName || undefined,
    });
  }
  return rows;
}

export const MEMBER_IMPORT_SAMPLE_CSV =
  "\uFEFFemail,studentCode,departmentName\n22110001@st.vju.ac.vn,22110001,Ban Truyền thông\n22110002@st.vju.ac.vn,22110002,Ban Sự kiện\n";
