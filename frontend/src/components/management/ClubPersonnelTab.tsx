"use client";

import { type ComponentProps, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, UsersRound } from "lucide-react";
import { qk } from "@/lib/api/query-keys";
import { cn } from "@/lib/utils";
import { DepartmentsTab } from "@/components/department/DepartmentsTab";
import { ClubMembersImportModal } from "@/components/management/ClubMembersImportModal";
import { ClubMembersTab } from "@/components/management/ClubMembersTab";

export type PersonnelSubTab = "members" | "departments";

export function ClubPersonnelTab({
  clubId,
  isYouthUnion = false,
  subTab,
  canViewMembersTab,
  canViewDepartmentsTab,
  onChangeSubTab,
  onNotice,
  onError,
  membersProps,
}: {
  clubId: string;
  isYouthUnion?: boolean;
  subTab: PersonnelSubTab;
  canViewMembersTab: boolean;
  canViewDepartmentsTab: boolean;
  onChangeSubTab: (next: PersonnelSubTab) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
  membersProps: ComponentProps<typeof ClubMembersTab>;
}) {
  const queryClient = useQueryClient();
  const [importOpen, setImportOpen] = useState(false);

  const effectiveSubTab: PersonnelSubTab =
    subTab === "departments" && canViewDepartmentsTab
      ? "departments"
      : canViewMembersTab
        ? "members"
        : "departments";

  return (
    <div className="flex flex-1 flex-col">
      {canViewMembersTab && canViewDepartmentsTab && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-1.5 sm:px-4">
          <div
            className="inline-flex rounded-lg border border-border bg-secondary/70 p-0.5"
            role="tablist"
            aria-label="Nhân sự câu lạc bộ"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveSubTab === "members"}
              onClick={() => onChangeSubTab("members")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors",
                effectiveSubTab === "members"
                  ? "bg-card text-primary shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <UsersRound size={13} /> Thành viên
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveSubTab === "departments"}
              onClick={() => onChangeSubTab("departments")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors",
                effectiveSubTab === "departments"
                  ? "bg-card text-primary shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Building2 size={13} /> Ban chuyên môn
            </button>
          </div>
        </div>
      )}

      {effectiveSubTab === "departments" ? (
        <DepartmentsTab clubId={clubId} isYouthUnion={isYouthUnion} onNotice={onNotice} onError={onError} />
      ) : (
        <>
          <ClubMembersTab {...membersProps} onOpenImport={() => setImportOpen(true)} />
          <ClubMembersImportModal
            clubId={clubId}
            open={importOpen}
            onClose={() => setImportOpen(false)}
            onImported={(res) => {
              onNotice(`Đã nhập ${res.importedCount} thành viên mới${res.departmentAssignedCount > 0 ? ` và phân ban cho ${res.departmentAssignedCount} lượt` : ""}.`);
              onError("");
              void queryClient.invalidateQueries({ queryKey: qk.clubMembers(clubId) });
              void queryClient.invalidateQueries({ queryKey: qk.departments(clubId) });
            }}
          />
        </>
      )}
    </div>
  );
}
