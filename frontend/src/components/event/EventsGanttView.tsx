"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BarChart3, CalendarRange, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { apiModel, type TimelineEventItem } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { describeError } from "@/components/shared/ListPage";
import { SegmentedTabs } from "@/components/shared/BreadcrumbToolbar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { EventsGanttDetailDrawer } from "@/components/event/EventsGanttDetailDrawer";
import { ClubAvatar, useClubMediaCatalog } from "@/components/shared/ClubMedia";
import { clubSlugFromCode } from "@/lib/media";
import { Badge, CountBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { cn, formatDateTime } from "@/lib/utils";
import { areEventsRelatedInFestival } from "@/forms/event/event-form";
import {
  buildAcademicTermOptions,
  computeGanttBarGeometry,
  computeGanttWindow,
  type GanttTimeScale,
  shiftGanttAnchor,
} from "@/utils/export/training-points-report";

function eventStatusBarClass(status: string): string {
  switch (status) {
    case "DRAFT":
      return "border border-dashed border-slate-400 bg-slate-100 text-slate-700";
    case "PENDING_APPROVAL":
      return "border border-amber-400/70 bg-amber-50 text-amber-900";
    case "REVISION_REQUESTED":
      return "border border-rose-400 bg-rose-50 text-rose-800";
    case "OPEN_REGISTRATION":
      return "border border-primary/45 bg-primary/12 text-primary";
    case "CLOSED_REGISTRATION":
      return "border border-slate-400 bg-slate-200/90 text-slate-900";
    case "COMPLETED":
      return "bg-primary text-primary-foreground";
    case "CANCELLED":
      return "border border-rose-200 bg-rose-50/70 text-rose-600 line-through";
    default:
      return "border border-slate-300 bg-slate-100 text-slate-800";
  }
}

function shortDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function EventsGanttView({ activeClubId }: { activeClubId?: string }) {
  const [scale, setScale] = useState<GanttTimeScale>("month");
  const [anchor, setAnchor] = useState<Date>(() => new Date());
  const [academicTerm, setAcademicTerm] = useState("");
  const [clubFilter, setClubFilter] = useState("");
  const [onlyWithEvents, setOnlyWithEvents] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<TimelineEventItem | null>(null);

  const termOptions = useMemo(() => buildAcademicTermOptions(), []);
  const { start, end, ticks } = useMemo(() => computeGanttWindow(anchor, scale), [anchor, scale]);
  const fromIso = start.toISOString();
  const toIso = end.toISOString();

  const publicClubsQuery = useQuery({
    queryKey: qk.publicClubs("events-gantt-units"),
    queryFn: () => apiModel.publicClubs("", "", 0, 100),
    staleTime: 60_000,
  });
  const mediaCatalog = useClubMediaCatalog(true);

  const clubLogoById = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const c of publicClubsQuery.data?.items ?? []) {
      map.set(c.id, c.logoUrl ?? null);
    }
    return map;
  }, [publicClubsQuery.data?.items]);

  const timelineQuery = useQuery({
    queryKey: qk.eventsTimeline(academicTerm || "all", fromIso, toIso, clubFilter || "all"),
    queryFn: () =>
      apiModel.eventsTimeline({
        academicTerm: academicTerm || undefined,
        from: fromIso,
        to: toIso,
        clubId: clubFilter || undefined,
      }),
  });

  const units = useMemo(() => timelineQuery.data?.units ?? [], [timelineQuery.data?.units]);
  const visibleUnits = useMemo(
    () => (onlyWithEvents ? units.filter((u) => u.events.length > 0) : units),
    [units, onlyWithEvents]
  );

  const unitSelectOptions = useMemo(() => {
    const map = new Map<string, { clubId: string; clubCode: string; clubName: string }>();
    for (const c of publicClubsQuery.data?.items ?? []) {
      map.set(c.id, { clubId: c.id, clubCode: c.code ?? "", clubName: c.name });
    }
    for (const u of units) {
      map.set(u.clubId, { clubId: u.clubId, clubCode: u.clubCode, clubName: u.clubName });
    }
    return Array.from(map.values()).sort((a, b) => {
      const aDtn = a.clubCode.toUpperCase() === "DOANVJU" ? 0 : 1;
      const bDtn = b.clubCode.toUpperCase() === "DOANVJU" ? 0 : 1;
      return aDtn !== bDtn ? aDtn - bDtn : a.clubName.localeCompare(b.clubName, "vi");
    });
  }, [publicClubsQuery.data?.items, units]);

  const conflictMap = useMemo(() => {
    const allEvents = units.flatMap((u) => u.events);
    const map = new Map<string, TimelineEventItem[]>();
    for (let i = 0; i < allEvents.length; i += 1) {
      const a = allEvents[i];
      const aStart = new Date(a.startTime).getTime();
      const aEnd = new Date(a.endTime).getTime();
      for (let j = i + 1; j < allEvents.length; j += 1) {
        const b = allEvents[j];
        if (a.clubId === b.clubId || areEventsRelatedInFestival(a, b)) continue;
        const bStart = new Date(b.startTime).getTime();
        const bEnd = new Date(b.endTime).getTime();
        if (aStart < bEnd && bStart < aEnd) {
          map.set(a.id, [...(map.get(a.id) ?? []), b]);
          map.set(b.id, [...(map.get(b.id) ?? []), a]);
        }
      }
    }
    return map;
  }, [units]);

  // Captured once at mount: render must stay pure (react-hooks/purity).
  const [now] = useState(() => Date.now());
  const todayPct = useMemo(() => {
    const s = start.getTime();
    const e = end.getTime();
    if (now < s || now > e) return null;
    return ((now - s) / Math.max(1, e - s)) * 100;
  }, [start, end, now]);

  const windowLabel = `${start.toLocaleDateString("vi-VN")} – ${new Date(end.getTime() - 1).toLocaleDateString("vi-VN")}`;

  return (
    <div className="space-y-4 px-3 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedTabs
            value={scale}
            onChange={(v) => setScale(v)}
            options={[
              { value: "week", label: "Tuần" },
              { value: "month", label: "Tháng" },
              { value: "term", label: "Học kỳ" },
            ]}
          />
          <div className="flex items-center gap-1">
            <Button type="button" size="icon-sm" variant="outline" aria-label="Khoảng trước" onClick={() => setAnchor((d) => shiftGanttAnchor(d, scale, -1))}>
              <ChevronLeft size={14} />
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setAnchor(new Date())} className="h-8 text-xs">
              Hôm nay
            </Button>
            <Button type="button" size="icon-sm" variant="outline" aria-label="Khoảng sau" onClick={() => setAnchor((d) => shiftGanttAnchor(d, scale, 1))}>
              <ChevronRight size={14} />
            </Button>
          </div>
          <span className="font-mono text-xs font-semibold text-foreground">{windowLabel}</span>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Button
            type="button"
            size="sm"
            variant={onlyWithEvents ? "default" : "outline"}
            onClick={() => setOnlyWithEvents((v) => !v)}
            className="h-8 text-xs"
          >
            Chỉ hiện đơn vị có lịch
          </Button>
          <Select aria-label="Lọc học kỳ trên lịch tổng hợp" value={academicTerm} onChange={(e) => setAcademicTerm(e.target.value)} className="h-8 w-full text-xs sm:w-36">
            <option value="">Tất cả học kỳ</option>
            {termOptions.map((t) => <option key={t} value={t}>Học kỳ {t}</option>)}
          </Select>
          <Select aria-label="Lọc đơn vị trên lịch tổng hợp" value={clubFilter} onChange={(e) => setClubFilter(e.target.value)} className="h-8 w-full text-xs sm:w-52">
            <option value="">Tất cả đơn vị (Đoàn &amp; CLB)</option>
            {unitSelectOptions.map((u) => (
              <option key={u.clubId} value={u.clubId}>
                {u.clubCode ? `${u.clubCode} · ${u.clubName}` : u.clubName}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="neutral" dot={false}><span className="size-2 rounded-xs border border-dashed border-slate-500 bg-slate-200" /> Nháp / Dự kiến</Badge>
          <Badge tone="neutral" dot={false}><span className="size-2 rounded-xs border border-amber-500 bg-amber-100" /> Chờ Đoàn duyệt</Badge>
          <Badge tone="primary" dot={false}><span className="size-2 rounded-xs bg-primary/30" /> Đang mở ĐK</Badge>
          <Badge tone="success" dot={false}><span className="size-2 rounded-xs bg-primary" /> Đã hoàn thành</Badge>
          {conflictMap.size > 0 && (
            <Badge tone="danger"><AlertTriangle size={11} /> {conflictMap.size} sự kiện trùng khung giờ liên đơn vị</Badge>
          )}
        </div>
        {timelineQuery.data && (
          <div className="flex items-center gap-2">
            <span className="hidden text-[11px] text-muted-foreground sm:inline">Bấm vào sự kiện để xem chi tiết</span>
            <CountBadge>{timelineQuery.data.totalUnits} đơn vị · {timelineQuery.data.totalEvents} sự kiện</CountBadge>
          </div>
        )}
      </div>

      {timelineQuery.isPending ? (
        <LoadingRows />
      ) : timelineQuery.isError ? (
        <ErrorState message={describeError(timelineQuery.error)} onRetry={() => timelineQuery.refetch()} />
      ) : visibleUnits.length === 0 ? (
        <EmptyState
          icon={<CalendarRange />}
          title="Chưa có sự kiện trong khoảng thời gian này"
          description={onlyWithEvents ? "Tắt bộ lọc 'Chỉ hiện đơn vị có lịch' hoặc chuyển sang tháng/học kỳ khác." : "Thử chuyển sang khoảng thời gian khác hoặc bỏ lọc đơn vị."}
          actionLabel={onlyWithEvents ? "Hiện tất cả đơn vị" : undefined}
          onAction={onlyWithEvents ? () => setOnlyWithEvents(false) : undefined}
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <div className="min-w-[820px]">
              <div className="flex border-b border-border bg-slate-50 text-[11px] font-bold text-slate-600">
                <div className="sticky left-0 z-10 w-[220px] shrink-0 border-r border-border bg-slate-50 px-3 py-2.5">
                  Đoàn TN / Câu lạc bộ
                </div>
                <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${ticks.length}, minmax(0, 1fr))` }}>
                  {ticks.map((tick) => (
                    <div key={tick.toISOString()} className="border-r border-border/60 px-2 py-2.5 text-center last:border-r-0">
                      {scale === "term" ? `Th${tick.getMonth() + 1}/${tick.getFullYear()}` : tick.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}
                    </div>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-border/70">
                {visibleUnits.map((unit) => (
                  <div key={unit.clubId} className={cn("flex min-h-14 items-stretch", activeClubId === unit.clubId && "bg-rose-50/40")}>
                    <div className="sticky left-0 z-10 flex w-[220px] shrink-0 items-center gap-2.5 border-r border-border bg-card px-3 py-2">
                      <ClubAvatar
                        name={unit.clubName}
                        code={unit.clubCode}
                        logoUrl={clubLogoById.get(unit.clubId) ?? null}
                        fallbackUrl={mediaCatalog.data?.clubs?.[clubSlugFromCode(unit.clubCode)]?.logo ?? null}
                        size="sm"
                        className="size-7 shrink-0 rounded-lg"
                      />
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground" title={unit.clubName}>
                        {unit.clubName}
                      </span>
                      <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                        {unit.eventCount}
                      </span>
                    </div>

                    <div className="relative flex-1 bg-slate-50/30 px-1.5 py-2">
                      <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${ticks.length}, minmax(0, 1fr))` }}>
                        {ticks.map((tick) => <div key={tick.toISOString()} className="border-r border-border/40 last:border-r-0" />)}
                      </div>
                      {todayPct !== null && (
                        <div
                          aria-hidden="true"
                          style={{ left: `${todayPct}%` }}
                          className="pointer-events-none absolute inset-y-0 z-10 w-px bg-primary/65"
                        />
                      )}

                      {unit.events.length === 0 ? (
                        <div className="relative flex h-8 items-center px-2 text-[11px] text-muted-foreground">Chưa có sự kiện trong khung thời gian</div>
                      ) : (
                        <div className="relative space-y-1.5">
                          {unit.events.map((ev) => {
                            const { leftPct, widthPct } = computeGanttBarGeometry(start, end, ev.startTime, ev.endTime);
                            const isConflict = conflictMap.has(ev.id);
                            const isSelected = selectedEvent?.id === ev.id;
                            const alignRight = leftPct > 60;
                            return (
                              <div key={ev.id} className="relative h-8 w-full">
                                <button
                                  type="button"
                                  data-ui="gantt-event-bar"
                                  onClick={() => setSelectedEvent(ev)}
                                  style={
                                    alignRight
                                      ? { right: `${Math.max(0, 100 - (leftPct + widthPct))}%`, minWidth: `${widthPct}%` }
                                      : { left: `${leftPct}%`, minWidth: `${widthPct}%` }
                                  }
                                  title={`${ev.title} (${formatDateTime(ev.startTime)})${isConflict ? " · Trùng khung giờ liên đơn vị" : ""}`}
                                  className={cn(
                                    "absolute top-0 z-10 flex h-8 max-w-[min(360px,92%)] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-left text-[11.5px] font-semibold shadow-2xs transition-all hover:z-20 hover:shadow-sm",
                                    eventStatusBarClass(ev.status),
                                    isConflict && "ring-2 ring-destructive/80 ring-offset-1",
                                    isSelected && "z-20 ring-2 ring-primary ring-offset-1"
                                  )}
                                >
                                  {ev.attendanceLocked && <Lock size={11} className="shrink-0 opacity-85" />}
                                  {isConflict && <AlertTriangle size={11} className="shrink-0 text-destructive" />}
                                  <span className="shrink-0 font-mono text-[10.5px] opacity-80">{shortDay(ev.startTime)}</span>
                                  <span className="truncate">
                                    {ev.boothCode ? `[Gian ${ev.boothCode}] ` : ""}
                                    {ev.title}
                                  </span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                <BarChart3 size={14} className="text-primary" /> Tỷ lệ tham gia thực tế theo đơn vị
              </h4>
              <span className="text-[11px] text-muted-foreground">Lượt có mặt / Tổng lượt đăng ký hợp lệ</span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleUnits.map((u) => (
                <div key={u.clubId} className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <ClubAvatar
                        name={u.clubName}
                        code={u.clubCode}
                        logoUrl={clubLogoById.get(u.clubId) ?? null}
                        fallbackUrl={mediaCatalog.data?.clubs?.[clubSlugFromCode(u.clubCode)]?.logo ?? null}
                        size="sm"
                        className="size-7 shrink-0 rounded-lg"
                      />
                      <span className="truncate font-semibold text-slate-800" title={u.clubName}>{u.clubName}</span>
                    </div>
                    <span className="shrink-0 font-mono font-bold text-primary">{u.participationRate}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(0, Math.min(100, u.participationRate))}%` }} />
                  </div>
                  <p className="mt-1 font-mono text-[10.5px] text-muted-foreground">
                    {u.totalPresent} có mặt / {u.totalRegistrations} đăng ký ({u.eventCount} sự kiện)
                  </p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <EventsGanttDetailDrawer
        event={selectedEvent}
        conflicts={selectedEvent ? conflictMap.get(selectedEvent.id) ?? [] : []}
        clubLogoById={clubLogoById}
        mediaCatalog={mediaCatalog.data}
        onSelectEvent={(ev) => setSelectedEvent(ev)}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  );
}
