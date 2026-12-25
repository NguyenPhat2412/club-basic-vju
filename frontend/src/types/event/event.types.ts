export type EventParticipantRole = 'MEMBER' | 'ORGANIZER' | 'CTV' | 'ATTENDEE';

export type EventPlanCategory = 'GENERAL' | 'RECURRING_INTERNAL';
export type EventActivityTier = 'MAJOR' | 'MINOR' | 'RECURRING';
export type EventScale = 'INTERNAL' | 'CAMPUS' | 'VNU' | 'EXTERNAL';
export type CampusZone = 'HOA_LAC' | 'MY_DINH' | 'BOTH' | 'EXTERNAL' | 'TBD';

export type EventCoHostItem = {
  clubId: string;
  clubCode: string;
  clubName: string;
};

export type PublicEvent = {
  id: string;
  clubId: string;
  clubCode?: string | null;
  clubName: string;
  departmentId?: string;
  departmentName?: string;
  title: string;
  description?: string;
  eventType: string;
  eventTypeLabel?: string | null;
  location?: string;
  startTime: string;
  endTime: string;
  registrationDeadline?: string | null;
  allowCtv: boolean;
  allowPublicAttendees?: boolean;
  requiresSubmission?: boolean;
  maxParticipants?: number;
  status: string;
  completedAt?: string;
  academicTerm?: string | null;
  attendanceLockedAt?: string | null;
  attendanceLockedBy?: string | null;
  attendanceSignatureSha256?: string | null;
  certificateTemplateUrl?: string | null;
  coverImageUrl?: string | null;
  parentEventId?: string | null;
  parentEventTitle?: string | null;
  boothCode?: string | null;
  venueMapUrl?: string | null;
  facebookPostUrl?: string | null;
  recapAlbumUrl?: string | null;
  allowShuttleBus?: boolean;
  childBoothCount?: number;
  coHosts?: EventCoHostItem[];
  approvalNote?: string | null;
  submittedForApprovalAt?: string | null;
  submittedForApprovalBy?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  trainingPoints?: number | null;
  sourceType?: string | null;
  directiveId?: string | null;
  academicYear?: string | null;
  planCategory?: EventPlanCategory | null;
  activityTier?: EventActivityTier | null;
  eventScale?: EventScale | null;
  campusZone?: CampusZone | null;
  tentativeTimeLabel?: string | null;
  durationLabel?: string | null;
  requestedBudgetVnd?: number | null;
  externalCoHosts?: string | null;
  planDocumentUrl?: string | null;
  budgetDocumentUrl?: string | null;
  postReportUrl?: string | null;
  planNotes?: string | null;
};

export type ClubEvent = Omit<PublicEvent, 'startTime' | 'endTime'> & {
  startTime?: string | null;
  endTime?: string | null;
  clubCode?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ClubActivityType = {
  id: string;
  clubId: string;
  code: string;
  name: string;
  description?: string | null;
  allowMemberWalkInAttendance: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  sortOrder: number;
  eventCount: number;
  createdAt?: string;
  updatedAt?: string;
};

export type ClubActivityTypeInput = {
  code?: string;
  name: string;
  description?: string;
  allowMemberWalkInAttendance?: boolean;
  sortOrder?: number;
};

export type ClubActivityTypePatchInput = {
  name?: string;
  description?: string;
  allowMemberWalkInAttendance?: boolean;
  status?: 'ACTIVE' | 'INACTIVE';
  sortOrder?: number;
};

export type CreateEventInput = {
  departmentId?: string;
  title: string;
  description?: string;
  eventType?: string;
  location?: string;
  startTime?: string;
  endTime?: string;
  registrationDeadline?: string;
  clearConcreteTimes?: boolean;
  allowCtv?: boolean;
  allowPublicAttendees?: boolean;
  requiresSubmission?: boolean;
  maxParticipants?: number;
  status?: string;
  academicTerm?: string;
  coverImageUrl?: string;
  parentEventId?: string;
  clearParentEvent?: boolean;
  boothCode?: string;
  venueMapUrl?: string;
  facebookPostUrl?: string;
  recapAlbumUrl?: string;
  allowShuttleBus?: boolean;
  coHostClubIds?: string[];
  trainingPoints?: number | null;
  academicYear?: string;
  planCategory?: EventPlanCategory;
  activityTier?: EventActivityTier;
  eventScale?: EventScale;
  campusZone?: CampusZone;
  tentativeTimeLabel?: string;
  durationLabel?: string;
  requestedBudgetVnd?: number | null;
  clearRequestedBudget?: boolean;
  externalCoHosts?: string;
  planDocumentUrl?: string;
  budgetDocumentUrl?: string;
  postReportUrl?: string;
  planNotes?: string;
};

export type AnnualPlanUnitSummary = {
  clubId: string;
  clubCode: string;
  clubName: string;
  totalActivities: number;
  generalCount: number;
  recurringInternalCount: number;
  completedCount: number;
  approvedOrActiveCount: number;
  totalRequestedBudgetVnd: number;
};

export type AnnualPlanResponse = {
  academicYear?: string | null;
  totalActivities: number;
  generalCount: number;
  recurringInternalCount: number;
  totalRequestedBudgetVnd: number;
  byStatus: Record<string, number>;
  byScale: Record<string, number>;
  byUnit: AnnualPlanUnitSummary[];
  items: ClubEvent[];
  total: number;
  offset: number;
  limit: number;
};

export type ImportAnnualPlanItem = {
  clubCode: string;
  title: string;
  description?: string;
  planCategory?: EventPlanCategory;
  activityTier?: EventActivityTier;
  eventScale?: EventScale;
  campusZone?: CampusZone;
  location?: string;
  startTime?: string;
  endTime?: string;
  registrationDeadline?: string;
  tentativeTimeLabel?: string;
  durationLabel?: string;
  requestedBudgetVnd?: number;
  coHostClubCodes?: string[];
  externalCoHosts?: string;
  planDocumentUrl?: string;
  budgetDocumentUrl?: string;
  postReportUrl?: string;
  planNotes?: string;
  status?: string;
};

export type ImportAnnualPlanRequest = {
  academicYear: string;
  dryRun: boolean;
  items: ImportAnnualPlanItem[];
};

export type ImportAnnualPlanRowResult = {
  rowIndex: number;
  clubCode: string;
  title: string;
  action: 'WOULD_CREATE' | 'CREATED' | 'SKIPPED_DUPLICATE' | 'FAILED';
  message: string;
  eventId?: string | null;
};

export type ImportAnnualPlanResponse = {
  academicYear: string;
  dryRun: boolean;
  totalRows: number;
  createdCount: number;
  skippedDuplicateCount: number;
  failedCount: number;
  totalRequestedBudgetVnd: number;
  results: ImportAnnualPlanRowResult[];
};

export type EventRegistration = {
  id: string;
  eventId: string;
  userId: string;
  userEmail?: string;
  userFullName?: string;
  studentCode?: string;
  userAvatarUrl?: string;
  participantType: string;
  eventRole?: string;
  status: string;
  note?: string;
  registeredAt: string;
  cancelledAt?: string;
  submissionFileName?: string;
  submissionUploadedAt?: string;
  needsShuttleBus?: boolean;
};

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export type AttendanceItemInput = {
  userId: string;
  status: AttendanceStatus;
  note?: string;
  expectedVersion?: number;
};

export type AttendanceImportRowInput = {
  studentCode?: string;
  email?: string;
  fullName?: string;
  status?: AttendanceStatus;
};

export type ImportAttendanceRequest = {
  rows: AttendanceImportRowInput[];
  autoRegisterMissing?: boolean;
  reason?: string;
};

export type ImportAttendanceErrorItem = {
  rowNumber: number;
  identifier: string;
  reason: string;
};

export type ImportAttendanceResponse = {
  totalRows: number;
  importedCount: number;
  createdRegistrationsCount: number;
  updatedCount: number;
  skippedCount: number;
  errors: ImportAttendanceErrorItem[];
};

export type EventAttendance = {
  id: string;
  eventId: string;
  userId: string;
  userEmail?: string;
  userFullName?: string;
  studentCode?: string;
  status: AttendanceStatus;
  note?: string;
  editReason?: string;
  version: number;
  checkedBy: string;
  checkedAt: string;
};

export type EventAttendanceQrToken = {
  eventId: string;
  eventTitle: string;
  token: string;
  expiresAt: string;
  ttlSeconds: number;
};

export type MyEventParticipation = {
  registrationId: string;
  eventId: string;
  clubId: string;
  clubCode: string;
  clubName: string;
  eventTitle: string;
  eventType: string;
  eventStatus: string;
  location?: string;
  startTime: string;
  endTime: string;
  registrationDeadline?: string | null;
  participantType: string;
  eventRole?: string;
  registrationStatus: string;
  registeredAt: string;
  cancelledAt?: string;
  attendanceStatus?: AttendanceStatus;
  attendanceNote?: string;
  attendanceEditReason?: string;
  checkedAt?: string;
  countedAsAttended: boolean;
  requiresSubmission?: boolean;
  submissionFileName?: string;
  submissionUploadedAt?: string;
};

export type CalendarItem = {
  id: string;
  itemType: 'EVENT' | 'TASK_DEADLINE';
  clubId: string;
  clubName: string;
  departmentId?: string;
  title: string;
  status: string;
  location?: string;
  startTime: string;
  endTime: string;
};

export type EventFeedback = {
  id: string;
  eventId: string;
  userId: string;
  userFullName?: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
};

export type CreateEventFeedbackInput = {
  rating: number;
  comment?: string;
};
