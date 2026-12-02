"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  CalendarCheck2,
  CheckCircle2,
  Kanban,
  MessageSquareText,
  Sparkles,
  Users,
  Vote,
  Wallet,
} from "lucide-react";
import { AuthModalMode } from "@/components/auth/AuthModal";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import { resolveEventTypeLabel } from "@/forms/event/event-form";
import { HOME_MESSAGES } from "@/i18n/home-messages";
import { useI18n } from "@/providers/I18nContext";
import { ClubItem, EventItem, SessionUser } from "@/types";
import { DbText, formatLocalizedCopy } from "./DbText";

type WorkspaceTab = "recruitment" | "events" | "operations";

const OPS_PILLARS = {
  vi: [
    { icon: Kanban, title: "Kanban Công việc & CTV", desc: "Kéo-thả tiến độ theo ban & sự kiện" },
    { icon: Wallet, title: "Quỹ & Thu–Chi minh bạch", desc: "Sổ quỹ, chứng từ & số dư trực tuyến" },
    { icon: Vote, title: "Biểu quyết nội bộ", desc: "Lấy ý kiến nhanh theo CLB & từng ban" },
    { icon: Award, title: "Điểm danh QR & Minh chứng ĐRL", desc: "Cấp mã xác thực công khai & xuất A4" },
  ],
  en: [
    { icon: Kanban, title: "Kanban Task Board", desc: "Assign by event & drag status live" },
    { icon: Wallet, title: "Club Finance Ledger", desc: "Track budgets, receipts & balance" },
    { icon: Vote, title: "Internal Club Polls", desc: "Fast consensus for board & teams" },
    { icon: Award, title: "QR Attendance & DRL Proof", desc: "Verifiable codes & A4 export" },
  ],
  ja: [
    { icon: Kanban, title: "カンバン業務管理", desc: "イベント別タスクと進捗管理" },
    { icon: Wallet, title: "クラブ収支台帳", desc: "予算・領収書・残高を一元管理" },
    { icon: Vote, title: "クラブ内投票", desc: "役員・部署の迅速な合意形成" },
    { icon: Award, title: "QR出席・参加証明", desc: "照会コード付き証明書を発行" },
  ],
} as const;

interface HomeWorkspaceShowcaseProps {
  clubs: ClubItem[];
  events: EventItem[];
  user?: SessionUser;
  openAuthModal: (mode: AuthModalMode) => void;
}

export function HomeWorkspaceShowcase({
  clubs,
  events,
  user,
  openAuthModal,
}: HomeWorkspaceShowcaseProps) {
  const { locale, localeMeta } = useI18n();
  const w = HOME_MESSAGES[locale].workspace;
  const es = HOME_MESSAGES[locale].eventsSection;
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("recruitment");
  const sampleClub = clubs[0];
  const previewEvents = events.slice(0, 3);

  const shortDateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(localeMeta.intlLocale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
    [localeMeta.intlLocale]
  );

  const shortTimeFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(localeMeta.intlLocale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
    [localeMeta.intlLocale]
  );

  const formatEventWindow = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return `${shortTimeFmt.format(d)} · ${shortDateFmt.format(d)}`;
  };

  return (
    <section id="khong-gian-so" className="home-band-dark scroll-mt-[74px] py-9 text-white sm:py-12">
      <div className="mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-3.5 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-primary-on-dark sm:text-[13px]">{w.kicker}</p>
            <h2 className="mt-1 font-serif text-2xl font-semibold leading-[1.15] text-white sm:text-[32px]">
              {formatLocalizedCopy(w.title, locale)}
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-300">
              {formatLocalizedCopy(w.lead, locale)}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {user ? (
              <Link
                href="/dashboard"
                className="group relative inline-flex h-10 items-center gap-2 overflow-hidden rounded-xl border border-primary-on-dark/35 bg-primary px-5 text-sm font-semibold text-white ring-1 ring-inset ring-white/15 transition-colors hover:bg-primary-hover"
              >
                <VjuButtonOrnament variant="pill" tone="onPrimary" />
                <span className="relative z-10">{w.openWorkspaceCta}</span>
                <ArrowRight size={15} className="relative z-10" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal("register")}
                className="group relative inline-flex h-10 items-center gap-2 overflow-hidden rounded-xl border border-primary-on-dark/35 bg-primary px-5 text-sm font-semibold text-white ring-1 ring-inset ring-white/15 transition-colors hover:bg-primary-hover"
              >
                <VjuButtonOrnament variant="pill" tone="onPrimary" />
                <span className="relative z-10">{w.tryStudentCta}</span>
                <ArrowRight size={15} className="relative z-10" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col gap-3 lg:col-span-5">
            <div className="relative min-h-[168px] flex-1 overflow-hidden rounded-2xl border border-white/15 bg-slate-900">
              <div
                className="absolute inset-0 bg-cover transition-transform duration-500 hover:scale-105"
                style={{
                  backgroundImage: "url('/images/intro/campus-awards.jpg')",
                  backgroundPosition: "center 28%",
                }}
              />
              <div className="absolute inset-0 bg-slate-950/32" />
              <span className="absolute left-3.5 top-3.5 rounded-full bg-card/95 px-2.5 py-0.5 text-[11.5px] font-bold text-foreground shadow-xs backdrop-blur-2xs">
                {w.photoBadge}
              </span>
              <div className="absolute inset-x-3 bottom-3 rounded-xl bg-slate-950/75 px-3.5 py-2">
                <p className="text-[11.5px] font-medium leading-4.5 text-white/95">{w.photoCaption}</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div className="rounded-2xl border border-white/12 bg-white/[0.06] p-3.5 backdrop-blur-xs sm:p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Users size={16} className="shrink-0 text-primary-on-dark" />
                  <span>{w.studentTitle}</span>
                </div>
                <p className="mt-1 text-[13px] leading-5 text-slate-300">
                  {w.studentPart1}
                  <mark className="rounded bg-primary/35 px-1.5 py-0.5 font-semibold text-primary-on-dark">
                    {w.studentHighlight}
                  </mark>
                  {w.studentPart2}
                </p>
              </div>

              <div className="rounded-2xl border border-white/12 bg-white/[0.06] p-3.5 backdrop-blur-xs sm:p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Sparkles size={16} className="shrink-0 text-primary-on-dark" />
                  <span>{w.boardTitle}</span>
                </div>
                <p className="mt-1 text-[13px] leading-5 text-slate-300">
                  {w.boardPart1}
                  <mark className="rounded bg-primary/35 px-1.5 py-0.5 font-semibold text-primary-on-dark">
                    {w.boardHighlight}
                  </mark>
                  {w.boardPart2}
                </p>
              </div>
            </div>
          </div>

          <div
            data-ui="clubhub-workspace"
            className="flex flex-col justify-between rounded-2xl border border-white/15 bg-white p-4 text-slate-900 shadow-xl sm:p-5 lg:col-span-7"
          >
            <div>
              <div
                className="grid grid-cols-1 gap-1.5 rounded-xl bg-secondary p-1 sm:grid-cols-3"
                role="tablist"
                aria-label={w.tabsAria}
              >
                {(
                  [
                    ["recruitment", w.tabRecruitment],
                    ["events", w.tabEvents],
                    ["operations", w.tabOperations],
                  ] as const
                ).map(([tabKey, tabLabel]) => (
                  <button
                    key={tabKey}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tabKey}
                    onClick={() => setActiveTab(tabKey)}
                    className={`flex min-h-9 items-center justify-center rounded-lg px-3 py-1.5 text-center text-xs font-semibold transition-colors sm:text-[13px] ${
                      activeTab === tabKey
                        ? "bg-primary text-white"
                        : "text-slate-700 hover:bg-white/75 hover:text-slate-900"
                    }`}
                  >
                    {tabLabel}
                  </button>
                ))}
              </div>
            </div>

            {activeTab === "recruitment" && (
              <div className="mt-3.5 flex flex-1 flex-col justify-between gap-3 fade-in" data-ui="panel-recruitment">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-semibold text-primary">{w.recFormLabel}</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {sampleClub ? <DbText value={sampleClub.name} /> : w.recSampleClubFallback}
                      </p>
                    </div>
                    <span className="rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-xs font-semibold text-primary">
                      {w.recOpenBadge}
                    </span>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl bg-background p-3.5">
                      <p className="text-xs font-medium text-slate-500">{w.recChoice1Label}</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">{w.recChoice1Title}</p>
                      <p className="mt-0.5 text-xs leading-5 text-slate-600">{w.recChoice1Desc}</p>
                    </div>
                    <div className="rounded-xl bg-background p-3.5">
                      <p className="text-xs font-medium text-slate-500">{w.recChoice2Label}</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">{w.recChoice2Title}</p>
                      <p className="mt-0.5 text-xs leading-5 text-slate-600">{w.recChoice2Desc}</p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-accent/75 p-3.5">
                    <p className="text-xs font-semibold text-primary">{w.recPipelineLabel}</p>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-xs font-semibold">
                      <div className="rounded-lg bg-white px-2.5 py-2 text-slate-900">{w.recStep1}</div>
                      <div className="rounded-lg bg-white px-2.5 py-2 text-slate-900">{w.recStep2}</div>
                      <div className="rounded-lg bg-primary px-2.5 py-2 text-white">{w.recStep3}</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs sm:text-sm">
                  <span className="text-slate-600">{w.recFooterNote}</span>
                  <Link
                    href={sampleClub ? `/clubs?clubId=${sampleClub.id}` : "/clubs"}
                    className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                  >
                    <span>{w.recOpenSample}</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            )}

            {activeTab === "events" && (
              <div className="mt-5 flex flex-1 flex-col justify-between gap-4 fade-in" data-ui="panel-events">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-background px-4 py-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <CalendarCheck2 size={17} className="shrink-0 text-primary" />
                      <span>{w.evHeaderTitle}</span>
                    </div>
                    <span className="text-xs font-semibold text-primary">{w.evHeaderBadge}</span>
                  </div>

                  {previewEvents.length > 0 ? (
                    previewEvents.map((ev) => {
                      const typeLabel = resolveEventTypeLabel(ev);
                      return (
                        <Link
                          key={ev.id}
                          href={`/events?eventId=${ev.id}`}
                          className="group flex flex-col justify-between gap-2 rounded-2xl bg-background p-4 transition-colors hover:bg-accent/65 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-primary">
                              <DbText value={ev.clubName} /> ·{" "}
                              {typeLabel ? <DbText value={typeLabel} /> : es.defaultType}
                            </p>
                            <p className="mt-0.5 truncate text-sm font-bold text-slate-900 group-hover:text-primary">
                              <DbText value={ev.title} />
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                              {formatEventWindow(ev.startTime)}
                              {ev.location ? (
                                <>
                                  {" · "}
                                  <DbText value={ev.location} />
                                </>
                              ) : null}
                            </p>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-800 sm:self-center">
                            {ev.allowCtv ? w.evCtvBadge : w.evMemberBadge}
                            <ArrowRight size={12} className="text-primary" />
                          </span>
                        </Link>
                      );
                    })
                  ) : (
                    <div className="rounded-2xl bg-background p-5 text-sm text-slate-600">
                      {w.evSyncing}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <CheckCircle2 size={14} className="shrink-0 text-primary" />
                    {w.evFooterNote}
                  </span>
                  <Link
                    href="/events"
                    className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                  >
                    <span>{w.evAllLink}</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            )}

            {activeTab === "operations" && (
              <div className="mt-5 flex flex-1 flex-col justify-between gap-4 fade-in" data-ui="panel-operations">
                <div className="space-y-3.5">
                  <div className="rounded-2xl bg-background p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                        <MessageSquareText size={16} className="shrink-0 text-primary" />
                        {w.opsChannelName}
                      </span>
                      <span className="rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        {w.opsOnlineBadge}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-700">{w.opsQuote}</p>
                    <div className="mt-3 rounded-xl border border-primary/15 bg-accent/70 p-3 text-xs leading-5 text-foreground">
                      <span className="font-bold text-primary">{w.opsAiLabel}</span>
                      {w.opsAiSummary}
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {OPS_PILLARS[locale].map(({ icon: Icon, title, desc }) => (
                      <div key={title} className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-background p-3">
                        <Icon size={15} className="mt-0.5 shrink-0 text-primary" />
                        <div className="text-xs">
                          <p className="font-bold text-slate-900">{title}</p>
                          <p className="mt-0.5 text-slate-600">{desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
                  <span className="text-xs font-medium text-slate-600">{w.opsVaultTitle}</span>
                  <Link
                    href="/documents"
                    className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                  >
                    <span>{w.opsOpenVaultLink}</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
