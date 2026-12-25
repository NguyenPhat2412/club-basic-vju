"use client";

import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { Check, ClipboardList, Columns3, FileSpreadsheet, FilterX, Lock, Paperclip, Pencil, Plus, Search, Table2, Upload, X } from "lucide-react";
import { apiModel, Application, ApplicationForm } from "@/lib/api";
import { ApplicationFilesList } from "@/components/shared/ApplicationFileView";
import { ApplicationDetailInfoList } from "@/components/shared/ApplicationFormFields";
import { ExportReportMenu } from "@/components/shared/ExportReportMenu";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { DetailList, EntityDrawer, Section } from "@/components/shared/Overlays";
import { ErrorState, LoadingRows } from "@/components/shared/States";
import { describeError } from "@/components/shared/ListPage";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select } from "@/components/ui/input";
import { validateApplicationFile } from "@/lib/utils";
import { formatCustomAnswerRows } from "@/forms/application/application-form";
import { ApplicationInterviewSection } from "@/components/application/ApplicationInterviewSection";
import { InterviewRubricSection } from "@/components/application/InterviewRubricSection";

export function ClubApplicationsFilterBar({
  search,
  onSearchChange,
  createdFrom,
  onCreatedFromChange,
  createdTo,
  onCreatedToChange,
  statusFilter,
  onStatusFilterChange,
  hasFilters,
  onClearFilters,
  canCreateForClub,
  manageFormsHref,
  viewMode = "table",
  onViewModeChange,
  onCreateApp,
  onExport,
}: {
  search: string;
  onSearchChange: (v: string) => void;
  createdFrom: string;
  onCreatedFromChange: (v: string) => void;
  createdTo: string;
  onCreatedToChange: (v: string) => void;
  statusFilter: string;
  onStatusFilterChange: (v: string) => void;
  hasFilters: boolean;
  onClearFilters: () => void;
  canCreateForClub: boolean;
  manageFormsHref?: string;
  viewMode?: "table" | "kanban";
  onViewModeChange?: (mode: "table" | "kanban") => void;
  onCreateApp: () => void;
  onExport?: (mode: "csv" | "pdf") => Promise<number> | number;
}) {
  const popoverCount = [createdFrom, createdTo, statusFilter].filter(Boolean).length;

  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border bg-white px-3 py-1.5 sm:px-4">
      <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:w-auto sm:flex-1">
        <div className="relative min-w-0 flex-1 sm:max-w-[260px]">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm tên, email ứng viên…"
            className="h-8 pl-8 pr-7 text-xs"
          />
          {search && (
            <button
              type="button"
              aria-label="Xoá tìm kiếm"
              onClick={() => onSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <FilterPopover activeCount={popoverCount} onClear={onClearFilters} title="Lọc đơn ứng tuyển">
          <FormField label="Trạng thái đơn" hideIndicator>
            <Select
              aria-label="Lọc trạng thái đơn"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="h-8 text-xs"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING">PENDING — Chờ duyệt</option>
              <option value="APPROVED">APPROVED — Đã duyệt</option>
              <option value="REJECTED">REJECTED — Đã từ chối</option>
              <option value="CANCELLED">CANCELLED — Đã rút</option>
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-2">
            <FormField label="Từ ngày" hideIndicator>
              <Input type="date" aria-label="Từ ngày" value={createdFrom} onChange={(e) => onCreatedFromChange(e.target.value)} className="h-8 text-xs" />
            </FormField>
            <FormField label="Đến ngày" hideIndicator>
              <Input type="date" aria-label="Đến ngày" value={createdTo} onChange={(e) => onCreatedToChange(e.target.value)} className="h-8 text-xs" />
            </FormField>
          </div>
        </FilterPopover>
        {hasFilters && (
          <Button variant="outline" size="sm" className="size-8 p-0" onClick={onClearFilters} title="Xoá bộ lọc" aria-label="Xoá bộ lọc">
            <FilterX size={14} />
          </Button>
        )}
      </div>
      <div className="flex w-full max-w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto sm:shrink-0">
        {onViewModeChange && (
          <div className="inline-flex rounded-lg border border-border bg-secondary/70 p-0.5" role="group" aria-label="Chế độ xem đơn ứng tuyển">
            <button
              type="button"
              title="Xem dạng bảng"
              aria-label="Xem dạng bảng"
              onClick={() => onViewModeChange("table")}
              className={`inline-flex size-7 items-center justify-center rounded-md transition-colors ${viewMode === "table" ? "bg-card text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Table2 size={14} />
            </button>
            <button
              type="button"
              title="Xem dạng Kanban"
              aria-label="Xem dạng Kanban"
              onClick={() => onViewModeChange("kanban")}
              className={`inline-flex size-7 items-center justify-center rounded-md transition-colors ${viewMode === "kanban" ? "bg-card text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Columns3 size={14} />
            </button>
          </div>
        )}
        {manageFormsHref && (
          <Link
            href={manageFormsHref}
            title="Quản lý đợt tuyển thành viên"
            aria-label="Quản lý đợt tuyển thành viên"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-primary transition-colors hover:border-primary/40 hover:bg-secondary/60"
          >
            <FileSpreadsheet size={14} />
          </Link>
        )}
        {onExport && <ExportReportMenu onExport={onExport} compact />}
        {canCreateForClub && (
          <Button size="sm" className="h-8 px-2.5 text-xs font-bold" onClick={onCreateApp} title="Tạo hồ sơ đơn">
            <Plus size={14} /> Tạo mới
          </Button>
        )}
      </div>
    </div>
  );
}

export function ApplicationDetailDrawer({
  clubId,
  clubName,
  selectedAppId,
  onClose,
  canViewDetail,
  canUpdate,
  canReview = false,
  canApprove,
  canReject,
  activeForm,
  renderApplicant,
  onOpenEdit,
  onOpenReview,
  onFilesChanged,
  onError,
}: {
  clubId: string;
  clubName?: string;
  selectedAppId: string | null;
  onClose: () => void;
  canViewDetail: boolean;
  canUpdate: boolean;
  canReview?: boolean;
  canApprove: boolean;
  canReject: boolean;
  activeForm?: ApplicationForm | null;
  renderApplicant: (app: Application) => React.ReactNode;
  onOpenEdit: (app: Application) => void;
  onOpenReview: (app: Application, approve: boolean) => void;
  onFilesChanged: (updated: Application, notice: string) => void;
  onError: (msg: string) => void;
}) {
  const detailQuery = useQuery({
    queryKey: qk.clubApplicationDetail(clubId, selectedAppId),
    queryFn: () => apiModel.clubApplicationDetail(clubId, selectedAppId!),
    enabled: !!clubId && !!selectedAppId && canViewDetail,
  });

  const uploadInlineMutation = useMutation({
    mutationFn: async ({ appId, files }: { appId: string; files: File[] }) => {
      for (const file of files) {
        const err = validateApplicationFile(file);
        if (err) throw new Error(err);
      }
      for (const file of files) {
        await apiModel.uploadApplicationFile(appId, file, "APPLICANT_ATTACHMENT");
      }
      return apiModel.clubApplicationDetail(clubId, appId);
    },
    onSuccess: (updated) => {
      onFilesChanged(updated, "Đã tải thêm tệp đính kèm cho đơn đăng ký.");
      detailQuery.refetch();
    },
    onError: (e) => onError(describeError(e)),
  });

  const deleteFileMutation = useMutation({
    mutationFn: async ({ appId, fileId }: { appId: string; fileId: string }) => {
      await apiModel.deleteApplicationFile(appId, fileId);
      return apiModel.clubApplicationDetail(clubId, appId);
    },
    onSuccess: (updated) => {
      onFilesChanged(updated, "Đã xoá tệp đính kèm khỏi đơn đăng ký.");
      detailQuery.refetch();
    },
    onError: (e) => onError(describeError(e)),
  });

  const detailApp = detailQuery.data;

  return (
    <EntityDrawer
      open={!!selectedAppId}
      onClose={onClose}
      title="Chi tiết đơn đăng ký"
      subtitle={clubName}
      icon={<ClipboardList />}
      footer={
        detailApp ? (
          <div className="flex flex-wrap items-center gap-2">
            {canUpdate && (
              <Button variant="outline" size="sm" onClick={() => onOpenEdit(detailApp)}>
                <Pencil size={14} /> Chỉnh sửa hồ sơ & ghi chú
              </Button>
            )}
            {detailApp.status === "PENDING" && (
              <>
                {canReject && (
                  <Button variant="destructive" size="sm" onClick={() => onOpenReview(detailApp, false)}>
                    <X size={14} /> Từ chối
                  </Button>
                )}
                {canApprove && (
                  <Button size="sm" onClick={() => onOpenReview(detailApp, true)}>
                    <Check size={14} /> Duyệt đơn
                  </Button>
                )}
              </>
            )}
          </div>
        ) : undefined
      }
    >
      {detailQuery.isPending ? (
        <LoadingRows rows={4} />
      ) : detailQuery.isError ? (
        <ErrorState message={describeError(detailQuery.error)} onRetry={() => detailQuery.refetch()} />
      ) : (
        detailApp && (
          <>
            <ApplicationDetailInfoList
              application={detailApp}
              leadingRows={[["Người nộp", renderApplicant(detailApp)]]}
              trailingRows={[
                [
                  "Ghi chú nội bộ BCN",
                  detailApp.internalNote ? (
                    <span
                      key="inote"
                      className="inline-flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900"
                    >
                      <Lock size={12} className="mt-0.5 shrink-0" />
                      <span className="whitespace-pre-line">{detailApp.internalNote}</span>
                    </span>
                  ) : (
                    "—"
                  ),
                ],
              ]}
            />

            <ApplicationInterviewSection
              key={`${detailApp.id}:${detailApp.interviewAt ?? ""}:${detailApp.interviewLocation ?? ""}:${detailApp.interviewNote ?? ""}`}
              clubId={clubId}
              application={detailApp}
              canSchedule={canReview}
              onUpdated={(updated, msg) => {
                onFilesChanged(updated, msg);
                detailQuery.refetch();
              }}
              onError={onError}
            />

            <InterviewRubricSection
              key={`${detailApp.id}:${detailApp.interviewEvaluatedAt ?? "none"}`}
              clubId={clubId}
              application={detailApp}
              canReview={canReview}
              onUpdated={(updated, msg) => {
                onFilesChanged(updated, msg);
                detailQuery.refetch();
              }}
              onError={onError}
            />

            {formatCustomAnswerRows(detailApp.customAnswers, activeForm?.fields).length > 0 && (
              <Section title="Câu trả lời riêng của CLB" icon={<ClipboardList />}>
                <DetailList
                  rows={formatCustomAnswerRows(detailApp.customAnswers, activeForm?.fields)}
                />
              </Section>
            )}

            <Section title={`Tệp đính kèm (${detailApp.attachments?.length ?? 0})`} icon={<Paperclip />}>
              {canUpdate && (
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    Quản lý tệp đính kèm (.doc, .docx, .pdf, ảnh) của hồ sơ này:
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary hover:bg-primary/15">
                    <Upload size={12} /> Tải thêm tệp
                    <input
                      type="file"
                      multiple
                      accept=".doc,.docx,.pdf,.png,.jpg,.jpeg,.gif,.webp"
                      className="hidden"
                      disabled={uploadInlineMutation.isPending}
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        if (files.length > 0) {
                          uploadInlineMutation.mutate({ appId: detailApp.id, files });
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              )}
              <ApplicationFilesList
                files={detailApp.attachments}
                deleting={deleteFileMutation.isPending}
                onDelete={
                  canUpdate ? (f) => deleteFileMutation.mutate({ appId: detailApp.id, fileId: f.id }) : undefined
                }
              />
            </Section>
          </>
        )
      )}
    </EntityDrawer>
  );
}
