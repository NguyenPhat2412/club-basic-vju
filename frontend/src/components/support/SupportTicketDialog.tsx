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
  const [clientError, setClientError] = useState("");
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
    setClientError("");
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    if (cleanTitle.length < 5 || cleanTitle.length > 160) {
      setClientError("Tiêu đề cần từ 5 đến 160 ký tự.");
      return;
    }
    if (cleanDesc.length < 10 || cleanDesc.length > 3000) {
      setClientError("Mô tả chi tiết cần từ 10 đến 3000 ký tự.");
      return;
    }
    if (pagePath.trim() && !sanitizeInternalPagePath(pagePath)) {
      setClientError("Đường dẫn trang chỉ chấp nhận đường dẫn nội bộ bắt đầu bằng / (ví dụ: /events).");
      return;
    }
    submitMutation.mutate();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-ticket-dialog-title"
      data-ui="support-ticket-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-accent text-primary">
              <Bug size={16} />
            </span>
            <div>
              <h2 id="support-ticket-dialog-title" className="text-sm font-bold text-foreground">
                Gửi báo lỗi & Yêu cầu hỗ trợ
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Phiếu sẽ chuyển trực tiếp tới quản trị viên hệ thống để theo dõi xử lý.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>

        {createdTicket ? (
          <div className="space-y-4 p-6 text-center">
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
                . Bạn có thể theo dõi phản hồi tại mục Hỗ trợ &amp; Báo lỗi.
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
          <form onSubmit={handleSubmit} noValidate className="space-y-3.5 p-5">
            {clientError && <Notice tone="error">{clientError}</Notice>}
            {submitMutation.isError && <Notice tone="error">{describeError(submitMutation.error)}</Notice>}

            <FormField label="Tiêu đề vấn đề" required>
              <Input
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Không thể nộp đơn đăng ký sự kiện trên điện thoại"
              />
            </FormField>

            <div className="grid gap-3 sm:grid-cols-2">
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

            <FormField label="Đường dẫn trang gặp lỗi (tự động ghi nhận)">
              <Input
                maxLength={300}
                value={pagePath}
                onChange={(e) => setPagePath(e.target.value)}
                placeholder="/home hoặc /events"
              />
            </FormField>

            <FormField label="Mô tả chi tiết lỗi / góp ý" required>
              <Textarea
                rows={4}
                maxLength={3000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả bước thao tác, lỗi hiển thị hoặc mong muốn hỗ trợ…"
              />
            </FormField>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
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
