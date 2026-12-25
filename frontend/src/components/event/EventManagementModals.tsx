"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, Plus } from "lucide-react";
import { apiModel, ClubActivityType, ClubEvent, Department } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { ModalShell } from "@/components/shared/Overlays";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { EventConflictAlert } from "@/components/event/EventConflictAlert";
import { EventCoverUploadField } from "@/components/event/EventCoverUploadField";
import { EventFestivalCampaignFields } from "@/components/event/EventFestivalCampaignFields";
import { EventPlanningFields } from "@/components/event/EventPlanningFields";
import { EVENT_TYPE_LABELS, EventFormValues, getEventScopeLabel, isEventPublic, toCreateEventPayload } from "@/forms/event/event-form";

export { NotifyEventModal, UpdateParticipantModal } from "@/components/event/EventParticipantAndNotifyModals";

const ACADEMIC_TERM_RE = /^\d{4}-[123]$/;
const ACADEMIC_YEAR_RE = /^(\d{4})-(\d{4})$/;
const SAFE_DOC_URL_RE = /^(https?:\/\/|\/api\/v1\/documents\/)/i;

function validateAcademicYear(raw: string): string | undefined {
  const s = raw.trim();
  if (!s) return undefined;
  const m = ACADEMIC_YEAR_RE.exec(s);
  if (!m || Number(m[2]) !== Number(m[1]) + 1) return "Năm học phải có dạng YYYY-YYYY liên tiếp (ví dụ: 2026-2027).";
  return undefined;
}

function validateDocUrl(raw: string): string | undefined {
  const s = raw.trim();
  return s && !SAFE_DOC_URL_RE.test(s) ? "Link phải bắt đầu bằng https://, http:// hoặc /api/v1/documents/." : undefined;
}

function deriveAcademicTermFromLocal(startTimeStr: string): string {
  if (!startTimeStr) return "";
  const date = new Date(startTimeStr);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  if (!year || !month) return "";
  if (month >= 9) return `${year}-1`;
  if (month <= 5) return `${year - 1}-2`;
  return `${year - 1}-3`;
}

type UpsertEventModalProps = {
  clubId: string;
  /** False for club officers: their events must go through the Youth Union approval queue. */
  canOpenDirectly: boolean;
  /** False for department officers: they may only pick one of the listed departments. */
  allowClubWide: boolean;
  creating: boolean;
  editing: ClubEvent | null;
  form: EventFormValues;
  setForm: React.Dispatch<React.SetStateAction<EventFormValues>>;
  departments: Department[];
  activityTypes: ClubActivityType[];
  onClose: () => void;
  onSaved: (ev: ClubEvent, isEdit: boolean) => void;
  onError: (msg: string) => void;
};

export function UpsertEventModal(props: UpsertEventModalProps) {
  const open = props.creating || !!props.editing;
  if (!open) return null;
  return <UpsertEventModalForm key={props.editing?.id ?? "new"} {...props} />;
}

function UpsertEventModalForm({
  clubId,
  canOpenDirectly,
  allowClubWide,
  editing,
  form,
  setForm,
  departments,
  activityTypes,
  onClose,
  onSaved,
  onError,
}: UpsertEventModalProps) {
  const queryClient = useQueryClient();
  const [termDraft, setTermDraft] = useState<{ value: string; touched: boolean }>(() => ({
    value: editing?.academicTerm ?? "",
    touched: Boolean(editing?.academicTerm),
  }));
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverCleared, setCoverCleared] = useState(false);
  const [addingType, setAddingType] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");

  const createTypeMutation = useMutation({
    mutationFn: () => apiModel.createClubActivityType(clubId, { name: newTypeName.trim() }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: qk.clubActivityTypes(clubId) });
      setForm((f) => ({ ...f, eventType: created.code }));
      setNewTypeName("");
      setAddingType(false);
    },
    onError: (e) => onError(describeError(e)),
  });

  const derivedTerm = deriveAcademicTermFromLocal(form.startTime);
  const effectiveTerm = termDraft.touched ? termDraft.value : derivedTerm;
  const trimmedTerm = effectiveTerm.trim();
  const termInvalid = trimmedTerm.length > 0 && !ACADEMIC_TERM_RE.test(trimmedTerm);

  const syncEventCover = async (saved: ClubEvent): Promise<ClubEvent> => {
    if (coverFile) return apiModel.uploadEventCover(saved.id, coverFile);
    if (coverCleared && saved.coverImageUrl) return apiModel.deleteEventCover(saved.id);
    return saved;
  };

  const create = useMutation({
    mutationFn: async () => syncEventCover(await apiModel.createEvent(clubId, toCreateEventPayload(form, trimmedTerm))),
    onSuccess: (ev) => { onSaved(ev, false); onClose(); },
    onError: (e) => onError(describeError(e)),
  });

  const update = useMutation({
    mutationFn: async () => syncEventCover(await apiModel.updateEvent(clubId, editing!.id, toCreateEventPayload(form, trimmedTerm, editing?.parentEventId, true))),
    onSuccess: (ev) => { onSaved(ev, true); onClose(); },
    onError: (e) => onError(describeError(e)),
  });

  const modalError = create.error || update.error;
  const startMs = form.startTime ? new Date(form.startTime).getTime() : NaN;
  const endMs = form.endTime ? new Date(form.endTime).getTime() : NaN;
  const deadlineMs = form.registrationDeadline ? new Date(form.registrationDeadline).getTime() : NaN;
  const endTimeError =
    !form.tentativeMode && !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs <= startMs
      ? "Thời gian kết thúc phải sau thời gian bắt đầu."
      : undefined;
  const deadlineError =
    !form.tentativeMode && !Number.isNaN(startMs) && !Number.isNaN(deadlineMs) && deadlineMs > startMs
      ? "Hạn đăng ký không được muộn hơn thời gian bắt đầu."
      : undefined;
  const pointsValue = form.trainingPoints.trim() ? Number(form.trainingPoints) : 0;
  const pointsError = pointsValue < 0 || pointsValue > 100 ? "Định mức ĐRL phải từ 0 đến 100 điểm." : undefined;
  const academicYearError = validateAcademicYear(form.academicYear);
  const budgetTrim = form.requestedBudgetVnd.trim();
  const budgetNum = budgetTrim ? Number(budgetTrim) : 0;
  const budgetError = budgetTrim && (!Number.isFinite(budgetNum) || budgetNum < 0 || !Number.isInteger(budgetNum))
    ? "Kinh phí phải là số nguyên không âm." : undefined;
  const planUrlError = validateDocUrl(form.planDocumentUrl);
  const budgetUrlError = validateDocUrl(form.budgetDocumentUrl);
  const reportUrlError = validateDocUrl(form.postReportUrl);
  const missingTime = form.tentativeMode ? !form.tentativeTimeLabel.trim() : (!form.startTime || !form.endTime);

  return (
    <ModalShell
      open
      onClose={onClose}
      title={editing ? "Cập nhật sự kiện" : "Tạo sự kiện & kế hoạch năm"}
      icon={<Calendar />}
      onSubmit={() => (editing ? update.mutate() : create.mutate())}
      submitLabel={editing ? "Lưu thay đổi" : "Tạo sự kiện"}
      submitLoading={create.isPending || update.isPending}
      submitDisabled={!form.title.trim() || missingTime || termInvalid || Boolean(endTimeError || deadlineError || pointsError || academicYearError || budgetError || planUrlError || budgetUrlError || reportUrlError)}
    >
      {modalError && (
        <div role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {describeError(modalError)}
        </div>
      )}
      <FormField label="Tên sự kiện / buổi sinh hoạt" required>
        <Input
          value={form.title}
          maxLength={200}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          placeholder="Ví dụ: Sinh hoạt định kỳ tháng 11, Workshop Kỹ năng…"
        />
      </FormField>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField label="Loại hoạt động" required>
          <div className="flex items-center gap-1.5">
            <Select value={form.eventType} onChange={(e) => setForm((f) => ({ ...f, eventType: e.target.value }))} className="min-w-0 flex-1">
              {(() => {
                const active = activityTypes.filter((t) => t.status === "ACTIVE");
                const options = active.length > 0
                  ? active.map((t) => ({ code: t.code, label: t.name }))
                  : Object.entries(EVENT_TYPE_LABELS).map(([code, label]) => ({ code, label }));
                if (form.eventType && !options.some((o) => o.code === form.eventType)) {
                  const matched = activityTypes.find((t) => t.code === form.eventType);
                  options.push({
                    code: form.eventType,
                    label: matched ? `${matched.name} (tạm ẩn)` : (editing?.eventTypeLabel ?? EVENT_TYPE_LABELS[form.eventType] ?? form.eventType),
                  });
                }
                return options.map((opt) => (
                  <option key={opt.code} value={opt.code}>{opt.label}</option>
                ));
              })()}
            </Select>
            <button
              type="button"
              onClick={() => setAddingType((v) => !v)}
              title="Thêm loại hoạt động mới"
              aria-label="Thêm loại hoạt động mới"
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-border bg-white px-2 text-xs font-semibold text-primary hover:bg-rose-50"
            >
              <Plus size={13} /> Loại
            </button>
          </div>
          {addingType && (
            <div className="mt-1.5 flex items-center gap-1.5">
              <Input
                value={newTypeName}
                maxLength={80}
                onChange={(e) => setNewTypeName(e.target.value)}
                placeholder="Tên loại hoạt động mới…"
                className="h-8 flex-1 text-xs"
              />
              <button
                type="button"
                disabled={!newTypeName.trim() || createTypeMutation.isPending}
                onClick={() => createTypeMutation.mutate()}
                className="h-8 shrink-0 rounded-lg bg-primary px-2.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {createTypeMutation.isPending ? "…" : "Thêm"}
              </button>
            </div>
          )}
        </FormField>
        <FormField label="Ban phụ trách">
          <Select value={form.departmentId} onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}>
            {allowClubWide && <option value="">Toàn câu lạc bộ</option>}
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </FormField>
      </div>
      <EventPlanningFields
        form={form}
        setForm={setForm}
        endTimeError={endTimeError}
        deadlineError={deadlineError}
        academicYearError={academicYearError}
        budgetError={budgetError}
        planUrlError={planUrlError}
        budgetUrlError={budgetUrlError}
        reportUrlError={reportUrlError}
      />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField label="Địa điểm">
          <Input
            value={form.location}
            maxLength={300}
            onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
            placeholder="Phòng 402 VJU / Online…"
          />
        </FormField>
        <FormField label="Trạng thái" required>
          <Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
            {[
              { value: "DRAFT", label: "Bản nháp" },
              { value: "PENDING_APPROVAL", label: "Gửi Đoàn duyệt" },
              { value: "REVISION_REQUESTED", label: "Yêu cầu sửa" },
              { value: "PLAN_APPROVED", label: "Đã duyệt kế hoạch" },
              { value: "OPEN_REGISTRATION", label: "Đang mở đăng ký" },
              { value: "CLOSED_REGISTRATION", label: "Đã đóng đăng ký" },
              { value: "COMPLETED", label: "Đã hoàn thành" },
              { value: "CANCELLED", label: "Đã huỷ" },
            ]
              .filter((opt) => {
                const awaitingApproval = !editing || ["DRAFT", "PENDING_APPROVAL", "REVISION_REQUESTED"].includes(editing.status);
                if (form.tentativeMode && ["OPEN_REGISTRATION", "CLOSED_REGISTRATION", "COMPLETED"].includes(opt.value)) return false;
                if ((opt.value === "OPEN_REGISTRATION" || opt.value === "PLAN_APPROVED") && awaitingApproval && !canOpenDirectly) return false;
                if (!editing) return ["DRAFT", "PENDING_APPROVAL", "PLAN_APPROVED", "OPEN_REGISTRATION"].includes(opt.value);
                const cur = editing.status;
                if (cur === "DRAFT") return ["DRAFT", "PENDING_APPROVAL", "PLAN_APPROVED", "OPEN_REGISTRATION", "CANCELLED"].includes(opt.value);
                if (cur === "REVISION_REQUESTED") return ["REVISION_REQUESTED", "PENDING_APPROVAL", "DRAFT", "CANCELLED"].includes(opt.value);
                if (cur === "PENDING_APPROVAL") return ["PENDING_APPROVAL", "DRAFT", "CANCELLED"].includes(opt.value);
                if (cur === "PLAN_APPROVED") return ["PLAN_APPROVED", "OPEN_REGISTRATION", "COMPLETED", "DRAFT", "CANCELLED"].includes(opt.value);
                if (cur === "OPEN_REGISTRATION")
                  return ["OPEN_REGISTRATION", "CLOSED_REGISTRATION", "COMPLETED", "CANCELLED"].includes(opt.value);
                if (cur === "CLOSED_REGISTRATION")
                  return ["CLOSED_REGISTRATION", "OPEN_REGISTRATION", "COMPLETED", "CANCELLED"].includes(opt.value);
                return opt.value === cur;
              })
              .map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
          </Select>
        </FormField>
      </div>
      <EventConflictAlert
        startTime={form.startTime}
        endTime={form.endTime}
        location={form.location}
        campusZone={form.campusZone}
        excludeEventId={editing?.id}
        clubId={clubId}
        enabled={!form.tentativeMode}
      />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField
          label="Học kỳ ĐRL"
          optional
          error={termInvalid ? "Định dạng hợp lệ: YYYY-1, YYYY-2 hoặc YYYY-3 (ví dụ: 2026-1)." : undefined}
        >
          <Input
            value={effectiveTerm}
            maxLength={16}
            onChange={(e) => setTermDraft({ value: e.target.value, touched: true })}
            placeholder={derivedTerm || "Ví dụ: 2026-1"}
          />
        </FormField>
        <FormField label="Định mức điểm ĐRL" optional error={pointsError}>
          <Input
            type="number"
            min={0}
            max={100}
            step={0.5}
            disabled={!canOpenDirectly && !!editing && !["DRAFT", "PENDING_APPROVAL", "REVISION_REQUESTED"].includes(editing.status)}
            value={form.trainingPoints}
            onChange={(e) => setForm((f) => ({ ...f, trainingPoints: e.target.value }))}
            placeholder="Ví dụ: 2, 3, 5…"
          />
        </FormField>
      </div>
      <div className="space-y-2.5 rounded-xl bg-secondary/45 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-foreground">Phạm vi & đối tượng tham gia</span>
          <Badge tone={isEventPublic(form) ? "primary" : "neutral"} dot={false}>
            {getEventScopeLabel(form)}
          </Badge>
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={form.allowPublicAttendees}
            onChange={(e) => setForm((f) => ({ ...f, allowPublicAttendees: e.target.checked }))}
          />
          <span>Mở đăng ký Tham dự toàn trường (ATTENDEE)</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={form.allowCtv}
            onChange={(e) => setForm((f) => ({ ...f, allowCtv: e.target.checked }))}
          />
          <span>Mở tuyển Cộng tác viên sự kiện (CTV)</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={form.requiresSubmission}
            onChange={(e) => setForm((f) => ({ ...f, requiresSubmission: e.target.checked }))}
          />
          <span>Yêu cầu nộp tệp hồ sơ xét tuyển</span>
        </label>
      </div>
      <EventCoverUploadField
        existingUrl={editing?.coverImageUrl}
        pendingFile={coverFile}
        cleared={coverCleared}
        busy={create.isPending || update.isPending}
        onPickFile={(file) => {
          setCoverFile(file);
          setCoverCleared(false);
        }}
        onClear={() => {
          setCoverFile(null);
          setCoverCleared(true);
        }}
      />
      <EventFestivalCampaignFields clubId={clubId} editingId={editing?.id} form={form} setForm={setForm} />
      <FormField label="Nội dung chi tiết">
        <Textarea
          value={form.description}
          maxLength={4000}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
        />
      </FormField>
    </ModalShell>
  );
}
