"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

export type SidebarFlyoutTip = {
  groupId?: string;
  label: string;
  subtitle?: string;
  items?: { href: string; label: string; badge: number; active: boolean }[];
  top: number;
  left: number;
};

export function SidebarFlyout({
  tip,
  onKeep,
  onHide,
  onNavigate,
}: {
  tip: SidebarFlyoutTip | null;
  onKeep: () => void;
  onHide: () => void;
  onNavigate: () => void;
}) {
  if (!tip) return null;

  if (!tip.items) {
    return (
      <div
        role="tooltip"
        style={{ top: tip.top, left: tip.left }}
        className="pointer-events-none fixed z-[60] -translate-y-1/2 whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1.5 text-xs font-medium text-background shadow-lg"
      >
        <span>{tip.label}</span>
        {tip.subtitle && (
          <span className="ml-1.5 font-normal opacity-75">· {tip.subtitle}</span>
        )}
      </div>
    );
  }

  return (
    <div
      style={{ top: tip.top, left: tip.left }}
      onMouseEnter={onKeep}
      onMouseLeave={onHide}
      onFocus={onKeep}
      onBlur={onHide}
      className="fade-in fixed z-[60] min-w-52 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl"
    >
      <span aria-hidden className="absolute inset-y-0 -left-3 w-3" />
      <div className="mb-1 border-b border-border/60 px-2.5 pb-1.5 pt-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {tip.label}
        </p>
      </div>
      <ul className="space-y-0.5">
        {tip.items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center justify-between gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs transition-colors",
                item.active
                  ? "bg-primary/10 font-semibold text-primary"
                  : "font-medium text-foreground/85 hover:bg-sidebar-accent hover:text-foreground",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    item.active ? "bg-primary" : "bg-muted-foreground/40",
                  )}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge > 0 && (
                <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground">
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
