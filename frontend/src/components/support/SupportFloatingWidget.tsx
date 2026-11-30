"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bug, ExternalLink, Headphones, LifeBuoy, Mail, X } from "lucide-react";
import { usePublicSystemStatus } from "@/components/layout/SystemGlobalBanner";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import { SupportTicketDialog } from "./SupportTicketDialog";
import { sanitizeExternalSupportHref } from "./support-utils";

export function SupportFloatingWidget({
  authenticated,
  placement = "home",
  onRequestLogin,
}: {
  authenticated: boolean;
  placement?: "home" | "workspace";
  onRequestLogin?: () => void;
}) {
  const pathname = usePathname();
  const status = usePublicSystemStatus();
  const [open, setOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const safeChannelHref = sanitizeExternalSupportHref(status.data?.supportChannelUrl);
  const channelLabel = status.data?.supportChannelLabel?.trim() || "Kênh hỗ trợ VJU ClubHub";
  const contactEmail = status.data?.supportContactEmail?.trim() || null;

  if (placement === "workspace" && (pathname === "/support" || pathname.startsWith("/support/"))) {
    return null;
  }

  const positionClass =
    placement === "workspace"
      ? "fixed bottom-4 right-4 z-30 flex flex-col items-end lg:bottom-[72px]"
      : "fixed bottom-5 right-5 z-40 flex flex-col items-end";

  return (
    <>
      <div ref={containerRef} className={positionClass} data-ui="support-floating-widget">
        {open && (
          <div
            role="dialog"
            aria-label="Hỗ trợ & Báo lỗi"
            data-ui="support-floating-popover"
            className="mb-2.5 w-72 overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
          >
            <div className="relative flex items-center justify-between overflow-hidden border-b border-border bg-secondary/40 px-4 py-3">
              <VjuButtonOrnament variant="header" />
              <div className="relative z-10 flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground shadow-2xs ring-1 ring-inset ring-white/25">
                  <Headphones size={14} />
                </span>
                <div>
                  <p className="text-xs font-bold text-foreground">Hỗ trợ &amp; Báo lỗi</p>
                  <p className="text-[11px] text-muted-foreground">Liên hệ đội ngũ VJU ClubHub</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setOpen(false)}
                className="relative z-10 grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X size={14} />
              </button>
            </div>

            <div className="space-y-1.5 p-2.5">
              {safeChannelHref ? (
                <a
                  href={safeChannelHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-ui="support-channel-link"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-primary/20 bg-accent px-3 py-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Headphones size={14} className="shrink-0" />
                    <span className="truncate">{channelLabel}</span>
                  </span>
                  <ExternalLink size={13} className="shrink-0" />
                </a>
              ) : (
                <div className="rounded-xl border border-border/70 bg-secondary/40 px-3 py-2 text-[11.5px] text-muted-foreground">
                  Kênh hỗ trợ trực tiếp đang được quản trị viên cập nhật trong Cài đặt hệ thống.
                </div>
              )}

              {contactEmail && (
                <a
                  href={`mailto:${contactEmail}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <Mail size={14} className="shrink-0 text-primary" />
                  <span className="truncate" data-no-i18n="true">{contactEmail}</span>
                </a>
              )}

              <button
                type="button"
                data-ui="support-report-bug-btn"
                onClick={() => {
                  setOpen(false);
                  if (authenticated) {
                    setDialogOpen(true);
                  } else {
                    onRequestLogin?.();
                  }
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-foreground transition-colors hover:bg-muted"
              >
                <Bug size={14} className="shrink-0 text-primary" />
                <span>{authenticated ? "Gửi báo lỗi / Góp ý ngay" : "Đăng nhập để gửi báo lỗi"}</span>
              </button>

              {authenticated && (
                <Link
                  href="/support"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <LifeBuoy size={14} className="shrink-0 text-primary" />
                  <span>Trung tâm hỗ trợ &amp; phiếu của tôi</span>
                </Link>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          data-ui="support-floating-trigger"
          aria-expanded={open}
          aria-label="Mở kênh hỗ trợ và báo lỗi"
          title="Hỗ trợ & Báo lỗi"
          onClick={() => setOpen((prev) => !prev)}
          className={
            placement === "workspace"
              ? "group relative grid size-11 place-items-center overflow-hidden rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 ring-1 ring-inset ring-white/25 transition-all hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-xl hover:shadow-primary/30"
              : "group relative inline-flex h-11 items-center gap-2 overflow-hidden rounded-full bg-primary px-4.5 text-xs font-bold text-primary-foreground shadow-lg shadow-primary/25 ring-1 ring-inset ring-white/25 transition-all hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-xl hover:shadow-primary/30"
          }
        >
          <VjuButtonOrnament variant={placement === "workspace" ? "circle" : "pill"} />
          <Headphones size={17} className="relative z-10 text-primary-foreground" />
          {placement === "home" && <span className="relative z-10 hidden sm:inline">Hỗ trợ</span>}
        </button>
      </div>

      <SupportTicketDialog
        open={dialogOpen}
        defaultPagePath={pathname}
        onClose={() => setDialogOpen(false)}
      />
    </>
  );
}
