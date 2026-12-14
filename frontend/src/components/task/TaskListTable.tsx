"use client";

import { CheckCircle2, Eye, Pencil, XCircle } from "lucide-react";
import { DataTable } from "@/components/shared/DataTable";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { StatusBadge } from "@/components/ui/badge";
import { formatDay } from "@/lib/utils";
import type { TaskItem } from "@/types/task/task.types";

export function TaskListTable({
  tasks,
  offset,
  onOpenTask,
  canManageTask,
  canVerifyTask,
  onEditTask,
  onVerifyTask,
  onCancelTask,
}: {
  tasks: TaskItem[];
  offset: number;
  onOpenTask: (task: TaskItem) => void;
  canManageTask: (task: TaskItem) => boolean;
  canVerifyTask: (task: TaskItem) => boolean;
  onEditTask: (task: TaskItem) => void;
  onVerifyTask: (task: TaskItem) => void;
  onCancelTask: (task: TaskItem) => void;
}) {
  return (
    <DataTable
      ariaLabel="Danh sách công việc"
      minWidth="min-w-[800px]"
      rows={tasks}
      rowKey={(task) => task.id}
      onRowClick={onOpenTask}
      columns={[
        {
          key: "index",
          header: "STT",
          className: "w-10 text-center font-mono text-muted-foreground",
          render: (task) => <span>{offset + tasks.indexOf(task) + 1}</span>,
        },
        {
          key: "title",
          header: "Công việc",
          className: "min-w-[220px] max-w-[310px]",
          sortValue: (task) => task.title,
          render: (task) => (
            <div className="min-w-0">
              <p className="truncate font-bold text-foreground" title={task.title}>{task.title}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {task.departmentName || "Công việc chung toàn CLB"}
                {task.eventTitle ? ` · ${task.eventTitle}` : ""}
                {task.parentTaskTitle ? ` · Việc con: ${task.parentTaskTitle}` : ""}
              </p>
            </div>
          ),
        },
        {
          key: "assignee",
          header: "Người thực hiện",
          className: "whitespace-nowrap",
          sortValue: (task) => task.assigneeFullName ?? "",
          render: (task) => <span className="font-semibold">{task.assigneeFullName || task.assigneeId.slice(0, 8)}</span>,
        },
        {
          key: "priority",
          header: "Ưu tiên",
          className: "whitespace-nowrap",
          sortValue: (task) => task.priority,
          render: (task) => <StatusBadge status={task.priority} />,
        },
        {
          key: "progress",
          header: "Tiến độ",
          className: "whitespace-nowrap",
          sortValue: (task) => task.progressPercent,
          render: (task) => <span className="font-mono font-bold text-primary">{task.progressPercent}%</span>,
        },
        {
          key: "deadline",
          header: "Hạn chót",
          className: "whitespace-nowrap font-mono",
          sortValue: (task) => task.deadline ?? "",
          render: (task) => <span>{formatDay(task.deadline)}</span>,
        },
        {
          key: "status",
          header: "Trạng thái",
          className: "whitespace-nowrap",
          sortValue: (task) => task.status,
          render: (task) => (
            <div className="flex flex-wrap items-center gap-1">
              <StatusBadge status={task.status} />
              {task.overdue && <StatusBadge status="OVERDUE" />}
            </div>
          ),
        },
        {
          key: "actions",
          header: "Thao tác",
          className: "text-right whitespace-nowrap",
          render: (task) => (
            <TableRowActions
              actions={[
                { icon: <Eye />, label: "Xem chi tiết", onClick: () => onOpenTask(task) },
                ...(canManageTask(task) ? [{ icon: <Pencil />, label: "Sửa / Giao lại", onClick: () => onEditTask(task) }] : []),
                ...(canVerifyTask(task) ? [{ icon: <CheckCircle2 />, label: "Nghiệm thu", onClick: () => onVerifyTask(task) }] : []),
                ...(canManageTask(task) ? [{ icon: <XCircle />, label: "Huỷ công việc", danger: true, onClick: () => onCancelTask(task) }] : []),
              ]}
            />
          ),
        },
      ]}
    />
  );
}
