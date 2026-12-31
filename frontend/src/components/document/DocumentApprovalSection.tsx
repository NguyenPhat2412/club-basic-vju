"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardCheck, Send, XCircle } from "lucide-react";
import type { DocumentApprovalStatus, DocumentItem } from "@/lib/api";
import { Section } from "@/components/shared/Overlays";
import { Badge, Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";

export function approvalMeta(status?: DocumentApprovalStatus): { label: string; tone: Tone } {
  switch (status) {
    case "APPROVED":
      return { label: "Đã duyệt", tone: "success" };
    case "PENDING_APPROVAL":
      return { label: "Chờ duyệt", tone: "pending" };
    case "REVISION_REQUESTED":
      return { label: "Yêu cầu sửa", tone: "danger" };
    case "DRAFT":
    default:
      return { label: "Bản nháp", tone: "neutral" };
  }
}

export function DocumentApprovalBadge({ status }: { status?: DocumentApprovalStatus }) {
  const meta = approvalMeta(status);
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function DocumentApprovalSection({
  doc,
  busy,
  canSubmit,
  canReview,
  isSelfOwner,
  isSystemAdmin,
  onSubmitApproval,
  onReview,
}: {
  doc: DocumentItem;
  busy: boolean;
  canSubmit: boolean;
  canReview: boolean;
  isSelfOwner: boolean;
  isSystemAdmin: boolean;
  onSubmitApproval: (doc: DocumentItem) => void;
  onReview: (doc: DocumentItem, payload: { approved: boolean; documentNumber?: string; reviewNote?: string }) => void;
}) {
  const [docNumber, setDocNumber] = useState(doc.documentNumber ?? "");
  const [reviewNote, setReviewNote] = useState("");
  const status = doc.approvalStatus ?? "DRAFT";
  const allowSubmit = canSubmit && (status === "DRAFT" || status === "REVISION_REQUESTED");
  const allowReview = canReview && status === "PENDING_APPROVAL" && (!isSelfOwner || isSystemAdmin);

  return (
    <Section title="Trình ký & Phê duyệt văn bản" icon={<ClipboardCheck />}>
      <div className="grid gap-2 rounded-lg border border-border bg-secondary/20 p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <DocumentApprovalBadge status={status} />
          {doc.documentNumber && (
            <span className="font-mono text-[11px] font-semibold text-foreground">
              Số hiệu: {doc.documentNumber}
            </span>
          )}
        </div>
        {doc.approvedAt && (
          <p className="text-[11px] text-muted-foreground">
            Phê duyệt lúc: {formatDateTime(doc.approvedAt)}
          </p>
        )}
        {doc.reviewNote && (
          <p className="rounded-md border border-border/80 bg-card px-2.5 py-1.5 text-[11px] text-foreground">
            <b>Ghi chú duyệt:</b> {doc.reviewNote}
          </p>
        )}

        {allowSubmit && (
          <Button
            type="button"
            size="sm"
            className="mt-1 justify-self-start"
            disabled={busy}
            onClick={() => onSubmitApproval(doc)}
          >
            <Send size={13} /> {status === "REVISION_REQUESTED" ? "Gửi duyệt lại" : "Trình ký / Gửi duyệt"}
          </Button>
        )}

        {status === "PENDING_APPROVAL" && canReview && isSelfOwner && !isSystemAdmin && (
          <p className="text-[11px] text-muted-foreground">
            Quy tắc chống tự duyệt: người tải tài liệu không thể tự phê duyệt văn bản của chính mình.
          </p>
        )}

        {allowReview && (
          <div className="mt-1 grid gap-2 border-t border-border/70 pt-2">
            <FormField label="Số hiệu văn bản khi ban hành" hint="Ví dụ: 12/KH-ĐTN">
              <Input
                value={docNumber}
                maxLength={64}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder="12/KH-ĐTN"
              />
            </FormField>
            <FormField label="Ghi chú duyệt / Lý do yêu cầu chỉnh sửa">
              <Input
                value={reviewNote}
                maxLength={1000}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Nhập ghi chú (bắt buộc nếu yêu cầu sửa)"
              />
            </FormField>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  onReview(doc, {
                    approved: true,
                    documentNumber: docNumber.trim() || undefined,
                    reviewNote: reviewNote.trim() || undefined,
                  })
                }
              >
                <CheckCircle2 size={13} /> Phê duyệt văn bản
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={busy || !reviewNote.trim()}
                onClick={() =>
                  onReview(doc, {
                    approved: false,
                    reviewNote: reviewNote.trim(),
                  })
                }
              >
                <XCircle size={13} /> Yêu cầu sửa
              </Button>
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}
