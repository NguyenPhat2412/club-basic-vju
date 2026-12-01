import { api } from '@/lib/api/client';
import type {
  ClubMailConfig,
  EmailDeliveryLogItem,
  EmailDeliveryLogPage,
  EmailTemplateItem,
  EmailTemplatePreview,
  MailLogsQueryParams,
  PreviewEmailTemplateInput,
  SendTestTemplateEmailInput,
  UpdateClubMailConfigInput,
  UpdateEmailTemplateInput,
} from '@/types/mail/mail.types';

function buildLogQuery(params?: MailLogsQueryParams): string {
  const qs = new URLSearchParams();
  if (params?.clubId) qs.set('clubId', params.clubId);
  if (params?.status) qs.set('status', params.status);
  if (params?.templateKey) qs.set('templateKey', params.templateKey);
  if (params?.offset !== undefined) qs.set('offset', String(params.offset));
  if (params?.limit !== undefined) qs.set('limit', String(params.limit));
  const raw = qs.toString();
  return raw ? `?${raw}` : '';
}

export const mailApi = {
  // System Admin scope
  systemMailTemplates: () => api<EmailTemplateItem[]>('/system/mail/templates'),
  updateSystemMailTemplate: (templateKey: string, body: UpdateEmailTemplateInput) =>
    api<EmailTemplateItem>(`/system/mail/templates/${encodeURIComponent(templateKey)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  resetSystemMailTemplate: (templateKey: string) =>
    api<void>(`/system/mail/templates/${encodeURIComponent(templateKey)}`, {
      method: 'DELETE',
    }),
  previewSystemMailTemplate: (templateKey: string, body?: PreviewEmailTemplateInput) =>
    api<EmailTemplatePreview>(`/system/mail/templates/${encodeURIComponent(templateKey)}/preview`, {
      method: 'PUT',
      body: JSON.stringify(body ?? {}),
    }),
  testSystemMailTemplate: (templateKey: string, body: SendTestTemplateEmailInput) =>
    api<EmailDeliveryLogItem>(`/system/mail/templates/${encodeURIComponent(templateKey)}/test`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  systemMailLogs: (params?: MailLogsQueryParams) =>
    api<EmailDeliveryLogPage>(`/system/mail/logs${buildLogQuery(params)}`),
  retrySystemMailLog: (logId: string) =>
    api<EmailDeliveryLogItem>(`/system/mail/logs/${encodeURIComponent(logId)}/retry`, {
      method: 'PUT',
    }),

  // Club scope
  clubMailConfig: (clubId: string) =>
    api<ClubMailConfig>(`/clubs/${encodeURIComponent(clubId)}/mail/config`),
  updateClubMailConfig: (clubId: string, body: UpdateClubMailConfigInput) =>
    api<ClubMailConfig>(`/clubs/${encodeURIComponent(clubId)}/mail/config`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  testClubMailSmtp: (clubId: string, recipientEmail: string) =>
    api<void>(`/clubs/${encodeURIComponent(clubId)}/mail/config/smtp-test`, {
      method: 'PUT',
      body: JSON.stringify({ recipientEmail }),
    }),
  clubMailTemplates: (clubId: string) =>
    api<EmailTemplateItem[]>(`/clubs/${encodeURIComponent(clubId)}/mail/templates`),
  updateClubMailTemplate: (clubId: string, templateKey: string, body: UpdateEmailTemplateInput) =>
    api<EmailTemplateItem>(
      `/clubs/${encodeURIComponent(clubId)}/mail/templates/${encodeURIComponent(templateKey)}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
    ),
  resetClubMailTemplate: (clubId: string, templateKey: string) =>
    api<void>(
      `/clubs/${encodeURIComponent(clubId)}/mail/templates/${encodeURIComponent(templateKey)}`,
      { method: 'DELETE' },
    ),
  previewClubMailTemplate: (clubId: string, templateKey: string, body?: PreviewEmailTemplateInput) =>
    api<EmailTemplatePreview>(
      `/clubs/${encodeURIComponent(clubId)}/mail/templates/${encodeURIComponent(templateKey)}/preview`,
      {
        method: 'PUT',
        body: JSON.stringify(body ?? {}),
      },
    ),
  testClubMailTemplate: (clubId: string, templateKey: string, body: SendTestTemplateEmailInput) =>
    api<EmailDeliveryLogItem>(
      `/clubs/${encodeURIComponent(clubId)}/mail/templates/${encodeURIComponent(templateKey)}/test`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
    ),
  clubMailLogs: (clubId: string, params?: MailLogsQueryParams) =>
    api<EmailDeliveryLogPage>(
      `/clubs/${encodeURIComponent(clubId)}/mail/logs${buildLogQuery(params)}`,
    ),
  retryClubMailLog: (clubId: string, logId: string) =>
    api<EmailDeliveryLogItem>(
      `/clubs/${encodeURIComponent(clubId)}/mail/logs/${encodeURIComponent(logId)}/retry`,
      { method: 'PUT' },
    ),
};
