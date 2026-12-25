import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGoogleCalendarInterviewUrl,
  interviewRsvpLabel,
  parseInvitationInput,
} from "../src/forms/application/invitation-helpers";

test("parseInvitationInput handles CSV rows, comma/newline lists, named emails, and deduplication", () => {
  const raw = [
    "Ho ten,Email",
    "Nguyen Minh Anh, 22110001@st.vju.ac.vn",
    "22110002@st.vju.ac.vn, Tran Quoc Bao",
    "22110003@st.vju.ac.vn, 22110001@st.vju.ac.vn; Le Thu Ha <22110004@st.vju.ac.vn>",
    "invalid-line",
  ].join("\n");

  const parsed = parseInvitationInput(raw);
  assert.deepEqual(parsed.entries, [
    "Nguyen Minh Anh <22110001@st.vju.ac.vn>",
    "Tran Quoc Bao <22110002@st.vju.ac.vn>",
    "22110003@st.vju.ac.vn",
    "Le Thu Ha <22110004@st.vju.ac.vn>",
  ]);
  assert.deepEqual(parsed.invalid, ["invalid-line"]);
});

test("buildGoogleCalendarInterviewUrl produces valid Google Calendar link", () => {
  const url = buildGoogleCalendarInterviewUrl({
    clubName: "CLB ARC",
    interviewAt: "2026-12-15T11:30:00Z",
    interviewLocation: "Phòng 305",
    interviewNote: "Mang thẻ sinh viên",
  });
  assert.ok(url?.includes("https://calendar.google.com/calendar/render?action=TEMPLATE"));
  assert.ok(url?.includes("dates=20261215T113000Z%2F20261215T120000Z"));
  assert.ok(url?.includes("location=Ph"));
});

test("interviewRsvpLabel maps RSVP states to Vietnamese labels", () => {
  assert.deepEqual(interviewRsvpLabel("CONFIRMED"), { label: "Đã xác nhận tham gia", variant: "success" });
  assert.deepEqual(interviewRsvpLabel("RESCHEDULE_REQUESTED"), { label: "Xin đổi lịch", variant: "warning" });
  assert.equal(interviewRsvpLabel(null).variant, "secondary");
});
