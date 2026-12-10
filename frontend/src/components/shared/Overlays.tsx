"use client";
import { FormEvent, ReactNode, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const escapeStack: Array<() => void> = [];

function useOverlayBehavior(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const entry = () => closeRef.current();
    escapeStack.push(entry);
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && escapeStack[escapeStack.length - 1] === entry) {
        e.stopPropagation();
        entry();
      }
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      const idx = escapeStack.lastIndexOf(entry);
      if (idx >= 0) escapeStack.splice(idx, 1);
      previousFocus?.focus?.();
    };
  }, [open]);
}

const sizes = { sm: "sm:max-w-[440px]", md: "sm:max-w-[540px]", lg: "sm:max-w-[680px]" } as const;

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: ReactNode;
  size?: keyof typeof sizes;
  children: ReactNode;
  onSubmit?: () => void;
  submitLabel?: string;
  submitLoading?: boolean;
  submitDanger?: boolean;
  submitDisabled?: boolean;
};

export function ModalShell({
  open,
  onClose,
  title,
  icon,
  size = "md",
  children,
  onSubmit,
  submitLabel = "Lưu",
  submitLoading,
  submitDanger,
  submitDisabled,
}: ModalProps) {
  useOverlayBehavior(open, onClose);
  if (!open) return null;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center overflow-x-hidden bg-black/45 backdrop-blur-[1px] fade-in sm:items-stretch sm:justify-end"
      onMouseDown={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        noValidate
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
        className={cn(
          "flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-card shadow-2xl sm:h-full sm:max-h-none sm:rounded-none sm:slide-in-right",
          sizes[size],
        )}
      >
        <div aria-hidden="true" className="vju-seigaiha-bar relative h-1.5 w-full shrink-0" />
        <div className="flex min-h-14 items-center justify-between gap-3 border-b border-border/50 px-5 py-4 sm:px-6">
          <h3 className="flex min-w-0 items-center gap-2.5 text-[15px] font-bold text-foreground">
            {icon && (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4">
                {icon}
              </span>
            )}
            <span className="truncate">{title}</span>
          </h3>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="grid content-start gap-4">{children}</div>
        </div>
        {onSubmit && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-border/50 bg-card px-5 py-3 sm:px-6">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Huỷ
            </Button>
            <Button
              type="submit"
              size="sm"
              variant={submitDanger ? "destructive" : "default"}
              disabled={submitLoading || submitDisabled}
            >
              {submitLoading ? "Đang xử lý…" : submitLabel}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}

export function EntityDrawer({
  open,
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useOverlayBehavior(open, onClose);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end overflow-x-hidden bg-black/45 backdrop-blur-[1px]"
      onMouseDown={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-full flex-col overflow-hidden bg-card shadow-2xl sm:max-w-xl md:max-w-2xl slide-in-right"
      >
        <div aria-hidden="true" className="vju-seigaiha-bar relative h-1.5 w-full shrink-0" />
        <div className="flex min-h-14 items-center justify-between gap-3 border-b border-border/50 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4">
                {icon}
              </span>
            )}
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-bold">{title}</h3>
              {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-border/50 px-5 py-3 sm:px-6">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
}

export function DetailList({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-[140px_1fr]">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Section({
  title,
  icon,
  children,
  className,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mt-5 grid gap-3 border-t border-border/50 pt-4", className)}>
      <h4 className="flex items-center gap-2 text-sm font-bold">
        {icon && <span className="text-primary [&_svg]:size-4">{icon}</span>}
        {title}
      </h4>
      {children}
    </section>
  );
}
