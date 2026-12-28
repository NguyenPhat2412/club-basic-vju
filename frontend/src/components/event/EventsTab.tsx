"use client";

import { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { Calendar, FilterX, Plus, QrCode, Search, X } from "lucide-react";
import { apiModel, ClubActivityType, ClubEvent, Department, EventRegistration } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { useCanApproveEvents } from "@/hooks/useCanApproveEvents";
import { DataTable } from "@/components/shared/DataTable";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { Pagination } from "@/components/shared/Pagination";
import { SegmentedTabs } from "@/components/shared/BreadcrumbToolbar";
import { StatPillStrip } from "@/components/shared/StatCards";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { describeError } from "@/components/shared/ListPage";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select } from "@/components/ui/input";
import { formatDay } from "@/lib/utils";
import {
  EMPTY_EVENT_FORM,
  EVENT_TYPE_LABELS,
  EventFormValues,
  resolveEffectiveEventStatus,
  resolveEventTypeLabel,
  toEventFormValues,
} from "@/forms/event/event-form";
import {
  NotifyEventModal,
  UpdateParticipantModal,
  UpsertEventModal,
} from "@/components/event/EventManagementModals";
import { EventAttendanceDrawer } from "@/components/event/EventAttendanceDrawer";
import { buildEventRowActions, EventLifecycleConfirmModal, EventLifecycleIntent } from "@/components/event/EventLifecycleModal";
import { EventsGanttView } from "@/components/event/EventsGanttView";
import { QuickMeetingModal } from "@/components/event/QuickMeetingModal";
import { eventDepartmentScope } from "@/utils/event/event-departments";

export function EventsTab({
  clubId,
  departments,
  onNotice,
  onError,
}: {
  clubId: string;
  departments: Department[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const session = useSession();
  const canOpenDirectly = useCanApproveEvents().canOpenDirectly(clubId);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(20);
  const [creating, setCreating] = useState(false);
  const [quickMeetingOpen, setQuickMeetingOpen] = useState(false);
  const [editing, setEditing] = useState<ClubEvent | null>(null);
  const [form, setForm] = useState<EventFormValues>(EMPTY_EVENT_FORM);
  const [selected, setSelected] = useState<ClubEvent | null>(null);
  const [editingParticipant, setEditingParticipant] = useState<EventRegistration | null>(null);
  const [notifyingEvent, setNotifyingEvent] = useState(false);
  const [lifecycleIntent, setLifecycleIntent] = useState<EventLifecycleIntent | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "gantt">("list");

  const publicClubs = useQuery({
    queryKey: qk.publicClubs("events-tab-dtn"),
    queryFn: () => apiModel.publicClubs("", "", 0, 100),
    staleTime: 60_000,
  });
  const dtnClubId = useMemo(
    () => publicClubs.data?.items.find((c) => c.code?.toUpperCase() === "DOANVJU")?.id,
    [publicClubs.data?.items]
  );
  const canViewGantt =
    session.hasGlobal("user.view") ||
    ["event.create", "event.update", "event.attendance", "event.attendance_edit"].some((k) => session.hasGlobal(k)) ||
    (Boolean(dtnClubId) &&
      ["event.create", "event.update", "event.attendance", "event.attendance_edit", "club.update"].some((k) =>
        session.canInClub(k, dtnClubId!)
      ));

  const canCreate = session.canInClub("event.create", clubId);
  const formScope = eventDepartmentScope(session, editing ? "event.update" : "event.create", clubId, departments);
  const newEventForm = () => ({ ...defaultNewEventForm(), departmentId: formScope.allowClubWide ? "" : formScope.departments[0].id });
  const canUpdateEvent = (ev: ClubEvent) =>
    ev.departmentId ? session.canInDepartment("event.update", clubId, ev.departmentId) : session.canClubWide("event.update", clubId);
  const hasClientFilter = Boolean(search.trim() || typeFilter);
  const queryOffset = hasClientFilter ? 0 : offset;
  const queryLimit = hasClientFilter ? 100 : limit;

  const events = useQuery({
    queryKey: qk.clubEvents(clubId, deptFilter, statusFilter, queryOffset, queryLimit),
    queryFn: () =>
      apiModel.clubEvents(clubId, {
        departmentId: deptFilter || undefined,
        status: statusFilter || undefined,
        offset: queryOffset,
        limit: queryLimit,
      }),
    placeholderData: keepPreviousData,
    enabled: !!clubId,
  });

  const allClubEvents = useQuery({
    queryKey: qk.clubEvents(clubId, "summary-counts"),
    queryFn: () => apiModel.clubEvents(clubId, { limit: 100 }),
    enabled: !!clubId,
  });

  const activityTypesQuery = useQuery({
    queryKey: qk.clubActivityTypes(clubId),
    queryFn: () => apiModel.clubActivityTypes(clubId),
    enabled: !!clubId,
  });
  const activityTypes: ClubActivityType[] = useMemo(() => activityTypesQuery.data?.items ?? [], [activityTypesQuery.data?.items]);
  const typeLabelMap = useMemo(
    () => ({ ...EVENT_TYPE_LABELS, ...Object.fromEntries(activityTypes.map((t) => [t.code, t.name])) }),
    [activityTypes]
  );
  const filterTypeOptions = useMemo(() => {
    const seen = new Map<string, string>(activityTypes.map((t) => [t.code, t.name]));
    for (const ev of allClubEvents.data?.items ?? []) if (!seen.has(ev.eventType)) seen.set(ev.eventType, resolveEventTypeLabel(ev, typeLabelMap));
    if (!seen.size) Object.entries(EVENT_TYPE_LABELS).forEach(([k, v]) => seen.set(k, v));
    return Array.from(seen.entries());
  }, [activityTypes, allClubEvents.data?.items, typeLabelMap]);
  const defaultNewEventForm = () => ({ ...EMPTY_EVENT_FORM, status: canOpenDirectly ? "OPEN_REGISTRATION" : "PENDING_APPROVAL", eventType: activityTypes.find((t) => t.status === "ACTIVE")?.code ?? "CLUB_EVENT" });

  const summaryCounts = useMemo(() => {
    const list = allClubEvents.data?.items ?? [];
    return {
      total: allClubEvents.data?.total ?? list.length,
      draft: list.filter((e) => e.status === "DRAFT").length,
      open: list.filter((e) => e.status === "OPEN_REGISTRATION").length,
      closed: list.filter((e) => e.status === "CLOSED_REGISTRATION").length,
      completed: list.filter((e) => e.status === "COMPLETED").length,
      cancelled: list.filter((e) => e.status === "CANCELLED").length,
    };
  }, [allClubEvents.data]);

  const rawItems = useMemo(() => events.data?.items ?? [], [events.data?.items]);
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rawItems.filter((ev) => {
      if (typeFilter && ev.eventType !== typeFilter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        (ev.location ?? "").toLowerCase().includes(q) ||
        (ev.departmentName ?? "").toLowerCase().includes(q)
      );
    });
  }, [rawItems, search, typeFilter]);

  const visibleRows = hasClientFilter ? filteredItems.slice(offset, offset + limit) : filteredItems;
  const effectiveTotal = hasClientFilter ? filteredItems.length : (events.data?.total ?? 0);
  const hasFilters = Boolean(search.trim() || deptFilter || statusFilter || typeFilter);

  const resetFilters = () => { setSearch(""); setDeptFilter(""); setStatusFilter(""); setTypeFilter(""); setOffset(0); };
  const toggleStatus = (next: string) => { setStatusFilter((v) => (v === next ? "" : next)); setOffset(0); };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: qk.clubEvents(clubId) });
    queryClient.invalidateQueries({ queryKey: qk.clubStatistics(clubId) });
    if (selected) {
      queryClient.invalidateQueries({ queryKey: qk.eventRegistrations(selected.id) });
      queryClient.invalidateQueries({ queryKey: qk.eventAttendances(selected.id) });
    }
  };

  const openEdit = (ev: ClubEvent) => {
    setEditing(ev);
    setForm(toEventFormValues(ev));
  };

  const quickStatusMut = useMutation({
    mutationFn: ({ event, status }: { event: ClubEvent; status: string; notice: string }) =>
      apiModel.updateEvent(clubId, event.id, { status }),
    onSuccess: (updated, vars) => {
      onNotice(vars.notice);
      onError("");
      if (selected?.id === updated.id) setSelected(updated);
      refresh();
    },
    onError: (e) => onError(describeError(e)),
  });

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border bg-white px-3 py-1.5 sm:px-4">
        {viewMode === "gantt" ? (
          <div className="min-w-0 flex-1 py-0.5">
            <h3 className="text-xs font-bold text-foreground sm:text-sm">Lịch tổng hợp sự kiện toàn trường</h3>
            <p className="text-[11px] text-muted-foreground">Theo dõi lịch trình Đoàn Thanh niên &amp; các CLB trực thuộc, phát hiện trùng khung giờ</p>
          </div>
        ) : (
        <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:w-auto sm:flex-1">
          <div className="relative w-full min-w-0 sm:min-w-[140px] sm:max-w-[185px] sm:flex-1">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setOffset(0); }} placeholder="Tìm tên sự kiện, địa điểm…" className="h-8 pl-8 pr-7 text-xs" />
            {search && (
              <button type="button" aria-label="Xoá tìm kiếm" onClick={() => { setSearch(""); setOffset(0); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X size={13} />
              </button>
            )}
          </div>
          <div className="flex w-full flex-wrap items-center justify-between gap-1.5 sm:w-auto sm:justify-start">
          <FilterPopover activeCount={[deptFilter, typeFilter, statusFilter].filter(Boolean).length} onClear={resetFilters} title="Lọc sự kiện">
            <FormField label="Ban chuyên môn" hideIndicator>
              <Select aria-label="Lọc theo ban chuyên môn" value={deptFilter} onChange={(e) => { setDeptFilter(e.target.value); setOffset(0); }} className="h-8 text-xs">
                <option value="">Tất cả ban</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Loại sự kiện" hideIndicator>
              <Select aria-label="Lọc loại sự kiện" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setOffset(0); }} className="h-8 text-xs">
                <option value="">Mọi loại</option>
                {filterTypeOptions.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
              </Select>
            </FormField>
            <FormField label="Trạng thái" hideIndicator>
              <Select aria-label="Lọc theo trạng thái sự kiện" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setOffset(0); }} className="h-8 text-xs">
                <option value="">Mọi trạng thái</option>
                <option value="DRAFT">Bản nháp (DRAFT)</option>
                <option value="PENDING_APPROVAL">Chờ Đoàn duyệt</option>
                <option value="REVISION_REQUESTED">Yêu cầu sửa</option>
                <option value="OPEN_REGISTRATION">Đang mở đăng ký</option>
                <option value="CLOSED_REGISTRATION">Đã đóng đăng ký</option>
                <option value="COMPLETED">Đã hoàn thành</option>
                <option value="CANCELLED">Đã huỷ</option>
              </Select>
            </FormField>
          </FilterPopover>
          {hasFilters && <Button size="sm" variant="outline" onClick={resetFilters} title="Xoá bộ lọc" aria-label="Xoá bộ lọc" className="size-8 p-0"><FilterX size={14} /></Button>}
          {!canViewGantt && canCreate && (
            <div className="ml-auto flex items-center gap-1.5 sm:hidden">
              <Button size="sm" variant="outline" onClick={() => setQuickMeetingOpen(true)} title="Tạo nhanh buổi họp nội bộ & mở QR" className="h-8 px-2.5"><QrCode size={14} /> Họp nhanh</Button>
              <Button size="sm" onClick={() => { setCreating(true); setForm(newEventForm()); }} title="Tạo sự kiện mới" className="h-8 px-2.5"><Plus size={14} /> Tạo mới</Button>
            </div>
          )}
          </div>
        </div>
        )}
        <div className={`flex w-full max-w-full flex-wrap items-center justify-between gap-1.5 sm:w-auto sm:shrink-0 sm:justify-end ${!canViewGantt && viewMode !== "gantt" ? "hidden sm:flex" : ""}`}>
          {canViewGantt && (
            <SegmentedTabs
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: "list", label: "Danh sách" },
                { value: "gantt", label: "Lịch tổng hợp" },
              ]}
            />
          )}
          {canCreate && <Button size="sm" variant="outline" onClick={() => setQuickMeetingOpen(true)} title="Tạo nhanh buổi họp nội bộ & mở QR" className="h-8 px-2.5"><QrCode size={14} /> Họp nhanh</Button>}
          {canCreate && <Button size="sm" onClick={() => { setCreating(true); setForm(newEventForm()); }} title="Tạo sự kiện mới" className="h-8 px-2.5"><Plus size={14} /> Tạo mới</Button>}
        </div>
      </div>

      {viewMode !== "gantt" && allClubEvents.data && (
        <StatPillStrip
          items={[
            { key: "ALL", label: "Tất cả", value: summaryCounts.total, active: statusFilter === "", onClick: () => { setStatusFilter(""); setOffset(0); } },
            { key: "OPEN_REGISTRATION", label: "Đang mở ĐK", value: summaryCounts.open, tone: "primary", active: statusFilter === "OPEN_REGISTRATION", onClick: () => toggleStatus("OPEN_REGISTRATION") },
            { key: "DRAFT", label: "Bản nháp", value: summaryCounts.draft, active: statusFilter === "DRAFT", onClick: () => toggleStatus("DRAFT") },
            { key: "CLOSED_REGISTRATION", label: "Đã đóng ĐK", value: summaryCounts.closed, active: statusFilter === "CLOSED_REGISTRATION", onClick: () => toggleStatus("CLOSED_REGISTRATION") },
            { key: "COMPLETED", label: "Hoàn thành", value: summaryCounts.completed, tone: "primary", active: statusFilter === "COMPLETED", onClick: () => toggleStatus("COMPLETED") },
            { key: "CANCELLED", label: "Đã huỷ", value: summaryCounts.cancelled, active: statusFilter === "CANCELLED", onClick: () => toggleStatus("CANCELLED") },
          ]}
        />
      )}

      {viewMode === "gantt" && canViewGantt ? (
        <EventsGanttView activeClubId={clubId} />
      ) : events.isPending ? (
        <LoadingRows />
      ) : events.isError ? (
        <ErrorState message={describeError(events.error)} onRetry={() => events.refetch()} />
      ) : !visibleRows.length ? (
        <EmptyState
          icon={<Calendar />}
          title={hasFilters ? "Không có sự kiện khớp bộ lọc" : "Chưa có sự kiện hoặc lịch sinh hoạt"}
          actionLabel={hasFilters ? "Xoá bộ lọc" : canCreate ? "Tạo sự kiện đầu tiên" : undefined}
          onAction={hasFilters ? resetFilters : canCreate ? () => { setCreating(true); setForm(newEventForm()); } : undefined}
        />
      ) : (
        <>
          <DataTable
            ariaLabel="Sự kiện CLB" minWidth="min-w-[780px]" rows={visibleRows} rowKey={(ev) => ev.id} onRowClick={(ev) => setSelected(ev)}
            columns={[
              { key: "index", header: "STT", className: "w-10 text-center font-mono text-muted-foreground", render: (ev) => <span>{offset + visibleRows.indexOf(ev) + 1}</span> },
              { key: "date", header: "Thời gian", className: "whitespace-nowrap", sortValue: (ev) => ev.startTime ?? "", render: (ev) => <span className="font-mono font-bold text-primary">{ev.startTime ? formatDay(ev.startTime) : (ev.tentativeTimeLabel || "Chưa chốt")}</span> },
              {
                key: "title", header: "Tên sự kiện", className: "min-w-[230px] max-w-[330px]", sortValue: (ev) => ev.title,
                render: (ev) => (
                  <p className="truncate font-bold text-foreground" title={ev.title}>{ev.title}</p>
                ),
              },
              {
                key: "location", header: "Địa điểm", className: "max-w-[180px]",
                render: (ev) => <span className="line-clamp-1 text-muted-foreground">{ev.location || "—"}</span>,
              },
              {
                key: "capacity", header: "Chỉ tiêu", className: "whitespace-nowrap font-mono", sortValue: (ev) => ev.maxParticipants ?? 0,
                render: (ev) => ev.maxParticipants ? <Badge tone="neutral" dot={false}>≤ {ev.maxParticipants}</Badge> : <span className="text-muted-foreground">—</span>,
              },
              {
                key: "status", header: "Trạng thái", className: "whitespace-nowrap", sortValue: (ev) => resolveEffectiveEventStatus(ev),
                render: (ev) => <StatusBadge status={resolveEffectiveEventStatus(ev)} />,
              },
              {
                key: "actions", header: "Thao tác", className: "text-right whitespace-nowrap",
                render: (ev) => (
                  <TableRowActions
                    actions={buildEventRowActions({
                      ev,
                      canAttendance: session.canInDepartment("event.attendance", clubId, ev.departmentId) || session.canInDepartment("event.attendance_edit", clubId, ev.departmentId),
                      canUpdate: canUpdateEvent(ev),
                      onSelect: () => setSelected(ev),
                      onEdit: () => openEdit(ev),
                      onStatusChange: (event, status, notice) => quickStatusMut.mutate({ event, status, notice }),
                      onRequestIntent: setLifecycleIntent,
                    })}
                  />
                ),
              },
            ]}
          />
          <Pagination offset={offset} limit={limit} total={effectiveTotal} onOffset={setOffset} onLimit={setLimit} />
        </>
      )}

      <QuickMeetingModal
        clubId={clubId} open={quickMeetingOpen} canOpenDirectly={canOpenDirectly} {...formScope}
        onClose={() => setQuickMeetingOpen(false)}
        onCreated={(created) => {
          onNotice(created.status === "OPEN_REGISTRATION" ? `Đã tạo nhanh buổi họp "${created.title}" — sẵn sàng điểm danh QR.` : `Đã tạo lịch sinh hoạt "${created.title}" (chờ Đoàn duyệt trước khi mở QR).`);
          onError(""); setSelected(created); refresh();
        }}
        onError={onError}
      />
      <UpsertEventModal
        clubId={clubId} canOpenDirectly={canOpenDirectly} creating={creating} editing={editing} form={form} setForm={setForm} {...formScope} activityTypes={activityTypes}
        onClose={() => { setCreating(false); setEditing(null); }}
        onSaved={(ev, isEdit) => {
          onNotice(isEdit ? `Đã cập nhật sự kiện "${ev.title}".` : `Đã tạo sự kiện "${ev.title}".`);
          onError(""); if (!isEdit) setForm(newEventForm()); if (selected?.id === ev.id) setSelected(ev); refresh();
        }}
        onError={onError}
      />
      <UpdateParticipantModal
        key={editingParticipant?.id ?? "p-none"} eventId={selected?.id ?? ""} participant={editingParticipant}
        onClose={() => setEditingParticipant(null)}
        onUpdated={() => { onNotice("Đã cập nhật vai trò / trạng thái nhân sự sự kiện."); onError(""); refresh(); }}
        onError={onError}
      />
      <NotifyEventModal
        key={notifyingEvent ? `notify-${selected?.id}` : "notify-closed"} selected={selected} open={notifyingEvent}
        onClose={() => setNotifyingEvent(false)}
        onNotified={(cnt) => { onNotice(`Đã gửi thông báo sự kiện tới ${cnt} thành viên & cộng tác viên.`); onError(""); }}
        onError={onError}
      />
      <EventLifecycleConfirmModal
        clubId={clubId} intent={lifecycleIntent} onClose={() => setLifecycleIntent(null)}
        onDone={(ev, kind) => {
          onNotice(kind === "delete" ? `Đã xoá vĩnh viễn sự kiện "${ev.title}".` : `Đã huỷ sự kiện "${ev.title}".`);
          onError(""); if (selected?.id === ev.id) setSelected(null); refresh();
        }}
        onError={onError}
      />
      <EventAttendanceDrawer
        key={selected?.id ?? "ev-none"} clubId={clubId} selected={selected} onClose={() => setSelected(null)}
        canUpdate={selected ? canUpdateEvent(selected) : false} onOpenEdit={openEdit}
        onOpenNotify={() => setNotifyingEvent(true)} onOpenParticipantModal={setEditingParticipant}
        onNotice={onNotice} onError={onError} onRefresh={refresh}
      />
    </div>
  );
}
