"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { describeError } from "@/components/shared/ListPage";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export function ExportReportMenu({
  onExport,
  disabled = false,
}: {
  onExport: (mode: "csv" | "pdf") => Promise<number> | number;
  disabled?: boolean;
  compact?: boolean;
}) {
  const [busyMode, setBusyMode] = useState<"csv" | "pdf" | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; right: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open]);

  const toggle = () => {
    if (disabled || busyMode) return;
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      setCoords({
        top: Math.min(rect.bottom + 6, window.innerHeight - 100),
        right: Math.max(8, window.innerWidth - rect.right),
      });
    }
    setOpen(true);
  };

  const run = async (mode: "csv" | "pdf") => {
    if (busyMode || disabled) return;
    setOpen(false);
    setBusyMode(mode);
    try {
      const count = await onExport(mode);
      toast.success(
        mode === "csv"
          ? `Đã xuất ${count} dòng ra tệp Excel (.csv).`
          : `Đã mở bản in / lưu PDF cho ${count} dòng dữ liệu.`,
      );
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || busyMode !== null}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Xuất báo cáo (Excel / PDF)"
        title="Xuất báo cáo (Excel / PDF)"
        onClick={toggle}
        className={cn(
          "inline-flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-50",
          open
            ? "border-primary/45 bg-primary/8 text-primary"
            : "border-border bg-card text-foreground/80 hover:border-primary/35 hover:bg-secondary/60 hover:text-primary",
        )}
      >
        {busyMode ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ top: coords.top, right: coords.right }}
            className="fade-in fixed z-[90] w-44 rounded-xl border border-border bg-card p-1.5 shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => void run("csv")}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-primary/8 hover:text-primary"
            >
              <FileSpreadsheet size={14} className="shrink-0" />
              <span>Xuất Excel (.csv)</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => void run("pdf")}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-primary/8 hover:text-primary"
            >
              <FileText size={14} className="shrink-0" />
              <span>Báo cáo PDF</span>
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
