import type {
  AttendedEventItem,
  TrainingPointReportResponse,
} from "@/types/statistics/statistics.types";

export function getMemberAttendedEvents(
  report: TrainingPointReportResponse,
  userId: string,
): AttendedEventItem[] {
  return report.items.find((item) => item.userId === userId)?.attendedEvents ?? [];
}
