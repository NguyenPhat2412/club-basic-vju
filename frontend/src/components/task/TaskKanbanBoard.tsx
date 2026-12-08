"use client";

import { useMemo, useState } from "react";
import type { DragEvent } from "react";
import { CheckCircle2, Eye, GripVertical } from "lucide-react";
import type { TaskItem } from "@/types/task/task.types";
import { StatusBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { cn, formatDay } from "@/lib/utils";
import {
  canMoveTaskKanbanStatus,
  groupTasksByKanbanStatus,
  isActiveTaskKanbanStatus,
  TASK_KANBAN_COLUMNS,
} from "@/utils/task-kanban";
import type { ActiveTaskKanbanStatus, TaskKanbanColumnStatus } from "@/utils/task-kanban";

const COLUMN_ACCENT: Record<TaskKanbanColumnStatus, { borderTop: string; dot: string }> = {
  TODO: { borderTop: "border-t-slate-400", dot: "bg-slate-400" },
  IN_PROGRESS: { borderTop: "border-t-primary", dot: "bg-primary" },
  DONE: { borderTop: "border-t-rose-400", dot: "bg-rose-400" },
  COMPLETED: { borderTop: "border-t-slate-900", dot: "bg-slate-900" },
  CANCELLED: { borderTop: "border-t-slate-300", dot: "bg-slate-300" },
  OTHER: { borderTop: "border-t-slate-300", dot: "bg-slate-300" },
};

function initialsOf(name?: string | null, fallback?: string): string {
  const clean = (name ?? "").replace(/\([^)]*\)/g, "").trim();
  if (!clean) return (fallback ?? "NV").slice(0, 2).toUpperCase();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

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
  const [hoveredTaskId, setHoveredTaskId] = useState<string | null>(null);
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);

  const groups = useMemo(() => groupTasksByKanbanStatus(tasks), [tasks]);
  const columns = TASK_KANBAN_COLUMNS.filter(
    (column) => column.status !== "OTHER" || groups.OTHER.length > 0,
  );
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
    <div className="w-full min-w-0 px-3 py-3 sm:px-5">
      <div className="w-full overflow-x-auto pb-2">
        <div
          className={`grid min-w-max grid-flow-col auto-cols-[min(86vw,310px)] gap-3 sm:auto-cols-[288px] xl:min-w-0 xl:grid-flow-row xl:auto-cols-auto ${gridColumnsClass}`}
        >
          {columns.map((column) => {
            const status =
              column.acceptsDrop && isActiveTaskKanbanStatus(column.status) ? column.status : null;
            const isHighlighted = status !== null && dragOverColumn === status;
            const accent = COLUMN_ACCENT[column.status] ?? COLUMN_ACCENT.OTHER;
            const columnTasks = groups[column.status];

            return (
              <section
                key={column.status}
                aria-label={`${column.label}: ${columnTasks.length} công việc`}
                onDragOver={
                  status
                    ? (event) => {
                        event.preventDefault();
                        setDragOverColumn(status);
                      }
                    : undefined
                }
                onDragLeave={
                  status
                    ? (event) => {
                        const nextTarget = event.relatedTarget;
                        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
                          setDragOverColumn(null);
                        }
                      }
                    : undefined
                }
                onDrop={status ? (event) => handleDrop(event, status) : undefined}
                className={cn(
                  "flex min-h-48 flex-col rounded-xl border border-t-2 p-2.5 transition-colors",
                  isHighlighted ? "border-primary bg-rose-50/40" : "border-slate-200 bg-slate-50/75",
                  accent.borderTop,
                )}
              >
                <header className="mb-2.5 flex items-center justify-between gap-2 px-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className={cn("size-2 shrink-0 rounded-full", accent.dot)} />
                    <h3 className="truncate text-xs font-bold text-slate-900">{column.label}</h3>
                    <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200/80 tabular-nums">
                      {columnTasks.length}
                    </span>
                  </div>
                </header>

                <div
                  data-ui="kanban-deck-column"
                  className="flex flex-1 flex-col"
                  onMouseLeave={() => setHoveredTaskId(null)}
                >
                  {columnTasks.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white/50 px-3 py-8 text-center text-[11px] font-medium text-slate-400">
                      Trống
                    </div>
                  ) : (
                    columnTasks.map((task, idx) => {
                      const movable = canMoveTask(task) && isActiveTaskKanbanStatus(task.status);
                      const draggable = movable && !isMoving;
                      const progress = Math.min(100, Math.max(0, task.progressPercent));
                      const isLast = idx === columnTasks.length - 1;
                      const isActive =
                        hoveredTaskId === task.id ||
                        focusedTaskId === task.id ||
                        draggedTaskId === task.id;
                      const isExpanded = isLast || isActive || columnTasks.length === 1;
                      const prevTask = idx > 0 ? columnTasks[idx - 1] : null;
                      const prevExpanded =
                        prevTask !== null &&
                        (hoveredTaskId === prevTask.id ||
                          focusedTaskId === prevTask.id ||
                          draggedTaskId === prevTask.id);
                      const subMeta = [task.departmentName, task.eventTitle].filter(Boolean).join(" · ");

                      return (
                        <article
                          key={task.id}
                          data-ui="kanban-deck-card"
                          data-expanded={isExpanded ? "true" : "false"}
                          draggable={draggable}
                          onMouseEnter={() => setHoveredTaskId(task.id)}
                          onFocusCapture={() => setFocusedTaskId(task.id)}
                          onBlurCapture={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                              setFocusedTaskId((curr) => (curr === task.id ? null : curr));
                            }
                          }}
                          onDragStart={
                            draggable
                              ? (event) => {
                                  event.dataTransfer.setData("text/plain", task.id);
                                  event.dataTransfer.effectAllowed = "move";
                                  setDraggedTaskId(task.id);
                                }
                              : undefined
                          }
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverColumn(null);
                          }}
                          style={{ zIndex: isActive ? 30 : idx + 1 }}
                          className={cn(
                            "relative rounded-xl border bg-white p-3 transition-all duration-200 ease-out",
                            idx > 0 && (prevExpanded ? "mt-2" : "-mt-2.5 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]"),
                            isActive
                              ? "border-primary/45 shadow-md"
                              : "border-slate-200/95 shadow-2xs hover:border-slate-300",
                            draggable && "cursor-grab active:cursor-grabbing",
                            draggedTaskId === task.id && "opacity-50",
                          )}
                        >
                          {/* Always-visible Card Peek Header */}
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenTask(task)}
                              className="min-w-0 flex-1 truncate text-left text-[12.5px] font-bold text-slate-900 hover:text-primary focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
                              title={task.title}
                              aria-label={`Xem chi tiết công việc: ${task.title}`}
                            >
                              {task.title}
                            </button>
                            <div className="flex shrink-0 items-center gap-1">
                              <span className="font-mono text-[10.5px] font-bold text-slate-700 tabular-nums">
                                {progress}%
                              </span>
                              {draggable && (
                                <GripVertical aria-hidden="true" size={13} className="text-slate-400" />
                              )}
                            </div>
                          </div>

                          <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px]">
                            <span className="min-w-0 truncate text-slate-500">
                              {subMeta || task.assigneeFullName || task.assigneeId.slice(0, 8)}
                            </span>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <span
                                title={task.assigneeFullName || task.assigneeId}
                                className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[9.5px] font-bold text-primary ring-1 ring-primary/15"
                              >
                                {initialsOf(task.assigneeFullName, task.assigneeId)}
                              </span>
                              <span
                                title={task.overdue ? "Quá hạn" : undefined}
                                className={cn(
                                  "font-mono text-[10.5px] tabular-nums",
                                  task.overdue ? "font-bold text-destructive" : "text-slate-500",
                                )}
                              >
                                {formatDay(task.deadline)}
                              </span>
                            </div>
                          </div>

                          {/* Smooth Hover/Active Revealable Body */}
                          <div
                            className={cn(
                              "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
                              isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                            )}
                          >
                            <div className="overflow-hidden">
                              <div className="pt-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex flex-wrap items-center gap-1">
                                    <StatusBadge status={task.priority} />
                                    {task.overdue && <StatusBadge status="OVERDUE" />}
                                  </div>
                                  <span
                                    className="max-w-28 truncate text-[10.5px] text-slate-500"
                                    title={task.assigneeFullName}
                                  >
                                    {task.assigneeFullName || task.assigneeId.slice(0, 8)}
                                  </span>
                                </div>

                                <div
                                  role="progressbar"
                                  aria-label={`Tiến độ ${task.title}`}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-valuenow={progress}
                                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"
                                >
                                  <div
                                    className="h-full rounded-full bg-primary transition-[width]"
                                    style={{ width: `${progress}%` }}
                                  />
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
                                    className="mt-2.5 h-8 bg-slate-50/70 text-xs"
                                  >
                                    <option value="TODO">Chưa bắt đầu</option>
                                    <option value="IN_PROGRESS">Đang thực hiện</option>
                                    <option value="DONE">Chờ nghiệm thu</option>
                                  </Select>
                                )}

                                <div className="mt-2.5 flex items-center divide-x divide-slate-100 border-t border-slate-100 pt-2 text-[11px] font-semibold">
                                  <button
                                    type="button"
                                    onClick={() => onOpenTask(task)}
                                    className="inline-flex flex-1 items-center justify-center gap-1 py-0.5 text-slate-600 transition-colors hover:text-primary"
                                  >
                                    <Eye size={12} /> Chi tiết
                                  </button>
                                  {canVerifyTask(task) && (
                                    <button
                                      type="button"
                                      disabled={isMoving}
                                      onClick={() => onVerifyTask(task)}
                                      className="inline-flex flex-1 items-center justify-center gap-1 py-0.5 text-primary transition-colors hover:text-primary-hover disabled:opacity-50"
                                    >
                                      <CheckCircle2 size={12} /> Nghiệm thu
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })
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
