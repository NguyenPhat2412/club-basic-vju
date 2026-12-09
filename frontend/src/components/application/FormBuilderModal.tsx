"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { FilePlus2, Plus, Trash2 } from "lucide-react";
import {
  apiModel,
  ApplicationFieldType,
  ApplicationForm,
  UpsertApplicationFormInput,
} from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { ModalShell } from "@/components/shared/Overlays";
import { describeError } from "@/components/shared/ListPage";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";

function toLocalInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : undefined);

export function FormBuilderModal({
  clubId,
  open,
  onClose,
  editingFormId,
  formDraft,
  setFormDraft,
  onSaved,
  onError,
}: {
  clubId: string;
  open: boolean;
  onClose: () => void;
  editingFormId: string | null;
  formDraft: UpsertApplicationFormInput;
  setFormDraft: React.Dispatch<React.SetStateAction<UpsertApplicationFormInput>>;
  onSaved: (saved: ApplicationForm, isEdit: boolean) => void;
  onError: (msg: string) => void;
}) {
  const departmentsQuery = useQuery({
    queryKey: qk.departments(clubId, "form-builder"),
    queryFn: () => apiModel.departments(clubId),
    enabled: open && Boolean(clubId),
  });
  const activeDepartments = (departmentsQuery.data?.items ?? []).filter((d) => d.status === "ACTIVE");

  const saveFormMutation = useMutation({
    mutationFn: () => {
      const cleaned: UpsertApplicationFormInput = {
        ...formDraft,
        fields: formDraft.fields.map((f, i) => ({
          ...f,
          key: f.key || `question_${i + 1}`,
          options: (f.options ?? []).map((s) => s.trim()).filter(Boolean),
          departmentId: f.departmentId || null,
        })),
      };
      return editingFormId
        ? apiModel.updateClubApplicationForm(clubId, editingFormId, cleaned)
        : apiModel.createClubApplicationForm(clubId, cleaned);
    },
    onSuccess: (saved) => {
      onSaved(saved, !!editingFormId);
      onClose();
    },
    onError: (e) => onError(describeError(e)),
  });

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={editingFormId ? "Chỉnh sửa biểu mẫu đơn đăng ký" : "Tạo biểu mẫu đơn đăng ký CLB"}
      icon={<FilePlus2 />}
      size="lg"
      onSubmit={() => saveFormMutation.mutate()}
      submitLabel={editingFormId ? "Lưu biểu mẫu" : "Tạo biểu mẫu"}
      submitLoading={saveFormMutation.isPending}
      submitDisabled={
        !formDraft.title.trim() ||
        formDraft.fields.some(
          (f) =>
            !f.label.trim() ||
            ((f.type === "SELECT" || f.type === "RADIO") && !(f.options ?? []).some((o) => o.trim())),
        )
      }
    >
      <div className="space-y-4">
        {saveFormMutation.error && (
          <div role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {describeError(saveFormMutation.error)}
          </div>
        )}
        <div className="grid items-start gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <FormField label="Tiêu đề biểu mẫu / Đợt tuyển thành viên" required>
              <Input
                maxLength={200}
                value={formDraft.title}
                onChange={(e) => setFormDraft({ ...formDraft, title: e.target.value })}
                placeholder="VD: Đơn đăng ký tuyển thành viên Gen 5"
              />
            </FormField>
          </div>
          <FormField label="Trạng thái mở đơn" required>
            <Select
              value={formDraft.status}
              onChange={(e) =>
                setFormDraft({ ...formDraft, status: e.target.value as UpsertApplicationFormInput["status"] })
              }
            >
              <option value="OPEN">OPEN (Đang mở nhận đơn)</option>
              <option value="CLOSED">CLOSED (Đã đóng đơn)</option>
              <option value="DRAFT">DRAFT (Bản nháp)</option>
            </Select>
          </FormField>
        </div>

        <div className="grid items-start gap-3 sm:grid-cols-2">
          <FormField label="Mở nhận đơn từ">
            <Input
              type="datetime-local"
              value={toLocalInput(formDraft.openAt)}
              onChange={(e) => setFormDraft({ ...formDraft, openAt: fromLocalInput(e.target.value) })}
            />
          </FormField>
          <FormField label="Đóng nhận đơn lúc">
            <Input
              type="datetime-local"
              value={toLocalInput(formDraft.closeAt)}
              onChange={(e) => setFormDraft({ ...formDraft, closeAt: fromLocalInput(e.target.value) })}
            />
          </FormField>
        </div>

        <div className="grid items-start gap-3 sm:grid-cols-2">
          <FormField label="Chỉ tiêu tối đa số đơn nhận">
            <Input
              type="number"
              min={1}
              max={10000}
              value={formDraft.maxApplications ? formDraft.maxApplications : ""}
              onChange={(e) => {
                const raw = e.target.value.trim();
                setFormDraft({
                  ...formDraft,
                  maxApplications: raw === "" ? 0 : Math.min(10000, Math.max(1, Number(raw) || 1)),
                });
              }}
              placeholder="VD: 50 (để trống = không giới hạn)"
            />
          </FormField>
          <FormField label="Số lần nộp tối đa / 1 sinh viên">
            <Input
              type="number"
              min={0}
              max={20}
              value={formDraft.maxSubmissionsPerApplicant ?? 1}
              onChange={(e) => {
                const raw = e.target.value.trim();
                setFormDraft({
                  ...formDraft,
                  maxSubmissionsPerApplicant: raw === "" ? 0 : Math.min(20, Math.max(0, Number(raw) || 0)),
                });
              }}
              placeholder="1"
            />
          </FormField>
        </div>

        <FormField label="Hướng dẫn & Mô tả biểu mẫu">
          <Textarea
            rows={3}
            value={formDraft.description || ""}
            onChange={(e) => setFormDraft({ ...formDraft, description: e.target.value })}
            placeholder="Hướng dẫn ứng viên tải file đơn mẫu (.docx/.pdf), điền thông tin và đính kèm minh chứng..."
          />
        </FormField>

        <div className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-3">
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-primary"
              checked={!!formDraft.isDefault}
              onChange={(e) => setFormDraft({ ...formDraft, isDefault: e.target.checked })}
            />
            <span>Đặt làm biểu mẫu mặc định của CLB</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-primary"
              checked={!!formDraft.allowAttachments}
              onChange={(e) => setFormDraft({ ...formDraft, allowAttachments: e.target.checked })}
            />
            <span>Cho phép đính kèm file (.docx/.pdf/ảnh)</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-primary"
              checked={!!formDraft.requireAttachment}
              onChange={(e) => setFormDraft({ ...formDraft, requireAttachment: e.target.checked })}
            />
            <span>Bắt buộc ứng viên đính kèm file</span>
          </label>
        </div>

        <div className="space-y-3 border-t border-border/70 pt-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              Thiết kế câu hỏi tuỳ chỉnh ({formDraft.fields.length})
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setFormDraft({
                  ...formDraft,
                  fields: [
                    ...formDraft.fields,
                    {
                      key: `question_${Date.now()}_${formDraft.fields.length + 1}`,
                      label: "",
                      type: "TEXT",
                      required: false,
                      placeholder: "",
                      options: [],
                      departmentId: null,
                    },
                  ],
                })
              }
            >
              <Plus size={13} /> Thêm câu hỏi
            </Button>
          </div>

          {formDraft.fields.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Nhấn &ldquo;Thêm câu hỏi&rdquo; để tạo thêm các trường riêng cho CLB (VD: Ca phỏng vấn, Link sản phẩm cá nhân, Câu hỏi tình huống...).
            </p>
          )}

          {formDraft.fields.map((field, idx) => (
            <div key={idx} className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <FormField label={`Câu hỏi #${idx + 1}`} required>
                    <Input
                      maxLength={200}
                      value={field.label}
                      placeholder="VD: Bạn có thể tham gia phỏng vấn vào khung giờ nào?"
                      onChange={(e) => {
                        const next = [...formDraft.fields];
                        next[idx] = {
                          ...field,
                          label: e.target.value,
                          key: field.key || `q_${idx + 1}`,
                        };
                        setFormDraft({ ...formDraft, fields: next });
                      }}
                    />
                  </FormField>
                </div>
                <FormField label="Loại ô nhập" required>
                  <Select
                    value={field.type}
                    onChange={(e) => {
                      const next = [...formDraft.fields];
                      next[idx] = { ...field, type: e.target.value as ApplicationFieldType };
                      setFormDraft({ ...formDraft, fields: next });
                    }}
                  >
                    <option value="TEXT">Văn bản ngắn (TEXT)</option>
                    <option value="TEXTAREA">Đoạn văn dài (TEXTAREA)</option>
                    <option value="SELECT">Danh sách chọn (SELECT)</option>
                    <option value="RADIO">Chọn 1 phương án (RADIO)</option>
                    <option value="CHECKBOX">Hộp kiểm xác nhận (CHECKBOX)</option>
                    <option value="DATE">Ngày tháng (DATE)</option>
                    <option value="URL">Đường dẫn (URL)</option>
                  </Select>
                </FormField>
              </div>

              {(field.type === "SELECT" || field.type === "RADIO") && (
                <FormField label="Các lựa chọn (phân tách bằng dấu phẩy)" required>
                  <Input
                    value={(field.options ?? []).join(", ")}
                    placeholder="VD: Sáng Thứ 7, Chiều Thứ 7, Sáng Chủ Nhật"
                    onChange={(e) => {
                      const next = [...formDraft.fields];
                      next[idx] = {
                        ...field,
                        options: e.target.value.split(",").map((s) => s.trimStart()),
                      };
                      setFormDraft({ ...formDraft, fields: next });
                    }}
                  />
                </FormField>
              )}

              <FormField label="Áp dụng cho phân ban" hideIndicator>
                <Select
                  value={field.departmentId ?? ""}
                  onChange={(e) => {
                    const next = [...formDraft.fields];
                    next[idx] = { ...field, departmentId: e.target.value || null };
                    setFormDraft({ ...formDraft, fields: next });
                  }}
                >
                  <option value="">Toàn CLB (hiện cho mọi ứng viên)</option>
                  {activeDepartments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      Riêng {dept.name} (chỉ hiện khi chọn ban này)
                    </option>
                  ))}
                </Select>
              </FormField>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={field.required}
                    onChange={(e) => {
                      const next = [...formDraft.fields];
                      next[idx] = { ...field, required: e.target.checked };
                      setFormDraft({ ...formDraft, fields: next });
                    }}
                  />
                  <span>Bắt buộc trả lời</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setFormDraft({
                      ...formDraft,
                      fields: formDraft.fields.filter((_, i) => i !== idx),
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-destructive hover:underline"
                >
                  <Trash2 size={12} /> Xoá câu hỏi này
                </button>
              </div>
            </div>
          ))}
        </div>

        {saveFormMutation.error && <p className="text-xs text-destructive">{describeError(saveFormMutation.error)}</p>}
      </div>
    </ModalShell>
  );
}
