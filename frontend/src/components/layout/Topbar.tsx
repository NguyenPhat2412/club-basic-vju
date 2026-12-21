"use client";

import { useState } from "react";
import { ChevronDown, KeyRound, LogOut, Menu, Users } from "lucide-react";
import type { NavSection } from "@/config/navigation";
import { UnitSwitcher } from "@/components/layout/UnitSwitcher";
import { TopbarChatMenu } from "@/components/chat/TopbarChatMenu";
import { NotificationBellDrawer } from "@/components/notification/NotificationBellDrawer";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import { UserAvatar } from "@/components/user/UserAvatar";
import { shortDisplayName } from "@/lib/utils";
import { useI18n } from "@/providers/I18nContext";

export function Topbar({
  groupLabel,
  pageTitle,
  pathname,
  canManageWorkspace,
  onMenu,
  authenticated,
  name,
  subtitle,
  avatarUrl,
  onPassword,
  onProfile,
  onSignOut,
  onLogin,
  onRegister,
  notificationsActive,
  chatEnabled = false,
  onOpenHref,
}: {
  groupLabel?: string;
  pageTitle: string;
  pathname: string;
  sections?: NavSection[];
  canManageWorkspace: boolean;
  onMenu: () => void;
  authenticated: boolean;
  name?: string;
  subtitle?: string;
  avatarUrl?: string | null;
  onPassword: () => void;
  onProfile: () => void;
  onSignOut: () => void;
  onLogin: () => void;
  onRegister: () => void;
  notificationsActive: boolean;
  chatEnabled?: boolean;
  onOpenHref?: (href: string) => void;
}) {
  void pathname;
  void canManageWorkspace;
  void onOpenHref;
  const { tr } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="vju-seigaiha-bar vju-seigaiha-bar-offset relative z-50 flex h-12 w-full min-w-0 max-w-full shrink-0 select-none items-center justify-between gap-1.5 px-2 shadow-sm sm:gap-2 sm:px-4">
      {/* Left: Mobile menu + Page Title */}
      <div className="relative z-10 flex shrink-0 items-center gap-2 sm:min-w-0 sm:shrink">
        <button
          type="button"
          aria-label={tr("Mở menu")}
          onClick={onMenu}
          className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 md:hidden"
        >
          <Menu size={15} />
        </button>
        {groupLabel && (
          <>
            <span className="hidden truncate text-xs font-medium text-white/75 xl:inline">
              {groupLabel}
            </span>
            <span aria-hidden="true" className="hidden text-xs text-white/45 xl:inline">/</span>
          </>
        )}
        <h2 className="hidden truncate text-[13.5px] font-bold tracking-tight text-white sm:block">
          {pageTitle}
        </h2>
      </div>

      {/* Right: Unit Switcher + Notifications + Lang + User Pill */}
      <div className="relative z-10 flex min-w-0 flex-1 items-center justify-end gap-1 sm:flex-none sm:shrink-0 sm:gap-2">
        {authenticated && <UnitSwitcher compact tone="onPrimary" />}

        {authenticated && chatEnabled && <TopbarChatMenu size="sm" tone="onPrimary" />}

        {authenticated && <NotificationBellDrawer active={notificationsActive} size="sm" tone="onPrimary" />}

        <LanguageSwitcher variant="dropdown" size="sm" tone="onPrimary" />

        {authenticated ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title={name ?? "Tài khoản"}
              className="flex h-8 items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-1 text-white transition-colors hover:border-white/35 hover:bg-white/20 min-[400px]:gap-1.5 min-[400px]:px-1.5 sm:px-2"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <UserAvatar
                avatarUrl={avatarUrl}
                name={name}
                email={subtitle}
                size="xs"
                rounded="full"
                className="ring-1 ring-white/50"
                fallbackClassName="bg-white text-primary"
              />
              <span className="hidden max-w-24 truncate text-xs font-semibold text-white 2xl:inline">
                {shortDisplayName(name)}
              </span>
              <ChevronDown size={13} className="hidden text-white/80 min-[400px]:inline" />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenuOpen(false)}
                  aria-hidden="true"
                />
                <div
                  role="menu"
                  className="panel-modal absolute right-0 top-10 z-50 w-56 p-1.5 fade-in"
                  onMouseLeave={() => setMenuOpen(false)}
                >
                  <div className="border-b border-slate-100 px-2.5 py-2">
                    <p className="truncate text-xs font-bold text-slate-900">{name}</p>
                    {subtitle && <p className="truncate text-[11px] text-slate-500">{subtitle}</p>}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onProfile();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Users size={14} className="text-primary" /> Hồ sơ cá nhân
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onPassword();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <KeyRound size={14} className="text-primary" /> Đổi mật khẩu
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={onSignOut}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-destructive hover:bg-destructive/10"
                    >
                      <LogOut size={14} /> Đăng xuất
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onLogin}
              className="group relative overflow-hidden rounded-lg border border-white/25 bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/20"
            >
              <VjuButtonOrnament variant="pill" tone="onPrimary" />
              <span className="relative z-10">Đăng nhập</span>
            </button>
            <button
              type="button"
              onClick={onRegister}
              className="group relative overflow-hidden rounded-lg border border-white/80 bg-white px-2.5 py-1.5 text-xs font-bold text-primary shadow-2xs transition-colors hover:bg-white/90"
            >
              <VjuButtonOrnament variant="pill" tone="onLight" />
              <span className="relative z-10">Gia nhập</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
