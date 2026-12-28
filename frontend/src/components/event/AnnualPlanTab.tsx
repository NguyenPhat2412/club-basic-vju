"use client";

import { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Plus, Search, Upload } from "lucide-react";
import { apiModel, ClubEvent, Department } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { useCanApproveEvents } from "@/hooks/useCanApproveEvents";
import { useSession } from "@/hooks/useSession";
import { eventDepartmentScope } from "@/utils/event/event-departments";
import { Pagination } from "@/components/shared/Pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { describeError } from "@/components/shared/ListPage";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import {
  EMPTY_EVENT_FORM,
  EventFormValues,
  toEventFormValues,
} from "@/forms/event/event-form";
import { UpsertEventModal } from "@/components/event/EventManagementModals";
import { AnnualPlanImportModal } from "@/components/event/AnnualPlanImportModal";
import { AnnualPlanTable } from "@/components/event/AnnualPlanTable";
import { buildAnnualPlanCsv } from "@/utils/annual-plan-csv";
import { isYouthUnionCode } from "@/lib/club/youth-union";
import { currentAcademicYear } from "@/utils/export/training-points-report";
import type {
  EventActivityTier,
  EventPlanCategory,
  EventScale,
} from "@/types/event/event.types";

const formatVnd = (n?: number | null) =>
  n && n > 0 ? `${n.toLocaleString("vi-VN")} đ` : "—";

export function AnnualPlanTab({
  clubId,
  clubCode,
  departments,
  onNotice,
  onError,
}: {
  clubId: string;
  clubCode?: string;
  departments: Department[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const session = useSession();
  const { canApprove, canApproveFor, canOpenDirectly } = useCanApproveEvents();
  const qc = useQueryClient();
  const isCrossUnit =
    isYouthUnionCode(clubCode) &&
    (canApprove || session.canInClub("event.view", clubId) || session.canInClub("event.create", clubId));

  const [academicYear, setAcademicYear] = useState(() => currentAcademicYear());
  const yearOptions = [0, -1, 1].map((shift) => {
    const start = Number(currentAcademicYear().slice(0, 4)) + shift;
    return `${start}-${start + 1}`;
  });
  const [planCategory, setPlanCategory] = useState<EventPlanCategory>("GENERAL");
  const [unitFilter, setUnitFilter] = useState<string>("");
  const [scaleFilter, setScaleFilter] = useState<EventScale | "">("");
  const [tierFilter, setTierFilter] = useState<EventActivityTier | "">("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(25);
  const [exporting, setExporting] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ClubEvent | null>(null);
  const [form, setForm] = useState<EventFormValues>(EMPTY_EVENT_FORM);

  const effectiveClubFilter = isCrossUnit ? unitFilter || undefined : clubId;

  const planQuery = useQuery({
    queryKey: qk.annualPlan(academicYear, planCategory, effectiveClubFilter ?? "all", scaleFilter, tierFilter, statusFilter, search.trim(), offset, limit),
    queryFn: () => apiModel.annualPlan({
      academicYear: academicYear || undefined,
      planCategory,
      clubId: effectiveClubFilter,
      eventScale: scaleFilter || undefined,
      activityTier: tierFilter || undefined,
      status: statusFilter || undefined,
      search: search.trim() || undefined,
      offset,
      limit,
    }),
    placeholderData: keepPreviousData,
    enabled: Boolean(clubId),
  });

  const activityTypesQuery = useQuery({
    queryKey: qk.clubActivityTypes(clubId),
    queryFn: () => apiModel.clubActivityTypes(clubId),
    enabled: Boolean(clubId),
  });

  const refreshPlan = () => {
    void qc.invalidateQueries({ queryKey: qk.annualPlan() });
    void qc.invalidateQueries({ queryKey: qk.clubEvents() });
    void qc.invalidateQueries({ queryKey: qk.eventApprovalQueue() });
  };

  const approvePlanMutation = useMutation({
    mutationFn: (ev: ClubEvent) => apiModel.approveEvent(ev.id, undefined, true),
    onSuccess: (updated) => {
      onError("");
      onNotice(`Đã duyệt kế hoạch "${updated.title}".`);
      refreshPlan();
    },
    onError: (e) => onError(describeError(e)),
  });

  const submitPlanMutation = useMutation({
    mutationFn: (ev: ClubEvent) => apiModel.submitEventForApproval(ev.clubId, ev.id),
    onSuccess: (updated) => {
      onError("");
      onNotice(`Đã gửi duyệt kế hoạch "${updated.title}" lên Đoàn Thanh niên.`);
      refreshPlan();
    },
    onError: (e) => onError(describeError(e)),
  });

  const openRegMutation = useMutation({
    mutationFn: (ev: ClubEvent) => apiModel.openApprovedEventRegistration(ev.clubId, ev.id),
    onSuccess: (updated) => {
      onError("");
      onNotice(`Đã mở đăng ký cho "${updated.title}".`);
      refreshPlan();
    },
    onError: (e) => onError(describeError(e)),
  });

  const data = planQuery.data;
  const items = data?.items ?? [];
  const canCreate = session.canInClub("event.create", clubId) || isCrossUnit;
  const busyAction = approvePlanMutation.isPending || submitPlanMutation.isPending || openRegMutation.isPending;

  const completedOrApproved = useMemo(() => {
    const byStatus = data?.byStatus ?? {};
    return (
      (byStatus.COMPLETED ?? 0) +
      (byStatus.PLAN_APPROVED ?? 0) +
      (byStatus.OPEN_REGISTRATION ?? 0) +
      (byStatus.CLOSED_REGISTRATION ?? 0)
    );
  }, [data?.byStatus]);

  const handleExportCsv = async () => {
    if (!data?.total || exporting) return;
    setExporting(true);
    try {
      const all: ClubEvent[] = [];
      let nextOffset = 0;
      const pageSize = 200;
      while (nextOffset < data.total) {
        const page = await apiModel.annualPlan({
          academicYear: academicYear || undefined,
          planCategory,
          clubId: effectiveClubFilter,
          eventScale: scaleFilter || undefined,
          activityTier: tierFilter || undefined,
          status: statusFilter || undefined,
          search: search.trim() || undefined,
          offset: nextOffset,
          limit: pageSize,
        });
        all.push(...page.items);
        if (page.items.length < pageSize) break;
        nextOffset += pageSize;
      }
      if (!all.length) return;
      const csv = buildAnnualPlanCsv(all, planCategory);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ke-hoach-${planCategory.toLowerCase()}-${academicYear || "all"}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      onNotice(`Đã xuất ${all.length} hoạt động ra tệp CSV.`);
    } catch (e) {
      onError(describeError(e));
    } finally {
      setExporting(false);
    }
  };

  const openCreateModal = () => {
    const deptScope = session.departmentsWith(["event.create"], clubId);
    const defaultDeptId = !deptScope.all ? ([...deptScope.ids][0] ?? "") : "";
    setEditing(null);
    setForm({
      ...EMPTY_EVENT_FORM,
      departmentId: defaultDeptId,
      tentativeMode: true,
      academicYear: academicYear || currentAcademicYear(),
      planCategory,
      eventScale: planCategory === "RECURRING_INTERNAL" ? "INTERNAL" : "CAMPUS",
      activityTier: planCategory === "RECURRING_INTERNAL" ? "RECURRING" : "MAJOR",
      status: "DRAFT",
    });
    setCreating(true);
  };

  return (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-secondary/60 p-0.5">
          {(
            [
              ["GENERAL", `Hoạt động chung (${data?.generalCount ?? 0})`],
              ["RECURRING_INTERNAL", `Thường kỳ nội bộ (${data?.recurringInternalCount ?? 0})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setPlanCategory(key);
                setOffset(0);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                planCategory === key
                  ? "bg-card text-primary shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="rounded-lg border border-border bg-card px-3 py-1.5">
            <span className="text-muted-foreground">Tổng HĐ: </span>
            <strong className="text-foreground">{data?.totalActivities ?? 0}</strong>
            <span className="mx-2 text-border">|</span>
            <span className="text-muted-foreground">Đã duyệt / Xong: </span>
            <strong className="text-foreground">{completedOrApproved}</strong>
            <span className="mx-2 text-border">|</span>
            <span className="text-muted-foreground">Dự kiến hỗ trợ KP: </span>
            <strong className="text-primary">{formatVnd(data?.totalRequestedBudgetVnd)}</strong>
          </div>
          {canCreate && (
            <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
              <Upload size={13} /> Import CSV / Sheet
            </Button>
          )}
          <Button size="sm" variant="outline" disabled={!data?.total || exporting} onClick={() => void handleExportCsv()}>
            <Download size={13} /> {exporting ? "Đang xuất…" : "Xuất CSV"}
          </Button>
          {canCreate && (
            <Button size="sm" onClick={openCreateModal}>
              <Plus size={13} /> Thêm kế hoạch
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setOffset(0); }} placeholder="Tìm hoạt động, đơn vị, đối tác, thời gian…" className="h-9 pl-8 text-xs" />
        </div>
        <Select value={academicYear} onChange={(e) => { setAcademicYear(e.target.value); setOffset(0); }} className="h-9 w-36 text-xs" aria-label="Năm học">
          {yearOptions.map((y) => <option key={y} value={y}>Năm {y}</option>)}
          <option value="">Tất cả năm học</option>
        </Select>
        {isCrossUnit && (
          <Select value={unitFilter} onChange={(e) => { setUnitFilter(e.target.value); setOffset(0); }} className="h-9 w-44 text-xs" aria-label="Đơn vị">
            <option value="">Tất cả đơn vị</option>
            {(data?.byUnit ?? []).map((u) => <option key={u.clubId} value={u.clubId}>{u.clubCode} ({u.totalActivities})</option>)}
          </Select>
        )}
        <Select value={scaleFilter} onChange={(e) => { setScaleFilter(e.target.value as EventScale | ""); setOffset(0); }} className="h-9 w-36 text-xs" aria-label="Quy mô">
          <option value="">Mọi quy mô</option>
          <option value="VNU">Cấp VNU</option>
          <option value="CAMPUS">Toàn trường</option>
          <option value="INTERNAL">Nội bộ</option>
          <option value="EXTERNAL">Ngoài trường</option>
        </Select>
        <Select value={tierFilter} onChange={(e) => { setTierFilter(e.target.value as EventActivityTier | ""); setOffset(0); }} className="h-9 w-36 text-xs" aria-label="Phân loại">
          <option value="">Mọi phân loại</option>
          <option value="MAJOR">HĐ lớn</option>
          <option value="MINOR">HĐ nhỏ</option>
          <option value="RECURRING">HĐ thường kỳ</option>
        </Select>
        <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setOffset(0); }} className="h-9 w-40 text-xs" aria-label="Hiện trạng">
          <option value="">Mọi hiện trạng</option>
          <option value="DRAFT">Chưa có kế hoạch / Nháp</option>
          <option value="PENDING_APPROVAL">Đang duyệt</option>
          <option value="PLAN_APPROVED">Đã duyệt kế hoạch</option>
          <option value="OPEN_REGISTRATION">Đang triển khai / Mở ĐK</option>
          <option value="COMPLETED">Hoàn thành</option>
        </Select>
      </div>

      {planQuery.isPending ? (
        <LoadingRows />
      ) : planQuery.isError ? (
        <ErrorState message={describeError(planQuery.error)} onRetry={() => planQuery.refetch()} />
      ) : !items.length ? (
        <EmptyState
          icon={<FileSpreadsheet />}
          title="Chưa có hoạt động nào trong kế hoạch năm học này"
          description="Bạn có thể thêm từng hoạt động hoặc bấm Import CSV / Sheet để nhập nhanh toàn bộ kế hoạch từ Google Sheets."
          actionLabel={canCreate ? "Import CSV / Sheet" : undefined}
          onAction={canCreate ? () => setImportOpen(true) : undefined}
        />
      ) : (
        <>
          <AnnualPlanTable
            items={items}
            canApprove={canApprove}
            canApproveFor={canApproveFor}
            canUpdateInClub={(cid) => session.canInClub("event.update", cid)}
            busyAction={busyAction}
            onSubmitPlan={(ev) => submitPlanMutation.mutate(ev)}
            onApprovePlan={(ev) => approvePlanMutation.mutate(ev)}
            onOpenRegistration={(ev) => openRegMutation.mutate(ev)}
            onEdit={(ev) => {
              setEditing(ev);
              setForm(toEventFormValues(ev));
            }}
          />
          <Pagination
            total={data?.total ?? 0}
            offset={offset}
            limit={limit}
            onOffset={setOffset}
            onLimit={(next) => {
              setLimit(next);
              setOffset(0);
            }}
          />
        </>
      )}

      <UpsertEventModal
        clubId={editing?.clubId ?? clubId}
        canOpenDirectly={canOpenDirectly(editing?.clubId ?? clubId)}
        creating={creating}
        editing={editing}
        form={form}
        setForm={setForm}
        {...eventDepartmentScope(session, editing ? "event.update" : "event.create", editing?.clubId ?? clubId, departments)}
        activityTypes={activityTypesQuery.data?.items ?? []}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSaved={(saved, isEdit) => {
          onError("");
          onNotice(isEdit ? `Đã cập nhật "${saved.title}".` : `Đã thêm "${saved.title}" vào kế hoạch năm.`);
          refreshPlan();
        }}
        onError={onError}
      />

      <AnnualPlanImportModal
        open={importOpen}
        defaultAcademicYear={academicYear || currentAcademicYear()}
        defaultCategory={planCategory}
        fallbackClubCode={clubCode}
        onClose={() => setImportOpen(false)}
        onImported={(res) => {
          onError("");
          onNotice(
            `Đã nhập ${res.createdCount} hoạt động năm học ${res.academicYear} (bỏ qua ${res.skippedDuplicateCount} trùng lặp, ${res.failedCount} lỗi).`,
          );
          refreshPlan();
        }}
        onError={onError}
      />
    </div>
  );
}
