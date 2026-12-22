import { describe, expect, it } from "vitest";
import {
  buildAttendanceCsvTemplate,
  detectAttendanceCsvColumns,
  findUnrecognizedStatusRows,
  mapCsvRowsToAttendancePayload,
  parseAttendanceStatusValue,
  parseCsvText,
} from "@/utils/event-attendance-csv";
import {
  canMoveTaskKanban,
  canMoveTaskKanbanStatus,
  getTaskKanbanProgress,
  groupTasksByKanbanStatus,
  isActiveTaskKanbanStatus,
} from "@/utils/task-kanban";
import {
  isYouthUnion,
  isYouthUnionCode,
  participantRoleLabel,
  unitApplyCtaLabel,
  unitBadgeLabel,
} from "@/lib/club/youth-union";
import {
  areEventsRelatedInFestival,
  emptyEventFormDraft,
  getEventScopeLabel,
  isEventPublic,
  isEventSubmissionLocked,
  resolveEffectiveEventStatus,
  resolveEventTypeLabel,
  toCreateEventPayload,
  toEventFormValues,
  toIso,
  toLocalInput,
} from "@/forms/event/event-form";
import { translateNavLabel } from "@/config/navigation-labels";
import { formatAuditAction, formatRoleScopeLabel, resourceLabel } from "@/utils/audit/audit-meta";
import type { ClubEvent } from "@/types/event/event.types";

describe("event-attendance-csv", () => {
  it("parses empty text, semicolon delimiter, escaped quotes, and BOM", () => {
    expect(parseCsvText("   ")).toEqual({ headers: [], rows: [] });
    const semi = parseCsvText('\uFEFFMSSV;Email;Họ tên;Trạng thái\n23110001;a@vju.ac.vn;"Nguyễn ""A""";Có mặt\r\n\r\n');
    expect(semi.headers).toEqual(["MSSV", "Email", "Họ tên", "Trạng thái"]);
    expect(semi.rows).toEqual([["23110001", "a@vju.ac.vn", 'Nguyễn "A"', "Có mặt"]]);
    expect(parseCsvText('"A","B"\n"1","2"').rows).toEqual([["1", "2"]]);
    expect(parseCsvText("A,B\n1,2\n,").rows).toEqual([["1", "2"]]);
  });

  it("auto-detects Vietnamese/English Google Forms headers and maps payload", () => {
    const headers = ["Timestamp", "Student Code", "Email Address", "Full Name", "Attendance Status"];
    const mapping = detectAttendanceCsvColumns(headers);
    expect(mapping).toEqual({ studentCodeIdx: 1, emailIdx: 2, fullNameIdx: 3, statusIdx: 4 });

    const rows = [
      ["t1", "23110001", "a@vju.ac.vn", "An", "LATE"],
      ["t2", "", "b@vju.ac.vn", "Binh", "Vắng có phép"],
      ["t3", "23110003", "", "Cuong", "Vắng mặt"],
      ["t4", "", "", "Empty", "PRESENT"],
    ];
    const payload = mapCsvRowsToAttendancePayload(rows, mapping);
    expect(payload).toHaveLength(3);
    expect(payload[0]).toMatchObject({ studentCode: "23110001", status: "LATE" });
    expect(payload[1]).toMatchObject({ email: "b@vju.ac.vn", status: "EXCUSED" });
    expect(payload[2]).toMatchObject({ studentCode: "23110003", status: "ABSENT" });

    const defaultPayload = mapCsvRowsToAttendancePayload([["23110009"]], {
      studentCodeIdx: 0,
      emailIdx: -1,
      fullNameIdx: -1,
      statusIdx: -1,
    });
    expect(defaultPayload[0]).toEqual({ studentCode: "23110009", email: undefined, fullName: undefined, status: "PRESENT" });
    expect(parseAttendanceStatusValue("")).toBe("PRESENT");
    expect(parseAttendanceStatusValue("Đi trễ")).toBe("LATE");
    expect(parseAttendanceStatusValue("Có mặt")).toBe("PRESENT");
    expect(buildAttendanceCsvTemplate()).toContain("23110001");
  });

  it("never treats a negative or unknown status as present (BUG-P4-05)", () => {
    const cases: Record<string, string | null> = {
      "Không có mặt": "ABSENT", "Không tham gia": "ABSENT", "Nghỉ": "ABSENT", "Chưa đến": "ABSENT",
      "Vắng không phép": "ABSENT", "Không": "ABSENT", "Not present": "ABSENT", "No": "ABSENT",
      "Vắng có phép": "EXCUSED", "Đến muộn": "LATE", "Đã tham gia": "PRESENT", "Đúng giờ": "PRESENT", "Có": "PRESENT",
      "Không đi muộn": null, "Không vắng": null, "Có lẽ": null, "???": null, "abc": null,
    };
    for (const [value, expected] of Object.entries(cases)) {
      expect(parseAttendanceStatusValue(value), value).toBe(expected);
    }
    const mapping = detectAttendanceCsvColumns(["MSSV", "Thời gian điểm danh", "Điểm danh"]);
    expect(mapping.statusIdx).toBe(2);
    const rows = [["1", "8:00", "Có mặt"], ["2", "8:00", "abc"], ["", "", "abc"]];
    expect(mapCsvRowsToAttendancePayload(rows, mapping)).toHaveLength(1);
    expect(findUnrecognizedStatusRows(rows, mapping)).toEqual([{ identifier: "2", value: "abc" }]);
  });
});

describe("task-kanban", () => {
  it("handles active statuses, movement rules, progress clamping, and grouping", () => {
    expect(isActiveTaskKanbanStatus("TODO")).toBe(true);
    expect(isActiveTaskKanbanStatus("COMPLETED")).toBe(false);
    expect(canMoveTaskKanban("u1", "u1", false)).toBe(true);
    expect(canMoveTaskKanban("u1", "u2", false)).toBe(false);
    expect(canMoveTaskKanban("u1", "u2", true)).toBe(true);
    expect(canMoveTaskKanbanStatus("TODO", "IN_PROGRESS")).toBe(true);
    expect(canMoveTaskKanbanStatus("TODO", "TODO")).toBe(false);
    expect(canMoveTaskKanbanStatus("COMPLETED", "TODO")).toBe(false);

    expect(getTaskKanbanProgress("TODO", 40)).toBe(0);
    expect(getTaskKanbanProgress("DONE", 40)).toBe(100);
    expect(getTaskKanbanProgress("IN_PROGRESS", 0)).toBe(1);
    expect(getTaskKanbanProgress("IN_PROGRESS", 120)).toBe(99);
    expect(getTaskKanbanProgress("IN_PROGRESS", Number.NaN)).toBe(50);

    const grouped = groupTasksByKanbanStatus([
      { status: "TODO" },
      { status: "IN_PROGRESS" },
      { status: "DONE" },
      { status: "COMPLETED" },
      { status: "CANCELLED" },
      { status: "UNKNOWN_FUTURE" },
    ]);
    expect(grouped.TODO).toHaveLength(1);
    expect(grouped.OTHER).toHaveLength(1);
  });
});

describe("youth-union helpers", () => {
  it("identifies DOANVJU and resolves unit/participant labels", () => {
    expect(isYouthUnionCode(" doanvju ")).toBe(true);
    expect(isYouthUnionCode("VJUA")).toBe(false);
    expect(isYouthUnionCode(null)).toBe(false);
    expect(isYouthUnion({ code: "DOANVJU" })).toBe(true);
    expect(isYouthUnion(null)).toBe(false);
    expect(unitBadgeLabel("DOANVJU")).toContain("ĐTN");
    expect(unitBadgeLabel("VJUA")).toContain("Câu lạc bộ");
    expect(unitApplyCtaLabel("DOANVJU")).toContain("Đoàn Trường");
    expect(unitApplyCtaLabel("VJUA")).toContain("CLB");
    expect(participantRoleLabel("ORGANIZER")).toBe("Ban tổ chức");
    expect(participantRoleLabel("CTV")).toBe("Cộng tác viên");
    expect(participantRoleLabel("ATTENDEE")).toBe("Người tham dự");
    expect(participantRoleLabel("MEMBER")).toBe("Thành viên CLB");
    expect(participantRoleLabel("CUSTOM")).toBe("CUSTOM");
    expect(participantRoleLabel(null)).toBe("Người tham dự");
  });
});

describe("event-form helpers", () => {
  it("resolves labels, effective status, scopes, festival relation, and payloads", () => {
    expect(resolveEventTypeLabel({ eventType: "CLUB_EVENT", eventTypeLabel: "Custom" })).toBe("Custom");
    expect(resolveEventTypeLabel({ eventType: "X" }, { X: "Workshop riêng" })).toBe("Workshop riêng");
    expect(resolveEventTypeLabel({ eventType: "WORKSHOP" })).toBe("Workshop / Hội thảo");
    expect(resolveEventTypeLabel({ eventType: "UNKNOWN_TYPE" })).toBe("UNKNOWN_TYPE");

    const now = Date.parse("2026-12-10T10:00:00Z");
    expect(resolveEffectiveEventStatus({ status: "OPEN_REGISTRATION", endTime: "2026-12-09T10:00:00Z" }, now)).toBe("COMPLETED");
    expect(resolveEffectiveEventStatus({ status: "OPEN_REGISTRATION", endTime: "2026-12-12T10:00:00Z", registrationDeadline: "2026-12-09T10:00:00Z" }, now)).toBe("CLOSED_REGISTRATION");
    expect(resolveEffectiveEventStatus({ status: "OPEN_REGISTRATION", endTime: "2026-12-20T10:00:00Z", registrationDeadline: "2026-12-18T10:00:00Z" }, now)).toBe("OPEN_REGISTRATION");
    expect(resolveEffectiveEventStatus({ status: "PENDING_APPROVAL" }, now)).toBe("PENDING_APPROVAL");
    expect(isEventPublic({ allowCtv: true })).toBe(true);
    expect(getEventScopeLabel({ allowCtv: true })).toContain("CTV");

    expect(isEventPublic({ allowCtv: true, allowPublicAttendees: true })).toBe(true);
    expect(isEventPublic({ allowCtv: false, allowPublicAttendees: false })).toBe(false);
    expect(getEventScopeLabel({ allowCtv: true, allowPublicAttendees: true })).toContain("CTV");
    expect(getEventScopeLabel({ allowCtv: false, allowPublicAttendees: true })).toContain("toàn trường");
    expect(getEventScopeLabel({ allowCtv: true, allowPublicAttendees: false })).toContain("tuyển CTV");
    expect(getEventScopeLabel({ allowCtv: false, allowPublicAttendees: false })).toContain("nội bộ");

    expect(areEventsRelatedInFestival({ id: "1" }, { id: "2", parentEventId: "1" })).toBe(true);
    expect(areEventsRelatedInFestival({ id: "2", parentEventId: "1" }, { id: "3", parentEventId: "1" })).toBe(true);
    expect(areEventsRelatedInFestival({ id: "2" }, { id: "3" })).toBe(false);

    expect(isEventSubmissionLocked("DRAFT", "2026-12-20T00:00:00Z", now)).toBe(true);
    expect(isEventSubmissionLocked("OPEN_REGISTRATION", null, now)).toBe(false);
    expect(isEventSubmissionLocked("OPEN_REGISTRATION", "2026-12-09T00:00:00Z", now)).toBe(true);

    expect(toIso("")).toBe("");
    expect(toIso("not-a-date")).toBe("");
    expect(toLocalInput(null)).toBe("");
    expect(toLocalInput("invalid")).toBe("");
    expect(toLocalInput("2026-12-26T09:00:00.000Z")).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

    const draft = emptyEventFormDraft();
    draft.title = "  Hội thảo AI  ";
    draft.startTime = "2026-12-26T09:00";
    draft.endTime = "2026-12-26T11:30";
    draft.maxParticipants = "100";
    draft.trainingPoints = "3.5";
    const payload = toCreateEventPayload(draft, "2026-1", "parent-old");
    expect(payload.title).toBe("Hội thảo AI");
    expect(payload.maxParticipants).toBe(100);
    expect(payload.trainingPoints).toBe(3.5);
    expect(payload.clearParentEvent).toBe(true);

    const mockEvent: ClubEvent = {
      id: "e1",
      clubId: "c1",
      clubName: "VJUA",
      title: "Event 1",
      eventType: "CLUB_EVENT",
      startTime: "2026-12-26T09:00:00Z",
      endTime: "2026-12-26T11:00:00Z",
      allowCtv: true,
      status: "PENDING_APPROVAL",
      trainingPoints: 4,
      maxParticipants: 50,
      coHosts: [{ clubId: "c2", clubCode: "ARC", clubName: "ARC" }],
    };
    const draft2 = emptyEventFormDraft();
    draft2.title = "Booth";
    draft2.startTime = "2026-12-26T09:00";
    draft2.endTime = "2026-12-26T11:30";
    draft2.registrationDeadline = "2026-12-25T10:00";
    draft2.parentEventId = "parent-1";
    draft2.boothCode = "B01";
    draft2.status = "";
    const p2 = toCreateEventPayload(draft2);
    expect(p2.boothCode).toBe("B01");
    expect(p2.trainingPoints).toBeUndefined();
    expect(toEventFormValues({ ...mockEvent, allowPublicAttendees: undefined, maxParticipants: undefined, trainingPoints: undefined, coHosts: undefined }).trainingPoints).toBe("");
  });
});

describe("navigation-labels and audit-meta", () => {
  it("translates navigation labels across vi/en/ja and localizes audit actions & scopes", () => {
    expect(translateNavLabel("Quản lý 12 CLB", "vi")).toBe("Quản lý 12 CLB");
    expect(translateNavLabel("Quản lý 12 CLB", "en")).toBe("Club Oversight");
    expect(translateNavLabel("Quản lý 12 CLB", "ja")).toBe("クラブ管理");
    expect(translateNavLabel("Tổng quan", "en")).toBeTruthy();

    expect(formatAuditAction("EVENT_SUBMITTED_FOR_APPROVAL")).toBe("Gửi duyệt sự kiện");
    expect(formatAuditAction("EVENT_APPROVED")).toBe("Phê duyệt sự kiện");
    expect(formatAuditAction("EVENT_REVISION_REQUESTED")).toBe("Yêu cầu sửa sự kiện");
    expect(formatAuditAction("CUSTOM_CREATED")).toBe("Tạo mới");
    expect(formatAuditAction("UNMAPPED_RAW_ACTION")).toBe("UNMAPPED_RAW_ACTION");
    expect(formatRoleScopeLabel("GLOBAL")).toBe("Phạm vi toàn hệ thống");
    expect(formatRoleScopeLabel("OTHER")).toBe("OTHER");
    expect(formatRoleScopeLabel()).toBe("");
    expect(resourceLabel("EVENT")).toBe("Sự kiện");
    expect(resourceLabel("UNKNOWN_RES")).toBe("UNKNOWN_RES");
  });
});
