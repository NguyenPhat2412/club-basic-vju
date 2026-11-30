"use client";

import { CalendarDays } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { apiModel } from "@/lib/api";
import { Section } from "@/components/shared/Overlays";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import { describeError } from "@/components/shared/ListPage";
import { getMemberAttendedEvents } from "@/utils/member-event-history";

export function ClubMemberEventHistorySection({
  clubId,
  userId,
  fullName,
  studentCode,
}: {
  clubId: string;
  userId: string;
  fullName?: string;
  studentCode?: string;
}) {
  const search = (studentCode?.trim() || fullName?.trim() || "").slice(0, 120);
  const history = useQuery({
    queryKey: qk.trainingPointsReport("member-history", clubId, userId, search),
    queryFn: () => apiModel.trainingPointsReport({ clubId, search }),
    enabled: Boolean(clubId && userId && search),
    staleTime: 30_000,
  });
  const events = history.data ? getMemberAttendedEvents(history.data, userId) : [];

  return (
    <Section title="Lịch sử sự kiện đã điểm danh" icon={<CalendarDays />}>
      <p className="mb-3 text-xs text-muted-foreground">
        Gồm các lượt có mặt hoặc đi muộn do API báo cáo điểm rèn luyện cung cấp. Lượt chỉ đăng ký,
        vắng hoặc đã huỷ không nằm trong dữ liệu này.
      </p>
      {!search ? (
        <EmptyState
          title="Chưa có thông tin để tra cứu"
          description="Tài khoản này chưa có tên hoặc mã sinh viên trong hồ sơ thành viên."
        />
      ) : history.isPending ? (
        <LoadingRows rows={2} />
      ) : history.isError ? (
        <ErrorState message={describeError(history.error)} onRetry={() => history.refetch()} />
      ) : events.length === 0 ? (
        <EmptyState
          title="Chưa có lượt điểm danh"
          description="Không tìm thấy sự kiện có trạng thái Có mặt hoặc Đi muộn trong câu lạc bộ này."
        />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {events.map((event) => (
            <li
              key={event.eventId}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold">{event.title}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {formatDateTime(event.startTime ?? undefined)}
                </p>
              </div>
              <StatusBadge status={event.attendanceStatus ?? "UNKNOWN"} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
