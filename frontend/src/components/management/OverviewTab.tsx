"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import {
  BarChart3,
  CheckCheck,
  ClipboardCheck,
  FilterX,
  SlidersHorizontal,
  Users,
  Wallet,
} from "lucide-react";
import { apiModel, Club } from "@/lib/api";
import { normalizeClubOverviewConfig } from "@/forms/club/club-overview-config";
import { formatVnd } from "@/types/club/finance-poll.types";
import { ClubCertificatesOverviewSection } from "@/components/management/ClubCertificatesOverviewSection";
import { ClubFacebookInsightsCard } from "@/components/management/ClubFacebookInsightsCard";
import { OverviewChartsGrid } from "@/components/management/OverviewChartsGrid";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function toStartIso(dateStr: string) {
  return dateStr ? new Date(`${dateStr}T00:00:00`).toISOString() : undefined;
}

function toEndIso(dateStr: string) {
  return dateStr ? new Date(`${dateStr}T23:59:59`).toISOString() : undefined;
}

function daysAgoYmd(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function OverviewTab({
  clubId,
  club,
  canCustomize = false,
  canViewCertificates = false,
  canManageFacebook,
  onOpenCustomize,
  onOpenFacebookSettings,
}: {
  clubId: string;
  club?: Club;
  canCustomize?: boolean;
  canViewCertificates?: boolean;
  canManageFacebook?: boolean;
  onOpenCustomize?: () => void;
  onOpenFacebookSettings?: () => void;
}) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [presetKey, setPresetKey] = useState<"all" | "30d" | "term" | "custom">("all");

  const isValidRange = !fromDate || !toDate || fromDate <= toDate;

  const stats = useQuery({
    queryKey: qk.clubStatistics(clubId, fromDate, toDate),
    queryFn: () =>
      apiModel.clubStatistics(clubId, {
        from: toStartIso(fromDate),
        to: toEndIso(toDate),
      }),
    placeholderData: keepPreviousData,
    enabled: !!clubId && isValidRange,
  });

  const selectAll = () => {
    setFromDate("");
    setToDate("");
    setPresetKey("all");
  };
  const selectRange = (days: number, key: "30d" | "term") => {
    setFromDate(daysAgoYmd(days));
    setToDate(daysAgoYmd(0));
    setPresetKey(key);
  };

  if (stats.isPending && !stats.data) return <LoadingRows rows={4} />;
  if (stats.isError) return <ErrorState message={describeError(stats.error)} onRetry={() => stats.refetch()} />;
  if (!stats.data) return <EmptyState icon={<BarChart3 />} title="Chưa có dữ liệu thống kê câu lạc bộ" />;

  const d = stats.data;
  const cfg = normalizeClubOverviewConfig(club?.overviewConfig);
  const showDepartmentsBlock = cfg.enabledBlocks.includes("departments");

  const incomeLabel = formatVnd(d.financeTotalIncome ?? 0);
  const expenseLabel = formatVnd(d.financeTotalExpense ?? 0);

  return (
    <div className="flex flex-1 flex-col">
      {/* Unified 1-row white top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border bg-white px-3 py-1.5 sm:px-4">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:w-auto sm:flex-1">
          <Badge tone="primary" dot={false}>{d.clubCode}</Badge>
          <div className="inline-flex h-8 items-center rounded-lg border border-border bg-muted/40 p-0.5" role="group" aria-label="Kỳ thống kê">
            {(
              [
                { key: "all", label: "Toàn bộ", onClick: selectAll },
                { key: "30d", label: "30 ngày", onClick: () => selectRange(30, "30d") },
                { key: "term", label: "Học kỳ", onClick: () => selectRange(120, "term") },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={opt.onClick}
                className={cn(
                  "h-full rounded-md px-2.5 text-xs font-semibold transition-colors",
                  presetKey === opt.key ? "bg-white text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex w-full items-center gap-1.5 sm:w-auto">
            <Input
              type="date"
              aria-label="Từ ngày"
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPresetKey("custom");
              }}
              className="h-8 min-w-0 flex-1 text-xs sm:w-[126px] sm:flex-none"
            />
            <span className="text-xs text-muted-foreground">–</span>
            <Input
              type="date"
              aria-label="Đến ngày"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => {
                setToDate(e.target.value);
                setPresetKey("custom");
              }}
              className="h-8 min-w-0 flex-1 text-xs sm:w-[126px] sm:flex-none"
            />
          </div>
          {(fromDate || toDate) && (
            <Button
              size="sm"
              variant="outline"
              onClick={selectAll}
              aria-label="Xoá lọc"
              title="Xoá lọc"
              className="size-8 shrink-0 p-0"
            >
              <FilterX size={14} />
            </Button>
          )}
        </div>

        <div className="flex w-full max-w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto sm:shrink-0">
          {canCustomize && onOpenCustomize && (
            <Button size="sm" variant="outline" onClick={onOpenCustomize} className="h-8 text-xs">
              <SlidersHorizontal size={13} /> Tùy biến giới thiệu
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-4 px-3 py-3 sm:px-5 sm:py-4">
        {/* 4 Distinct Top KPI Cards */}
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <MetricCard
            label="Thành viên & Theo dõi"
            value={d.activeMembers}
            sub={`${d.followersCount ?? 0} theo dõi · ${d.activeDepartments} ban`}
            icon={<Users size={15} />}
          />
          <MetricCard
            label="Số dư Quỹ CLB"
            value={formatVnd(d.financeBalance ?? 0)}
            sub={`Thu ${incomeLabel} · Chi ${expenseLabel}`}
            icon={<Wallet size={15} />}
          />
          <MetricCard
            label="Điểm danh sự kiện"
            value={`${d.attendanceRate ?? 0}%`}
            sub={`${d.attendedCount}/${d.startedRegistrations ?? 0} lượt · ${d.uniqueParticipants} người`}
            icon={<CheckCheck size={15} />}
          />
          <MetricCard
            label="Công việc CLB"
            value={`${d.taskCompletionRate ?? 0}%`}
            sub={`${d.completedTasks} xong · ${d.overdueTasks} quá hạn`}
            icon={<ClipboardCheck size={15} />}
          />
        </div>

        {/* 4 Diverse Analytical Cards */}
        <OverviewChartsGrid stats={d} showDepartmentsBlock={showDepartmentsBlock} />

        {/* Certificate Summary Card (links to full /management?tab=certificates page) */}
        {canViewCertificates && <ClubCertificatesOverviewSection clubId={clubId} mode="summary" />}

        <ClubFacebookInsightsCard
          clubId={clubId}
          canManage={canManageFacebook ?? canCustomize}
          onOpenSettings={onOpenFacebookSettings ?? onOpenCustomize}
        />
      </div>
    </div>
  );
}

function MetricCard({ label, value, sub, icon }: { label: string; value: number | string; sub: string; icon: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2.5 rounded-xl border border-border bg-card px-3.5 py-3 shadow-2xs">
      <div className="min-w-0">
        <p className="truncate text-[11px] font-semibold text-muted-foreground">{label}</p>
        <p className="mt-0.5 truncate font-mono text-xl font-extrabold tabular-nums text-foreground sm:text-2xl" title={String(value)}>
          {value}
        </p>
        <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground" title={sub}>{sub}</p>
      </div>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">{icon}</span>
    </div>
  );
}
