"use client";

import { ClipboardList, Sparkles, Users } from "lucide-react";
import type { Club } from "@/lib/api";
import { ClubAvatar } from "@/components/shared/ClubMedia";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ClubManagementTabKey } from "@/forms/club/club-form";

export function YouthUnionParentBanner({
  club,
  fallbackLogo,
  onSelectTab,
}: {
  club: Club;
  fallbackLogo?: string | null;
  onSelectTab: (clubId: string, tab: ClubManagementTabKey) => void;
}) {
  return (
    <div className="px-3 pt-3 sm:px-5">
      <div
        data-ui="youth-union-parent-card"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/4 px-4 py-3 shadow-2xs"
      >
        <div className="flex min-w-0 items-center gap-3">
          <ClubAvatar name={club.name} code={club.code} logoUrl={club.logoUrl} fallbackUrl={fallbackLogo} size="sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="primary" dot={false}>Đơn vị quản lý cấp Trường</Badge>
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-primary ring-1 ring-primary/20">
                {club.code}
              </code>
            </div>
            <p className="mt-0.5 truncate text-sm font-bold text-foreground">{club.name}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => onSelectTab(club.id, "overview")}>
            <Sparkles size={13} /> Thống kê Đoàn
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => onSelectTab(club.id, "events")}>
            <ClipboardList size={13} /> Sự kiện Đoàn
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => onSelectTab(club.id, "departments")}>
            <Users size={13} /> Các Ban
          </Button>
        </div>
      </div>
    </div>
  );
}
