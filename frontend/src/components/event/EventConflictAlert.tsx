"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, MapPin } from "lucide-react";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { formatDateTime } from "@/lib/utils";

export function EventConflictAlert({
  startTime,
  endTime,
  location,
  campusZone,
  excludeEventId,
  clubId,
  enabled = true,
}: {
  startTime?: string | null;
  endTime?: string | null;
  location?: string | null;
  campusZone?: string | null;
  excludeEventId?: string | null;
  clubId?: string | null;
  enabled?: boolean;
}) {
  const startDate = startTime ? new Date(startTime) : null;
  const endDate = endTime ? new Date(endTime) : null;
  const validRange =
    Boolean(enabled && startDate && endDate && !Number.isNaN(startDate.getTime()) && !Number.isNaN(endDate.getTime()) && endDate > startDate);

  const isoStart = validRange ? startDate!.toISOString() : "";
  const isoEnd = validRange ? endDate!.toISOString() : "";
  const cleanLocation = (location ?? "").trim();
  const cleanCampus = (campusZone ?? "").trim();

  const query = useQuery({
    queryKey: qk.eventConflicts(isoStart, isoEnd, cleanLocation, cleanCampus, excludeEventId ?? "", clubId ?? ""),
    queryFn: () =>
      apiModel.checkEventConflicts({
        startTime: isoStart,
        endTime: isoEnd,
        location: cleanLocation || undefined,
        campusZone: cleanCampus || undefined,
        excludeEventId: excludeEventId || undefined,
        clubId: clubId || undefined,
      }),
    enabled: validRange && (Boolean(cleanLocation) || (Boolean(cleanCampus) && cleanCampus !== "TBD" && cleanCampus !== "EXTERNAL")),
    staleTime: 15_000,
    retry: false,
  });

  const data = query.data;
  if (!data || data.totalConflicts === 0) return null;

  return (
    <div
      role="alert"
      data-ui="event-conflict-alert"
      className={
        data.hasVenueConflict
          ? "space-y-2 rounded-xl border border-primary/40 bg-rose-50/80 p-3 text-xs text-primary"
          : "space-y-2 rounded-xl border border-border bg-secondary/70 p-3 text-xs text-foreground"
      }
    >
      <p className="flex items-center gap-1.5 font-bold">
        <AlertTriangle size={14} className="shrink-0" />
        <span>
          {data.hasVenueConflict
            ? `Cảnh báo trùng địa điểm / hội trường (${data.totalConflicts} sự kiện chồng lấn)`
            : `Lưu ý: có ${data.totalConflicts} sự kiện khác diễn ra cùng khung giờ tại cùng cơ sở`}
        </span>
      </p>
      <ul className="space-y-1.5">
        {data.conflicts.slice(0, 4).map((item) => (
          <li
            key={item.eventId}
            className="rounded-lg border border-border/70 bg-card px-2.5 py-1.5 text-[11.5px] text-foreground"
          >
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="font-bold">
                [{item.clubCode}] {item.title}
              </span>
              <span className="font-mono text-[10.5px] text-muted-foreground" data-no-i18n="true">
                {formatDateTime(item.startTime)} – {formatDateTime(item.endTime)}
              </span>
            </div>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              <MapPin size={11} className="shrink-0 text-primary" />
              <span>{item.reason}</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
