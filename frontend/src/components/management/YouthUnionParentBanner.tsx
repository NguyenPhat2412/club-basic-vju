"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { Club } from "@/lib/api";
import { ClubAvatar } from "@/components/shared/ClubMedia";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/useSession";
import { UNION_BOOK_VIEW } from "@/lib/club/youth-union";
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
  const session = useSession();
  return (
    <div className="px-3 pt-3 sm:px-4">
      <div
        data-ui="youth-union-parent-card"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/4 px-4 py-2.5"
      >
        <div className="flex min-w-0 items-center gap-3">
          <ClubAvatar name={club.name} code={club.code} logoUrl={club.logoUrl} fallbackUrl={fallbackLogo} size="sm" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              <span className="font-mono font-bold text-primary">{club.code}</span> · Đơn vị quản lý cấp Trường
            </p>
            <p className="truncate text-sm font-bold text-foreground">{club.name}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="outline" className="h-8 bg-card px-2.5 text-xs" onClick={() => onSelectTab(club.id, "directives")}>
            Chỉ đạo
          </Button>
          {session.canClubWide(UNION_BOOK_VIEW, club.id) && (
            <Button size="sm" variant="outline" className="h-8 bg-card px-2.5 text-xs" onClick={() => onSelectTab(club.id, "union-members")}>
              Sổ Đoàn viên
            </Button>
          )}
          <Button size="sm" variant="outline" className="h-8 bg-card px-2.5 text-xs" onClick={() => onSelectTab(club.id, "overview")}>
            Thống kê
          </Button>
          <Button size="sm" variant="outline" className="h-8 bg-card px-2.5 text-xs" onClick={() => onSelectTab(club.id, "events")}>
            Sự kiện
          </Button>
          <Button size="sm" variant="outline" className="h-8 bg-card px-2.5 text-xs" onClick={() => onSelectTab(club.id, "departments")}>
            Các Ban
          </Button>
          <Link
            href={`/clubs/${club.id}`}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-primary/30 bg-card px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
          >
            <ExternalLink size={12} /> Trang giới thiệu
          </Link>
        </div>
      </div>
    </div>
  );
}
