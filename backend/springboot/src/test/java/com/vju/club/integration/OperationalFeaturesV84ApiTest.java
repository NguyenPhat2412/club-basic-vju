package com.vju.club.integration;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** V84 member import, event conflicts and finance receipts against real PostgreSQL. */
class OperationalFeaturesV84ApiTest extends ApiIntegrationTest {
    private static final OffsetDateTime START = OffsetDateTime.now(ZoneOffset.UTC).plusDays(10).withNano(0);

    private UUID event(UUID clubId, String title, String status, boolean open) throws Exception {
        UUID eventId = id(call(post("/api/v1/clubs/" + clubId + "/events"), adminToken, Map.of(
                "title", title,
                "eventType", "CLUB_EVENT",
                "location", "Hội trường A2",
                "startTime", START.toString(),
                "endTime", START.plusHours(2).toString(),
                "registrationDeadline", START.minusHours(1).toString(),
                "allowPublicAttendees", open,
                "status", status), 201));
        return eventId;
    }

    private JsonNode conflicts(String session, UUID exclude) throws Exception {
        var request = get("/api/v1/events/conflicts")
                .param("startTime", START.plusMinutes(30).toString())
                .param("endTime", START.plusHours(3).toString())
                .param("location", "hoi truong a2");
        if (exclude != null) request.param("excludeEventId", exclude.toString());
        return call(request, session, null, 200);
    }

    @Test
    void conflictCheckHidesOtherClubsUnpublishedPlans() throws Exception {
        event(clubB, "Bản nháp bí mật", "DRAFT", true);
        event(clubB, "Kế hoạch chờ duyệt", "PENDING_APPROVAL", true);
        event(clubB, "Họp nội bộ", "OPEN_REGISTRATION", false);
        UUID published = event(clubB, "Hội thảo công khai", "OPEN_REGISTRATION", true);
        event(clubA, "Bản nháp của CLB A", "DRAFT", true);

        problem(get("/api/v1/events/conflicts")
                .param("startTime", START.toString())
                .param("endTime", START.plusHours(2).toString()), memberToken, null, 403, "PERMISSION_DENIED");

        grant(member, "event.create", "CLUB", clubA, null);
        membership(member, clubA);
        JsonNode seen = conflicts(memberToken, null);
        assertThat(seen.path("hasVenueConflict").asBoolean()).isTrue();
        assertThat(seen.path("conflicts").findValuesAsText("title")).containsExactlyInAnyOrder(
                "Sự kiện nội bộ hoặc chưa công bố", "Sự kiện nội bộ hoặc chưa công bố",
                "Hội thảo công khai", "Bản nháp của CLB A");
        for (JsonNode item : seen.path("conflicts")) {
            boolean hidden = item.path("title").asText().startsWith("Sự kiện nội bộ");
            assertThat(item.path("status").isTextual()).isEqualTo(!hidden);
            assertThat(item.path("reason").asText().contains("Hội trường")).isEqualTo(!hidden);
        }

        assertThat(conflicts(adminToken, null).path("totalConflicts").asInt()).isEqualTo(5);
        assertThat(conflicts(adminToken, published).path("totalConflicts").asInt()).isEqualTo(4);
    }

    @Test
    void memberImportReportsUnknownDepartmentButKeepsTheMember() throws Exception {
        UUID first = user("first@st.vju.ac.vn");
        UUID second = user("second@st.vju.ac.vn");
        JsonNode result = call(post("/api/v1/clubs/" + clubA + "/memberships/import"), adminToken, Map.of("rows", List.of(
                Map.of("email", "first@st.vju.ac.vn", "departmentName", "a1"),
                Map.of("email", "second@st.vju.ac.vn", "departmentName", "Ban Không Có"),
                Map.of("email", "missing@st.vju.ac.vn"))), 200);

        assertThat(result.path("importedCount").asInt()).isEqualTo(2);
        assertThat(result.path("departmentAssignedCount").asInt()).isEqualTo(1);
        assertThat(result.path("errors").findValuesAsText("code"))
                .containsExactly("DEPARTMENT_NOT_FOUND", "USER_NOT_FOUND");
        assertThat(count("SELECT count(*) FROM memberships WHERE club_id = ? AND user_id IN (?, ?) AND status = 'ACTIVE'",
                clubA, first, second)).isEqualTo(2);
        problem(post("/api/v1/clubs/" + clubA + "/memberships/import"), memberToken,
                Map.of("rows", List.of(Map.of("email", "first@st.vju.ac.vn"))), 403, "PERMISSION_DENIED");
    }

    @Test
    void financeReceiptRoundTripsAndStaysInsideItsClub() throws Exception {
        byte[] png = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0};
        var upload = multipart("/api/v1/clubs/" + clubA + "/finance/receipts");
        upload.file(new MockMultipartFile("file", "bill.png", "image/png", png));
        JsonNode stored = call(upload, adminToken, null, 201);
        Map<String, Object> body = Map.of("txType", "EXPENSE", "category", "OTHER", "title", "In banner",
                "amountVnd", 100000,
                "receiptStorageKey", stored.path("receiptStorageKey").asText(),
                "receiptFileName", "bill.png", "receiptContentType", "image/png");

        problem(post("/api/v1/clubs/" + clubB + "/finance"), adminToken, body, 400, "INVALID_RECEIPT_KEY");
        UUID txId = id(call(post("/api/v1/clubs/" + clubA + "/finance"), adminToken, body, 201));

        String receipt = "/api/v1/clubs/" + clubA + "/finance/" + txId + "/receipt";
        MockHttpServletResponse download = send(get(receipt), adminToken, null);
        assertThat(download.getStatus()).isEqualTo(200);
        assertThat(download.getContentAsByteArray()).isEqualTo(png);
        problem(get(receipt), memberToken, null, 403, "PERMISSION_DENIED");
    }
}
