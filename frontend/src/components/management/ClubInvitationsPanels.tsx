"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { Check, Copy, Download, Link2, RefreshCw, Trash2 } from "lucide-react";
import { apiModel, Department } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import type { ClubInvitation } from "@/types/application/application.types";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

const INVITE_STATUS_META: Record<string, { label: string; tone: "primary" | "success" | "pending" | "neutral" }> = {
  PENDING: { label: "Chờ nhận", tone: "primary" },
  ACCEPTED: { label: "Đã chấp nhận", tone: "success" },
  EXPIRED: { label: "Hết hạn", tone: "pending" },
  REVOKED: { label: "Đã thu hồi", tone: "neutral" },
};

export function ClubShareLinkQrPanel({
  clubId,
  departments,
  copiedKey,
  onCopy,
}: {
  clubId: string;
  departments: Department[];
  copiedKey: string | null;
  onCopy: (value: string, key: string) => void;
}) {
  const [qrDeptId, setQrDeptId] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const shareUrl = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://vju-club.all1.vn";
    const qs = qrDeptId ? `?departmentId=${encodeURIComponent(qrDeptId)}` : "";
    return `${origin}/clubs/${clubId}/apply${qs}`;
  }, [clubId, qrDeptId]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(shareUrl, { width: 220, margin: 2 })
      .then((url) => { if (active) setQrDataUrl(url); })
      .catch(() => { if (active) setQrDataUrl(null); });
    return () => { active = false; };
  }, [shareUrl]);

  return (
    <div className="space-y-4">
      <FormField label="Gắn sẵn phân ban gợi ý cho link">
        <Select value={qrDeptId} onChange={(e) => setQrDeptId(e.target.value)}>
          <option value="">Tất cả phân ban của CLB</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </FormField>

      <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-secondary/30 p-4 sm:flex-row">
        <div className="flex shrink-0 flex-col items-center gap-2 rounded-xl border border-border bg-white p-3">
          {qrDataUrl ? (
            <Image src={qrDataUrl} alt="QR tuyển thành viên" width={160} height={160} unoptimized className="size-40 rounded-md" />
          ) : (
            <div className="flex size-40 items-center justify-center text-xs text-muted-foreground">
              Đang tạo mã QR...
            </div>
          )}
          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download={`qr-tuyen-quan-${clubId.slice(0, 8)}.png`}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
            >
              <Download size={12} /> Tải ảnh QR (.PNG)
            </a>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2.5">
          <p className="text-xs font-bold text-foreground">Liên kết ứng tuyển trực tiếp</p>
          <p className="text-xs text-muted-foreground">
            Chia sẻ liên kết hoặc mã QR này lên Fanpage, Zalo hoặc poster tuyển quân. Sinh viên bấm vào sẽ mở thẳng biểu mẫu đăng ký của CLB.
          </p>
          <div className="flex items-center gap-2">
            <Input readOnly value={shareUrl} className="font-mono text-xs" />
            <Button type="button" size="sm" onClick={() => onCopy(shareUrl, "share-link")}>
              {copiedKey === "share-link" ? <Check size={13} /> : <Link2 size={13} />}
              {copiedKey === "share-link" ? "Đã chép" : "Sao chép"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ClubInvitationsHistoryPanel({
  clubId,
  onCopy,
}: {
  clubId: string;
  onCopy: (value: string, key: string) => void;
}) {
  const qc = useQueryClient();
  const [freshLinks, setFreshLinks] = useState<Record<string, string>>({});

  const historyQuery = useQuery({
    queryKey: qk.clubInvitations(clubId),
    queryFn: () => apiModel.listClubInvitations(clubId, { limit: 50 }),
  });

  const resendMutation = useMutation({
    mutationFn: (invitationId: string) => apiModel.resendClubInvitation(clubId, invitationId),
    onSuccess: (updated: ClubInvitation) => {
      if (updated.inviteUrl) {
        setFreshLinks((prev) => ({ ...prev, [updated.id]: updated.inviteUrl! }));
      }
      qc.invalidateQueries({ queryKey: qk.clubInvitations(clubId) });
      toast.success(`Đã gửi lại lời mời mới tới ${updated.email}.`);
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const revokeMutation = useMutation({
    mutationFn: (invitationId: string) => apiModel.revokeClubInvitation(clubId, invitationId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.clubInvitations(clubId) });
      toast.success("Đã thu hồi lời mời.");
    },
    onError: (err) => toast.error(describeError(err)),
  });

  if (historyQuery.isPending) {
    return <p className="py-6 text-center text-xs text-muted-foreground">Đang tải lịch sử lời mời...</p>;
  }
  if (!historyQuery.data?.items.length) {
    return <p className="py-8 text-center text-xs text-muted-foreground">Chưa có lời mời nào được gửi cho CLB này.</p>;
  }

  return (
    <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
      {historyQuery.data.items.map((inv) => {
        const st = INVITE_STATUS_META[inv.status] ?? { label: inv.status, tone: "neutral" as const };
        const freshUrl = freshLinks[inv.id];
        return (
          <div
            key={inv.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-2.5 text-xs"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-foreground">{inv.email}</span>
                <Badge tone={st.tone} dot={false}>{st.label}</Badge>
                <Badge tone="neutral" dot={false}>
                  {inv.inviteType === "JOIN_DIRECT" ? "Vào thẳng" : "Điền đơn"}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {inv.departmentName ? `${inv.departmentName} · ` : ""}
                Hạn: {formatDateTime(inv.expiresAt)}
                {inv.acceptedAt ? ` · Nhận lúc ${formatDateTime(inv.acceptedAt)}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {freshUrl && (
                <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => onCopy(freshUrl, inv.id)}>
                  <Copy size={12} /> Chép link mới
                </Button>
              )}
              {inv.status !== "ACCEPTED" && (
                <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px]" disabled={resendMutation.isPending} onClick={() => resendMutation.mutate(inv.id)}>
                  <RefreshCw size={12} /> Gửi lại
                </Button>
              )}
              {inv.status === "PENDING" && (
                <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-destructive hover:text-destructive" disabled={revokeMutation.isPending} onClick={() => revokeMutation.mutate(inv.id)}>
                  <Trash2 size={12} /> Thu hồi
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
