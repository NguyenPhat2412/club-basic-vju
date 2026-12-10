"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiModel, type Club, type UserRole } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";

function roleWeight(roleCode: string): number {
  if (roleCode === "SYSTEM_ADMIN") return 5;
  if (roleCode === "YOUTH_UNION_LEADER") return 4.5;
  if (roleCode === "CLUB_PRESIDENT") return 4;
  if (roleCode === "YOUTH_UNION_OFFICER") return 3.5;
  if (roleCode === "CLUB_VICE_PRESIDENT") return 3;
  if (roleCode === "DEPARTMENT_HEAD") return 2;
  return 1;
}

type RoleClubEntry = {
  key: string;
  label: string;
  clubCode?: string;
  isLeader: boolean;
  weight: number;
};

function summarizeUserRoles(roles: UserRole[], clubsById: Map<string, Club>): RoleClubEntry[] {
  const globalEntries: RoleClubEntry[] = [];
  const bestByClub = new Map<string, RoleClubEntry>();
  const standaloneDept: RoleClubEntry[] = [];

  for (const r of roles) {
    const weight = roleWeight(r.roleCode);
    const name = r.roleName || r.roleCode;
    if (r.scope === "GLOBAL") {
      if (!globalEntries.some((g) => g.label === name)) {
        globalEntries.push({ key: `g:${r.roleCode}`, label: name, isLeader: true, weight });
      }
      continue;
    }
    if (r.clubId) {
      const club = clubsById.get(r.clubId);
      const clubCode = club?.code ?? r.clubId.slice(0, 6).toUpperCase();
      const prev = bestByClub.get(r.clubId);
      if (!prev || weight > prev.weight) {
        bestByClub.set(r.clubId, {
          key: `c:${r.clubId}`,
          label: name,
          clubCode,
          isLeader: weight >= 2,
          weight,
        });
      }
      continue;
    }
    if (!standaloneDept.some((d) => d.label === name)) {
      standaloneDept.push({ key: `d:${r.roleCode}`, label: name, isLeader: true, weight });
    }
  }

  return [
    ...globalEntries,
    ...Array.from(bestByClub.values()).sort((a, b) => b.weight - a.weight || (a.clubCode ?? "").localeCompare(b.clubCode ?? "")),
    ...standaloneDept,
  ];
}

export function UserRoleClubCell({
  userId,
  clubsById,
  canViewRoles,
  mode,
}: {
  userId: string;
  clubsById: Map<string, Club>;
  canViewRoles: boolean;
  mode: "role" | "club";
}) {
  const rolesQuery = useQuery({
    queryKey: qk.userRoles(userId),
    queryFn: () => apiModel.userRoles(userId),
    enabled: canViewRoles && Boolean(userId),
    staleTime: 60_000,
  });

  const entries = useMemo(
    () => summarizeUserRoles(rolesQuery.data ?? [], clubsById),
    [clubsById, rolesQuery.data],
  );

  if (!canViewRoles) {
    return <span className="text-muted-foreground">—</span>;
  }
  if (rolesQuery.isPending) {
    return <span className="text-[11px] text-muted-foreground">…</span>;
  }

  if (mode === "role") {
    const allRoles: { label: string; isLeader: boolean }[] = [];
    for (const e of entries) {
      if (!allRoles.some((r) => r.label === e.label)) {
        allRoles.push({ label: e.label, isLeader: e.isLeader });
      }
    }
    if (allRoles.length === 0) {
      return <span className="text-xs text-muted-foreground">—</span>;
    }
    const leaders = allRoles.filter((r) => r.isLeader);
    const displayRoles = leaders.length > 0 ? leaders : allRoles;
    const primary = displayRoles[0]!;
    const extraCount = displayRoles.length - 1;
    const full = allRoles.map((r) => r.label).join(", ");
    return (
      <div className="flex items-center gap-1 whitespace-nowrap text-xs" title={full}>
        <span className={primary.isLeader ? "max-w-[165px] truncate font-semibold text-slate-900" : "max-w-[165px] truncate text-slate-600"}>
          {primary.label}
        </span>
        {extraCount > 0 && <span className="text-[11px] font-medium text-slate-400">+{extraCount}</span>}
      </div>
    );
  }

  const clubs = entries.filter((e) => Boolean(e.clubCode));
  if (clubs.length === 0) {
    return <span className="whitespace-nowrap text-xs text-muted-foreground">Chưa tham gia</span>;
  }
  const primaryClub = clubs[0]!;
  const extraClubs = clubs.length - 1;
  const fullClubs = clubs
    .map((e) => {
      const id = e.key.replace(/^c:/, "");
      const name = clubsById.get(id)?.name;
      return name ? `${e.clubCode} — ${name}` : e.clubCode;
    })
    .join(", ");

  return (
    <div className="flex items-center gap-1 whitespace-nowrap" title={fullClubs}>
      <span className="max-w-[100px] truncate font-mono text-xs font-semibold text-slate-700">
        {primaryClub.clubCode}
      </span>
      {extraClubs > 0 && <span className="text-[11px] font-medium text-slate-400">+{extraClubs}</span>}
    </div>
  );
}
