export type SupportTicketCategory = 'BUG' | 'ACCOUNT' | 'PERMISSION' | 'FEEDBACK' | 'OTHER';
export type SupportTicketSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type SupportTicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export type CreateSupportTicketInput = {
  title: string;
  description: string;
  category?: SupportTicketCategory;
  severity?: SupportTicketSeverity;
  pagePath?: string | null;
  screenshotStorageKey?: string | null;
  screenshotFileName?: string | null;
  screenshotContentType?: string | null;
};

export type SupportTicketScreenshotUpload = {
  screenshotStorageKey: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
};

export type UpdateSupportTicketInput = {
  status?: SupportTicketStatus;
  severity?: SupportTicketSeverity;
  adminNote?: string | null;
};

export type SupportTicketItem = {
  id: string;
  ticketCode: string;
  reporterId: string;
  reporterName: string | null;
  reporterEmail: string | null;
  reporterStudentCode: string | null;
  category: SupportTicketCategory;
  severity: SupportTicketSeverity;
  status: SupportTicketStatus;
  title: string;
  description: string;
  pagePath: string | null;
  hasScreenshot?: boolean;
  screenshotFileName?: string | null;
  screenshotUrl?: string | null;
  adminNote: string | null;
  resolvedById: string | null;
  resolvedByName: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SupportTicketSummary = {
  total: number;
  openCount: number;
  inProgressCount: number;
  resolvedCount: number;
  closedCount: number;
  activeCriticalCount: number;
};

export type AdminSupportTicketsPage = {
  items: SupportTicketItem[];
  total: number;
  offset: number;
  limit: number;
  summary: SupportTicketSummary;
};
