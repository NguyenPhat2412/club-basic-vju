"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState, type FocusEvent, type MouseEvent } from "react";
import { LayoutDashboard, LogOut, X } from "lucide-react";
import { isNavItemActive, NavSection } from "@/config/navigation";

type NavGroup = NavSection["groups"][number];
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/user/UserAvatar";
import { useI18n } from "@/providers/I18nContext";
import type { NotificationUnreadSummary } from "@/types/notification/notification.types";
import type { User } from "@/types/user/user.types";
import { clearPendingTabClose } from "./WorkspaceTabSpecs";

const DIVIDER_GROUP_IDS = new Set(["grp-sys", "grp-personal", "grp-student-personal"]);

export function SidebarNav({
  isMobile = false,
  onCloseMobile,
  sections,
  pathname,
  currentTab,
  currentTier,
  user,
  mustChangePassword,
  unreadSummary,
  onSignOut,
  onOpenHref,
}: {
  isMobile?: boolean;
  onCloseMobile: () => void;
  sections: NavSection[];
  pathname: string;
  currentTab: string | null;
  currentTier?: string | null;
  user?: User | null;
  mustChangePassword?: boolean;
  unreadSummary?: NotificationUnreadSummary;
  onSignOut: () => void;
  onOpenHref?: (href: string) => void;
}) {
  const { tr } = useI18n();
  const isOverviewActive = pathname === "/dashboard";

  const allGroups = useMemo<NavGroup[]>(
    () => sections.flatMap((section) => section.groups),
    [sections],
  );

  const activeGroupId = useMemo(() => {
    const matched = allGroups.find((g) =>
      g.items.some((item) => isNavItemActive(item, pathname, currentTab, currentTier)),
    );
    return matched?.id ?? allGroups[0]?.id ?? null;
  }, [allGroups, pathname, currentTab, currentTier]);

  const [selectedMobileGroupId, setSelectedMobileGroupId] = useState<string | null>(null);
  const currentMobileGroup =
    allGroups.find((g) => g.id === (selectedMobileGroupId ?? activeGroupId)) ?? allGroups[0] ?? null;

  const badgeCountForHref = (href: string): number => {
    if (href === "/notifications") return unreadSummary?.unreadNotifications ?? 0;
    if (href === "/management?tab=chat") return unreadSummary?.unreadChatMessages ?? 0;
    return 0;
  };

  const resolveItemHref = (href: string): string => {
    if (
      href === "/management?tab=chat" &&
      (unreadSummary?.unreadChatMessages ?? 0) > 0 &&
      unreadSummary?.latestUnreadClubId
    ) {
      const params = new URLSearchParams({ tab: "chat", clubId: unreadSummary.latestUnreadClubId });
      if (unreadSummary.latestUnreadChannelId) params.set("channelId", unreadSummary.latestUnreadChannelId);
      return `/management?${params.toString()}`;
    }
    return href;
  };

  type Tip = {
    groupId?: string;
    label: string;
    items?: { href: string; label: string; active: boolean }[];
    top: number;
    left: number;
  };
  const [tip, setTip] = useState<Tip | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const keepTip = () => window.clearTimeout(closeTimer.current);
  const hideTip = () => {
    keepTip();
    closeTimer.current = window.setTimeout(() => setTip(null), 150);
  };
  const showTip = (label: string, el: HTMLElement, items?: Tip["items"], groupId?: string) => {
    keepTip();
    const r = el.getBoundingClientRect();
    const height = items ? 40 + items.length * 30 : 0;
    setTip({
      groupId,
      label,
      items,
      top: items ? Math.max(8, Math.min(r.top, window.innerHeight - height - 8)) : r.top + r.height / 2,
      left: r.right + 8,
    });
  };

  const handleAnchorCapture = (e: MouseEvent<HTMLElement>) => {
    const anchor = (e.target as HTMLElement).closest("a");
    if (anchor) {
      clearPendingTabClose();
      const href = anchor.getAttribute("href");
      if (href) onOpenHref?.(href);
    }
  };

  const renderRail = (mobileMode: boolean) => (
    <div
      className={cn(
        "flex h-full w-13 shrink-0 flex-col bg-sidebar text-sidebar-foreground",
        mobileMode && "border-r border-sidebar-border",
      )}
    >
      <div className="flex h-11 shrink-0 items-center justify-center border-b border-sidebar-border px-1">
        <Link href="/home" onClick={onCloseMobile} className="flex shrink-0 items-center" aria-label="VJU ClubHub">
          <Image
            src="/images/vju-logo.png"
            alt="Logo Trường Đại học Việt Nhật (VJU)"
            width={30}
            height={30}
            className="size-8 shrink-0 rounded-full bg-white p-0.5 object-contain shadow-xs ring-1 ring-border/70"
          />
        </Link>
      </div>

      <nav aria-label="Điều hướng chính" className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2">
        {user && !mustChangePassword && (
          <Link
            href="/dashboard"
            aria-label={tr("Tổng quan")}
            onClick={onCloseMobile}
            onMouseEnter={mobileMode ? undefined : (e) => showTip(tr("Tổng quan"), e.currentTarget)}
            onFocus={mobileMode ? undefined : (e: FocusEvent<HTMLElement>) => showTip(tr("Tổng quan"), e.currentTarget)}
            onMouseLeave={mobileMode ? undefined : hideTip}
            onBlur={mobileMode ? undefined : hideTip}
            className={cn(
              "flex items-center justify-center rounded-lg p-2 transition-colors",
              isOverviewActive
                ? "bg-primary/10 text-primary shadow-2xs"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <LayoutDashboard size={15} />
          </Link>
        )}

        {allGroups.map((group) => {
          const hasActiveChild = group.items.some((item) =>
            isNavItemActive(item, pathname, currentTab, currentTier),
          );
          const groupBadgeTotal = group.items.reduce(
            (sum, item) => sum + badgeCountForHref(item.href),
            0,
          );
          const showDivider = DIVIDER_GROUP_IDS.has(group.id);
          const isMobileSelected = mobileMode && currentMobileGroup?.id === group.id;

          if (mobileMode) {
            return (
              <div key={group.id} className={cn(showDivider && "mt-1.5 border-t border-slate-200/80 pt-1.5")}>
                <button
                  type="button"
                  aria-label={group.label}
                  aria-pressed={isMobileSelected}
                  onClick={() => setSelectedMobileGroupId(group.id)}
                  className={cn(
                    "relative flex w-full items-center justify-center rounded-lg p-2 transition-colors",
                    isMobileSelected || hasActiveChild
                      ? "bg-primary/10 text-primary shadow-2xs"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  {group.icon}
                  {groupBadgeTotal > 0 && (
                    <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary ring-2 ring-sidebar" />
                  )}
                </button>
              </div>
            );
          }

          const firstHref = resolveItemHref(group.items[0]?.href ?? "/dashboard");
          const flyoutItems = group.items.map((i) => ({
            href: resolveItemHref(i.href),
            label: badgeCountForHref(i.href) > 0 ? `${i.label} (${badgeCountForHref(i.href)})` : i.label,
            active: isNavItemActive(i, pathname, currentTab, currentTier),
          }));

          return (
            <div key={group.id} className={cn(showDivider && "mt-1.5 border-t border-slate-200/80 pt-1.5")}>
              <Link
                href={firstHref}
                aria-label={group.label}
                onClick={(e) => {
                  const isTouch = typeof window !== "undefined" && window.matchMedia("(hover: none)").matches;
                  if (isTouch && group.items.length > 1 && tip?.groupId !== group.id) {
                    e.preventDefault();
                    showTip(group.label, e.currentTarget, flyoutItems, group.id);
                    return;
                  }
                  setTip(null);
                  onCloseMobile();
                }}
                onMouseEnter={(e) => showTip(group.label, e.currentTarget, flyoutItems, group.id)}
                onFocus={(e: FocusEvent<HTMLElement>) => showTip(group.label, e.currentTarget, flyoutItems, group.id)}
                onMouseLeave={hideTip}
                onBlur={hideTip}
                className={cn(
                  "relative flex items-center justify-center rounded-lg p-2 transition-colors",
                  hasActiveChild
                    ? "bg-primary/10 text-primary shadow-2xs"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                {group.icon}
                {groupBadgeTotal > 0 && (
                  <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary ring-2 ring-sidebar" />
                )}
              </Link>
            </div>
          );
        })}
      </nav>
    </div>
  );

  if (isMobile) {
    return (
      <aside
        onClickCapture={handleAnchorCapture}
        className="flex h-full w-[268px] max-w-[88vw] select-none border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-xl"
      >
        {renderRail(true)}

        <div className="flex min-w-0 flex-1 flex-col bg-white">
          <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border px-3">
            <span className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-600">
              {currentMobileGroup?.label ?? tr("Tổng quan")}
            </span>
            <button
              type="button"
              aria-label="Đóng menu"
              onClick={onCloseMobile}
              className="flex size-7 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={15} />
            </button>
          </div>

          <ul className="flex-1 space-y-0.5 overflow-y-auto p-2">
            {(currentMobileGroup?.items ?? []).map((item) => {
              const active = isNavItemActive(item, pathname, currentTab, currentTier);
              const badge = badgeCountForHref(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={resolveItemHref(item.href)}
                    onClick={onCloseMobile}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors",
                      active
                        ? "bg-primary/10 font-semibold text-primary"
                        : "font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "size-1.5 shrink-0 rounded-full",
                          active ? "bg-primary" : "bg-slate-300",
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badge > 0 && (
                      <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-white">
                        {badge > 99 ? "99+" : badge}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {user && (
            <div className="border-t border-sidebar-border p-2">
              <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1.5">
                <div className="flex min-w-0 items-center gap-2">
                  <UserAvatar avatarUrl={user.avatarUrl} name={user.fullName} email={user.email} size="xs" rounded="full" />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-[11px] font-bold text-slate-900">{user.fullName || user.email}</p>
                    <p className="truncate text-[10px] text-slate-500">{user.studentCode || user.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  title="Đăng xuất"
                  aria-label="Đăng xuất"
                  onClick={onSignOut}
                  className="flex size-7 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-destructive/10 hover:text-destructive"
                >
                  <LogOut size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  return (
    <aside
      onClickCapture={handleAnchorCapture}
      className="flex h-full w-13 select-none flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground"
    >
      {renderRail(false)}

      {tip && !tip.items && (
        <div
          role="tooltip"
          style={{ top: tip.top, left: tip.left }}
          className="pointer-events-none fixed z-[60] -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg"
        >
          {tip.label}
        </div>
      )}
      {tip?.items && (
        <div
          style={{ top: tip.top, left: tip.left }}
          onMouseEnter={keepTip}
          onMouseLeave={hideTip}
          onFocus={keepTip}
          onBlur={hideTip}
          className="fade-in fixed z-[60] min-w-48 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
        >
          <span aria-hidden className="absolute inset-y-0 -left-2 w-2" />
          <p className="px-2 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{tip.label}</p>
          <ul className="space-y-0.5">
            {tip.items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => {
                    setTip(null);
                    onCloseMobile();
                  }}
                  className={cn(
                    "flex items-center gap-2 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs transition-colors",
                    item.active ? "bg-primary/10 font-semibold text-primary" : "text-foreground/80 hover:bg-sidebar-accent hover:text-foreground",
                  )}
                >
                  <span className={cn("size-1 shrink-0 rounded-full", item.active ? "bg-primary" : "bg-muted-foreground/60")} />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
