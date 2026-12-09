import type { InterviewRsvpStatus } from '@/types/application/application.types';

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export type ParsedEmailResult = {
  entries: string[];
  invalid: string[];
};

/**
 * Parses pasted emails (comma/semicolon/newline separated) OR CSV rows ("email,name" or "name,email").
 * Returns entries formatted as "Name <email>" or "email" ready for POST /clubs/{clubId}/invitations.
 */
export function parseInvitationInput(raw: string): ParsedEmailResult {
  const entries: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();

  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    // Skip CSV header rows like "email,name" or "Ho ten,Email"
    const lower = line.toLowerCase();
    if (
      (lower.includes('email') && !line.includes('@')) ||
      lower === 'email'
    ) {
      continue;
    }

    // Handle CSV row with 2 columns: "name,email" or "email,name"
    const csvCols = line
      .split(/[,\t;]/)
      .map((c) => c.trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean);

    if (csvCols.length === 2 && (EMAIL_RE.test(csvCols[0]) !== EMAIL_RE.test(csvCols[1]))) {
      const emailCol = EMAIL_RE.test(csvCols[0]) ? csvCols[0] : csvCols[1];
      const nameCol = EMAIL_RE.test(csvCols[0]) ? csvCols[1] : csvCols[0];
      const normalized = emailCol.toLowerCase();
      if (!seen.has(normalized)) {
        seen.add(normalized);
        entries.push(nameCol ? `${nameCol} <${normalized}>` : normalized);
      }
      continue;
    }

    // Otherwise split all tokens on comma/semicolon/tab
    for (const token of csvCols) {
      const angleMatch = /^([^<]+)<([^>]+)>$/.exec(token);
      if (angleMatch) {
        const name = angleMatch[1].trim();
        const email = angleMatch[2].trim().toLowerCase();
        if (EMAIL_RE.test(email)) {
          if (!seen.has(email)) {
            seen.add(email);
            entries.push(name ? `${name} <${email}>` : email);
          }
        } else {
          invalid.push(token);
        }
        continue;
      }
      const normalized = token.toLowerCase();
      if (EMAIL_RE.test(normalized)) {
        if (!seen.has(normalized)) {
          seen.add(normalized);
          entries.push(normalized);
        }
      } else if (token.length > 0) {
        invalid.push(token);
      }
    }
  }

  return { entries, invalid };
}

export function buildGoogleCalendarInterviewUrl(input: {
  clubName: string;
  interviewAt?: string | null;
  interviewLocation?: string | null;
  interviewNote?: string | null;
}): string | null {
  if (!input.interviewAt) return null;
  const start = new Date(input.interviewAt);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Phỏng vấn ${input.clubName}`,
    dates: `${fmt(start)}/${fmt(end)}`,
  });
  if (input.interviewLocation?.trim()) {
    params.set('location', input.interviewLocation.trim());
  }
  if (input.interviewNote?.trim()) {
    params.set('details', input.interviewNote.trim());
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function interviewRsvpLabel(status?: InterviewRsvpStatus | string | null): {
  label: string;
  variant: 'success' | 'warning' | 'secondary';
} {
  if (status === 'CONFIRMED') {
    return { label: 'Đã xác nhận tham gia', variant: 'success' };
  }
  if (status === 'RESCHEDULE_REQUESTED') {
    return { label: 'Xin đổi lịch', variant: 'warning' };
  }
  return { label: 'Chờ ứng viên xác nhận', variant: 'secondary' };
}
