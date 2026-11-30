"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FilterX, Lock, LockOpen, Pencil, Plus, Search, Tags, Trash2, X } from "lucide-react";
import { apiModel, ClubActivityType } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { useSession } from "@/hooks/useSession";
import { DataTable } from "@/components/shared/DataTable";
import { ModalShell } from "@/components/shared/Overlays";
import { Pagination } from "@/components/shared/Pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { RowAction, TableRowActions } from "@/components/shared/TableRowActions";
import { describeError } from "@/components/shared/ListPage";
import { Badge, CountBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";

type Draft = {
  code: string;
  name: string;
  description: string;
  allowMemberWalkInAttendance: boolean;
  sortOrder: string;
};

const EMPTY_DRAFT: Draft = {
  code: "",
  name: "",
  description: "",
  allowMemberWalkInAttendance: false,
  sortOrder: "",
};

export function ActivityTypesTab({
  clubId,
  onNotice,
  onError,
}: {
  clubId: string;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const session = useSession();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "ACTIVE" | "INACTIVE">("");
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(20);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ClubActivityType | null>(null);
  const [deleting, setDeleting] = useState<ClubActivityType | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);

  const canManage =
    session.canInClub("event.create", clubId) ||
    session.canInClub("event.update", clubId) ||
    session.canInClub("club.update", clubId);

  const query = useQuery({
    queryKey: qk.clubActivityTypes(clubId),
    queryFn: () => apiModel.clubActivityTypes(clubId),
    enabled: !!clubId,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: qk.clubActivityTypes(clubId) });
    queryClient.invalidateQueries({ queryKey: qk.clubEvents(clubId) });
  };

  const createMut = useMutation({
    mutationFn: () =>
      apiModel.createClubActivityType(clubId, {
        code: draft.code.trim() || undefined,
        name: draft.name.trim(),
        description: draft.description.trim() || undefined,
        allowMemberWalkInAttendance: draft.allowMemberWalkInAttendance,
        sortOrder: draft.sortOrder.trim() ? Number(draft.sortOrder) : undefined,
      }),
    onSuccess: (created) => {
      onNotice(`Đã thêm loại hoạt động "${created.name}".`);
      onError("");
      setCreating(false);
      setDraft(EMPTY_DRAFT);
      refresh();
    },
    onError: (e) => onError(describeError(e)),
  });

  const updateMut = useMutation({
    mutationFn: () =>
      apiModel.updateClubActivityType(clubId, editing!.id, {
        name: draft.name.trim(),
        description: draft.description.trim(),
        allowMemberWalkInAttendance: draft.allowMemberWalkInAttendance,
        sortOrder: draft.sortOrder.trim() ? Number(draft.sortOrder) : undefined,
      }),
    onSuccess: (updated) => {
      onNotice(`Đã cập nhật loại hoạt động "${updated.name}".`);
      onError("");
      setEditing(null);
      setDraft(EMPTY_DRAFT);
      refresh();
    },
    onError: (e) => onError(describeError(e)),
  });

  const toggleStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "ACTIVE" | "INACTIVE" }) =>
      apiModel.updateClubActivityType(clubId, id, { status }),
    onSuccess: (updated) => {
      onNotice(
        updated.status === "ACTIVE"
          ? `Đã kích hoạt loại hoạt động "${updated.name}".`
          : `Đã tạm ẩn loại hoạt động "${updated.name}" khỏi danh sách tạo sự kiện.`
      );
      onError("");
      refresh();
    },
    onError: (e) => onError(describeError(e)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiModel.deleteClubActivityType(clubId, id),
    onSuccess: () => {
      onNotice(`Đã xoá loại hoạt động "${deleting?.name ?? ""}".`);
      onError("");
      setDeleting(null);
      refresh();
    },
    onError: (e) => onError(describeError(e)),
  });

  const items = useMemo(() => query.data?.items ?? [], [query.data?.items]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  const paged = useMemo(() => filtered.slice(offset, offset + limit), [filtered, offset, limit]);
  const hasFilters = Boolean(search.trim() || statusFilter);

  const openCreate = () => {
    setEditing(null);
    setDraft({ ...EMPTY_DRAFT, sortOrder: String(items.length + 1) });
    setCreating(true);
  };

  const openEdit = (item: ClubActivityType) => {
    setCreating(false);
    setEditing(item);
    setDraft({
      code: item.code,
      name: item.name,
      description: item.description ?? "",
      allowMemberWalkInAttendance: item.allowMemberWalkInAttendance,
      sortOrder: String(item.sortOrder),
    });
  };

  const actionsFor = (item: ClubActivityType): RowAction[] => {
    if (!canManage) return [];
    return [
      { icon: <Pencil />, label: "Sửa thông tin", onClick: () => openEdit(item) },
      item.status === "ACTIVE"
        ? { icon: <Lock />, label: "Tạm ẩn", danger: true, onClick: () => toggleStatusMut.mutate({ id: item.id, status: "INACTIVE" }) }
        : { icon: <LockOpen />, label: "Kích hoạt lại", onClick: () => toggleStatusMut.mutate({ id: item.id, status: "ACTIVE" }) },
      ...(item.eventCount === 0 ? [{ icon: <Trash2 />, label: "Xoá loại hoạt động", danger: true, onClick: () => setDeleting(item) }] : []),
    ];
  };

  if (query.isPending) return <LoadingRows />;
  if (query.isError) return <ErrorState message={describeError(query.error)} onRetry={() => query.refetch()} />;

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="relative z-30 flex flex-wrap items-center justify-between gap-1.5 border-b border-border bg-white px-3 py-1.5 sm:px-4">
        <div className="flex flex-1 flex-wrap items-center gap-1.5">
          <div className="relative min-w-[180px] flex-1 sm:max-w-[260px]">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              maxLength={120}
              value={search}
              onChange={(e) => { setSearch(e.target.value); setOffset(0); }}
              placeholder="Tìm tên loại hoạt động, mã, mô tả…"
              className="h-8 pl-8 pr-7 text-xs"
            />
            {search && (
              <button
                type="button"
                aria-label="Xoá tìm kiếm"
                onClick={() => { setSearch(""); setOffset(0); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <Select
            aria-label="Lọc trạng thái loại hoạt động"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value as "" | "ACTIVE" | "INACTIVE"); setOffset(0); }}
            className="h-8 w-full text-xs sm:w-44"
          >
            <option value="">Mọi trạng thái ({items.length})</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="INACTIVE">Đang tạm ẩn</option>
          </Select>
          {hasFilters && (
            <Button variant="outline" size="sm" onClick={() => { setSearch(""); setStatusFilter(""); setOffset(0); }} className="h-8">
              <FilterX size={13} /> Xoá lọc
            </Button>
          )}
          <CountBadge>{filtered.length}/{items.length} loại</CountBadge>
        </div>

        {canManage && (
          <Button size="sm" onClick={openCreate} className="h-8 px-2.5 text-xs font-bold">
            <Plus size={14} /> Thêm loại hoạt động
          </Button>
        )}
      </div>

      {!items.length ? (
        <EmptyState
          icon={<Tags />}
          title="CLB chưa có danh mục loại hoạt động nào"
          description="Tạo danh sách các loại hoạt động (VD: Tập luyện định kỳ, Giải đấu, Workshop, Tình nguyện…) để chọn nhanh khi tạo sự kiện."
          actionLabel={canManage ? "Thêm loại hoạt động" : undefined}
          onAction={canManage ? openCreate : undefined}
        />
      ) : !filtered.length ? (
        <EmptyState
          icon={<Search />}
          title="Không tìm thấy loại hoạt động khớp bộ lọc"
          actionLabel="Xoá bộ lọc"
          onAction={() => { setSearch(""); setStatusFilter(""); setOffset(0); }}
        />
      ) : (
        <>
          <DataTable
            ariaLabel="Danh mục loại hoạt động câu lạc bộ"
            rows={paged}
            rowKey={(item) => item.id}
            onRowClick={canManage ? openEdit : undefined}
            columns={[
              {
                key: "idx",
                header: "STT",
                className: "w-12 text-center font-mono text-muted-foreground",
                render: (item) => <span>{offset + paged.indexOf(item) + 1}</span>,
              },
              {
                key: "name",
                header: "Loại hoạt động",
                className: "min-w-[230px]",
                sortValue: (item) => item.name,
                render: (item) => (
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-foreground">{item.name}</span>
                      <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                        {item.code}
                      </span>
                    </div>
                    {item.description && (
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{item.description}</p>
                    )}
                  </div>
                ),
              },
              {
                key: "walkIn",
                header: "Điểm danh nội bộ",
                className: "whitespace-nowrap",
                render: (item) =>
                  item.allowMemberWalkInAttendance ? (
                    <Badge tone="primary" dot={false}>Thành viên điểm danh tự do</Badge>
                  ) : (
                    <Badge tone="neutral" dot={false}>Cần đăng ký trước</Badge>
                  ),
              },
              {
                key: "events",
                header: "Sự kiện đã gắn",
                className: "whitespace-nowrap font-mono",
                sortValue: (item) => item.eventCount,
                render: (item) => <CountBadge>{item.eventCount} sự kiện</CountBadge>,
              },
              {
                key: "status",
                header: "Trạng thái",
                className: "whitespace-nowrap",
                sortValue: (item) => item.status,
                render: (item) => <StatusBadge status={item.status} />,
              },
              {
                key: "actions",
                header: "Thao tác",
                className: "text-right whitespace-nowrap",
                render: (item) => <TableRowActions actions={actionsFor(item)} />,
              },
            ]}
          />
          <Pagination offset={offset} limit={limit} total={filtered.length} onOffset={setOffset} onLimit={setLimit} />
        </>
      )}

      <ModalShell
        open={creating || !!editing}
        onClose={() => { setCreating(false); setEditing(null); }}
        title={editing ? "Cập nhật loại hoạt động" : "Thêm loại hoạt động mới"}
        icon={<Tags />}
        onSubmit={() => (editing ? updateMut.mutate() : createMut.mutate())}
        submitLabel={editing ? "Lưu thay đổi" : "Tạo loại hoạt động"}
        submitLoading={createMut.isPending || updateMut.isPending}
        submitDisabled={!draft.name.trim()}
      >
        <FormField label="Tên loại hoạt động" required>
          <Input maxLength={120} value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} placeholder="VD: Tập luyện định kỳ, Giải đấu giao hữu, Tình nguyện…" />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Mã nhận diện" hint={editing ? "Mã cố định sau khi tạo" : "Để trống sẽ tự tạo từ tên"}>
            <Input maxLength={64} value={draft.code} disabled={!!editing} onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value.toUpperCase() }))} placeholder="VD: TAP_LUYEN" className="font-mono text-xs uppercase" />
          </FormField>
          <FormField label="Thứ tự hiển thị">
            <Input type="number" min={0} max={9999} value={draft.sortOrder} onChange={(e) => setDraft((d) => ({ ...d, sortOrder: e.target.value }))} placeholder="1" />
          </FormField>
        </div>
        <FormField label="Mô tả ngắn">
          <Textarea rows={3} maxLength={500} value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} placeholder="Mô tả ngắn gọn mục đích của loại hoạt động này trong CLB…" />
        </FormField>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-secondary/40 p-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={draft.allowMemberWalkInAttendance} onChange={(e) => setDraft((d) => ({ ...d, allowMemberWalkInAttendance: e.target.checked }))} />
          <div className="text-xs leading-relaxed">
            <p className="font-semibold text-foreground">Cho thành viên CLB điểm danh / quét QR không cần đăng ký trước</p>
            <p className="text-muted-foreground">Phù hợp cho lịch sinh hoạt nội bộ, họp ban hoặc buổi tập luyện định kỳ.</p>
          </div>
        </label>
      </ModalShell>

      <ModalShell
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Xoá loại hoạt động"
        icon={<Trash2 />}
        onSubmit={() => deleting && deleteMut.mutate(deleting.id)}
        submitLabel="Xác nhận xoá"
        submitDanger
        submitLoading={deleteMut.isPending}
      >
        <p className="text-sm text-foreground">
          Bạn có chắc muốn xoá loại hoạt động <strong>{deleting?.name}</strong>? Thao tác này không thể hoàn tác.
        </p>
      </ModalShell>
    </div>
  );
}
