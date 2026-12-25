"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Handshake, Coins, Users, X, UserPlus, LogOut } from "lucide-react";
import { directivesApi } from "@/api/directive/directives.api";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { qk } from "@/lib/api/query-keys";
import type { Club, ClubEvent } from "@/lib/api";
import { isYouthUnion } from "@/lib/club/youth-union";
import { COHOST_STATUS_LABELS, type CoHostStatus } from "@/types/directive/directive.types";

const formatVnd = (n: number) => `${new Intl.NumberFormat("vi-VN").format(n)} ₫`;

const coHostTone = (s: CoHostStatus) =>
  s === "ACCEPTED" ? "success" : s === "INVITED" ? "primary" : s === "DECLINED" ? "danger" : "neutral";

export function CoHostAndCampaignSection({
  clubId,
  allClubs,
  clubEvents,
  isYouthUnionScope,
  onNotice,
  onError,
}: {
  clubId: string;
  allClubs: Club[];
  clubEvents: ClubEvent[];
  isYouthUnionScope: boolean;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [inviteEventId, setInviteEventId] = useState("");
  const [partnerClubId, setPartnerClubId] = useState("");
  const [roleNote, setRoleNote] = useState("");
  const [declineKey, setDeclineKey] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState("");
  const [campaignEventId, setCampaignEventId] = useState("");

  const invitationsQuery = useQuery({
    queryKey: qk.clubCoHostInvitations(clubId),
    queryFn: () => directivesApi.clubCoHostInvitations(clubId),
    enabled: Boolean(clubId),
  });

  const campaignQuery = useQuery({
    queryKey: qk.campaignSummary(campaignEventId),
    queryFn: () => directivesApi.eventCampaignSummary(campaignEventId),
    enabled: Boolean(campaignEventId),
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      directivesApi.inviteEventCoHosts(clubId, inviteEventId, [
        { clubId: partnerClubId, roleNote: roleNote.trim() || null },
      ]),
    onSuccess: () => {
      onNotice("Đã gửi lời mời đồng tổ chức tới CLB đối tác.");
      setPartnerClubId("");
      setRoleNote("");
      void qc.invalidateQueries({ queryKey: qk.eventCoHosts(inviteEventId) });
      void qc.invalidateQueries({ queryKey: qk.clubCoHostInvitations() });
    },
    onError: (err) => onError(describeError(err)),
  });

  const respondMutation = useMutation({
    mutationFn: (p: { eventId: string; coHostClubId: string; status: "ACCEPTED" | "DECLINED" | "REMOVED"; note?: string }) =>
      directivesApi.respondEventCoHost(p.eventId, p.coHostClubId, { status: p.status, responseNote: p.note || null }),
    onSuccess: (updated) => {
      onNotice(`Đã cập nhật trạng thái đồng tổ chức: ${COHOST_STATUS_LABELS[updated.status]}.`);
      setDeclineKey(null);
      setDeclineReason("");
      void qc.invalidateQueries({ queryKey: qk.clubCoHostInvitations(clubId) });
      void qc.invalidateQueries({ queryKey: qk.eventCoHosts(updated.eventId) });
    },
    onError: (err) => onError(describeError(err)),
  });

  const partnerOptions = allClubs.filter((c) => c.status === "ACTIVE" && c.id !== clubId && !isYouthUnion(c));
  const openEvents = clubEvents.filter((e) => e.status !== "CANCELLED" && e.status !== "COMPLETED");
  const umbrellaCandidates = clubEvents.filter((e) => !e.parentEventId && e.status !== "CANCELLED");
  const invites = invitationsQuery.data ?? [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Invite Partner Club Card */}
        <section className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-3" data-ui="cohost-invite-card">
          <div className="flex items-center gap-2">
            <UserPlus size={15} className="text-primary" />
            <h3 className="text-sm font-bold text-foreground">Mời CLB đồng tổ chức</h3>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select value={inviteEventId} onChange={(e) => setInviteEventId(e.target.value)} aria-label="Chọn sự kiện">
              <option value="">Chọn sự kiện của đơn vị...</option>
              {openEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.title}</option>
              ))}
            </Select>
            <Select value={partnerClubId} onChange={(e) => setPartnerClubId(e.target.value)} aria-label="Chọn CLB phối hợp">
              <option value="">Chọn CLB phối hợp...</option>
              {partnerOptions.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
              ))}
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={roleNote}
              maxLength={250}
              onChange={(e) => setRoleNote(e.target.value)}
              placeholder="Vai trò phối hợp (VD: Làm set quà Giáng sinh / Làm bánh gây quỹ)"
              className="min-w-0 flex-1"
            />
            <Button
              size="sm"
              disabled={!inviteEventId || !partnerClubId || inviteMutation.isPending}
              onClick={() => inviteMutation.mutate()}
            >
              Gửi lời mời
            </Button>
          </div>
        </section>

        {/* Incoming / Active Co-Host Collaborations */}
        <section className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-3" data-ui="cohost-inbox-card">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Handshake size={15} className="text-primary" />
              <h3 className="text-sm font-bold text-foreground">Lời mời & Hoạt động đồng tổ chức</h3>
            </div>
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">{invites.length}</span>
          </div>

          {invites.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
              Chưa có lời mời đồng tổ chức nào cho đơn vị này.
            </p>
          ) : (
            <div className="divide-y divide-border/70">
              {invites.map((item) => {
                const rowKey = `${item.eventId}:${item.clubId}`;
                const declining = declineKey === rowKey;
                return (
                  <div key={rowKey} className="space-y-2 py-2 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={coHostTone(item.status)}>{COHOST_STATUS_LABELS[item.status]}</Badge>
                          <span className="truncate text-xs font-bold text-foreground">{item.eventTitle}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Chủ trì: <strong>{item.hostClubCode}</strong>
                          {item.roleNote ? ` · Vai trò: ${item.roleNote}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {item.status === "INVITED" && (
                          <>
                            <Button
                              size="sm"
                              className="h-8 px-2.5 text-xs"
                              disabled={respondMutation.isPending}
                              onClick={() =>
                                respondMutation.mutate({ eventId: item.eventId, coHostClubId: item.clubId, status: "ACCEPTED" })
                              }
                            >
                              <Check size={13} /> Chấp nhận
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              title="Từ chối lời mời"
                              aria-label="Từ chối"
                              className="size-8 p-0"
                              onClick={() => {
                                setDeclineKey(declining ? null : rowKey);
                                setDeclineReason("");
                              }}
                            >
                              <X size={14} />
                            </Button>
                          </>
                        )}
                        {item.status === "ACCEPTED" && (
                          <Button
                            size="sm"
                            variant="outline"
                            title="Rút khỏi đồng tổ chức"
                            aria-label="Rút phối hợp"
                            className="size-8 p-0"
                            disabled={respondMutation.isPending}
                            onClick={() =>
                              respondMutation.mutate({
                                eventId: item.eventId,
                                coHostClubId: item.clubId,
                                status: "REMOVED",
                                note: "CLB chủ động rút khỏi phối hợp",
                              })
                            }
                          >
                            <LogOut size={14} />
                          </Button>
                        )}
                      </div>
                    </div>
                    {declining && (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/50 p-2">
                        <Input
                          value={declineReason}
                          maxLength={500}
                          onChange={(e) => setDeclineReason(e.target.value)}
                          placeholder="Nhập lý do từ chối (tối thiểu 10 ký tự)..."
                          className="min-w-0 flex-1 bg-white"
                        />
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={declineReason.trim().length < 10 || respondMutation.isPending}
                          onClick={() =>
                            respondMutation.mutate({
                              eventId: item.eventId,
                              coHostClubId: item.clubId,
                              status: "DECLINED",
                              note: declineReason.trim(),
                            })
                          }
                        >
                          Xác nhận từ chối
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Campaign Roll-up & Fundraising Summary */}
      <section className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-4" data-ui="campaign-rollup-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Coins size={15} className="text-amber-700" />
            <h3 className="text-sm font-bold text-foreground">
              {isYouthUnionScope ? "Tổng hợp Chiến dịch & Gây quỹ liên CLB" : "Theo dõi Chiến dịch chung"}
            </h3>
          </div>
          <Select
            value={campaignEventId}
            onChange={(e) => setCampaignEventId(e.target.value)}
            aria-label="Chọn chiến dịch cha"
            className="w-full sm:w-72"
          >
            <option value="">Chọn chiến dịch cha để xem tổng hợp...</option>
            {umbrellaCandidates.map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.title}</option>
            ))}
          </Select>
        </div>

        {campaignQuery.data && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Hoạt động con</p>
                <p className="mt-1 text-lg font-bold text-foreground">{campaignQuery.data.childEventCount}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Lượt / SV duy nhất</p>
                <p className="mt-1 flex items-center gap-1 text-lg font-bold text-foreground">
                  <Users size={15} className="text-primary" />
                  {campaignQuery.data.totalPresentVisits} / {campaignQuery.data.uniqueParticipants}
                </p>
              </div>
              <div className="rounded-lg border border-primary/25 bg-primary/5 p-3">
                <p className="text-xs text-primary">Gây quỹ đã duyệt</p>
                <p className="mt-1 text-lg font-bold text-primary">
                  {formatVnd(campaignQuery.data.totalApprovedFundraisingVnd)}
                </p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                <p className="text-xs text-amber-800">Gây quỹ chờ duyệt</p>
                <p className="mt-1 text-lg font-bold text-amber-700">
                  {formatVnd(campaignQuery.data.totalPendingFundraisingVnd)}
                </p>
              </div>
            </div>

            {campaignQuery.data.clubContributions.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-full text-left text-xs">
                  <thead className="bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Đơn vị CLB</th>
                      <th className="px-3 py-2 font-semibold">Số hoạt động</th>
                      <th className="px-3 py-2 font-semibold">Điểm danh</th>
                      <th className="px-3 py-2 font-semibold">Gây quỹ đã duyệt</th>
                      <th className="px-3 py-2 font-semibold">Chờ duyệt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {campaignQuery.data.clubContributions.map((row) => (
                      <tr key={row.clubId}>
                        <td className="px-3 py-2 font-semibold text-foreground">{row.clubCode} — {row.clubName}</td>
                        <td className="px-3 py-2">{row.eventCount}</td>
                        <td className="px-3 py-2">{row.presentCount}</td>
                        <td className="px-3 py-2 font-semibold text-primary">{formatVnd(row.approvedFundraisingVnd)}</td>
                        <td className="px-3 py-2 text-amber-700">{formatVnd(row.pendingFundraisingVnd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
