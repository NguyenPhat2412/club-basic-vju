import type {
  CampusZone,
  ClubEvent,
  CreateEventInput,
  EventActivityTier,
  EventPlanCategory,
  EventScale,
} from '@/types/event/event.types';
import { currentAcademicYear } from '@/utils/export/training-points-report';

export interface EventFormValues {
  departmentId: string;
  title: string;
  description: string;
  eventType: string;
  location: string;
  startTime: string;
  endTime: string;
  registrationDeadline: string;
  allowCtv: boolean;
  allowPublicAttendees: boolean;
  requiresSubmission: boolean;
  maxParticipants: string;
  status: string;
  parentEventId: string;
  boothCode: string;
  venueMapUrl: string;
  facebookPostUrl: string;
  recapAlbumUrl: string;
  allowShuttleBus: boolean;
  coHostClubIds: string[];
  trainingPoints: string;
  tentativeMode: boolean;
  academicYear: string;
  planCategory: EventPlanCategory;
  activityTier: EventActivityTier | '';
  eventScale: EventScale;
  campusZone: CampusZone | '';
  tentativeTimeLabel: string;
  durationLabel: string;
  requestedBudgetVnd: string;
  externalCoHosts: string;
  planDocumentUrl: string;
  budgetDocumentUrl: string;
  postReportUrl: string;
  planNotes: string;
}

export type EventFormState = EventFormValues;
export type EventFormDraft = EventFormValues;

export const EVENT_TYPE_LABELS: Record<string, string> = {
  CLUB_EVENT: 'Sự kiện câu lạc bộ',
  MEETING: 'Lịch sinh hoạt nội bộ CLB',
  WORKSHOP: 'Workshop / Hội thảo',
  RECRUITMENT: 'Phỏng vấn / Tuyển CTV sự kiện',
};

export function resolveEventTypeLabel(
  ev: { eventType: string; eventTypeLabel?: string | null },
  customLabels?: Record<string, string>,
): string {
  if (ev.eventTypeLabel?.trim()) return ev.eventTypeLabel.trim();
  if (customLabels?.[ev.eventType]) return customLabels[ev.eventType];
  return EVENT_TYPE_LABELS[ev.eventType] ?? ev.eventType;
}

export function resolveEffectiveEventStatus(
  ev: { status: string; endTime?: string | null; registrationDeadline?: string | null },
  nowMs = Date.now(),
): string {
  if (ev.status === 'OPEN_REGISTRATION') {
    if (ev.endTime) {
      const endMs = new Date(ev.endTime).getTime();
      if (!Number.isNaN(endMs) && endMs <= nowMs) return 'COMPLETED';
    }
    if (ev.registrationDeadline) {
      const dlMs = new Date(ev.registrationDeadline).getTime();
      if (!Number.isNaN(dlMs) && dlMs <= nowMs) return 'CLOSED_REGISTRATION';
    }
  }
  return ev.status;
}

export const EMPTY_EVENT_FORM: EventFormValues = {
  departmentId: '',
  title: '',
  description: '',
  eventType: 'CLUB_EVENT',
  location: '',
  startTime: '',
  endTime: '',
  registrationDeadline: '',
  allowCtv: true,
  allowPublicAttendees: true,
  requiresSubmission: false,
  maxParticipants: '',
  status: 'OPEN_REGISTRATION',
  parentEventId: '',
  boothCode: '',
  venueMapUrl: '',
  facebookPostUrl: '',
  recapAlbumUrl: '',
  allowShuttleBus: false,
  coHostClubIds: [],
  trainingPoints: '',
  tentativeMode: false,
  academicYear: currentAcademicYear(),
  planCategory: 'GENERAL',
  activityTier: '',
  eventScale: 'CAMPUS',
  campusZone: '',
  tentativeTimeLabel: '',
  durationLabel: '',
  requestedBudgetVnd: '',
  externalCoHosts: '',
  planDocumentUrl: '',
  budgetDocumentUrl: '',
  postReportUrl: '',
  planNotes: '',
};

export function isEventPublic(ev: { allowPublicAttendees?: boolean; allowCtv: boolean }): boolean {
  const allowPublic = ev.allowPublicAttendees ?? ev.allowCtv;
  return allowPublic || ev.allowCtv;
}

export function getEventScopeLabel(ev: { allowPublicAttendees?: boolean; allowCtv: boolean }): string {
  const allowPublic = ev.allowPublicAttendees ?? ev.allowCtv;
  if (allowPublic && ev.allowCtv) return 'Mở tham dự & tuyển CTV';
  if (allowPublic) return 'Mở tham dự toàn trường';
  if (ev.allowCtv) return 'Mở tuyển CTV toàn trường';
  return 'Sự kiện nội bộ CLB';
}

export function areEventsRelatedInFestival(
  a: { id: string; parentEventId?: string | null },
  b: { id: string; parentEventId?: string | null },
): boolean {
  if (a.id === b.parentEventId || b.id === a.parentEventId) return true;
  return Boolean(a.parentEventId && a.parentEventId === b.parentEventId);
}

export function emptyEventFormDraft(): EventFormValues {
  return { ...EMPTY_EVENT_FORM, coHostClubIds: [] };
}

export function toEventFormValues(ev: ClubEvent): EventFormValues {
  return {
    title: ev.title,
    eventType: ev.eventType,
    departmentId: ev.departmentId ?? '',
    location: ev.location ?? '',
    startTime: toLocalInput(ev.startTime),
    endTime: toLocalInput(ev.endTime),
    registrationDeadline: toLocalInput(ev.registrationDeadline),
    maxParticipants: ev.maxParticipants ? String(ev.maxParticipants) : '',
    allowCtv: ev.allowCtv,
    allowPublicAttendees: ev.allowPublicAttendees ?? ev.allowCtv,
    requiresSubmission: Boolean(ev.requiresSubmission),
    status: ev.status,
    description: ev.description ?? '',
    parentEventId: ev.parentEventId ?? '',
    boothCode: ev.boothCode ?? '',
    venueMapUrl: ev.venueMapUrl ?? '',
    facebookPostUrl: ev.facebookPostUrl ?? '',
    recapAlbumUrl: ev.recapAlbumUrl ?? '',
    allowShuttleBus: Boolean(ev.allowShuttleBus),
    coHostClubIds: (ev.coHosts ?? []).map((c) => c.clubId),
    trainingPoints: ev.trainingPoints != null ? String(ev.trainingPoints) : '',
    tentativeMode: !ev.startTime,
    academicYear: ev.academicYear ?? '',
    planCategory: ev.planCategory ?? 'GENERAL',
    activityTier: ev.activityTier ?? '',
    eventScale: ev.eventScale ?? 'CAMPUS',
    campusZone: ev.campusZone ?? '',
    tentativeTimeLabel: ev.tentativeTimeLabel ?? '',
    durationLabel: ev.durationLabel ?? '',
    requestedBudgetVnd: ev.requestedBudgetVnd != null ? String(ev.requestedBudgetVnd) : '',
    externalCoHosts: ev.externalCoHosts ?? '',
    planDocumentUrl: ev.planDocumentUrl ?? '',
    budgetDocumentUrl: ev.budgetDocumentUrl ?? '',
    postReportUrl: ev.postReportUrl ?? '',
    planNotes: ev.planNotes ?? '',
  };
}

export function isEventSubmissionLocked(
  eventStatus: string,
  registrationDeadline?: string | null,
  nowMs = Date.now(),
): boolean {
  if (eventStatus !== 'OPEN_REGISTRATION') return true;
  if (!registrationDeadline) return false;
  const deadlineMs = new Date(registrationDeadline).getTime();
  return !Number.isNaN(deadlineMs) && nowMs > deadlineMs;
}

export function toIso(localStr: string): string {
  if (!localStr) return '';
  const d = new Date(localStr);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export function toLocalInput(isoStr?: string | null): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function toCreateEventPayload(
  draft: EventFormValues,
  academicTerm?: string,
  editingParentId?: string | null,
  isUpdate = false,
): CreateEventInput {
  const nextParentId = draft.parentEventId.trim() || undefined;
  const clearParent = Boolean(editingParentId && !nextParentId);
  return {
    departmentId: draft.departmentId || undefined,
    title: draft.title.trim(),
    description: draft.description.trim() || undefined,
    eventType: draft.eventType || 'CLUB_EVENT',
    location: draft.location.trim() || undefined,
    startTime: draft.tentativeMode ? undefined : toIso(draft.startTime) || undefined,
    endTime: draft.tentativeMode ? undefined : toIso(draft.endTime) || undefined,
    registrationDeadline: draft.tentativeMode
      ? undefined
      : toIso(draft.registrationDeadline || draft.startTime) || undefined,
    clearConcreteTimes: isUpdate && draft.tentativeMode ? true : undefined,
    allowCtv: draft.allowCtv,
    allowPublicAttendees: draft.allowPublicAttendees,
    requiresSubmission: draft.requiresSubmission,
    maxParticipants: draft.maxParticipants ? Number(draft.maxParticipants) : undefined,
    status: draft.status || undefined,
    academicTerm: academicTerm || undefined,
    parentEventId: nextParentId,
    clearParentEvent: clearParent || undefined,
    boothCode: nextParentId ? draft.boothCode.trim() : '',
    venueMapUrl: draft.venueMapUrl.trim(),
    facebookPostUrl: draft.facebookPostUrl.trim(),
    recapAlbumUrl: draft.recapAlbumUrl.trim(),
    allowShuttleBus: draft.allowShuttleBus,
    coHostClubIds: draft.coHostClubIds,
    trainingPoints: draft.trainingPoints.trim() ? Number(draft.trainingPoints) : undefined,
    academicYear: draft.academicYear.trim() || undefined,
    planCategory: draft.planCategory,
    activityTier: draft.activityTier || undefined,
    eventScale: draft.eventScale,
    campusZone: draft.campusZone || undefined,
    tentativeTimeLabel: draft.tentativeTimeLabel.trim() || undefined,
    durationLabel: draft.durationLabel.trim() || undefined,
    requestedBudgetVnd: draft.requestedBudgetVnd.trim()
      ? Number(draft.requestedBudgetVnd.replace(/[^\d]/g, ''))
      : undefined,
    clearRequestedBudget: isUpdate && !draft.requestedBudgetVnd.trim() ? true : undefined,
    externalCoHosts: draft.externalCoHosts.trim() || undefined,
    planDocumentUrl: draft.planDocumentUrl.trim(),
    budgetDocumentUrl: draft.budgetDocumentUrl.trim(),
    postReportUrl: draft.postReportUrl.trim(),
    planNotes: draft.planNotes.trim() || undefined,
  };
}
