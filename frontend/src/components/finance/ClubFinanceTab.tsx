"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Clock,
  Download,
  ExternalLink,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { financePollApi } from "@/api/club/finance-poll.api";
import { ClubFinanceCreateModal } from "@/components/finance/ClubFinanceCreateModal";
import { DataTable } from "@/components/shared/DataTable";
import { describeError } from "@/components/shared/ListPage";
import { StatSummaryStrip } from "@/components/shared/StatCards";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useSession } from "@/hooks/useSession";
import { qk } from "@/lib/api/query-keys";
import { formatDay, safeExternalHref } from "@/lib/utils";
import {
  ClubFinanceTransaction,
  FinanceTransactionStatus,
  FinanceTransactionType,
  financeCategoryLabel,
  formatVnd,
} from "@/types/club/finance-poll.types";
import { downloadExcelCsvFile } from "@/utils/export/tabular-export";

export function ClubFinanceTab({
  clubId,
  clubName,
  events = [],
  onNotice,
  onError,
}: {
  clubId: string;
  clubName?: string;
  events?: { id: string; title: string }[];
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}) {
  const session = useSession();
  const queryClient = useQueryClient();
  const canManage = session.canInClub("finance.manage", clubId);
  const canView = session.canInClub("finance.view", clubId) || canManage;

  const [search, setSearch] = useState("");
  const [txTypeFilter, setTxTypeFilter] = useState<FinanceTransactionType | "">("");
  const [statusFilter, setStatusFilter] = useState<FinanceTransactionStatus | "">("");
  const [modalOpen, setModalOpen] = useState(false);

  const financeQuery = useQuery({
    queryKey: qk.clubFinance(clubId, txTypeFilter, statusFilter, search),
    queryFn: () =>
      financePollApi.clubFinance(clubId, {
        txType: txTypeFilter,
        status: statusFilter,
        search,
      }),
    enabled: Boolean(clubId) && canView,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: qk.clubFinance(clubId) });

  const statusMutation = useMutation({
    mutationFn: ({ txId, status }: { txId: string; status: FinanceTransactionStatus }) =>
      financePollApi.updateClubFinanceStatus(clubId, txId, { status }),
    onSuccess: (_, vars) => {
      invalidate();
      onNotice?.(vars.status === "APPROVED" ? "Đã phê duyệt giao dịch." : "Đã từ chối giao dịch.");
      onError?.("");
    },
    onError: (err) => onError?.(describeError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (txId: string) => financePollApi.deleteClubFinanceTransaction(clubId, txId),
    onSuccess: () => {
      invalidate();
      onNotice?.("Đã xoá giao dịch thu chi.");
      onError?.("");
    },
    onError: (err) => onError?.(describeError(err)),
  });

  const handleExportCsv = () => {
    const rows = financeQuery.data?.items ?? [];
    if (!rows.length) return;
    downloadExcelCsvFile(
      `so-quy-${clubName || clubId}`,
      ["Ngày", "Loại", "Danh mục", "Nội dung", "Sự kiện", "Số tiền (VNĐ)", "Trạng thái", "Người ghi nhận", "Ghi chú"],
      rows.map((tx) => [
        formatDay(tx.occurredAt),
        tx.txType === "INCOME" ? "Thu" : "Chi",
        financeCategoryLabel(tx.category),
        tx.title,
        tx.eventTitle ?? "",
        tx.txType === "INCOME" ? tx.amountVnd : -tx.amountVnd,
        tx.status,
        tx.recordedByName ?? "",
        tx.note ?? "",
      ]),
    );
  };

  if (!canView) {
    return (
      <EmptyState
        icon={<ShieldCheck />}
        title="Bạn chưa có quyền xem sổ quỹ CLB"
        description="Cần quyền finance.view tại câu lạc bộ để theo dõi thu chi."
      />
    );
  }

  const summary = financeQuery.data;
  const items = summary?.items ?? [];
  const hasFilters = Boolean(search.trim() || txTypeFilter || statusFilter);

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-border bg-white px-3 py-3 sm:px-5">
        <StatSummaryStrip
          items={[
            {
              label: "Số dư quỹ",
              value: formatVnd(summary?.balanceVnd ?? 0),
              icon: Wallet,
              valueClassName: (summary?.balanceVnd ?? 0) < 0 ? "text-primary" : "text-slate-900",
            },
            {
              label: "Tổng thu (đã duyệt)",
              value: formatVnd(summary?.totalIncomeVnd ?? 0, { type: "INCOME" }),
              icon: ArrowDownLeft,
              iconClassName: "bg-slate-100 text-slate-800",
            },
            {
              label: "Tổng chi (đã duyệt)",
              value: formatVnd(summary?.totalExpenseVnd ?? 0, { type: "EXPENSE" }),
              icon: ArrowUpRight,
              iconClassName: "bg-rose-50 text-primary",
              valueClassName: "text-primary",
            },
            {
              label: "Chờ duyệt",
              value: summary?.pendingCount ?? 0,
              icon: Clock,
              iconClassName: "bg-slate-100 text-slate-700",
            },
          ]}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-white px-3 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              maxLength={200}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tiêu đề, sự kiện, ghi chú…"
              className="h-8 pl-8 pr-7 text-xs"
            />
            {search && (
              <button
                type="button"
                aria-label="Xoá tìm kiếm"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {(
              [
                ["", "Tất cả"],
                ["INCOME", "Thu"],
                ["EXPENSE", "Chi"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setTxTypeFilter(val)}
                className={
                  txTypeFilter === val
                    ? "rounded-md bg-white px-2.5 py-1 font-semibold text-primary shadow-2xs"
                    : "rounded-md px-2.5 py-1 font-medium text-slate-600 hover:text-slate-900"
                }
              >
                {label}
              </button>
            ))}
          </div>
          <Select
            aria-label="Lọc trạng thái"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as FinanceTransactionStatus | "")}
            className="h-8 w-36 text-xs"
          >
            <option value="">Mọi trạng thái</option>
            <option value="APPROVED">Đã duyệt</option>
            <option value="PENDING">Chờ duyệt</option>
            <option value="REJECTED">Từ chối</option>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={handleExportCsv}>
              <Download size={14} /> Xuất CSV
            </Button>
          )}
          {canManage && (
            <Button type="button" size="sm" onClick={() => setModalOpen(true)}>
              <Plus size={14} /> Ghi nhận thu / chi
            </Button>
          )}
        </div>
      </div>

      {financeQuery.isPending ? (
        <LoadingRows />
      ) : financeQuery.isError ? (
        <ErrorState message={describeError(financeQuery.error)} onRetry={() => financeQuery.refetch()} />
      ) : !items.length ? (
        <EmptyState
          icon={<Wallet />}
          title={hasFilters ? "Không có giao dịch khớp bộ lọc" : "Chưa có giao dịch thu chi"}
          description={hasFilters ? "Thử thay đổi từ khoá hoặc trạng thái lọc." : "Ghi nhận khoản thu quỹ hoặc chi sự kiện đầu tiên."}
          actionLabel={hasFilters ? "Xoá bộ lọc" : canManage ? "Ghi nhận thu / chi" : undefined}
          onAction={
            hasFilters
              ? () => {
                  setSearch("");
                  setTxTypeFilter("");
                  setStatusFilter("");
                }
              : canManage
                ? () => setModalOpen(true)
                : undefined
          }
        />
      ) : (
        <DataTable<ClubFinanceTransaction>
          ariaLabel="Sổ quỹ thu chi"
          rows={items}
          rowKey={(tx) => tx.id}
          columns={[
            {
              key: "date",
              header: "Ngày",
              className: "whitespace-nowrap",
              sortValue: (tx) => tx.occurredAt,
              render: (tx) => <span className="font-mono text-xs font-semibold text-slate-700">{formatDay(tx.occurredAt)}</span>,
            },
            {
              key: "title",
              header: "Nội dung",
              sortValue: (tx) => tx.title,
              render: (tx) => {
                const receiptHref = safeExternalHref(tx.receiptUrl);
                return (
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-semibold text-slate-900">{tx.title}</span>
                      {receiptHref && (
                        <a
                          href={receiptHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Xem chứng từ"
                          className="shrink-0 text-slate-400 hover:text-primary"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                    {(tx.eventTitle || tx.note) && (
                      <p className="truncate text-[11px] text-muted-foreground">
                        {[tx.eventTitle ? `Sự kiện: ${tx.eventTitle}` : null, tx.note].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                );
              },
            },
            {
              key: "category",
              header: "Danh mục",
              className: "whitespace-nowrap",
              sortValue: (tx) => tx.category,
              render: (tx) => <Badge tone="neutral" dot={false}>{financeCategoryLabel(tx.category)}</Badge>,
            },
            {
              key: "amount",
              header: "Số tiền",
              className: "whitespace-nowrap text-right",
              sortValue: (tx) => (tx.txType === "INCOME" ? tx.amountVnd : -tx.amountVnd),
              render: (tx) => (
                <span className={tx.txType === "EXPENSE" ? "font-mono font-bold text-primary tabular-nums" : "font-mono font-bold text-slate-900 tabular-nums"}>
                  {formatVnd(tx.amountVnd, { type: tx.txType })}
                </span>
              ),
            },
            {
              key: "status",
              header: "Trạng thái",
              className: "whitespace-nowrap",
              sortValue: (tx) => tx.status,
              render: (tx) => <StatusBadge status={tx.status} />,
            },
            {
              key: "recordedBy",
              header: "Người ghi nhận",
              className: "whitespace-nowrap text-xs text-slate-600",
              render: (tx) => tx.recordedByName || "—",
            },
            ...(canManage
              ? [
                  {
                    key: "actions",
                    header: "Thao tác",
                    className: "text-right",
                    render: (tx: ClubFinanceTransaction) => (
                      <TableRowActions
                        actions={[
                          ...(tx.status === "PENDING"
                            ? [
                                {
                                  icon: <Check />,
                                  label: "Duyệt",
                                  onClick: () => statusMutation.mutate({ txId: tx.id, status: "APPROVED" }),
                                },
                                {
                                  icon: <X />,
                                  label: "Từ chối",
                                  danger: true,
                                  onClick: () => statusMutation.mutate({ txId: tx.id, status: "REJECTED" }),
                                },
                              ]
                            : []),
                          {
                            icon: <Trash2 />,
                            label: "Xoá",
                            danger: true,
                            onClick: () => deleteMutation.mutate(tx.id),
                          },
                        ]}
                      />
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}

      <ClubFinanceCreateModal
        clubId={clubId}
        open={modalOpen}
        events={events}
        onClose={() => setModalOpen(false)}
        onCreated={() => {
          setModalOpen(false);
          invalidate();
          onNotice?.("Đã ghi nhận giao dịch thu chi.");
          onError?.("");
        }}
        onError={onError}
      />
    </div>
  );
}
