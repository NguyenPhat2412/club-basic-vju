"use client";

import { FormEvent, useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bug, CheckCircle2, Send, X } from "lucide-react";
import { apiModel, describeError } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { Notice } from "@/components/shared/States";
import type { SupportTicketCategory, SupportTicketItem, SupportTicketSeverity } from "@/types";
import {
  sanitizeInternalPagePath,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_SEVERITY_LABELS,
} from "./support-utils";

export function SupportTicketDialog({
  open,
  defaultPagePath,
  onClose,
  onCreated,
}: {
  open: boolean;
  defaultPagePath?: string | null;
  onClose: () => void;
  onCreated?: (ticket: SupportTicketItem) => void;
}) {
  if (!open) return null;
  return (
    <SupportTicketDialogBody
      key={defaultPagePath ?? "default"}
      defaultPagePath={defaultPagePath}
      onClose={onClose}
      onCreated={onCreated}
    />
  );
}

function SupportTicketDialogBody({
  defaultPagePath,
  onClose,
  onCreated,
}: {
  defaultPagePath?: string | null;
  onClose: () => void;
  onCreated?: (ticket: SupportTicketItem) => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<SupportTicketCategory>("BUG");
  const [severity, setSeverity] = useState<SupportTicketSeverity>("MEDIUM");
  const [pagePath, setPagePath] = useState(() => sanitizeInternalPagePath(defaultPagePath) ?? "");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; description?: string; pagePath?: string }>({});
  const [createdTicket, setCreatedTicket] = useState<SupportTicketItem | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submitMutation = useMutation({
    mutationFn: () =>
      apiModel.createSupportTicket({
        title: title.trim(),
        description: description.trim(),
        category,
        severity,
        pagePath: pagePath.trim() ? pagePath.trim() : null,
      }),
    onSuccess: (ticket) => {
      setCreatedTicket(ticket);
      setTitle("");
      setDescription("");
      queryClient.invalidateQueries({ queryKey: qk.mySupportTickets() });
      queryClient.invalidateQueries({ queryKey: qk.adminSupportTickets() });
      onCreated?.(ticket);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const nextErrors: { title?: string; description?: string; pagePath?: string } = {};
    if (cleanTitle.length < 5 || cleanTitle.length > 160) {
      nextErrors.title = "Tiêu đề cần từ 5 đến 160 ký tự.";
    }
    if (cleanDesc.length < 10 || cleanDesc.length > 3000) {
      nextErrors.description = "Mô tả chi tiết cần từ 10 đến 3000 ký tự.";
    }
    if (pagePath.trim() && !sanitizeInternalPagePath(pagePath)) {
      nextErrors.pagePath = "Đường dẫn trang chỉ chấp nhận đường dẫn nội bộ bắt đầu bằng / (VD: /events).";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    submitMutation.mutate();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end overflow-x-hidden bg-black/45 backdrop-blur-[1px] fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-ticket-dialog-title"
      data-ui="support-ticket-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-[500px] flex-col overflow-hidden bg-card shadow-2xl slide-in-right">
        <div aria-hidden="true" className="vju-seigaiha-bar relative h-1.5 w-full shrink-0" />
        <div className="flex min-h-15 items-center justify-between border-b border-border/50 px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
              <Bug size={16} />
            </span>
            <h2 id="support-ticket-dialog-title" className="text-[15px] font-bold text-foreground">
              Gửi báo lỗi & Yêu cầu hỗ trợ
            </h2>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>

        {createdTicket ? (
          <div className="flex flex-1 flex-col items-center justify-center space-y-4 p-6 text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-full bg-accent text-primary">
              <CheckCircle2 size={24} />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-foreground">Đã gửi báo lỗi thành công</h3>
              <p className="text-xs text-muted-foreground">
                Mã phiếu của bạn là{" "}
                <code className="rounded bg-secondary px-1.5 py-0.5 font-mono font-bold text-primary">
                  {createdTicket.ticketCode}
                </code>
              </p>
            </div>
            <div className="flex justify-center gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setCreatedTicket(null)}>
                Gửi phiếu khác
              </Button>
              <Button type="button" size="sm" onClick={onClose}>
                Đóng
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              <div className="grid content-start gap-4">
                {submitMutation.isError && <Notice tone="error">{describeError(submitMutation.error)}</Notice>}

                <FormField label="Tiêu đề vấn đề" required error={fieldErrors.title}>
                  <Input
                    maxLength={160}
                    value={title}
                    onChange={(e) => { setTitle(e.target.value); if (fieldErrors.title) setFieldErrors((p) => ({ ...p, title: undefined })); }}
                    placeholder="Ví dụ: Không thể nộp đơn đăng ký sự kiện trên điện thoại"
                  />
                </FormField>

                <div className="grid items-start gap-4 sm:grid-cols-2">
                  <FormField label="Phân loại">
                    <Select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                    >
                      {(Object.keys(SUPPORT_CATEGORY_LABELS) as SupportTicketCategory[]).map((k) => (
                        <option key={k} value={k}>
                          {SUPPORT_CATEGORY_LABELS[k]}
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <FormField label="Mức độ ảnh hưởng">
                    <Select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value as SupportTicketSeverity)}
                    >
                      {(Object.keys(SUPPORT_SEVERITY_LABELS) as SupportTicketSeverity[]).map((k) => (
                        <option key={k} value={k}>
                          {SUPPORT_SEVERITY_LABELS[k]}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                </div>

                <FormField label="Đường dẫn trang gặp lỗi" error={fieldErrors.pagePath}>
                  <Input
                    maxLength={300}
                    value={pagePath}
                    onChange={(e) => { setPagePath(e.target.value); if (fieldErrors.pagePath) setFieldErrors((p) => ({ ...p, pagePath: undefined })); }}
                    placeholder="/home hoặc /events"
                  />
                </FormField>

                <FormField label="Mô tả chi tiết lỗi / góp ý" required error={fieldErrors.description}>
                  <Textarea
                    rows={5}
                    maxLength={3000}
                    value={description}
                    onChange={(e) => { setDescription(e.target.value); if (fieldErrors.description) setFieldErrors((p) => ({ ...p, description: undefined })); }}
                    placeholder="Mô tả bước thao tác, lỗi hiển thị hoặc mong muốn hỗ trợ…"
                  />
                </FormField>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border/50 px-5 py-3.5 sm:px-6">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Huỷ
              </Button>
              <Button type="submit" size="sm" disabled={submitMutation.isPending}>
                <Send size={13} />
                {submitMutation.isPending ? "Đang gửi…" : "Gửi báo lỗi"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
