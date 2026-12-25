"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { useRouter, useSearchParams } from "next/navigation";
import { useOptionalSession } from "@/hooks/useOptionalSession";
import { apiModel } from "@/lib/api";
import { isYouthUnionCode } from "@/lib/club/youth-union";
import { resolveEffectiveEventStatus } from "@/forms/event/event-form";
import { useI18n } from "@/providers/I18nContext";
import { AuthModal, AuthModalMode } from "@/components/auth/AuthModal";
import { SmartAuthPrompt } from "@/components/auth/SmartAuthPrompt";
import { SystemGlobalBanner } from "@/components/layout/SystemGlobalBanner";
import { EventItem } from "@/types";
import { HomeHeaderHero } from "./HomeHeaderHero";
import { HomeQuickActionsBar } from "./HomeQuickActionsBar";
import { HomeClubsEventsSections } from "./HomeClubsEventsSections";
import { HomeEventPreviewDialog } from "./HomeEventPreviewDialog";
import { HomeWorkspaceShowcase } from "./HomeWorkspaceShowcase";
import { HomeOnboardingFooter } from "./HomeOnboardingFooter";
import { SupportFloatingWidget } from "@/components/support/SupportFloatingWidget";

export function HomeLandingView({ initialAuthMode }: { initialAuthMode?: AuthModalMode } = {}) {
  return (
    <Suspense fallback={<main className="min-h-svh bg-background" />}>
      <HomeLandingContent initialAuthMode={initialAuthMode} />
    </Suspense>
  );
}

function HomeLandingContent({ initialAuthMode }: { initialAuthMode?: AuthModalMode }) {
  const { tr } = useI18n();
  const session = useOptionalSession();
  const searchParams = useSearchParams();
  const authParam = searchParams.get("auth") ?? initialAuthMode ?? null;

  const clubsQuery = useQuery({
    queryKey: qk.home("public-clubs"),
    queryFn: () => apiModel.publicClubs("", "", 0, 24),
    retry: 1,
  });
  // Count only the clubs under the Youth Union, like the dashboard does (the Union itself is not a club).
  const totalClubs = clubsQuery.data
    ? clubsQuery.data.total - clubsQuery.data.items.filter((c) => isYouthUnionCode(c.code)).length
    : undefined;
  const eventsQuery = useQuery({
    queryKey: qk.home("public-events"),
    queryFn: () => apiModel.publicEvents(0, 12),
    retry: 1,
  });
  const categoriesQuery = useQuery({
    queryKey: qk.home("public-club-categories"),
    queryFn: () => apiModel.publicClubCategories(),
    retry: 1,
  });

  const router = useRouter();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [previewEventState, setPreviewEventState] = useState<{
    event: EventItem;
    isSpotlight: boolean;
  } | null>(null);

  const allClubs = useMemo(() => clubsQuery.data?.items ?? [], [clubsQuery.data?.items]);
  const categories = categoriesQuery.data ?? [];
  const featuredEvents = useMemo(() => eventsQuery.data?.items ?? [], [eventsQuery.data?.items]);

  const openEvents = useMemo(
    () => featuredEvents.filter((ev) => resolveEffectiveEventStatus(ev) === "OPEN_REGISTRATION"),
    [featuredEvents]
  );

  const spotlightEvent = useMemo<EventItem | null>(() => {
    const pool = openEvents.length > 0 ? openEvents : featuredEvents;
    if (!pool.length) return null;
    return (
      pool.find((ev) => isYouthUnionCode(ev.clubCode) && ev.allowCtv) ??
      pool.find((ev) => isYouthUnionCode(ev.clubCode)) ??
      pool.find((ev) => ev.allowCtv) ??
      pool[0] ??
      null
    );
  }, [featuredEvents, openEvents]);

  const featuredClubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allClubs.filter((club) => {
      if (selectedCategory && club.activityField !== selectedCategory) return false;
      if (!q) return true;
      const fieldRaw = club.activityField ?? "";
      const descRaw = club.description ?? "";
      return (
        club.name.toLowerCase().includes(q) ||
        tr(club.name).toLowerCase().includes(q) ||
        club.code.toLowerCase().includes(q) ||
        fieldRaw.toLowerCase().includes(q) ||
        tr(fieldRaw).toLowerCase().includes(q) ||
        descRaw.toLowerCase().includes(q) ||
        tr(descRaw).toLowerCase().includes(q)
      );
    });
  }, [allClubs, searchQuery, selectedCategory, tr]);

  const ctvEventsCount = useMemo(
    () => openEvents.filter((ev) => ev.allowCtv).length,
    [openEvents]
  );

  const urlAuthMode: AuthModalMode | null =
    session.settled && !session.user && (authParam === "login" || authParam === "register")
      ? authParam
      : null;
  const effectiveModalOpen = !session.user && (authModalOpen || urlAuthMode !== null);
  const effectiveModalMode: AuthModalMode = authModalOpen ? authModalMode : (urlAuthMode ?? "login");

  useEffect(() => {
    if (session.settled && session.user && authParam) {
      router.replace("/dashboard");
    }
  }, [authParam, router, session.settled, session.user]);

  const closeEventPreview = () => {
    setPreviewEventState(null);
  };

  const openAuthModal = (mode: AuthModalMode) => {
    setMenuOpen(false);
    setPreviewEventState(null);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
    if (authParam && !session.user && !queryClient.getQueryData(qk.optionalMe())) {
      router.replace("/home", { scroll: false });
    }
  };

  const signOut = async () => {
    const { clearChatMessageCache } = await import("@/lib/chat-message-cache");
    clearChatMessageCache();
    await apiModel.logout().catch(() => undefined);
    queryClient.setQueryData(qk.optionalMe(), null);
    queryClient.setQueryData(qk.me(), null);
    queryClient.clear();
    router.replace("/home");
  };

  const previewEventClub = previewEventState
    ? allClubs.find((c) => c.id === previewEventState.event.clubId) ?? null
    : null;

  return (
    <main id="top" className="min-h-svh overflow-x-clip bg-white text-foreground">
      <SystemGlobalBanner
        isAdmin={Boolean(session.user && session.can("system.settings.manage"))}
        showPublicMaintenance
      />
      <div data-no-i18n="true">
        <HomeHeaderHero
          user={session.user}
          totalClubs={totalClubs}
          totalEvents={eventsQuery.data?.total}
          openEventsCount={openEvents.length}
          ctvEventsCount={ctvEventsCount}
          spotlightEvent={spotlightEvent}
          onOpenSpotlightEvent={
            spotlightEvent
              ? () => setPreviewEventState({ event: spotlightEvent, isSpotlight: true })
              : undefined
          }
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          openAuthModal={openAuthModal}
          signOut={signOut}
        />

        <HomeQuickActionsBar
          user={session.user}
          totalClubs={totalClubs}
          totalEvents={eventsQuery.data?.total ?? featuredEvents.length}
          openEventsCount={openEvents.length}
          openAuthModal={openAuthModal}
        />

        <HomeClubsEventsSections
          allClubs={allClubs}
          featuredClubs={featuredClubs}
          categories={categories}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          totalClubs={totalClubs}
          clubsPending={clubsQuery.isPending}
          clubsError={clubsQuery.isError ? clubsQuery.error : null}
          featuredEvents={featuredEvents}
          spotlightEventId={spotlightEvent?.id}
          eventsPending={eventsQuery.isPending}
          onPreviewEvent={(event, isSpotlight = false) =>
            setPreviewEventState({ event, isSpotlight })
          }
        />

        <HomeWorkspaceShowcase
          clubs={allClubs}
          events={featuredEvents}
          user={session.user}
          openAuthModal={openAuthModal}
        />

        <HomeOnboardingFooter user={session.user} openAuthModal={openAuthModal} />

        <SmartAuthPrompt
          authenticated={!!session.user}
          settled={session.settled}
          modalOpen={effectiveModalOpen || previewEventState !== null}
          placement="home"
          onOpenAuth={openAuthModal}
        />

        {previewEventState && !effectiveModalOpen && (
          <HomeEventPreviewDialog
            event={previewEventState.event}
            club={previewEventClub}
            isSpotlight={previewEventState.isSpotlight}
            onClose={closeEventPreview}
          />
        )}
      </div>
      <SupportFloatingWidget
        authenticated={Boolean(session.user)}
        placement="home"
        onRequestLogin={() => openAuthModal("login")}
      />
      <AuthModal open={effectiveModalOpen} initialMode={effectiveModalMode} onClose={closeAuthModal} />
    </main>
  );
}
