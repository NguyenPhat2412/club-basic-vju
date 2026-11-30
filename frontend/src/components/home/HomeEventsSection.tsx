"use client";

import Link from "next/link";
import { CSSProperties, useMemo, useState } from "react";
import { ArrowRight, Calendar, Eye, MapPin, Pause, Play, ShieldCheck, Sparkles } from "lucide-react";
import { usePublicSystemStatus } from "@/components/layout/SystemGlobalBanner";
import { useClubMediaCatalog } from "@/components/shared/ClubMedia";
import { EVENT_TYPE_LABELS } from "@/forms/event/event-form";
import { HOME_MESSAGES } from "@/i18n/home-messages";
import { isYouthUnionCode } from "@/lib/club/youth-union";
import { clubSlugFromCode, resolveMediaUrl } from "@/lib/media";
import { useI18n } from "@/providers/I18nContext";
import { ClubItem, EventItem } from "@/types";
import { DbText, formatLocalizedCopy } from "./DbText";
import { useHomeEventDateFormat } from "./useHomeEventDateFormat";

type HomeEventFilter = "all" | "dtn" | "ctv";

const EVENTS_STREAM_COPY = {
  vi: {
    dtnFilter: (n: number) => `Đoàn TN (${n})`,
    dtnBadge: "Đoàn TN Trường",
    spotlightBadge: "Tâm điểm",
    publicBadge: "Mở tham dự toàn trường",
    quickViewBtn: "Xem nhanh",
    pauseStream: "Tạm dừng",
    resumeStream: "Chạy tiếp",
    streamHint: "Di chuột vào thẻ để tạm dừng · Bấm vào sự kiện để xem nhanh & đăng ký",
  },
  en: {
    dtnFilter: (n: number) => `Youth Union (${n})`,
    dtnBadge: "VJU Youth Union",
    spotlightBadge: "Spotlight",
    publicBadge: "Open Campus Event",
    quickViewBtn: "Quick view",
    pauseStream: "Pause",
    resumeStream: "Resume",
    streamHint: "Hover any card to pause · Click an event for quick view & registration",
  },
  ja: {
    dtnFilter: (n: number) => `青年団 (${n})`,
    dtnBadge: "VJU 青年団",
    spotlightBadge: "注目",
    publicBadge: "全学参加可能",
    quickViewBtn: "クイック表示",
    pauseStream: "一時停止",
    resumeStream: "再生",
    streamHint: "カードにカーソルを合わせると停止 · クリックで詳細・参加登録",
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
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const { formatDate, formatDayMonth, formatTimeRange } = useHomeEventDateFormat();
  const mediaCatalog = useClubMediaCatalog(true);
  const publicSystemStatus = usePublicSystemStatus();

  const clubById = useMemo(() => {
    const map = new Map<string, ClubItem>();
    for (const c of allClubs) map.set(c.id, c);
    return map;
  }, [allClubs]);

  const dtnEventsCount = useMemo(
    () => featuredEvents.filter((ev) => isYouthUnionCode(ev.clubCode)).length,
    [featuredEvents],
  );
  const ctvEventsCount = useMemo(
    () => featuredEvents.filter((ev) => ev.allowCtv).length,
    [featuredEvents],
  );

  const visibleEvents = useMemo(() => {
    const filtered =
      filter === "dtn"
        ? featuredEvents.filter((ev) => isYouthUnionCode(ev.clubCode))
        : filter === "ctv"
          ? featuredEvents.filter((ev) => ev.allowCtv)
          : featuredEvents;
    if (!spotlightEventId) return filtered;
    const spotlightIdx = filtered.findIndex((ev) => ev.id === spotlightEventId);
    if (spotlightIdx <= 0) return filtered;
    return [filtered[spotlightIdx], ...filtered.slice(0, spotlightIdx), ...filtered.slice(spotlightIdx + 1)];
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

  const renderEventCard = (ev: EventItem, idx: number, isDuplicate: boolean) => {
    const typeLabel = EVENT_TYPE_LABELS[ev.eventType];
    const isDtn = isYouthUnionCode(ev.clubCode);
    const isSpotlight = Boolean(spotlightEventId && ev.id === spotlightEventId);
    const coverSrc = resolveCover(ev, idx);
    const allowPublic = ev.allowPublicAttendees ?? ev.allowCtv;
    const tabIdx = isDuplicate ? -1 : undefined;

    return (
      <article
        key={`${isDuplicate ? "dup" : "main"}-${ev.id}`}
        data-ui={isDuplicate ? undefined : "home-event-stream-card"}
        className={`group flex w-[300px] shrink-0 flex-col overflow-hidden rounded-2xl border bg-card transition-all sm:w-[332px] ${
          isSpotlight
            ? "border-primary/40 ring-1 ring-primary/15 shadow-xs hover:border-primary/60"
            : "border-border/75 hover:border-primary/35 hover:shadow-xs"
        }`}
      >
        <button
          type="button"
          tabIndex={tabIdx}
          onClick={() => onPreviewEvent?.(ev, isSpotlight)}
          className="relative h-40 w-full overflow-hidden bg-secondary text-left"
        >
          {coverSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverSrc}
              alt={ev.title}
              loading="lazy"
              onError={() =>
                setFailedImages((prev) => ({ ...prev, [`${ev.id}:${coverSrc}`]: true }))
              }
              className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-1.5 bg-linear-to-br from-primary/10 via-accent to-secondary text-primary">
              <Calendar size={24} />
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
                {ev.clubCode || "VJU EVENT"}
              </span>
            </div>
          )}
          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            {isSpotlight && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-bold text-primary-foreground shadow-xs">
                <Sparkles size={10} /> {copy.spotlightBadge}
              </span>
            )}
            {isDtn && (
              <span className="inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-0.5 text-[11px] font-bold text-primary shadow-xs">
                <ShieldCheck size={11} /> {copy.dtnBadge}
              </span>
            )}
            {ev.allowCtv ? (
              <span className="rounded-full border border-primary/20 bg-card/95 px-2.5 py-0.5 text-[11px] font-bold text-primary shadow-xs">
                {m.eventsSection.ctvOpenBadge}
              </span>
            ) : allowPublic ? (
              <span className="rounded-full border border-border bg-card/95 px-2.5 py-0.5 text-[11px] font-semibold text-foreground shadow-xs">
                {copy.publicBadge}
              </span>
            ) : (
              <span className="rounded-full bg-card/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                {m.eventsSection.clubEventBadge}
              </span>
            )}
          </div>
        </button>

        <div className="flex flex-1 flex-col justify-between gap-3 p-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="truncate font-bold text-primary">
                <DbText value={ev.clubName} />
              </span>
              <span className="shrink-0 text-muted-foreground">
                {typeLabel ? <DbText value={typeLabel} /> : m.eventsSection.defaultType}
              </span>
            </div>
            <button
              type="button"
              tabIndex={tabIdx}
              onClick={() => onPreviewEvent?.(ev, isSpotlight)}
              className="block text-left"
            >
              <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
                <DbText value={ev.title} />
              </h3>
            </button>
            <div className="space-y-1 pt-0.5 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5 font-mono text-[11.5px] font-semibold text-foreground">
                <Calendar size={12} className="shrink-0 text-primary" />
                <span>
                  {formatDate(ev.startTime)} · {formatTimeRange(ev.startTime, ev.endTime)}
                </span>
              </p>
              {ev.location && (
                <p className="flex items-center gap-1.5 truncate">
                  <MapPin size={12} className="shrink-0 text-primary" />
                  <span className="truncate">
                    <DbText value={ev.location} />
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
            {onPreviewEvent ? (
              <button
                type="button"
                tabIndex={tabIdx}
                onClick={() => onPreviewEvent(ev, isSpotlight)}
                className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 font-semibold text-secondary-foreground transition-colors hover:bg-muted hover:text-primary"
              >
                <Eye size={12} />
                <span>{copy.quickViewBtn}</span>
              </button>
            ) : (
              <span className="text-muted-foreground tabular-nums">
                {ev.registrationDeadline
                  ? m.eventsSection.deadline(formatDayMonth(ev.registrationDeadline))
                  : ""}
              </span>
            )}
            <Link
              href={`/events?eventId=${ev.id}`}
              tabIndex={tabIdx}
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary hover:underline"
            >
              <span>{m.eventsSection.detailsLink}</span>
              <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section
      id="su-kien-ctv"
      className="mx-auto max-w-[1380px] scroll-mt-[74px] px-5 pb-8 pt-5 sm:px-8 sm:pb-9 sm:pt-6 lg:px-12"
    >
      <div className="flex flex-col justify-between gap-3.5 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary sm:text-[13px]">
            <span className="relative flex size-2">
              {!streamPaused && shouldMarquee && (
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
          {(ctvEventsCount > 0 || dtnEventsCount > 0) && (
            <div className="inline-flex rounded-xl border border-border/70 bg-card p-1" data-ui="event-filter">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 sm:text-[13px] ${
                  filter === "all" ? "bg-primary text-primary-foreground" : "text-slate-700 hover:text-foreground"
                }`}
              >
                {m.eventsSection.filterAll(featuredEvents.length)}
              </button>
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
            <button
              type="button"
              data-ui="event-marquee-toggle"
              aria-pressed={streamPaused}
              onClick={() => setStreamPaused((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/70 bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
            >
              {streamPaused ? <Play size={13} className="text-primary" /> : <Pause size={13} className="text-primary" />}
              <span>{streamPaused ? copy.resumeStream : copy.pauseStream}</span>
            </button>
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
            <div key={idx} className="h-[316px] w-[300px] shrink-0 rounded-2xl bg-card sm:w-[332px]" />
          ))}
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-border/60 bg-card p-8 text-center text-sm text-muted-foreground">
          {m.eventsSection.empty}
        </div>
      ) : shouldMarquee ? (
        <div className="mt-5">
          <div className="event-marquee-viewport -mx-2 px-2 py-1" data-ui="event-marquee-viewport">
            <div
              className="event-marquee-track"
              data-ui="event-marquee-track"
              data-paused={streamPaused ? "true" : "false"}
              style={{ "--marquee-duration": `${marqueeDurationSec}s` } as CSSProperties}
            >
              <div className="flex shrink-0 gap-5 pr-5">
                {visibleEvents.map((ev, idx) => renderEventCard(ev, idx, false))}
              </div>
              <div className="flex shrink-0 gap-5 pr-5" aria-hidden="true">
                {visibleEvents.map((ev, idx) => renderEventCard(ev, idx, true))}
              </div>
            </div>
          </div>
          <p className="mt-2.5 text-center text-[11.5px] font-medium text-muted-foreground">
            {copy.streamHint}
          </p>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap gap-5">
          {visibleEvents.map((ev, idx) => renderEventCard(ev, idx, false))}
        </div>
      )}
    </section>
  );
}
