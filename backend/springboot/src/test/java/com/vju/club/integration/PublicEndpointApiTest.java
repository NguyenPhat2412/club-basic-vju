package com.vju.club.integration;

import com.vju.club.config.SecurityConfigAccess;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

class PublicEndpointApiTest extends ApiIntegrationTest {
    @Autowired @Qualifier("requestMappingHandlerMapping") RequestMappingHandlerMapping handlerMapping;

    @Test
    void exactlyTheAnnotatedHandlersArePublic() {
        assertThat(SecurityConfigAccess.publicRoutes(handlerMapping)).containsExactlyInAnyOrder(
                "POST /api/v1/auth/login", "POST /api/v1/auth/register",
                "POST /api/v1/auth/forgot-password", "POST /api/v1/auth/reset-password",
                "POST /api/v1/auth/2fa/send", "POST /api/v1/auth/2fa/verify",
                "GET /api/v1/auth/csrf", "POST /api/v1/auth/google", "GET /api/v1/auth/google/config",
                "GET /api/v1/api-catalog", "GET /api-docs/phase1.yaml",
                "GET /api/v1/public/clubs", "GET /api/v1/public/clubs/categories", "GET /api/v1/public/clubs/{clubId}",
                "GET /api/v1/public/clubs/{clubId}/logo", "GET /api/v1/public/clubs/{clubId}/cover",
                "GET /api/v1/public/clubs/{clubId}/posts", "GET /api/v1/public/clubs/{clubId}/follow-status",
                "GET /api/v1/public/events",
                "GET /api/v1/public/events/{eventId}/booths",
                "GET /api/v1/public/events/covers/{fileName}",
                "GET /api/v1/public/certificates/verify/{certificateCode}",
                "GET /api/v1/public/certificates/proof/{token}",
                "GET /api/v1/public/certificates/templates/{fileName}",
                "GET /api/v1/public/clubs/{clubId}/facebook-posts",
                "GET /api/v1/integrations/facebook/oauth/callback",
                "GET /api/v1/public/avatars/{fileName}",
                "GET /api/v1/public/system-status",
                "POST /api/v1/public/telegram/webhook",
                "GET /api/v1/invitations/{token}",
                "GET /api/v1/public/i18n/translations", "POST /api/v1/public/i18n/translate-batch");
    }

    @Test
    void publicRoutesWorkWithoutASessionAndOthersDoNot() throws Exception {
        call(get("/api/v1/api-catalog"), null, null, 200);
        call(get("/api/v1/public/clubs"), null, null, 200);
        call(get("/api/v1/public/clubs/" + clubA), null, null, 200);
        call(get("/api/v1/public/events"), null, null, 200);
        call(post("/api/v1/auth/forgot-password"), null, Map.of("email", "ghost@test.local"), 200);
        problem(post("/api/v1/auth/reset-password"), null,
                Map.of("email", "ghost@test.local", "otp", "123456", "newPassword", "BrandNew123!"),
                400, "OTP_INVALID");
        problem(post("/api/v1/auth/login"), null, Map.of("email", "member@test.local", "password", "wrong-password"),
                401, "INVALID_CREDENTIALS");
        problem(get("/api/v1/auth/me"), null, null, 401, "UNAUTHORIZED");
        problem(get("/api/v1/clubs"), null, null, 401, "UNAUTHORIZED");
        call(post("/api/v1/auth/logout"), null, null, 204);
        problem(get("/api/v1/auth/login"), null, null, 401, "UNAUTHORIZED");
    }
}
