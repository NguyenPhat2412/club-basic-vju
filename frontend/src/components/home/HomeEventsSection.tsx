"use client";

import Link from "next/link";
import { CSSProperties, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { usePublicSystemStatus } from "@/components/layout/SystemGlobalBanner";
import { useClubMediaCatalog } from "@/components/shared/ClubMedia";
import { resolveEffectiveEventStatus } from "@/forms/event/event-form";
import { HOME_MESSAGES } from "@/i18n/home-messages";
import { isYouthUnionCode } from "@/lib/club/youth-union";
import { clubSlugFromCode, resolveMediaUrl } from "@/lib/media";
import { useI18n } from "@/providers/I18nContext";
import { ClubItem, EventItem } from "@/types";
import { formatLocalizedCopy } from "./DbText";
import { HomeEventStreamCard } from "./HomeEventStreamCard";
import { useHomeEventDateFormat } from "./useHomeEventDateFormat";

type HomeEventFilter = "all" | "open" | "dtn" | "ctv";

const EVENTS_STREAM_COPY = {
  vi: {
    openFilter: (n: number) => `Đang mở (${n})`,
    dtnFilter: (n: number) => `Đoàn TN (${n})`,
    pauseStream: "Tạm dừng",
    resumeStream: "Chạy tiếp",
    prevAria: "Xem sự kiện trước",
    nextAria: "Xem sự kiện tiếp theo",
    streamHint: "Di chuột để tạm dừng · Dùng ‹ › hoặc bấm vào thẻ để xem nhanh & đăng ký",
  },
  en: {
    openFilter: (n: number) => `Open (${n})`,
    dtnFilter: (n: number) => `Youth Union (${n})`,
    pauseStream: "Pause",
    resumeStream: "Resume",
    prevAria: "Previous events",
    nextAria: "Next events",
    streamHint: "Hover to pause · Use ‹ › or click any card for quick view & registration",
  },
  ja: {
    openFilter: (n: number) => `受付中 (${n})`,
    dtnFilter: (n: number) => `青年団 (${n})`,
    pauseStream: "一時停止",
    resumeStream: "再生",
    prevAria: "前のイベントへ",
    nextAria: "次のイベントへ",
    streamHint: "ホバーで停止 · ‹ › ボタンまたはクリックで詳細・参加登録",
  },
} as const;

export function HomeEventsSection({
  allClubs = [],
  featuredEvents,
  spotlightEventId,
  eventsPending,
  onPreviewEvent,
}: {
  allClubs?: ClubItem[];
  featuredEvents: EventItem[];
  spotlightEventId?: string;
  eventsPending: boolean;
  onPreviewEvent?: (event: EventItem, isSpotlight?: boolean) => void;
}) {
  const { locale } = useI18n();
  const m = HOME_MESSAGES[locale];
  const copy = EVENTS_STREAM_COPY[locale];
  const [filter, setFilter] = useState<HomeEventFilter>("all");
  const [streamPaused, setStreamPaused] = useState(false);
  const [manualBrowse, setManualBrowse] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const viewportRef = useRef<HTMLDivElement>(null);
  const { formatDate, formatDayMonth, formatTimeRange } = useHomeEventDateFormat();
  const mediaCatalog = useClubMediaCatalog(true);
  const publicSystemStatus = usePublicSystemStatus();

  const clubById = useMemo(() => {
    const map = new Map<string, ClubItem>();
    for (const c of allClubs) map.set(c.id, c);
    return map;
  }, [allClubs]);

  const openEventsCount = useMemo(
    () =>
      featuredEvents.filter((ev) => resolveEffectiveEventStatus(ev) === "OPEN_REGISTRATION").length,
    [featuredEvents],
  );
  const dtnEventsCount = useMemo(
    () => featuredEvents.filter((ev) => isYouthUnionCode(ev.clubCode)).length,
    [featuredEvents],
  );
  const ctvEventsCount = useMemo(
    () =>
      featuredEvents.filter(
        (ev) => ev.allowCtv && resolveEffectiveEventStatus(ev) === "OPEN_REGISTRATION",
      ).length,
    [featuredEvents],
  );

  const visibleEvents = useMemo(() => {
    const filtered =
      filter === "open"
        ? featuredEvents.filter((ev) => resolveEffectiveEventStatus(ev) === "OPEN_REGISTRATION")
        : filter === "dtn"
          ? featuredEvents.filter((ev) => isYouthUnionCode(ev.clubCode))
          : filter === "ctv"
            ? featuredEvents.filter(
                (ev) => ev.allowCtv && resolveEffectiveEventStatus(ev) === "OPEN_REGISTRATION",
              )
            : featuredEvents;
    if (!spotlightEventId) return filtered;
    const spotlightIdx = filtered.findIndex((ev) => ev.id === spotlightEventId);
    if (spotlightIdx <= 0) return filtered;
    return [
      filtered[spotlightIdx],
      ...filtered.slice(0, spotlightIdx),
      ...filtered.slice(spotlightIdx + 1),
    ];
  }, [featuredEvents, filter, spotlightEventId]);

  const shouldMarquee = visibleEvents.length >= 2;
  const rawSecondsPerCard = publicSystemStatus.data?.homeEventsMarqueeSecondsPerCard ?? 9;
  const secondsPerCard = Math.max(3, Math.min(30, Math.round(rawSecondsPerCard)));
  const marqueeDurationSec = Math.max(
    secondsPerCard * 5,
    Math.round(visibleEvents.length * secondsPerCard),
  );

  const resolveCover = (ev: EventItem, idx: number): string | null => {
    const isDtn = isYouthUnionCode(ev.clubCode);
    const clubMedia = mediaCatalog.data?.clubs[clubSlugFromCode(ev.clubCode)];
    const clubCoverFallback = clubById.get(ev.clubId)?.coverUrl;
    const galleryFallback = clubMedia?.gallery.length
      ? clubMedia.gallery[idx % clubMedia.gallery.length]
      : clubMedia?.cover;
    const candidates = [
      resolveMediaUrl(ev.coverImageUrl),
      isDtn ? "/images/intro/campus-awards.jpg" : galleryFallback,
      resolveMediaUrl(clubCoverFallback),
    ].filter((u): u is string => Boolean(u));
    return candidates.find((u) => !failedImages[`${ev.id}:${u}`]) ?? null;
  };

  const stepManualScroll = (direction: -1 | 1) => {
    if (!manualBrowse) {
      setManualBrowse(true);
      setStreamPaused(true);
      requestAnimationFrame(() => {
        viewportRef.current?.scrollBy({ left: direction * 352, behavior: "smooth" });
      });
      return;
    }
    viewportRef.current?.scrollBy({ left: direction * 352, behavior: "smooth" });
  };

  const toggleStream = () => {
    if (streamPaused || manualBrowse) {
      setManualBrowse(false);
      setStreamPaused(false);
    } else {
      setStreamPaused(true);
    }
  };

  const renderCard = (ev: EventItem, idx: number, isDuplicate: boolean) => (
    <HomeEventStreamCard
      key={`${isDuplicate ? "dup" : "main"}-${ev.id}`}
      ev={ev}
      coverSrc={resolveCover(ev, idx)}
      isSpotlight={Boolean(spotlightEventId && ev.id === spotlightEventId)}
      isDuplicate={isDuplicate}
      formatDate={formatDate}
      formatDayMonth={formatDayMonth}
      formatTimeRange={formatTimeRange}
      onError={(key) => setFailedImages((prev) => ({ ...prev, [key]: true }))}
      onPreviewEvent={onPreviewEvent}
    />
  );

  const hasFilters = openEventsCount > 0 || ctvEventsCount > 0 || dtnEventsCount > 0;
  const isPaused = streamPaused || manualBrowse;

  return (
    <section
      id="su-kien-ctv"
      className="home-band-seigaiha scroll-mt-[74px] py-7 sm:py-9"
    >
      <div className="mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
      <div className="flex flex-col justify-between gap-3.5 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary sm:text-[13px]">
            <span className="relative flex size-2">
              {!isPaused && shouldMarquee && (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/60" />
              )}
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            <span>{m.eventsSection.kicker}</span>
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold leading-[1.15] text-foreground sm:text-[32px]">
            {formatLocalizedCopy(m.eventsSection.title, locale)}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap">
          {hasFilters && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-card p-1" data-ui="event-filter">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 sm:text-[13px] ${
                  filter === "all" ? "bg-primary text-primary-foreground" : "text-slate-700 hover:text-foreground"
                }`}
              >
                {m.eventsSection.filterAll(featuredEvents.length)}
              </button>
              {openEventsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter("open")}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 sm:text-[13px] ${
                    filter === "open" ? "bg-primary text-primary-foreground" : "text-slate-700 hover:text-foreground"
                  }`}
                >
                  {copy.openFilter(openEventsCount)}
                </button>
              )}
              {dtnEventsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter("dtn")}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 sm:text-[13px] ${
                    filter === "dtn" ? "bg-primary text-primary-foreground" : "text-slate-700 hover:text-foreground"
                  }`}
                >
                  {copy.dtnFilter(dtnEventsCount)}
                </button>
              )}
              {ctvEventsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter("ctv")}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 sm:text-[13px] ${
                    filter === "ctv" ? "bg-primary text-primary-foreground" : "text-slate-700 hover:text-foreground"
                  }`}
                >
                  {m.eventsSection.filterCtv(ctvEventsCount)}
                </button>
              )}
            </div>
          )}

          {shouldMarquee && (
            <div className="inline-flex items-center gap-1.5">
              <div className="inline-flex overflow-hidden rounded-xl border border-slate-200 bg-card">
                <button
                  type="button"
                  data-ui="event-scroll-prev"
                  aria-label={copy.prevAria}
                  onClick={() => stepManualScroll(-1)}
                  className="grid size-9 place-items-center text-slate-700 transition-colors hover:bg-muted hover:text-primary"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  data-ui="event-scroll-next"
                  aria-label={copy.nextAria}
                  onClick={() => stepManualScroll(1)}
                  className="grid size-9 place-items-center border-l border-slate-200 text-slate-700 transition-colors hover:bg-muted hover:text-primary"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <button
                type="button"
                data-ui="event-marquee-toggle"
                aria-pressed={isPaused}
                onClick={toggleStream}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
              >
                {isPaused ? <Play size={13} className="text-primary" /> : <Pause size={13} className="text-primary" />}
                <span>{isPaused ? copy.resumeStream : copy.pauseStream}</span>
              </button>
            </div>
          )}

          <Link
            href="/events"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2 py-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <span>{m.eventsSection.openPortal}</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      {eventsPending ? (
        <div className="mt-5 flex gap-5 overflow-hidden">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-[316px] w-[300px] shrink-0 rounded-2xl border border-slate-200/70 bg-card sm:w-[332px]" />
          ))}
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-border/60 bg-card p-8 text-center text-sm text-muted-foreground">
          {m.eventsSection.empty}
        </div>
      ) : shouldMarquee ? (
        <div className="mt-5">
          {manualBrowse ? (
            <div
              ref={viewportRef}
              data-ui="event-marquee-viewport"
              className="-mx-2 flex gap-5 overflow-x-auto scroll-smooth px-2 pb-2 pt-1"
            >
              {visibleEvents.map((ev, idx) => renderCard(ev, idx, false))}
            </div>
          ) : (
            <div className="event-marquee-viewport -mx-2 px-2 py-1" data-ui="event-marquee-viewport">
              <div
                className="event-marquee-track"
                data-ui="event-marquee-track"
                data-paused={isPaused ? "true" : "false"}
                style={{ "--marquee-duration": `${marqueeDurationSec}s` } as CSSProperties}
              >
                <div className="flex shrink-0 gap-5 pr-5">
                  {visibleEvents.map((ev, idx) => renderCard(ev, idx, false))}
                </div>
                <div className="flex shrink-0 gap-5 pr-5" aria-hidden="true">
                  {visibleEvents.map((ev, idx) => renderCard(ev, idx, true))}
                </div>
              </div>
            </div>
          )}
          <p className="mt-2.5 text-center text-[11.5px] font-medium text-muted-foreground">
            {copy.streamHint}
          </p>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap gap-5">
          {visibleEvents.map((ev, idx) => renderCard(ev, idx, false))}
        </div>
      )}
      </div>
    </section>
  );
}
