"use client";

import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { financePollApi } from "@/api/club/finance-poll.api";
import { qk } from "@/lib/api/query-keys";
import type { ClubFinanceTransaction } from "@/types/club/finance-poll.types";

export function FinanceReceiptLightbox({
  clubId,
  tx,
  onClose,
}: {
  clubId: string;
  tx: ClubFinanceTransaction | null;
  onClose: () => void;
}) {
  const blobQuery = useQuery({
    queryKey: qk.clubFinanceReceipt(clubId, tx?.id ?? ""),
    queryFn: () => financePollApi.getClubFinanceReceiptBlob(clubId, tx!.id),
    enabled: Boolean(tx?.id && tx.hasReceiptFile),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const objectUrl = useMemo(
    () => (blobQuery.data ? URL.createObjectURL(blobQuery.data) : null),
    [blobQuery.data],
  );

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  useEffect(() => {
    if (!tx) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tx, onClose]);

  if (!tx) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh chứng từ thu chi"
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div className="mb-3 flex w-full max-w-3xl items-center justify-between text-white" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{tx.title}</p>
          {tx.receiptFileName && (
            <p className="truncate text-xs text-white/75" data-no-i18n="true">{tx.receiptFileName}</p>
          )}
        </div>
        <button
          type="button"
          aria-label="Đóng xem ảnh"
          onClick={onClose}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
        >
          <X size={18} />
        </button>
      </div>

      {blobQuery.isPending ? (
        <div className="h-64 w-80 animate-pulse rounded-xl bg-white/15" />
      ) : objectUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={objectUrl}
          alt={tx.receiptFileName || tx.title}
          className="max-h-[82vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <p className="rounded-lg bg-card px-4 py-3 text-xs text-foreground">Không thể tải ảnh chứng từ.</p>
      )}
    </div>
  );
}
