"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Mail } from "lucide-react";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { useSession } from "@/hooks/useSession";
import { MailCenterWorkspace } from "@/components/mail/MailCenterWorkspace";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { Badge } from "@/components/ui/badge";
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
    <div className="mx-auto w-full max-w-7xl space-y-4 px-3 py-4 sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={backHref}>
            <Button variant="outline" size="sm" className="h-8 shrink-0">
              <ArrowLeft size={14} />
              <span className="hidden sm:inline">Cài đặt CLB</span>
            </Button>
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Mail size={15} className="shrink-0 text-primary" />
              <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                Trung tâm Email CLB
              </h1>
              {clubQuery.data && (
                <Badge tone="primary" dot={false}>
                  {clubQuery.data.code}
                </Badge>
              )}
            </div>
            <p className="truncate text-xs text-slate-500">
              {clubQuery.data
                ? `${clubQuery.data.name} · Cấu hình SMTP/Reply-To, tùy biến mẫu thư & theo dõi nhật ký gửi`
                : "Đang tải thông tin câu lạc bộ…"}
            </p>
          </div>
        </div>
      </div>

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
  );
}
