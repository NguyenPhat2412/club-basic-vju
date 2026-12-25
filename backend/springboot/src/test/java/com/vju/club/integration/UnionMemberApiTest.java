package com.vju.club.integration;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

class UnionMemberApiTest extends ApiIntegrationTest {
    private static final String BOOK = "/api/v1/union-members";
    private static final String VIEW = "report.training_points.view";
    private UUID union;

    @BeforeEach
    void emptyBook() {
        db.update("DELETE FROM union_members"); // no FK to users, so the shared reset leaves it alone
        union = club("DOANVJU");
    }

    private static Map<String, Object> row(String code, String name, String cohort, String branch, String status) {
        return Map.of("studentCode", code, "fullName", name, "cohort", cohort, "branch", branch, "bookStatus", status);
    }

    private JsonNode save(String token, Object... rows) throws Exception {
        return call(post(BOOK + "/import"), token, Map.of("rows", List.of(rows)), 200);
    }

    @Test
    void officerImportsFiltersUpdatesAndDeletes() throws Exception {
        grant(member, VIEW, "CLUB", union, null);
        grant(member, "member.update", "CLUB", union, null);

        JsonNode result = save(memberToken,
                row("vj001", "Nguyễn An", "K22", "Chi đoàn BCSE", ""),
                row("VJ002", "Trần Bình", "K23", "Chi đoàn BJS", "SUBMITTED"),
                row("VJ001", "Trùng", "K22", "Chi đoàn BCSE", ""),
                row("VJ003", "Thiếu chi đoàn", "K22", "", ""),
                row("VJ004", "Sai", "K22", "Chi đoàn BCSE", "LOST"),
                row("", "Không mã", "K22", "Chi đoàn BCSE", ""));
        assertThat(result.path("createdCount").asInt()).isEqualTo(2);
        assertThat(result.path("errors").findValuesAsText("rowNumber")).containsExactly("3", "4", "5", "6");

        JsonNode all = call(get(BOOK), memberToken, null, 200);
        assertThat(all.path("total").asInt()).isEqualTo(2);
        assertThat(all.at("/items/0/studentCode").asText()).isEqualTo("VJ001");
        assertThat(all.at("/items/0/bookStatus").asText()).isEqualTo("NOT_SUBMITTED");
        assertThat(all.path("branches")).hasSize(2);

        // Blank fields keep what is stored.
        JsonNode update = save(memberToken, row("VJ001", "", "", "", "SUBMITTED"));
        assertThat(update.path("updatedCount").asInt()).isEqualTo(1);
        JsonNode found = call(get(BOOK).param("search", "nguyễn").param("cohort", "K22")
                .param("branch", "Chi đoàn BCSE").param("bookStatus", "SUBMITTED"), memberToken, null, 200);
        assertThat(found.path("total").asInt()).isEqualTo(1);
        assertThat(found.at("/items/0/fullName").asText()).isEqualTo("Nguyễn An");

        UUID memberId = id(found.at("/items/0"));
        call(delete(BOOK + "/" + memberId), memberToken, null, 204);
        problem(delete(BOOK + "/" + memberId), memberToken, null, 404, "UNION_MEMBER_NOT_FOUND");
        assertThat(count("SELECT count(*) FROM audit_logs WHERE action IN ('UNION_MEMBERS_SAVED', 'UNION_MEMBER_DELETED')"))
                .isEqualTo(3);
    }

    @Test
    void otherClubsAndDepartmentOfficersAreRefusedAndViewersCannotEdit() throws Exception {
        save(adminToken, row("VJ001", "Nguyễn An", "K22", "Chi đoàn BCSE", ""));
        UUID unionDepartment = department(union, "Ban Văn phòng");
        problem(get(BOOK), memberToken, null, 403, "PERMISSION_DENIED");

        grant(member, VIEW, "CLUB", clubA, null);
        grant(member, "member.update", "CLUB", clubA, null);
        grant(member, VIEW, "DEPARTMENT", null, unionDepartment);
        problem(get(BOOK), memberToken, null, 403, "PERMISSION_DENIED");

        grant(member, VIEW, "CLUB", union, null);
        JsonNode list = call(get(BOOK), memberToken, null, 200);
        problem(post(BOOK + "/import"), memberToken,
                Map.of("rows", List.of(row("VJ002", "B", "K22", "X", ""))), 403, "PERMISSION_DENIED");
        problem(delete(BOOK + "/" + id(list.at("/items/0"))), memberToken, null, 403, "PERMISSION_DENIED");
    }

    @Test
    void studentSeesOnlyTheirOwnRecord() throws Exception {
        save(adminToken, row("VJ001", "Nguyễn An", "K22", "Chi đoàn BCSE", "SUBMITTED"));
        call(get("/api/v1/users/me/union-member"), memberToken, null, 204);
        db.update("UPDATE users SET student_code = 'vj001' WHERE id = ?", member);
        JsonNode mine = call(get("/api/v1/users/me/union-member"), memberToken, null, 200);
        assertThat(mine.path("fullName").asText()).isEqualTo("Nguyễn An");
        assertThat(mine.path("bookStatus").asText()).isEqualTo("SUBMITTED");
    }
}
