import { api, apiBlob, apiForm } from '@/lib/api/client';
import { API_ROUTES } from '@/lib/api/routes';
import type {
  AdminSupportTicketsPage,
  CreateSupportTicketInput,
  Page,
  SupportTicketItem,
  SupportTicketScreenshotUpload,
  UpdateSupportTicketInput,
} from '@/types';

function toQuery(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      sp.set(key, String(value));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export const supportApi = {
  createSupportTicket: (body: CreateSupportTicketInput) =>
    api<SupportTicketItem>(API_ROUTES.support.tickets, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  uploadSupportTicketScreenshot: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiForm<SupportTicketScreenshotUpload>(API_ROUTES.support.screenshots, form);
  },

  getSupportTicketScreenshotBlob: (ticketId: string) =>
    apiBlob(API_ROUTES.support.screenshot(ticketId)),

  mySupportTickets: (offset = 0, limit = 20) =>
    api<Page<SupportTicketItem>>(
      `${API_ROUTES.support.myTickets}${toQuery({ offset, limit })}`,
    ),

  adminSupportTickets: (params?: {
    status?: string;
    category?: string;
    severity?: string;
    search?: string;
    offset?: number;
    limit?: number;
  }) =>
    api<AdminSupportTicketsPage>(
      `${API_ROUTES.support.adminTickets}${toQuery({
        status: params?.status,
        category: params?.category,
        severity: params?.severity,
        search: params?.search,
        offset: params?.offset ?? 0,
        limit: params?.limit ?? 20,
      })}`,
    ),

  updateAdminSupportTicket: (ticketId: string, body: UpdateSupportTicketInput) =>
    api<SupportTicketItem>(API_ROUTES.support.adminTicketById(ticketId), {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};
