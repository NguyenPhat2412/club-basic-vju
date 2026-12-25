"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import {
  Building2, ClipboardList, ExternalLink, FileText, FilterX, LayoutGrid, Lock, LockOpen,
  MessageSquare, Plus, Search, Settings, Sparkles, Table2, Trash2, Users, X,
} from "lucide-react";
import { apiModel, Club } from "@/lib/api";
import { isYouthUnion } from "@/lib/club/youth-union";
import { clubSlugFromCode } from "@/lib/media";
import { ClubAvatar, useClubMediaCatalog } from "@/components/shared/ClubMedia";
import { ClubDeleteModal } from "@/components/management/ClubDeleteModal";
import { ClubsDirectoryCards } from "@/components/management/ClubsDirectoryCards";
import { YouthUnionParentBanner } from "@/components/management/YouthUnionParentBanner";
import { usePublicSystemStatus } from "@/components/layout/SystemGlobalBanner";
import { DataTable } from "@/components/shared/DataTable";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { describeError } from "@/components/shared/ListPage";
import { Pagination } from "@/components/shared/Pagination";
import { EmptyState } from "@/components/shared/States";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select } from "@/components/ui/input";
import { ClubManagementTabKey } from "@/forms/club/club-form";
import { cn } from "@/lib/utils";

interface ClubsDirectoryTabProps {
  clubs: Club[];
  activeClubId: string;
  canCreateClub: boolean;
  canInClub: (permissionKey: string, clubId: string) => boolean;
  onSelectClubAndTab: (clubId: string, tab: ClubManagementTabKey) => void;
  onOpenCreateClub: () => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export function ClubsDirectoryTab({
  clubs,
  activeClubId,
  canCreateClub,
  canInClub,
  onSelectClubAndTab,
  onOpenCreateClub,
  onNotice,
  onError,
}: ClubsDirectoryTabProps) {
  const queryClient = useQueryClient();
  const mediaCatalog = useClubMediaCatalog(true);
  const publicStatus = usePublicSystemStatus();
  const chatEnabled = Boolean(publicStatus.data?.chatEnabled);

  const [search, setSearch] = useState("");
  const [fieldFilter, setFieldFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "ACTIVE" | "INACTIVE">("");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(20);
  const [deletingClub, setDeletingClub] = useState<Club | null>(null);

  const youthUnionClub = useMemo(() => clubs.find((c) => isYouthUnion(c)) ?? null, [clubs]);
  const subordinateClubs = useMemo(() => clubs.filter((c) => !isYouthUnion(c)), [clubs]);

  const activityFields = useMemo(() => {
    const set = new Set<string>();
    subordinateClubs.forEach((c) => {
      if (c.activityField?.trim()) set.add(c.activityField.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [subordinateClubs]);

  const filteredClubs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subordinateClubs.filter((club) => {
      if (statusFilter && club.status !== statusFilter) return false;
      if (fieldFilter && (club.activityField ?? "").trim() !== fieldFilter) return false;
      if (!q) return true;
      return (
        club.name.toLowerCase().includes(q) ||
        club.code.toLowerCase().includes(q) ||
        (club.activityField ?? "").toLowerCase().includes(q) ||
        (club.contactEmail ?? "").toLowerCase().includes(q) ||
        (club.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [subordinateClubs, search, fieldFilter, statusFilter]);

  const pagedClubs = useMemo(
    () => filteredClubs.slice(offset, offset + limit),
    [filteredClubs, offset, limit]
  );

  const activeCount = useMemo(() => subordinateClubs.filter((c) => c.status === "ACTIVE").length, [subordinateClubs]);
  const inactiveCount = subordinateClubs.length - activeCount;
  const hasFilters = Boolean(search.trim() || fieldFilter || statusFilter);

  const resetFilters = () => {
    setSearch("");
    setFieldFilter("");
    setStatusFilter("");
    setOffset(0);
  };

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "ACTIVE" | "INACTIVE" }) =>
      apiModel.updateClubStatus(id, status),
    onSuccess: (updated) => {
      onNotice(
        updated.status === "ACTIVE"
          ? `Đã kích hoạt câu lạc bộ "${updated.name}" (${updated.code}).`
          : `Đã tạm ngừng hoạt động câu lạc bộ "${updated.name}" (${updated.code}).`
      );
      onError("");
      queryClient.invalidateQueries({ queryKey: qk.clubs() });
      queryClient.invalidateQueries({ queryKey: qk.home("public-clubs") });
      queryClient.invalidateQueries({ queryKey: qk.dashboard("public-clubs") });
    },
    onError: (err) => onError(describeError(err)),
  });

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border bg-white px-3 py-1.5 sm:px-4">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:w-auto sm:flex-1">
          <div className="relative w-full min-w-0 sm:min-w-[160px] sm:max-w-[220px] sm:flex-1">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setOffset(0); }} placeholder="Tìm mã, tên CLB, lĩnh vực…" className="h-8 pl-8 pr-7 text-xs" />
            {search && (
              <button type="button" aria-label="Xoá tìm kiếm" onClick={() => { setSearch(""); setOffset(0); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X size={13} />
              </button>
            )}
          </div>
          <FilterPopover activeCount={[fieldFilter, statusFilter].filter(Boolean).length} onClear={resetFilters} title="Lọc danh sách CLB">
            <FormField label="Lĩnh vực hoạt động" hideIndicator>
              <Select aria-label="Lọc lĩnh vực" value={fieldFilter} onChange={(e) => { setFieldFilter(e.target.value); setOffset(0); }} className="h-8 text-xs">
                <option value="">Tất cả lĩnh vực ({activityFields.length})</option>
                {activityFields.map((field) => <option key={field} value={field}>{field}</option>)}
              </Select>
            </FormField>
            <FormField label="Trạng thái" hideIndicator>
              <Select aria-label="Lọc trạng thái CLB" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as "" | "ACTIVE" | "INACTIVE"); setOffset(0); }} className="h-8 text-xs">
                <option value="">Mọi trạng thái ({subordinateClubs.length})</option>
                <option value="ACTIVE">Đang hoạt động ({activeCount})</option>
                <option value="INACTIVE">Ngừng hoạt động ({inactiveCount})</option>
              </Select>
            </FormField>
          </FilterPopover>
          {hasFilters && <Button variant="outline" size="sm" onClick={resetFilters} title="Xoá bộ lọc" aria-label="Xoá bộ lọc" className="size-8 p-0"><FilterX size={14} /></Button>}
        </div>

        <div className="flex w-full max-w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto sm:shrink-0">
          <span className="hidden items-center gap-1 rounded-md border border-primary/20 bg-primary/8 px-2 py-1 text-[11px] font-semibold text-primary xl:inline-flex">
            <strong className="tabular-nums">{activeCount}/{subordinateClubs.length}</strong> CLB hoạt động
          </span>
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5" role="group" aria-label="Chế độ hiển thị">
            <button type="button" title="Xem dạng bảng" aria-label="Xem dạng bảng" onClick={() => setViewMode("table")} className={cn("inline-flex size-7 items-center justify-center rounded-md transition-colors", viewMode === "table" ? "bg-card text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground")}><Table2 size={14} /></button>
            <button type="button" title="Xem dạng thẻ" aria-label="Xem dạng thẻ" onClick={() => setViewMode("cards")} className={cn("inline-flex size-7 items-center justify-center rounded-md transition-colors", viewMode === "cards" ? "bg-card text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground")}><LayoutGrid size={14} /></button>
          </div>
          {canCreateClub && (
            <Button size="sm" onClick={onOpenCreateClub} title="Thành lập câu lạc bộ mới" className="h-8 px-2.5 text-xs font-bold">
              <Plus size={14} /> Tạo CLB
            </Button>
          )}
        </div>
      </div>

      {youthUnionClub && !hasFilters && (
        <YouthUnionParentBanner
          club={youthUnionClub}
          fallbackLogo={mediaCatalog.data?.clubs[clubSlugFromCode(youthUnionClub.code)]?.logo}
          onSelectTab={onSelectClubAndTab}
        />
      )}

      {filteredClubs.length === 0 ? (
        <EmptyState
          icon={<Building2 />}
          title="Không tìm thấy câu lạc bộ phù hợp"
          description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái để xem đầy đủ danh sách CLB."
          actionLabel={hasFilters ? "Xoá bộ lọc" : undefined}
          onAction={hasFilters ? resetFilters : undefined}
        />
      ) : viewMode === "table" ? (
        <DataTable
          ariaLabel="Danh sách câu lạc bộ quản lý"
          minWidth="min-w-[720px]"
          rows={pagedClubs}
          rowKey={(c) => c.id}
          onRowClick={(c) => onSelectClubAndTab(c.id, "overview")}
          columns={[
            {
              key: "index",
              header: "STT",
              className: "w-10 text-center font-mono text-muted-foreground",
              render: (c) => <span>{offset + pagedClubs.indexOf(c) + 1}</span>,
            },
            {
              key: "club",
              header: "Câu lạc bộ",
              className: "min-w-[165px] max-w-[205px]",
              sortValue: (c) => c.name,
              render: (c) => {
                const media = mediaCatalog.data?.clubs[clubSlugFromCode(c.code)];
                const isSelected = c.id === activeClubId;
                return (
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ClubAvatar name={c.name} code={c.code} logoUrl={c.logoUrl} fallbackUrl={media?.logo} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-bold text-foreground" title={c.name}>
                          {c.name}
                        </p>
                        {isSelected && (
                          <span className="shrink-0 text-[10.5px] font-semibold text-primary">· Đang chọn</span>
                        )}
                      </div>
                      {c.contactEmail && (
                        <p className="truncate text-[11px] text-muted-foreground">{c.contactEmail}</p>
                      )}
                    </div>
                  </div>
                );
              },
            },
            {
              key: "code",
              header: "Mã ĐV",
              className: "whitespace-nowrap",
              sortValue: (c) => c.code,
              render: (c) => (
                <div className="flex items-center gap-1.5">
                  <span className={isYouthUnion(c) ? "font-mono text-xs font-bold text-primary" : "font-mono text-xs font-semibold text-slate-800"}>
                    {c.code}
                  </span>
                  {isYouthUnion(c) && (
                    <span className="text-[11px] font-medium text-slate-500">· ĐTN</span>
                  )}
                </div>
              ),
            },
            {
              key: "field",
              header: "Lĩnh vực",
              className: "max-w-[160px] whitespace-nowrap",
              sortValue: (c) => c.activityField ?? "",
              render: (c) =>
                c.activityField ? (
                  <span className="block max-w-[150px] truncate text-xs text-slate-600" title={c.activityField}>
                    {c.activityField}
                  </span>
                ) : (
                  <span className="text-muted-foreground">—</span>
                ),
            },
            {
              key: "status",
              header: "Trạng thái",
              className: "whitespace-nowrap",
              sortValue: (c) => c.status,
              render: (c) => <StatusBadge status={c.status} />,
            },
            {
              key: "shortcuts",
              header: "Điều phối nhanh",
              className: "whitespace-nowrap",
              render: (c) => {
                const iconBtnCls =
                  "inline-flex size-7 items-center justify-center rounded-md border border-border bg-white text-slate-600 transition-colors hover:border-primary/40 hover:bg-primary/8 hover:text-primary";
                return (
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <Link href={`/clubs/${c.id}`} title="Trang giới thiệu CLB" aria-label="Trang giới thiệu CLB" className={iconBtnCls}><ExternalLink size={14} /></Link>
                    <button type="button" title="Tổng quan" aria-label="Tổng quan" onClick={() => onSelectClubAndTab(c.id, "overview")} className={iconBtnCls}><Sparkles size={14} /></button>
                    <button type="button" title="Thành viên" aria-label="Thành viên" onClick={() => onSelectClubAndTab(c.id, "members")} className={iconBtnCls}><Users size={14} /></button>
                    {(canInClub("application.view", c.id) || canInClub("application.review", c.id)) ? (
                      <button type="button" title="Đơn ứng tuyển" aria-label="Đơn ứng tuyển" onClick={() => onSelectClubAndTab(c.id, "applications")} className={iconBtnCls}><ClipboardList size={14} /></button>
                    ) : chatEnabled && (canInClub("chat.view", c.id) || canInClub("chat.send", c.id)) ? (
                      <button type="button" title="Kênh Chat & AI" aria-label="Kênh Chat & AI" onClick={() => onSelectClubAndTab(c.id, "chat")} className={iconBtnCls}><MessageSquare size={14} /></button>
                    ) : null}
                  </div>
                );
              },
            },
            {
              key: "actions",
              header: "Thao tác",
              className: "text-right whitespace-nowrap",
              render: (c) => {
                const canActivate = c.status !== "ACTIVE" && canInClub("club.active", c.id);
                const canDeactivate = c.status === "ACTIVE" && canInClub("club.inactive", c.id);
                const canEditSettings =
                  canInClub("club.update", c.id) || canActivate || canDeactivate || canInClub("notification.send", c.id);
                return (
                  <TableRowActions
                    actions={[
                      ...(canInClub("document.view", c.id)
                        ? [{ icon: <FileText />, label: "Kho tài liệu CLB", onClick: () => onSelectClubAndTab(c.id, "documents") }]
                        : []),
                      ...(chatEnabled && (canInClub("chat.view", c.id) || canInClub("chat.send", c.id))
                        ? [{ icon: <MessageSquare />, label: "Kênh Chat & AI", onClick: () => onSelectClubAndTab(c.id, "chat") }]
                        : []),
                      ...(canEditSettings
                        ? [{ icon: <Settings />, label: "Cài đặt CLB", onClick: () => onSelectClubAndTab(c.id, "settings") }]
                        : []),
                      ...(canActivate
                        ? [
                            {
                              icon: <LockOpen />,
                              label: "Kích hoạt CLB",
                              disabled: statusMutation.isPending,
                              onClick: () => statusMutation.mutate({ id: c.id, status: "ACTIVE" }),
                            },
                          ]
                        : []),
                      ...(canDeactivate
                        ? [
                            {
                              icon: <Lock />,
                              label: "Tạm ngừng CLB",
                              danger: true,
                              disabled: statusMutation.isPending,
                              onClick: () =>
                                confirm(`Tạm ngừng hoạt động câu lạc bộ "${c.name}"?`) &&
                                statusMutation.mutate({ id: c.id, status: "INACTIVE" }),
                            },
                          ]
                        : []),
                      ...(canCreateClub && !isYouthUnion(c)
                        ? [
                            {
                              icon: <Trash2 />,
                              label: "Xoá vĩnh viễn CLB",
                              danger: true,
                              onClick: () => setDeletingClub(c),
                            },
                          ]
                        : []),
                    ]}
                  />
                );
              },
            },
          ]}
        />
      ) : (
        <ClubsDirectoryCards
          clubs={pagedClubs}
          activeClubId={activeClubId}
          mediaMap={mediaCatalog.data?.clubs}
          onSelectClubAndTab={onSelectClubAndTab}
        />
      )}

      {filteredClubs.length > 0 && (
        <Pagination
          offset={offset}
          limit={limit}
          total={filteredClubs.length}
          onOffset={setOffset}
          onLimit={setLimit}
        />
      )}
      <ClubDeleteModal
        key={deletingClub?.id ?? "club-delete-closed"}
        club={deletingClub}
        onClose={() => setDeletingClub(null)}
        onDeleted={(deleted) => {
          onNotice(`Đã xoá vĩnh viễn câu lạc bộ "${deleted.name}" (${deleted.code}).`);
          onError("");
        }}
        onError={onError}
      />
    </div>
  );
}
