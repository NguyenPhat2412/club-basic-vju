"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowUpRight, Clock, Lock, MapPin, Users } from "lucide-react";
import type { TimelineEventItem } from "@/lib/api";
import { ClubAvatar } from "@/components/shared/ClubMedia";
import { EntityDrawer } from "@/components/shared/Overlays";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { clubSlugFromCode, type ClubMediaCatalog } from "@/lib/media";

function shortRange(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  const sDay = `${pad(s.getDate())}/${pad(s.getMonth() + 1)}`;
  const eDay = `${pad(e.getDate())}/${pad(e.getMonth() + 1)}`;
  const sTime = `${pad(s.getHours())}:${pad(s.getMinutes())}`;
  const eTime = `${pad(e.getHours())}:${pad(e.getMinutes())}`;
  return sDay === eDay ? `${sDay} · ${sTime}–${eTime}` : `${sDay} ${sTime} – ${eDay} ${eTime}`;
}

export function EventsGanttDetailDrawer({
  event,
  conflicts,
  clubLogoById,
  mediaCatalog,
  onSelectEvent,
  onClose,
}: {
  event: TimelineEventItem | null;
  conflicts: TimelineEventItem[];
  clubLogoById: Map<string, string | null>;
  mediaCatalog?: ClubMediaCatalog;
  onSelectEvent: (ev: TimelineEventItem) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [showAllConflicts, setShowAllConflicts] = useState(false);

  const logoOf = (clubId: string, clubCode: string) => ({
    logoUrl: clubLogoById.get(clubId) ?? null,
    fallbackUrl: mediaCatalog?.clubs?.[clubSlugFromCode(clubCode)]?.logo ?? null,
  });

  const groupedConflicts = useMemo(() => {
    const map = new Map<string, { clubId: string; clubCode: string; clubName: string; items: TimelineEventItem[] }>();
    for (const c of conflicts) {
      const existing = map.get(c.clubId);
      if (existing) existing.items.push(c);
      else map.set(c.clubId, { clubId: c.clubId, clubCode: c.clubCode, clubName: c.clubName, items: [c] });
    }
    return Array.from(map.values());
  }, [conflicts]);

  const visibleGroups = showAllConflicts ? groupedConflicts : groupedConflicts.slice(0, 3);
  const hiddenGroupCount = groupedConflicts.length - visibleGroups.length;

  return (
    <EntityDrawer
      open={Boolean(event)}
      onClose={() => {
        setShowAllConflicts(false);
        onClose();
      }}
      title={event?.title ?? "Chi tiết sự kiện"}
      subtitle={event?.clubName}
      icon={
        event ? (
          <ClubAvatar
            name={event.clubName}
            code={event.clubCode}
            {...logoOf(event.clubId, event.clubCode)}
            size="sm"
            className="size-8 rounded-lg"
          />
        ) : undefined
      }
      footer={
        event ? (
          <div className="flex w-full items-center justify-between gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Đóng
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                const targetClubId = event.clubId;
                onClose();
                router.push(`/management?tab=events&clubId=${targetClubId}`);
              }}
            >
              Mở quản lý sự kiện <ArrowUpRight size={14} />
            </Button>
          </div>
        ) : undefined
      }
    >
      {event && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={event.status} />
            {event.academicTerm && <Badge tone="neutral" dot={false}>HK {event.academicTerm}</Badge>}
            {event.attendanceLocked && (
              <Badge tone="success" dot={false}><Lock size={11} /> Đã chốt sổ</Badge>
            )}
          </div>

          <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3.5 text-xs">
            <div className="flex items-start gap-2.5">
              <Clock size={14} className="mt-0.5 shrink-0 text-primary" />
              <span className="font-mono font-semibold text-foreground">{shortRange(event.startTime, event.endTime)}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin size={14} className="mt-0.5 shrink-0 text-primary" />
              <span className="text-foreground">{event.location || "Chưa cập nhật địa điểm"}</span>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <Users size={14} className="shrink-0 text-primary" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="text-muted-foreground">
                    Điểm danh: <strong className="text-foreground">{event.presentCount}/{event.registrationCount}</strong>
                  </span>
                  <span className="font-mono font-bold text-primary">{event.participationRate}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, event.participationRate))}%` }} />
                </div>
              </div>
            </div>
          </div>

          {groupedConflicts.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                <AlertTriangle size={13} /> Trùng khung giờ ({conflicts.length} sự kiện)
              </p>
              <div className="space-y-2">
                {visibleGroups.map((group) => (
                  <div key={group.clubId} className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-2.5">
                    <div className="mb-1.5 flex items-center gap-2">
                      <ClubAvatar
                        name={group.clubName}
                        code={group.clubCode}
                        {...logoOf(group.clubId, group.clubCode)}
                        size="sm"
                        className="size-5 shrink-0 rounded-md"
                      />
                      <span className="truncate text-[11px] font-bold text-rose-900">{group.clubName}</span>
                    </div>
                    <div className="space-y-1 pl-7">
                      {group.items.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setShowAllConflicts(false);
                            onSelectEvent(c);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors hover:bg-rose-100/80"
                        >
                          <span className="truncate font-medium text-foreground">{c.title}</span>
                          <span className="shrink-0 font-mono text-[10.5px] text-rose-700">{shortRange(c.startTime, c.endTime)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                {hiddenGroupCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllConflicts(true)}
                    className="w-full rounded-lg border border-dashed border-rose-200 py-1.5 text-center text-[11.5px] font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Xem thêm {hiddenGroupCount} CLB trùng giờ
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </EntityDrawer>
  );
}
