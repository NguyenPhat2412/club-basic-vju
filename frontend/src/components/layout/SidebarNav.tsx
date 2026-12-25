"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState, type FocusEvent, type MouseEvent } from "react";
import { LayoutDashboard, LogOut, X } from "lucide-react";
import { isNavItemActive, NavSection } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/user/UserAvatar";
import { useI18n } from "@/providers/I18nContext";
import type { NotificationUnreadSummary } from "@/types/notification/notification.types";
import type { User } from "@/types/user/user.types";
import { SidebarFlyout, type SidebarFlyoutTip } from "./SidebarFlyout";
import { clearPendingTabClose } from "./WorkspaceTabSpecs";

type NavGroup = NavSection["groups"][number];

const SYSTEM_DIVIDER_IDS = new Set(["grp-sys"]);
const BOTTOM_GROUP_IDS = new Set(["grp-personal", "grp-student-personal"]);

export function SidebarNav({
  isMobile = false,
  onCloseMobile,
  sections,
  pathname,
  currentTab,
  currentTier,
  activeUnitCode,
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
  activeUnitCode?: string | null;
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
  const primaryGroups = useMemo(
    () => allGroups.filter((g) => !BOTTOM_GROUP_IDS.has(g.id)),
    [allGroups],
  );
  const bottomGroups = useMemo(
    () => allGroups.filter((g) => BOTTOM_GROUP_IDS.has(g.id)),
    [allGroups],
  );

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

  const [tip, setTip] = useState<SidebarFlyoutTip | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const keepTip = () => window.clearTimeout(closeTimer.current);
  const hideTip = () => {
    keepTip();
    closeTimer.current = window.setTimeout(() => setTip(null), 180);
  };
  const showTip = (
    label: string,
    el: HTMLElement,
    options?: { items?: SidebarFlyoutTip["items"]; groupId?: string; subtitle?: string },
  ) => {
    keepTip();
    const r = el.getBoundingClientRect();
    const items = options?.items;
    const height = items ? 48 + items.length * 32 : 0;
    setTip({
      groupId: options?.groupId,
      label,
      subtitle: options?.subtitle,
      items,
      top: items ? Math.max(8, Math.min(r.top, window.innerHeight - height - 8)) : r.top + r.height / 2,
      left: r.right + 10,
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

  const renderRailGroupButton = (group: NavGroup) => {
    const hasActiveChild = group.items.some((item) =>
      isNavItemActive(item, pathname, currentTab, currentTier),
    );
    const groupBadgeTotal = group.items.reduce((sum, item) => sum + badgeCountForHref(item.href), 0);
    const showDivider = SYSTEM_DIVIDER_IDS.has(group.id);
    const firstHref = resolveItemHref(group.items[0]?.href ?? "/dashboard");
    const flyoutItems = group.items.map((i) => ({
      href: resolveItemHref(i.href),
      label: i.label,
      badge: badgeCountForHref(i.href),
      active: isNavItemActive(i, pathname, currentTab, currentTier),
    }));

    return (
      <div
        key={group.id}
        className={cn("relative flex justify-center", showDivider && "mt-2 border-t border-sidebar-border pt-2")}
      >
        {hasActiveChild && (
          <span
            aria-hidden
            className="absolute -left-2 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-primary"
          />
        )}
        <Link
          href={firstHref}
          aria-label={group.label}
          onClick={(e) => {
            const isTouch = typeof window !== "undefined" && window.matchMedia("(hover: none)").matches;
            if (isTouch && group.items.length > 1 && tip?.groupId !== group.id) {
              e.preventDefault();
              showTip(group.label, e.currentTarget, { items: flyoutItems, groupId: group.id });
              return;
            }
            setTip(null);
            onCloseMobile();
          }}
          onMouseEnter={(e) => showTip(group.label, e.currentTarget, { items: flyoutItems, groupId: group.id })}
          onFocus={(e: FocusEvent<HTMLElement>) =>
            showTip(group.label, e.currentTarget, { items: flyoutItems, groupId: group.id })
          }
          onMouseLeave={hideTip}
          onBlur={hideTip}
          className={cn(
            "relative flex size-9 items-center justify-center rounded-lg transition-colors",
            hasActiveChild
              ? "bg-primary/10 text-primary shadow-2xs"
              : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground",
          )}
        >
          {group.icon}
          {groupBadgeTotal > 0 && (
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary ring-2 ring-sidebar" />
          )}
        </Link>
      </div>
    );
  };

  if (isMobile) {
    return (
      <aside
        onClickCapture={handleAnchorCapture}
        className="flex h-full w-72 max-w-[86vw] select-none flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-xl"
      >
        <div className="vju-seigaiha-bar relative flex h-12 shrink-0 items-center justify-between gap-2 px-3 shadow-sm">
          <Link href="/home" onClick={onCloseMobile} className="relative z-10 flex min-w-0 items-center gap-2" aria-label="VJU ClubHub">
            <Image
              src="/images/vju-logo.png"
              alt="Logo Trường Đại học Việt Nhật (VJU)"
              width={28}
              height={28}
              className="size-7 shrink-0 rounded-full bg-white p-0.5 object-contain shadow-sm"
            />
            <span className="truncate text-xs font-bold tracking-tight text-white">VJU ClubHub</span>
          </Link>
          <button
            type="button"
            aria-label={tr("Đóng menu")}
            onClick={onCloseMobile}
            className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-md text-white/85 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X size={15} />
          </button>
        </div>

        <nav aria-label="Điều hướng chính" className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
          {user && !mustChangePassword && (
            <Link
              href="/dashboard"
              onClick={onCloseMobile}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs transition-colors",
                isOverviewActive
                  ? "bg-primary/10 font-semibold text-primary"
                  : "font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground",
              )}
            >
              <span className="flex size-4 shrink-0 items-center justify-center">
                <LayoutDashboard size={15} />
              </span>
              <span className="truncate">{tr("Tổng quan")}</span>
            </Link>
          )}

          {allGroups.map((group) => (
            <div key={group.id} className="space-y-1">
              <div className="flex items-center gap-2.5 px-2.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <span className="flex size-4 shrink-0 items-center justify-center opacity-80 [&_svg]:size-3.5">
                  {group.icon}
                </span>
                <span className="truncate">{group.label}</span>
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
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
                            : "font-medium text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="flex size-4 shrink-0 items-center justify-center">
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                active ? "bg-primary" : "bg-muted-foreground/35",
                              )}
                            />
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        {badge > 0 && (
                          <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground">
                            {badge > 99 ? "99+" : badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {user && (
          <div className="border-t border-sidebar-border px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-2.5 py-1.5">
              <Link href="/profile" onClick={onCloseMobile} className="flex min-w-0 flex-1 items-center gap-2">
                <UserAvatar avatarUrl={user.avatarUrl} name={user.fullName} email={user.email} size="xs" rounded="full" />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[11px] font-semibold text-sidebar-foreground">
                    {user.fullName || user.email}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {activeUnitCode || user.studentCode || user.email}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                title={tr("Đăng xuất")}
                aria-label={tr("Đăng xuất")}
                onClick={onSignOut}
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <LogOut size={13} />
              </button>
            </div>
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside
      onClickCapture={handleAnchorCapture}
      className="flex h-full w-14 shrink-0 select-none flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground"
    >
      <div className="vju-seigaiha-bar relative z-10 -mr-px flex h-12 shrink-0 items-center justify-center px-2 shadow-sm">
        <Link href="/home" onClick={onCloseMobile} className="relative z-10 flex shrink-0 items-center" aria-label="VJU ClubHub">
          <Image
            src="/images/vju-logo.png"
            alt="Logo Trường Đại học Việt Nhật (VJU)"
            width={32}
            height={32}
            className="size-8 shrink-0 rounded-full bg-white p-0.5 object-contain shadow-sm"
          />
        </Link>
      </div>

      <nav aria-label="Điều hướng chính" className="flex-1 space-y-1.5 overflow-y-auto px-2 py-2.5">
        {user && !mustChangePassword && (
          <div className="relative flex justify-center">
            {isOverviewActive && (
              <span
                aria-hidden
                className="absolute -left-2 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-primary"
              />
            )}
            <Link
              href="/dashboard"
              aria-label={tr("Tổng quan")}
              onClick={() => setTip(null)}
              onMouseEnter={(e) => showTip(tr("Tổng quan"), e.currentTarget)}
              onFocus={(e: FocusEvent<HTMLElement>) => showTip(tr("Tổng quan"), e.currentTarget)}
              onMouseLeave={hideTip}
              onBlur={hideTip}
              className={cn(
                "flex size-9 items-center justify-center rounded-lg transition-colors",
                isOverviewActive
                  ? "bg-primary/10 text-primary shadow-2xs"
                  : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground",
              )}
            >
              <LayoutDashboard size={16} />
            </Link>
          </div>
        )}

        {primaryGroups.map(renderRailGroupButton)}
      </nav>

      {(bottomGroups.length > 0 || user) && (
        <div className="flex shrink-0 flex-col items-center gap-1.5 border-t border-sidebar-border px-2 py-2.5">
          {bottomGroups.map(renderRailGroupButton)}
          {user && (
            <Link
              href="/profile"
              aria-label={user.fullName || user.email}
              onClick={() => setTip(null)}
              onMouseEnter={(e) =>
                showTip(user.fullName || user.email, e.currentTarget, {
                  subtitle: activeUnitCode || user.studentCode || undefined,
                })
              }
              onFocus={(e: FocusEvent<HTMLElement>) =>
                showTip(user.fullName || user.email, e.currentTarget, {
                  subtitle: activeUnitCode || user.studentCode || undefined,
                })
              }
              onMouseLeave={hideTip}
              onBlur={hideTip}
              className="flex size-9 items-center justify-center rounded-lg transition-colors hover:bg-sidebar-accent"
            >
              <UserAvatar avatarUrl={user.avatarUrl} name={user.fullName} email={user.email} size="xs" rounded="full" />
            </Link>
          )}
        </div>
      )}

      <SidebarFlyout
        tip={tip}
        onKeep={keepTip}
        onHide={hideTip}
        onNavigate={() => {
          setTip(null);
          onCloseMobile();
        }}
      />
    </aside>
  );
}
