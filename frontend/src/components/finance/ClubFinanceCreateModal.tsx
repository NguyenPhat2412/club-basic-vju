"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ImagePlus, Trash2, Wallet } from "lucide-react";
import { financePollApi } from "@/api/club/finance-poll.api";
import { describeError } from "@/components/shared/ListPage";
import { ModalShell } from "@/components/shared/Overlays";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { validateSupportScreenshotFile } from "@/components/support/support-screenshot";
import { safeExternalHref } from "@/lib/utils";
import {
  FINANCE_CATEGORY_LABELS,
  FinanceTransactionStatus,
  FinanceTransactionType,
} from "@/types/club/finance-poll.types";

type Draft = {
  txType: FinanceTransactionType;
  category: string;
  title: string;
  amountVnd: string;
  eventId: string;
  occurredAt: string;
  status: FinanceTransactionStatus;
  receiptUrl: string;
  note: string;
  isCampaignContribution: boolean;
};

const todayDate = () => new Date().toISOString().slice(0, 10);
const EMPTY_DRAFT = (): Draft => ({
  txType: "INCOME",
  category: "MEMBERSHIP_FEE",
  title: "",
  amountVnd: "",
  eventId: "",
  occurredAt: todayDate(),
  status: "APPROVED",
  receiptUrl: "",
  note: "",
  isCampaignContribution: false,
});

export function ClubFinanceCreateModal({
  clubId,
  open,
  events,
  onClose,
  onCreated,
  onError,
}: {
  clubId: string;
  open: boolean;
  events: { id: string; title: string }[];
  onClose: () => void;
  onCreated: () => void;
  onError?: (msg: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const receiptPreviewUrl = useMemo(
    () => (receiptFile ? URL.createObjectURL(receiptFile) : null),
    [receiptFile],
  );
  useEffect(() => () => { if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl); }, [receiptPreviewUrl]);

  const attachReceipt = (file: File | null) => {
    if (!file) return;
    const err = validateSupportScreenshotFile(file);
    if (err) { setReceiptError(err); return; }
    setReceiptError(null);
    setReceiptFile(file);
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      let receiptPayload:
        | { receiptStorageKey: string; receiptFileName: string; receiptContentType: string }
        | undefined;
      if (receiptFile) {
        const uploaded = await financePollApi.uploadClubFinanceReceipt(clubId, receiptFile);
        receiptPayload = {
          receiptStorageKey: uploaded.receiptStorageKey,
          receiptFileName: uploaded.fileName,
          receiptContentType: uploaded.contentType,
        };
      }
      return financePollApi.createClubFinanceTransaction(clubId, {
        txType: draft.txType,
        category: draft.category,
        title: draft.title.trim(),
        amountVnd: Number(draft.amountVnd),
        eventId: draft.eventId || null,
        occurredAt: draft.occurredAt ? new Date(`${draft.occurredAt}T12:00:00`).toISOString() : null,
        status: draft.status,
        receiptUrl: draft.receiptUrl.trim() || null,
        note: draft.note.trim() || null,
        isCampaignContribution: draft.txType === "INCOME" && Boolean(draft.eventId) && draft.isCampaignContribution,
        ...receiptPayload,
      });
    },
    onSuccess: () => {
      setDraft(EMPTY_DRAFT());
      setErrors({});
      setReceiptFile(null);
      setReceiptError(null);
      onCreated();
    },
    onError: (err) => onError?.(describeError(err)),
  });

  const handleClose = () => {
    setDraft(EMPTY_DRAFT());
    setErrors({});
    setReceiptFile(null);
    setReceiptError(null);
    onClose();
  };

  const handleSubmit = () => {
    const next: Partial<Record<keyof Draft, string>> = {};
    if (!draft.title.trim()) next.title = "Nhập tiêu đề giao dịch.";
    const amount = Number(draft.amountVnd);
    if (!Number.isFinite(amount) || amount < 1 || amount > 10_000_000_000) {
      next.amountVnd = "Số tiền phải từ 1 đến 10 tỷ VNĐ.";
    }
    if (draft.receiptUrl.trim() && !safeExternalHref(draft.receiptUrl)) {
      next.receiptUrl = "Link chứng từ phải bắt đầu bằng http:// hoặc https://.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    createMutation.mutate();
  };

  return (
    <ModalShell
      open={open}
      onClose={handleClose}
      title="Ghi nhận thu / chi"
      icon={<Wallet />}
      onSubmit={handleSubmit}
      submitLabel="Lưu giao dịch"
      submitLoading={createMutation.isPending}
    >
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Loại giao dịch" required>
          <Select
            value={draft.txType}
            onChange={(e) => setDraft((d) => ({ ...d, txType: e.target.value as FinanceTransactionType }))}
          >
            <option value="INCOME">Khoản thu (+)</option>
            <option value="EXPENSE">Khoản chi (-)</option>
          </Select>
        </FormField>
        <FormField label="Danh mục" required>
          <Select
            value={draft.category}
            onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
          >
            {Object.entries(FINANCE_CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </Select>
        </FormField>
      </div>

      <FormField label="Tiêu đề" required error={errors.title} counter={{ value: draft.title, max: 200 }}>
        <Input
          maxLength={200}
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          placeholder="VD: Thu quỹ học kỳ I, Chi in ấn sự kiện…"
        />
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="Số tiền (VNĐ)" required error={errors.amountVnd}>
          <Input
            type="number"
            min={1}
            max={10_000_000_000}
            step={1000}
            value={draft.amountVnd}
            onChange={(e) => setDraft((d) => ({ ...d, amountVnd: e.target.value }))}
            placeholder="500000"
          />
        </FormField>
        <FormField label="Ngày phát sinh" required>
          <Input
            type="date"
            value={draft.occurredAt}
            onChange={(e) => setDraft((d) => ({ ...d, occurredAt: e.target.value }))}
          />
        </FormField>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="Trạng thái" required>
          <Select
            value={draft.status}
            onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value as FinanceTransactionStatus }))}
          >
            <option value="APPROVED">Đã duyệt</option>
            <option value="PENDING">Chờ duyệt</option>
          </Select>
        </FormField>
        <FormField label="Sự kiện liên kết" optional>
          <Select
            value={draft.eventId}
            onChange={(e) => setDraft((d) => ({ ...d, eventId: e.target.value }))}
          >
            <option value="">Không gắn sự kiện</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.title}</option>
            ))}
          </Select>
        </FormField>
      </div>

      {draft.txType === "INCOME" && draft.eventId && (
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-foreground">
          <input
            type="checkbox"
            checked={draft.isCampaignContribution}
            onChange={(e) => setDraft((d) => ({ ...d, isCampaignContribution: e.target.checked }))}
            className="size-4 rounded border-border accent-primary"
          />
          <span className="font-medium">Gây quỹ chiến dịch (tự động cộng vào tổng gây quỹ chiến dịch cha của Đoàn)</span>
        </label>
      )}

      <FormField label="Ảnh hoá đơn / chứng từ" optional hint="Tải ảnh PNG, JPG, WEBP hoặc GIF (tối đa 5 MB)." error={receiptError ?? undefined}>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <ImagePlus size={13} /> Chọn ảnh hoá đơn
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                attachReceipt(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
          </div>
          {receiptFile && receiptPreviewUrl && (
            <div className="flex items-center gap-2.5 rounded-xl border border-border bg-secondary/40 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={receiptPreviewUrl} alt={receiptFile.name} className="size-12 shrink-0 rounded-lg border border-border object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground" data-no-i18n="true">{receiptFile.name}</p>
                <p className="text-[11px] text-muted-foreground">{(receiptFile.size / 1024).toFixed(0)} KB</p>
              </div>
              <button
                type="button"
                aria-label="Xoá ảnh hoá đơn"
                onClick={() => setReceiptFile(null)}
                className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>
      </FormField>

      <FormField label="Link chứng từ / hoá đơn" optional error={errors.receiptUrl}>
        <Input
          type="url"
          maxLength={500}
          value={draft.receiptUrl}
          onChange={(e) => setDraft((d) => ({ ...d, receiptUrl: e.target.value }))}
          placeholder="https://…"
        />
      </FormField>

      <FormField label="Ghi chú" optional counter={{ value: draft.note, max: 1000 }}>
        <Textarea
          maxLength={1000}
          className="min-h-20"
          value={draft.note}
          onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
          placeholder="Thông tin bổ sung (nếu có)"
        />
      </FormField>
    </ModalShell>
  );
}
