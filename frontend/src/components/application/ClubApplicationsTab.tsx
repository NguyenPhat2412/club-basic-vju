"use client";

import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { Check, ClipboardList, Eye, Paperclip, Pencil, ShieldCheck, X } from "lucide-react";
import { apiModel, Application, Department } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { useUserNames } from "@/hooks/user/useUsers";
import { DataTable } from "@/components/shared/DataTable";
import { Pagination } from "@/components/shared/Pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { TableRowActions, UserIdentityCell } from "@/components/shared/TableRowActions";
import { describeError } from "@/components/shared/ListPage";
import { Badge } from "@/components/ui/badge";
import { formatDay } from "@/lib/utils";
import { AppManageDraft, EMPTY_APP_DRAFT, endOfDayExclusiveIso, startOfDayIso, toAppManageDraft } from "@/forms/application/application-form";
import { ReviewApplicationModal, UpsertApplicationModal } from "@/components/application/ApplicationManagementModals";
import { ApplicationDetailDrawer, ClubApplicationsFilterBar } from "@/components/application/ApplicationDetailDrawer";
import { ApplicationKanbanBoard } from "@/components/application/ApplicationKanbanBoard";
import { ApplicationStatusWithRsvp, BatchInterviewToolbar } from "@/components/application/BatchInterviewToolbar";
import { exportClubApplicationsReport } from "@/utils/export/club-reports";

const LIMIT = 20;

export function ApplicationsTab({
  clubId,
  clubName,
  activeDepartments,
  onNotice,
  onError,
  onRefreshMembers,
}: {
  clubId: string;
  clubName?: string;
  activeDepartments: Department[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
  onRefreshMembers: () => void;
}) {
  const session = useSession();
  const queryClient = useQueryClient();
  const canViewUsers = session.can("user.view");
  const nameOf = useUserNames(canViewUsers);

  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [search, setSearch] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(LIMIT);

  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [review, setReview] = useState<{ app: Application; approve: boolean } | null>(null);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingApp, setEditingApp] = useState<Application | null>(null);
  const [draft, setDraft] = useState<AppManageDraft>(EMPTY_APP_DRAFT);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const canViewList = session.canInClub("application.view", clubId);
  const canViewDetail =
    session.canInClub("application.view_detail", clubId) ||
    session.canInClub("application.review", clubId);
  const canCreateForClub = session.canInClub("application.create", clubId) && canViewUsers;
  const canManageForms = session.canInClub("application.manage_form", clubId) || session.canInClub("application.review", clubId);
  const canReview = session.canInClub("application.review", clubId);
  const canApprove =
    session.canInClub("application.approve", clubId) || canReview;
  const canReject =
    session.canInClub("application.reject", clubId) || canReview;
  const canUpdate =
    session.canInClub("application.update", clubId) || canReview;

  const apps = useQuery({
    queryKey: qk.clubApplications(clubId, statusFilter, search, createdFrom, createdTo, offset, limit),
    queryFn: () =>
      apiModel.clubApplications(clubId, {
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        createdFrom: startOfDayIso(createdFrom),
        createdTo: endOfDayExclusiveIso(createdTo),
        offset,
        limit,
      }),
    placeholderData: keepPreviousData,
    enabled: !!clubId && canViewList,
  });

  const activeFormQuery = useQuery({
    queryKey: qk.clubApplicationForm(clubId),
    queryFn: () => apiModel.clubApplicationForm(clubId),
    enabled: !!clubId,
  });

  const refreshApps = () => {
    queryClient.invalidateQueries({ queryKey: qk.clubApplications(clubId) });
    if (selectedAppId) {
      queryClient.invalidateQueries({ queryKey: qk.clubApplicationDetail(clubId, selectedAppId) });
    }
  };

  const applicant = (a: Application) => {
    const user = nameOf(a.applicantId);
    const sub =
      [a.applicantStudentCode ?? user?.studentCode, a.applicantEmail ?? user?.email]
        .filter(Boolean)
        .join(" · ") || a.applicantId.slice(0, 8);
    return <UserIdentityCell name={a.applicantName ?? user?.fullName} subtitle={sub} avatarUrl={a.applicantAvatarUrl ?? user?.avatarUrl} />;
  };

  const openCreateApp = () => {
    setEditingApp(null);
    setDraft({
      ...EMPTY_APP_DRAFT,
      applicantId: session.user?.id || "",
      preferredDepartmentId: activeDepartments[0]?.id || "",
    });
    setModalMode("create");
  };

  const openEditApp = (app: Application) => {
    setEditingApp(app);
    setDraft(toAppManageDraft(app));
    setModalMode("edit");
  };

  const hasFilters = search.trim() !== "" || statusFilter !== "" || createdFrom !== "" || createdTo !== "";
  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setCreatedFrom("");
    setCreatedTo("");
    setOffset(0);
  };

  return (
    <div className="flex flex-1 flex-col">
      <ClubApplicationsFilterBar
        search={search}
        onSearchChange={(v) => { setSearch(v); setOffset(0); }}
        createdFrom={createdFrom}
        onCreatedFromChange={(v) => { setCreatedFrom(v); setOffset(0); }}
        createdTo={createdTo}
        onCreatedToChange={(v) => { setCreatedTo(v); setOffset(0); }}
        statusFilter={statusFilter}
        onStatusFilterChange={(v) => { setStatusFilter(v); setOffset(0); }}
        hasFilters={hasFilters}
        onClearFilters={clearFilters}
        canCreateForClub={canCreateForClub}
        manageFormsHref={canManageForms ? `/management?tab=forms&clubId=${clubId}` : undefined}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onExport={
          canViewList && Boolean(apps.data?.total)
            ? (mode) =>
                exportClubApplicationsReport({
                  mode, clubId, clubName, statusFilter, search,
                  createdFromIso: startOfDayIso(createdFrom),
                  createdToIso: endOfDayExclusiveIso(createdTo),
                  lookupUser: nameOf,
                })
            : undefined
        }
        onCreateApp={openCreateApp}
      />

      {!canViewList ? (
        <EmptyState
          icon={<ShieldCheck />}
          title="Bạn chưa có quyền xem hàng đợi đơn đăng ký"
          description="Cần quyền application.view tại CLB để tra cứu danh sách đơn ứng tuyển."
          actionLabel={canCreateForClub ? "Tạo hồ sơ đơn" : undefined}
          onAction={canCreateForClub ? openCreateApp : undefined}
        />
      ) : apps.isPending ? (
        <LoadingRows />
      ) : apps.isError ? (
        <ErrorState message={describeError(apps.error)} onRetry={() => apps.refetch()} />
      ) : !apps.data.items.length ? (
        <EmptyState
          icon={<ClipboardList />}
          title={hasFilters ? "Không có đơn đăng ký khớp bộ lọc" : "Chưa có đơn đăng ký nào"}
          description={
            hasFilters
              ? "Hãy điều chỉnh khoảng ngày, trạng thái hoặc từ khoá tìm kiếm."
              : "Bạn có thể đợi ứng viên nộp đơn qua trang Khám phá CLB hoặc tạo hồ sơ đơn hộ ứng viên."
          }
          actionLabel={hasFilters ? "Xoá bộ lọc" : canCreateForClub ? "Tạo hồ sơ đơn" : undefined}
          onAction={hasFilters ? clearFilters : canCreateForClub ? openCreateApp : undefined}
        />
      ) : viewMode === "kanban" ? (
        <ApplicationKanbanBoard
          applications={apps.data.items}
          canViewDetail={canViewDetail}
          canApprove={canApprove}
          canReject={canReject}
          onView={(a) => setSelectedAppId(a.id)}
          onReview={(app, approve) => setReview({ app, approve })}
          resolveApplicant={(a) => {
            const user = nameOf(a.applicantId);
            return {
              name: a.applicantName ?? user?.fullName ?? "Ứng viên",
              subtitle: [a.applicantStudentCode ?? user?.studentCode, a.applicantEmail ?? user?.email].filter(Boolean).join(" · ") || a.applicantId.slice(0, 8),
            };
          }}
        />
      ) : (
        <>
          {canReview && (
            <BatchInterviewToolbar
              clubId={clubId}
              selectedApps={apps.data.items.filter((a) => selectedIds.includes(a.id))}
              onClear={() => setSelectedIds([])}
              onScheduled={(count) => { onNotice(`Đã hẹn lịch phỏng vấn & gửi email cho ${count} ứng viên.`); refreshApps(); }}
            />
          )}
          <DataTable
            ariaLabel="Đơn đăng ký"
            rows={apps.data.items}
            rowKey={(a) => a.id}
            onRowClick={canViewDetail ? (a) => setSelectedAppId(a.id) : undefined}
            columns={[
              ...(canReview ? [{
                key: "select", header: "", className: "w-8",
                render: (a: Application) => a.status === "PENDING" ? (
                  <input type="checkbox" aria-label={`Chọn đơn của ${a.applicantName ?? a.id}`} checked={selectedIds.includes(a.id)} onClick={(e) => e.stopPropagation()} onChange={(e) => setSelectedIds((p) => e.target.checked ? [...p, a.id] : p.filter((id) => id !== a.id))} className="size-3.5 accent-primary" />
                ) : null,
              }] : []),
              {
                key: "date",
                header: "Ngày gửi",
                className: "whitespace-nowrap",
                sortValue: (a) => a.createdAt,
                render: (a) => <span className="font-mono font-bold text-primary">{formatDay(a.createdAt)}</span>,
              },
              { key: "applicant", header: "Người nộp", className: "max-w-[180px]", sortValue: (a) => a.applicantId, render: (a) => applicant(a) },
              {
                key: "dept",
                header: "Ban nguyện vọng",
                className: "max-w-[130px]",
                sortValue: (a) => a.preferredDepartmentName ?? "",
                render: (a) =>
                  a.preferredDepartmentName ? (
                    <Badge tone="primary" dot={false}>
                      <span className="max-w-[110px] truncate">{a.preferredDepartmentName}</span>
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  ),
              },
              {
                key: "major",
                header: "Ngành / Khóa / SĐT",
                className: "max-w-[140px]",
                sortValue: (a) => a.facultyMajor ?? "",
                render: (a) => (
                  <div className="min-w-0 text-xs">
                    <p className="truncate font-semibold" title={[a.facultyMajor, a.academicYear].filter(Boolean).join(" · ")}>
                      {[a.facultyMajor, a.academicYear].filter(Boolean).join(" · ") || "—"}
                    </p>
                    {a.applicantPhone && (
                      <p className="truncate font-mono text-[11px] text-muted-foreground">{a.applicantPhone}</p>
                    )}
                  </div>
                ),
              },
              {
                key: "files",
                header: "Tệp",
                className: "whitespace-nowrap",
                sortValue: (a) => a.attachments?.length ?? 0,
                render: (a) =>
                  a.attachments && a.attachments.length > 0 ? (
                    <Badge tone="neutral" dot={false}>
                      <Paperclip size={11} /> {a.attachments.length}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  ),
              },
              {
                key: "message",
                header: "Lý do ứng tuyển",
                className: "max-w-[120px]",
                render: (a) => <p className="truncate text-muted-foreground" title={a.message}>{a.message}</p>,
              },
              { key: "status", header: "Trạng thái", className: "whitespace-nowrap", sortValue: (a) => a.status, render: (a) => <ApplicationStatusWithRsvp application={a} /> },
              {
                key: "actions",
                header: "Thao tác",
                className: "text-right",
                render: (a) => (
                  <TableRowActions
                    actions={[
                      ...(canViewDetail ? [{ icon: <Eye />, label: "Xem chi tiết & tệp", onClick: () => setSelectedAppId(a.id) }] : []),
                      ...(canUpdate ? [{ icon: <Pencil />, label: "Chỉnh sửa hồ sơ & ghi chú", onClick: () => openEditApp(a) }] : []),
                      ...(a.status === "PENDING" && canApprove ? [{ icon: <Check />, label: "Duyệt đơn", onClick: () => setReview({ app: a, approve: true }) }] : []),
                      ...(a.status === "PENDING" && canReject ? [{ icon: <X />, label: "Từ chối đơn", danger: true, onClick: () => setReview({ app: a, approve: false }) }] : []),
                    ]}
                  />
                ),
              },
            ]}
          />
          <Pagination offset={offset} limit={limit} total={apps.data.total} onOffset={setOffset} onLimit={setLimit} />
        </>
      )}

      <ReviewApplicationModal
        key={review?.app.id ?? "none"}
        clubId={clubId}
        review={review}
        onClose={() => setReview(null)}
        activeDepartments={activeDepartments}
        onSuccess={(approve, reviewDeptId) => {
          onNotice(
            approve
              ? `Đã duyệt đơn, thêm thành viên CLB${reviewDeptId ? " và phân vào Ban" : ""}.`
              : "Đã từ chối đơn đăng ký."
          );
          onError("");
          refreshApps();
          onRefreshMembers();
        }}
        onError={onError}
      />

      <UpsertApplicationModal
        clubId={clubId}
        modalMode={modalMode}
        editingApp={editingApp}
        draft={draft}
        setDraft={setDraft}
        activeDepartments={activeDepartments}
        activeForm={activeFormQuery.data}
        canViewDetail={canViewDetail}
        onClose={() => {
          setModalMode(null);
          setEditingApp(null);
        }}
        onSaved={(mode) => {
          onNotice(
            mode === "edit"
              ? "Đã cập nhật hồ sơ đơn đăng ký & ghi chú xét duyệt."
              : "Đã tạo hồ sơ đơn đăng ký mới."
          );
          onError("");
          refreshApps();
          onRefreshMembers();
        }}
        onFileDeleted={(updated) => {
          onNotice("Đã xoá tệp đính kèm khỏi đơn đăng ký.");
          onError("");
          if (editingApp?.id === updated.id) setEditingApp(updated);
          refreshApps();
        }}
        onError={onError}
      />

      <ApplicationDetailDrawer
        clubId={clubId}
        clubName={clubName}
        selectedAppId={selectedAppId}
        onClose={() => setSelectedAppId(null)}
        canViewDetail={canViewDetail}
        canUpdate={canUpdate}
        canReview={canReview}
        canApprove={canApprove}
        canReject={canReject}
        activeForm={activeFormQuery.data}
        renderApplicant={applicant}
        onOpenEdit={openEditApp}
        onOpenReview={(app, approve) => {
          setSelectedAppId(null);
          setReview({ app, approve });
        }}
        onFilesChanged={(updated, msg) => {
          onNotice(msg);
          onError("");
          if (editingApp?.id === updated.id) setEditingApp(updated);
          refreshApps();
        }}
        onError={onError}
      />
    </div>
  );
}
export { ApplicationsTab as ClubApplicationsTab };
