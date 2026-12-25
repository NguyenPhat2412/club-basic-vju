package com.vju.club.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vju.club.config.RuntimeIntegrationConfig;
import com.vju.club.error.ApiException;
import com.vju.club.service.TelegramAlertService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Service
@Slf4j
@RequiredArgsConstructor
public class TelegramAlertServiceImpl implements TelegramAlertService {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final DateTimeFormatter VN_TIME =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss 'ICT'").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));
    private static final int MAX_COOLDOWN_ENTRIES = 2_000;
    private static final int MAX_TELEGRAM_TEXT_LEN = 3_900;

    private final RuntimeIntegrationConfig runtimeIntegrationConfig;
    private final Clock clock;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();
    private final ExecutorService executor = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "telegram-alert-sender");
        t.setDaemon(true);
        return t;
    });
    private final ConcurrentHashMap<String, Instant> lastSentByKey = new ConcurrentHashMap<>();

    @Override
    public void sendTestMessage(String triggeredByEmail, String ipAddress) {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isConfigured()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_NOT_CONFIGURED",
                    "Telegram Bot Token and Chat ID must be configured first");
        }
        String text = """
                <b>[VJU ClubHub · %s] Kiểm tra kết nối Telegram thành công</b>
                • Thực hiện bởi: <code>%s</code>
                • Địa chỉ IP: <code>%s</code>
                • Thời gian: <code>%s</code>
                • Trạng thái cảnh báo: <b>%s</b>
                • Điều khiển Admin 2 chiều: <b>%s</b>"""
                .formatted(
                        escapeHtml(cfg.envLabel()),
                        escapeHtml(triggeredByEmail == null ? "admin" : triggeredByEmail),
                        escapeHtml(ipAddress == null ? "unknown" : ipAddress),
                        VN_TIME.format(clock.instant()),
                        cfg.enabled() ? "Đang bật" : "Đang tắt (chỉ thử kết nối)",
                        cfg.isInteractiveActive() ? "Đang hoạt động" : "Chưa bật");
        List<List<InlineButton>> buttons = cfg.isInteractiveActive()
                ? List.of(List.of(new InlineButton("📋 Mở Menu Admin", "menu:home"),
                new InlineButton("🏥 Kiểm tra Service", "sys:status")))
                : null;
        callSendMessage(cfg, cfg.chatId(), cfg.threadId(), text, buttons, true);
    }

    @Override
    public void sendAlertAsync(String dedupeKey, String title, String htmlBody) {
        sendInteractiveAlertAsync(dedupeKey, title, htmlBody, null);
    }

    @Override
    public void sendInteractiveAlertAsync(
            String dedupeKey,
            String title,
            String htmlBody,
            List<List<InlineButton>> keyboard) {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isActive()) {
            return;
        }
        Instant now = clock.instant();
        if (dedupeKey != null && !dedupeKey.isBlank()) {
            evictStaleIfNeeded(now, cfg.cooldownSeconds());
            Instant previous = lastSentByKey.get(dedupeKey);
            if (previous != null && previous.plusSeconds(cfg.cooldownSeconds()).isAfter(now)) {
                return;
            }
            lastSentByKey.put(dedupeKey, now);
        }
        String text = "<b>[VJU ClubHub · " + escapeHtml(cfg.envLabel()) + "] " + escapeHtml(title) + "</b>\n"
                + htmlBody
                + "\n• Thời gian: <code>" + VN_TIME.format(now) + "</code>";
        List<List<InlineButton>> effectiveKeyboard = cfg.isInteractiveActive() ? keyboard : null;
        CompletableFuture.runAsync(
                () -> callSendMessage(cfg, cfg.chatId(), cfg.threadId(), text, effectiveKeyboard, false),
                executor);
    }

    @Override
    public void sendDirectMessage(String chatId, String threadId, String htmlText, List<List<InlineButton>> keyboard) {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isConfigured()) return;
        String targetChat = (chatId == null || chatId.isBlank()) ? cfg.chatId() : chatId;
        String targetThread = (threadId == null || threadId.isBlank()) ? cfg.threadId() : threadId;
        CompletableFuture.runAsync(
                () -> callSendMessage(cfg, targetChat, targetThread, htmlText, keyboard, false),
                executor);
    }

    @Override
    public void editMessage(String chatId, long messageId, String htmlText, List<List<InlineButton>> keyboard) {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isConfigured()) return;
        CompletableFuture.runAsync(() -> {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("chat_id", chatId);
            payload.put("message_id", messageId);
            payload.put("text", truncate(htmlText));
            payload.put("parse_mode", "HTML");
            payload.put("disable_web_page_preview", true);
            if (keyboard != null) {
                payload.put("reply_markup", toReplyMarkup(keyboard));
            }
            callApi(cfg, "editMessageText", payload, false);
        }, executor);
    }

    @Override
    public void answerCallback(String callbackQueryId, String text, boolean showAlert) {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isConfigured() || callbackQueryId == null || callbackQueryId.isBlank()) return;
        CompletableFuture.runAsync(() -> {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("callback_query_id", callbackQueryId);
            if (text != null && !text.isBlank()) {
                payload.put("text", text.length() > 190 ? text.substring(0, 190) : text);
            }
            payload.put("show_alert", showAlert);
            callApi(cfg, "answerCallbackQuery", payload, false);
        }, executor);
    }

    @Override
    public WebhookStatus registerWebhook(String webhookUrl, String secretToken) {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isConfigured()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_NOT_CONFIGURED",
                    "Telegram Bot Token and Chat ID must be configured first");
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("url", webhookUrl);
        payload.put("secret_token", secretToken);
        payload.put("allowed_updates", List.of("message", "callback_query"));
        payload.put("drop_pending_updates", false);
        callApi(cfg, "setWebhook", payload, true);
        registerBotCommandsBestEffort(cfg);
        return inspectWebhook();
    }

    @Override
    public void deleteWebhook() {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isConfigured()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_NOT_CONFIGURED",
                    "Telegram Bot Token and Chat ID must be configured first");
        }
        callApi(cfg, "deleteWebhook", Map.of("drop_pending_updates", false), true);
    }

    @Override
    public WebhookStatus inspectWebhook() {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isConfigured()) {
            return new WebhookStatus(false, cfg.botInteractiveEnabled(), "", 0, null);
        }
        JsonNode root = callApi(cfg, "getWebhookInfo", Map.of(), false);
        if (root == null || !root.path("ok").asBoolean(false)) {
            return new WebhookStatus(cfg.isInteractiveActive(), cfg.botInteractiveEnabled(), "", 0, "Could not query getWebhookInfo");
        }
        JsonNode result = root.path("result");
        String url = result.path("url").asText("");
        int pending = result.path("pending_update_count").asInt(0);
        String lastErr = result.hasNonNull("last_error_message") ? result.path("last_error_message").asText() : null;
        return new WebhookStatus(!url.isBlank(), cfg.botInteractiveEnabled(), url, pending, lastErr);
    }

    private void registerBotCommandsBestEffort(RuntimeIntegrationConfig.EffectiveTelegram cfg) {
        List<Map<String, String>> commands = List.of(
                Map.of("command", "menu", "description", "Mở bảng điều khiển Admin"),
                Map.of("command", "status", "description", "Kiểm tra tình trạng Service & DB"),
                Map.of("command", "tickets", "description", "Danh sách phiếu hỗ trợ đang mở"),
                Map.of("command", "queue", "description", "Hàng đợi duyệt Sự kiện / Kế hoạch năm"),
                Map.of("command", "logs", "description", "Xem nhật ký hệ thống mới nhất"),
                Map.of("command", "security", "description", "Bảo mật & danh sách IP đang chặn"),
                Map.of("command", "maintenance", "description", "Bật/tắt chế độ bảo trì hệ thống"),
                Map.of("command", "help", "description", "Hướng dẫn lệnh & thao tác nhanh"));
        callApi(cfg, "setMyCommands", Map.of("commands", commands), false);
    }

    private void callSendMessage(
            RuntimeIntegrationConfig.EffectiveTelegram cfg,
            String chatId,
            String threadId,
            String text,
            List<List<InlineButton>> keyboard,
            boolean throwOnError) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("chat_id", chatId);
        payload.put("text", truncate(text));
        payload.put("parse_mode", "HTML");
        payload.put("disable_web_page_preview", true);
        if (threadId != null && !threadId.isBlank()) {
            try {
                payload.put("message_thread_id", Long.parseLong(threadId.trim()));
            } catch (NumberFormatException ignored) {
            }
        }
        if (keyboard != null && !keyboard.isEmpty()) {
            payload.put("reply_markup", toReplyMarkup(keyboard));
        }
        callApi(cfg, "sendMessage", payload, throwOnError);
    }

    private JsonNode callApi(
            RuntimeIntegrationConfig.EffectiveTelegram cfg,
            String method,
            Map<String, Object> payload,
            boolean throwOnError) {
        try {
            String baseUrl = cfg.apiBaseUrl().endsWith("/")
                    ? cfg.apiBaseUrl().substring(0, cfg.apiBaseUrl().length() - 1)
                    : cfg.apiBaseUrl();
            URI uri = URI.create(baseUrl + "/bot" + cfg.botToken() + "/" + method);

            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(8))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(payload)))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                String description = extractTelegramError(response.body());
                log.warn("Telegram API {} returned HTTP {}: {}", method, response.statusCode(), description);
                if (throwOnError) {
                    throw new ApiException(HttpStatus.BAD_GATEWAY, "TELEGRAM_DELIVERY_FAILED",
                            "Telegram rejected the request: " + description);
                }
                return null;
            }
            return response.body() == null || response.body().isBlank() ? null : JSON.readTree(response.body());
        } catch (ApiException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("Telegram API {} interrupted: {}", method, e.getMessage());
            if (throwOnError) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "TELEGRAM_DELIVERY_FAILED",
                        "Could not reach Telegram API: " + e.getMessage());
            }
            return null;
        } catch (Exception e) {
            log.warn("Telegram API {} failed: {}", method, e.getMessage());
            if (throwOnError) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "TELEGRAM_DELIVERY_FAILED",
                        "Could not reach Telegram API: " + e.getMessage());
            }
            return null;
        }
    }

    private static Map<String, Object> toReplyMarkup(List<List<InlineButton>> keyboard) {
        List<List<Map<String, String>>> rows = new ArrayList<>();
        for (List<InlineButton> row : keyboard) {
            List<Map<String, String>> btnRow = new ArrayList<>();
            for (InlineButton b : row) {
                btnRow.add(Map.of("text", b.text(), "callback_data", b.callbackData()));
            }
            if (!btnRow.isEmpty()) rows.add(btnRow);
        }
        return Map.of("inline_keyboard", rows);
    }

    private static String truncate(String text) {
        if (text == null) return "";
        return text.length() <= MAX_TELEGRAM_TEXT_LEN
                ? text
                : text.substring(0, MAX_TELEGRAM_TEXT_LEN) + "\n…";
    }

    private void evictStaleIfNeeded(Instant now, int cooldownSeconds) {
        if (lastSentByKey.size() < MAX_COOLDOWN_ENTRIES) return;
        Instant cutoff = now.minusSeconds(Math.max(60L, cooldownSeconds));
        lastSentByKey.entrySet().removeIf(entry -> entry.getValue().isBefore(cutoff));
    }

    private static String extractTelegramError(String body) {
        if (body == null || body.isBlank()) return "Empty response";
        try {
            JsonNode node = JSON.readTree(body);
            if (node.hasNonNull("description")) {
                return node.get("description").asText();
            }
        } catch (Exception ignored) {
        }
        return body.length() > 200 ? body.substring(0, 200) : body;
    }

    public static String escapeHtml(String value) {
        if (value == null) return "";
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;");
    }
}
