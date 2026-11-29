"use client";

import { useMemo, useState } from "react";
import type { DragEvent } from "react";
import { CheckCircle2, GripVertical } from "lucide-react";
import type { TaskItem } from "@/types/task/task.types";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { formatDay } from "@/lib/utils";
import {
  canMoveTaskKanbanStatus,
  groupTasksByKanbanStatus,
  isActiveTaskKanbanStatus,
  TASK_KANBAN_COLUMNS,
} from "@/utils/task-kanban";
import type { ActiveTaskKanbanStatus } from "@/utils/task-kanban";

export function TaskKanbanBoard({
  tasks,
  isMoving,
  canMoveTask,
  canVerifyTask,
  onMoveTask,
  onOpenTask,
  onVerifyTask,
}: {
  tasks: TaskItem[];
  isMoving: boolean;
  canMoveTask: (task: TaskItem) => boolean;
  canVerifyTask: (task: TaskItem) => boolean;
  onMoveTask: (task: TaskItem, status: ActiveTaskKanbanStatus) => void;
  onOpenTask: (task: TaskItem) => void;
  onVerifyTask: (task: TaskItem) => void;
}) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<ActiveTaskKanbanStatus | null>(null);
  const groups = useMemo(() => groupTasksByKanbanStatus(tasks), [tasks]);
  const columns = TASK_KANBAN_COLUMNS.filter((column) => column.status !== "OTHER" || groups.OTHER.length > 0);
  const gridColumnsClass = groups.OTHER.length > 0 ? "xl:grid-cols-6" : "xl:grid-cols-5";

  const handleDrop = (event: DragEvent<HTMLElement>, status: ActiveTaskKanbanStatus) => {
    event.preventDefault();
    const taskId = event.dataTransfer.getData("text/plain") || draggedTaskId;
    const task = tasks.find((item) => item.id === taskId);
    if (task && canMoveTask(task) && canMoveTaskKanbanStatus(task.status, status)) {
      onMoveTask(task, status);
    }
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  return (
    <div className="w-full min-w-0">
      <p className="mb-2 px-1 text-[11px] text-muted-foreground">
        Kéo thẻ sang cột khác hoặc dùng danh sách trạng thái trên thẻ. Chỉ công việc chưa kết thúc mới được chuyển.
      </p>
      <div className="w-full overflow-x-auto pb-2">
        <div className={`grid min-w-max grid-flow-col auto-cols-[minmax(250px,1fr)] gap-3 xl:min-w-0 xl:grid-flow-row ${gridColumnsClass}`}>
          {columns.map((column) => {
            const status =
              column.acceptsDrop && isActiveTaskKanbanStatus(column.status) ? column.status : null;
            const isHighlighted = status !== null && dragOverColumn === status;

            return (
              <section
                key={column.status}
                aria-label={`${column.label}: ${groups[column.status].length} công việc`}
                onDragOver={status ? (event) => {
                  event.preventDefault();
                  setDragOverColumn(status);
                } : undefined}
                onDragLeave={status ? (event) => {
                  const nextTarget = event.relatedTarget;
                  if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
                    setDragOverColumn(null);
                  }
                } : undefined}
                onDrop={status ? (event) => handleDrop(event, status) : undefined}
                className={`min-h-36 rounded-xl border p-2.5 transition-colors ${
                  isHighlighted ? "border-primary bg-primary/5" : "border-border bg-muted/30"
                }`}
              >
                <header className="mb-2.5 flex items-center justify-between gap-2 px-1">
                  <h3 className="text-xs font-bold text-foreground">{column.label}</h3>
                  <span className="rounded-full bg-background px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {groups[column.status].length}
                  </span>
                </header>

                <div className="space-y-2">
                  {groups[column.status].map((task) => {
                    const movable = canMoveTask(task) && isActiveTaskKanbanStatus(task.status);
                    const draggable = movable && !isMoving;
                    const progress = Math.min(100, Math.max(0, task.progressPercent));

                    return (
                      <article
                        key={task.id}
                        draggable={draggable}
                        onDragStart={draggable ? (event) => {
                          event.dataTransfer.setData("text/plain", task.id);
                          event.dataTransfer.effectAllowed = "move";
                          setDraggedTaskId(task.id);
                        } : undefined}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverColumn(null);
                        }}
                        className={`rounded-lg border border-border bg-background p-3 shadow-2xs ${
                          draggable ? "cursor-grab active:cursor-grabbing" : ""
                        } ${draggedTaskId === task.id ? "opacity-50" : ""}`}
                      >
                        <div className="flex items-start gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenTask(task)}
                            className="min-w-0 flex-1 text-left text-xs font-bold text-foreground hover:text-primary focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
                            aria-label={`Xem chi tiết công việc: ${task.title}`}
                          >
                            {task.title}
                          </button>
                          {draggable && <GripVertical aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-muted-foreground" />}
                        </div>

                        {(task.departmentName || task.eventTitle || task.parentTaskTitle) && (
                          <p className="mt-1 truncate text-[10px] text-muted-foreground">
                            {[task.departmentName, task.eventTitle, task.parentTaskTitle ? `Việc con: ${task.parentTaskTitle}` : ""]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={task.priority} />
                          {task.overdue && <StatusBadge status="OVERDUE" />}
                        </div>

                        <div className="mt-2.5">
                          <div className="mb-1 flex items-center justify-between text-[10px]">
                            <span className="text-muted-foreground">Tiến độ</span>
                            <span className="font-mono font-semibold text-foreground">{progress}%</span>
                          </div>
                          <div
                            role="progressbar"
                            aria-label={`Tiến độ ${task.title}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={progress}
                            className="h-1.5 overflow-hidden rounded-full bg-muted"
                          >
                            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-end justify-between gap-2 text-[10px]">
                          <span className="min-w-0 truncate text-muted-foreground" title={task.assigneeFullName}>
                            {task.assigneeFullName || task.assigneeId.slice(0, 8)}
                          </span>
                          <span className="shrink-0 font-mono text-muted-foreground">{formatDay(task.deadline)}</span>
                        </div>

                        {movable && (
                          <Select
                            aria-label={`Chuyển trạng thái công việc ${task.title}`}
                            value={task.status}
                            disabled={isMoving}
                            onChange={(event) => {
                              const nextStatus = event.target.value;
                              if (isActiveTaskKanbanStatus(nextStatus)) onMoveTask(task, nextStatus);
                            }}
                            className="mt-2 h-8"
                          >
                            <option value="TODO">Chưa bắt đầu</option>
                            <option value="IN_PROGRESS">Đang thực hiện</option>
                            <option value="DONE">Chờ nghiệm thu</option>
                          </Select>
                        )}

                        {canVerifyTask(task) && (
                          <Button
                            size="sm"
                            disabled={isMoving}
                            onClick={() => onVerifyTask(task)}
                            className="mt-2 h-8 w-full"
                          >
                            <CheckCircle2 size={13} /> Nghiệm thu
                          </Button>
                        )}
                      </article>
                    );
                  })}
                  {groups[column.status].length === 0 && (
                    <p className="rounded-lg border border-dashed border-border px-2 py-5 text-center text-[10px] text-muted-foreground">
                      Chưa có công việc
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
