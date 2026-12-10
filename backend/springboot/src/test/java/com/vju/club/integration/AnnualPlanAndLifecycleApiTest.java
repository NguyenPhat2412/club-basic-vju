package com.vju.club.integration;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

class AnnualPlanAndLifecycleApiTest extends ApiIntegrationTest {

    @Test
    void twoStageAnnualPlanLifecycleAllowsTentativeDatesAndRequiresConcreteDatesToOpen() throws Exception {
        UUID clubOfficer = user("officer.plan@vju.local");
        membership(clubOfficer, clubA);
        grant(clubOfficer, "event.create", "CLUB", clubA, null);
        grant(clubOfficer, "event.update", "CLUB", clubA, null);
        grant(clubOfficer, "event.view", "CLUB", clubA, null);
        String officerToken = token(clubOfficer);

        // 1. Club creates tentative annual-plan item without concrete timestamps -> DRAFT
        Map<String, Object> draftReq = new LinkedHashMap<>();
        draftReq.put("title", "Workshop CV 2027");
        draftReq.put("description", "Hướng dẫn viết CV thực tập");
        draftReq.put("academicYear", "2026-2027");
        draftReq.put("planCategory", "GENERAL");
        draftReq.put("activityTier", "MAJOR");
        draftReq.put("eventScale", "CAMPUS");
        draftReq.put("campusZone", "HOA_LAC");
        draftReq.put("tentativeTimeLabel", "~ T4/2027");
        draftReq.put("durationLabel", "1 ngày");
        draftReq.put("requestedBudgetVnd", 1378000L);
        draftReq.put("externalCoHosts", "Đội Máu - Khoa Luật, ĐH Luật, ĐHQGHN");
        draftReq.put("planDocumentUrl", "https://docs.google.com/document/d/demo-plan");
        draftReq.put("budgetDocumentUrl", "https://docs.google.com/spreadsheets/d/demo-budget");

        JsonNode created = call(post("/api/v1/clubs/" + clubA + "/events"), officerToken, draftReq, 201);
        UUID eventId = UUID.fromString(created.path("id").asText());
        assertThat(created.path("status").asText()).isEqualTo("DRAFT");
        assertThat(created.path("startTime").isNull()).isTrue();
        assertThat(created.path("tentativeTimeLabel").asText()).isEqualTo("~ T4/2027");
        assertThat(created.path("requestedBudgetVnd").asLong()).isEqualTo(1378000L);
        assertThat(created.path("eventScale").asText()).isEqualTo("CAMPUS");

        // 2. Club submits tentative plan to Youth Union approval queue
        JsonNode submitted = call(post("/api/v1/clubs/" + clubA + "/events/" + eventId + "/submit-approval"),
                officerToken, Map.of("note", "Xin duyệt kế hoạch năm"), 200);
        assertThat(submitted.path("status").asText()).isEqualTo("PENDING_APPROVAL");

        // 3. Youth Union/Admin approves -> automatically PLAN_APPROVED because concrete dates are not yet fixed
        JsonNode approved = call(post("/api/v1/events/" + eventId + "/approve"),
                adminToken, Map.of("note", "Đồng ý chủ trương", "planOnly", true), 200);
        assertThat(approved.path("status").asText()).isEqualTo("PLAN_APPROVED");

        // 4. Opening registration without concrete timestamps is rejected (400 CONCRETE_EVENT_TIME_REQUIRED)
        problem(post("/api/v1/clubs/" + clubA + "/events/" + eventId + "/open-registration"),
                officerToken, null, 400, "CONCRETE_EVENT_TIME_REQUIRED");

        // 5. Club updates concrete timestamps, then opens registration directly from PLAN_APPROVED
        OffsetDateTime start = OffsetDateTime.now().plusDays(20);
        OffsetDateTime end = start.plusHours(4);
        OffsetDateTime deadline = start.minusDays(2);
        call(patch("/api/v1/clubs/" + clubA + "/events/" + eventId), officerToken, Map.of(
                "startTime", start.toString(),
                "endTime", end.toString(),
                "registrationDeadline", deadline.toString(),
                "postReportUrl", "https://docs.google.com/document/d/demo-recap"
        ), 200);

        JsonNode opened = call(post("/api/v1/clubs/" + clubA + "/events/" + eventId + "/open-registration"),
                officerToken, null, 200);
        assertThat(opened.path("status").asText()).isEqualTo("OPEN_REGISTRATION");

        // 6. Reject unsafe javascript: document URLs
        problem(patch("/api/v1/clubs/" + clubA + "/events/" + eventId), officerToken,
                Map.of("planDocumentUrl", "javascript:alert(1)"), 400, "INVALID_DOCUMENT_URL");
    }

    @Test
    void annualPlanImportSupportsDryRunMultiUnitDedupAndBudgetSummary() throws Exception {
        UUID bigheart = club("BIGHEART");
        UUID vac = club("VAC");
        UUID doan = club("DOANVJU");

        Map<String, Object> item1 = new LinkedHashMap<>();
        item1.put("clubCode", "BIGHEART");
        item1.put("title", "Sắc ấm tình thương 2026");
        item1.put("planCategory", "GENERAL");
        item1.put("activityTier", "MINOR");
        item1.put("eventScale", "CAMPUS");
        item1.put("tentativeTimeLabel", "17-24/12/2026");
        item1.put("durationLabel", "1 tuần");
        item1.put("requestedBudgetVnd", 2000000L);
        item1.put("coHostClubCodes", List.of("CLB VAC"));
        item1.put("status", "DRAFT");

        Map<String, Object> item2 = new LinkedHashMap<>();
        item2.put("clubCode", "BIGHEART");
        item2.put("title", "Hoạt động Hiến máu Vân Thanh Niên Chí 2027");
        item2.put("planCategory", "GENERAL");
        item2.put("activityTier", "MAJOR");
        item2.put("eventScale", "VNU");
        item2.put("tentativeTimeLabel", "Tháng 4/2027");
        item2.put("durationLabel", "2-3 tuần");
        item2.put("requestedBudgetVnd", 5000000L);
        item2.put("externalCoHosts", "Đội Máu - Khoa Luật, Trường Đại học Luật, ĐHQGHN");
        item2.put("status", "DRAFT");

        Map<String, Object> item3 = new LinkedHashMap<>();
        item3.put("clubCode", "ĐTN");
        item3.put("title", "Tháng thanh niên");
        item3.put("planCategory", "GENERAL");
        item3.put("activityTier", "MAJOR");
        item3.put("eventScale", "CAMPUS");
        item3.put("tentativeTimeLabel", "~T3/2027");
        item3.put("durationLabel", "3 tháng");
        item3.put("status", "DRAFT");

        Map<String, Object> item4 = new LinkedHashMap<>();
        item4.put("clubCode", "BIGHEART");
        item4.put("title", "Sinh hoạt nội bộ tháng 3");
        item4.put("planCategory", "RECURRING_INTERNAL");
        item4.put("activityTier", "RECURRING");
        item4.put("eventScale", "INTERNAL");
        item4.put("campusZone", "HOA_LAC");
        item4.put("tentativeTimeLabel", "2 buổi/tuần");
        item4.put("status", "PLAN_APPROVED");

        // Dry run first -> 0 persisted
        JsonNode dry = call(post("/api/v1/events/annual-plan/import"), adminToken, Map.of(
                "academicYear", "2026-2027",
                "dryRun", true,
                "items", List.of(item1, item2, item3, item4)
        ), 200);
        assertThat(dry.path("createdCount").asInt()).isEqualTo(4);
        assertThat(dry.path("totalRequestedBudgetVnd").asLong()).isEqualTo(7000000L);

        // Real import -> 4 created
        JsonNode real = call(post("/api/v1/events/annual-plan/import"), adminToken, Map.of(
                "academicYear", "2026-2027",
                "dryRun", false,
                "items", List.of(item1, item2, item3, item4)
        ), 200);
        assertThat(real.path("createdCount").asInt()).isEqualTo(4);
        assertThat(real.path("failedCount").asInt()).isZero();

        // Re-import -> 4 skipped duplicates
        JsonNode replay = call(post("/api/v1/events/annual-plan/import"), adminToken, Map.of(
                "academicYear", "2026-2027",
                "dryRun", false,
                "items", List.of(item1, item2, item3, item4)
        ), 200);
        assertThat(replay.path("createdCount").asInt()).isZero();
        assertThat(replay.path("skippedDuplicateCount").asInt()).isEqualTo(4);

        // Query annual-plan summary (cross-unit for admin)
        JsonNode plan = call(get("/api/v1/events/annual-plan").param("academicYear", "2026-2027"),
                adminToken, null, 200);
        assertThat(plan.path("totalActivities").asLong()).isEqualTo(4L);
        assertThat(plan.path("generalCount").asLong()).isEqualTo(3L);
        assertThat(plan.path("recurringInternalCount").asLong()).isEqualTo(1L);
        assertThat(plan.path("totalRequestedBudgetVnd").asLong()).isEqualTo(7000000L);

        // Filter VNU scale -> only Hiến máu event
        JsonNode vnuOnly = call(get("/api/v1/events/annual-plan")
                .param("academicYear", "2026-2027")
                .param("eventScale", "VNU"), adminToken, null, 200);
        assertThat(vnuOnly.path("total").asLong()).isEqualTo(1L);
        assertThat(vnuOnly.at("/items/0/externalCoHosts").asText()).contains("Đội Máu");

        // Regular club officer can only view their own club's annual plan
        UUID vacOfficer = user("vac.officer@vju.local");
        membership(vacOfficer, vac);
        grant(vacOfficer, "event.view", "CLUB", vac, null);
        String vacToken = token(vacOfficer);
        problem(get("/api/v1/events/annual-plan").param("clubId", bigheart.toString()),
                vacToken, null, 403, "PERMISSION_DENIED");
        assertThat(doan).isNotNull();

        // Gantt timeline still works cleanly without failing on unscheduled annual-plan events
        JsonNode timeline = call(get("/api/v1/events/timeline"), adminToken, null, 200);
        assertThat(timeline.path("totalEvents").asInt()).isZero();
    }

    @Test
    void adversarialEdgeCasesAreRejectedCleanlyWithoutNullPointerExceptions() throws Exception {
        UUID clubOfficer = user("officer.edge@vju.local");
        membership(clubOfficer, clubA);
        grant(clubOfficer, "event.create", "CLUB", clubA, null);
        grant(clubOfficer, "event.update", "CLUB", clubA, null);
        grant(clubOfficer, "event.view", "CLUB", clubA, null);
        grant(clubOfficer, "event.attendance", "CLUB", clubA, null);
        grant(clubOfficer, "event.attendance_edit", "CLUB", clubA, null);
        grant(clubOfficer, "task.create", "CLUB", clubA, null);
        String officerToken = token(clubOfficer);

        UUID member = user("student.edge@vju.local");
        membership(member, clubA);
        String memberToken = token(member);

        // 1. Unscheduled DRAFT without tentativeTimeLabel -> 400 INVALID_EVENT_TIME
        problem(post("/api/v1/clubs/" + clubA + "/events"), officerToken, Map.of(
                "title", "Thiếu thời gian dự kiến"
        ), 400, "INVALID_EVENT_TIME");

        // 2. Partial timestamps (startTime only, endTime null) -> 400 INVALID_EVENT_TIME
        problem(post("/api/v1/clubs/" + clubA + "/events"), officerToken, Map.of(
                "title", "Thiếu giờ kết thúc",
                "startTime", OffsetDateTime.now().plusDays(5).toString()
        ), 400, "INVALID_EVENT_TIME");

        // 3. Unscheduled OPEN_REGISTRATION -> 400 CONCRETE_EVENT_TIME_REQUIRED (even for admin)
        problem(post("/api/v1/clubs/" + clubA + "/events"), adminToken, Map.of(
                "title", "Mở ĐK không có giờ",
                "tentativeTimeLabel", "~ T5/2027",
                "status", "OPEN_REGISTRATION"
        ), 400, "CONCRETE_EVENT_TIME_REQUIRED");

        // 4. Non-approver trying to create PLAN_APPROVED directly -> 403 EVENT_APPROVAL_REQUIRED
        problem(post("/api/v1/clubs/" + clubA + "/events"), officerToken, Map.of(
                "title", "Tự duyệt kế hoạch",
                "tentativeTimeLabel", "~ T6/2027",
                "status", "PLAN_APPROVED"
        ), 403, "EVENT_APPROVAL_REQUIRED");

        // Create valid tentative plan, submit, and approve with planOnly=false -> gracefully becomes PLAN_APPROVED
        JsonNode created = call(post("/api/v1/clubs/" + clubA + "/events"), officerToken, Map.of(
                "title", "Kế hoạch kiểm thử ngoại lệ 2027",
                "academicYear", "2026-2027",
                "tentativeTimeLabel", "~ T10/2027",
                "requestedBudgetVnd", 1500000L
        ), 201);
        UUID eventId = UUID.fromString(created.path("id").asText());

        // Non-approver trying to PATCH DRAFT -> PLAN_APPROVED -> 403 EVENT_APPROVAL_REQUIRED
        problem(patch("/api/v1/clubs/" + clubA + "/events/" + eventId), officerToken, Map.of(
                "status", "PLAN_APPROVED"
        ), 403, "EVENT_APPROVAL_REQUIRED");

        call(post("/api/v1/clubs/" + clubA + "/events/" + eventId + "/submit-approval"),
                officerToken, Map.of("note", "Trình Đoàn"), 200);
        JsonNode approved = call(post("/api/v1/events/" + eventId + "/approve"),
                adminToken, Map.of("note", "Duyệt kế hoạch không chốt giờ", "planOnly", false), 200);
        assertThat(approved.path("status").asText()).isEqualTo("PLAN_APPROVED");

        // 5. Attendance endpoints on unscheduled PLAN_APPROVED event -> 409 EVENT_NOT_HELD (ZERO NPEs!)
        problem(post("/api/v1/events/" + eventId + "/attendances/qr-token"),
                officerToken, null, 409, "EVENT_NOT_HELD");
        problem(post("/api/v1/events/" + eventId + "/attendances/lock"),
                officerToken, Map.of(), 409, "EVENT_NOT_HELD");
        problem(post("/api/v1/events/" + eventId + "/attendances/import"),
                officerToken, Map.of("rows", List.of(Map.of("email", "student.edge@vju.local", "status", "PRESENT"))),
                409, "EVENT_NOT_HELD");
        problem(put("/api/v1/events/" + eventId + "/attendances"),
                officerToken, Map.of("items", List.of(Map.of("userId", member.toString(), "status", "PRESENT"))),
                409, "EVENT_NOT_HELD");

        // 6. Task linked to unscheduled PLAN_APPROVED event (endTime == null) -> 201 Created (ZERO NPEs!)
        JsonNode task = call(post("/api/v1/clubs/" + clubA + "/tasks"), officerToken, Map.of(
                "title", "Chuẩn bị đề án chi tiết",
                "eventId", eventId.toString(),
                "assigneeId", member.toString(),
                "deadline", OffsetDateTime.now().plusDays(14).toString()
        ), 201);
        assertThat(task.path("eventId").asText()).isEqualTo(eventId.toString());

        // 7. open-registration when endTime is in the past -> 400 INVALID_EVENT_TIME
        OffsetDateTime pastStart = OffsetDateTime.now().minusDays(3);
        OffsetDateTime pastEnd = pastStart.plusHours(2);
        OffsetDateTime pastDeadline = pastStart.minusHours(4);
        call(patch("/api/v1/clubs/" + clubA + "/events/" + eventId), officerToken, Map.of(
                "startTime", pastStart.toString(),
                "endTime", pastEnd.toString(),
                "registrationDeadline", pastDeadline.toString()
        ), 200);
        problem(post("/api/v1/clubs/" + clubA + "/events/" + eventId + "/open-registration"),
                officerToken, null, 400, "INVALID_EVENT_TIME");

        // 8. Delete PLAN_APPROVED event -> 204 No Content
        call(delete("/api/v1/clubs/" + clubA + "/events/" + eventId), officerToken, null, 204);

        // 9. Ordinary student cannot query annual-plan -> 403 PERMISSION_DENIED
        problem(get("/api/v1/events/annual-plan"), memberToken, null, 403, "PERMISSION_DENIED");

        // 10. Import edge cases: non-consecutive academicYear -> 400 INVALID_ACADEMIC_YEAR
        problem(post("/api/v1/events/annual-plan/import"), adminToken, Map.of(
                "academicYear", "2026-2029",
                "dryRun", true,
                "items", List.of(Map.of("clubCode", "NONEXISTENT", "title", "X", "tentativeTimeLabel", "~T1"))
        ), 400, "INVALID_ACADEMIC_YEAR");

        // 11. Import intra-batch duplicate, unknown club, non-approver cross-club & self-approval downgrade, bad URL
        UUID clubOther = club("EXTCLUB");
        assertThat(clubOther).isNotNull();
        String clubACode = call(get("/api/v1/clubs/" + clubA), adminToken, null, 200).path("code").asText();

        Map<String, Object> rowSelfApprove = new LinkedHashMap<>();
        rowSelfApprove.put("clubCode", clubACode);
        rowSelfApprove.put("title", "Import tự duyệt");
        rowSelfApprove.put("tentativeTimeLabel", "~ T9/2026");
        rowSelfApprove.put("status", "OPEN_REGISTRATION");

        Map<String, Object> rowDup = new LinkedHashMap<>();
        rowDup.put("clubCode", clubACode);
        rowDup.put("title", "Import tự duyệt");
        rowDup.put("tentativeTimeLabel", "~ T9/2026");

        Map<String, Object> rowCrossClub = new LinkedHashMap<>();
        rowCrossClub.put("clubCode", "EXTCLUB");
        rowCrossClub.put("title", "Lấn quyền CLB khác");
        rowCrossClub.put("tentativeTimeLabel", "~ T10/2026");

        Map<String, Object> rowBadUrl = new LinkedHashMap<>();
        rowBadUrl.put("clubCode", clubACode);
        rowBadUrl.put("title", "URL độc hại");
        rowBadUrl.put("tentativeTimeLabel", "~ T11/2026");
        rowBadUrl.put("planDocumentUrl", "javascript:alert(1)");

        Map<String, Object> rowUnknown = new LinkedHashMap<>();
        rowUnknown.put("clubCode", "UNKNOWN_UNIT_999");
        rowUnknown.put("title", "Đơn vị không tồn tại");
        rowUnknown.put("tentativeTimeLabel", "~ T12/2026");

        JsonNode imp = call(post("/api/v1/events/annual-plan/import"), officerToken, Map.of(
                "academicYear", "2026-2027",
                "dryRun", false,
                "items", List.of(rowSelfApprove, rowDup, rowCrossClub, rowBadUrl, rowUnknown)
        ), 200);
        assertThat(imp.path("createdCount").asInt()).isEqualTo(1);
        assertThat(imp.path("skippedDuplicateCount").asInt()).isEqualTo(1);
        assertThat(imp.path("failedCount").asInt()).isEqualTo(3);

        // Verify the non-approver row requesting OPEN_REGISTRATION was downgraded to PENDING_APPROVAL
        JsonNode officerPlan = call(get("/api/v1/events/annual-plan").param("academicYear", "2026-2027"),
                officerToken, null, 200);
        assertThat(officerPlan.path("total").asLong()).isEqualTo(1L);
        assertThat(officerPlan.at("/items/0/status").asText()).isEqualTo("PENDING_APPROVAL");

        // 12. Department-scoped officer (e.g. DEPARTMENT_HEAD) with event.create CAN import their own club's plan
        UUID deptHead = user("depthead.edge@vju.local");
        membership(deptHead, clubA);
        UUID deptId = department(clubA, "Ban Truyền thông");
        grant(deptHead, "event.create", "DEPARTMENT", null, deptId);
        grant(deptHead, "event.view", "DEPARTMENT", null, deptId);
        String deptHeadToken = token(deptHead);
        JsonNode deptImport = call(post("/api/v1/events/annual-plan/import"), deptHeadToken, Map.of(
                "academicYear", "2026-2027",
                "dryRun", false,
                "items", List.of(Map.of(
                        "clubCode", clubACode,
                        "title", "Kế hoạch truyền thông học kỳ 1",
                        "tentativeTimeLabel", "~ T10/2026",
                        "status", "PLAN_APPROVED"
                ))
        ), 200);
        assertThat(deptImport.path("createdCount").asInt()).isEqualTo(1);
        assertThat(deptImport.path("failedCount").asInt()).isZero();
    }
}
