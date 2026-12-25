"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ReactNode, Suspense, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { authApi } from "@/api/auth/auth.api";
import { buildNavigationSections, resolveActiveNavMeta } from "@/config/navigation";
import { isYouthUnionCode, UNION_BOOK_VIEW } from "@/lib/club/youth-union";
import {
  useGlobalRealtimeNotifications,
  useUnreadNotificationSummary,
} from "@/hooks/notification/useGlobalRealtimeNotifications";
import { useActiveUnit } from "@/hooks/useActiveUnit";
import { useOptionalSession } from "@/hooks/useOptionalSession";
import { CLUB_MANAGEMENT_KEYS } from "@/hooks/useSession";
import { useI18n } from "@/providers/I18nContext";
import { ChatDockProvider } from "@/providers/ChatDockProvider";
import { FloatingChatDock } from "@/components/chat/FloatingChatDock";
import { SupportFloatingWidget } from "@/components/support/SupportFloatingWidget";
import { AuthModal, AuthModalMode } from "@/components/auth/AuthModal";
import { SmartAuthPrompt } from "@/components/auth/SmartAuthPrompt";
import { ChangePasswordModal } from "./ChangePasswordModal";
import { FirstLoginPassword } from "./FirstLoginPassword";
import { SidebarNav } from "./SidebarNav";
import { MaintenanceNoticeScreen, SystemGlobalBanner, usePublicSystemStatus } from "./SystemGlobalBanner";
import { Topbar } from "./Topbar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="flex h-svh w-full bg-background" />}>
      <AppShellInner>{children}</AppShellInner>
    </Suspense>
  );
}

function AppShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab");
  const currentTier = searchParams.get("tier");
  const authParam = searchParams.get("auth");
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useOptionalSession();
  const { activeUnit, units } = useActiveUnit();
  const { locale } = useI18n();

  const publicClubRoute =
    pathname === "/clubs" || pathname.startsWith("/clubs/") || pathname === "/events";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");

  useEffect(() => {
    if (session.settled && !session.user && !publicClubRoute) {
      router.replace("/home?auth=login");
    }
  }, [publicClubRoute, router, session.settled, session.user]);

  const urlAuthMode: AuthModalMode | null =
    session.settled && !session.user && (authParam === "login" || authParam === "register")
      ? authParam
      : null;
  const effectiveModalOpen = !session.user && (authModalOpen || urlAuthMode !== null);
  const effectiveModalMode: AuthModalMode = authModalOpen ? authModalMode : (urlAuthMode ?? "login");

  useEffect(() => {
    if (session.settled && session.user && authParam) {
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.delete("auth");
      const query = nextParams.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }
  }, [authParam, pathname, router, searchParams, session.settled, session.user]);

  const openAuthModal = (mode: AuthModalMode) => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
    if (authParam) {
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.delete("auth");
      const query = nextParams.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const isSystemAdmin = session.can("setting.update") || session.hasGlobal("role.manage");
  const isYouthUnionOfficer =
    !isSystemAdmin &&
    (activeUnit
      ? isYouthUnionCode(activeUnit.clubCode) && activeUnit.isLeadership
      : units.some((u) => isYouthUnionCode(u.clubCode) && u.isLeadership));
  const managementScope = session.clubsWith(CLUB_MANAGEMENT_KEYS);
  const manageableClubCount =
    isSystemAdmin || managementScope.global || session.can("club.create")
      ? Math.max(units.length, 2)
      : managementScope.ids.size;

  const realtimeReady = Boolean(session.user && !session.mustChangePassword);
  const publicSystemStatus = usePublicSystemStatus();
  const chatEnabled = Boolean(publicSystemStatus.data?.chatEnabled);
  const maintenanceBlocked = Boolean(publicSystemStatus.data?.maintenanceMode && !isSystemAdmin);

  const sections = buildNavigationSections({
    authenticated: Boolean(session.user),
    mustChangePassword: Boolean(session.mustChangePassword),
    can: session.can,
    hasGlobal: session.hasGlobal,
    isYouthUnionOfficer,
    canViewUnionBook: units.some((u) => isYouthUnionCode(u.clubCode) && session.canClubWide(UNION_BOOK_VIEW, u.clubId)),
    manageableClubCount,
    chatEnabled,
  });

  const activeNavMeta = resolveActiveNavMeta(sections, pathname, currentTab, currentTier);
  const canManageWorkspace = sections.some((s) =>
    s.groups.some((g) => g.items.some((i) => i.href.startsWith("/management")))
  );
  useGlobalRealtimeNotifications({
    enabled: realtimeReady,
    currentUserId: session.user?.id,
  });
  const unreadSummary = useUnreadNotificationSummary(realtimeReady);

  const signOut = async () => {
    await queryClient.cancelQueries();
    const { clearChatMessageCache } = await import("@/lib/chat-message-cache");
    clearChatMessageCache();
    queryClient.setQueryData(qk.optionalMe(), null);
    queryClient.setQueryData(qk.me(), null);
    queryClient.removeQueries({ queryKey: qk.me("permissions") });
    queryClient.removeQueries({ queryKey: qk.optionalMe("permissions") });
    await authApi.logout().catch(() => undefined);
    queryClient.clear();
    router.replace("/home");
  };

  return (
    <ChatDockProvider key={session.user?.id ?? "guest"} userId={session.user?.id}>
    <div className="flex h-svh min-h-0 w-full overflow-hidden bg-background text-foreground">
      <div className="hidden h-full shrink-0 md:block">
        <SidebarNav
          onCloseMobile={() => setMobileOpen(false)}
          sections={sections}
          pathname={pathname}
          currentTab={currentTab}
          currentTier={currentTier}
          activeUnitCode={activeUnit?.clubCode}
          user={session.user}
          mustChangePassword={session.mustChangePassword}
          unreadSummary={unreadSummary.data}
          onSignOut={signOut}
        />
      </div>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-[60] flex bg-black/50 backdrop-blur-2xs md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            <SidebarNav
              isMobile
              onCloseMobile={() => setMobileOpen(false)}
              sections={sections}
              pathname={pathname}
              currentTab={currentTab}
              currentTier={currentTier}
              activeUnitCode={activeUnit?.clubCode}
              user={session.user}
              mustChangePassword={session.mustChangePassword}
              unreadSummary={unreadSummary.data}
              onSignOut={signOut}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar
          groupLabel={activeNavMeta.groupLabel}
          pageTitle={activeNavMeta.pageTitle}
          pathname={pathname}
          sections={sections}
          canManageWorkspace={canManageWorkspace}
          onMenu={() => setMobileOpen(true)}
          authenticated={!!session.user}
          name={session.user?.fullName || session.user?.email}
          subtitle={session.user?.studentCode || session.user?.email}
          avatarUrl={session.user?.avatarUrl}
          onPassword={() => setPasswordOpen(true)}
          onProfile={() => router.push("/profile")}
          onSignOut={signOut}
          onLogin={() => openAuthModal("login")}
          onRegister={() => openAuthModal("register")}
          notificationsActive={pathname === "/notifications"}
          chatEnabled={chatEnabled}
        />

        <SystemGlobalBanner isAdmin={isSystemAdmin} />

        <main
          key={locale}
          data-design-system="admin-v1"
          className="@container workspace-canvas flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto"
        >
          {maintenanceBlocked ? (
            <MaintenanceNoticeScreen message={publicSystemStatus.data?.maintenanceMessage} />
          ) : session.user && session.mustChangePassword ? (
            <FirstLoginPassword email={session.user.email} />
          ) : session.user || publicClubRoute ? (
            children
          ) : null}
        </main>
      </div>

      <FloatingChatDock enabled={realtimeReady && chatEnabled} />
      <SupportFloatingWidget
        authenticated={Boolean(session.user)}
        placement="workspace"
        onRequestLogin={() => openAuthModal("login")}
      />
      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
      <SmartAuthPrompt
        authenticated={!!session.user}
        settled={session.settled}
        modalOpen={effectiveModalOpen}
        onOpenAuth={openAuthModal}
      />
      <AuthModal
        open={effectiveModalOpen}
        initialMode={effectiveModalMode}
        onClose={closeAuthModal}
        onSuccessRedirect={null}
      />
    </div>
    </ChatDockProvider>
  );
}
