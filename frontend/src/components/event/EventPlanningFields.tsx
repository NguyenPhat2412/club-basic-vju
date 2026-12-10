"use client";

import type { Dispatch, SetStateAction } from "react";
import { FormField, Input, Select } from "@/components/ui/input";
import type { EventFormValues } from "@/forms/event/event-form";
import type {
  CampusZone,
  EventActivityTier,
  EventPlanCategory,
  EventScale,
} from "@/types/event/event.types";

export function EventPlanningFields({
  form,
  setForm,
  endTimeError,
  deadlineError,
  academicYearError,
  budgetError,
  planUrlError,
  budgetUrlError,
  reportUrlError,
}: {
  form: EventFormValues;
  setForm: Dispatch<SetStateAction<EventFormValues>>;
  endTimeError?: string;
  deadlineError?: string;
  academicYearError?: string;
  budgetError?: string;
  planUrlError?: string;
  budgetUrlError?: string;
  reportUrlError?: string;
}) {
  const hasDetailsError = Boolean(academicYearError || budgetError || planUrlError || budgetUrlError || reportUrlError);
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/80 bg-secondary/35 p-3">
        <label className="flex cursor-pointer items-center justify-between gap-3 text-xs font-semibold text-foreground">
          <span>Lập kế hoạch năm (chưa chốt ngày/giờ cụ thể)</span>
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={form.tentativeMode}
            onChange={(e) => {
              const checked = e.target.checked;
              setForm((f) => ({
                ...f,
                tentativeMode: checked,
                status: checked && f.status === "OPEN_REGISTRATION" ? "DRAFT" : f.status,
              }));
            }}
          />
        </label>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {form.tentativeMode
            ? "Chỉ cần nhập Thời gian dự kiến (ví dụ: ~ T4/2027, Tháng Thanh niên, 2 buổi/tuần). Khi chốt lịch cụ thể mới cần điền giờ để mở đăng ký."
            : "Điền thời gian bắt đầu, kết thúc và hạn đăng ký cụ thể."}
        </p>
      </div>

      {form.tentativeMode ? (
        <div className="grid items-start gap-3 sm:grid-cols-2">
          <FormField label="Thời gian dự kiến" required>
            <Input
              value={form.tentativeTimeLabel}
              maxLength={160}
              onChange={(e) => setForm((f) => ({ ...f, tentativeTimeLabel: e.target.value }))}
              placeholder="~ T4/2027, 2 buổi/tuần…"
            />
          </FormField>
          <FormField label="Thời lượng" optional>
            <Input
              value={form.durationLabel}
              maxLength={80}
              onChange={(e) => setForm((f) => ({ ...f, durationLabel: e.target.value }))}
              placeholder="1 ngày, 3 tháng…"
            />
          </FormField>
        </div>
      ) : (
        <>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <FormField label="Bắt đầu" required>
              <Input
                type="datetime-local"
                value={form.startTime}
                onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
              />
            </FormField>
            <FormField label="Kết thúc" required error={endTimeError}>
              <Input
                type="datetime-local"
                value={form.endTime}
                onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
              />
            </FormField>
          </div>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <FormField label="Hạn đăng ký" error={deadlineError}>
              <Input
                type="datetime-local"
                value={form.registrationDeadline}
                onChange={(e) => setForm((f) => ({ ...f, registrationDeadline: e.target.value }))}
              />
            </FormField>
            <FormField label="Số lượng tối đa">
              <Input
                type="number"
                min={1}
                max={100000}
                step={1}
                value={form.maxParticipants}
                onChange={(e) => setForm((f) => ({ ...f, maxParticipants: e.target.value }))}
                placeholder="Không giới hạn"
              />
            </FormField>
          </div>
        </>
      )}

      <details open={hasDetailsError || undefined} className="rounded-xl border border-border/80 bg-card p-3">
        <summary className="cursor-pointer select-none text-xs font-bold text-foreground">
          Phân loại Kế hoạch năm, Kinh phí đề xuất & Tài liệu đính kèm
          {hasDetailsError && <span className="ml-2 font-semibold text-rose-700">(Có trường chưa hợp lệ)</span>}
        </summary>
        <div className="mt-3 space-y-3">
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <FormField label="Nhóm kế hoạch">
              <Select
                value={form.planCategory}
                onChange={(e) =>
                  setForm((f) => ({ ...f, planCategory: e.target.value as EventPlanCategory }))
                }
              >
                <option value="GENERAL">Hoạt động chung</option>
                <option value="RECURRING_INTERNAL">Thường kỳ nội bộ</option>
              </Select>
            </FormField>
            <FormField label="Phân loại hoạt động">
              <Select
                value={form.activityTier}
                onChange={(e) =>
                  setForm((f) => ({ ...f, activityTier: e.target.value as EventActivityTier | "" }))
                }
              >
                <option value="">Chưa phân loại</option>
                <option value="MAJOR">HĐ lớn</option>
                <option value="MINOR">HĐ nhỏ</option>
                <option value="RECURRING">HĐ thường kỳ</option>
              </Select>
            </FormField>
            <FormField label="Quy mô">
              <Select
                value={form.eventScale}
                onChange={(e) =>
                  setForm((f) => ({ ...f, eventScale: e.target.value as EventScale }))
                }
              >
                <option value="CAMPUS">Toàn trường</option>
                <option value="VNU">Cấp ĐHQGHN (VNU)</option>
                <option value="INTERNAL">Nội bộ CLB</option>
                <option value="EXTERNAL">Ngoài trường</option>
              </Select>
            </FormField>
            <FormField label="Cơ sở tổ chức">
              <Select
                value={form.campusZone}
                onChange={(e) =>
                  setForm((f) => ({ ...f, campusZone: e.target.value as CampusZone | "" }))
                }
              >
                <option value="">Chưa chọn</option>
                <option value="HOA_LAC">Hòa Lạc</option>
                <option value="MY_DINH">Mỹ Đình</option>
                <option value="BOTH">Mỹ Đình & Hòa Lạc</option>
                <option value="EXTERNAL">Ngoài trường</option>
                <option value="TBD">Chưa chốt</option>
              </Select>
            </FormField>
            <FormField label="Kinh phí đề xuất (VNĐ)" optional error={budgetError}>
              <Input
                type="number"
                min={0}
                step={10000}
                value={form.requestedBudgetVnd}
                onChange={(e) => setForm((f) => ({ ...f, requestedBudgetVnd: e.target.value }))}
                placeholder="Ví dụ: 2000000"
              />
            </FormField>
            <FormField label="Năm học" optional error={academicYearError}>
              <Input
                value={form.academicYear}
                maxLength={16}
                onChange={(e) => setForm((f) => ({ ...f, academicYear: e.target.value }))}
                placeholder="2026-2027"
              />
            </FormField>
          </div>

          <div className="grid items-start gap-3 sm:grid-cols-2">
            <FormField label="Đối tác cộng tác ngoài VJU" optional>
              <Input
                value={form.externalCoHosts}
                maxLength={300}
                onChange={(e) => setForm((f) => ({ ...f, externalCoHosts: e.target.value }))}
                placeholder="Đội Máu - ĐH Luật ĐHQGHN…"
              />
            </FormField>
            <FormField label="Ghi chú kế hoạch" optional>
              <Input
                value={form.planNotes}
                maxLength={1000}
                onChange={(e) => setForm((f) => ({ ...f, planNotes: e.target.value }))}
                placeholder="Ghi chú thêm cho Đoàn / CLB…"
              />
            </FormField>
          </div>

          <div className="grid items-start gap-3 sm:grid-cols-2">
            <FormField label="Link Kế hoạch chi tiết" optional error={planUrlError}>
              <Input
                type="url"
                value={form.planDocumentUrl}
                maxLength={500}
                onChange={(e) => setForm((f) => ({ ...f, planDocumentUrl: e.target.value }))}
                placeholder="https://docs.google.com/…"
              />
            </FormField>
            <FormField label="Link Dự trù kinh phí" optional error={budgetUrlError}>
              <Input
                type="url"
                value={form.budgetDocumentUrl}
                maxLength={500}
                onChange={(e) => setForm((f) => ({ ...f, budgetDocumentUrl: e.target.value }))}
                placeholder="https://docs.google.com/…"
              />
            </FormField>
            <FormField label="Link Báo cáo sau HĐ" optional error={reportUrlError}>
              <Input
                type="url"
                value={form.postReportUrl}
                maxLength={500}
                onChange={(e) => setForm((f) => ({ ...f, postReportUrl: e.target.value }))}
                placeholder="https://docs.google.com/…"
              />
            </FormField>
          </div>
        </div>
      </details>
    </div>
  );
}
