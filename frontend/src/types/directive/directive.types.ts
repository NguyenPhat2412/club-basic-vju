export type EventSourceType = "CLUB_INITIATIVE" | "VJU_ANNUAL" | "VNU_DIRECTIVE";

export type DirectiveStatus = "DRAFT" | "ISSUED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type DirectiveAssignmentStatus =
  | "ASSIGNED"
  | "ACCEPTED"
  | "DECLINED"
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "EVALUATED"
  | "WITHDRAWN";

export type DirectiveEvaluationRating =
  | "EXCELLENT"
  | "GOOD"
  | "SATISFACTORY"
  | "NEEDS_IMPROVEMENT"
  | "INCOMPLETE";

export type CoHostStatus = "INVITED" | "ACCEPTED" | "DECLINED" | "REMOVED";

export interface DirectiveAssignment {
  id: string;
  directiveId: string;
  clubId: string;
  clubCode: string;
  clubName: string;
  status: DirectiveAssignmentStatus;
  linkedEventId?: string | null;
  linkedEventTitle?: string | null;
  linkedEventStatus?: string | null;
  clubNote?: string | null;
  reportSummary?: string | null;
  reportUrl?: string | null;
  evaluationRating?: DirectiveEvaluationRating | null;
  evaluationScore?: number | null;
  evaluationNote?: string | null;
  respondedBy?: string | null;
  respondedAt?: string | null;
  submittedAt?: string | null;
  evaluatedBy?: string | null;
  evaluatedAt?: string | null;
}

export interface YouthUnionDirective {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  sourceType: EventSourceType;
  externalRefNo?: string | null;
  ownerDepartmentId?: string | null;
  ownerDepartmentName?: string | null;
  ownerUserId: string;
  ownerUserName: string;
  campaignEventId?: string | null;
  campaignEventTitle?: string | null;
  attachmentDocumentId?: string | null;
  attachmentDocumentTitle?: string | null;
  academicTerm?: string | null;
  dueAt: string;
  status: DirectiveStatus;
  reminderSentAt?: string | null;
  createdAt: string;
  updatedAt: string;
  assignments: DirectiveAssignment[];
}

export interface DirectivePageResponse {
  items: YouthUnionDirective[];
  total: number;
  offset: number;
  limit: number;
}

export interface DirectiveClubScoreRow {
  clubId: string;
  clubCode: string;
  clubName: string;
  totalAssigned: number;
  evaluatedCount: number;
  onTimeCount: number;
  overdueOpenCount: number;
  coHostCount: number;
  averageScore?: number | null;
}

export interface DirectiveSummaryReport {
  sourceType: string;
  academicTerm?: string | null;
  totalDirectives: number;
  vjuAnnualCount: number;
  vnuDirectiveCount: number;
  totalAssignments: number;
  completedAssignments: number;
  overdueAssignments: number;
  clubRankings: DirectiveClubScoreRow[];
  directives: YouthUnionDirective[];
}

export interface EventCoHostDetail {
  eventId: string;
  eventTitle: string;
  hostClubId: string;
  hostClubCode: string;
  hostClubName: string;
  clubId: string;
  clubCode: string;
  clubName: string;
  status: CoHostStatus;
  roleNote?: string | null;
  responseNote?: string | null;
  invitedBy?: string | null;
  respondedBy?: string | null;
  respondedAt?: string | null;
  createdAt: string;
}

export interface CampaignClubContributionRow {
  clubId: string;
  clubCode: string;
  clubName: string;
  eventCount: number;
  registrationCount: number;
  presentCount: number;
  approvedFundraisingVnd: number;
  pendingFundraisingVnd: number;
}

export interface CampaignChildEventRow {
  eventId: string;
  clubId: string;
  clubCode: string;
  clubName: string;
  title: string;
  status: string;
  sourceType: string;
  acceptedCoHostCodes: string[];
  registrationCount: number;
  presentCount: number;
  approvedFundraisingVnd: number;
}

export interface CampaignRollupSummary {
  parentEventId: string;
  parentEventTitle: string;
  parentClubCode: string;
  academicTerm?: string | null;
  childEventCount: number;
  totalDirectives: number;
  totalRegistrations: number;
  totalPresentVisits: number;
  uniqueParticipants: number;
  totalCertificatesIssued: number;
  totalApprovedFundraisingVnd: number;
  totalPendingFundraisingVnd: number;
  clubContributions: CampaignClubContributionRow[];
  childEvents: CampaignChildEventRow[];
}

export interface CreateDirectiveInput {
  title: string;
  description?: string | null;
  sourceType: "VJU_ANNUAL" | "VNU_DIRECTIVE";
  externalRefNo?: string | null;
  ownerDepartmentId?: string | null;
  campaignEventId?: string | null;
  attachmentDocumentId?: string | null;
  academicTerm?: string | null;
  dueAt: string;
  targetClubIds: string[];
  issueImmediately?: boolean;
}

export interface UpdateDirectiveInput {
  title?: string;
  description?: string | null;
  sourceType?: "VJU_ANNUAL" | "VNU_DIRECTIVE";
  externalRefNo?: string | null;
  ownerDepartmentId?: string | null;
  ownerUserId?: string | null;
  campaignEventId?: string | null;
  attachmentDocumentId?: string | null;
  academicTerm?: string | null;
  dueAt?: string;
  addClubIds?: string[];
  withdrawClubIds?: string[];
}

// Standardized clean Vietnamese copy (Zero English jargon)
export const DIRECTIVE_SOURCE_LABELS: Record<EventSourceType, string> = {
  VJU_ANNUAL: "Thường niên Đoàn VJU",
  VNU_DIRECTIVE: "Đoàn – Hội VNU triển khai",
  CLUB_INITIATIVE: "Sáng kiến CLB",
};

export const DIRECTIVE_STATUS_LABELS: Record<DirectiveStatus, string> = {
  DRAFT: "Bản nháp",
  ISSUED: "Đã ban hành",
  IN_PROGRESS: "Đang triển khai",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

export const ASSIGNMENT_STATUS_LABELS: Record<DirectiveAssignmentStatus, string> = {
  ASSIGNED: "Chờ tiếp nhận",
  ACCEPTED: "Đã tiếp nhận",
  DECLINED: "Đề xuất điều chỉnh",
  IN_PROGRESS: "Đang triển khai",
  SUBMITTED: "Đã nộp báo cáo",
  EVALUATED: "Đã nghiệm thu",
  WITHDRAWN: "Đã rút phân công",
};

export const EVALUATION_RATING_LABELS: Record<DirectiveEvaluationRating, string> = {
  EXCELLENT: "Hoàn thành xuất sắc",
  GOOD: "Hoàn thành tốt",
  SATISFACTORY: "Hoàn thành",
  NEEDS_IMPROVEMENT: "Cần rút kinh nghiệm",
  INCOMPLETE: "Chưa hoàn thành",
};

export const COHOST_STATUS_LABELS: Record<CoHostStatus, string> = {
  INVITED: "Chờ phản hồi",
  ACCEPTED: "Đang đồng tổ chức",
  DECLINED: "Đã từ chối",
  REMOVED: "Đã rút phối hợp",
};
