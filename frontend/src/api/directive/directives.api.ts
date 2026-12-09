import { api, cleanParams } from "@/lib/api/client";
import type {
  CampaignRollupSummary,
  CoHostStatus,
  CreateDirectiveInput,
  DirectiveAssignmentStatus,
  DirectiveEvaluationRating,
  DirectivePageResponse,
  DirectiveStatus,
  DirectiveSummaryReport,
  EventCoHostDetail,
  EventSourceType,
  UpdateDirectiveInput,
  YouthUnionDirective,
} from "@/types/directive/directive.types";

export const directivesApi = {
  directives: (query?: {
    sourceType?: EventSourceType | "";
    status?: DirectiveStatus | "";
    academicTerm?: string;
    clubId?: string;
    ownerDepartmentId?: string;
    offset?: number;
    limit?: number;
  }) => {
    const qs = cleanParams({
      sourceType: query?.sourceType || undefined,
      status: query?.status || undefined,
      academicTerm: query?.academicTerm?.trim() || undefined,
      clubId: query?.clubId || undefined,
      ownerDepartmentId: query?.ownerDepartmentId || undefined,
      offset: query?.offset ?? 0,
      limit: query?.limit ?? 20,
    });
    return api<DirectivePageResponse>(`/directives${qs ? `?${qs}` : ""}`);
  },

  directiveDetail: (directiveId: string) =>
    api<YouthUnionDirective>(`/directives/${directiveId}`),

  createDirective: (body: CreateDirectiveInput) =>
    api<YouthUnionDirective>("/directives", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateDirective: (directiveId: string, body: UpdateDirectiveInput) =>
    api<YouthUnionDirective>(`/directives/${directiveId}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  issueDirective: (directiveId: string) =>
    api<YouthUnionDirective>(`/directives/${directiveId}/issue`, {
      method: "POST",
    }),

  cancelDirective: (directiveId: string, reason?: string) =>
    api<YouthUnionDirective>(`/directives/${directiveId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason: reason?.trim() || null }),
    }),

  remindDirective: (directiveId: string) =>
    api<YouthUnionDirective>(`/directives/${directiveId}/remind`, {
      method: "POST",
    }),

  respondDirectiveAssignment: (
    directiveId: string,
    clubId: string,
    body: {
      status: Extract<DirectiveAssignmentStatus, "ACCEPTED" | "DECLINED" | "IN_PROGRESS">;
      clubNote?: string | null;
      linkedEventId?: string | null;
    },
  ) =>
    api<YouthUnionDirective>(`/directives/${directiveId}/assignments/${clubId}/respond`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  submitDirectiveReport: (
    directiveId: string,
    clubId: string,
    body: {
      reportSummary: string;
      reportUrl?: string | null;
      linkedEventId?: string | null;
    },
  ) =>
    api<YouthUnionDirective>(`/directives/${directiveId}/assignments/${clubId}/submit-report`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  evaluateDirectiveAssignment: (
    directiveId: string,
    clubId: string,
    body: {
      approved: boolean;
      rating?: DirectiveEvaluationRating | null;
      score?: number | null;
      evaluationNote?: string | null;
    },
  ) =>
    api<YouthUnionDirective>(`/directives/${directiveId}/assignments/${clubId}/evaluate`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  directivesSummaryReport: (query?: { sourceType?: EventSourceType | ""; academicTerm?: string }) => {
    const qs = cleanParams({
      sourceType: query?.sourceType || undefined,
      academicTerm: query?.academicTerm?.trim() || undefined,
    });
    return api<DirectiveSummaryReport>(`/reports/directives-summary${qs ? `?${qs}` : ""}`);
  },

  eventCoHosts: (eventId: string) =>
    api<EventCoHostDetail[]>(`/events/${eventId}/co-hosts`),

  clubCoHostInvitations: (clubId: string) =>
    api<EventCoHostDetail[]>(`/clubs/${clubId}/co-host-invitations`),

  inviteEventCoHosts: (
    clubId: string,
    eventId: string,
    invitations: { clubId: string; roleNote?: string | null }[],
  ) =>
    api<EventCoHostDetail[]>(`/clubs/${clubId}/events/${eventId}/co-hosts`, {
      method: "POST",
      body: JSON.stringify({ invitations }),
    }),

  respondEventCoHost: (
    eventId: string,
    coHostClubId: string,
    body: {
      status: Extract<CoHostStatus, "ACCEPTED" | "DECLINED" | "REMOVED">;
      responseNote?: string | null;
    },
  ) =>
    api<EventCoHostDetail>(`/events/${eventId}/co-hosts/${coHostClubId}/respond`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  eventCampaignSummary: (parentEventId: string) =>
    api<CampaignRollupSummary>(`/events/${parentEventId}/campaign-summary`),
};
