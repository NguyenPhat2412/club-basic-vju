"use client";

import { ReactNode } from "react";
import { Paperclip, Trash2, Upload } from "lucide-react";
import { formatBytes } from "@/components/shared/ApplicationFileView";
import { DetailList } from "@/components/shared/Overlays";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { FormField, Input, OptionalMark, RequiredMark, Select, Textarea } from "@/components/ui/input";
import { ClubApplicationDraft } from "@/forms/application/application-form";
import { formatDateTime, safeExternalHref } from "@/lib/utils";
import { ApplicationDetail } from "@/types";

export interface PendingApplicationAttachment {
  file: File;
  category: string;
}

export interface ApplicationDraftFormFieldsProps {
  values: ClubApplicationDraft;
  onChange: <K extends keyof ClubApplicationDraft>(key: K, value: ClubApplicationDraft[K]) => void;
  departments?: { id: string; name: string }[];
  applicantIdentity?: { fullName?: string; email?: string; studentCode?: string };
  requireAcademic?: boolean;
  boxedSections?: boolean;
  fieldErrors?: Partial<Record<keyof ClubApplicationDraft, string>>;
}

export function ApplicationDraftFormFields({
  values,
  onChange,
  departments = [],
  applicantIdentity,
  requireAcademic = false,
  boxedSections = false,
  fieldErrors,
}: ApplicationDraftFormFieldsProps) {
  const sectionClass = boxedSections ? "grid gap-3 rounded-lg border border-border/70 p-3.5" : "grid gap-3";
  const selectedDepartmentIds =
    values.selectedDepartmentIds && values.selectedDepartmentIds.length > 0
      ? values.selectedDepartmentIds
      : [values.preferredDepartmentId, values.secondaryDepartmentId].filter(Boolean);

  const toggleDepartment = (deptId: string) => {
    const next = selectedDepartmentIds.includes(deptId)
      ? selectedDepartmentIds.filter((id) => id !== deptId)
      : [...selectedDepartmentIds, deptId];
    onChange("selectedDepartmentIds", next);
    onChange("preferredDepartmentId", next[0] ?? "");
    onChange("secondaryDepartmentId", next[1] ?? "");
  };

  return (
    <div className="grid gap-3.5">
      <div className={sectionClass}>
        {boxedSections && (
          <p className="text-xs font-bold uppercase tracking-wider text-primary">
            1. Thông tin cá nhân &amp; Học vấn
          </p>
        )}
        {applicantIdentity && (
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Họ và tên">
              <Input value={applicantIdentity.fullName || applicantIdentity.email || ""} disabled />
            </FormField>
            <FormField label="Mã sinh viên">
              <Input value={applicantIdentity.studentCode || "Chưa cập nhật"} disabled />
            </FormField>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Email liên hệ" required={requireAcademic}>
            <Input
              type="email"
              value={applicantIdentity?.email || ""}
              disabled={Boolean(applicantIdentity?.email)}
              readOnly={Boolean(applicantIdentity?.email)}
              placeholder="VD: mssv@st.vju.ac.vn"
            />
          </FormField>
          <FormField label="Khoa / Ngành học" required={requireAcademic} error={fieldErrors?.facultyMajor}>
            <Input
              maxLength={150}
              value={values.facultyMajor}
              onChange={(e) => onChange("facultyMajor", e.target.value)}
              placeholder="VD: CNTT (BCSE), Nhật Bản học (BJS)..."
            />
          </FormField>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Khóa / Năm học" required={requireAcademic} error={fieldErrors?.academicYear}>
            <Input
              maxLength={50}
              value={values.academicYear}
              onChange={(e) => onChange("academicYear", e.target.value)}
              placeholder="VD: K8 - Năm 3"
            />
          </FormField>
          <FormField label="Điểm GPA">
            <Input
              maxLength={20}
              value={values.gpa}
              onChange={(e) => onChange("gpa", e.target.value)}
              placeholder="VD: 3.5 / 4.0"
            />
          </FormField>
          <FormField label="Link Facebook" required={requireAcademic} error={fieldErrors?.socialPortfolioUrl}>
            <Input
              type="url"
              maxLength={500}
              value={values.socialPortfolioUrl}
              onChange={(e) => onChange("socialPortfolioUrl", e.target.value)}
              placeholder="https://facebook.com/..."
            />
          </FormField>
        </div>
      </div>

      {departments.length > 0 && (
        <div className={sectionClass}>
          {boxedSections && (
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              2. Nguyện vọng Phân ban
            </p>
          )}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Chọn các ban muốn ứng tuyển (có thể chọn nhiều ban)
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {departments.map((d) => {
                const idx = selectedDepartmentIds.indexOf(d.id);
                const checked = idx >= 0;
                return (
                  <label
                    key={d.id}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      checked
                        ? "border-primary bg-primary/8 text-primary"
                        : "border-border bg-card text-foreground hover:bg-muted/50"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDepartment(d.id)}
                        className="size-4 shrink-0 accent-primary"
                      />
                      <span className="truncate">{d.name}</span>
                    </span>
                    {checked && (
                      <Badge tone="primary" dot={false}>
                        NV {idx + 1}
                      </Badge>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className={sectionClass}>
        {boxedSections && (
          <p className="text-xs font-bold uppercase tracking-wider text-primary">
            3. Giới thiệu, Kỹ năng &amp; Lý do ứng tuyển
          </p>
        )}
        <FormField label="Giới thiệu bản thân & Tính cách" required={requireAcademic} error={fieldErrors?.selfIntroduction}>
          <Textarea
            rows={2}
            maxLength={2000}
            value={values.selfIntroduction}
            onChange={(e) => onChange("selfIntroduction", e.target.value)}
            placeholder="Giới thiệu ngắn gọn về bản thân, sở thích, điểm mạnh/điểm yếu..."
          />
        </FormField>
        <FormField label="Kỹ năng chuyên môn & Kinh nghiệm hoạt động" required={requireAcademic} error={fieldErrors?.skillsExperience}>
          <Textarea
            rows={2}
            maxLength={2000}
            value={values.skillsExperience}
            onChange={(e) => onChange("skillsExperience", e.target.value)}
            placeholder="VD: Thiết kế Canva/Photoshop, tổ chức sự kiện, lập trình, ngoại ngữ..."
          />
        </FormField>
        <FormField label="Lý do & Động lực muốn gia nhập CLB" required error={fieldErrors?.message}>
          <Textarea
            rows={3}
            maxLength={2000}
            value={values.message}
            onChange={(e) => onChange("message", e.target.value)}
            placeholder="Chia sẻ lý do bạn muốn gia nhập CLB và mong muốn đóng góp…"
            aria-label="Lời nhắn"
          />
        </FormField>
      </div>
    </div>
  );
}

export interface ApplicationAttachmentPickerProps {
  attachments: PendingApplicationAttachment[];
  setAttachments: React.Dispatch<React.SetStateAction<PendingApplicationAttachment[]>>;
  maxAttachments?: number;
  requireAttachment?: boolean;
  onSelectFiles: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function ApplicationAttachmentPicker({
  attachments,
  setAttachments,
  maxAttachments = 5,
  requireAttachment = false,
  onSelectFiles,
}: ApplicationAttachmentPickerProps) {
  return (
    <div className="grid gap-3 rounded-lg border border-dashed border-primary/35 bg-primary/[0.02] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex flex-wrap items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <Paperclip size={13} />
            <span>Đính kèm Đơn Word (.doc/.docx), CV (.pdf) & Hình ảnh</span>
            {requireAttachment ? (
              <>
                <RequiredMark className="ml-0" />
                <Badge tone="danger" dot={false}>
                  Bắt buộc
                </Badge>
              </>
            ) : (
              <OptionalMark className="ml-0" />
            )}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Hỗ trợ: <b>.doc, .docx, .pdf, .png, .jpg, .webp</b> (tối đa {maxAttachments} tệp, mỗi tệp ≤ 20MB).
          </p>
        </div>
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground hover:opacity-95">
          <Upload size={13} /> Chọn tệp ({attachments.length}/{maxAttachments})
          <input
            type="file"
            multiple
            accept=".doc,.docx,.pdf,.png,.jpg,.jpeg,.gif,.webp"
            className="hidden"
            onChange={onSelectFiles}
          />
        </label>
      </div>

      {attachments.length > 0 && (
        <div className="grid gap-2">
          {attachments.map((item, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{item.file.name}</p>
                <p className="text-[11px] text-muted-foreground">{formatBytes(item.file.size)}</p>
              </div>
              <Select
                aria-label="Loại tệp đính kèm"
                value={item.category}
                onChange={(e) =>
                  setAttachments((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, category: e.target.value } : x)),
                  )
                }
                className="h-7 w-full text-[11px] sm:w-44"
              >
                <option value="APPLICANT_DOC">Đơn đăng ký (.doc/.docx)</option>
                <option value="APPLICANT_CV_PDF">CV / Hồ sơ (.pdf)</option>
                <option value="APPLICANT_IMAGE">Hình ảnh minh chứng</option>
                <option value="APPLICANT_ATTACHMENT">Tệp đính kèm khác</option>
              </Select>
              <button
                type="button"
                aria-label={`Gỡ tệp ${item.file.name}`}
                onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ApplicationDetailInfoList({
  application,
  leadingRows = [],
  trailingRows = [],
}: {
  application: ApplicationDetail;
  leadingRows?: [string, ReactNode][];
  trailingRows?: [string, ReactNode][];
}) {
  return (
    <DetailList
      rows={[
        ...leadingRows,
        ["Trạng thái", <StatusBadge key="s" status={application.status} />],
        ["Ngày gửi", formatDateTime(application.createdAt)],
        ...(application.cancelledAt
          ? ([["Ngày rút đơn", formatDateTime(application.cancelledAt)]] as [string, ReactNode][])
          : []),
        ["Ban nguyện vọng 1", application.preferredDepartmentName || "—"],
        ["Ban nguyện vọng 2", application.secondaryDepartmentName || "—"],
        ["Số điện thoại", application.applicantPhone || "—"],
        ["Khoa / Ngành học", application.facultyMajor || "—"],
        ["Khóa / Năm học", application.academicYear || "—"],
        ["Điểm GPA", application.gpa || "—"],
        [
          "Link FB / Portfolio",
          (() => {
            const safeUrl = safeExternalHref(application.socialPortfolioUrl);
            if (!application.socialPortfolioUrl) return "—";
            return safeUrl ? (
              <a
                key="url"
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-primary underline"
              >
                {application.socialPortfolioUrl}
              </a>
            ) : (
              <span key="url-raw" className="break-all text-muted-foreground">
                {application.socialPortfolioUrl}
              </span>
            );
          })(),
        ],
        [
          "Giới thiệu bản thân",
          <p key="intro" className="whitespace-pre-line">
            {application.selfIntroduction || "—"}
          </p>,
        ],
        [
          "Kỹ năng & Kinh nghiệm",
          <p key="skill" className="whitespace-pre-line">
            {application.skillsExperience || "—"}
          </p>,
        ],
        ["Thời gian tham gia", application.availability || "—"],
        [
          "Lý do ứng tuyển",
          <p key="m" className="whitespace-pre-line font-medium">
            {application.message}
          </p>,
        ],
        ["Ngày xét duyệt", formatDateTime(application.reviewedAt)],
        ["Phản hồi từ CLB", application.reviewNote || "—"],
        ...trailingRows,
      ]}
    />
  );
}
