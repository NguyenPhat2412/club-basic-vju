"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BarChart3, CalendarRange, PieChart, TrendingUp } from "lucide-react";
import { apiModel, type Club, type TimelineEventItem } from "@/lib/api";
import { useActiveUnit } from "@/hooks/useActiveUnit";
import { isYouthUnionCode } from "@/lib/club/youth-union";
import { qk } from "@/lib/api/query-keys";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  type DonutSegment,
  SvgDonutChart,
  SvgGroupedColumnChart,
  type VerticalBarDatum,
} from "./DashboardSvgPrimitives";

function buildRecentMonths(count = 6) {
  const now = new Date();
  const months: Array<{ key: string; label: string }> = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    months.push({ key, label: `T${d.getMonth() + 1}/${String(d.getFullYear()).slice(-2)}` });
  }
  return months;
}

function formatMonthKey(monthKey: string) {
  const parts = monthKey.split("-");
  if (parts.length !== 2) return monthKey;
  return `T${Number(parts[1])}/${parts[0].slice(-2)}`;
}

function summarizeEventStatuses(events: TimelineEventItem[]): DonutSegment[] {
  const counts = { completed: 0, open: 0, closed: 0, other: 0 };
  for (const ev of events) {
    if (ev.status === "COMPLETED") counts.completed += 1;
    else if (ev.status === "OPEN_REGISTRATION") counts.open += 1;
    else if (ev.status === "CLOSED_REGISTRATION") counts.closed += 1;
    else counts.other += 1;
  }
  return [
    { key: "completed", label: "Đã hoàn thành", value: counts.completed, strokeClass: "stroke-primary", dotClass: "bg-primary" },
    { key: "open", label: "Đang mở ĐK", value: counts.open, strokeClass: "stroke-slate-800", dotClass: "bg-slate-800" },
    { key: "closed", label: "Đã đóng ĐK", value: counts.closed, strokeClass: "stroke-slate-400", dotClass: "bg-slate-400" },
    { key: "other", label: "Nháp / Huỷ", value: counts.other, strokeClass: "stroke-rose-300", dotClass: "bg-rose-300" },
  ];
}

export function DashboardChartsSection({
  canViewTimeline,
  managedClubs,
}: {
  canViewTimeline: boolean;
  managedClubs: Club[];
}) {
  const { activeUnit } = useActiveUnit();
  const primaryClub = managedClubs.find((club) => club.id === activeUnit?.clubId) ?? managedClubs[0];
  const [barMode, setBarMode] = useState<"units" | "monthly">("units");
  const [donutMode, setDonutMode] = useState<"attendance" | "status">("attendance");
  const [now] = useState(() => Date.now());

  const timelineQuery = useQuery({
    queryKey: qk.eventsTimeline("dashboard-charts"),
    queryFn: () => apiModel.eventsTimeline({}),
    enabled: canViewTimeline,
    staleTime: 60_000,
  });

  const clubStatsQuery = useQuery({
    queryKey: qk.clubStatistics(primaryClub?.id ?? "", "dashboard-charts"),
    queryFn: () => apiModel.clubStatistics(primaryClub!.id, {}),
    enabled: !canViewTimeline && Boolean(primaryClub?.id),
    staleTime: 60_000,
  });

  const units = useMemo(() => timelineQuery.data?.units ?? [], [timelineQuery.data?.units]);
  const allEvents = useMemo(() => units.flatMap((u) => u.events), [units]);

  const unitBarData = useMemo<VerticalBarDatum[]>(() => {
    if (canViewTimeline) {
      return units
        .filter((u) => !isYouthUnionCode(u.clubCode))
        .sort((a, b) => b.totalRegistrations - a.totalRegistrations || b.eventCount - a.eventCount)
        .slice(0, 12)
        .map((u) => ({
          key: u.clubId,
          label: u.clubCode,
          subLabel: `${u.clubCode} · ${u.clubName}`,
          primary: u.totalPresent,
          secondary: u.totalRegistrations,
          badgeText: `${Math.round(u.participationRate)}% tham gia (${u.eventCount} SK)`,
        }));
    }
    const depts = clubStatsQuery.data?.departmentBreakdown ?? [];
    return depts.slice(0, 8).map((dep) => ({
      key: dep.departmentId,
      label: dep.departmentName.replace(/^Ban\s+/i, ""),
      subLabel: dep.departmentName,
      primary: dep.completedTasks,
      secondary: dep.openTasks + dep.completedTasks,
      badgeText: `${dep.activeMembers} TV`,
    }));
  }, [canViewTimeline, units, clubStatsQuery.data?.departmentBreakdown]);

  const timelineMonthlyBarData = useMemo<VerticalBarDatum[]>(() => {
    const months = buildRecentMonths(6);
    const map = new Map(months.map((m) => [m.key, { ...m, events: 0, present: 0, reg: 0 }]));
    for (const ev of allEvents) {
      const k = ev.startTime?.slice(0, 7);
      const bucket = k ? map.get(k) : undefined;
      if (bucket) {
        bucket.events += 1;
        bucket.present += ev.presentCount;
        bucket.reg += ev.registrationCount;
      }
    }
    return months.map((m) => {
      const b = map.get(m.key)!;
      return {
        key: m.key,
        label: m.label,
        subLabel: `Tháng ${m.label}`,
        primary: b.present,
        secondary: b.reg,
        badgeText: `${b.events} sự kiện`,
      };
    });
  }, [allEvents]);

  const clubMonthlyBarData = useMemo<VerticalBarDatum[]>(
    () =>
      (clubStatsQuery.data?.monthlyActivity ?? []).map((m) => ({
        key: m.month,
        label: formatMonthKey(m.month),
        subLabel: `Tháng ${m.month}`,
        primary: m.attendanceCount,
        secondary: m.eventsCount,
        badgeText: `${m.eventsCount} sự kiện`,
      })),
    [clubStatsQuery.data?.monthlyActivity],
  );

  const totals = useMemo(() => {
    // Same rule as the backend: only events that have started are due for attendance.
    const started = allEvents.filter((ev) => ev.startTime && new Date(ev.startTime).getTime() <= now);
    const totalReg = started.reduce((s, ev) => s + ev.registrationCount, 0);
    const totalPresent = started.reduce((s, ev) => s + ev.presentCount, 0);
    const rate = totalReg > 0 ? Math.min(100, Math.round((totalPresent / totalReg) * 100)) : 0;
    return {
      totalEvents: timelineQuery.data?.totalEvents ?? allEvents.length,
      totalReg,
      totalPresent,
      absent: Math.max(0, totalReg - totalPresent),
      rate,
    };
  }, [timelineQuery.data, allEvents, now]);

  const statusSegments = useMemo<DonutSegment[]>(
    () => summarizeEventStatuses(allEvents),
    [allEvents],
  );

  const attendanceSegments = useMemo<DonutSegment[]>(
    () => [
      { key: "present", label: "Có mặt", value: totals.totalPresent, strokeClass: "stroke-primary", dotClass: "bg-primary" },
      { key: "absent", label: "Chưa điểm danh", value: totals.absent, strokeClass: "stroke-slate-300", dotClass: "bg-slate-300" },
    ],
    [totals.totalPresent, totals.absent],
  );

  const loading = canViewTimeline ? timelineQuery.isPending : clubStatsQuery.isPending;
  if (!canViewTimeline && !primaryClub) return null;

  // Club officers: show 6-month trend + department comparison (avoid duplicating Thống kê CLB donuts)
  if (!canViewTimeline) {
    return (
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 xl:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <TrendingUp size={15} />
              </span>
              <h2 className="truncate text-xs font-bold uppercase tracking-wider text-slate-900">
                Xu hướng hoạt động 6 tháng · {primaryClub?.code ?? ""}
              </h2>
            </div>
            <Link
              href="/management?tab=overview"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              Thống kê CLB <ArrowRight size={11} />
            </Link>
          </div>
          <div className="mt-3">
            {loading ? (
              <div className="h-48 animate-pulse rounded-lg bg-slate-100" />
            ) : (
              <SvgGroupedColumnChart
                data={clubMonthlyBarData}
                primaryLabel="Lượt điểm danh"
                secondaryLabel="Số sự kiện"
                emptyText="Chưa có dữ liệu hoạt động 6 tháng gần đây."
              />
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 xl:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <BarChart3 size={15} />
              </span>
              <h2 className="truncate text-xs font-bold uppercase tracking-wider text-slate-900">
                Hiệu suất theo Ban · {primaryClub?.code ?? ""}
              </h2>
            </div>
            <Link
              href="/management?tab=events"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              <CalendarRange size={12} /> GANTT <ArrowRight size={11} />
            </Link>
          </div>
          <div className="mt-3">
            {loading ? (
              <div className="h-48 animate-pulse rounded-lg bg-slate-100" />
            ) : (
              <SvgGroupedColumnChart
                data={unitBarData}
                primaryLabel="Việc hoàn thành"
                secondaryLabel="Tổng công việc"
                emptyText="Chưa có dữ liệu ban chuyên môn để vẽ biểu đồ."
              />
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: Grouped Column Chart — Participation by Unit or 6-Month Trend */}
      <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              {barMode === "monthly" ? <TrendingUp size={15} /> : <BarChart3 size={15} />}
            </span>
            <h2 className="truncate text-xs font-bold uppercase tracking-wider text-slate-900">
              {barMode === "units" ? "Tham gia theo các CLB" : "Xu hướng Sự kiện 6 tháng"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex h-7 items-center rounded-lg border border-border bg-muted/40 p-0.5" role="group" aria-label="Chế độ biểu đồ cột">
              <button
                type="button"
                onClick={() => setBarMode("units")}
                className={cn(
                  "h-full rounded-md px-2 text-[11px] font-semibold transition-colors",
                  barMode === "units" ? "bg-white text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                Theo CLB
              </button>
              <button
                type="button"
                onClick={() => setBarMode("monthly")}
                className={cn(
                  "h-full rounded-md px-2 text-[11px] font-semibold transition-colors",
                  barMode === "monthly" ? "bg-white text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                6 tháng
              </button>
            </div>
            <Link
              href="/management?tab=events"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              <CalendarRange size={12} /> GANTT <ArrowRight size={11} />
            </Link>
          </div>
        </div>

        <div className="mt-3">
          {loading ? (
            <div className="h-48 animate-pulse rounded-lg bg-slate-100" />
          ) : (
            <SvgGroupedColumnChart
              data={barMode === "monthly" ? timelineMonthlyBarData : unitBarData}
              primaryLabel="Có mặt thực tế"
              secondaryLabel="Lượt đăng ký"
              emptyText="Chưa có dữ liệu sự kiện để vẽ biểu đồ."
            />
          )}
        </div>
      </div>

      {/* Right: Interactive Donut Chart — Global Participation Rate & Event Status Breakdown */}
      <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 xl:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <PieChart size={15} />
            </span>
            <h2 className="truncate text-xs font-bold uppercase tracking-wider text-slate-900">
              {donutMode === "attendance" ? "Tỷ lệ Điểm danh" : "Trạng thái Sự kiện"}
            </h2>
          </div>

          <div className="inline-flex h-7 items-center rounded-lg border border-border bg-muted/40 p-0.5" role="group" aria-label="Chế độ biểu đồ tròn">
            <button
              type="button"
              onClick={() => setDonutMode("attendance")}
              className={cn(
                "h-full rounded-md px-2 text-[11px] font-semibold transition-colors",
                donutMode === "attendance" ? "bg-white text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Tham gia
            </button>
            <button
              type="button"
              onClick={() => setDonutMode("status")}
              className={cn(
                "h-full rounded-md px-2 text-[11px] font-semibold transition-colors",
                donutMode === "status" ? "bg-white text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Trạng thái
            </button>
          </div>
        </div>

        <div className="mt-4">
          {loading ? (
            <div className="h-44 animate-pulse rounded-lg bg-slate-100" />
          ) : donutMode === "attendance" ? (
            <div className="space-y-3">
              <SvgDonutChart
                segments={attendanceSegments}
                centerValue={`${totals.rate}%`}
                centerLabel="Tỷ lệ có mặt"
                size={136}
                strokeWidth={20}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-muted-foreground">
                <span>Lượt đăng ký sự kiện đã diễn ra: <strong className="font-mono text-foreground">{totals.totalReg}</strong></span>
                <Badge tone="primary" dot={false}>{totals.totalEvents} sự kiện</Badge>
              </div>
            </div>
          ) : (
            <SvgDonutChart
              segments={statusSegments}
              centerValue={totals.totalEvents}
              centerLabel="Tổng sự kiện"
              size={136}
              strokeWidth={20}
            />
          )}
        </div>
      </div>
    </section>
  );
}
