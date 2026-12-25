"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookUser, Pencil, Search, Trash2, Upload } from "lucide-react";
import { apiModel } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { BreadcrumbToolbar } from "@/components/shared/BreadcrumbToolbar";
import { DataTable } from "@/components/shared/DataTable";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { describeError } from "@/components/shared/ListPage";
import { ModalShell } from "@/components/shared/Overlays";
import { Pagination } from "@/components/shared/Pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { UnionMemberEditModal } from "@/components/union/UnionMemberEditModal";
import { UnionMembersImportModal } from "@/components/union/UnionMembersImportModal";
import { Badge, CountBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { UNION_BOOK_LABELS } from "@/forms/club/union-member-csv";
import type { UnionMember } from "@/types/union/union-member.types";

const NO_FILTERS = { search: "", cohort: "", branch: "", bookStatus: "" };

export function UnionMembersTab({ canEdit, onNotice }: { canEdit: boolean; onNotice: (text: string) => void }) {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(20);
  const [editing, setEditing] = useState<UnionMember | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState<UnionMember | null>(null);

  const query = useQuery({
    queryKey: qk.unionMembers(filters, offset, limit),
    queryFn: () => apiModel.unionMembers({ ...filters, offset, limit }),
    placeholderData: keepPreviousData,
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: qk.unionMembers() });
    void queryClient.invalidateQueries({ queryKey: qk.myUnionMember() });
  };
  const remove = useMutation({
    mutationFn: (member: UnionMember) => apiModel.deleteUnionMember(member.id),
    onSuccess: (_, member) => {
      onNotice(`Đã xoá ${member.fullName} khỏi Sổ Đoàn viên.`);
      setDeleting(null);
      setOffset(0);
      refresh();
    },
  });

  const setFilter = (patch: Partial<typeof NO_FILTERS>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setOffset(0);
  };
  const activeFilters = [filters.cohort, filters.branch, filters.bookStatus].filter(Boolean).length;
  const data = query.data;

  return (
    <>
      <BreadcrumbToolbar
        crumbs={[{ label: "Sổ Đoàn viên" }]}
        titleBadge={data && <CountBadge>{data.total}</CountBadge>}
        search={{ value: filters.search, onChange: (search) => setFilter({ search }), placeholder: "Tìm họ tên, MSSV…" }}
        extraActions={
          <>
            <FilterPopover activeCount={activeFilters} onClear={() => setFilter({ cohort: "", branch: "", bookStatus: "" })}>
              <Select aria-label="Khóa" value={filters.cohort} onChange={(e) => setFilter({ cohort: e.target.value })}>
                <option value="">Tất cả khóa</option>
                {data?.cohorts.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
              <Select aria-label="Chi đoàn" value={filters.branch} onChange={(e) => setFilter({ branch: e.target.value })}>
                <option value="">Tất cả chi đoàn</option>
                {data?.branches.map((b) => <option key={b} value={b}>{b}</option>)}
              </Select>
              <Select aria-label="Tình trạng sổ" value={filters.bookStatus} onChange={(e) => setFilter({ bookStatus: e.target.value })}>
                <option value="">Mọi tình trạng sổ</option>
                {Object.entries(UNION_BOOK_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </FilterPopover>
            {canEdit && (
              <Button size="sm" variant="outline" onClick={() => setImporting(true)}>
                <Upload size={14} /> Nhập CSV
              </Button>
            )}
          </>
        }
        addLabel="Thêm đoàn viên"
        onAdd={canEdit ? () => setEditing("new") : undefined}
      />

      {query.isPending ? (
        <LoadingRows />
      ) : query.isError ? (
        <ErrorState message={describeError(query.error)} onRetry={() => query.refetch()} />
      ) : !data?.items.length ? (
        filters.search || activeFilters ? (
          <EmptyState icon={<Search />} title="Không có đoàn viên khớp bộ lọc" actionLabel="Xoá bộ lọc" onAction={() => setFilter(NO_FILTERS)} />
        ) : (
          <EmptyState
            icon={<BookUser />}
            title="Sổ Đoàn viên chưa có ai"
            actionLabel={canEdit ? "Nhập CSV" : undefined}
            onAction={canEdit ? () => setImporting(true) : undefined}
          />
        )
      ) : (
        <>
          <DataTable
            ariaLabel="Sổ Đoàn viên"
            rows={data.items}
            rowKey={(m) => m.id}
            onRowClick={canEdit ? setEditing : undefined}
            columns={[
              { key: "code", header: "MSSV", className: "font-mono", render: (m) => <span data-no-i18n="true">{m.studentCode}</span> },
              { key: "name", header: "Họ tên", render: (m) => <span className="font-semibold" data-no-i18n="true">{m.fullName}</span> },
              { key: "cohort", header: "Khóa", render: (m) => <span data-no-i18n="true">{m.cohort}</span> },
              { key: "branch", header: "Chi đoàn", render: (m) => <span data-no-i18n="true">{m.branch}</span> },
              {
                key: "status",
                header: "Tình trạng sổ",
                render: (m) => <Badge tone={m.bookStatus === "SUBMITTED" ? "success" : m.bookStatus === "NOT_SUBMITTED" ? "pending" : "neutral"}>{UNION_BOOK_LABELS[m.bookStatus]}</Badge>,
              },
              ...(canEdit
                ? [{
                    key: "actions",
                    header: "",
                    render: (m: UnionMember) => (
                      <TableRowActions
                        actions={[
                          { icon: <Pencil />, label: "Sửa thông tin", onClick: () => setEditing(m) },
                          { icon: <Trash2 />, label: "Xoá khỏi sổ", danger: true, onClick: () => { remove.reset(); setDeleting(m); } },
                        ]}
                      />
                    ),
                  }]
                : []),
            ]}
          />
          <Pagination offset={offset} limit={limit} total={data.total} onOffset={setOffset} onLimit={(next) => { setLimit(next); setOffset(0); }} />
        </>
      )}

      {editing && (
        <UnionMemberEditModal
          member={editing === "new" ? null : editing}
          cohorts={data?.cohorts ?? []}
          branches={data?.branches ?? []}
          onClose={() => setEditing(null)}
          onSaved={(name) => {
            onNotice(`Đã lưu ${name} vào Sổ Đoàn viên.`);
            setEditing(null);
            refresh();
          }}
        />
      )}
      {importing && <UnionMembersImportModal onClose={() => setImporting(false)} onImported={refresh} />}
      <ModalShell
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Xoá khỏi Sổ Đoàn viên"
        size="sm"
        onSubmit={() => deleting && remove.mutate(deleting)}
        submitLabel="Xoá khỏi sổ"
        submitDanger
        submitLoading={remove.isPending}
      >
        <p className="text-sm">
          Xoá <b data-no-i18n="true">{deleting?.fullName}</b> (<span className="font-mono">{deleting?.studentCode}</span>)? Không thể hoàn tác.
        </p>
        {remove.isError && <p role="alert" className="text-xs text-destructive">{describeError(remove.error)}</p>}
      </ModalShell>
    </>
  );
}
