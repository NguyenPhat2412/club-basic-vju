"use client";

import { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { ClipboardCheck, FilterX, ListChecks, Plus, Search, X } from "lucide-react";
import { apiModel, Department, Membership, TaskItem } from "@/lib/api";
import { useSession } from "@/hooks/useSession";
import { FilterPopover } from "@/components/shared/FilterPopover";
import { Pagination } from "@/components/shared/Pagination";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/States";
import { describeError } from "@/components/shared/ListPage";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select } from "@/components/ui/input";
import { buildTaskAssigneeCandidates, EMPTY_TASK_FORM, TaskFormValues, toLocalInput } from "@/forms/task/task-form";
import { CreateTaskModal, EditTaskModal, NotifyTaskModal } from "@/components/task/TaskFormModals";
import { TaskTemplateModal } from "@/components/task/TaskTemplateModal";
import { TaskDetailDrawer } from "@/components/task/TaskDetailDrawer";
import { TaskScopeFilter, TaskScopeFilterValue } from "@/components/task/TaskScopeFilter";
import { TaskKanbanPanel, TaskViewToggle } from "@/components/task/TaskKanbanControls";
import { TaskListTable } from "@/components/task/TaskListTable";
import type { TaskViewMode } from "@/components/task/TaskKanbanControls";
import { useTaskKanbanActions } from "@/components/task/useTaskKanbanActions";

export function TasksTab({
  clubId,
  departments,
  members,
  onNotice,
  onError,
}: {
  clubId: string;
  departments: Department[];
  members: Membership[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const session = useSession();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [scopeFilter, setScopeFilter] = useState<TaskScopeFilterValue>("ALL");
  const [deptFilter, setDeptFilter] = useState("");
  const [eventFilter, setEventFilter] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [viewMode, setViewMode] = useState<TaskViewMode>("table");
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(20);

  const [creating, setCreating] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [form, setForm] = useState<TaskFormValues>(EMPTY_TASK_FORM);
  const [selected, setSelected] = useState<TaskItem | null>(null);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [notifyingTask, setNotifyingTask] = useState(false);

  const canCreate = session.canInClub("task.create", clubId);
  const createDeptScope = session.departmentsWith(["task.create"], clubId);
  const allowedCreateDepts = departments.filter((d) => createDeptScope.all || createDeptScope.ids.has(d.id));

  const clubWideOnly = scopeFilter === "CLUB_WIDE";
  const effectiveDeptFilter = scopeFilter === "DEPARTMENT" ? deptFilter : "";
  const hasClientFilter = Boolean(
    search.trim() || priorityFilter || eventFilter || (scopeFilter === "DEPARTMENT" && !deptFilter),
  );
  const queryOffset = hasClientFilter ? 0 : offset;
  const queryLimit = hasClientFilter ? 100 : limit;

  const filterParams = {
    departmentId: effectiveDeptFilter || undefined,
    clubWideOnly: clubWideOnly || undefined,
    status: statusFilter || undefined,
    assigneeId: assigneeFilter || undefined,
    overdue: overdueOnly ? true : undefined,
    offset: queryOffset,
    limit: queryLimit,
  };

  const tasks = useQuery({
    queryKey: qk.clubTasks(clubId, scopeFilter, effectiveDeptFilter, statusFilter, assigneeFilter, overdueOnly, queryOffset, queryLimit),
    queryFn: () => apiModel.clubTasks(clubId, filterParams),
    placeholderData: keepPreviousData,
    enabled: !!clubId,
  });

  const summary = useQuery({
    queryKey: qk.clubTaskSummary(clubId, scopeFilter, effectiveDeptFilter, assigneeFilter),
    queryFn: () =>
      apiModel.clubTaskSummary(clubId, {
        departmentId: effectiveDeptFilter || undefined,
        clubWideOnly: clubWideOnly || undefined,
        assigneeId: assigneeFilter || undefined,
      }),
    placeholderData: keepPreviousData,
    enabled: !!clubId,
  });

  const clubEvents = useQuery({
    queryKey: qk.clubEvents(clubId, "for-tasks"),
    queryFn: () => apiModel.clubEvents(clubId, { limit: 50 }),
    placeholderData: keepPreviousData,
    enabled: !!clubId,
  });

  const activeEventIdForCandidates = creating ? form.eventId : editingTask?.eventId ?? "";
  const eventRegsForTask = useQuery({
    queryKey: qk.eventRegistrations(activeEventIdForCandidates, "for-task-candidates"),
    queryFn: () => apiModel.eventRegistrations(activeEventIdForCandidates),
    enabled: !!activeEventIdForCandidates && (creating || !!editingTask),
  });

  const candidateAssignees = useMemo(
    () => buildTaskAssigneeCandidates(members, activeEventIdForCandidates, eventRegsForTask.data?.items),
    [members, activeEventIdForCandidates, eventRegsForTask.data?.items]
  );

  const hasActiveFilter = Boolean(
    search.trim() || scopeFilter !== "ALL" || deptFilter || eventFilter || assigneeFilter || priorityFilter || statusFilter || overdueOnly,
  );

  const allTasksForHierarchy = useQuery({
    queryKey: qk.clubTasks(clubId, "", "", false),
    queryFn: () => apiModel.clubTasks(clubId, { limit: 100 }),
    enabled: !!clubId && hasActiveFilter && (creating || !!selected),
  });

  const hierarchySource = useMemo(
    () => (hasActiveFilter ? (allTasksForHierarchy.data?.items ?? tasks.data?.items ?? []) : (tasks.data?.items ?? [])),
    [hasActiveFilter, allTasksForHierarchy.data?.items, tasks.data?.items]
  );

  const parentTaskCandidates = useMemo(
    () => hierarchySource.filter((t) => !t.parentTaskId && t.status !== "COMPLETED" && t.status !== "CANCELLED"),
    [hierarchySource]
  );

  const subtasksOfSelected = useMemo(
    () => (selected ? hierarchySource.filter((t) => t.parentTaskId === selected.id) : []),
    [selected, hierarchySource]
  );

  const rawItems = useMemo(() => tasks.data?.items ?? [], [tasks.data?.items]);
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rawItems.filter((t) => {
      if (scopeFilter === "DEPARTMENT" && !deptFilter && !t.departmentId) return false;
      if (eventFilter && t.eventId !== eventFilter) return false;
      if (priorityFilter && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.assigneeFullName ?? "").toLowerCase().includes(q) ||
        (t.departmentName ?? "").toLowerCase().includes(q) ||
        (t.eventTitle ?? "").toLowerCase().includes(q)
      );
    });
  }, [rawItems, scopeFilter, deptFilter, eventFilter, search, priorityFilter]);

  const visibleRows = hasClientFilter ? filteredItems.slice(offset, offset + limit) : filteredItems;
  const effectiveTotal = hasClientFilter ? filteredItems.length : (tasks.data?.total ?? 0);

  const resetFilters = () => {
    setSearch(""); setScopeFilter("ALL"); setDeptFilter(""); setEventFilter(""); setAssigneeFilter("");
    setPriorityFilter(""); setStatusFilter(""); setOverdueOnly(false); setOffset(0);
  };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: qk.clubTasks(clubId) });
    queryClient.invalidateQueries({ queryKey: qk.clubTaskSummary(clubId) });
    queryClient.invalidateQueries({ queryKey: qk.clubStatistics(clubId) });
    queryClient.invalidateQueries({ queryKey: qk.myTasks() });
    queryClient.invalidateQueries({ queryKey: qk.dashboard("my-tasks") });
  };

  const verify = useMutation({
    mutationFn: (taskId: string) => apiModel.verifyTask(taskId),
    onSuccess: (updated) => {
      onNotice(`Đã nghiệm thu hoàn thành công việc "${updated.title}".`);
      onError("");
      if (selected?.id === updated.id) setSelected(updated);
      refresh();
    },
    onError: (e) => onError(describeError(e)),
  });

  const openCreateSubtask = (parent: TaskItem) => {
    setCreating(true);
    setForm({
      ...EMPTY_TASK_FORM,
      parentTaskId: parent.id,
      departmentId: parent.departmentId ?? "",
      eventId: parent.eventId ?? "",
      deadline: toLocalInput(parent.deadline),
    });
  };

  const canManageTask = (t: TaskItem) =>
    t.status !== "COMPLETED" &&
    t.status !== "CANCELLED" &&
    (session.canInDepartment("task.update", clubId, t.departmentId) ||
      session.canInDepartment("task.create", clubId, t.departmentId));

  const { canVerifyTask, canMoveTask, moveTask, cancelTask, requestCancelTask } = useTaskKanbanActions({
    clubId, session, selected, setSelected, refresh, onNotice, onError,
  });

  const s = summary.data;

  const popoverCount = [scopeFilter !== "ALL" ? scopeFilter : "", deptFilter, assigneeFilter, priorityFilter].filter(Boolean).length;
  const statusSelectValue = overdueOnly ? "OVERDUE" : statusFilter;

  const handleStatusSelect = (val: string) => {
    if (val === "OVERDUE") {
      setOverdueOnly(true);
      setStatusFilter("");
    } else {
      setOverdueOnly(false);
      setStatusFilter(val);
    }
    setOffset(0);
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border bg-white px-3 py-1.5 sm:px-4">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:w-auto sm:flex-1">
          <div className="relative w-full min-w-[170px] flex-1 sm:max-w-[260px]">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setOffset(0); }}
              placeholder="Tìm tên công việc…"
              className="h-8 pl-8 pr-7 text-xs"
            />
            {search && (
              <button type="button" aria-label="Xoá tìm kiếm" onClick={() => { setSearch(""); setOffset(0); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X size={13} />
              </button>
            )}
          </div>
          <Select
            aria-label="Lọc trạng thái công việc"
            value={statusSelectValue}
            onChange={(e) => handleStatusSelect(e.target.value)}
            className="h-8 w-full text-xs sm:w-44"
          >
            <option value="">{s ? `Tất cả (${s.total})` : "Tất cả trạng thái"}</option>
            <option value="TODO">{s ? `Chưa bắt đầu (${s.todoCount})` : "Chưa bắt đầu"}</option>
            <option value="IN_PROGRESS">{s ? `Đang làm (${s.inProgressCount})` : "Đang làm"}</option>
            <option value="DONE">{s ? `Chờ nghiệm thu (${s.doneCount})` : "Chờ nghiệm thu"}</option>
            <option value="COMPLETED">{s ? `Đã xong (${s.completedCount})` : "Đã xong"}</option>
            <option value="OVERDUE">{s ? `Quá hạn (${s.overdueCount})` : "Quá hạn"}</option>
            <option value="CANCELLED">Đã huỷ</option>
          </Select>

          <Select
            aria-label="Lọc theo sự kiện"
            value={eventFilter}
            onChange={(e) => { setEventFilter(e.target.value); setOffset(0); }}
            className="h-8 w-full text-xs sm:w-44"
          >
            <option value="">Tất cả sự kiện</option>
            {(clubEvents.data?.items ?? []).map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.title}</option>
            ))}
          </Select>

          <FilterPopover activeCount={popoverCount} onClear={resetFilters} title="Lọc công việc">
            <FormField label="Phạm vi / Ban" hideIndicator>
              <TaskScopeFilter
                scope={scopeFilter} departmentId={deptFilter} departments={departments}
                onChangeScope={(next) => { setScopeFilter(next); if (next !== "DEPARTMENT") setDeptFilter(""); setOffset(0); }}
                onChangeDepartment={(id) => { setDeptFilter(id); setOffset(0); }}
              />
            </FormField>
            {members.length > 0 && (
              <FormField label="Người nhận việc" hideIndicator>
                <Select aria-label="Lọc người thực hiện" value={assigneeFilter} onChange={(e) => { setAssigneeFilter(e.target.value); setOffset(0); }} className="h-8 text-xs">
                  <option value="">Mọi người nhận</option>
                  {members.map((m) => <option key={m.userId} value={m.userId}>{m.userFullName || m.userId.slice(0, 8)}</option>)}
                </Select>
              </FormField>
            )}
            <FormField label="Ưu tiên" hideIndicator>
              <Select aria-label="Lọc mức ưu tiên" value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setOffset(0); }} className="h-8 text-xs">
                <option value="">Mọi ưu tiên</option><option value="HIGH">Cao (HIGH)</option><option value="MEDIUM">Trung bình</option><option value="LOW">Thấp (LOW)</option>
              </Select>
            </FormField>
          </FilterPopover>
          {hasActiveFilter && <Button size="sm" variant="outline" onClick={resetFilters} title="Xoá bộ lọc" aria-label="Xoá bộ lọc" className="size-8 p-0"><FilterX size={14} /></Button>}
        </div>

        <div className="flex w-full shrink-0 items-center justify-between gap-2 sm:w-auto sm:justify-end">
          <TaskViewToggle value={viewMode} onChange={setViewMode} />
          {canCreate && (
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="outline" onClick={() => setTemplateOpen(true)} title="Tạo bộ việc từ mẫu checklist" aria-label="Mẫu việc" className="size-8 shrink-0 p-0">
                <ListChecks size={14} />
              </Button>
              <Button size="sm" onClick={() => { setCreating(true); setForm({ ...EMPTY_TASK_FORM, departmentId: !createDeptScope.all && allowedCreateDepts[0] ? allowedCreateDepts[0].id : "" }); }} title="Giao công việc mới" className="h-8 shrink-0 px-2.5">
                <Plus size={14} /> Giao việc
              </Button>
            </div>
          )}
        </div>
      </div>

      {tasks.isPending && !tasks.data ? (
        <LoadingRows />
      ) : tasks.isError ? (
        <ErrorState message={describeError(tasks.error)} onRetry={() => tasks.refetch()} />
      ) : !visibleRows.length ? (
        <EmptyState
          icon={<ClipboardCheck />}
          title={hasActiveFilter ? "Không có công việc khớp bộ lọc" : "Chưa có công việc nào trong CLB"}
          actionLabel={hasActiveFilter ? "Xoá bộ lọc" : canCreate ? "Giao công việc đầu tiên" : undefined}
          onAction={hasActiveFilter ? resetFilters : canCreate ? () => setCreating(true) : undefined}
        />
      ) : viewMode === "kanban" ? (
        <TaskKanbanPanel
          tasks={visibleRows}
          isMoving={moveTask.isPending || verify.isPending}
          canMoveTask={canMoveTask}
          canVerifyTask={canVerifyTask}
          onMoveTask={(task, status) => moveTask.mutate({ task, status })}
          onOpenTask={setSelected}
          onVerifyTask={(task) => verify.mutate(task.id)}
          offset={offset}
          limit={limit}
          total={effectiveTotal}
          onOffset={setOffset}
          onLimit={setLimit}
        />
      ) : (
        <>
          <TaskListTable
            tasks={visibleRows}
            offset={offset}
            onOpenTask={setSelected}
            canManageTask={canManageTask}
            canVerifyTask={canVerifyTask}
            onEditTask={setEditingTask}
            onVerifyTask={(task) => verify.mutate(task.id)}
            onCancelTask={requestCancelTask}
          />
          <Pagination offset={offset} limit={limit} total={effectiveTotal} onOffset={setOffset} onLimit={setLimit} />
        </>
      )}

      <CreateTaskModal
        clubId={clubId} open={creating} onClose={() => setCreating(false)} form={form} setForm={setForm}
        createDeptScopeAll={createDeptScope.all} allowedCreateDepts={allowedCreateDepts}
        parentTaskCandidates={parentTaskCandidates} clubEvents={clubEvents.data?.items ?? []}
        candidateAssignees={candidateAssignees}
        onCreated={(task) => { onNotice(`Đã giao công việc "${task.title}".`); onError(""); setForm(EMPTY_TASK_FORM); refresh(); }}
        onError={onError}
      />

      {templateOpen && (
        <TaskTemplateModal
          clubId={clubId} open={templateOpen} onClose={() => setTemplateOpen(false)}
          createDeptScopeAll={createDeptScope.all} allowedCreateDepts={allowedCreateDepts}
          members={members} defaultAssigneeId={session.user?.id}
          onCreated={(cnt, name) => { onNotice(`Đã tạo ${cnt} công việc từ mẫu "${name}".`); onError(""); refresh(); }}
          onError={onError}
        />
      )}

      <EditTaskModal
        key={editingTask?.id ?? "edit-none"} editingTask={editingTask} onClose={() => setEditingTask(null)}
        candidateAssignees={candidateAssignees}
        onSaved={(updated) => { onNotice(`Đã cập nhật công việc "${updated.title}".`); onError(""); if (selected?.id === updated.id) setSelected(updated); refresh(); }}
        onError={onError}
      />

      <NotifyTaskModal
        key={notifyingTask ? `notify-${selected?.id}` : "notify-closed"} selected={selected} open={notifyingTask}
        onClose={() => setNotifyingTask(false)}
        onNotified={(cnt) => { onNotice(`Đã gửi thông báo nhắc việc tới ${cnt} người phụ trách.`); onError(""); }}
        onError={onError}
      />

      <TaskDetailDrawer
        key={selected?.id ?? "task-none"} clubId={clubId} selected={selected} subtasks={subtasksOfSelected}
        canCreate={canCreate} canManage={selected ? canManageTask(selected) : false}
        onClose={() => setSelected(null)} onOpenEdit={setEditingTask}
        onOpenNotify={() => setNotifyingTask(true)} onOpenCreateSubtask={openCreateSubtask}
        onCancelTask={requestCancelTask} cancelling={cancelTask.isPending}
        onUpdated={(updated) => { onNotice(`Đã cập nhật tiến độ "${updated.title}".`); onError(""); setSelected(updated); refresh(); }}
        onVerified={(updated) => { onNotice(`Đã nghiệm thu hoàn thành công việc "${updated.title}".`); onError(""); setSelected(updated); refresh(); }}
        onError={onError}
      />
    </div>
  );
}
