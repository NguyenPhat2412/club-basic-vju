"use client";

import { Award, FilterX, QrCode, Search, X } from "lucide-react";
import type { Club } from "@/lib/api";
import { SegmentedTabs } from "@/components/shared/BreadcrumbToolbar";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { EVENT_TYPE_LABELS } from "@/forms/event/event-form";

export function EventsPortalToolbar({
  tab,
  onTabChange,
  isLoggedIn,
  canViewTrainingPointsReport,
  discoverCount,
  myHistoryTotal,
  search,
  onSearchChange,
  clubFilter,
  onClubFilterChange,
  unitOptions,
  typeFilter,
  onTypeFilterChange,
  ctvFilter,
  onCtvFilterChange,
  hasDiscoverFilters,
  onClearFilters,
  onOpenQr,
  onOpenReport,
  onRefresh,
}: {
  tab: "discover" | "mine";
  onTabChange: (tab: "discover" | "mine") => void;
  isLoggedIn: boolean;
  canViewTrainingPointsReport: boolean;
  discoverCount: number;
  myHistoryTotal: number;
  search: string;
  onSearchChange: (value: string) => void;
  clubFilter: string;
  onClubFilterChange: (value: string) => void;
  unitOptions: Club[];
  typeFilter: string;
  onTypeFilterChange: (value: string) => void;
  ctvFilter: "ALL" | "CTV_ONLY";
  onCtvFilterChange: (value: "ALL" | "CTV_ONLY") => void;
  hasDiscoverFilters: boolean;
  onClearFilters: () => void;
  onOpenQr: () => void;
  onOpenReport: () => void;
  onRefresh: () => void;
}) {
  void onRefresh;
  return (
    <div className="relative z-30 flex flex-col gap-2 border-b border-border bg-white px-3 py-2 sm:px-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between lg:w-auto lg:flex-1 lg:justify-start">
        {isLoggedIn && (
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
            <SegmentedTabs
              value={tab}
              onChange={onTabChange}
              options={[
                { value: "discover", label: `Khám phá (${discoverCount})` },
                { value: "mine", label: `Của tôi (${myHistoryTotal})` },
              ]}
            />
          </div>
        )}
        {tab === "discover" && (
          <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:flex-1 sm:flex-wrap sm:items-center">
            <div className="relative col-span-2 min-w-0 sm:min-w-[160px] sm:max-w-[210px] sm:flex-1">
              <Search
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Tìm sự kiện, CLB…"
                aria-label="Tìm tên sự kiện, CLB, địa điểm"
                className="h-8 pl-8 pr-7 text-xs"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Xoá tìm kiếm"
                  onClick={() => onSearchChange("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <Select
              aria-label="Lọc theo đơn vị / CLB"
              value={clubFilter}
              onChange={(e) => onClubFilterChange(e.target.value)}
              className="h-8 w-full text-xs sm:w-40"
            >
              <option value="">Tất cả 13 đơn vị</option>
              {unitOptions.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.code?.toUpperCase() === "DOANVJU"
                    ? `Đoàn TN VJU (${unit.name})`
                    : unit.code
                      ? `${unit.code} · ${unit.name}`
                      : unit.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Lọc loại sự kiện"
              value={typeFilter}
              onChange={(e) => onTypeFilterChange(e.target.value)}
              className="h-8 w-full text-xs sm:w-34"
            >
              <option value="">Mọi loại hình</option>
              {Object.entries(EVENT_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Lọc đối tượng sự kiện"
              value={ctvFilter}
              onChange={(e) => onCtvFilterChange(e.target.value as "ALL" | "CTV_ONLY")}
              className="col-span-2 h-8 w-full text-xs sm:col-span-1 sm:w-36"
            >
              <option value="ALL">Tất cả sự kiện</option>
              <option value="CTV_ONLY">Mở tuyển CTV</option>
            </Select>
            {hasDiscoverFilters && (
              <Button size="sm" variant="outline" title="Xoá bộ lọc" aria-label="Xoá bộ lọc" className="col-span-2 h-8 sm:col-span-1 sm:size-8 sm:p-0" onClick={onClearFilters}>
                <FilterX size={14} /> <span className="sm:hidden">Xoá lọc</span>
              </Button>
            )}
          </div>
        )}
      </div>

      {isLoggedIn && (
        <div className="flex w-full shrink-0 items-center gap-1.5 lg:w-auto">
          {canViewTrainingPointsReport && (
            <Button size="sm" variant="outline" title="Báo cáo điểm rèn luyện (ĐRL)" aria-label="Báo cáo điểm rèn luyện" className="h-8 flex-1 justify-center px-2.5 text-xs lg:size-8 lg:flex-initial lg:p-0" onClick={onOpenReport}>
              <Award size={14} /> <span className="lg:hidden">ĐRL</span>
            </Button>
          )}
          <Button size="sm" variant="outline" title="Quét mã QR điểm danh" aria-label="Quét mã QR điểm danh" className="h-8 flex-1 justify-center px-2.5 text-xs lg:flex-initial" onClick={onOpenQr}>
            <QrCode size={14} /> QR
          </Button>
        </div>
      )}
    </div>
  );
}
