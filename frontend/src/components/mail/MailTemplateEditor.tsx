"use client";

import { RotateCcw, Save } from "lucide-react";
import type { EmailTemplateItem, UpdateEmailTemplateInput } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Textarea } from "@/components/ui/input";

interface MailTemplateEditorProps {
  template: EmailTemplateItem;
  draft: UpdateEmailTemplateInput;
  canEdit: boolean;
  isDirty: boolean;
  saving: boolean;
  resetting: boolean;
  onChange: (next: UpdateEmailTemplateInput) => void;
  onSave: () => void;
  onReset: () => void;
}

export function MailTemplateEditor({
  template,
  draft,
  canEdit,
  isDirty,
  saving,
  resetting,
  onChange,
  onSave,
  onReset,
}: MailTemplateEditorProps) {
  const appendVariableToBody = (varKey: string) => {
    const token = `{{${varKey}}}`;
    const current = draft.bodyTemplate ?? "";
    const sep = current.endsWith(" ") || current.endsWith("\n") || !current ? "" : " ";
    onChange({ ...draft, bodyTemplate: `${current}${sep}${token}` });
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-bold text-slate-900">{template.displayName}</h4>
            <Badge tone={template.customized ? "primary" : "neutral"}>
              {template.customized ? "Đã tùy biến" : "Đang dùng mẫu gốc"}
            </Badge>
            <Badge tone="pending" dot={false}>
              Layout: {template.layoutVariant}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{template.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800">
            <input
              type="checkbox"
              className="size-3.5 accent-primary"
              disabled={!canEdit || template.sensitive}
              checked={draft.enabled}
              onChange={(e) => onChange({ ...draft, enabled: e.target.checked })}
            />
            {draft.enabled ? "Bật gửi mẫu này" : "Đã tắt"}
          </label>

          {canEdit && template.customized && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8"
              disabled={resetting}
              onClick={onReset}
            >
              <RotateCcw size={12} />
              Khôi phục gốc
            </Button>
          )}

          {canEdit && (
            <Button
              type="button"
              size="sm"
              className="h-8"
              disabled={!isDirty || saving}
              onClick={onSave}
            >
              <Save size={13} />
              {saving ? "Đang lưu…" : "Lưu mẫu"}
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-3.5 p-4">
        {template.variables.length > 0 && (
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5">
            <p className="mb-1.5 text-[11px] font-semibold text-slate-700">
              Biến động hỗ trợ (bấm để chèn nhanh vào nội dung):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {template.variables.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => appendVariableToBody(v.key)}
                  title={`${v.label} (VD: ${v.sampleValue})`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 transition-colors hover:border-primary/40 hover:bg-rose-50/50 hover:text-primary disabled:opacity-60"
                >
                  <span>{`{{${v.key}}}`}</span>
                  <span className="font-sans text-[10px] text-slate-400">· {v.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <FormField label="Tiêu đề email (Subject)">
          <Input
            maxLength={255}
            disabled={!canEdit}
            value={draft.subjectTemplate}
            onChange={(e) => onChange({ ...draft, subjectTemplate: e.target.value })}
            className="h-9"
          />
        </FormField>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Nhãn phân loại (Badge góc phải)">
            <Input
              maxLength={80}
              disabled={!canEdit}
              value={draft.badgeLabel ?? ""}
              onChange={(e) => onChange({ ...draft, badgeLabel: e.target.value })}
              className="h-9"
            />
          </FormField>
          <FormField label="Lời chào mở đầu">
            <Input
              maxLength={200}
              disabled={!canEdit}
              value={draft.greetingTemplate ?? ""}
              onChange={(e) => onChange({ ...draft, greetingTemplate: e.target.value })}
              placeholder="Xin chào {{fullName}},"
              className="h-9"
            />
          </FormField>
        </div>

        <FormField label="Tiêu đề chính trong khung thư (Heading)">
          <Input
            maxLength={200}
            disabled={!canEdit}
            value={draft.headingTemplate}
            onChange={(e) => onChange({ ...draft, headingTemplate: e.target.value })}
            className="h-9"
          />
        </FormField>

        <FormField label="Nội dung chính">
          <Textarea
            rows={5}
            maxLength={8000}
            disabled={!canEdit}
            value={draft.bodyTemplate}
            onChange={(e) => onChange({ ...draft, bodyTemplate: e.target.value })}
          />
        </FormField>

        {!template.sensitive && (
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Nhãn nút hành động (CTA)">
              <Input
                maxLength={80}
                disabled={!canEdit}
                value={draft.ctaLabel ?? ""}
                onChange={(e) => onChange({ ...draft, ctaLabel: e.target.value })}
                placeholder="VD: Xem chi tiết sự kiện"
                className="h-9"
              />
            </FormField>
            <FormField label="Đường dẫn nút CTA">
              <Input
                maxLength={500}
                disabled={!canEdit}
                value={draft.ctaUrlTemplate ?? ""}
                onChange={(e) => onChange({ ...draft, ctaUrlTemplate: e.target.value })}
                placeholder="{{actionUrl}}"
                className="h-9"
              />
            </FormField>
          </div>
        )}

        <FormField label="Ghi chú chân thư (Footer)">
          <Input
            maxLength={400}
            disabled={!canEdit}
            value={draft.footerNote ?? ""}
            onChange={(e) => onChange({ ...draft, footerNote: e.target.value })}
            className="h-9"
          />
        </FormField>
      </div>
    </div>
  );
}
