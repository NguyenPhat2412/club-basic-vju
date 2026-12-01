"use client";

import { CalendarDays } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { apiModel } from "@/lib/api";
import { Section } from "@/components/shared/Overlays";
import { ErrorState, LoadingRows } from "@/components/shared/States";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import { describeError } from "@/components/shared/ListPage";

export function ClubMemberEventHistorySection({
  clubId,
  userId,
}: {
  clubId: string;
  userId: string;
}) {
  const activity = useQuery({
    queryKey: qk.memberActivitySummary(clubId, userId),
    queryFn: () => apiModel.memberActivitySummary(clubId, userId),
    enabled: Boolean(clubId && userId),
    staleTime: 30_000,
  });
  const summary = activity.data;

  return (
    <Section title="Tổng quan hoạt động sự kiện" icon={<CalendarDays />}>
      <p className="mb-3 text-xs text-muted-foreground">
        Tỷ lệ có mặt = Có mặt/Đi muộn trên tổng lượt đã ghi nhận điểm danh. Lượt minh chứng ĐRL là
        số sự kiện Có mặt/Đi muộn, chưa phải điểm ĐRL chính thức.
      </p>
      {activity.isPending ? (
        <LoadingRows rows={2} />
      ) : activity.isError ? (
        <ErrorState message={describeError(activity.error)} onRetry={() => activity.refetch()} />
      ) : summary ? (
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-xs text-muted-foreground">Sự kiện đã tham gia</p>
              <p className="mt-1 text-xl font-bold">{summary.attendedEventCount}</p>
              <p className="text-[11px] text-muted-foreground">Lượt Có mặt hoặc Đi muộn</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-xs text-muted-foreground">Tỷ lệ có mặt</p>
              <p className="mt-1 text-xl font-bold">{summary.attendanceRate}%</p>
              <p className="text-[11px] text-muted-foreground">
                {summary.attendedEventCount}/{summary.recordedAttendanceCount} lượt điểm danh
              </p>
            </div>
          </div>

          <div>
            <h4 className="mb-2 text-xs font-bold">Hoạt động gần nhất</h4>
            {summary.latestActivity ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{summary.latestActivity.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {formatDateTime(summary.latestActivity.startTime)}
                  </p>
                </div>
                <StatusBadge status={summary.latestActivity.attendanceStatus} />
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                Chưa có hoạt động điểm danh được ghi nhận.
              </p>
            )}
          </div>

          <div>
            <h4 className="mb-2 text-xs font-bold">Lượt minh chứng theo học kỳ</h4>
            {summary.semesters.length ? (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {summary.semesters.map((semester) => (
                  <li
                    key={semester.academicTerm}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold">Học kỳ {semester.academicTerm}</span>
                    <span>
                      {semester.attendedEventCount} lượt minh chứng · {semester.attendanceRate}% có mặt
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">Chưa có lượt điểm danh theo học kỳ.</p>
            )}
          </div>

          <div>
            <h4 className="mb-2 text-xs font-bold">Lịch sử điểm danh</h4>
            {summary.eventHistory.length ? (
              <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                {summary.eventHistory.map((event) => (
                  <li
                    key={event.eventId}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{event.title}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {formatDateTime(event.startTime)} · Học kỳ {event.academicTerm ?? "—"}
                      </p>
                    </div>
                    <StatusBadge status={event.attendanceStatus} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">Chưa có lịch sử điểm danh.</p>
            )}
          </div>
        </div>
      ) : null}
    </Section>
  );
}
