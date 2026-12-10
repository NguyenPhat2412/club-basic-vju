"use client";

import { Award, Calendar, FileSpreadsheet } from "lucide-react";
import type { Department } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AnnualPlanTab } from "@/components/event/AnnualPlanTab";
import { EventsTab } from "@/components/event/EventsTab";
import { ClubCertificatesOverviewSection } from "@/components/management/ClubCertificatesOverviewSection";

export type ClubEventsSubTab = "events" | "annual-plan" | "certificates" | "activity-types";

export function ClubEventsWorkspaceTab({
  clubId,
  clubCode,
  subTab,
  departments,
  canViewCertificates,
  canViewAllUnitsCertificates,
  initialCertSearch,
  onChangeSubTab,
  onNotice,
  onError,
}: {
  clubId: string;
  clubCode?: string;
  subTab: ClubEventsSubTab;
  departments: Department[];
  canViewCertificates: boolean;
  canViewAllUnitsCertificates: boolean;
  initialCertSearch: string;
  onChangeSubTab: (next: ClubEventsSubTab) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const effectiveSubTab: "events" | "annual-plan" | "certificates" =
    subTab === "certificates" && canViewCertificates
      ? "certificates"
      : subTab === "annual-plan"
        ? "annual-plan"
        : "events";

  const tabs: { key: "events" | "annual-plan" | "certificates"; label: string; icon: React.ReactNode }[] = [
    { key: "events", label: "Sự kiện", icon: <Calendar size={13} /> },
    { key: "annual-plan", label: "Kế hoạch năm", icon: <FileSpreadsheet size={13} /> },
    ...(canViewCertificates
      ? [{ key: "certificates" as const, label: "Chứng nhận", icon: <Award size={13} /> }]
      : []),
  ];

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-1 border-b border-border bg-card px-3 py-1.5 sm:px-4">
        <div
          className="inline-flex rounded-lg border border-border bg-secondary/70 p-0.5"
          role="tablist"
          aria-label="Phân mục sự kiện CLB"
        >
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={effectiveSubTab === item.key}
              onClick={() => onChangeSubTab(item.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors",
                effectiveSubTab === item.key
                  ? "bg-card text-primary shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {effectiveSubTab === "certificates" ? (
        <ClubCertificatesOverviewSection
          key={`${clubId}:${initialCertSearch}`}
          clubId={clubId}
          clubCode={clubCode}
          mode="page"
          initialSearch={initialCertSearch}
          canViewAllUnits={canViewAllUnitsCertificates}
        />
      ) : effectiveSubTab === "annual-plan" ? (
        <AnnualPlanTab
          key={clubId}
          clubId={clubId}
          clubCode={clubCode}
          departments={departments}
          onNotice={onNotice}
          onError={onError}
        />
      ) : (
        <EventsTab
          clubId={clubId}
          departments={departments}
          onNotice={onNotice}
          onError={onError}
        />
      )}
    </div>
  );
}
