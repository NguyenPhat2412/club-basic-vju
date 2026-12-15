"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  MailCheck,
  UserPlus,
} from "lucide-react";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { useOptionalSession } from "@/hooks/useOptionalSession";
import { AuthModal, type AuthModalMode } from "@/components/auth/AuthModal";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

export function ClubInviteLandingView({ token }: { token: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { user, settled } = useOptionalSession();
  const sessionLoading = !settled;
  const [authMode, setAuthMode] = useState<AuthModalMode | null>(null);

  const inviteQuery = useQuery({
    queryKey: qk.publicInvitation(token),
    queryFn: () => apiModel.getPublicInvitation(token),
    retry: false,
  });

  const acceptMutation = useMutation({
    mutationFn: () => apiModel.acceptClubInvitation(token),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: qk.myMemberships() });
      qc.invalidateQueries({ queryKey: qk.myApplications() });
      toast.success(
        res.inviteType === "JOIN_DIRECT"
          ? `Chào mừng bạn chính thức gia nhập ${res.clubName}!`
          : `Đã xác nhận lời mời! Đang mở đơn ứng tuyển ${res.clubName}...`,
      );
      router.push(res.redirectPath);
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const logoutMutation = useMutation({
    mutationFn: () => apiModel.logout(),
    onSuccess: async () => {
      await qc.invalidateQueries();
      setAuthMode("login");
    },
  });

  const inv = inviteQuery.data;
  const emailMatches =
    !!user?.email && !!inv?.invitedEmail && user.email.toLowerCase() === inv.invitedEmail.toLowerCase();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
          <Link href="/home" className="text-sm font-extrabold tracking-tight text-primary">
            VJU ClubHub
          </Link>
          <Badge tone="primary" dot={false}>
            Lời mời CLB
          </Badge>
        </div>

        {inviteQuery.isPending ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Đang kiểm tra liên kết lời mời...</p>
        ) : inviteQuery.isError || !inv ? (
          <div className="space-y-4 py-6 text-center">
            <AlertTriangle size={32} className="mx-auto text-destructive" />
            <h1 className="text-base font-bold text-foreground">Liên kết lời mời không hợp lệ</h1>
            <p className="text-xs text-muted-foreground">
              {describeError(inviteQuery.error)}
            </p>
            <Button size="sm" variant="outline" onClick={() => router.push("/home")}>
              Về trang chủ
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-start gap-3.5">
              {inv.clubLogoUrl ? (
                <Image
                  src={inv.clubLogoUrl}
                  alt={inv.clubName}
                  width={48}
                  height={48}
                  unoptimized
                  className="size-12 shrink-0 rounded-xl border border-border object-cover"
                />
              ) : (
                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-black text-primary">
                  {inv.clubCode.slice(0, 4)}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  {inv.inviteType === "JOIN_DIRECT"
                    ? "Mời gia nhập thành viên chính thức"
                    : "Mời ứng tuyển thành viên mới"}
                </p>
                <h1 className="text-lg font-extrabold text-foreground">{inv.clubName}</h1>
                {inv.departmentName && (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Phân ban dự kiến: <strong className="text-foreground">{inv.departmentName}</strong>
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-border bg-secondary/40 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Email được mời</span>
                <span className="font-mono font-bold text-foreground">{inv.invitedEmail}</span>
              </div>
              {inv.invitedByName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Người mời</span>
                  <span className="font-semibold text-foreground">{inv.invitedByName}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Hạn hiệu lực</span>
                <span className="font-mono text-foreground">{formatDateTime(inv.expiresAt)}</span>
              </div>
              {inv.note && (
                <p className="mt-2 border-t border-border/70 pt-2 text-foreground">
                  “{inv.note}”
                </p>
              )}
            </div>

            {inv.status !== "PENDING" || inv.expired ? (
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-xs text-amber-900">
                {inv.status === "ACCEPTED" ? (
                  <>
                    <CheckCircle2 size={24} className="mx-auto text-primary" />
                    <p className="font-bold text-foreground">Lời mời này đã được chấp nhận trước đó.</p>
                    <Button size="sm" onClick={() => router.push(`/clubs/${inv.clubId}`)}>
                      Mở không gian {inv.clubCode} <ArrowRight size={13} />
                    </Button>
                  </>
                ) : (
                  <>
                    <Clock size={24} className="mx-auto text-amber-700" />
                    <p className="font-bold">
                      {inv.status === "REVOKED"
                        ? "Lời mời này đã bị Ban Chủ nhiệm thu hồi."
                        : "Lời mời này đã hết hạn."}
                    </p>
                    <p>Vui lòng liên hệ Ban Chủ nhiệm {inv.clubName} để được gửi lại liên kết mới.</p>
                  </>
                )}
              </div>
            ) : sessionLoading ? (
              <p className="py-4 text-center text-xs text-muted-foreground">Đang kiểm tra tài khoản...</p>
            ) : !user ? (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Đăng nhập hoặc tạo nhanh tài khoản bằng email{" "}
                  <strong className="font-mono text-foreground">{inv.invitedEmail}</strong> để tiếp tục.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button onClick={() => setAuthMode("login")}>
                    <LogIn size={14} /> Đăng nhập ngay
                  </Button>
                  <Button variant="outline" onClick={() => setAuthMode("register")}>
                    <UserPlus size={14} /> Tạo tài khoản mới
                  </Button>
                </div>
              </div>
            ) : !emailMatches ? (
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                <p className="font-bold">Tài khoản đang đăng nhập chưa khớp email được mời</p>
                <p>
                  Bạn đang đăng nhập bằng <strong className="font-mono">{user.email}</strong>, trong khi lời mời này dành cho{" "}
                  <strong className="font-mono">{inv.invitedEmail}</strong>.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={logoutMutation.isPending}
                  onClick={() => logoutMutation.mutate()}
                >
                  <LogOut size={13} /> Đăng xuất để đổi tài khoản
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <Button
                  className="w-full"
                  disabled={acceptMutation.isPending}
                  onClick={() => acceptMutation.mutate()}
                >
                  <MailCheck size={15} />
                  {acceptMutation.isPending
                    ? "Đang xử lý..."
                    : inv.inviteType === "JOIN_DIRECT"
                      ? `Chấp nhận & Tham gia ${inv.clubCode} ngay`
                      : `Tiếp tục điền đơn ứng tuyển ${inv.clubCode}`}
                </Button>
                <p className="text-center text-[11px] text-muted-foreground">
                  Đang đăng nhập với tài khoản <strong className="font-mono">{user.email}</strong>
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <AuthModal
        open={authMode !== null}
        initialMode={authMode ?? "login"}
        defaultEmail={inv?.invitedEmail}
        onClose={() => setAuthMode(null)}
        onSuccessRedirect={null}
      />
    </div>
  );
}
