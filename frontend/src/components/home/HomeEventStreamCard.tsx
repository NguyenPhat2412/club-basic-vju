"use client";

import Link from "next/link";
import { ArrowRight, Calendar, Eye, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { resolveEffectiveEventStatus, resolveEventTypeLabel } from "@/forms/event/event-form";
import { HOME_MESSAGES } from "@/i18n/home-messages";
import { isYouthUnionCode } from "@/lib/club/youth-union";
import { useI18n } from "@/providers/I18nContext";
import { EventItem } from "@/types";
import { DbText } from "./DbText";

export const HOME_EVENT_CARD_COPY = {
  vi: {
    dtnBadge: "Đoàn TN Trường",
    spotlightBadge: "Tâm điểm",
    statusOpen: "Đang mở đăng ký",
    statusClosed: "Đã đóng đăng ký",
    statusCompleted: "Đã kết thúc",
    quickViewBtn: "Xem nhanh",
  },
  en: {
    dtnBadge: "VJU Youth Union",
    spotlightBadge: "Spotlight",
    statusOpen: "Open",
    statusClosed: "Closed",
    statusCompleted: "Completed",
    quickViewBtn: "Quick view",
  },
  ja: {
    dtnBadge: "VJU 青年団",
    spotlightBadge: "注目",
    statusOpen: "受付中",
    statusClosed: "締切",
    statusCompleted: "終了",
    quickViewBtn: "クイック表示",
  },
} as const;

interface HomeEventStreamCardProps {
  ev: EventItem;
  coverSrc: string | null;
  isSpotlight: boolean;
  isDuplicate: boolean;
  formatDate: (iso?: string) => string;
  formatDayMonth: (iso?: string) => string;
  formatTimeRange: (start?: string, end?: string) => string;
  onError: (key: string) => void;
  onPreviewEvent?: (event: EventItem, isSpotlight?: boolean) => void;
}

export function HomeEventStreamCard({
  ev,
  coverSrc,
  isSpotlight,
  isDuplicate,
  formatDate,
  formatDayMonth,
  formatTimeRange,
  onError,
  onPreviewEvent,
}: HomeEventStreamCardProps) {
  const { locale } = useI18n();
  const m = HOME_MESSAGES[locale];
  const copy = HOME_EVENT_CARD_COPY[locale];
  const typeLabel = resolveEventTypeLabel(ev);
  const isDtn = isYouthUnionCode(ev.clubCode);
  const effectiveStatus = resolveEffectiveEventStatus(ev);
  const isOpen = effectiveStatus === "OPEN_REGISTRATION";
  const isCompleted = effectiveStatus === "COMPLETED";
  const tabIdx = isDuplicate ? -1 : undefined;

  const statusBadge = isOpen
    ? {
        label: copy.statusOpen,
        cls: "bg-primary text-primary-foreground shadow-xs",
      }
    : isCompleted
      ? {
          label: copy.statusCompleted,
          cls: "bg-slate-900/80 text-white backdrop-blur-2xs",
        }
      : {
          label: copy.statusClosed,
          cls: "border border-slate-300/80 bg-card/95 text-slate-800 shadow-xs",
        };

  return (
    <article
      data-ui={isDuplicate ? undefined : "home-event-stream-card"}
      className={`group flex w-[300px] shrink-0 flex-col overflow-hidden rounded-2xl border bg-card transition-all sm:w-[332px] ${
        isSpotlight
          ? "border-primary/40 ring-1 ring-primary/15 shadow-xs hover:border-primary/60"
          : "border-slate-200/90 hover:border-primary/35 hover:shadow-xs"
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
            onError={() => onError(`${ev.id}:${coverSrc}`)}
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
          <span
            data-ui={isDuplicate ? undefined : "home-event-status-badge"}
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusBadge.cls}`}
          >
            {statusBadge.label}
          </span>
          {isSpotlight && (
            <span className="inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-0.5 text-[11px] font-bold text-primary shadow-xs">
              <Sparkles size={10} /> {copy.spotlightBadge}
            </span>
          )}
          {isDtn && (
            <span className="inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-0.5 text-[11px] font-bold text-primary shadow-xs">
              <ShieldCheck size={11} /> {copy.dtnBadge}
            </span>
          )}
          {ev.allowCtv && isOpen && (
            <span className="rounded-full border border-primary/20 bg-card/95 px-2.5 py-0.5 text-[11px] font-bold text-primary shadow-xs">
              {m.eventsSection.ctvOpenBadge}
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
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-secondary px-2.5 py-1 font-semibold text-secondary-foreground transition-colors hover:bg-muted hover:text-primary"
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
}
