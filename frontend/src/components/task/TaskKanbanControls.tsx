"use client";

import { SegmentedTabs } from "@/components/shared/BreadcrumbToolbar";
import { Pagination } from "@/components/shared/Pagination";
import { TaskKanbanBoard } from "@/components/task/TaskKanbanBoard";
import type { TaskItem } from "@/types/task/task.types";
import type { ActiveTaskKanbanStatus } from "@/utils/task-kanban";

export type TaskViewMode = "table" | "kanban";

export function TaskViewToggle({
  value,
  onChange,
}: {
  value: TaskViewMode;
  onChange: (value: TaskViewMode) => void;
}) {
  return (
    <SegmentedTabs
      value={value}
      onChange={onChange}
      options={[
        { value: "table", label: "Danh sách" },
        { value: "kanban", label: "Kanban" },
      ]}
    />
  );
}

export function TaskKanbanPanel({
  tasks,
  isMoving,
  canMoveTask,
  canVerifyTask,
  onMoveTask,
  onOpenTask,
  onVerifyTask,
  offset,
  limit,
  total,
  onOffset,
  onLimit,
}: {
  tasks: TaskItem[];
  isMoving: boolean;
  canMoveTask: (task: TaskItem) => boolean;
  canVerifyTask: (task: TaskItem) => boolean;
  onMoveTask: (task: TaskItem, status: ActiveTaskKanbanStatus) => void;
  onOpenTask: (task: TaskItem) => void;
  onVerifyTask: (task: TaskItem) => void;
  offset: number;
  limit: number;
  total: number;
  onOffset: (offset: number) => void;
  onLimit: (limit: number) => void;
}) {
  return (
    <>
      <TaskKanbanBoard
        tasks={tasks}
        isMoving={isMoving}
        canMoveTask={canMoveTask}
        canVerifyTask={canVerifyTask}
        onMoveTask={onMoveTask}
        onOpenTask={onOpenTask}
        onVerifyTask={onVerifyTask}
      />
      <Pagination offset={offset} limit={limit} total={total} onOffset={onOffset} onLimit={onLimit} />
    </>
  );
}
