import type { Page } from '@/types/common.types';

export type MailTemplateScope = 'SYSTEM' | 'CLUB';
export type ClubMailTransportMode = 'SYSTEM_FALLBACK' | 'CLUB_SMTP';
export type MailAccentTone = 'CRIMSON' | 'SLATE' | 'EMERALD' | 'AMBER';
export type MailDeliveryStatus = 'QUEUED' | 'SENT' | 'FAILED' | 'SKIPPED';
export type MailTransportSource = 'SYSTEM_SMTP' | 'CLUB_SMTP';

export interface EmailTemplateVariable {
  key: string;
  label: string;
  sampleValue: string;
}

export interface EmailTemplateItem {
  templateKey: string;
  scope: MailTemplateScope;
  category: string;
  displayName: string;
  description: string;
  layoutVariant: string;
  sensitive: boolean;
  clubId: string | null;
  customized: boolean;
  enabled: boolean;
  subjectTemplate: string;
  badgeLabel: string | null;
  headingTemplate: string;
  greetingTemplate: string | null;
  bodyTemplate: string;
  ctaLabel: string | null;
  ctaUrlTemplate: string | null;
  footerNote: string | null;
  variables: EmailTemplateVariable[];
  updatedAt: string | null;
}

export interface UpdateEmailTemplateInput {
  enabled: boolean;
  subjectTemplate: string;
  badgeLabel?: string | null;
  headingTemplate: string;
  greetingTemplate?: string | null;
  bodyTemplate: string;
  ctaLabel?: string | null;
  ctaUrlTemplate?: string | null;
  footerNote?: string | null;
}

export interface PreviewEmailTemplateInput {
  subjectTemplate?: string | null;
  badgeLabel?: string | null;
  headingTemplate?: string | null;
  greetingTemplate?: string | null;
  bodyTemplate?: string | null;
  ctaLabel?: string | null;
  ctaUrlTemplate?: string | null;
  footerNote?: string | null;
  sampleVariables?: Record<string, string>;
}

export interface EmailTemplatePreview {
  templateKey: string;
  subject: string;
  html: string;
  plainText: string;
}

export interface SendTestTemplateEmailInput extends PreviewEmailTemplateInput {
  recipientEmail: string;
}

export interface ClubMailConfig {
  clubId: string;
  clubName: string;
  transportMode: ClubMailTransportMode;
  fromName: string | null;
  replyToEmail: string | null;
  signatureText: string | null;
  accentTone: MailAccentTone;
  showClubLogo: boolean;
  smtpHost: string | null;
  smtpPort: number;
  smtpUsername: string | null;
  smtpPasswordConfigured: boolean;
  smtpFromEmail: string | null;
  smtpStartTls: boolean;
  enabled: boolean;
  systemSmtpReady: boolean;
  effectiveTransportSource: MailTransportSource;
  updatedAt: string | null;
}

export interface UpdateClubMailConfigInput {
  transportMode?: ClubMailTransportMode;
  fromName?: string | null;
  replyToEmail?: string | null;
  signatureText?: string | null;
  accentTone?: MailAccentTone;
  showClubLogo?: boolean;
  smtpHost?: string | null;
  smtpPort?: number;
  smtpUsername?: string | null;
  smtpPassword?: string | null;
  clearSmtpPassword?: boolean;
  smtpFromEmail?: string | null;
  smtpStartTls?: boolean;
  enabled?: boolean;
}

export interface EmailDeliveryLogItem {
  id: string;
  clubId: string | null;
  clubName: string | null;
  templateKey: string;
  recipientUserId: string | null;
  recipientEmail: string;
  recipientName: string | null;
  subject: string;
  transportSource: MailTransportSource;
  status: MailDeliveryStatus;
  errorMessage: string | null;
  retryCount: number;
  canRetry: boolean;
  sentAt: string | null;
  createdAt: string;
}

export type EmailDeliveryLogPage = Page<EmailDeliveryLogItem>;

export interface MailLogsQueryParams {
  clubId?: string;
  status?: string;
  templateKey?: string;
  offset?: number;
  limit?: number;
}
