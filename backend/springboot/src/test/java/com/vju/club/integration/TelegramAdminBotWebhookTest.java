package com.vju.club.integration;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

class TelegramAdminBotWebhookTest extends ApiIntegrationTest {
    @Autowired
    private JdbcTemplate jdbcTemplate;

    private void enableInteractiveBot(String chatId, String secret, String adminUserIds) {
        jdbcTemplate.update(
                "UPDATE system_settings SET telegram_enabled = TRUE, telegram_bot_token = '123:test-token', "
                        + "telegram_chat_id = ?, telegram_bot_interactive_enabled = TRUE, "
                        + "telegram_webhook_secret = ?, telegram_admin_user_ids = ?",
                chatId, secret, adminUserIds);
    }

    @Test
    void webhookEnforces3LayerSecurityAndExecutesAdminButtonAndReplyActions() throws Exception {
        String chatId = "-100999888777";
        String secret = "super-secret-webhook-token-32bytes";
        enableInteractiveBot(chatId, secret, "111222333");

        // 1. Missing or wrong X-Telegram-Bot-Api-Secret-Token -> 403 TELEGRAM_WEBHOOK_FORBIDDEN
        problem(post("/api/v1/public/telegram/webhook"), null, Map.of("update_id", 1), 403, "TELEGRAM_WEBHOOK_FORBIDDEN");
        problem(post("/api/v1/public/telegram/webhook").header("X-Telegram-Bot-Api-Secret-Token", "wrong-secret"),
                null, Map.of("update_id", 2), 403, "TELEGRAM_WEBHOOK_FORBIDDEN");

        // 2. Create a Support Ticket as student, then resolve it via Telegram Inline Button + Reply!
        UUID studentId = user("tg.student@vju.local");
        String studentToken = token(studentId);
        JsonNode ticket = call(post("/api/v1/support/tickets"), studentToken, Map.of(
                "title", "Lỗi không mở được lịch CLB",
                "description", "Khi em bấm vào lịch sự kiện trên điện thoại bị đứng màn hình",
                "category", "BUG",
                "severity", "HIGH",
                "pagePath", "/events"
        ), 201);
        String ticketId = ticket.path("id").asText();
        String ticketCode = ticket.path("ticketCode").asText();

        // Unauthorized Telegram user ID clicking button -> ignored cleanly (200 ok, ticket stays OPEN)
        call(post("/api/v1/public/telegram/webhook").header("X-Telegram-Bot-Api-Secret-Token", secret),
                null, Map.of(
                        "update_id", 3,
                        "callback_query", Map.of(
                                "id", "cb-unauth",
                                "from", Map.of("id", 999999999L, "username", "intruder"),
                                "data", "tk:rs:" + ticketId,
                                "message", Map.of("message_id", 10, "chat", Map.of("id", Long.parseLong(chatId)))
                        )
                ), 200);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM support_tickets WHERE id = ?::uuid",
                String.class, ticketId)).isEqualTo("OPEN");

        // Authorized Admin Telegram user clicks [👀 Nhận xử lý] -> ticket becomes IN_PROGRESS
        call(post("/api/v1/public/telegram/webhook").header("X-Telegram-Bot-Api-Secret-Token", secret),
                null, Map.of(
                        "update_id", 4,
                        "callback_query", Map.of(
                                "id", "cb-claim",
                                "from", Map.of("id", 111222333L, "username", "vju_admin"),
                                "data", "tk:ip:" + ticketId,
                                "message", Map.of("message_id", 11, "chat", Map.of("id", Long.parseLong(chatId)))
                        )
                ), 200);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM support_tickets WHERE id = ?::uuid",
                String.class, ticketId)).isEqualTo("IN_PROGRESS");

        // Admin replies directly to the ticket message with #done -> updates adminNote & marks RESOLVED
        call(post("/api/v1/public/telegram/webhook").header("X-Telegram-Bot-Api-Secret-Token", secret),
                null, Map.of(
                        "update_id", 5,
                        "message", Map.of(
                                "message_id", 12,
                                "chat", Map.of("id", Long.parseLong(chatId)),
                                "from", Map.of("id", 111222333L, "username", "vju_admin"),
                                "text", "#done Đã vá lỗi hiển thị trên Safari iOS",
                                "reply_to_message", Map.of("text", "Phiếu hỗ trợ mới [" + ticketCode + "]")
                        )
                ), 200);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM support_tickets WHERE id = ?::uuid",
                String.class, ticketId)).isEqualTo("RESOLVED");
        assertThat(jdbcTemplate.queryForObject("SELECT admin_note FROM support_tickets WHERE id = ?::uuid",
                String.class, ticketId)).contains("Safari iOS");

        // 3. Club submits tentative annual-plan event -> Admin approves directly from Telegram button -> PLAN_APPROVED
        UUID officer = user("tg.officer@vju.local");
        membership(officer, clubA);
        grant(officer, "event.create", "CLUB", clubA, null);
        grant(officer, "event.update", "CLUB", clubA, null);
        String officerToken = token(officer);
        JsonNode ev = call(post("/api/v1/clubs/" + clubA + "/events"), officerToken, Map.of(
                "title", "Hội trại Giao lưu 2027",
                "academicYear", "2026-2027",
                "tentativeTimeLabel", "~ T5/2027"
        ), 201);
        String eventId = ev.path("id").asText();
        call(post("/api/v1/clubs/" + clubA + "/events/" + eventId + "/submit-approval"),
                officerToken, Map.of("note", "Xin duyệt qua Bot"), 200);

        call(post("/api/v1/public/telegram/webhook").header("X-Telegram-Bot-Api-Secret-Token", secret),
                null, Map.of(
                        "update_id", 6,
                        "callback_query", Map.of(
                                "id", "cb-approve",
                                "from", Map.of("id", 111222333L, "username", "vju_admin"),
                                "data", "ev:ap:" + eventId,
                                "message", Map.of("message_id", 13, "chat", Map.of("id", Long.parseLong(chatId)))
                        )
                ), 200);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM events WHERE id = ?::uuid",
                String.class, eventId)).isEqualTo("PLAN_APPROVED");

        // 4. Admin toggles Maintenance Mode ON via 2-step confirmation button -> system_settings updated
        call(post("/api/v1/public/telegram/webhook").header("X-Telegram-Bot-Api-Secret-Token", secret),
                null, Map.of(
                        "update_id", 7,
                        "callback_query", Map.of(
                                "id", "cb-maint",
                                "from", Map.of("id", 111222333L, "username", "vju_admin"),
                                "data", "maint:confirm:on",
                                "message", Map.of("message_id", 14, "chat", Map.of("id", Long.parseLong(chatId)))
                        )
                ), 200);
        assertThat(jdbcTemplate.queryForObject("SELECT maintenance_mode FROM system_settings LIMIT 1", Boolean.class))
                .isTrue();

        // 5. Admin blocks an IP via slash command /block -> active in blocked_ips
        call(post("/api/v1/public/telegram/webhook").header("X-Telegram-Bot-Api-Secret-Token", secret),
                null, Map.of(
                        "update_id", 8,
                        "message", Map.of(
                                "message_id", 15,
                                "chat", Map.of("id", Long.parseLong(chatId)),
                                "from", Map.of("id", 111222333L, "username", "vju_admin"),
                                "text", "/block 203.0.113.42 Brute-force test"
                        )
                ), 200);
        JsonNode blocked = call(get("/api/v1/system-settings/blocked-ips"), adminToken, null, 200);
        assertThat(blocked.toString()).contains("203.0.113.42");

        // 6. Slash commands /status, /logs, /menu succeed cleanly without error
        for (String cmd : new String[]{"/menu", "/status", "/tickets", "/queue", "/logs 5", "/security", "/maintenance"}) {
            call(post("/api/v1/public/telegram/webhook").header("X-Telegram-Bot-Api-Secret-Token", secret),
                    null, Map.of(
                            "update_id", 20,
                            "message", Map.of(
                                    "message_id", 20,
                                    "chat", Map.of("id", Long.parseLong(chatId)),
                                    "from", Map.of("id", 111222333L, "username", "vju_admin"),
                                    "text", cmd
                            )
                    ), 200);
        }
    }
}
