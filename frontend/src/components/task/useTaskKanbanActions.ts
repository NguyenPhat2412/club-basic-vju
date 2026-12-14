"use client";

import { useMutation } from "@tanstack/react-query";
import { apiModel, TaskItem } from "@/lib/api";
import type { useSession } from "@/hooks/useSession";
import { describeError } from "@/components/shared/ListPage";
import { getTaskKanbanProgress } from "@/utils/task-kanban";
import type { ActiveTaskKanbanStatus } from "@/utils/task-kanban";
import { canMoveTaskKanban } from "@/utils/task-kanban";

export function useTaskKanbanActions({
  clubId,
  session,
  selected,
  setSelected,
  refresh,
  onNotice,
  onError,
}: {
  clubId: string;
  session: ReturnType<typeof useSession>;
  selected: TaskItem | null;
  setSelected: (task: TaskItem) => void;
  refresh: () => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}) {
  const canVerifyTask = (task: TaskItem) =>
    task.status === "DONE" &&
    task.assigneeId !== session.user?.id &&
    (task.departmentId
      ? session.canInDepartment("task.verify", clubId, task.departmentId)
      : session.canClubWide("task.verify", clubId));
  const canMoveTask = (task: TaskItem) =>
    canMoveTaskKanban(
      task.assigneeId,
      session.user?.id,
      task.departmentId
        ? session.canInDepartment("task.update", clubId, task.departmentId)
        : session.canClubWide("task.update", clubId),
    );

  const moveTask = useMutation({
    mutationFn: ({ task, status }: { task: TaskItem; status: ActiveTaskKanbanStatus }) =>
      apiModel.updateTaskProgress(task.id, {
        status,
        progressPercent: getTaskKanbanProgress(status, task.progressPercent),
      }),
    onSuccess: (updated) => {
      onNotice(`Đã chuyển "${updated.title}" sang trạng thái mới.`);
      onError("");
      if (selected?.id === updated.id) setSelected(updated);
      refresh();
    },
    onError: (error) => onError(describeError(error)),
  });

  const cancelTask = useMutation({
    mutationFn: (task: TaskItem) => apiModel.updateTask(task.id, { status: "CANCELLED" }),
    onSuccess: (updated) => {
      onNotice(`Đã huỷ công việc "${updated.title}".`);
      onError("");
      if (selected?.id === updated.id) setSelected(updated);
      refresh();
    },
    onError: (error) => onError(describeError(error)),
  });

  const requestCancelTask = (task: TaskItem) => {
    if (confirm(`Huỷ công việc "${task.title}"?`)) cancelTask.mutate(task);
  };

  return { canVerifyTask, canMoveTask, moveTask, cancelTask, requestCancelTask };
}
