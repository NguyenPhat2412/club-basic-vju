import assert from "node:assert/strict";
import test from "node:test";
import {
  canMoveTaskKanban,
  canMoveTaskKanbanStatus,
  getTaskKanbanProgress,
  groupTasksByKanbanStatus,
} from "@/utils/task-kanban";

test("kanban groups terminal and future statuses without dropping tasks", () => {
  const groups = groupTasksByKanbanStatus([
    { id: "1", status: "TODO" },
    { id: "2", status: "DONE" },
    { id: "3", status: "COMPLETED" },
    { id: "4", status: "BLOCKED" },
  ]);

  assert.deepEqual(groups.TODO.map((task) => task.id), ["1"]);
  assert.deepEqual(groups.DONE.map((task) => task.id), ["2"]);
  assert.deepEqual(groups.COMPLETED.map((task) => task.id), ["3"]);
  assert.deepEqual(groups.OTHER.map((task) => task.id), ["4"]);
});

test("kanban only moves between active statuses", () => {
  assert.equal(canMoveTaskKanbanStatus("TODO", "IN_PROGRESS"), true);
  assert.equal(canMoveTaskKanbanStatus("DONE", "IN_PROGRESS"), true);
  assert.equal(canMoveTaskKanbanStatus("TODO", "TODO"), false);
  assert.equal(canMoveTaskKanbanStatus("COMPLETED", "TODO"), false);
  assert.equal(canMoveTaskKanbanStatus("CANCELLED", "IN_PROGRESS"), false);
});

test("kanban status controls are available to the assigned user and managers with task.update", () => {
  assert.equal(canMoveTaskKanban("assignee-1", "assignee-1"), true);
  assert.equal(canMoveTaskKanban("assignee-1", "manager-1"), false);
  assert.equal(canMoveTaskKanban("assignee-1", "manager-1", true), true);
  assert.equal(canMoveTaskKanban("assignee-1", null), false);
  assert.equal(canMoveTaskKanban("assignee-1", null, false), false);
});

test("kanban normalizes progress consistently with the selected active status", () => {
  assert.equal(getTaskKanbanProgress("TODO", 68), 0);
  assert.equal(getTaskKanbanProgress("DONE", 68), 100);
  assert.equal(getTaskKanbanProgress("IN_PROGRESS", 0), 1);
  assert.equal(getTaskKanbanProgress("IN_PROGRESS", 100), 99);
  assert.equal(getTaskKanbanProgress("IN_PROGRESS", Number.NaN), 50);
});
