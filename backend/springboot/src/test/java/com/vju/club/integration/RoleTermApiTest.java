package com.vju.club.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.vju.club.service.impl.RoleTermServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

class RoleTermApiTest extends ApiIntegrationTest {
    @Autowired RoleTermServiceImpl terms;

    private UUID role(String code) {
        return db.queryForObject("SELECT id FROM roles WHERE code = ?", UUID.class, code);
    }

    private JsonNode assignPresident(OffsetDateTime expiresAt) throws Exception {
        Map<String, Object> body = new HashMap<>(Map.of("roleId", role("CLUB_PRESIDENT"), "scope", "CLUB", "clubId", clubA));
        if (expiresAt != null) body.put("expiresAt", expiresAt.toString());
        return call(post("/api/v1/users/" + member + "/roles"), adminToken, body, 201);
    }

    private boolean memberCanUpdateClub() {
        return count("SELECT count(*) FROM effective_user_permissions WHERE user_id = ? AND permission_key = 'club.update'", member) > 0;
    }

    @Test
    void aTermEndsByItselfAndIsThenRecorded() throws Exception {
        UUID assignment = id(assignPresident(OffsetDateTime.now().plusDays(5)));
        assertThat(memberCanUpdateClub()).isTrue();
        assertThat(terms.processExpiries()).isZero();
        assertThat(terms.processExpiries()).isZero();
        assertThat(count("SELECT count(*) FROM notifications WHERE user_id = ? AND title = 'Vai trò sắp hết hạn'", member)).isEqualTo(1);

        db.update("UPDATE user_roles SET granted_at = now() - interval '2 days', expires_at = now() - interval '1 minute' WHERE id = ?", assignment);
        assertThat(memberCanUpdateClub()).as("before the clean-up job runs").isFalse();
        problem(patch("/api/v1/clubs/" + clubA), memberToken, Map.of("description", "x"), 403, "PERMISSION_DENIED");

        db.update("UPDATE user_roles SET granted_by = NULL WHERE id = ?", assignment); // as for roles the system gives
        assertThat(terms.processExpiries()).isEqualTo(1);
        assertThat(count("SELECT count(*) FROM user_roles WHERE id = ? AND revoked_at IS NOT NULL", assignment)).isEqualTo(1);
        assertThat(count("SELECT count(*) FROM audit_logs WHERE action = 'ROLE_EXPIRED' AND resource_id = ?", assignment)).isEqualTo(1);
        assertThat(count("SELECT count(*) FROM permission_audit_logs WHERE target_user_id = ? AND action = 'REVOKE'", member)).isEqualTo(1);
    }

    @Test
    void termsAreValidatedAndNobodyExtendsTheirOwn() throws Exception {
        Map<String, Object> admin = Map.of("roleId", role("SYSTEM_ADMIN"), "scope", "GLOBAL",
                "expiresAt", OffsetDateTime.now().plusDays(5).toString());
        db.update("INSERT INTO user_roles(user_id, role_id, scope, granted_by) VALUES (?, ?, 'GLOBAL', ?)", this.admin, role("SYSTEM_ADMIN"), this.admin);
        problem(post("/api/v1/users/" + member + "/roles"), adminToken, admin, 400, "SYSTEM_ADMIN_CANNOT_EXPIRE");
        problem(post("/api/v1/users/" + member + "/roles"), adminToken, Map.of("roleId", role("CLUB_PRESIDENT"), "scope", "CLUB",
                "clubId", clubA, "expiresAt", OffsetDateTime.now().minusDays(1).toString()), 400, "INVALID_ROLE_EXPIRY");

        UUID assignment = id(assignPresident(OffsetDateTime.now().plusDays(5)));
        String url = "/api/v1/users/" + member + "/roles/" + assignment;
        Map<String, Object> longer = Map.of("expiresAt", OffsetDateTime.now().plusYears(1).toString());
        problem(patch(url), memberToken, longer, 403, "CANNOT_CHANGE_OWN_TERM");
        UUID stranger = user("stranger@test.local");
        grant(stranger, "permission.assign", "CLUB", clubB, null);
        problem(patch(url), token(stranger), longer, 403, "PERMISSION_DENIED");

        call(patch(url), adminToken, longer, 200);
        Map<String, Object> none = new HashMap<>();
        none.put("expiresAt", null);
        assertThat(call(patch(url), adminToken, none, 200).path("expiresAt").isNull()).isTrue();
        assertThat(count("SELECT count(*) FROM audit_logs WHERE action = 'ROLE_TERM_CHANGED'")).isEqualTo(2);
    }

    @Test
    void systemAdministratorsNeedTwoFactorForRoleChangesOnceMailWorks() throws Exception {
        db.update("INSERT INTO user_roles(user_id, role_id, scope, granted_by) VALUES (?, ?, 'GLOBAL', ?)", admin, role("SYSTEM_ADMIN"), admin);
        assignPresident(null); // no mail server configured: codes could not arrive, so nothing is demanded

        db.update("UPDATE system_settings SET smtp_host = 'localhost', smtp_from_email = 'test@test.local'");
        UUID other = user("other@test.local");
        Map<String, Object> body = Map.of("roleId", role("CLUB_PRESIDENT"), "scope", "CLUB", "clubId", clubB);
        problem(post("/api/v1/users/" + other + "/roles"), adminToken, body, 403, "TWO_FACTOR_SETUP_REQUIRED");
        call(get("/api/v1/roles/assignments"), adminToken, null, 200);

        call(patch("/api/v1/users/me/2fa"), adminToken, Map.of("enabled", true), 200);
        problem(post("/api/v1/users/" + other + "/roles"), adminToken, body, 403, "TWO_FACTOR_REQUIRED");
        problem(patch("/api/v1/users/me/2fa"), adminToken, Map.of("enabled", false), 403, "TWO_FACTOR_MANDATORY");
        problem(patch("/api/v1/users/me"), adminToken, Map.of("twoFactorEnabled", false), 403, "TWO_FACTOR_MANDATORY");
    }

    @Test
    void theReviewListsHoldersAndFlagsRisks() throws Exception {
        UUID assignment = id(assignPresident(OffsetDateTime.now().plusDays(5)));
        db.update("UPDATE user_roles SET granted_by = NULL WHERE id = ?", assignment); // as for roles the system gives
        UUID plain = user("plain@test.local");
        db.update("INSERT INTO user_roles(user_id, role_id, scope, club_id, granted_by) VALUES (?, ?, 'CLUB', ?, ?)",
                plain, role("CLUB_MEMBER"), clubB, admin);
        String url = "/api/v1/roles/assignments";

        JsonNode all = call(get(url), adminToken, null, 200);
        assertThat(all.path("total").asInt()).as("plain members are not listed by default").isEqualTo(1);
        assertThat(all.at("/items/0/clubCode").asText()).isEqualTo("A");
        assertThat(call(get(url).param("roleId", role("CLUB_MEMBER").toString()), adminToken, null, 200).path("total").asInt()).isEqualTo(1);
        for (String filter : new String[]{"EXPIRING", "NO_TWO_FACTOR"}) {
            assertThat(call(get(url).param("filter", filter), adminToken, null, 200).path("total").asInt()).as(filter).isEqualTo(1);
        }
        assertThat(call(get(url).param("filter", "INACTIVE_ACCOUNT"), adminToken, null, 200).path("total").asInt()).isZero();
        assertThat(call(get(url).param("search", "member@"), adminToken, null, 200).path("total").asInt()).isEqualTo(1);

        // The president holds permission.view for the club only, which is not enough to see every officer in the school.
        problem(get(url), memberToken, null, 403, "PERMISSION_DENIED");
    }
}
