import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPersonalCalendar,
  getCalendarWeekDays,
  getCalendarWeekRange,
  shiftCalendarWeek,
  toCalendarQueryRange,
} from "@/utils/schedule-calendar";

const at = (day: number, hour = 12) => new Date(2026, 10, day, hour).toISOString();

test("calendar week starts on Monday and includes seven local days", () => {
  const range = getCalendarWeekRange(new Date(2026, 10, 29, 15));
  const days = getCalendarWeekDays(range.start);

  assert.equal(range.start.getDay(), 1);
  assert.equal(range.start.getDate(), 23);
  assert.equal(range.endExclusive.getDate(), 30);
  assert.equal(days.length, 7);
  assert.equal(days[6].getDay(), 0);
  assert.equal(shiftCalendarWeek(range.start, 1).getDate(), 30);
});

test("calendar API bounds cover the whole week without including next Monday", () => {
  const range = getCalendarWeekRange(new Date(2026, 10, 29));
  const bounds = toCalendarQueryRange(range);

  assert.equal(Date.parse(bounds.from), range.start.getTime());
  assert.equal(Date.parse(bounds.to), range.endExclusive.getTime() - 1);
});

test("weekly calendar combines API events and deadlines with only in-week interviews", () => {
  const range = getCalendarWeekRange(new Date(2026, 10, 25));
  const items = buildPersonalCalendar(
    [
      { id: "event", itemType: "EVENT", clubId: "club", clubName: "CLB", title: "Hoạt động", status: "PUBLISHED", startTime: at(24, 9), endTime: at(24, 11) },
      { id: "task", itemType: "TASK_DEADLINE", clubId: "club", clubName: "CLB", title: "Hạn nộp", status: "TODO", startTime: at(25, 16), endTime: at(25, 16) },
    ],
    [
      { id: "interview", clubId: "club", clubCode: "CLB", clubName: "CLB", status: "APPROVED", createdAt: at(1), interviewAt: at(26, 10), interviewLocation: "Phòng họp" },
      { id: "outside", clubId: "club", clubCode: "CLB", clubName: "CLB", status: "APPROVED", createdAt: at(1), interviewAt: at(30, 10) },
      { id: "rejected", clubId: "club", clubCode: "CLB", clubName: "CLB", status: "REJECTED", createdAt: at(1), interviewAt: at(25, 10) },
    ],
    range,
  );

  assert.deepEqual(items.map((item) => item.itemType), ["EVENT", "TASK_DEADLINE", "INTERVIEW"]);
  assert.equal(items[0].endTime, at(24, 11));
  assert.equal(items[2].location, "Phòng họp");
});
