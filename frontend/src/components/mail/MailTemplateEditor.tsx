"use client";

import { RotateCcw, Save } from "lucide-react";
import type { EmailTemplateItem, UpdateEmailTemplateInput } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";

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
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h4 className="truncate text-sm font-bold text-foreground" title={template.description}>
            {template.displayName}
          </h4>
          {template.customized && <Badge tone="primary" dot={false}>Đã tùy biến</Badge>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-foreground"
            title={draft.enabled ? "Đang bật gửi mẫu email này" : "Đang tắt gửi mẫu email này"}
          >
            <input
              type="checkbox"
              className="size-3.5 accent-primary"
              disabled={!canEdit || template.sensitive}
              checked={draft.enabled}
              onChange={(e) => onChange({ ...draft, enabled: e.target.checked })}
            />
            {draft.enabled ? "Bật" : "Tắt"}
          </label>

          {canEdit && template.customized && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              title="Khôi phục mẫu gốc"
              aria-label="Khôi phục gốc"
              className="size-8 p-0"
              disabled={resetting}
              onClick={onReset}
            >
              <RotateCcw size={13} />
            </Button>
          )}

          {canEdit && (
            <Button
              type="button"
              size="sm"
              className="h-8 px-2.5 text-xs font-bold"
              disabled={!isDirty || saving}
              onClick={onSave}
            >
              <Save size={13} />
              {saving ? "Đang lưu…" : "Lưu"}
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-3.5 p-4">
        {template.variables.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2">
            <span className="text-xs font-medium text-muted-foreground">
              Chèn nhanh biến động ({template.variables.length} biến)
            </span>
            <Select
              aria-label="Chèn biến động vào nội dung email"
              value=""
              disabled={!canEdit}
              onChange={(e) => {
                if (e.target.value) appendVariableToBody(e.target.value);
              }}
              className="h-8 w-full bg-card text-xs sm:w-64"
            >
              <option value="">+ Chọn biến để chèn vào nội dung…</option>
              {template.variables.map((v) => (
                <option key={v.key} value={v.key}>
                  {v.label} ({`{{${v.key}}}`})
                </option>
              ))}
            </Select>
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
