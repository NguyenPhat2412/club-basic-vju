import type {
  Application,
  CreateApplicationInput,
  FormFieldDefinition,
  UpdateApplicationInput,
  UpsertApplicationFormInput,
} from '@/types/application/application.types';

export const REDUNDANT_DEFAULT_CUSTOM_FIELD_KEYS = new Set([
  'motivation',
  'skills',
  'timeCommitment',
]);

export interface ApplicantSubmissionDraft {
  preferredDepartmentId: string;
  secondaryDepartmentId: string;
  selectedDepartmentIds?: string[];
  applicantPhone: string;
  facultyMajor: string;
  academicYear: string;
  gpa: string;
  socialPortfolioUrl: string;
  selfIntroduction: string;
  skillsExperience: string;
  availability: string;
  message: string;
  customAnswers?: Record<string, unknown>;
}

export type ClubApplicationDraft = ApplicantSubmissionDraft;

export interface AppManageDraft extends ApplicantSubmissionDraft {
  applicantId: string;
  customAnswers: Record<string, unknown>;
  reviewNote: string;
  internalNote: string;
  assignDepartmentId: string;
}

export const EMPTY_APPLICATION_DRAFT: ClubApplicationDraft = {
  preferredDepartmentId: '',
  secondaryDepartmentId: '',
  selectedDepartmentIds: [],
  applicantPhone: '',
  facultyMajor: '',
  academicYear: '',
  gpa: '',
  socialPortfolioUrl: '',
  selfIntroduction: '',
  skillsExperience: '',
  availability: '',
  message: '',
  customAnswers: {},
};

export const EMPTY_APP_DRAFT: AppManageDraft = {
  ...EMPTY_APPLICATION_DRAFT,
  customAnswers: {},
  applicantId: '',
  reviewNote: '',
  internalNote: '',
  assignDepartmentId: '',
};

export const EMPTY_FORM_DRAFT: UpsertApplicationFormInput = {
  title: 'Biểu mẫu đăng ký gia nhập câu lạc bộ',
  description: '',
  status: 'OPEN',
  allowAttachments: true,
  requireAttachment: false,
  maxAttachments: 5,
  isDefault: true,
  maxApplications: null,
  maxSubmissionsPerApplicant: 1,
  fields: [],
};

export function emptyApplicantSubmissionDraft(phone = ''): ApplicantSubmissionDraft {
  return {
    ...EMPTY_APPLICATION_DRAFT,
    applicantPhone: phone,
  };
}

export function inferApplicantCategory(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.doc') || lower.endsWith('.docx')) return 'APPLICANT_DOC';
  if (lower.endsWith('.pdf')) return 'APPLICANT_CV_PDF';
  if (/\.(png|jpe?g|gif|webp)$/.test(lower)) return 'APPLICANT_IMAGE';
  return 'APPLICANT_ATTACHMENT';
}

export function buildApplicationSubmitPayload(
  draft: ClubApplicationDraft,
  customAnswers: Record<string, unknown> = {},
  formId?: string | null
): CreateApplicationInput {
  return toCreateApplicationPayload(
    {
      ...draft,
      customAnswers: Object.keys(customAnswers).length > 0 ? customAnswers : draft.customAnswers,
    },
    formId
  );
}

export function toAppManageDraft(app: Application): AppManageDraft {
  return {
    applicantId: app.applicantId,
    preferredDepartmentId: app.preferredDepartmentId || '',
    secondaryDepartmentId: app.secondaryDepartmentId || '',
    applicantPhone: app.applicantPhone || '',
    facultyMajor: app.facultyMajor || '',
    academicYear: app.academicYear || '',
    gpa: app.gpa || '',
    socialPortfolioUrl: app.socialPortfolioUrl || '',
    selfIntroduction: app.selfIntroduction || '',
    skillsExperience: app.skillsExperience || '',
    availability: app.availability || '',
    message: app.message || '',
    customAnswers: { ...(app.customAnswers ?? {}) },
    reviewNote: app.reviewNote || '',
    internalNote: app.internalNote || '',
    assignDepartmentId: app.preferredDepartmentId || '',
  };
}

export function toCreateApplicationPayload(
  draft: ApplicantSubmissionDraft,
  formId?: string | null,
  applicantId?: string
): CreateApplicationInput {
  const selectedIds = (draft.selectedDepartmentIds ?? []).filter(Boolean);
  const preferredDepartmentId = selectedIds[0] || draft.preferredDepartmentId || undefined;
  const secondaryDepartmentId = selectedIds[1] || draft.secondaryDepartmentId || undefined;
  const mergedCustomAnswers: Record<string, unknown> = { ...(draft.customAnswers ?? {}) };
  if (selectedIds.length > 0) {
    mergedCustomAnswers.selectedDepartmentIds = selectedIds;
  }
  return {
    formId: formId || undefined,
    preferredDepartmentId,
    secondaryDepartmentId,
    applicantPhone: draft.applicantPhone.trim() || undefined,
    facultyMajor: draft.facultyMajor.trim() || undefined,
    academicYear: draft.academicYear.trim() || undefined,
    gpa: draft.gpa.trim() || undefined,
    socialPortfolioUrl: draft.socialPortfolioUrl.trim() || undefined,
    selfIntroduction: draft.selfIntroduction.trim() || undefined,
    skillsExperience: draft.skillsExperience.trim() || undefined,
    availability: draft.availability.trim() || undefined,
    message: draft.message.trim() || 'Đơn đăng ký gia nhập câu lạc bộ',
    customAnswers: Object.keys(mergedCustomAnswers).length > 0 ? mergedCustomAnswers : undefined,
    applicantId: applicantId || undefined,
  };
}

export function toUpdateApplicationPayload(
  draft: AppManageDraft,
  isApproved: boolean
): UpdateApplicationInput {
  return {
    preferredDepartmentId: draft.preferredDepartmentId || undefined,
    secondaryDepartmentId: draft.secondaryDepartmentId || undefined,
    applicantPhone: draft.applicantPhone.trim(),
    facultyMajor: draft.facultyMajor.trim(),
    academicYear: draft.academicYear.trim(),
    gpa: draft.gpa.trim(),
    socialPortfolioUrl: draft.socialPortfolioUrl.trim(),
    selfIntroduction: draft.selfIntroduction.trim(),
    skillsExperience: draft.skillsExperience.trim(),
    availability: draft.availability.trim(),
    message: draft.message.trim(),
    customAnswers: draft.customAnswers,
    reviewNote: draft.reviewNote.trim(),
    internalNote: draft.internalNote.trim(),
    assignDepartmentId: isApproved && draft.assignDepartmentId ? draft.assignDepartmentId : undefined,
  };
}

export function startOfDayIso(dateStr: string): string | undefined {
  if (!dateStr) return undefined;
  return new Date(`${dateStr}T00:00:00`).toISOString();
}

export function endOfDayExclusiveIso(dateStr: string): string | undefined {
  if (!dateStr) return undefined;
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return d.toISOString();
}

export function emptyFormFieldDefinition(index: number): FormFieldDefinition {
  return {
    key: `question_${index}`,
    label: '',
    type: 'TEXT',
    required: false,
    placeholder: '',
    options: [],
    departmentId: null,
  };
}

export function getVisibleCustomFields(
  fields: FormFieldDefinition[] | undefined | null,
  selectedDepartmentIds: string[] = []
): FormFieldDefinition[] {
  if (!fields || fields.length === 0) return [];
  const selectedSet = new Set(selectedDepartmentIds.filter(Boolean));
  return fields.filter((f) => {
    if (REDUNDANT_DEFAULT_CUSTOM_FIELD_KEYS.has(f.key)) return false;
    if (f.departmentId && f.departmentId.trim()) {
      return selectedSet.has(f.departmentId.trim());
    }
    return true;
  });
}

export function validateClubApplicationDraft(
  draft: ApplicantSubmissionDraft,
  customFields: FormFieldDefinition[],
  customAnswers: Record<string, unknown>,
  requireAttachment: boolean,
  attachmentCount: number
): {
  fieldErrors: Partial<Record<keyof ApplicantSubmissionDraft, string>>;
  customErrors: Record<string, string>;
  attachmentError: string | null;
} {
  const fieldErrors: Partial<Record<keyof ApplicantSubmissionDraft, string>> = {};
  const customErrors: Record<string, string> = {};
  if (!draft.facultyMajor.trim()) fieldErrors.facultyMajor = 'Vui lòng nhập Khoa / Ngành học.';
  if (!draft.academicYear.trim()) fieldErrors.academicYear = 'Vui lòng nhập Khóa / Năm học.';
  const fbLink = draft.socialPortfolioUrl.trim();
  if (!fbLink) fieldErrors.socialPortfolioUrl = 'Vui lòng nhập Link Facebook của bạn.';
  else if (!/^https?:\/\/.+/i.test(fbLink)) {
    fieldErrors.socialPortfolioUrl = 'Đường dẫn phải bắt đầu bằng http:// hoặc https://.';
  }
  if (!draft.selfIntroduction.trim()) fieldErrors.selfIntroduction = 'Vui lòng giới thiệu ngắn gọn về bản thân.';
  if (!draft.skillsExperience.trim()) fieldErrors.skillsExperience = 'Vui lòng chia sẻ kỹ năng & kinh nghiệm của bạn.';
  if (!draft.message.trim()) fieldErrors.message = 'Vui lòng chia sẻ lý do & động lực muốn gia nhập CLB.';
  for (const field of customFields) {
    if (field.required && !String(customAnswers[field.key] ?? '').trim()) {
      customErrors[field.key] = `Vui lòng trả lời câu hỏi bắt buộc: ${field.label || field.key}.`;
    }
  }
  const attachmentError = requireAttachment && attachmentCount === 0
    ? 'Biểu mẫu của CLB này yêu cầu đính kèm ít nhất 1 tệp hồ sơ (.docx, .pdf hoặc hình ảnh).'
    : null;
  return { fieldErrors, customErrors, attachmentError };
}

export function formatCustomAnswerRows(
  customAnswers: Record<string, unknown> | undefined | null,
  fields?: FormFieldDefinition[] | null
): Array<[string, string]> {
  if (!customAnswers) return [];
  return Object.entries(customAnswers)
    .filter(([k]) => k !== 'selectedDepartmentIds')
    .map(([k, v]): [string, string] => {
      const label = k === 'selectedDepartments'
        ? 'Danh sách ban ứng tuyển'
        : fields?.find((f) => f.key === k)?.label || k;
      const formatted = Array.isArray(v) ? v.map(String).join(', ') : String(v ?? '—');
      return [label, formatted || '—'];
    });
}
