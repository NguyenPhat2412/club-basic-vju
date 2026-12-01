export const TASK_KANBAN_COLUMNS = [
  { status: "TODO", label: "Chưa bắt đầu", acceptsDrop: true },
  { status: "IN_PROGRESS", label: "Đang thực hiện", acceptsDrop: true },
  { status: "DONE", label: "Chờ nghiệm thu", acceptsDrop: true },
  { status: "COMPLETED", label: "Đã nghiệm thu", acceptsDrop: false },
  { status: "CANCELLED", label: "Đã huỷ", acceptsDrop: false },
  { status: "OTHER", label: "Trạng thái khác", acceptsDrop: false },
] as const;

export type ActiveTaskKanbanStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type TaskKanbanColumnStatus = (typeof TASK_KANBAN_COLUMNS)[number]["status"];

type TaskWithStatus = { status: string };

export function isActiveTaskKanbanStatus(status: string): status is ActiveTaskKanbanStatus {
  return status === "TODO" || status === "IN_PROGRESS" || status === "DONE";
}

export function canMoveTaskKanban(
  assigneeId: string,
  currentUserId: string | null | undefined,
  canManageTask = false,
): boolean {
  return Boolean(canManageTask || (currentUserId && assigneeId === currentUserId));
}

export function canMoveTaskKanbanStatus(currentStatus: string, nextStatus: string): nextStatus is ActiveTaskKanbanStatus {
  return isActiveTaskKanbanStatus(currentStatus) && isActiveTaskKanbanStatus(nextStatus) && currentStatus !== nextStatus;
}

export function getTaskKanbanProgress(status: ActiveTaskKanbanStatus, currentProgress: number): number {
  if (status === "TODO") return 0;
  if (status === "DONE") return 100;
  const progress = Number.isFinite(currentProgress) ? currentProgress : 50;
  return Math.min(99, Math.max(1, progress));
}

export function groupTasksByKanbanStatus<T extends TaskWithStatus>(tasks: T[]): Record<TaskKanbanColumnStatus, T[]> {
  const groups: Record<TaskKanbanColumnStatus, T[]> = {
    TODO: [],
    IN_PROGRESS: [],
    DONE: [],
    COMPLETED: [],
    CANCELLED: [],
    OTHER: [],
  };

  for (const task of tasks) {
    const column = TASK_KANBAN_COLUMNS.find((item) => item.status === task.status)?.status ?? "OTHER";
    groups[column].push(task);
  }

  return groups;
}
