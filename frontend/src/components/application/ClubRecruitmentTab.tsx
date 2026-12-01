"use client";

import { ClipboardList, FileSpreadsheet } from "lucide-react";
import { Department } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ApplicationsTab } from "@/components/application/ClubApplicationsTab";
import { FormsTab } from "@/components/application/FormsTab";

export type RecruitmentSubTab = "applications" | "forms";

export function ClubRecruitmentTab({
  clubId,
  clubName,
  subTab,
  canViewApps,
  canManageForms,
  activeDepartments,
  onChangeSubTab,
  onNotice,
  onError,
  onRefreshMembers,
}: {
  clubId: string;
  clubName?: string;
  subTab: RecruitmentSubTab;
  canViewApps: boolean;
  canManageForms: boolean;
  activeDepartments: Department[];
  onChangeSubTab: (next: RecruitmentSubTab) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
  onRefreshMembers: () => void;
}) {
  const effectiveSubTab: RecruitmentSubTab =
    subTab === "forms" && canManageForms
      ? "forms"
      : canViewApps
        ? "applications"
        : "forms";

  return (
    <div className="flex flex-1 flex-col">
      {canViewApps && canManageForms && (
        <div className="flex items-center gap-1 border-b border-border bg-card px-3 py-2 sm:px-4">
          <div className="inline-flex rounded-lg border border-border bg-secondary/70 p-0.5" role="tablist" aria-label="Tuyển thành viên">
            <button
              type="button"
              role="tab"
              aria-selected={effectiveSubTab === "applications"}
              onClick={() => onChangeSubTab("applications")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors",
                effectiveSubTab === "applications"
                  ? "bg-card text-primary shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ClipboardList size={13} /> Đơn ứng tuyển
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveSubTab === "forms"}
              onClick={() => onChangeSubTab("forms")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors",
                effectiveSubTab === "forms"
                  ? "bg-card text-primary shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileSpreadsheet size={13} /> Đợt tuyển thành viên
            </button>
          </div>
        </div>
      )}

      {effectiveSubTab === "forms" ? (
        <FormsTab
          clubId={clubId}
          clubName={clubName}
          onNotice={onNotice}
          onError={onError}
        />
      ) : (
        <ApplicationsTab
          clubId={clubId}
          clubName={clubName}
          activeDepartments={activeDepartments}
          onNotice={onNotice}
          onError={onError}
          onRefreshMembers={onRefreshMembers}
        />
      )}
    </div>
  );
}
