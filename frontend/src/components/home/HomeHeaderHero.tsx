"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Calendar, ChevronLeft, ChevronRight, MapPin, Sparkles } from "lucide-react";
import { AuthModalMode } from "@/components/auth/AuthModal";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import { HOME_MESSAGES } from "@/i18n/home-messages";
import { useI18n } from "@/providers/I18nContext";
import { EventItem, SessionUser } from "@/types";
import { DbText } from "./DbText";
import { HomeSiteHeader } from "./HomeSiteHeader";
import { useHomeEventDateFormat } from "./useHomeEventDateFormat";

const SLIDE_INTERVAL_MS = 6500;

const STREAMLINED_HERO = {
  vi: {
    titlePrefix: "Tìm nơi ",
    titleHighlight: "bạn thuộc về.",
    subtitle:
      "Khám phá 12+ câu lạc bộ và Đoàn Thanh niên VJU, đăng ký sự kiện nổi bật và ứng tuyển trực tuyến theo ban chuyên môn.",
    applyCta: "Khám phá sự kiện",
    clubsCta: "Tìm câu lạc bộ",
    scheduleCta: "Công việc & Lịch cá nhân",
    scrollMore: "Tìm hiểu thêm",
    scrollAria: "Cuộn xuống khám phá sự kiện và câu lạc bộ",
    spotlightLabel: "Sự kiện tâm điểm",
    spotlightAction: "Xem nhanh",
    statClubsLabel: "CLB & Đoàn Thanh niên",
    statEventsLabel: "Sự kiện đang mở",
    statPastEventsLabel: "Hoạt động đã tổ chức",
    statCtvTag: (n: number) => `${n} tuyển CTV`,
    statDeptsVal: "2 NV",
    statDeptsLabel: "Nguyện vọng ban trực tuyến",
    statOpsVal: "100%",
    statOpsLabel: "Vận hành số tập trung",
  },
  en: {
    titlePrefix: "Find where ",
    titleHighlight: "you belong.",
    subtitle:
      "Explore 12+ VJU student clubs and Youth Union units, register for featured events, and apply online by department.",
    applyCta: "Explore Events",
    clubsCta: "Browse Clubs",
    scheduleCta: "Tasks & Personal Schedule",
    scrollMore: "Explore more",
    scrollAria: "Scroll down to explore events and clubs",
    spotlightLabel: "Featured Event",
    spotlightAction: "Quick view",
    statClubsLabel: "Clubs & Youth Union",
    statEventsLabel: "Open Events",
    statPastEventsLabel: "Campus Activities",
    statCtvTag: (n: number) => `${n} CTV open`,
    statDeptsVal: "2 Picks",
    statDeptsLabel: "Online Dept. Choices",
    statOpsVal: "100%",
    statOpsLabel: "Digital Operations",
  },
  ja: {
    titlePrefix: "自分の居場所を",
    titleHighlight: "見つけよう。",
    subtitle:
      "VJUの12以上の学生クラブ・青年団を探索し、注目イベントへの参加登録や希望部署へのオンライン応募ができます。",
    applyCta: "イベントを見る",
    clubsCta: "クラブを探す",
    scheduleCta: "タスク・個人スケジュール",
    scrollMore: "詳しく見る",
    scrollAria: "下にスクロールしてイベントとクラブを見る",
    spotlightLabel: "注目イベント",
    spotlightAction: "クイック表示",
    statClubsLabel: "クラブ・青年団",
    statEventsLabel: "開催中イベント",
    statPastEventsLabel: "開催実績イベント",
    statCtvTag: (n: number) => `CTV募集 ${n}件`,
    statDeptsVal: "第2志望",
    statDeptsLabel: "オンライン部署応募",
    statOpsVal: "100%",
    statOpsLabel: "デジタル一元運営",
  },
} as const;

interface HomeHeaderHeroProps {
  user?: SessionUser;
  totalClubs?: number;
  totalEvents?: number;
  openEventsCount?: number;
  ctvEventsCount?: number;
  spotlightEvent?: EventItem | null;
  onOpenSpotlightEvent?: () => void;
  menuOpen: boolean;
  setMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  openAuthModal: (mode: AuthModalMode) => void;
  signOut: () => void;
}

export function HomeHeaderHero({
  user,
  totalClubs,
  totalEvents,
  openEventsCount = 0,
  ctvEventsCount = 0,
  spotlightEvent,
  onOpenSpotlightEvent,
  menuOpen,
  setMenuOpen,
  openAuthModal,
  signOut,
}: HomeHeaderHeroProps) {
  const { locale } = useI18n();
  const m = HOME_MESSAGES[locale];
  const heroCopy = STREAMLINED_HERO[locale];
  const slides = m.hero.slides;
  const [activeSlide, setActiveSlide] = useState(0);
  const { formatDate, formatTimeRange } = useHomeEventDateFormat();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(
      () => setActiveSlide((i) => (i + 1) % slides.length),
      SLIDE_INTERVAL_MS
    );
    return () => window.clearInterval(timer);
  }, [activeSlide, slides.length]);

  const currentSlide = slides[activeSlide] ?? slides[0];

  const scrollToShowcase = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    document.getElementById("su-kien-ctv")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      <div className="bg-primary px-4 py-1.5 text-center text-[12.5px] font-medium text-primary-foreground">
        <span>{m.topBar.university}</span>
        <span className="hidden sm:inline">
          {" · "}
          <span className="font-semibold text-primary-on-dark">{m.topBar.campuses}</span>
        </span>
      </div>

      <HomeSiteHeader
        user={user}
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        openAuthModal={openAuthModal}
        signOut={signOut}
      />

      <section className="relative isolate min-h-[400px] overflow-hidden bg-slate-950 sm:min-h-[430px] lg:min-h-[460px]">
        {slides.map((slide, i) => (
          <div
            key={slide.src}
            aria-hidden
            className={`absolute inset-0 -z-20 bg-cover transition-opacity duration-1000 ${
              i === activeSlide ? "opacity-100" : "opacity-0"
            }`}
            style={{ backgroundImage: `url('${slide.src}')`, backgroundPosition: slide.position }}
          />
        ))}
        <div className="absolute inset-0 -z-10 bg-slate-950/64" />

        <div className="mx-auto flex min-h-[400px] max-w-[1380px] flex-col justify-between px-5 pb-4 pt-6 sm:min-h-[430px] sm:px-8 sm:pb-5 sm:pt-7 lg:min-h-[460px] lg:px-12 lg:pb-5 lg:pt-8">
          <div className="my-auto grid gap-6 lg:grid-cols-[minmax(0,1fr)_350px] lg:items-center lg:gap-10 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="max-w-[660px]">
            <p className="text-sm font-semibold text-primary-on-dark sm:text-[15px]">
              {currentSlide.kicker}
            </p>
            <h1 className="mt-2 font-serif text-[32px] font-semibold leading-[1.12] tracking-[-0.02em] text-white sm:text-[46px] lg:text-[54px]">
              {heroCopy.titlePrefix}
              <span className="italic text-primary-on-dark">{heroCopy.titleHighlight}</span>
            </h1>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a
                href="#su-kien-ctv"
                onClick={scrollToShowcase}
                className="group relative inline-flex min-h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl border border-primary-on-dark/35 bg-primary px-6 text-[14.5px] font-semibold text-primary-foreground shadow-sm ring-1 ring-inset ring-white/15 transition-all hover:bg-primary-hover sm:w-auto"
              >
                <VjuButtonOrnament variant="pill" tone="onPrimary" />
                <span className="relative z-10">{heroCopy.applyCta}</span>
                <ArrowRight size={16} className="relative z-10" />
              </a>
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    className="group relative inline-flex min-h-11 w-full items-center justify-center overflow-hidden rounded-xl border border-primary/35 bg-card px-5 text-[14.5px] font-semibold text-foreground shadow-sm ring-1 ring-inset ring-primary/15 transition-all hover:border-primary/55 hover:bg-accent/60 sm:w-auto"
                  >
                    <VjuButtonOrnament variant="pill" tone="onLight" />
                    <span className="relative z-10">{m.hero.dashboardCta}</span>
                  </Link>
                  <Link
                    href="/schedule"
                    className="group relative inline-flex min-h-11 w-full items-center justify-center overflow-hidden rounded-xl border border-white/35 bg-slate-950/50 px-5 text-[14.5px] font-semibold text-white shadow-sm ring-1 ring-inset ring-white/15 backdrop-blur-xs transition-all hover:border-primary-on-dark/55 hover:bg-slate-900/75 sm:w-auto"
                  >
                    <VjuButtonOrnament variant="pill" tone="onDark" />
                    <span className="relative z-10">{heroCopy.scheduleCta}</span>
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal("register")}
                  className="group relative inline-flex min-h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl border border-primary/35 bg-card px-6 text-[14.5px] font-semibold text-foreground shadow-sm ring-1 ring-inset ring-primary/15 transition-all hover:border-primary/55 hover:bg-accent/60 sm:w-auto"
                >
                  <VjuButtonOrnament variant="pill" tone="onLight" />
                  <span className="relative z-10">{m.hero.registerCta}</span>
                  <ArrowRight size={15} className="relative z-10 text-primary" />
                </button>
              )}
            </div>
          </div>

          {spotlightEvent && onOpenSpotlightEvent && (
            <button
              type="button"
              onClick={onOpenSpotlightEvent}
              data-ui="hero-spotlight-pill"
              className="group flex w-full flex-col gap-3 rounded-2xl border border-white/80 bg-white/95 p-4 text-left text-slate-900 shadow-xl backdrop-blur-xs transition-all hover:-translate-y-0.5 hover:bg-white sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <Sparkles size={11} /> {heroCopy.spotlightLabel}
                </span>
                <span className="truncate text-[11px] font-bold text-primary">
                  <DbText value={spotlightEvent.clubCode || spotlightEvent.clubName} />
                </span>
              </div>
              <p className="line-clamp-2 text-[15px] font-bold leading-snug text-slate-900 group-hover:text-primary sm:text-base">
                <DbText value={spotlightEvent.title} />
              </p>
              <div className="space-y-1 text-xs text-slate-600">
                <p className="flex items-center gap-1.5 font-mono text-[11.5px] font-semibold text-slate-800">
                  <Calendar size={13} className="shrink-0 text-primary" />
                  <span>
                    {formatDate(spotlightEvent.startTime)} · {formatTimeRange(spotlightEvent.startTime, spotlightEvent.endTime)}
                  </span>
                </p>
                {spotlightEvent.location && (
                  <p className="flex items-center gap-1.5 truncate">
                    <MapPin size={13} className="shrink-0 text-primary" />
                    <span className="truncate"><DbText value={spotlightEvent.location} /></span>
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs font-bold text-primary">
                <span>{heroCopy.spotlightAction}</span>
                <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          )}
          </div>

          <div className="mt-5 grid grid-cols-[1fr_auto] items-end gap-3 pt-1 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
            <span className="w-fit max-w-full truncate rounded-full bg-slate-950/60 px-3.5 py-1.5 text-[12.5px] font-medium text-white/95">
              {currentSlide.caption}
            </span>

            <a
              href="#su-kien-ctv"
              onClick={scrollToShowcase}
              aria-label={heroCopy.scrollAria}
              data-ui="hero-scroll-mouse"
              className="group hidden flex-col items-center gap-1 rounded-2xl border border-white/20 bg-slate-950/45 px-3.5 py-1.5 text-white/90 backdrop-blur-xs transition-all hover:border-white/40 hover:bg-slate-950/65 hover:text-white sm:inline-flex"
            >
              <span
                aria-hidden="true"
                className="flex h-6 w-4 items-start justify-center rounded-full border-[1.5px] border-white/85 p-0.5"
              >
                <span className="scroll-wheel-dot h-1.5 w-[2px] rounded-full bg-primary-on-dark" />
              </span>
              <span className="text-[10.5px] font-medium tracking-wide text-white/85 group-hover:text-white">
                {heroCopy.scrollMore}
              </span>
            </a>

            <div className="flex items-center gap-1.5 justify-self-end rounded-full bg-slate-950/60 px-2 py-1">
              <button
                type="button"
                onClick={() => setActiveSlide((activeSlide - 1 + slides.length) % slides.length)}
                aria-label={m.hero.prevSlideAria}
                className="grid size-7 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ChevronLeft size={16} />
              </button>

              <div className="flex items-center gap-0.5">
                {slides.map((slide, i) => (
                  <button
                    key={slide.src}
                    type="button"
                    onClick={() => setActiveSlide(i)}
                    aria-label={m.hero.viewSlideAria(slide.caption)}
                    aria-current={i === activeSlide}
                    className="group grid h-6 w-4 place-items-center"
                  >
                    <span
                      className={`h-2 rounded-full transition-colors ${
                        i === activeSlide
                          ? "w-4 bg-primary-on-dark"
                          : "w-2 bg-white/55 group-hover:bg-white/90"
                      }`}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setActiveSlide((activeSlide + 1) % slides.length)}
                aria-label={m.hero.nextSlideAria}
                className="grid size-7 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-label={m.facts.sectionAria}
        data-ui="compact-stats-bar"
        className="border-b border-border bg-card"
      >
        <div className="mx-auto grid max-w-[1380px] grid-cols-4 divide-x divide-border/70 px-2 sm:px-8 lg:px-12">
          <a
            href="#cau-lac-bo"
            className="group flex min-w-0 flex-col items-center justify-center px-2 py-3 text-center transition-colors hover:bg-accent/45 sm:px-4 sm:py-3.5"
          >
            <p className="font-serif text-2xl font-bold leading-none tracking-tight text-primary tabular-nums sm:text-[28px]">
              {totalClubs ? `${totalClubs}+` : "12+"}
            </p>
            <p className="mt-1.5 w-full truncate text-[11px] font-medium text-muted-foreground group-hover:text-foreground sm:text-xs">
              {heroCopy.statClubsLabel}
            </p>
          </a>

          <a
            href="#su-kien-ctv"
            onClick={scrollToShowcase}
            className="group flex min-w-0 flex-col items-center justify-center px-2 py-3 text-center transition-colors hover:bg-accent/45 sm:px-4 sm:py-3.5"
          >
            <div className="flex items-center justify-center gap-1.5">
              <p className="font-serif text-2xl font-bold leading-none tracking-tight text-primary tabular-nums sm:text-[28px]">
                {openEventsCount > 0 ? openEventsCount : (totalEvents ?? 0)}
              </p>
              {openEventsCount > 0 && ctvEventsCount > 0 && (
                <span className="hidden rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-bold text-primary tabular-nums sm:inline-flex">
                  {heroCopy.statCtvTag(ctvEventsCount)}
                </span>
              )}
            </div>
            <p className="mt-1.5 w-full truncate text-[11px] font-medium text-muted-foreground group-hover:text-foreground sm:text-xs">
              {openEventsCount > 0 ? heroCopy.statEventsLabel : heroCopy.statPastEventsLabel}
            </p>
          </a>

          <Link
            href="/applications"
            className="group flex min-w-0 flex-col items-center justify-center px-2 py-3 text-center transition-colors hover:bg-accent/45 sm:px-4 sm:py-3.5"
          >
            <p className="font-serif text-2xl font-bold leading-none tracking-tight text-foreground sm:text-[28px]">
              {heroCopy.statDeptsVal}
            </p>
            <p className="mt-1.5 w-full truncate text-[11px] font-medium text-muted-foreground group-hover:text-foreground sm:text-xs">
              {heroCopy.statDeptsLabel}
            </p>
          </Link>

          <a
            href="#khong-gian-so"
            className="group flex min-w-0 flex-col items-center justify-center px-2 py-3 text-center transition-colors hover:bg-accent/45 sm:px-4 sm:py-3.5"
          >
            <p className="font-serif text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums sm:text-[28px]">
              {heroCopy.statOpsVal}
            </p>
            <p className="mt-1.5 w-full truncate text-[11px] font-medium text-muted-foreground group-hover:text-foreground sm:text-xs">
              {heroCopy.statOpsLabel}
            </p>
          </a>
        </div>
      </section>
    </>
  );
}
