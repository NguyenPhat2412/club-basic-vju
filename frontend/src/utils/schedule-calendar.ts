import type { ApplicationSummary } from "@/types/application/application.types";
import type { CalendarItem } from "@/types/event/event.types";

export type PersonalCalendarKind = "EVENT" | "TASK_DEADLINE" | "INTERVIEW";

export type PersonalCalendarItem = {
  id: string;
  itemType: PersonalCalendarKind;
  clubName: string;
  title: string;
  location?: string;
  startTime: string;
  endTime?: string;
  status: string;
};

export type CalendarWeekRange = {
  start: Date;
  endExclusive: Date;
};

export function getCalendarWeekRange(anchor: Date): CalendarWeekRange {
  const start = new Date(anchor);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));

  const endExclusive = new Date(start);
  endExclusive.setDate(endExclusive.getDate() + 7);
  return { start, endExclusive };
}

export function shiftCalendarWeek(anchor: Date, weeks: number): Date {
  const shifted = new Date(anchor);
  shifted.setDate(shifted.getDate() + weeks * 7);
  return shifted;
}

export function toCalendarQueryRange(range: CalendarWeekRange): { from: string; to: string } {
  return {
    from: range.start.toISOString(),
    to: new Date(range.endExclusive.getTime() - 1).toISOString(),
  };
}

export function getCalendarWeekDays(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart);
    day.setDate(day.getDate() + index);
    return day;
  });
}

export function buildPersonalCalendar(
  calendarItems: CalendarItem[],
  applications: ApplicationSummary[],
  range: CalendarWeekRange,
): PersonalCalendarItem[] {
  const isInWeek = (value: string) => {
    const time = Date.parse(value);
    return Number.isFinite(time) && time >= range.start.getTime() && time < range.endExclusive.getTime();
  };

  const items: PersonalCalendarItem[] = [
    ...calendarItems
      .filter((item) => isInWeek(item.startTime))
      .map((item) => ({
        id: item.id,
        itemType: item.itemType,
        clubName: item.clubName,
        title: item.title,
        location: item.location,
        startTime: item.startTime,
        endTime: item.endTime,
        status: item.status,
      })),
    ...applications
      .filter(
        (application) =>
          application.interviewAt &&
          application.status !== "REJECTED" &&
          application.status !== "CANCELLED" &&
          isInWeek(application.interviewAt),
      )
      .map((application) => ({
        id: application.id,
        itemType: "INTERVIEW" as const,
        clubName: application.clubName,
        title: `Phỏng vấn ứng tuyển${application.preferredDepartmentName ? ` · ${application.preferredDepartmentName}` : ""}`,
        location: application.interviewLocation,
        startTime: application.interviewAt!,
        status: application.status,
      })),
  ];

  return items.sort((left, right) => Date.parse(left.startTime) - Date.parse(right.startTime));
}
