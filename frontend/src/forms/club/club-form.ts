import type { Club, ClubInput } from '@/types/club/club.types';
import { getPresentationLocale } from '@/i18n/config';
import { translateUiText } from '@/i18n/translator';

/**
 * Unified club text limits matched 1:1 with backend ClubConstants.java.
 * Keeps club cards, intro bios, and overview showcase concise (Facebook Page style).
 */
export const CLUB_FIELD_LIMITS = {
  code: 24,
  name: 100,
  activityField: 60,
  description: 300,
  contactEmail: 320,
  url: 500,
  slogan: 140,
  campusLocation: 100,
  operatingSchedule: 120,
  maxCustomMetrics: 4,
  metricLabel: 40,
  metricValue: 20,
  metricSub: 80,
  maxHighlights: 4,
  highlightTitle: 80,
  highlightTag: 30,
  highlightDescription: 220,
  postTitle: 120,
  postContent: 2000,
} as const;

export function getCharacterCounterMeta(value: string, max: number): {
  count: number;
  max: number;
  remaining: number;
  tone: 'neutral' | 'warning' | 'danger';
} {
  const count = value.length;
  const remaining = Math.max(0, max - count);
  const ratio = max > 0 ? count / max : 0;
  const tone = count >= max ? 'danger' : ratio >= 0.85 ? 'warning' : 'neutral';
  return { count, max, remaining, tone };
}

export interface CreateClubFormValues {
  code: string;
  name: string;
  activityField: string;
  contactEmail: string;
  logoUrl: string;
  coverUrl: string;
  description: string;
}

export type ClubFormDraft = CreateClubFormValues;

export const EMPTY_CREATE_CLUB_FORM: CreateClubFormValues = {
  code: '',
  name: '',
  activityField: '',
  contactEmail: '',
  logoUrl: '',
  coverUrl: '',
  description: '',
};

export function emptyClubFormDraft(): CreateClubFormValues {
  return { ...EMPTY_CREATE_CLUB_FORM };
}

export function clubToFormDraft(club: Club): CreateClubFormValues {
  return {
    code: club.code ?? '',
    name: club.name ?? '',
    activityField: club.activityField ?? '',
    contactEmail: club.contactEmail ?? '',
    logoUrl: club.logoUrl ?? '',
    coverUrl: club.coverUrl ?? '',
    description: club.description ?? '',
  };
}

export function canSubmitClubDraft(draft: CreateClubFormValues): boolean {
  return Boolean(draft.code.trim() && draft.name.trim());
}

export function toCreateClubPayload(
  draft: CreateClubFormValues,
  normalizedLogo?: string,
  normalizedCover?: string
): ClubInput {
  return {
    code: draft.code.trim().toUpperCase(),
    name: draft.name.trim(),
    activityField: draft.activityField.trim() || undefined,
    contactEmail: draft.contactEmail.trim() || undefined,
    logoUrl: normalizedLogo || undefined,
    coverUrl: normalizedCover || undefined,
    description: draft.description.trim() || undefined,
  };
}

export type ClubManagementTabKey =
  | 'clubs'
  | 'overview'
  | 'applications'
  | 'forms'
  | 'members'
  | 'departments'
  | 'events'
  | 'annual-plan'
  | 'activity-types'
  | 'certificates'
  | 'directives'
  | 'union-members'
  | 'tasks'
  | 'finance'
  | 'polls'
  | 'documents'
  | 'chat'
  | 'settings';

export const CLUB_MANAGEMENT_TAB_KEYS: ClubManagementTabKey[] = [
  'clubs',
  'overview',
  'applications',
  'forms',
  'members',
  'departments',
  'events',
  'annual-plan',
  'activity-types',
  'certificates',
  'directives',
  'union-members',
  'tasks',
  'finance',
  'polls',
  'documents',
  'chat',
  'settings',
];

/** Certificate lists show recipients' names and student codes, so event.view alone is not enough. */
export const CERTIFICATE_PERMISSIONS = ['certificate.view', 'certificate.issue', 'certificate.template', 'certificate.revoke'];

export function computeVisibleClubTabs(
  activeClubId: string,
  canInClub: (permissionKey: string, clubId: string) => boolean,
  options?: { chatEnabled?: boolean; unionBook?: boolean }
): { value: ClubManagementTabKey; label: string }[] {
  const hasAny = (keys: string[]) => Boolean(activeClubId && keys.some((k) => canInClub(k, activeClubId)));
  const list: { value: ClubManagementTabKey; label: string }[] = [];
  if (activeClubId) list.push({ value: 'clubs', label: 'Danh sách CLB' });
  if (hasAny(['club.view'])) list.push({ value: 'overview', label: 'Tổng quan' });
  if (
    hasAny([
      'application.create',
      'application.view',
      'application.view_detail',
      'application.review',
      'application.approve',
      'application.reject',
      'application.update',
    ])
  ) {
    list.push({ value: 'applications', label: 'Đơn ứng tuyển' });
  }
  if (hasAny(['application.manage_form', 'application.review', 'application.approve'])) {
    list.push({ value: 'forms', label: 'Biểu mẫu' });
  }
  if (
    hasAny([
      'member.view',
      'member.view_detail',
      'member.add',
      'member.update',
      'member.remove',
      'permission.view',
      'permission.assign',
      'permission.revoke',
    ])
  ) {
    list.push({ value: 'members', label: 'Thành viên' });
  }
  if (
    hasAny([
      'department.view',
      'department.create',
      'department.update',
      'department.activate',
      'department.inactive',
      'department.member.view',
      'department.member.add',
      'department.member.remove',
      'permission.assign',
    ])
  ) {
    list.push({ value: 'departments', label: 'Ban chuyên môn' });
  }
  if (hasAny(['event.view', 'event.create', 'event.update', 'event.attendance', 'event.attendance_edit'])) {
    list.push({ value: 'events', label: 'Sự kiện' });
    list.push({ value: 'annual-plan', label: 'Kế hoạch năm' });
    list.push({ value: 'activity-types', label: 'Loại hoạt động' });
  }
  if (hasAny(CERTIFICATE_PERMISSIONS)) {
    list.push({ value: 'certificates', label: 'Chứng nhận' });
  }
  if (hasAny(['directive.view', 'directive.create', 'directive.manage', 'directive.evaluate', 'directive.respond', 'event.cohost', 'event.view'])) {
    list.push({ value: 'directives', label: 'Kế hoạch & Phối hợp' });
  }
  if (options?.unionBook) list.push({ value: 'union-members', label: 'Sổ Đoàn viên' });
  if (hasAny(['task.view', 'task.create', 'task.update', 'task.verify'])) {
    list.push({ value: 'tasks', label: 'Công việc' });
  }
  if (hasAny(['finance.view', 'finance.manage'])) {
    list.push({ value: 'finance', label: 'Quỹ & Thu – Chi' });
  }
  if (hasAny(['poll.view', 'poll.create', 'poll.vote'])) {
    list.push({ value: 'polls', label: 'Biểu quyết' });
  }
  if (hasAny(['document.view', 'document.upload', 'document.update', 'document.delete', 'document.restore'])) {
    list.push({ value: 'documents', label: 'Tài liệu CLB' });
  }
  if (options?.chatEnabled && hasAny(['chat.view', 'chat.send', 'chat.summarize'])) {
    list.push({ value: 'chat', label: 'Chat & AI' });
  }
  if (hasAny(['club.update', 'club.post.manage', 'club.active', 'club.inactive', 'club.facebook.manage', 'notification.send'])) {
    list.push({ value: 'settings', label: 'Cài đặt CLB' });
  }
  const locale = getPresentationLocale();
  return list.map((item) => ({ ...item, label: translateUiText(item.label, locale) }));
}
