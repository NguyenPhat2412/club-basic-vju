"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { BarChart3, Plus, X } from "lucide-react";
import { financePollApi } from "@/api/club/finance-poll.api";
import { describeError } from "@/components/shared/ListPage";
import { ModalShell } from "@/components/shared/Overlays";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";

type PollDraft = {
  title: string;
  description: string;
  departmentId: string;
  allowMultiple: boolean;
  anonymous: boolean;
  closesAt: string;
  options: string[];
};

const EMPTY_DRAFT = (): PollDraft => ({
  title: "",
  description: "",
  departmentId: "",
  allowMultiple: false,
  anonymous: false,
  closesAt: "",
  options: ["", ""],
});

export function ClubPollCreateModal({
  clubId,
  open,
  departments,
  onClose,
  onCreated,
  onError,
}: {
  clubId: string;
  open: boolean;
  departments: { id: string; name: string }[];
  onClose: () => void;
  onCreated: () => void;
  onError?: (msg: string) => void;
}) {
  const [draft, setDraft] = useState<PollDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<{ title?: string; options?: string }>({});

  const createMutation = useMutation({
    mutationFn: () =>
      financePollApi.createClubPoll(clubId, {
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        departmentId: draft.departmentId || null,
        allowMultiple: draft.allowMultiple,
        anonymous: draft.anonymous,
        closesAt: draft.closesAt ? new Date(draft.closesAt).toISOString() : null,
        options: draft.options.map((o) => o.trim()).filter(Boolean),
      }),
    onSuccess: () => {
      setDraft(EMPTY_DRAFT());
      setErrors({});
      onCreated();
    },
    onError: (err) => onError?.(describeError(err)),
  });

  const handleClose = () => {
    setDraft(EMPTY_DRAFT());
    setErrors({});
    onClose();
  };

  const handleSubmit = () => {
    const cleaned = draft.options.map((o) => o.trim()).filter(Boolean);
    const unique = new Set(cleaned.map((o) => o.toLowerCase()));
    const nextErrors: { title?: string; options?: string } = {};
    if (!draft.title.trim()) nextErrors.title = "Nhập tiêu đề biểu quyết.";
    if (cleaned.length < 2 || cleaned.length > 10) {
      nextErrors.options = "Cần từ 2 đến 10 phương án hợp lệ.";
    } else if (unique.size !== cleaned.length) {
      nextErrors.options = "Các phương án không được trùng nhau.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    createMutation.mutate();
  };

  return (
    <ModalShell
      open={open}
      onClose={handleClose}
      title="Tạo biểu quyết nội bộ"
      icon={<BarChart3 />}
      onSubmit={handleSubmit}
      submitLabel="Tạo biểu quyết"
      submitLoading={createMutation.isPending}
    >
      <FormField label="Câu hỏi / Tiêu đề" required error={errors.title} counter={{ value: draft.title, max: 200 }}>
        <Input
          maxLength={200}
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          placeholder="VD: Chọn thời gian họp định kỳ tháng 12"
        />
      </FormField>

      <FormField label="Mô tả ngắn" optional counter={{ value: draft.description, max: 1000 }}>
        <Textarea
          maxLength={1000}
          className="min-h-18"
          value={draft.description}
          onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
          placeholder="Bối cảnh hoặc lưu ý cho thành viên"
        />
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="Phạm vi" optional>
          <Select
            value={draft.departmentId}
            onChange={(e) => setDraft((d) => ({ ...d, departmentId: e.target.value }))}
          >
            <option value="">Toàn câu lạc bộ</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Thời hạn đóng" optional>
          <Input
            type="datetime-local"
            value={draft.closesAt}
            onChange={(e) => setDraft((d) => ({ ...d, closesAt: e.target.value }))}
          />
        </FormField>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-slate-700">
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={draft.allowMultiple}
            onChange={(e) => setDraft((d) => ({ ...d, allowMultiple: e.target.checked }))}
            className="accent-primary"
          />
          Cho phép chọn nhiều phương án
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={draft.anonymous}
            onChange={(e) => setDraft((d) => ({ ...d, anonymous: e.target.checked }))}
            className="accent-primary"
          />
          Bình chọn ẩn danh
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground">
            Phương án bình chọn <span className="text-destructive">*</span>
          </span>
          {draft.options.length < 10 && (
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, options: [...d.options, ""] }))}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <Plus size={13} /> Thêm phương án
            </button>
          )}
        </div>
        {draft.options.map((opt, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <Input
              maxLength={200}
              value={opt}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  options: d.options.map((v, i) => (i === idx ? e.target.value : v)),
                }))
              }
              placeholder={`Phương án ${idx + 1}`}
            />
            {draft.options.length > 2 && (
              <button
                type="button"
                aria-label="Xoá phương án"
                onClick={() =>
                  setDraft((d) => ({ ...d, options: d.options.filter((_, i) => i !== idx) }))
                }
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-destructive"
              >
                <X size={14} />
              </button>
            )}
          </div>
        ))}
        {errors.options && (
          <p role="alert" className="text-[11px] font-medium text-destructive">{errors.options}</p>
        )}
      </div>
    </ModalShell>
  );
}
