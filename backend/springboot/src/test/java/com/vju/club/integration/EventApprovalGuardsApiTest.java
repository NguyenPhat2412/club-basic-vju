package com.vju.club.integration;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** Club officers cannot bypass Youth Union approval, self-assign training points, or certify events not yet held. */
class EventApprovalGuardsApiTest extends ApiIntegrationTest {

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
