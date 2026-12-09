"use client";

import { SegmentedTabs } from "@/components/shared/BreadcrumbToolbar";
import { Pagination } from "@/components/shared/Pagination";
import { Columns3, Table2 } from "lucide-react";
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
    <div className="inline-flex rounded-lg border border-border bg-secondary/70 p-0.5" role="group" aria-label="Chế độ xem công việc">
      <button
        type="button"
        title="Xem dạng danh sách"
        aria-label="Xem dạng danh sách"
        onClick={() => onChange("table")}
        className={`inline-flex size-7 items-center justify-center rounded-md transition-colors ${value === "table" ? "bg-card text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground"}`}
      >
        <Table2 size={14} />
      </button>
      <button
        type="button"
        title="Xem dạng Kanban"
        aria-label="Xem dạng Kanban"
        onClick={() => onChange("kanban")}
        className={`inline-flex size-7 items-center justify-center rounded-md transition-colors ${value === "kanban" ? "bg-card text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground"}`}
      >
        <Columns3 size={14} />
      </button>
    </div>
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
