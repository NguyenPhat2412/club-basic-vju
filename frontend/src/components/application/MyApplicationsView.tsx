"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { ClipboardList, Eye, FilterX, Paperclip, Search, Send, X, XCircle } from "lucide-react";
import { apiModel, Application, ApplicationSummary } from "@/lib/api";
import { DataTable } from "@/components/shared/DataTable";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { Pagination } from "@/components/shared/Pagination";
import { EmptyState, ErrorState, LoadingRows, Notice } from "@/components/shared/States";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { describeError, ListPage } from "@/components/shared/ListPage";
import { Badge, CountBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select } from "@/components/ui/input";
import { formatDay, validateApplicationFile } from "@/lib/utils";
import { inferApplicantCategory } from "@/forms/application/application-form";
import { MyApplicationOverlays } from "./MyApplicationOverlays";
import { UpcomingInterviewsBanner } from "./UpcomingInterviewsBanner";

const LIMIT = 20;

export function MyApplicationsView() {
  return (
    <Suspense fallback={<LoadingRows />}>
      <MyApplicationsContent />
    </Suspense>
  );
}

function MyApplicationsContent() {
  const searchParams = useSearchParams();
  const urlAppId = searchParams.get("applicationId");
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState("");
  const [clubFilter, setClubFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const [manualSelectedId, setManualSelectedId] = useState<string | null>(null);
  const [dismissedUrlId, setDismissedUrlId] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState<ApplicationSummary | null>(null);
  const [editing, setEditing] = useState<Application | null>(null);
  const [notice, setNotice] = useState("");

  const selectedId = manualSelectedId ?? (urlAppId && urlAppId !== dismissedUrlId ? urlAppId : null);

  const openDrawer = (id: string) => setManualSelectedId(id);
  const closeDrawer = () => {
    setManualSelectedId(null);
    if (urlAppId) setDismissedUrlId(urlAppId);
  };

  const [limit, setLimit] = useState(LIMIT);
  const list = useQuery({
    queryKey: qk.myApplications(statusFilter, clubFilter, offset, limit),
    queryFn: () =>
      apiModel.myApplications({
        status: statusFilter || undefined,
        clubId: clubFilter || undefined,
        offset,
        limit,
      }),
    placeholderData: keepPreviousData,
  });

  const clubsCatalog = useQuery({
    queryKey: qk.publicClubs("filter-options"),
    queryFn: () => apiModel.publicClubs("", "", 0, 100),
    staleTime: 60_000,
  });

  const clubOptions = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>();
    for (const c of clubsCatalog.data?.items ?? []) {
      map.set(c.id, { id: c.id, code: c.code, name: c.name });
    }
    for (const a of list.data?.items ?? []) {
      if (!map.has(a.clubId)) {
        map.set(a.clubId, { id: a.clubId, code: a.clubCode, name: a.clubName });
      }
    }
    return Array.from(map.values());
  }, [clubsCatalog.data, list.data]);

  const detail = useQuery({
    queryKey: qk.myApplications("detail", selectedId),
    queryFn: () => apiModel.application(selectedId!),
    enabled: !!selectedId,
  });

  const activeClubId = detail.data?.clubId || editing?.clubId;
  const clubForm = useQuery({
    queryKey: qk.clubApplicationForm(activeClubId),
    queryFn: () => apiModel.clubApplicationForm(activeClubId!),
    enabled: !!activeClubId,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: qk.myApplications() });
    queryClient.invalidateQueries({ queryKey: qk.dashboard("my-applications") });
  };

  const cancel = useMutation({
    mutationFn: (id: string) => apiModel.cancelApplication(id),
    onSuccess: (app) => {
      setNotice(`Đã huỷ đơn đăng ký vào ${app.clubName}. Lịch sử đơn được lưu ở trạng thái Đã rút.`);
      setConfirmingCancel(null);
      refreshAll();
    },
  });

  const update = useMutation({
    mutationFn: (app: Application) =>
      apiModel.updateMyApplication(app.id, {
        preferredDepartmentId: app.preferredDepartmentId || undefined,
        secondaryDepartmentId: app.secondaryDepartmentId || undefined,
        applicantPhone: app.applicantPhone ?? "",
        facultyMajor: app.facultyMajor ?? "",
        academicYear: app.academicYear ?? "",
        gpa: app.gpa ?? "",
        socialPortfolioUrl: app.socialPortfolioUrl ?? "",
        selfIntroduction: app.selfIntroduction ?? "",
        skillsExperience: app.skillsExperience ?? "",
        availability: app.availability ?? "",
        message: app.message,
        customAnswers: app.customAnswers ?? {},
      }),
    onSuccess: (app) => {
      setNotice(`Đã cập nhật thông tin đơn đăng ký vào ${app.clubName}.`);
      setEditing(null);
      refreshAll();
    },
  });

  const uploadFile = useMutation({
    mutationFn: async ({ appId, files }: { appId: string; files: File[] }) => {
      for (const file of files) {
        const err = validateApplicationFile(file);
        if (err) throw new Error(err);
      }
      for (const file of files) {
        await apiModel.uploadApplicationFile(appId, file, inferApplicantCategory(file.name));
      }
    },
    onSuccess: () => {
      setNotice("Đã tải lên tệp đính kèm.");
      refreshAll();
    },
  });

  const deleteFile = useMutation({
    mutationFn: ({ appId, fileId }: { appId: string; fileId: string }) =>
      apiModel.deleteApplicationFile(appId, fileId),
    onSuccess: () => {
      setNotice("Đã xoá tệp đính kèm.");
      refreshAll();
    },
  });

  const [search, setSearch] = useState("");
  const openEdit = (app: Application) => {
    setEditing({ ...app, customAnswers: { ...(app.customAnswers ?? {}) } });
    update.reset();
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (list.data?.items ?? []).filter((a) => {
      if (!q) return true;
      return (
        a.clubName.toLowerCase().includes(q) ||
        a.clubCode.toLowerCase().includes(q) ||
        (a.preferredDepartmentName ?? "").toLowerCase().includes(q) ||
        (a.facultyMajor ?? "").toLowerCase().includes(q)
      );
    });
  }, [list.data?.items, search]);

  const hasFilter = statusFilter !== "" || clubFilter !== "" || search.trim() !== "";
  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setClubFilter("");
    setOffset(0);
  };

  const err = cancel.error || uploadFile.error || deleteFile.error;

  return (
    <ListPage title="Đơn đăng ký của tôi">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border bg-white px-3 py-1.5 sm:px-4">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:w-auto sm:flex-1">
          <div className="relative w-full min-w-0 sm:min-w-[170px] sm:max-w-[240px] sm:flex-1">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm tên CLB, mã CLB, ban…" className="h-8 pl-8 pr-7 text-xs" />
            {search && (
              <button type="button" aria-label="Xoá tìm kiếm" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X size={13} />
              </button>
            )}
          </div>
          <FilterPopover activeCount={[clubFilter, statusFilter].filter(Boolean).length} onClear={clearFilters} title="Lọc đơn đăng ký">
            <FormField label="Câu lạc bộ" hideIndicator>
              <Select aria-label="Lọc theo câu lạc bộ" value={clubFilter} onChange={(e) => { setClubFilter(e.target.value); setOffset(0); }} className="h-8 text-xs">
                <option value="">Tất cả câu lạc bộ</option>
                {clubOptions.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Trạng thái đơn" hideIndicator>
              <Select aria-label="Lọc theo trạng thái đơn" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setOffset(0); }} className="h-8 text-xs">
                <option value="">Tất cả trạng thái</option>
                <option value="PENDING">PENDING — Chờ duyệt</option>
                <option value="APPROVED">APPROVED — Đã duyệt</option>
                <option value="REJECTED">REJECTED — Đã từ chối</option>
                <option value="CANCELLED">CANCELLED — Đã rút</option>
              </Select>
            </FormField>
          </FilterPopover>
          {hasFilter && (
            <Button variant="outline" size="sm" className="h-8" onClick={clearFilters}>
              <FilterX size={13} /> Xoá lọc
            </Button>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <CountBadge>{list.data?.total ?? 0} đơn</CountBadge>
          <Link
            href="/clubs"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <Send size={13} /> Điền đơn ứng tuyển
          </Link>
        </div>
      </div>
      {notice && <Notice tone="success">{notice}</Notice>}
      {err && <Notice tone="error">{describeError(err)}</Notice>}
      <UpcomingInterviewsBanner
        applications={list.data?.items ?? []}
        onSelectApplication={openDrawer}
      />

      {list.isPending ? (
        <LoadingRows />
      ) : list.isError ? (
        <ErrorState message={describeError(list.error)} onRetry={() => list.refetch()} />
      ) : !filteredItems.length ? (
        <EmptyState
          icon={<ClipboardList />}
          title={hasFilter ? "Không có đơn đăng ký khớp bộ lọc" : "Bạn chưa gửi đơn nào"}
          description={
            hasFilter
              ? "Hãy xoá bộ lọc trạng thái, câu lạc bộ hoặc từ khoá để xem toàn bộ lịch sử đơn đăng ký."
              : "Vào Khám phá CLB để chọn câu lạc bộ phù hợp và điền biểu mẫu ứng tuyển."
          }
          actionLabel={hasFilter ? "Xoá bộ lọc" : undefined}
          onAction={hasFilter ? clearFilters : undefined}
        />
      ) : (
        <>
          <DataTable
            ariaLabel="Đơn đăng ký"
            minWidth="min-w-[820px]"
            rows={filteredItems}
            rowKey={(a) => a.id}
            onRowClick={(a) => openDrawer(a.id)}
            columns={[
              { key: "date", header: "Ngày gửi", sortValue: (a) => a.createdAt, render: (a) => <span className="font-mono font-bold text-primary">{formatDay(a.createdAt)}</span> },
              {
                key: "club",
                header: "Câu lạc bộ",
                sortValue: (a) => a.clubName,
                render: (a) => (
                  <div>
                    <p className="font-bold">{a.clubName}</p>
                    <code className="font-mono text-[10.5px] font-bold text-primary">{a.clubCode}</code>
                  </div>
                ),
              },
              {
                key: "dept",
                header: "Ban nguyện vọng",
                sortValue: (a) => a.preferredDepartmentName ?? "",
                render: (a) => a.preferredDepartmentName ? <Badge tone="primary" dot={false}>{a.preferredDepartmentName}</Badge> : <span className="text-muted-foreground">—</span>,
              },
              {
                key: "major",
                header: "Ngành / Khóa",
                render: (a) => (
                  <span className="text-xs text-muted-foreground">
                    {[a.facultyMajor, a.academicYear].filter(Boolean).join(" · ") || "—"}
                  </span>
                ),
              },
              {
                key: "files",
                header: "Đính kèm",
                sortValue: (a) => a.attachmentCount ?? 0,
                render: (a) =>
                  a.attachmentCount ? (
                    <Badge tone="neutral" dot={false}>
                      <Paperclip size={11} /> {a.attachmentCount} tệp
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  ),
              },
              { key: "status", header: "Trạng thái", sortValue: (a) => a.status, render: (a) => <StatusBadge status={a.status} /> },
              {
                key: "processed",
                header: "Xét duyệt / Huỷ",
                sortValue: (a) => a.reviewedAt || a.cancelledAt || "",
                render: (a) => (
                  <span className="font-mono text-xs">
                    {a.reviewedAt ? formatDay(a.reviewedAt) : a.cancelledAt ? formatDay(a.cancelledAt) : "—"}
                  </span>
                ),
              },
              {
                key: "actions",
                header: "Thao tác",
                className: "text-right",
                render: (a) => (
                  <TableRowActions
                    actions={[
                      { icon: <Eye />, label: "Xem chi tiết", onClick: () => openDrawer(a.id) },
                      ...(a.status === "PENDING"
                        ? [
                            {
                              icon: <XCircle />,
                              label: "Huỷ đơn",
                              danger: true,
                              onClick: () => {
                                cancel.reset();
                                setConfirmingCancel(a);
                              },
                              disabled: cancel.isPending,
                            },
                          ]
                        : []),
                    ]}
                  />
                ),
              },
            ]}
          />
          <Pagination offset={offset} limit={limit} total={list.data.total} onOffset={setOffset} onLimit={setLimit} />
        </>
      )}

      <MyApplicationOverlays
        selectedId={selectedId}
        closeDrawer={closeDrawer}
        detailData={detail.data}
        detailPending={detail.isPending}
        detailError={detail.isError ? detail.error : null}
        onRetryDetail={() => detail.refetch()}
        clubForm={clubForm.data}
        openEdit={openEdit}
        confirmingCancel={confirmingCancel}
        setConfirmingCancel={setConfirmingCancel}
        cancelPending={cancel.isPending}
        cancelError={cancel.isError ? cancel.error : null}
        onConfirmCancel={(id) => cancel.mutate(id)}
        onResetCancel={() => cancel.reset()}
        uploadPending={uploadFile.isPending}
        onUploadFiles={(appId, files) => uploadFile.mutate({ appId, files })}
        deletePending={deleteFile.isPending}
        onDeleteFile={(appId, file) => deleteFile.mutate({ appId, fileId: file.id })}
        editing={editing}
        setEditing={setEditing}
        updatePending={update.isPending}
        updateError={update.isError ? update.error : null}
        onSaveEdit={(app) => update.mutate(app)}
      />
    </ListPage>
  );
}
