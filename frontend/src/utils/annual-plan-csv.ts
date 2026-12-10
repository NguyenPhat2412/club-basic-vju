import type {
  CampusZone,
  ClubEvent,
  EventActivityTier,
  EventPlanCategory,
  EventScale,
  ImportAnnualPlanItem,
} from "@/types/event/event.types";

const KNOWN_VJU_CLUB_CODES = new Set([
  "DOANVJU", "ARC", "BIGHEART", "HASUKO", "MONOZUKURI", "NEB",
  "OUVEVJU", "SUNPINKEY", "VAC", "VJUA", "VJUB", "VJUP", "VJUS",
]);

const CLUB_ALIAS_MAP: Record<string, string> = {
  ĐTN: "DOANVJU", DTN: "DOANVJU", DOAN: "DOANVJU", DOANVJU: "DOANVJU",
  "CLB ARC": "ARC", "CLB BIGHEART": "BIGHEART", "CLB HASUKO": "HASUKO",
  "CLB MONOZUKURI": "MONOZUKURI", "CLB NEB": "NEB", "CLB OUVEVJU": "OUVEVJU",
  "CLB SUNPINKEY": "SUNPINKEY", "CLB VAC": "VAC", "CLB VJUA": "VJUA",
  "CLB VJUB": "VJUB", "CLB VJUP": "VJUP", "CLB VJUS": "VJUS",
};

export const PLAN_CATEGORY_LABELS: Record<EventPlanCategory, string> = {
  GENERAL: "Hoạt động chung",
  RECURRING_INTERNAL: "Hoạt động thường kỳ nội bộ",
};

export const ACTIVITY_TIER_LABELS: Record<EventActivityTier, string> = {
  MAJOR: "HĐ lớn",
  MINOR: "HĐ nhỏ",
  RECURRING: "HĐ thường kỳ",
};

export const EVENT_SCALE_LABELS: Record<EventScale, string> = {
  INTERNAL: "Nội bộ",
  CAMPUS: "Toàn trường",
  VNU: "VNU",
  EXTERNAL: "Ngoài trường",
};

export const CAMPUS_ZONE_LABELS: Record<CampusZone, string> = {
  HOA_LAC: "Hòa Lạc",
  MY_DINH: "Mỹ Đình",
  BOTH: "Mỹ Đình & Hòa Lạc",
  EXTERNAL: "Ngoài trường",
  TBD: "Chưa chốt",
};

export function parseCsvMatrix(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === "," || ch === "\t") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

export function normalizeClubCodeAlias(raw: string): string {
  const upper = raw.trim().toUpperCase().replace(/\s+/g, " ");
  if (!upper) return "";
  if (CLUB_ALIAS_MAP[upper]) return CLUB_ALIAS_MAP[upper];
  const stripped = upper.replace(/^CLB\s+/, "");
  return CLUB_ALIAS_MAP[stripped] ?? stripped;
}

export function parseVndBudget(raw?: string): number | undefined {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed.startsWith("-")) return undefined;
  const digits = trimmed.replace(/[^\d]/g, "");
  if (!digits) return undefined;
  const value = Number(digits);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

export function parseActivityTier(raw?: string): EventActivityTier | undefined {
  const norm = (raw ?? "").trim().toLowerCase();
  if (!norm) return undefined;
  if (norm.includes("lớn") || norm === "major") return "MAJOR";
  if (norm.includes("nhỏ") || norm === "minor") return "MINOR";
  if (norm.includes("thường") || norm === "recurring") return "RECURRING";
  return undefined;
}

export function parseEventScale(raw?: string): EventScale | undefined {
  const norm = (raw ?? "").trim().toLowerCase();
  if (!norm) return undefined;
  if (norm.includes("vnu") || norm.includes("đhqg")) return "VNU";
  if (norm.includes("ngoài")) return "EXTERNAL";
  if (norm.includes("nội bộ") || norm === "internal") return "INTERNAL";
  if (norm.includes("toàn trường") || norm === "campus") return "CAMPUS";
  return undefined;
}

export function parseCampusZone(raw?: string): CampusZone | undefined {
  const norm = (raw ?? "").trim().toLowerCase();
  if (!norm) return undefined;
  if ((norm.includes("mđ") || norm.includes("mỹ đình")) && (norm.includes("hl") || norm.includes("hòa lạc") || norm.includes("hoà lạc"))) {
    return "BOTH";
  }
  if (norm.includes("chưa chốt") || norm === "tbd") return "TBD";
  if (norm.includes("hòa lạc") || norm.includes("hoà lạc") || norm === "hl" || norm.startsWith("qg")) return "HOA_LAC";
  if (norm.includes("mỹ đình") || norm === "mđ" || norm === "md") return "MY_DINH";
  if (norm.includes("ngoài")) return "EXTERNAL";
  return undefined;
}

export function parsePlanStatus(raw?: string): string {
  const norm = (raw ?? "").trim().toLowerCase();
  if (!norm || norm.includes("chưa có")) return "DRAFT";
  if (norm.includes("đang duyệt")) return "PENDING_APPROVAL";
  if (norm.includes("đã duyệt")) return "PLAN_APPROVED";
  if (norm.includes("đang triển khai")) return "OPEN_REGISTRATION";
  if (norm.includes("hoàn thành")) return "COMPLETED";
  if (norm.includes("hủy") || norm.includes("huỷ")) return "CANCELLED";
  return "DRAFT";
}

function parseExactSingleDateIso(raw: string): { startTime?: string; endTime?: string; registrationDeadline?: string } {
  const cleaned = raw.trim().replace(/\s+/g, "");
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(cleaned);
  if (!m) return {};
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return {};
  const pad = (n: number) => String(n).padStart(2, "0");
  const base = `${year}-${pad(month)}-${pad(day)}`;
  return {
    startTime: `${base}T08:00:00+07:00`,
    endTime: `${base}T17:00:00+07:00`,
    registrationDeadline: `${base}T07:00:00+07:00`,
  };
}

function splitCoHosts(raw: string): { coHostClubCodes: string[]; externalCoHosts?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { coHostClubCodes: [] };
  const parts = trimmed.split(/[,;&+]/).map((s) => s.trim()).filter(Boolean);
  const internal: string[] = [];
  const external: string[] = [];
  for (const part of parts) {
    const alias = normalizeClubCodeAlias(part);
    if (KNOWN_VJU_CLUB_CODES.has(alias)) {
      internal.push(alias);
    } else {
      external.push(part);
    }
  }
  return {
    coHostClubCodes: Array.from(new Set(internal)),
    externalCoHosts: external.length > 0 ? external.join(", ") : undefined,
  };
}

function safeOptionalHttpUrl(raw?: string): string | undefined {
  const v = (raw ?? "").trim();
  if (!v) return undefined;
  return /^https?:\/\//i.test(v) || v.startsWith("/api/v1/documents/") ? v : undefined;
}

export function parseAnnualPlanCsv(
  rawText: string,
  planCategory: EventPlanCategory,
  fallbackClubCode?: string,
): ImportAnnualPlanItem[] {
  const matrix = parseCsvMatrix(rawText);
  if (matrix.length === 0) return [];

  const firstHeader = (matrix[0] ?? []).join(" ").toLowerCase();
  const hasHeader =
    firstHeader.includes("đại diện") ||
    firstHeader.includes("hoạt động") ||
    firstHeader.includes("phân loại");
  let startRow = hasHeader ? 1 : 0;
  if (hasHeader && matrix[1] && matrix[1].join(" ").toLowerCase().includes("ngày tháng")) {
    startRow = 2;
  }

  let currentClub = fallbackClubCode ? normalizeClubCodeAlias(fallbackClubCode) : "";
  const items: ImportAnnualPlanItem[] = [];

  for (let i = startRow; i < matrix.length; i++) {
    const row = matrix[i] ?? [];
    const col0 = (row[0] ?? "").trim();
    if (col0.toLowerCase() === "ví dụ") continue;
    if (col0) currentClub = normalizeClubCodeAlias(col0);
    if (!currentClub) continue;

    if (planCategory === "GENERAL") {
      const title = (row[3] ?? "").trim();
      if (!title) continue;
      const collab = splitCoHosts(row[2] ?? "");
      const timeRaw = (row[8] ?? "").trim();
      const exact = parseExactSingleDateIso(timeRaw);
      const planNoteParts = [
        !safeOptionalHttpUrl(row[10]) && row[10] ? `Kế hoạch: ${row[10]}` : "",
        !safeOptionalHttpUrl(row[11]) && row[11] ? `Dự trù: ${row[11]}` : "",
      ].filter(Boolean);

      items.push({
        clubCode: currentClub,
        title: title.slice(0, 200),
        description: (row[5] ?? "").trim() || undefined,
        planCategory: "GENERAL",
        activityTier: parseActivityTier(row[4]),
        eventScale: parseEventScale(row[6]) ?? "CAMPUS",
        ...exact,
        tentativeTimeLabel: timeRaw || undefined,
        durationLabel: (row[9] ?? "").trim() || undefined,
        requestedBudgetVnd: parseVndBudget(row[7]),
        coHostClubCodes: collab.coHostClubCodes.length > 0 ? collab.coHostClubCodes : undefined,
        externalCoHosts: collab.externalCoHosts,
        planDocumentUrl: safeOptionalHttpUrl(row[10]),
        budgetDocumentUrl: safeOptionalHttpUrl(row[11]),
        planNotes: planNoteParts.length > 0 ? planNoteParts.join(" | ") : undefined,
        status: parsePlanStatus(row[12]),
      });
    } else {
      const title = (row[2] ?? "").trim();
      if (!title) continue;
      const timeRaw = (row[4] ?? "").trim();
      const exact = parseExactSingleDateIso(timeRaw);
      const locationRaw = (row[6] ?? "").trim();
      const extraNotes = [
        !safeOptionalHttpUrl(row[7]) && row[7] ? `Tài liệu: ${row[7]}` : "",
        !safeOptionalHttpUrl(row[8]) && row[8] ? `Báo cáo: ${row[8]}` : "",
        (row[9] ?? "").trim(),
      ].filter(Boolean);

      items.push({
        clubCode: currentClub,
        title: title.slice(0, 200),
        description: (row[3] ?? "").trim() || undefined,
        planCategory: "RECURRING_INTERNAL",
        activityTier: "RECURRING",
        eventScale: "INTERNAL",
        campusZone: parseCampusZone(locationRaw),
        location: locationRaw || undefined,
        ...exact,
        tentativeTimeLabel: timeRaw || undefined,
        durationLabel: (row[5] ?? "").trim() || undefined,
        planDocumentUrl: safeOptionalHttpUrl(row[7]),
        postReportUrl: safeOptionalHttpUrl(row[8]),
        planNotes: extraNotes.length > 0 ? extraNotes.join(" | ") : undefined,
        status: parsePlanStatus(row[10]),
      });
    }
  }
  return items;
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = val == null ? "" : String(val);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildAnnualPlanCsv(items: ClubEvent[], planCategory: EventPlanCategory): string {
  const headers =
    planCategory === "GENERAL"
      ? [
          "ĐẠI DIỆN",
          "STT",
          "CLB CỘNG TÁC",
          "HOẠT ĐỘNG",
          "PHÂN LOẠI HOẠT ĐỘNG",
          "MÔ TẢ HOẠT ĐỘNG",
          "QUY MÔ",
          "DỰ KIẾN HỖ TRỢ KINH PHÍ (VNĐ)",
          "THỜI GIAN",
          "THỜI LƯỢNG",
          "KẾ HOẠCH CHI TIẾT",
          "DỰ TRÙ CHI TIẾT",
          "HIỆN TRẠNG",
        ]
      : [
          "ĐẠI DIỆN TỔ CHỨC",
          "STT",
          "HOẠT ĐỘNG",
          "MÔ TẢ HOẠT ĐỘNG",
          "THỜI GIAN",
          "THỜI LƯỢNG",
          "ĐỊA ĐIỂM / CƠ SỞ",
          "KẾ HOẠCH / TÀI LIỆU",
          "BÁO CÁO SAU HOẠT ĐỘNG",
          "GHI CHÚ",
          "HIỆN TRẠNG",
        ];

  const lines = [headers.map(escapeCsvCell).join(",")];
  items.forEach((ev, idx) => {
    const coHosts = [
      ...(ev.coHosts ?? []).map((c) => c.clubCode),
      ev.externalCoHosts ?? "",
    ]
      .filter(Boolean)
      .join(", ");
    const timeLabel = ev.tentativeTimeLabel || (ev.startTime ? ev.startTime.slice(0, 10) : "");
    if (planCategory === "GENERAL") {
      lines.push(
        [
          ev.clubCode ?? "",
          idx + 1,
          coHosts,
          ev.title,
          ev.activityTier ? ACTIVITY_TIER_LABELS[ev.activityTier] : "",
          ev.description ?? "",
          ev.eventScale ? EVENT_SCALE_LABELS[ev.eventScale] : "",
          ev.requestedBudgetVnd ?? "",
          timeLabel,
          ev.durationLabel ?? "",
          ev.planDocumentUrl ?? "",
          ev.budgetDocumentUrl ?? "",
          ev.status,
        ]
          .map(escapeCsvCell)
          .join(","),
      );
    } else {
      lines.push(
        [
          ev.clubCode ?? "",
          idx + 1,
          ev.title,
          ev.description ?? "",
          timeLabel,
          ev.durationLabel ?? "",
          ev.location || (ev.campusZone ? CAMPUS_ZONE_LABELS[ev.campusZone] : ""),
          ev.planDocumentUrl ?? "",
          ev.postReportUrl ?? "",
          ev.planNotes ?? "",
          ev.status,
        ]
          .map(escapeCsvCell)
          .join(","),
      );
    }
  });
  return `\uFEFF${lines.join("\r\n")}`;
}
