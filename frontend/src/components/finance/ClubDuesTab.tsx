"use client";

import { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, Coins, Loader2, Plus, Search, Users, X } from "lucide-react";
import { financePollApi } from "@/api/club/finance-poll.api";
import { DataTable } from "@/components/shared/DataTable";
import { describeError } from "@/components/shared/ListPage";
import { ModalShell } from "@/components/shared/Overlays";
import { StatPillStrip } from "@/components/shared/StatCards";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { useSession } from "@/hooks/useSession";
import { qk } from "@/lib/api/query-keys";
import { formatDay } from "@/lib/utils";
import { ClubDuesPayment, ClubDuesPaymentStatus, formatVnd } from "@/types/club/finance-poll.types";

type CycleDraft = { title: string; amount: string; dueDate: string; note: string };
const EMPTY_DRAFT: CycleDraft = { title: "", amount: "", dueDate: "", note: "" };
const STATUS_OPTIONS = [["", "Tất cả"], ["UNPAID", "Chưa đóng"], ["PAID", "Đã đóng"]] as const;

export function ClubDuesTab({
  clubId,
  onNotice,
  onError,
}: {
  clubId: string;
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}) {
  const session = useSession();
  const queryClient = useQueryClient();
  const canManage = session.canInClub("finance.manage", clubId);
  const canView = session.canInClub("finance.view", clubId) || canManage;

  const [selectedCycleId, setSelectedCycleId] = useState("");
  const [statusFilter, setStatusFilter] = useState<ClubDuesPaymentStatus | "">("");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState<CycleDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Partial<Record<keyof CycleDraft, string>>>({});
  const [markingId, setMarkingId] = useState<string | null>(null);

  const cyclesQuery = useQuery({
    queryKey: qk.clubDuesCycles(clubId),
    queryFn: () => financePollApi.listClubDuesCycles(clubId),
    placeholderData: keepPreviousData,
    enabled: Boolean(clubId) && canView,
  });

  const cycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);
  const activeCycle = useMemo(
    () => cycles.find((c) => c.id === selectedCycleId) ?? cycles[0] ?? null,
    [cycles, selectedCycleId],
  );
  const activeCycleId = activeCycle?.id ?? "";

  const paymentsQuery = useQuery({
    queryKey: qk.clubDuesPayments(clubId, activeCycleId),
    queryFn: () => financePollApi.listClubDuesPayments(clubId, activeCycleId),
    placeholderData: keepPreviousData,
    enabled: Boolean(clubId && activeCycleId && canView),
  });

  const createCycleMutation = useMutation({
    mutationFn: () =>
      financePollApi.createClubDuesCycle(clubId, {
        title: draft.title.trim(),
        amount: Number(draft.amount),
        dueDate: draft.dueDate || null,
        note: draft.note.trim() || null,
      }),
    onSuccess: (created) => {
      setCreateOpen(false);
      setDraft(EMPTY_DRAFT);
      setErrors({});
      setSelectedCycleId(created.id);
      queryClient.invalidateQueries({ queryKey: qk.clubDuesCycles(clubId) });
      onNotice?.(`Đã tạo đợt thu quỹ "${created.title}" cho ${created.totalMembers} thành viên.`);
      onError?.("");
    },
    onError: (err) => onError?.(describeError(err)),
  });

  const markPaidMutation = useMutation({
    mutationFn: (paymentId: string) => {
      setMarkingId(paymentId);
      return financePollApi.markDuesPaymentPaid(clubId, activeCycleId, paymentId);
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: qk.clubDuesCycles(clubId) });
      queryClient.invalidateQueries({ queryKey: qk.clubDuesPayments(clubId, activeCycleId) });
      queryClient.invalidateQueries({ queryKey: qk.clubFinance(clubId) });
      onNotice?.(`Đã xác nhận ${updated.fullName} đóng ${formatVnd(updated.amount)} và ghi vào sổ quỹ.`);
      onError?.("");
    },
    onError: (err) => onError?.(describeError(err)),
    onSettled: () => setMarkingId(null),
  });

  const remindMutation = useMutation({
    mutationFn: () => financePollApi.remindClubDuesUnpaid(clubId, activeCycleId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: qk.clubDuesPayments(clubId, activeCycleId) });
      onNotice?.(
        res.remindedCount > 0
          ? `Đã gửi thông báo nhắc đóng quỹ tới ${res.remindedCount} thành viên chưa đóng.`
          : "Tất cả thành viên đã hoàn thành đóng quỹ.",
      );
      onError?.("");
    },
    onError: (err) => onError?.(describeError(err)),
  });

  const handleCreateSubmit = () => {
    const next: Partial<Record<keyof CycleDraft, string>> = {};
    if (!draft.title.trim()) next.title = "Nhập tên đợt thu quỹ.";
    const amount = Number(draft.amount);
    if (!Number.isFinite(amount) || amount < 1000 || amount > 50_000_000) {
      next.amount = "Số tiền phải từ 1.000 đến 50.000.000 VNĐ.";
    }
    setErrors(next);
    if (Object.keys(next).length === 0) createCycleMutation.mutate();
  };

  const handleCloseCreate = () => {
    setCreateOpen(false);
    setDraft(EMPTY_DRAFT);
    setErrors({});
  };

  const filteredPayments = useMemo(() => {
    const payments = paymentsQuery.data ?? [];
    const needle = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (!needle) return true;
      return (
        p.fullName.toLowerCase().includes(needle) ||
        p.email.toLowerCase().includes(needle) ||
        (p.studentCode?.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [paymentsQuery.data, statusFilter, search]);

  if (cyclesQuery.isPending) return <LoadingRows />;
  if (cyclesQuery.isError) {
    return <ErrorState message={describeError(cyclesQuery.error)} onRetry={() => cyclesQuery.refetch()} />;
  }

  return (
    <div className="flex flex-1 flex-col">
      {activeCycle && (
        <StatPillStrip
          items={[
            {
              key: "progress",
              label: "Đã đóng",
              value: `${activeCycle.paidCount}/${activeCycle.totalMembers}`,
              active: statusFilter === "PAID",
              onClick: () => setStatusFilter((prev) => (prev === "PAID" ? "" : "PAID")),
            },
            {
              key: "unpaid",
              label: "Chưa đóng",
              value: activeCycle.unpaidCount,
              tone: activeCycle.unpaidCount > 0 ? "primary" : "default",
              active: statusFilter === "UNPAID",
              onClick: () => setStatusFilter((prev) => (prev === "UNPAID" ? "" : "UNPAID")),
            },
            { key: "collected", label: "Đã thu", value: formatVnd(activeCycle.totalCollected) },
            { key: "amount", label: "Mức thu / TV", value: formatVnd(activeCycle.amount) },
            ...(activeCycle.dueDate ? [{ key: "due", label: "Hạn đóng", value: formatDay(activeCycle.dueDate) }] : []),
          ]}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-white px-3 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          {cycles.length > 0 && (
            <Select
              aria-label="Chọn đợt thu quỹ"
              value={activeCycleId}
              onChange={(e) => {
                setSelectedCycleId(e.target.value);
                setStatusFilter("");
              }}
              className="h-8 w-56 text-xs font-semibold"
            >
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>{c.title} ({c.paidCount}/{c.totalMembers})</option>
              ))}
            </Select>
          )}

          {activeCycle && (
            <>
              <div className="relative w-full sm:w-52">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  maxLength={120}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm thành viên, MSSV…"
                  className="h-8 pl-8 pr-7 text-xs"
                />
                {search && (
                  <button type="button" aria-label="Xoá tìm kiếm" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {STATUS_OPTIONS.map(([val, label]) => (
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
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {canManage && activeCycle && activeCycle.unpaidCount > 0 && (
            <Button type="button" variant="outline" size="sm" className="h-8 gap-1 px-2 text-xs" title={`Nhắc đóng quỹ (${activeCycle.unpaidCount} thành viên chưa đóng)`} aria-label={`Nhắc đóng quỹ (${activeCycle.unpaidCount})`} disabled={remindMutation.isPending} onClick={() => remindMutation.mutate()}>
              {remindMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />}
              <span className="tabular-nums">{activeCycle.unpaidCount}</span>
            </Button>
          )}
          {canManage && (
            <Button type="button" size="sm" className="h-8 px-2.5 text-xs font-bold" onClick={() => setCreateOpen(true)}>
              <Plus size={14} /> Đợt thu quỹ
            </Button>
          )}
        </div>
      </div>

      {activeCycle?.note && (
        <div className="border-b border-border bg-secondary/15 px-3 py-1.5 text-xs text-muted-foreground sm:px-5">
          Ghi chú đợt: <span className="text-foreground">{activeCycle.note}</span>
        </div>
      )}

      {!activeCycle ? (
        <EmptyState
          icon={<Coins />}
          title="Chưa có đợt thu quỹ thành viên"
          description="Tạo đợt thu quỹ theo kỳ học để theo dõi từng thành viên và tự động đồng bộ vào sổ thu chi."
          actionLabel={canManage ? "Tạo đợt thu quỹ" : undefined}
          onAction={canManage ? () => setCreateOpen(true) : undefined}
        />
      ) : paymentsQuery.isPending ? (
        <LoadingRows />
      ) : paymentsQuery.isError ? (
        <ErrorState message={describeError(paymentsQuery.error)} onRetry={() => paymentsQuery.refetch()} />
      ) : !filteredPayments.length ? (
        <EmptyState
          icon={<Users />}
          title={search || statusFilter ? "Không có thành viên khớp bộ lọc" : "Đợt thu quỹ chưa có thành viên"}
          actionLabel={search || statusFilter ? "Xoá bộ lọc" : undefined}
          onAction={search || statusFilter ? () => { setSearch(""); setStatusFilter(""); } : undefined}
        />
      ) : (
        <DataTable<ClubDuesPayment>
          ariaLabel="Danh sách đóng quỹ thành viên"
          rows={filteredPayments}
          rowKey={(p) => p.id}
          columns={[
            {
              key: "member",
              header: "Thành viên",
              sortValue: (p) => p.fullName,
              render: (p) => (
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{p.fullName}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{[p.studentCode, p.email].filter(Boolean).join(" · ")}</p>
                </div>
              ),
            },
            {
              key: "amount",
              header: "Mức đóng",
              className: "whitespace-nowrap text-right",
              sortValue: (p) => p.amount,
              render: (p) => <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">{formatVnd(p.amount)}</span>,
            },
            {
              key: "status",
              header: "Trạng thái",
              className: "whitespace-nowrap",
              sortValue: (p) => p.status,
              render: (p) => (
                <div className="flex flex-col items-start gap-0.5">
                  <Badge tone={p.status === "PAID" ? "success" : "primary"}>{p.status === "PAID" ? "Đã đóng" : "Chưa đóng"}</Badge>
                  {p.status === "UNPAID" && p.remindedAt && (
                    <span className="text-[10.5px] text-muted-foreground">Đã nhắc {formatDay(p.remindedAt)}</span>
                  )}
                </div>
              ),
            },
            {
              key: "paidAt",
              header: "Ngày đóng",
              className: "whitespace-nowrap text-xs text-slate-600",
              sortValue: (p) => p.paidAt ?? "",
              render: (p) => (p.paidAt ? <span className="font-mono">{formatDay(p.paidAt)}</span> : "—"),
            },
            ...(canManage
              ? [{
                  key: "action",
                  header: "Thao tác",
                  className: "whitespace-nowrap text-right",
                  render: (p: ClubDuesPayment) =>
                    p.status === "UNPAID" ? (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={markPaidMutation.isPending}
                        onClick={() => markPaidMutation.mutate(p.id)}
                      >
                        {markPaidMutation.isPending && markingId === p.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Đã đóng
                      </Button>
                    ) : (
                      <span className="text-xs font-medium text-muted-foreground">Đã ghi sổ</span>
                    ),
                }]
              : []),
          ]}
        />
      )}

      <ModalShell
        open={createOpen}
        onClose={handleCloseCreate}
        title="Tạo đợt thu quỹ mới"
        icon={<Coins />}
        onSubmit={handleCreateSubmit}
        submitLabel="Tạo đợt thu"
        submitLoading={createCycleMutation.isPending}
      >
        <FormField label="Tên đợt thu quỹ" required error={errors.title} counter={{ value: draft.title, max: 180 }}>
          <Input
            maxLength={180}
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            placeholder="VD: Quỹ CLB Học kỳ I 2026-2027"
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField label="Mức thu mỗi thành viên (VNĐ)" required error={errors.amount}>
            <Input
              type="number"
              min={1000}
              max={50_000_000}
              step={1000}
              value={draft.amount}
              onChange={(e) => setDraft((d) => ({ ...d, amount: e.target.value }))}
              placeholder="50000"
            />
          </FormField>
          <FormField label="Hạn đóng" optional>
            <Input type="date" value={draft.dueDate} onChange={(e) => setDraft((d) => ({ ...d, dueDate: e.target.value }))} />
          </FormField>
        </div>

        <FormField label="Ghi chú" optional counter={{ value: draft.note, max: 500 }}>
          <Textarea
            maxLength={500}
            className="min-h-20"
            value={draft.note}
            onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
            placeholder="Thông tin chuyển khoản hoặc hướng dẫn đóng quỹ"
          />
        </FormField>
      </ModalShell>
    </div>
  );
}
