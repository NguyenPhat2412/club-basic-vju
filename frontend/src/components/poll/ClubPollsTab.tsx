"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, Check, Clock, Lock, Plus, Trash2, Unlock, Users } from "lucide-react";
import { financePollApi } from "@/api/club/finance-poll.api";
import { ClubPollCreateModal } from "@/components/poll/ClubPollCreateModal";
import { describeError } from "@/components/shared/ListPage";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { useSession } from "@/hooks/useSession";
import { qk } from "@/lib/api/query-keys";
import { cn, formatDateTime } from "@/lib/utils";
import { ClubPoll, ClubPollStatus } from "@/types/club/finance-poll.types";

function sameSelection(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((id) => setA.has(id));
}

export function ClubPollsTab({
  clubId,
  departments = [],
  onNotice,
  onError,
}: {
  clubId: string;
  departments?: { id: string; name: string }[];
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}) {
  const session = useSession();
  const queryClient = useQueryClient();
  const canCreate = session.canInClub("poll.create", clubId);
  const canVote = session.canInClub("poll.vote", clubId) || canCreate;

  const [statusFilter, setStatusFilter] = useState<ClubPollStatus | "">("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [modalOpen, setModalOpen] = useState(false);

  const pollsQuery = useQuery({
    queryKey: qk.clubPolls(clubId, statusFilter, departmentFilter),
    queryFn: () =>
      financePollApi.clubPolls(clubId, {
        status: statusFilter,
        departmentId: departmentFilter || undefined,
      }),
    enabled: Boolean(clubId),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: qk.clubPolls(clubId) });

  const voteMutation = useMutation({
    mutationFn: ({ pollId, optionIds }: { pollId: string; optionIds: string[] }) =>
      financePollApi.voteClubPoll(clubId, pollId, optionIds),
    onSuccess: (updated) => {
      setSelections((prev) => ({ ...prev, [updated.id]: updated.myOptionIds }));
      invalidate();
      onNotice?.("Đã ghi nhận bình chọn của bạn.");
      onError?.("");
    },
    onError: (err) => onError?.(describeError(err)),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ pollId, status }: { pollId: string; status: ClubPollStatus }) =>
      financePollApi.updateClubPollStatus(clubId, pollId, status),
    onSuccess: (_, vars) => {
      invalidate();
      onNotice?.(vars.status === "CLOSED" ? "Đã đóng biểu quyết." : "Đã mở lại biểu quyết.");
      onError?.("");
    },
    onError: (err) => onError?.(describeError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (pollId: string) => financePollApi.deleteClubPoll(clubId, pollId),
    onSuccess: () => {
      invalidate();
      onNotice?.("Đã xoá biểu quyết.");
      onError?.("");
    },
    onError: (err) => onError?.(describeError(err)),
  });

  const getSelected = (poll: ClubPoll) => selections[poll.id] ?? poll.myOptionIds;

  const toggleOption = (poll: ClubPoll, optionId: string) => {
    if (poll.isClosed || !canVote) return;
    const current = getSelected(poll);
    const next = poll.allowMultiple
      ? current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId]
      : [optionId];
    setSelections((prev) => ({ ...prev, [poll.id]: next }));
  };

  const polls = pollsQuery.data ?? [];

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-white px-3 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {(
              [
                ["", "Tất cả"],
                ["OPEN", "Đang mở"],
                ["CLOSED", "Đã đóng"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={
                  statusFilter === val
                    ? "rounded-md bg-white px-2.5 py-1 font-semibold text-primary shadow-2xs"
                    : "rounded-md px-2.5 py-1 font-medium text-slate-600 hover:text-slate-900"
                }
              >
                {label}
              </button>
            ))}
          </div>
          {departments.length > 0 && (
            <Select
              aria-label="Lọc theo ban"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="h-8 w-44 text-xs"
            >
              <option value="">Toàn CLB & các Ban</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </Select>
          )}
        </div>

        {canCreate && (
          <Button type="button" size="sm" onClick={() => setModalOpen(true)}>
            <Plus size={14} /> Tạo biểu quyết
          </Button>
        )}
      </div>

      {pollsQuery.isPending ? (
        <LoadingRows rows={4} />
      ) : pollsQuery.isError ? (
        <ErrorState message={describeError(pollsQuery.error)} onRetry={() => pollsQuery.refetch()} />
      ) : !polls.length ? (
        <EmptyState
          icon={<BarChart3 />}
          title="Chưa có biểu quyết nội bộ"
          description="Tạo biểu quyết để thống nhất lịch họp, địa điểm hoặc kế hoạch hoạt động CLB."
          actionLabel={canCreate ? "Tạo biểu quyết" : undefined}
          onAction={canCreate ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <div className="grid gap-3 p-3 sm:p-5 lg:grid-cols-2">
          {polls.map((poll) => {
            const selected = getSelected(poll);
            const dirty = !sameSelection(selected, poll.myOptionIds);
            const hasVoted = poll.myOptionIds.length > 0;
            const votingThis = voteMutation.isPending && voteMutation.variables?.pollId === poll.id;

            return (
              <article
                key={poll.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={poll.isClosed ? "neutral" : "primary"}>
                          {poll.isClosed ? "Đã đóng" : "Đang mở"}
                        </Badge>
                        <Badge tone="neutral" dot={false}>
                          {poll.departmentName || "Toàn CLB"}
                        </Badge>
                        {poll.allowMultiple && <Badge tone="neutral" dot={false}>Chọn nhiều</Badge>}
                        {poll.anonymous && <Badge tone="neutral" dot={false}>Ẩn danh</Badge>}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{poll.title}</h3>
                      {poll.description && (
                        <p className="text-xs leading-relaxed text-muted-foreground">{poll.description}</p>
                      )}
                    </div>

                    {canCreate && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          title={poll.status === "CLOSED" ? "Mở lại biểu quyết" : "Đóng biểu quyết"}
                          onClick={() =>
                            toggleStatusMutation.mutate({
                              pollId: poll.id,
                              status: poll.status === "CLOSED" ? "OPEN" : "CLOSED",
                            })
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          {poll.status === "CLOSED" ? <Unlock size={14} /> : <Lock size={14} />}
                        </button>
                        <button
                          type="button"
                          title="Xoá biểu quyết"
                          onClick={() => deleteMutation.mutate(poll.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-destructive"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    {poll.options.map((opt) => {
                      const checked = selected.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={poll.isClosed || !canVote}
                          onClick={() => toggleOption(poll, opt.id)}
                          className={cn(
                            "relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-lg border px-3 py-2 text-left text-xs transition-colors disabled:cursor-default",
                            checked
                              ? "border-primary bg-rose-50/40 text-slate-900"
                              : "border-slate-200 bg-white text-slate-800 hover:border-slate-300",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            style={{ width: `${opt.percentage}%` }}
                            className={cn(
                              "pointer-events-none absolute inset-y-0 left-0 transition-all",
                              checked ? "bg-primary/12" : "bg-slate-100/80",
                            )}
                          />
                          <span className="relative z-10 flex min-w-0 items-center gap-2">
                            <span
                              className={cn(
                                "flex size-4 shrink-0 items-center justify-center border",
                                poll.allowMultiple ? "rounded" : "rounded-full",
                                checked ? "border-primary bg-primary text-white" : "border-slate-300 bg-white",
                              )}
                            >
                              {checked && <Check size={10} />}
                            </span>
                            <span className="truncate font-medium">{opt.label}</span>
                          </span>
                          <span className="relative z-10 shrink-0 font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                            {opt.voteCount} · {opt.percentage}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <Users size={12} /> {poll.totalVoters} người bình chọn
                    </span>
                    {poll.closesAt && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} /> Hạn: {formatDateTime(poll.closesAt)}
                      </span>
                    )}
                  </div>
                  {!poll.isClosed && canVote && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={selected.length === 0 || (!dirty && hasVoted) || votingThis}
                      onClick={() => voteMutation.mutate({ pollId: poll.id, optionIds: selected })}
                    >
                      {votingThis ? "Đang gửi…" : hasVoted ? "Cập nhật bình chọn" : "Gửi bình chọn"}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ClubPollCreateModal
        clubId={clubId}
        open={modalOpen}
        departments={departments}
        onClose={() => setModalOpen(false)}
        onCreated={() => {
          setModalOpen(false);
          invalidate();
          onNotice?.("Đã tạo biểu quyết nội bộ.");
          onError?.("");
        }}
        onError={onError}
      />
    </div>
  );
}
