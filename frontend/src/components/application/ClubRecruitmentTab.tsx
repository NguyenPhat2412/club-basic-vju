"use client";

import { useState } from "react";
import { ClipboardList, FileSpreadsheet, MailPlus } from "lucide-react";
import { Department } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ApplicationsTab } from "@/components/application/ClubApplicationsTab";
import { FormsTab } from "@/components/application/FormsTab";
import { ClubInvitationsModal } from "@/components/management/ClubInvitationsModal";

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
  const [inviteOpen, setInviteOpen] = useState(false);
  const effectiveSubTab: RecruitmentSubTab =
    subTab === "forms" && canManageForms
      ? "forms"
      : canViewApps
        ? "applications"
        : "forms";

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2 sm:px-4">
        {canViewApps && canManageForms ? (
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
        ) : <div />}

        <Button
          type="button"
          size="sm"
          variant="outline"
          title="Mời tham gia qua Email, CSV hoặc Link & QR"
          aria-label="Mời tham gia qua Email, CSV hoặc Link & QR"
          className="h-8 px-2.5 text-xs font-bold"
          onClick={() => setInviteOpen(true)}
        >
          <MailPlus size={13} /> Mời
        </Button>
      </div>

      <ClubInvitationsModal
        open={inviteOpen}
        clubId={clubId}
        clubName={clubName}
        departments={activeDepartments}
        defaultInviteType="APPLY_FORM"
        onClose={() => setInviteOpen(false)}
      />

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
