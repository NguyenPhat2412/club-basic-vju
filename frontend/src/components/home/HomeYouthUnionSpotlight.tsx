"use client";

import Link from "next/link";
import { VjuButtonOrnament } from "@/components/shared/VjuButtonOrnament";
import { ArrowRight, Calendar, ShieldCheck, Sparkles } from "lucide-react";
import { ClubCoverBanner } from "@/components/shared/ClubMedia";
import { useI18n } from "@/providers/I18nContext";
import type { ClubItem, EventItem } from "@/types";
import { DbText } from "./DbText";

const YOUTH_UNION_COPY = {
  vi: {
    topBadge: "ĐOÀN TRƯỜNG ĐẠI HỌC VIỆT NHẬT · DOANVJU",
    coverSubtitle: "Đơn vị tổ chức phong trào & cấp chứng nhận cấp Trường",
    spotlightBadge: "Tiêu điểm Đoàn Thanh niên",
    openActivities: (n: number) => `${n} hoạt động đang mở`,
    fallbackPill: "Điều phối 12 CLB sinh viên VJU",
    fallbackDesc:
      "Tổ chức chính trị - xã hội của sinh viên Trường Đại học Việt Nhật (ĐHQGHN), điều phối phong trào tình nguyện, học thuật, tuyển CTV sự kiện cấp Trường và chứng thực hoạt động sinh viên.",
    eventsHeading: "Hoạt động nổi bật từ Đoàn Trường",
    unitPageBtn: "Trang Đoàn Trường",
    applyBtn: "Đăng ký Ban / CTV Đoàn Trường",
  },
  en: {
    topBadge: "VJU YOUTH UNION · DOANVJU",
    coverSubtitle: "Campus-wide Activities & Official Certification Unit",
    spotlightBadge: "Youth Union Spotlight",
    openActivities: (n: number) => `${n} open activities`,
    fallbackPill: "Coordinating 12 VJU Student Clubs",
    fallbackDesc:
      "The student socio-political organization of Vietnam Japan University (VNU), coordinating volunteer campaigns, academic events, campus-wide volunteer recruitment, and student activity certification.",
    eventsHeading: "Featured Youth Union Activities",
    unitPageBtn: "Youth Union Page",
    applyBtn: "Apply for Youth Union / CTV",
  },
  ja: {
    topBadge: "日越大学 青年団 · DOANVJU",
    coverSubtitle: "全学行事の運営および大学公式証明書発行機関",
    spotlightBadge: "青年団ピックアップ",
    openActivities: (n: number) => `募集中の活動 ${n} 件`,
    fallbackPill: "VJU公認12クラブを統括",
    fallbackDesc:
      "日越大学（ベトナム国家大学ハノイ校）の学生組織として、ボランティア・学術イベントの企画、全学イベントスタッフ募集、学生活動の公式証明を行っています。",
    eventsHeading: "青年団の注目イベント",
    unitPageBtn: "青年団ページ",
    applyBtn: "青年団・スタッフに応募",
  },
} as const;

export function HomeYouthUnionSpotlight({
  youthUnion,
  events,
}: {
  youthUnion: ClubItem;
  events: EventItem[];
}) {
  const { locale } = useI18n();
  const copy = YOUTH_UNION_COPY[locale];
  const topEvents = events.slice(0, 2);

  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-primary/25 bg-white shadow-xs">
      <div className="grid lg:grid-cols-[1.05fr_1.25fr]">
        <ClubCoverBanner
          name={youthUnion.name}
          code={youthUnion.code}
          coverUrl={youthUnion.coverUrl}
          className="h-52 w-full lg:h-full lg:min-h-[240px]"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />
          <div className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[11px] font-bold tracking-wide text-white shadow-sm">
            <ShieldCheck size={13} />
            {copy.topBadge}
          </div>
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
              {copy.coverSubtitle}
            </p>
            <h3 className="mt-1 font-serif text-xl font-bold leading-snug sm:text-2xl">
              <DbText value={youthUnion.name} />
            </h3>
          </div>
        </ClubCoverBanner>

        <div className="flex flex-col justify-between gap-4 p-5 sm:p-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-primary">
                <Sparkles size={12} /> {copy.spotlightBadge}
              </span>
              <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                {events.length > 0 ? copy.openActivities(events.length) : copy.fallbackPill}
              </span>
            </div>

            <p className="line-clamp-3 text-sm leading-6 text-slate-700">
              {youthUnion.description ? (
                <DbText value={youthUnion.description} />
              ) : (
                copy.fallbackDesc
              )}
            </p>

            {topEvents.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-border/70 bg-background p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  {copy.eventsHeading}
                </p>
                {topEvents.map((ev) => (
                  <Link
                    key={ev.id}
                    href={`/events?eventId=${ev.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-white"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-900">
                      <Calendar size={12} className="shrink-0 text-primary" />
                      <span className="truncate"><DbText value={ev.title} /></span>
                    </span>
                    <ArrowRight size={13} className="shrink-0 text-primary" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Link
              href={`/clubs/${youthUnion.id}`}
              className="group relative inline-flex h-10 items-center gap-1.5 overflow-hidden rounded-xl border border-primary-on-dark/30 bg-primary px-4 text-xs font-bold text-white ring-1 ring-inset ring-white/15 transition-colors hover:bg-primary-hover sm:text-sm"
            >
              <VjuButtonOrnament variant="pill" tone="onPrimary" />
              <span className="relative z-10">{copy.unitPageBtn}</span>
              <ArrowRight size={14} className="relative z-10" />
            </Link>
            <Link
              href={`/clubs/${youthUnion.id}/apply`}
              className="group relative inline-flex h-10 items-center gap-1.5 overflow-hidden rounded-xl border border-primary/30 bg-accent px-4 text-xs font-bold text-primary ring-1 ring-inset ring-primary/10 transition-colors hover:bg-primary/15 sm:text-sm"
            >
              <VjuButtonOrnament variant="pill" tone="onLight" />
              <span className="relative z-10">{copy.applyBtn}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
