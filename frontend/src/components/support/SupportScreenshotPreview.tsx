"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Image as ImageIcon, Maximize2, X } from "lucide-react";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import type { SupportTicketItem } from "@/types";

export function SupportScreenshotPreview({ ticket }: { ticket: SupportTicketItem }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const blobQuery = useQuery({
    queryKey: qk.supportTicketScreenshot(ticket.id),
    queryFn: () => apiModel.getSupportTicketScreenshotBlob(ticket.id),
    enabled: Boolean(ticket.hasScreenshot),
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

  if (!ticket.hasScreenshot) return null;

  return (
    <div className="mt-2.5">
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
        <ImageIcon size={12} className="text-primary" />
        <span>Ảnh chụp đính kèm</span>
        {ticket.screenshotFileName && (
          <span className="truncate font-normal text-muted-foreground" data-no-i18n="true">
            ({ticket.screenshotFileName})
          </span>
        )}
      </p>

      {blobQuery.isPending ? (
        <div className="h-24 w-40 animate-pulse rounded-lg border border-border bg-secondary" />
      ) : objectUrl ? (
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="group relative inline-block overflow-hidden rounded-lg border border-border bg-secondary/40 transition-colors hover:border-primary/50"
          title="Nhấn để phóng to ảnh"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={objectUrl}
            alt={ticket.screenshotFileName || "Ảnh chụp lỗi"}
            className="max-h-36 max-w-full object-contain"
          />
          <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-md bg-black/60 text-white opacity-80 transition-opacity group-hover:opacity-100">
            <Maximize2 size={12} />
          </span>
        </button>
      ) : (
        <p className="text-[11px] text-muted-foreground">Không thể tải ảnh đính kèm.</p>
      )}

      {lightboxOpen && objectUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh chụp lỗi"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            aria-label="Đóng xem ảnh"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X size={18} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={objectUrl}
            alt={ticket.screenshotFileName || "Ảnh chụp lỗi"}
            className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
