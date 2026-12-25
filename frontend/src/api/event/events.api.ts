import { api, apiBlob, apiForm, cleanParams } from '@/lib/api/client';
import { API_ROUTES } from '@/lib/api/routes';
import type { Page } from '@/types/common.types';
import type {
  AnnualPlanResponse,
  AttendanceItemInput,
  CalendarItem,
  CampusZone,
  ClubActivityType,
  ClubActivityTypeInput,
  ClubActivityTypePatchInput,
  ClubEvent,
  CreateEventFeedbackInput,
  CreateEventInput,
  EventActivityTier,
  EventAttendance,
  EventAttendanceQrToken,
  EventFeedback,
  EventParticipantRole,
  EventPlanCategory,
  EventRegistration,
  EventScale,
  ImportAnnualPlanRequest,
  ImportAnnualPlanResponse,
  ImportAttendanceRequest,
  ImportAttendanceResponse,
  MyEventParticipation,
  PublicEvent,
} from '@/types/event/event.types';

export type EventFeedbackSummary = {
  eventId: string;
  totalCount: number;
  averageRating: number;
  items: EventFeedback[];
  canSubmit?: boolean;
};

export type EventConflictItem = {
  eventId: string;
  title: string;
  clubId: string;
  clubCode: string;
  clubName: string;
  status: string | null;
  startTime: string;
  endTime: string;
  location?: string | null;
  campusZone?: string | null;
  conflictLevel: 'EXACT_VENUE' | 'SAME_CAMPUS_TIME';
  reason: string;
};

export type EventConflictCheckResponse = {
  hasVenueConflict: boolean;
  totalConflicts: number;
  conflicts: EventConflictItem[];
};

export const eventsApi = {
  publicEvents: (offset = 0, limit = 10) =>
    api<Page<PublicEvent>>(`/public/events?${new URLSearchParams({ offset: String(offset), limit: String(limit) })}`),
  publicEventBooths: (eventId: string) =>
    api<PublicEvent[]>(`/public/events/${eventId}/booths`),
  discoverEvents: (offset = 0, limit = 50) =>
    api<Page<PublicEvent>>(`${API_ROUTES.events.discover}?${cleanParams({ offset, limit })}`),
  checkEventConflicts: (params: {
    startTime: string;
    endTime: string;
    location?: string;
    campusZone?: string;
    excludeEventId?: string;
    clubId?: string;
  }) =>
    api<EventConflictCheckResponse>(
      `${API_ROUTES.events.conflicts}?${cleanParams({
        startTime: params.startTime,
        endTime: params.endTime,
        location: params.location?.trim() || undefined,
        campusZone: params.campusZone || undefined,
        excludeEventId: params.excludeEventId || undefined,
        clubId: params.clubId || undefined,
      })}`
    ),
  clubEvents: (clubId: string, q: { status?: string; departmentId?: string; offset?: number; limit?: number } = {}) =>
    api<Page<ClubEvent>>(
      `${API_ROUTES.clubs.events(clubId)}?${cleanParams({
        status: q.status,
        departmentId: q.departmentId,
        offset: q.offset ?? 0,
        limit: q.limit ?? 50,
      })}`
    ),
  eventDetail: (eventId: string) => api<ClubEvent>(`/events/${eventId}`),
  createEvent: (clubId: string, body: CreateEventInput) =>
    api<ClubEvent>(API_ROUTES.clubs.events(clubId), { method: 'POST', body: JSON.stringify(body) }),
  updateEvent: (clubId: string, eventId: string, body: Partial<CreateEventInput>) =>
    api<ClubEvent>(API_ROUTES.clubs.eventDetail(clubId, eventId), {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteEvent: (clubId: string, eventId: string) =>
    api<void>(API_ROUTES.clubs.eventDetail(clubId, eventId), {
      method: 'DELETE',
    }),
  clubActivityTypes: (clubId: string, activeOnly = false) =>
    api<Page<ClubActivityType>>(
      `${API_ROUTES.clubs.activityTypes(clubId)}${activeOnly ? '?activeOnly=true' : ''}`
    ),
  createClubActivityType: (clubId: string, body: ClubActivityTypeInput) =>
    api<ClubActivityType>(API_ROUTES.clubs.activityTypes(clubId), {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateClubActivityType: (clubId: string, activityTypeId: string, body: ClubActivityTypePatchInput) =>
    api<ClubActivityType>(API_ROUTES.clubs.activityTypeDetail(clubId, activityTypeId), {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteClubActivityType: (clubId: string, activityTypeId: string) =>
    api<void>(API_ROUTES.clubs.activityTypeDetail(clubId, activityTypeId), {
      method: 'DELETE',
    }),
  uploadEventCover: (eventId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiForm<ClubEvent>(`/events/${eventId}/cover`, form);
  },
  deleteEventCover: (eventId: string) =>
    api<ClubEvent>(`/events/${eventId}/cover`, { method: 'DELETE' }),
  registerEvent: (
    eventId: string,
    note?: string,
    participantType?: EventParticipantRole,
    needsShuttleBus?: boolean,
  ) =>
    api<EventRegistration>(`/events/${eventId}/registrations`, {
      method: 'POST',
      body: JSON.stringify({
        note: note || undefined,
        participantType: participantType || undefined,
        needsShuttleBus: needsShuttleBus ?? undefined,
      }),
    }),
  cancelEventRegistration: (eventId: string) =>
    api<EventRegistration>(`/events/${eventId}/registrations/me/cancel`, { method: 'PATCH' }),
  uploadEventSubmission: (eventId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiForm<EventRegistration>(API_ROUTES.events.mySubmission(eventId), form);
  },
  downloadEventSubmission: (eventId: string, registrationId: string) =>
    apiBlob(API_ROUTES.events.submissionDownload(eventId, registrationId)),
  updateEventRegistration: (
    eventId: string,
    registrationId: string,
    body: {
      eventRole?: string;
      participantType?: EventParticipantRole;
      status?: 'REGISTERED' | 'CANCELLED';
      note?: string;
    }
  ) =>
    api<EventRegistration>(`/events/${eventId}/registrations/${registrationId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  myEventRegistrations: (q: { status?: string; participantType?: string; offset?: number; limit?: number } = {}) =>
    api<Page<MyEventParticipation>>(
      `${API_ROUTES.users.myEventRegistrations}?${cleanParams({
        status: q.status,
        participantType: q.participantType,
        offset: q.offset ?? 0,
        limit: q.limit ?? 50,
      })}`
    ),
  eventRegistrations: (eventId: string, offset = 0, limit = 100) =>
    api<Page<EventRegistration>>(`/events/${eventId}/registrations?${cleanParams({ offset, limit })}`),
  eventAttendances: (eventId: string) => api<EventAttendance[]>(`/events/${eventId}/attendances`),
  recordAttendance: (eventId: string, items: AttendanceItemInput[], reason?: string) =>
    api<EventAttendance[]>(`/events/${eventId}/attendances`, {
      method: 'PUT',
      body: JSON.stringify({ items, reason: reason?.trim() || undefined }),
    }),
  issueEventAttendanceQrToken: (eventId: string) =>
    api<EventAttendanceQrToken>(`/events/${eventId}/attendances/qr-token`, {
      method: 'POST',
    }),
  checkInEventWithQr: (eventId: string, token: string) =>
    api<EventAttendance>(`/events/${eventId}/attendances/qr-check-in`, {
      method: 'POST',
      body: JSON.stringify({ token: token.trim() }),
    }),
  lockEventAttendance: (eventId: string, otpCode?: string) =>
    api<ClubEvent>(`/events/${eventId}/attendances/lock`, {
      method: 'POST',
      body: JSON.stringify({ otpCode: otpCode?.trim() || undefined }),
    }),
  importEventAttendance: (eventId: string, body: ImportAttendanceRequest) =>
    api<ImportAttendanceResponse>(`/events/${eventId}/attendances/import`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  submitEventForApproval: (clubId: string, eventId: string, note?: string) =>
    api<ClubEvent>(`/clubs/${clubId}/events/${eventId}/submit-approval`, {
      method: 'POST',
      body: JSON.stringify({ note: note?.trim() || undefined }),
    }),
  eventApprovalQueue: (offset = 0, limit = 20) =>
    api<Page<ClubEvent>>(`/events/approval-queue?${cleanParams({ offset, limit })}`),
  approveEvent: (eventId: string, note?: string, planOnly?: boolean) =>
    api<ClubEvent>(`/events/${eventId}/approve`, {
      method: 'POST',
      body: JSON.stringify({
        note: note?.trim() || undefined,
        planOnly: planOnly ?? undefined,
      }),
    }),
  openApprovedEventRegistration: (clubId: string, eventId: string) =>
    api<ClubEvent>(`/clubs/${clubId}/events/${eventId}/open-registration`, {
      method: 'POST',
    }),
  annualPlan: (
    q: {
      academicYear?: string;
      planCategory?: EventPlanCategory;
      clubId?: string;
      activityTier?: EventActivityTier;
      eventScale?: EventScale;
      campusZone?: CampusZone;
      status?: string;
      search?: string;
      offset?: number;
      limit?: number;
    } = {},
  ) =>
    api<AnnualPlanResponse>(
      `/events/annual-plan?${cleanParams({
        academicYear: q.academicYear,
        planCategory: q.planCategory,
        clubId: q.clubId,
        activityTier: q.activityTier,
        eventScale: q.eventScale,
        campusZone: q.campusZone,
        status: q.status,
        search: q.search?.trim() || undefined,
        offset: q.offset ?? 0,
        limit: q.limit ?? 50,
      })}`,
    ),
  importAnnualPlan: (body: ImportAnnualPlanRequest) =>
    api<ImportAnnualPlanResponse>('/events/annual-plan/import', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  requestEventRevision: (eventId: string, note: string) =>
    api<ClubEvent>(`/events/${eventId}/request-revision`, {
      method: 'POST',
      body: JSON.stringify({ note: note.trim() }),
    }),
  listEventFeedbacks: (eventId: string) =>
    api<EventFeedbackSummary>(`/events/${eventId}/feedbacks`),
  submitEventFeedback: (eventId: string, input: CreateEventFeedbackInput) =>
    api<EventFeedback>(`/events/${eventId}/feedbacks`, {
      method: 'POST',
      body: JSON.stringify({
        rating: input.rating,
        comment: input.comment?.trim() || undefined,
      }),
    }),
  myCalendar: (from?: string, to?: string) =>
    api<CalendarItem[]>(
      `${API_ROUTES.users.myCalendar}${cleanParams({ from, to }) ? `?${cleanParams({ from, to })}` : ''}`
    ),
};
