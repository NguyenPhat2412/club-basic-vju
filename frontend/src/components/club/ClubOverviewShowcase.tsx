"use client";

import { Clock, MapPin } from "lucide-react";
import type { Club } from "@/types/club/club.types";
import { normalizeClubOverviewConfig } from "@/forms/club/club-overview-config";

/** What the club wrote about itself. Its name, slogan and field are already in the page header. */
export function ClubOverviewShowcase({ club }: { club: Club }) {
  const cfg = normalizeClubOverviewConfig(club.overviewConfig);
  const showSchedule =
    cfg.enabledBlocks.includes("schedule") && Boolean(cfg.campusLocation || cfg.operatingSchedule);
  const showMetrics = cfg.enabledBlocks.includes("metrics") && cfg.customMetrics.length > 0;
  const showHighlights = cfg.enabledBlocks.includes("highlights") && cfg.highlights.length > 0;

  if (!showSchedule && !showMetrics && !showHighlights) return null;

  return (
    <section className="space-y-6 rounded-2xl border border-border bg-card p-5">
      {showSchedule && (
        <dl className="grid gap-5 text-sm leading-6 sm:grid-cols-2">
          {cfg.campusLocation && (
            <div className="flex min-w-0 gap-3">
              <MapPin size={16} className="mt-1 shrink-0 text-primary" />
              <div className="min-w-0">
                <dt className="font-bold text-foreground">Địa điểm hoạt động</dt>
                <dd className="text-muted-foreground">{cfg.campusLocation}</dd>
              </div>
            </div>
          )}
          {cfg.operatingSchedule && (
            <div className="flex min-w-0 gap-3">
              <Clock size={16} className="mt-1 shrink-0 text-primary" />
              <div className="min-w-0">
                <dt className="font-bold text-foreground">Lịch sinh hoạt định kỳ</dt>
                <dd className="text-muted-foreground">{cfg.operatingSchedule}</dd>
              </div>
            </div>
          )}
        </dl>
      )}

      {showMetrics && (
        <dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          {cfg.customMetrics.map((m, idx) => (
            <div key={`${m.label}-${idx}`} className="flex min-w-0 flex-col-reverse justify-end">
              <dt className="mt-1 text-xs leading-5 text-muted-foreground">
                <span className="font-semibold text-foreground">{m.label}</span>
                {m.sub && <span className="block">{m.sub}</span>}
              </dt>
              <dd className="break-words text-xl font-extrabold tabular-nums text-primary">{m.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {showHighlights && (
        <div>
          <h2 className="text-sm font-bold text-foreground">Dấu ấn &amp; Hoạt động đặc trưng</h2>
          <ul className="mt-1 divide-y divide-border/60">
            {cfg.highlights.map((h, idx) => (
              <li key={`${h.title}-${idx}`} className="py-4 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="text-sm font-semibold text-foreground">{h.title}</p>
                  {h.tag && <span className="text-xs text-muted-foreground">{h.tag}</span>}
                </div>
                {h.description && (
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{h.description}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
