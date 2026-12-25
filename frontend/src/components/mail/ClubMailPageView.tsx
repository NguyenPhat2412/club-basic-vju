"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { useSession } from "@/hooks/useSession";
import { MailCenterWorkspace } from "@/components/mail/MailCenterWorkspace";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { Button } from "@/components/ui/button";
import { describeError } from "@/components/shared/ListPage";

export function ClubMailPageView({ clubId }: { clubId: string }) {
  const session = useSession();

  const clubQuery = useQuery({
    queryKey: qk.clubs(clubId),
    queryFn: () => apiModel.club(clubId),
    enabled: session.ready && Boolean(clubId),
  });

  const canUpdateClub = session.canInClub("club.update", clubId);
  const canViewClubEmail =
    session.canInClub("club.email.view", clubId) ||
    session.canInClub("club.email.manage", clubId) ||
    canUpdateClub;
  const canManageClubEmail = session.canInClub("club.email.manage", clubId) || canUpdateClub;

  const backHref = `/management?tab=settings&clubId=${encodeURIComponent(clubId)}`;

  if (session.ready && !canViewClubEmail) {
    return (
      <div className="mx-auto max-w-5xl space-y-3 px-4 py-6">
        <EmptyState
          title="Không có quyền truy cập Email CLB"
          description="Bạn cần quyền Quản lý Email CLB hoặc Cập nhật CLB để mở trung tâm email này."
        />
        <div className="flex justify-center">
          <Link href={backHref}>
            <Button variant="outline" size="sm">
              <ArrowLeft size={14} />
              Quay lại Cài đặt CLB
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-border bg-white px-3 py-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link href={backHref}>
            <Button
              variant="outline"
              size="sm"
              title="Quay lại Cài đặt CLB"
              aria-label="Quay lại Cài đặt CLB"
              className="size-8 shrink-0 p-0"
            >
              <ArrowLeft size={14} />
            </Button>
          </Link>
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-sm font-bold text-foreground">Email CLB</h1>
            {clubQuery.data && (
              <span className="truncate text-xs text-muted-foreground">
                · <strong className="font-mono text-primary">{clubQuery.data.code}</strong> {clubQuery.data.name}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl flex-1 p-3 sm:p-5">
        {clubQuery.isLoading ? (
          <LoadingRows rows={4} />
        ) : clubQuery.isError ? (
          <ErrorState message={describeError(clubQuery.error)} onRetry={() => clubQuery.refetch()} />
        ) : clubQuery.data ? (
          <MailCenterWorkspace
            scope="club"
            clubId={clubId}
            canEdit={canManageClubEmail}
            defaultTestEmail={session.user?.email ?? clubQuery.data.contactEmail ?? ""}
            initialSubTab="templates"
          />
        ) : null}
      </div>
    </div>
  );
}
