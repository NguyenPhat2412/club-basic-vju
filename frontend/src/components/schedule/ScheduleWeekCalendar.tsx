"use client";

import { CalendarDays, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/utils";
import { getIntlLocale } from "@/i18n/config";
import {
  getCalendarWeekDays,
  getCalendarWeekRange,
  PersonalCalendarItem,
  PersonalCalendarKind,
} from "@/utils/schedule-calendar";

const ITEM_META: Record<PersonalCalendarKind, { label: string; tone: "primary" | "pending" | "success" }> = {
  EVENT: { label: "Sự kiện", tone: "primary" },
  TASK_DEADLINE: { label: "Hạn công việc", tone: "pending" },
  INTERVIEW: { label: "Phỏng vấn", tone: "success" },
};

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function itemDayKey(value: string): string {
  return dayKey(new Date(value));
}

function formatWeekLabel(start: Date): string {
  const end = getCalendarWeekDays(start)[6];
  const locale = getIntlLocale();
  const fromLabel = start.toLocaleDateString(locale, { day: "numeric", month: "short" });
  const toLabel = end.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
  return `${fromLabel} – ${toLabel}`;
}

function formatItemTime(item: PersonalCalendarItem): string {
  const start = formatTime(item.startTime);
  if (item.itemType === "TASK_DEADLINE") return `Hạn ${start}`;
  if (item.itemType === "EVENT" && item.endTime) return `${start} – ${formatTime(item.endTime)}`;
  return start;
}

export function ScheduleWeekCalendar({
  items,
  weekStart,
  onPreviousWeek,
  onNextWeek,
  onCurrentWeek,
}: {
  items: PersonalCalendarItem[];
  weekStart: Date;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
  onCurrentWeek: () => void;
}) {
  const days = getCalendarWeekDays(weekStart);
  const groupedItems = new Map<string, PersonalCalendarItem[]>();
  for (const item of items) {
    const key = itemDayKey(item.startTime);
    groupedItems.set(key, [...(groupedItems.get(key) ?? []), item]);
  }
  const now = new Date();
  const todayKey = dayKey(now);
  const isCurrentWeek = dayKey(getCalendarWeekRange(now).start) === dayKey(weekStart);
  const locale = getIntlLocale();

  return (
    <section aria-label="Lịch cá nhân theo tuần" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2">
        <div className="flex items-center gap-2">
          <CalendarDays size={16} className="text-primary" />
          <h2 className="text-sm font-bold text-foreground" aria-live="polite">
            {formatWeekLabel(weekStart)}
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <Button type="button" size="sm" variant="outline" aria-label="Tuần trước" onClick={onPreviousWeek}>
            <ChevronLeft size={14} /> <span className="hidden sm:inline">Tuần trước</span>
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={isCurrentWeek} onClick={onCurrentWeek}>
            Tuần này
          </Button>
          <Button type="button" size="sm" variant="outline" aria-label="Tuần sau" onClick={onNextWeek}>
            <span className="hidden sm:inline">Tuần sau</span> <ChevronRight size={14} />
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[1120px] grid-cols-7 gap-2">
          {days.map((day) => {
            const key = dayKey(day);
            const dayItems = groupedItems.get(key) ?? [];
            const isToday = key === todayKey;
            return (
              <section
                key={key}
                aria-label={day.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}
                className={`min-h-64 rounded-lg border ${isToday ? "border-primary/40 bg-primary/5" : "border-border bg-card"}`}
              >
                <header className="border-b border-border/70 px-2.5 py-2">
                  <p className="text-[11px] font-semibold uppercase text-muted-foreground">
                    {day.toLocaleDateString(locale, { weekday: "short" })}
                    {isToday && <span className="ml-1.5 text-primary">· Hôm nay</span>}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-foreground">
                    {day.toLocaleDateString(locale, { day: "2-digit", month: "2-digit" })}
                  </p>
                </header>
                <div className="space-y-2 p-2">
                  {dayItems.length === 0 ? (
                    <p className="px-1 py-2 text-[11px] text-muted-foreground">Không có lịch</p>
                  ) : (
                    dayItems.map((item) => (
                      <article key={`${item.itemType}-${item.id}`} className="space-y-1.5 rounded-md border border-border/70 bg-background p-2">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <Badge tone={ITEM_META[item.itemType].tone} dot={false}>{ITEM_META[item.itemType].label}</Badge>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="break-words text-xs font-semibold text-foreground">{item.title}</p>
                        <p className="font-mono text-[11px] font-semibold text-primary">{formatItemTime(item)}</p>
                        {item.clubName && <p className="break-words text-[11px] text-muted-foreground">{item.clubName}</p>}
                        {item.location && (
                          <p className="flex items-start gap-1 text-[11px] text-muted-foreground">
                            <MapPin size={11} className="mt-0.5 shrink-0" /> {item.location}
                          </p>
                        )}
                      </article>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
