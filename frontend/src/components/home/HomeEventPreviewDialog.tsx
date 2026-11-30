"use client";

import Link from "next/link";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import { useEffect, useState } from "react";
import { ArrowRight, Calendar, Clock, MapPin, ShieldCheck, Sparkles, Users, X } from "lucide-react";
import { useClubMediaCatalog } from "@/components/shared/ClubMedia";
import { EVENT_TYPE_LABELS } from "@/forms/event/event-form";
import { HOME_MESSAGES } from "@/i18n/home-messages";
import { isYouthUnionCode } from "@/lib/club/youth-union";
import { clubSlugFromCode, resolveMediaUrl } from "@/lib/media";
import { useI18n } from "@/providers/I18nContext";
import { ClubItem, EventItem } from "@/types";
import { DbText } from "./DbText";
import { useHomeEventDateFormat } from "./useHomeEventDateFormat";

const DIALOG_COPY = {
  vi: {
    spotlightBadge: "Sự kiện tâm điểm",
    dtnBadge: "Đoàn TN Trường",
    publicBadge: "Mở tham dự toàn trường",
    closeAria: "Đóng xem nhanh sự kiện",
    laterBtn: "Để sau",
    closeBtn: "Đóng",
    allEventsBtn: "Tất cả sự kiện",
    registerBtn: "Xem chi tiết & Đăng ký",
    timeLabel: "Thời gian",
    locationLabel: "Địa điểm",
    quotaLabel: "Chỉ tiêu",
    deadlineLabel: "Hạn đăng ký",
    fallbackDesc: "Sự kiện chính thức thuộc hệ sinh thái CLB & Đoàn Thanh niên Trường Đại học Việt Nhật.",
  },
  en: {
    spotlightBadge: "Featured Spotlight",
    dtnBadge: "VJU Youth Union",
    publicBadge: "Open Campus Event",
    closeAria: "Close event preview",
    laterBtn: "Maybe later",
    closeBtn: "Close",
    allEventsBtn: "All events",
    registerBtn: "View Details & Register",
    timeLabel: "Schedule",
    locationLabel: "Venue",
    quotaLabel: "Capacity",
    deadlineLabel: "Deadline",
    fallbackDesc: "Official campus event hosted within the Vietnam Japan University club ecosystem.",
  },
  ja: {
    spotlightBadge: "注目イベント",
    dtnBadge: "VJU 青年団",
    publicBadge: "全学参加可能",
    closeAria: "イベント詳細を閉じる",
    laterBtn: "あとで見る",
    closeBtn: "閉じる",
    allEventsBtn: "イベント一覧",
    registerBtn: "詳細・参加登録へ",
    timeLabel: "開催日時",
    locationLabel: "会場",
    quotaLabel: "定員",
    deadlineLabel: "締切",
    fallbackDesc: "日越大学（VJU）学生クラブ・青年団の公式イベントです。",
  },
} as const;

export function HomeEventPreviewDialog({
  event,
  club,
  isSpotlight = false,
  onClose,
}: {
  event: EventItem;
  club?: ClubItem | null;
  isSpotlight?: boolean;
  onClose: () => void;
}) {
  const { locale } = useI18n();
  const m = HOME_MESSAGES[locale];
  const copy = DIALOG_COPY[locale];
  const { formatDate, formatDayMonth, formatTimeRange } = useHomeEventDateFormat();
  const mediaCatalog = useClubMediaCatalog(true);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const isDtn = isYouthUnionCode(event.clubCode);
  const typeLabel = EVENT_TYPE_LABELS[event.eventType];
  const clubMedia = mediaCatalog.data?.clubs[clubSlugFromCode(event.clubCode)];
  const candidates = [
    resolveMediaUrl(event.coverImageUrl),
    isDtn ? "/images/intro/campus-awards.jpg" : clubMedia?.gallery?.[0] ?? clubMedia?.cover,
    resolveMediaUrl(club?.coverUrl),
  ].filter((u): u is string => Boolean(u));
  const coverSrc = candidates.find((u) => !failedUrls[u]) ?? null;
  const allowPublic = event.allowPublicAttendees ?? event.allowCtv;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-preview-title"
      data-ui={isSpotlight ? "event-spotlight-popup" : "event-quick-preview"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px] fade-in"
      onClick={onClose}
    >
      <div
        className="max-h-[90svh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-52 w-full overflow-hidden bg-slate-900 sm:h-60">
          {coverSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverSrc}
              alt={event.title}
              onError={() => setFailedUrls((prev) => ({ ...prev, [coverSrc]: true }))}
              className="size-full object-cover"
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2 bg-linear-to-br from-primary via-primary-hover to-secondary-foreground text-white">
              <Calendar size={32} />
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-white/80">
                {event.clubCode || "VJU EVENT"}
              </span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-slate-950/75 via-slate-950/20 to-transparent" />

          <button
            type="button"
            aria-label={copy.closeAria}
            onClick={onClose}
            className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-slate-950/65 text-white transition-colors hover:bg-slate-950"
          >
            <X size={17} />
          </button>

          <div className="absolute left-4 top-4 flex flex-wrap items-center gap-1.5 pr-12">
            {isSpotlight && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground shadow-xs">
                <Sparkles size={12} /> {copy.spotlightBadge}
              </span>
            )}
            {isDtn && (
              <span className="inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-xs font-bold text-primary shadow-xs">
                <ShieldCheck size={12} /> {copy.dtnBadge}
              </span>
            )}
            {event.allowCtv ? (
              <span className="rounded-full border border-primary/20 bg-card/95 px-2.5 py-1 text-xs font-bold text-primary shadow-xs">
                {m.eventsSection.ctvOpenBadge}
              </span>
            ) : allowPublic ? (
              <span className="rounded-full bg-card/95 px-2.5 py-1 text-xs font-semibold text-foreground shadow-xs">
                {copy.publicBadge}
              </span>
            ) : null}
          </div>

          <div className="absolute inset-x-5 bottom-4">
            <p className="text-xs font-semibold text-primary-on-dark">
              <DbText value={event.clubName} />
              {typeLabel ? (
                <>
                  {" · "}
                  <DbText value={typeLabel} />
                </>
              ) : null}
            </p>
            <h3
              id="event-preview-title"
              className="mt-1 font-serif text-xl font-semibold leading-snug text-white sm:text-2xl"
            >
              <DbText value={event.title} />
            </h3>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="grid gap-2.5 rounded-2xl border border-border/80 bg-background p-4 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 text-xs">
              <Calendar size={15} className="mt-0.5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="font-semibold text-muted-foreground">{copy.timeLabel}</p>
                <p className="mt-0.5 font-mono font-bold text-foreground tabular-nums">
                  {formatDate(event.startTime)} · {formatTimeRange(event.startTime, event.endTime)}
                </p>
              </div>
            </div>

            {event.location && (
              <div className="flex items-start gap-2.5 text-xs">
                <MapPin size={15} className="mt-0.5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="font-semibold text-muted-foreground">{copy.locationLabel}</p>
                  <p className="mt-0.5 font-semibold text-foreground">
                    <DbText value={event.location} />
                  </p>
                </div>
              </div>
            )}

            {event.maxParticipants ? (
              <div className="flex items-start gap-2.5 text-xs">
                <Users size={15} className="mt-0.5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="font-semibold text-muted-foreground">{copy.quotaLabel}</p>
                  <p className="mt-0.5 font-semibold text-foreground tabular-nums">
                    {m.eventsSection.quota(event.maxParticipants)}
                  </p>
                </div>
              </div>
            ) : null}

            {event.registrationDeadline ? (
              <div className="flex items-start gap-2.5 text-xs">
                <Clock size={15} className="mt-0.5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="font-semibold text-muted-foreground">{copy.deadlineLabel}</p>
                  <p className="mt-0.5 font-semibold text-foreground tabular-nums">
                    {m.eventsSection.deadline(formatDayMonth(event.registrationDeadline))}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <p className="mt-4 line-clamp-5 whitespace-pre-line text-sm leading-6 text-slate-700">
            {event.description?.trim() ? <DbText value={event.description} /> : copy.fallbackDesc}
          </p>

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href="/events"
              onClick={onClose}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-primary hover:underline sm:justify-start sm:text-sm"
            >
              <span>{copy.allEventsBtn}</span>
              <ArrowRight size={14} />
            </Link>

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                className="group relative inline-flex h-11 items-center justify-center overflow-hidden rounded-xl border border-primary/25 bg-card px-5 text-sm font-semibold text-secondary-foreground ring-1 ring-inset ring-primary/10 transition-colors hover:border-primary/45 hover:bg-accent/55 hover:text-primary"
              >
                <VjuButtonOrnament variant="pill" tone="onLight" />
                <span className="relative z-10">{isSpotlight ? copy.laterBtn : copy.closeBtn}</span>
              </button>
              <Link
                href={`/events?eventId=${event.id}`}
                onClick={onClose}
                className="group relative inline-flex h-11 items-center justify-center gap-2 overflow-hidden rounded-xl border border-primary-on-dark/30 bg-primary px-5 text-sm font-semibold text-primary-foreground ring-1 ring-inset ring-white/15 transition-colors hover:bg-primary-hover"
              >
                <VjuButtonOrnament variant="pill" tone="onPrimary" />
                <span className="relative z-10">{copy.registerBtn}</span>
                <ArrowRight size={15} className="relative z-10" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
