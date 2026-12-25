package com.vju.club.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.vju.club.service.impl.EventCompletionScheduler;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** Club officers cannot bypass Youth Union approval, self-assign training points, or certify events not yet held. */
class EventApprovalGuardsApiTest extends ApiIntegrationTest {
    @Autowired EventCompletionScheduler completion;

    private Map<String, Object> eventBody(String status, OffsetDateTime start) {
        Map<String, Object> body = new HashMap<>(Map.of(
                "title", "Đêm nhạc kiểm thử duyệt",
                "eventType", "CLUB_EVENT",
                "location", "Hội trường A2",
                "startTime", start.toString(),
                "endTime", start.plusHours(2).toString(),
                "registrationDeadline", start.minusHours(1).toString(),
                "trainingPoints", 3
        ));
        if (status != null) body.put("status", status);
        return body;
    }

    private String clubOfficerToken() {
        membership(member, clubA);
        for (String key : List.of("event.view", "event.create", "event.update", "event.attendance", "event.attendance_edit")) {
            grant(member, key, "CLUB", clubA, null);
        }
        return memberToken;
    }

    @Test
    void clubOfficerEventsGoThroughYouthUnionApprovalAndPointsFreezeAfterwards() throws Exception {
        String officer = clubOfficerToken();
        OffsetDateTime start = OffsetDateTime.now().plusDays(10);

        problem(post("/api/v1/clubs/" + clubA + "/events"), officer, eventBody("OPEN_REGISTRATION", start),
                403, "EVENT_APPROVAL_REQUIRED");

        JsonNode created = call(post("/api/v1/clubs/" + clubA + "/events"), officer, eventBody(null, start), 201);
        assertThat(created.path("status").asText()).isEqualTo("PENDING_APPROVAL");
        UUID eventId = id(created);

        problem(patch("/api/v1/clubs/" + clubA + "/events/" + eventId), officer,
                Map.of("status", "OPEN_REGISTRATION"), 403, "EVENT_APPROVAL_REQUIRED");

        call(post("/api/v1/events/" + eventId + "/approve"), adminToken, Map.of(), 200);

        problem(patch("/api/v1/clubs/" + clubA + "/events/" + eventId), officer,
                Map.of("trainingPoints", 50), 403, "TRAINING_POINTS_LOCKED");
        call(patch("/api/v1/clubs/" + clubA + "/events/" + eventId), officer, Map.of("trainingPoints", 3), 200);
        call(patch("/api/v1/clubs/" + clubA + "/events/" + eventId), adminToken, Map.of("trainingPoints", 4), 200);
    }

    @Test
    void onlyYouthUnionApproversAreNotifiedAndSeeOtherClubsPlans() throws Exception {
        UUID doan = club("DOANVJU");
        UUID board = department(doan, "Ban Sự kiện");
        UUID officer = user("officer@test.local");
        UUID head = user("head@test.local");
        UUID plainMember = user("plain@test.local");
        for (UUID userId : List.of(officer, head, plainMember)) {
            membership(userId, doan);
            grant(userId, "event.view", "CLUB", doan, null);
            grant(userId, "club.view", "CLUB", doan, null);
        }
        grant(officer, "event.update", "CLUB", doan, null);
        grant(officer, "event.approve", "CLUB", doan, null);
        grant(head, "event.update", "DEPARTMENT", null, board);

        JsonNode pending = call(post("/api/v1/clubs/" + clubA + "/events"), clubOfficerToken(),
                eventBody(null, OffsetDateTime.now().plusDays(10)), 201);

        assertThat(db.queryForList("SELECT user_id FROM notifications WHERE reference_id = ? AND title LIKE 'Đề xuất sự kiện chờ duyệt%'",
                UUID.class, id(pending))).containsExactly(officer);

        assertThat(call(get("/api/v1/events/annual-plan"), token(officer), null, 200).toString()).contains(id(pending).toString());
        assertThat(call(get("/api/v1/events/annual-plan"), token(plainMember), null, 200).toString()).doesNotContain(id(pending).toString());
        problem(get("/api/v1/events/annual-plan").param("clubId", clubA.toString()), token(plainMember), null, 403, "PERMISSION_DENIED");

        call(get("/api/v1/events/approval-queue"), token(officer), null, 200);
        problem(get("/api/v1/events/approval-queue"), token(head), null, 403, "PERMISSION_DENIED");
    }

    @Test
    void anApproverCannotApproveOrOpenEventsOfAClubTheyHelpRun() throws Exception {
        UUID doan = club("DOANVJU");
        UUID both = user("both@test.local");
        UUID other = user("other@test.local");
        UUID updaterOnly = user("updater@test.local");
        grant(both, "event.approve", "CLUB", doan, null);
        grant(both, "event.update", "CLUB", clubA, null);
        grant(both, "event.create", "DEPARTMENT", null, depA1);
        grant(other, "event.approve", "CLUB", doan, null);
        grant(updaterOnly, "event.update", "CLUB", doan, null);
        OffsetDateTime start = OffsetDateTime.now().plusDays(10);
        UUID own = id(call(post("/api/v1/clubs/" + clubA + "/events"), clubOfficerToken(), eventBody(null, start), 201));

        problem(post("/api/v1/events/" + own + "/approve"), token(both), Map.of(), 403, "SELF_APPROVAL_NOT_ALLOWED");
        problem(patch("/api/v1/clubs/" + clubA + "/events/" + own), token(both), Map.of("status", "OPEN_REGISTRATION"),
                403, "EVENT_APPROVAL_REQUIRED");
        problem(post("/api/v1/events/" + own + "/approve"), token(updaterOnly), Map.of(), 403, "PERMISSION_DENIED");
        JsonNode imported = call(post("/api/v1/events/annual-plan/import"), token(both), Map.of(
                "academicYear", "2026-2027", "dryRun", false, "items", List.of(
                        Map.of("clubCode", "A", "title", "Kế hoạch CLB mình", "status", "PLAN_APPROVED"),
                        Map.of("clubCode", "B", "title", "Kế hoạch CLB khác", "status", "PLAN_APPROVED"))), 200);
        assertThat(imported.path("createdCount").asInt()).isEqualTo(2);
        assertThat(db.queryForObject("SELECT status FROM events WHERE title = 'Kế hoạch CLB mình'", String.class)).isEqualTo("PENDING_APPROVAL");
        assertThat(db.queryForObject("SELECT status FROM events WHERE title = 'Kế hoạch CLB khác'", String.class)).isEqualTo("PLAN_APPROVED");

        call(post("/api/v1/events/" + own + "/approve"), token(other), Map.of(), 200);
    }

    @Test
    void pastEventsAreCompletedAfterTheGracePeriod() throws Exception {
        UUID old = id(call(post("/api/v1/clubs/" + clubA + "/events"), adminToken, eventBody("OPEN_REGISTRATION", OffsetDateTime.now().plusDays(10)), 201));
        UUID recent = id(call(post("/api/v1/clubs/" + clubA + "/events"), adminToken, eventBody("OPEN_REGISTRATION", OffsetDateTime.now().plusDays(11)), 201));
        String shift = "UPDATE events SET start_time = start_time - ?::interval, end_time = end_time - ?::interval, registration_deadline = registration_deadline - ?::interval WHERE id = ?";
        db.update(shift, "14 days", "14 days", "14 days", old);
        db.update(shift, "12 days", "12 days", "12 days", recent);

        assertThat(completion.completePastEvents()).isEqualTo(1);
        assertThat(db.queryForObject("SELECT status FROM events WHERE id = ?", String.class, old)).isEqualTo("COMPLETED");
        assertThat(db.queryForObject("SELECT completed_at > now() - interval '1 minute' FROM events WHERE id = ?", Boolean.class, old)).isTrue();
        assertThat(db.queryForObject("SELECT status FROM events WHERE id = ?", String.class, recent)).isEqualTo("OPEN_REGISTRATION");
        assertThat(completion.completePastEvents()).isZero();
    }

    @Test
    void attendanceCannotBeImportedOrLockedBeforeTheEventStarts() throws Exception {
        JsonNode event = call(post("/api/v1/clubs/" + clubA + "/events"), adminToken,
                eventBody("OPEN_REGISTRATION", OffsetDateTime.now().plusDays(10)), 201);
        UUID eventId = id(event);

        problem(post("/api/v1/events/" + eventId + "/attendances/import"), adminToken, Map.of(
                "rows", List.of(Map.of("email", "member@test.local", "status", "PRESENT"))
        ), 409, "EVENT_NOT_STARTED");
        problem(post("/api/v1/events/" + eventId + "/attendances/lock"), adminToken, Map.of(), 409, "EVENT_NOT_STARTED");
    }
}
