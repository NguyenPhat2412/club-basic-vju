import { API_BASE, api, apiForm, cleanParams } from '@/lib/api/client';
import { API_ROUTES } from '@/lib/api/routes';
import type { Page } from '@/types/common.types';
import type {
  AcceptClubInvitationResult,
  Application,
  ApplicationFile,
  ApplicationForm,
  ApplicationReviewSummary,
  ApplicationSummary,
  BatchClubInvitationResult,
  BatchScheduleInterviewInput,
  BatchScheduleInterviewResult,
  ClubInvitation,
  CreateApplicationInput,
  CreateClubInvitationsInput,
  EvaluateInterviewInput,
  PublicClubInvitation,
  RespondInterviewRsvpInput,
  ReviewApplicationInput,
  ScheduleInterviewInput,
  UpdateApplicationInput,
  UpsertApplicationFormInput,
} from '@/types/application/application.types';

export const applicationsApi = {
  apply: (clubId: string, body: CreateApplicationInput | string) =>
    api<Application>(API_ROUTES.clubs.applications(clubId), {
      method: 'POST',
      body: JSON.stringify(typeof body === 'string' ? { message: body } : body),
    }),
  applicationReviewSummary: () => api<ApplicationReviewSummary>(API_ROUTES.users.applicationReviewSummary),
  myApplications: (q: { status?: string; clubId?: string; sort?: string; offset?: number; limit?: number } = {}) =>
    api<Page<ApplicationSummary>>(
      `${API_ROUTES.users.myApplications}?${cleanParams({
        status: q.status,
        clubId: q.clubId,
        sort: q.sort,
        offset: q.offset ?? 0,
        limit: q.limit ?? 50,
      })}`
    ),
  application: (id: string) => api<Application>(API_ROUTES.users.myApplicationDetail(id)),
  updateMyApplication: (id: string, body: UpdateApplicationInput) =>
    api<Application>(API_ROUTES.users.myApplicationDetail(id), { method: 'PUT', body: JSON.stringify(body) }),
  cancelApplication: (id: string) =>
    api<Application>(API_ROUTES.users.myApplicationCancel(id), { method: 'PATCH' }),
  clubApplicationForm: (clubId: string) =>
    api<ApplicationForm>(API_ROUTES.clubs.activeApplicationForm(clubId)),
  clubApplicationForms: (clubId: string) =>
    api<ApplicationForm[]>(API_ROUTES.clubs.applicationForms(clubId)),
  createClubApplicationForm: (clubId: string, body: UpsertApplicationFormInput) =>
    api<ApplicationForm>(API_ROUTES.clubs.applicationForms(clubId), {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateClubApplicationForm: (clubId: string, formId: string, body: UpsertApplicationFormInput) =>
    api<ApplicationForm>(API_ROUTES.clubs.applicationFormDetail(clubId, formId), {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteClubApplicationForm: (clubId: string, formId: string) =>
    api<void>(API_ROUTES.clubs.applicationFormDetail(clubId, formId), { method: 'DELETE' }),
  uploadFormFile: (clubId: string, formId: string, file: File, fileCategory?: string) => {
    const form = new FormData();
    form.append('file', file);
    const q = fileCategory ? `?fileCategory=${encodeURIComponent(fileCategory)}` : '';
    return apiForm<ApplicationFile>(`${API_ROUTES.clubs.applicationFormFiles(clubId, formId)}${q}`, form);
  },
  deleteFormFile: (clubId: string, formId: string, fileId: string) =>
    api<void>(API_ROUTES.clubs.applicationFormFileDetail(clubId, formId, fileId), { method: 'DELETE' }),
  uploadApplicationFile: (applicationId: string, file: File, fileCategory?: string) => {
    const form = new FormData();
    form.append('file', file);
    const q = fileCategory ? `?fileCategory=${encodeURIComponent(fileCategory)}` : '';
    return apiForm<ApplicationFile>(`/applications/${applicationId}/files${q}`, form);
  },
  deleteApplicationFile: (applicationId: string, fileId: string) =>
    api<void>(`/applications/${applicationId}/files/${fileId}`, { method: 'DELETE' }),
  applicationFileUrl: (fileId: string, inline = false) =>
    `${API_BASE}/api/v1/application-files/${fileId}/download?inline=${inline}`,
  clubApplications: (
    clubId: string,
    q: { status?: string; search?: string; createdFrom?: string; createdTo?: string; sort?: string; offset?: number; limit?: number } = {}
  ) =>
    api<Page<Application>>(
      `${API_ROUTES.clubs.applications(clubId)}?${cleanParams({
        status: q.status,
        search: q.search,
        createdFrom: q.createdFrom,
        createdTo: q.createdTo,
        sort: q.sort,
        offset: q.offset ?? 0,
        limit: q.limit ?? 20,
      })}`
    ),
  clubApplicationDetail: (clubId: string, applicationId: string) =>
    api<Application>(API_ROUTES.clubs.applicationDetail(clubId, applicationId)),
  updateClubApplication: (clubId: string, applicationId: string, body: UpdateApplicationInput) =>
    api<Application>(API_ROUTES.clubs.applicationDetail(clubId, applicationId), {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  approve: (clubId: string, applicationId: string, body: ReviewApplicationInput | string = {}, departmentId?: string) =>
    api<Application>(API_ROUTES.clubs.applicationApprove(clubId, applicationId), {
      method: 'POST',
      body: JSON.stringify(
        typeof body === 'string'
          ? { reviewNote: body || undefined, departmentId: departmentId || undefined }
          : {
              reviewNote: body.reviewNote || undefined,
              internalNote: body.internalNote || undefined,
              departmentId: body.departmentId || undefined,
              skipDepartmentAssignment: body.skipDepartmentAssignment,
            }
      ),
    }),
  reject: (clubId: string, applicationId: string, body: ReviewApplicationInput | string = {}) =>
    api<Application>(API_ROUTES.clubs.applicationReject(clubId, applicationId), {
      method: 'POST',
      body: JSON.stringify(
        typeof body === 'string'
          ? { reviewNote: body || undefined }
          : {
              reviewNote: body.reviewNote || undefined,
              internalNote: body.internalNote || undefined,
            }
      ),
    }),
  scheduleApplicationInterview: (
    clubId: string,
    applicationId: string,
    payload: ScheduleInterviewInput
  ) =>
    api<Application>(API_ROUTES.clubs.applicationInterview(clubId, applicationId), {
      method: 'PATCH',
      body: JSON.stringify({
        interviewAt: payload.interviewAt,
        interviewLocation: payload.interviewLocation,
        interviewNote: payload.interviewNote?.trim() || undefined,
      }),
    }),
  remindApplicationInterview: (clubId: string, applicationId: string) =>
    api<Application>(API_ROUTES.clubs.applicationInterviewRemind(clubId, applicationId), {
      method: 'POST',
    }),
  evaluateApplicationInterview: (
    clubId: string,
    applicationId: string,
    payload: EvaluateInterviewInput
  ) =>
    api<Application>(API_ROUTES.clubs.applicationInterviewEvaluate(clubId, applicationId), {
      method: 'PATCH',
      body: JSON.stringify({
        scoreMotivation: payload.scoreMotivation,
        scoreSkills: payload.scoreSkills,
        scoreFit: payload.scoreFit,
        evaluationNote: payload.evaluationNote?.trim() || undefined,
      }),
    }),
  batchScheduleApplicationInterviews: (
    clubId: string,
    payload: BatchScheduleInterviewInput
  ) =>
    api<BatchScheduleInterviewResult>(API_ROUTES.clubs.applicationInterviewBatch(clubId), {
      method: 'POST',
      body: JSON.stringify({
        applicationIds: payload.applicationIds,
        firstInterviewAt: payload.firstInterviewAt,
        intervalMinutes: payload.intervalMinutes ?? 0,
        interviewLocation: payload.interviewLocation,
        interviewNote: payload.interviewNote || undefined,
      }),
    }),
  respondInterviewRsvp: (applicationId: string, payload: RespondInterviewRsvpInput) =>
    api<Application>(API_ROUTES.users.myApplicationInterviewRsvp(applicationId), {
      method: 'PATCH',
      body: JSON.stringify({
        rsvpStatus: payload.rsvpStatus,
        note: payload.note?.trim() || undefined,
      }),
    }),
  listClubInvitations: (
    clubId: string,
    q: { status?: string; offset?: number; limit?: number } = {}
  ) =>
    api<Page<ClubInvitation>>(
      `${API_ROUTES.clubs.invitations(clubId)}?${cleanParams({
        status: q.status,
        offset: q.offset ?? 0,
        limit: q.limit ?? 30,
      })}`
    ),
  createClubInvitations: (clubId: string, payload: CreateClubInvitationsInput) =>
    api<BatchClubInvitationResult>(API_ROUTES.clubs.invitations(clubId), {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resendClubInvitation: (clubId: string, invitationId: string) =>
    api<ClubInvitation>(API_ROUTES.clubs.invitationResend(clubId, invitationId), {
      method: 'POST',
    }),
  revokeClubInvitation: (clubId: string, invitationId: string) =>
    api<void>(API_ROUTES.clubs.invitationDetail(clubId, invitationId), {
      method: 'DELETE',
    }),
  getPublicInvitation: (token: string) =>
    api<PublicClubInvitation>(API_ROUTES.clubs.publicInvitation(token)),
  acceptClubInvitation: (token: string) =>
    api<AcceptClubInvitationResult>(API_ROUTES.clubs.acceptInvitation(token), {
      method: 'POST',
    }),
};
