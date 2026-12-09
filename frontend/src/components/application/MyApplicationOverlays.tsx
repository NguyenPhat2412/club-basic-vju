"use client";

import { CalendarClock, ClipboardList, ExternalLink, MapPin, Paperclip, Pencil, Upload, XCircle } from "lucide-react";
import { ApplicationFilesList, CustomFieldsInputs } from "@/components/shared/ApplicationFileView";
import { InterviewRsvpActions } from "./InterviewRsvpActions";
import {
  ApplicationDetailInfoList,
  ApplicationDraftFormFields,
} from "@/components/shared/ApplicationFormFields";
import { DetailList, EntityDrawer, ModalShell, Section } from "@/components/shared/Overlays";
import { ErrorState, LoadingRows } from "@/components/shared/States";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, safeExternalHref } from "@/lib/utils";
import { formatCustomAnswerRows } from "@/forms/application/application-form";
import {
  Application,
  ApplicationFileItem,
  ApplicationSummary,
  ClubApplicationForm,
} from "@/types";

interface MyApplicationOverlaysProps {
  selectedId: string | null;
  closeDrawer: () => void;
  detailData?: Application;
  detailPending: boolean;
  detailError: unknown;
  onRetryDetail: () => void;
  clubForm?: ClubApplicationForm;
  openEdit: (app: Application) => void;
  confirmingCancel: ApplicationSummary | null;
  setConfirmingCancel: (app: ApplicationSummary | null) => void;
  cancelPending: boolean;
  cancelError: unknown;
  onConfirmCancel: (id: string) => void;
  onResetCancel: () => void;
  uploadPending: boolean;
  onUploadFiles: (appId: string, files: File[]) => void;
  deletePending: boolean;
  onDeleteFile: (appId: string, file: ApplicationFileItem) => void;
  editing: Application | null;
  setEditing: React.Dispatch<React.SetStateAction<Application | null>>;
  updatePending: boolean;
  updateError: unknown;
  onSaveEdit: (app: Application) => void;
}

export function MyApplicationOverlays({
  selectedId,
  closeDrawer,
  detailData,
  detailPending,
  detailError,
  onRetryDetail,
  clubForm,
  openEdit,
  confirmingCancel,
  setConfirmingCancel,
  cancelPending,
  cancelError,
  onConfirmCancel,
  onResetCancel,
  uploadPending,
  onUploadFiles,
  deletePending,
  onDeleteFile,
  editing,
  setEditing,
  updatePending,
  updateError,
  onSaveEdit,
}: MyApplicationOverlaysProps) {
  const departments = clubForm?.departments ?? [];

  return (
    <>
      <EntityDrawer
        open={!!selectedId}
        onClose={closeDrawer}
        title={detailData?.clubName ?? "Đơn đăng ký"}
        subtitle={detailData?.clubCode}
        icon={<ClipboardList />}
        footer={
          detailData?.status === "PENDING" ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => openEdit(detailData)}>
                <Pencil size={14} /> Chỉnh sửa đơn
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  onResetCancel();
                  setConfirmingCancel(detailData);
                }}
              >
                <XCircle size={14} /> Huỷ đơn
              </Button>
            </div>
          ) : undefined
        }
      >
        {detailPending ? (
          <LoadingRows rows={4} />
        ) : detailError ? (
          <ErrorState message={describeError(detailError)} onRetry={onRetryDetail} />
        ) : (
          detailData && (
            <>
              {detailData.interviewAt &&
                detailData.status !== "REJECTED" &&
                detailData.status !== "CANCELLED" && (
                  <Section title="Lịch phỏng vấn / First Meeting" icon={<CalendarClock />}>
                    <div className="space-y-1.5 rounded-lg border border-primary/25 bg-primary/[0.04] p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-primary">
                          {formatDateTime(detailData.interviewAt)}
                        </span>
                        <Badge tone="primary" dot={false}>
                          Đã hẹn lịch
                        </Badge>
                      </div>
                      {detailData.interviewLocation && (
                        <p className="flex items-start gap-1.5 text-foreground">
                          <MapPin size={13} className="mt-0.5 shrink-0 text-primary" />
                          {(() => {
                            const href = safeExternalHref(detailData.interviewLocation);
                            return href ? (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 break-all font-medium text-primary underline"
                              >
                                {detailData.interviewLocation}
                                <ExternalLink size={11} className="shrink-0" />
                              </a>
                            ) : (
                              <span className="break-words font-medium">
                                {detailData.interviewLocation}
                              </span>
                            );
                          })()}
                        </p>
                      )}
                      {detailData.interviewNote && (
                        <p className="whitespace-pre-line text-muted-foreground">
                          Ghi chú: {detailData.interviewNote}
                        </p>
                      )}
                      <div className="border-t border-primary/15 pt-2">
                        <InterviewRsvpActions application={detailData} onUpdated={onRetryDetail} />
                      </div>
                    </div>
                  </Section>
                )}

              <ApplicationDetailInfoList application={detailData} />

              {formatCustomAnswerRows(detailData.customAnswers, clubForm?.fields).length > 0 && (
                <Section title="Câu trả lời riêng của CLB" icon={<ClipboardList />}>
                  <DetailList
                    rows={formatCustomAnswerRows(detailData.customAnswers, clubForm?.fields)}
                  />
                </Section>
              )}

              <Section title={`Tệp đính kèm (${detailData.attachments?.length ?? 0})`} icon={<Paperclip />}>
                {detailData.status === "PENDING" && (
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-dashed border-primary/30 bg-primary/[0.03] px-3 py-2">
                    <span className="text-xs text-muted-foreground">Bổ sung file .doc, .docx, .pdf hoặc ảnh minh chứng:</span>
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground hover:opacity-95">
                      <Upload size={13} /> {uploadPending ? "Đang tải..." : "Thêm tệp"}
                      <input
                        type="file"
                        multiple
                        accept=".doc,.docx,.pdf,.png,.jpg,.jpeg,.gif,.webp"
                        className="hidden"
                        disabled={uploadPending}
                        onChange={(e) => {
                          const files = Array.from(e.target.files ?? []);
                          if (files.length && detailData) {
                            onUploadFiles(detailData.id, files);
                          }
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                )}
                <ApplicationFilesList
                  files={detailData.attachments}
                  deleting={deletePending}
                  onDelete={
                    detailData.status === "PENDING"
                      ? (file) => onDeleteFile(detailData.id, file)
                      : undefined
                  }
                />
              </Section>
            </>
          )
        )}
      </EntityDrawer>

      <ModalShell
        open={!!confirmingCancel}
        onClose={() => setConfirmingCancel(null)}
        title="Xác nhận rút đơn đăng ký"
        icon={<XCircle />}
        size="sm"
        onSubmit={() => confirmingCancel && onConfirmCancel(confirmingCancel.id)}
        submitLabel="Xác nhận huỷ đơn"
        submitDanger
        submitLoading={cancelPending}
      >
        {confirmingCancel && (
          <div className="space-y-2 text-sm">
            <p>
              Bạn có chắc chắn muốn huỷ đơn đăng ký vào <b>{confirmingCancel.clubName}</b>?
            </p>
            <p className="text-xs text-muted-foreground">
              Đơn sẽ chuyển sang trạng thái <b>Đã rút (CANCELLED)</b> và được giữ lại trong lịch sử hồ sơ. Bạn có thể nộp đơn mới nếu CLB còn mở tuyển.
            </p>
            {Boolean(cancelError) && <p className="text-xs text-destructive">{describeError(cancelError)}</p>}
          </div>
        )}
      </ModalShell>

      <ModalShell
        open={!!editing}
        onClose={() => setEditing(null)}
        title={`Chỉnh sửa đơn — ${editing?.clubName ?? ""}`}
        icon={<Pencil />}
        size="lg"
        onSubmit={() => editing && onSaveEdit(editing)}
        submitLabel="Lưu thay đổi"
        submitLoading={updatePending}
        submitDisabled={!editing?.message?.trim()}
      >
        {editing && (
          <div className="grid gap-3">
            <ApplicationDraftFormFields
              values={{
                preferredDepartmentId: editing.preferredDepartmentId ?? "",
                secondaryDepartmentId: editing.secondaryDepartmentId ?? "",
                applicantPhone: editing.applicantPhone ?? "",
                facultyMajor: editing.facultyMajor ?? "",
                academicYear: editing.academicYear ?? "",
                gpa: editing.gpa ?? "",
                socialPortfolioUrl: editing.socialPortfolioUrl ?? "",
                selfIntroduction: editing.selfIntroduction ?? "",
                skillsExperience: editing.skillsExperience ?? "",
                availability: editing.availability ?? "",
                message: editing.message,
              }}
              onChange={(key, value) => setEditing({ ...editing, [key]: value })}
              departments={departments}
            />
            {clubForm?.fields && clubForm.fields.length > 0 && (
              <CustomFieldsInputs
                fields={clubForm.fields}
                values={editing.customAnswers ?? {}}
                onChange={(k, v) =>
                  setEditing({
                    ...editing,
                    customAnswers: { ...(editing.customAnswers ?? {}), [k]: v },
                  })
                }
              />
            )}
            {Boolean(updateError) && <p className="text-xs text-destructive">{describeError(updateError)}</p>}
          </div>
        )}
      </ModalShell>
    </>
  );
}
