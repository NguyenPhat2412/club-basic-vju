"use client";

import { useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FilterX, Plus } from "lucide-react";
import { directivesApi } from "@/api/directive/directives.api";
import { apiModel, type Club, type Department } from "@/lib/api";
import { qk } from "@/lib/api/query-keys";
import { SegmentedTabs } from "@/components/shared/BreadcrumbToolbar";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Select } from "@/components/ui/input";
import { EmptyState, LoadingRows } from "@/components/shared/States";
import { formatDateTime } from "@/lib/utils";
import {
  DIRECTIVE_SOURCE_LABELS,
  DIRECTIVE_STATUS_LABELS,
  type DirectiveStatus,
  type EventSourceType,
  type YouthUnionDirective,
} from "@/types/directive/directive.types";
import { DirectiveEditorDrawer } from "./DirectiveEditorDrawer";
import { DirectiveDetailDrawer } from "./DirectiveDetailDrawer";
import { CoHostAndCampaignSection } from "./CoHostAndCampaignSection";

type SubView = "directives" | "collab" | "report";

export function DirectivesTab({
  clubId,
  allClubs,
  departments,
  isYouthUnionScope,
  canCreate,
  canManage,
  canEvaluate,
  onNotice,
  onError,
}: {
  clubId: string;
  allClubs: Club[];
  departments: Department[];
  isYouthUnionScope: boolean;
  canCreate: boolean;
  canManage: boolean;
  canEvaluate: boolean;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const qc = useQueryClient();
  const [subView, setSubView] = useState<SubView>("directives");
  const [sourceFilter, setSourceFilter] = useState<EventSourceType | "">("");
  const [statusFilter, setStatusFilter] = useState<DirectiveStatus | "">("");
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<YouthUnionDirective | null>(null);

  const directivesQuery = useQuery({
    queryKey: qk.directives(isYouthUnionScope ? "all" : clubId, sourceFilter, statusFilter),
    queryFn: () =>
      directivesApi.directives({
        sourceType: sourceFilter,
        status: statusFilter,
        clubId: isYouthUnionScope ? undefined : clubId,
        offset: 0,
        limit: 50,
      }),
    placeholderData: keepPreviousData,
    enabled: Boolean(clubId || isYouthUnionScope),
  });

  const clubEventsQuery = useQuery({
    queryKey: qk.clubEvents(clubId, "directives-picker"),
    queryFn: () => apiModel.clubEvents(clubId, { limit: 100 }),
    placeholderData: keepPreviousData,
    enabled: Boolean(clubId),
  });

  const reportQuery = useQuery({
    queryKey: qk.directivesReport(sourceFilter),
    queryFn: () => directivesApi.directivesSummaryReport({ sourceType: sourceFilter }),
    placeholderData: keepPreviousData,
    enabled: isYouthUnionScope && subView === "report",
  });

  const items = useMemo(() => directivesQuery.data?.items ?? [], [directivesQuery.data?.items]);
  const clubEvents = clubEventsQuery.data?.items ?? [];

  const activeSelected = useMemo(
    () => (selected ? items.find((i) => i.id === selected.id) ?? selected : null),
    [items, selected],
  );

  const exportReportCsv = () => {
    const rep = reportQuery.data;
    if (!rep) return;
    const rows = [
      ["Ma CLB", "Ten CLB", "Ke hoach duoc giao", "Da nghiem thu", "Dung han", "Qua han", "Dong to chuc", "Diem TB"],
      ...rep.clubRankings.map((r) => [
        r.clubCode,
        r.clubName,
        String(r.totalAssigned),
        String(r.evaluatedCount),
        String(r.onTimeCount),
        String(r.overdueOpenCount),
        String(r.coHostCount),
        r.averageScore != null ? String(r.averageScore) : "",
      ]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bao-cao-ke-hoach-doan-${rep.sourceType.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeFilterCount = (sourceFilter ? 1 : 0) + (subView === "directives" && statusFilter ? 1 : 0);
  const subViewOptions: { value: SubView; label: string }[] = [
    { value: "directives", label: "Kế hoạch chỉ đạo" },
    { value: "collab", label: "Đồng tổ chức & Chiến dịch" },
    ...(isYouthUnionScope ? [{ value: "report" as const, label: "Báo cáo VNU & Xếp loại" }] : []),
  ];

  return (
    <div className="flex flex-1 flex-col" data-ui="directives-workspace">
      {/* Unified Icon-First Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-white px-3 py-2 sm:px-4">
        <SegmentedTabs value={subView} onChange={setSubView} options={subViewOptions} />

        <div className="flex flex-wrap items-center gap-1.5">
          {subView !== "collab" && (
            <>
              <FilterPopover
                activeCount={activeFilterCount}
                onClear={() => {
                  setSourceFilter("");
                  setStatusFilter("");
                }}
                title="Lọc kế hoạch chỉ đạo"
              >
                <FormField label="Nguồn chỉ đạo" hideIndicator>
                  <Select
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value as EventSourceType | "")}
                    aria-label="Lọc theo nguồn chỉ đạo"
                    className="h-8 text-xs"
                  >
                    <option value="">Tất cả nguồn</option>
                    <option value="VJU_ANNUAL">Thường niên Đoàn VJU</option>
                    <option value="VNU_DIRECTIVE">Đoàn – Hội VNU triển khai</option>
                  </Select>
                </FormField>
                {subView === "directives" && (
                  <FormField label="Trạng thái" hideIndicator>
                    <Select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as DirectiveStatus | "")}
                      aria-label="Lọc theo trạng thái"
                      className="h-8 text-xs"
                    >
                      <option value="">Mọi trạng thái</option>
                      <option value="DRAFT">Bản nháp</option>
                      <option value="ISSUED">Đã ban hành</option>
                      <option value="IN_PROGRESS">Đang triển khai</option>
                      <option value="COMPLETED">Hoàn thành</option>
                    </Select>
                  </FormField>
                )}
              </FilterPopover>
              {activeFilterCount > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSourceFilter("");
                    setStatusFilter("");
                  }}
                  title="Xoá bộ lọc"
                  aria-label="Xoá bộ lọc"
                  className="size-8 p-0"
                >
                  <FilterX size={14} />
                </Button>
              )}
            </>
          )}
          {subView === "report" && isYouthUnionScope && reportQuery.data && (
            <Button
              size="sm"
              variant="outline"
              onClick={exportReportCsv}
              title="Xuất báo cáo CSV"
              aria-label="Xuất báo cáo CSV"
              className="size-8 p-0"
            >
              <Download size={14} />
            </Button>
          )}
          {isYouthUnionScope && canCreate && (
            <Button size="sm" onClick={() => setCreating(true)} data-ui="create-directive-btn" className="h-8 px-2.5 text-xs font-bold">
              <Plus size={14} /> Lập kế hoạch
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-4 p-3 sm:p-4">

      {/* View 1: Directives List */}
      {subView === "directives" && (
        directivesQuery.isPending ? (
          <LoadingRows />
        ) : items.length === 0 ? (
          <EmptyState
            title="Chưa có kế hoạch chỉ đạo nào"
            description={
              isYouthUnionScope
                ? "Tạo kế hoạch mới (nguồn Thường niên Đoàn VJU hoặc Đoàn – Hội VNU) và đẩy về các CLB phụ trách."
                : "Khi BCH Đoàn triển khai kế hoạch cho CLB của bạn, danh sách sẽ hiển thị tại đây."
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Mã & Tên kế hoạch</th>
                  <th className="px-4 py-3 font-semibold">Nguồn chỉ đạo</th>
                  <th className="px-4 py-3 font-semibold">Phân giao CLB</th>
                  <th className="px-4 py-3 font-semibold">Hạn hoàn thành</th>
                  <th className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th className="px-4 py-3 text-right font-semibold">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {items.map((d) => {
                  const doneCount = d.assignments.filter((a) => a.status === "EVALUATED").length;
                  return (
                    <tr key={d.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <p className="font-bold text-foreground">{d.title}</p>
                        <p className="text-muted-foreground">
                          {d.code}{d.externalRefNo ? ` · ${d.externalRefNo}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={d.sourceType === "VNU_DIRECTIVE" ? "primary" : "neutral"}>
                          {DIRECTIVE_SOURCE_LABELS[d.sourceType]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {d.assignments.slice(0, 3).map((a) => (
                            <Badge key={a.id} tone={a.status === "EVALUATED" ? "success" : "neutral"}>
                              {a.clubCode}
                            </Badge>
                          ))}
                          {d.assignments.length > 3 && (
                            <Badge tone="neutral">+{d.assignments.length - 3}</Badge>
                          )}
                          <span className="ml-1 text-muted-foreground">({doneCount}/{d.assignments.length})</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(d.dueAt)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={d.status === "COMPLETED" ? "success" : d.status === "CANCELLED" ? "danger" : "primary"}>
                          {DIRECTIVE_STATUS_LABELS[d.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" variant="outline" onClick={() => setSelected(d)}>
                          Chi tiết
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* View 2: Inter-Club Collab & Campaign Roll-up */}
      {subView === "collab" && (
        <CoHostAndCampaignSection
          clubId={clubId}
          allClubs={allClubs}
          clubEvents={clubEvents}
          isYouthUnionScope={isYouthUnionScope}
          onNotice={onNotice}
          onError={onError}
        />
      )}

      {/* View 3: Youth Union VNU/VJU Summary Report & 12-Club Rankings */}
      {subView === "report" && isYouthUnionScope && (
        reportQuery.isPending ? (
          <LoadingRows />
        ) : reportQuery.data ? (
          <div className="space-y-4" data-ui="directives-summary-report">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">Tổng kế hoạch</p>
                <p className="mt-1 text-xl font-bold text-foreground">{reportQuery.data.totalDirectives}</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">Thường niên VJU / VNU</p>
                <p className="mt-1 text-xl font-bold text-foreground">
                  {reportQuery.data.vjuAnnualCount} / {reportQuery.data.vnuDirectiveCount}
                </p>
              </div>
              <div className="rounded-xl border border-primary/25 bg-primary/5 p-4">
                <p className="text-xs text-primary">Đã nghiệm thu</p>
                <p className="mt-1 text-xl font-bold text-primary">
                  {reportQuery.data.completedAssignments}/{reportQuery.data.totalAssignments}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">Quá hạn mở</p>
                <p className="mt-1 text-xl font-bold text-rose-600">{reportQuery.data.overdueAssignments}</p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Câu lạc bộ (loại trừ DOANVJU)</th>
                    <th className="px-4 py-3 font-semibold">Được giao</th>
                    <th className="px-4 py-3 font-semibold">Đã nghiệm thu</th>
                    <th className="px-4 py-3 font-semibold">Đúng hạn</th>
                    <th className="px-4 py-3 font-semibold">Đồng tổ chức</th>
                    <th className="px-4 py-3 font-semibold">Điểm TB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {reportQuery.data.clubRankings.map((row) => (
                    <tr key={row.clubId}>
                      <td className="px-4 py-3 font-semibold text-foreground">{row.clubCode} — {row.clubName}</td>
                      <td className="px-4 py-3">{row.totalAssigned}</td>
                      <td className="px-4 py-3 font-semibold text-primary">{row.evaluatedCount}</td>
                      <td className="px-4 py-3">{row.onTimeCount}</td>
                      <td className="px-4 py-3">{row.coHostCount}</td>
                      <td className="px-4 py-3 font-bold">{row.averageScore != null ? row.averageScore : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null
      )}

      <DirectiveEditorDrawer
        open={creating}
        clubs={allClubs}
        departments={departments}
        canIssue={canManage}
        campaignEvents={clubEvents.filter((e) => !e.parentEventId && e.status !== "CANCELLED")}
        onClose={() => setCreating(false)}
        onSaved={(created) => {
          setCreating(false);
          onNotice(`Đã tạo kế hoạch ${created.code} thành công.`);
          void qc.invalidateQueries({ queryKey: qk.directives() });
          void qc.invalidateQueries({ queryKey: qk.directivesReport() });
        }}
        onError={onError}
      />

      <DirectiveDetailDrawer
        directive={activeSelected}
        activeClubId={clubId}
        clubEvents={clubEvents}
        isYouthUnionScope={isYouthUnionScope}
        canManage={canManage}
        canEvaluate={canEvaluate}
        onClose={() => setSelected(null)}
        onUpdated={(updated, msg) => {
          setSelected(updated);
          onNotice(msg);
        }}
        onError={onError}
      />
      </div>
    </div>
  );
}
