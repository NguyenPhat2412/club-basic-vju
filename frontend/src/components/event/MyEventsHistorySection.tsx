"use client";

import { useMemo, useState } from "react";
import { Calendar, Eye, FilterX, Search, X, XCircle } from "lucide-react";
import { MyEventParticipation } from "@/lib/api";
import { DataTable } from "@/components/shared/DataTable";
import { Pagination } from "@/components/shared/Pagination";
import { StatSummaryStrip } from "@/components/shared/StatCards";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { describeError } from "@/components/shared/ListPage";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { formatDay } from "@/lib/utils";

export function MyEventsHistorySection({
  items,
  total,
  activeRegistrationsCount,
  isPending,
  isError,
  error,
  onRetry,
  regStatusFilter,
  setRegStatusFilter,
  roleFilter,
  setRoleFilter,
  historyOffset,
  setHistoryOffset,
  historyLimit,
  setHistoryLimit,
  onDiscoverTab,
  onSelectParticipation,
  canCancelNow,
  cancelPending,
  onCancelRegistration,
}: {
  items: MyEventParticipation[];
  total: number;
  activeRegistrationsCount: number;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  regStatusFilter: string;
  setRegStatusFilter: (v: string) => void;
  roleFilter: string;
  setRoleFilter: (v: string) => void;
  historyOffset: number;
  setHistoryOffset: (offset: number) => void;
  historyLimit: number;
  setHistoryLimit: (limit: number) => void;
  onDiscoverTab: () => void;
  onSelectParticipation: (item: MyEventParticipation) => void;
  canCancelNow: (eventStatus: string, registrationStatus: string, deadline?: string | null) => boolean;
  cancelPending: boolean;
  onCancelRegistration: (eventId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [attFilter, setAttFilter] = useState<"" | "COUNTED" | "PENDING">("");
  const attendedTotal = items.filter((i) => i.countedAsAttended).length;
  const ctvTotal = items.filter((i) => i.participantType === "CTV" && i.registrationStatus === "REGISTERED").length;

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (attFilter === "COUNTED" && !item.countedAsAttended) return false;
      if (attFilter === "PENDING" && item.attendanceStatus) return false;
      if (!q) return true;
      return (
        item.eventTitle.toLowerCase().includes(q) ||
        item.clubName.toLowerCase().includes(q) ||
        item.clubCode.toLowerCase().includes(q) ||
        (item.eventRole ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, search, attFilter]);

  const hasFilters = Boolean(search.trim() || regStatusFilter || roleFilter || attFilter);

  return (
    <div className="flex flex-1 flex-col space-y-3">
      <StatSummaryStrip
        className="px-4 pt-3 sm:px-6"
        items={[
          { label: "Tổng lượt đăng ký", value: total },
          { label: "Đang giữ chỗ", value: activeRegistrationsCount, valueClassName: "text-primary" },
          { label: "Đã điểm danh", value: attendedTotal, valueClassName: "text-slate-900" },
          { label: "Tham gia vai trò CTV", value: ctvTotal, valueClassName: "text-slate-700" },
        ]}
      />

      <div className="flex flex-col gap-2 border-y border-border/60 bg-card px-4 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6">
        <div className="relative w-full min-w-0 sm:min-w-[200px] sm:max-w-xs sm:flex-1">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input maxLength={200} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên sự kiện, CLB, vai trò…" className="h-8 pl-8 pr-7 text-xs" />
          {search && (
            <button type="button" aria-label="Xoá tìm kiếm" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X size={13} />
            </button>
          )}
        </div>
        <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2">
          <Select aria-label="Lọc trạng thái đăng ký" value={regStatusFilter} onChange={(e) => { setRegStatusFilter(e.target.value); setHistoryOffset(0); }} className="h-8 w-full text-xs sm:w-38">
            <option value="">Tất cả đăng ký</option>
            <option value="REGISTERED">Đang đăng ký</option>
            <option value="CANCELLED">Đã huỷ đăng ký</option>
          </Select>
          <Select aria-label="Lọc vai trò tham gia" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setHistoryOffset(0); }} className="h-8 w-full text-xs sm:w-40">
            <option value="">Mọi tư cách</option>
            <option value="MEMBER">Thành viên CLB</option>
            <option value="ORGANIZER">Ban tổ chức</option>
            <option value="CTV">Cộng tác viên (CTV)</option>
            <option value="ATTENDEE">Người tham dự</option>
          </Select>
          <Select aria-label="Lọc kết quả điểm danh" value={attFilter} onChange={(e) => setAttFilter(e.target.value as "" | "COUNTED" | "PENDING")} className="col-span-2 h-8 w-full text-xs sm:col-span-1 sm:w-40">
            <option value="">Mọi điểm danh</option>
            <option value="COUNTED">Đã tính tham gia</option>
            <option value="PENDING">Chưa điểm danh</option>
          </Select>
          {hasFilters && (
            <Button size="sm" variant="outline" className="col-span-2 h-8 sm:col-span-1" onClick={() => { setSearch(""); setRegStatusFilter(""); setRoleFilter(""); setAttFilter(""); setHistoryOffset(0); }}>
              <FilterX size={14} /> Xoá lọc
            </Button>
          )}
        </div>
      </div>

      {isPending ? (
        <LoadingRows />
      ) : isError ? (
        <ErrorState message={describeError(error)} onRetry={onRetry} />
      ) : !filteredItems.length ? (
        <EmptyState
          icon={<Calendar />}
          title={hasFilters ? "Không có sự kiện khớp bộ lọc" : "Bạn chưa đăng ký sự kiện nào"}
          actionLabel={hasFilters ? "Xoá bộ lọc" : "Khám phá sự kiện"}
          onAction={hasFilters ? () => { setSearch(""); setRegStatusFilter(""); setRoleFilter(""); setAttFilter(""); setHistoryOffset(0); } : onDiscoverTab}
        />
      ) : (
        <>
          <DataTable
            ariaLabel="Lịch sử sự kiện và điểm danh của tôi"
            minWidth="min-w-[780px]"
            rows={filteredItems}
            rowKey={(item) => item.registrationId}
            onRowClick={onSelectParticipation}
            columns={[
              {
                key: "event",
                header: "Sự kiện & Câu lạc bộ",
                sortValue: (item) => item.startTime,
                render: (item) => (
                  <div>
                    <p className="font-bold text-foreground">{item.eventTitle}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.clubName} ({item.clubCode}) · {formatDay(item.startTime)}
                    </p>
                  </div>
                ),
              },
              {
                key: "role",
                header: "Tư cách & Phân công",
                sortValue: (item) => item.participantType,
                render: (item) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={item.participantType} />
                    {item.eventRole && <Badge tone="neutral">{item.eventRole}</Badge>}
                  </div>
                ),
              },
              { key: "eventStatus", header: "TT Sự kiện", sortValue: (item) => item.eventStatus, render: (item) => <StatusBadge status={item.eventStatus} /> },
              { key: "regStatus", header: "TT Đăng ký", sortValue: (item) => item.registrationStatus, render: (item) => <StatusBadge status={item.registrationStatus} /> },
              {
                key: "attendance",
                header: "Kết quả điểm danh",
                sortValue: (item) => item.attendanceStatus ?? "",
                render: (item) =>
                  item.attendanceStatus ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={item.attendanceStatus} />
                      {item.countedAsAttended && <Badge tone="primary" dot={false}>Tính tham gia</Badge>}
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">Chưa ghi nhận</span>
                  ),
              },
              {
                key: "actions",
                header: "Thao tác",
                className: "text-right",
                render: (item) => (
                  <TableRowActions
                    actions={[
                      { icon: <Eye />, label: "Xem chi tiết", onClick: () => onSelectParticipation(item) },
                      ...(canCancelNow(item.eventStatus, item.registrationStatus, item.registrationDeadline)
                        ? [{ icon: <XCircle />, label: "Huỷ đăng ký", danger: true, disabled: cancelPending, onClick: () => onCancelRegistration(item.eventId) }]
                        : []),
                    ]}
                  />
                ),
              },
            ]}
          />
          <Pagination offset={historyOffset} limit={historyLimit} total={total} onOffset={setHistoryOffset} onLimit={setHistoryLimit} />
        </>
      )}
    </div>
  );
}
