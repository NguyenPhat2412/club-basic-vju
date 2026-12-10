package com.vju.club.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vju.club.annotation.RequirePermission;
import com.vju.club.common.ApiPaths;
import com.vju.club.common.SettingConstants;
import com.vju.club.config.RuntimeIntegrationConfig;
import com.vju.club.dto.EventApprovalDtos.ApproveEventRequest;
import com.vju.club.dto.EventApprovalDtos.RequestRevisionRequest;
import com.vju.club.dto.SupportTicketDtos.SupportTicketResponse;
import com.vju.club.dto.SupportTicketDtos.UpdateSupportTicketRequest;
import com.vju.club.dto.TelegramWebhookDtos.RegisterTelegramWebhookRequest;
import com.vju.club.dto.TelegramWebhookDtos.TelegramWebhookStatusResponse;
import com.vju.club.dto.request.BlockIpRequest;
import com.vju.club.dto.response.BlockedIpResponse;
import com.vju.club.dto.response.EventResponse;
import com.vju.club.dto.response.SystemInfraHealthResponse;
import com.vju.club.entity.AuditLog;
import com.vju.club.entity.SupportTicket;
import com.vju.club.entity.SystemSettings;
import com.vju.club.enums.AuditAction;
import com.vju.club.enums.SupportTicketStatus;
import com.vju.club.error.ApiException;
import com.vju.club.repository.AuditLogRepository;
import com.vju.club.repository.SupportTicketRepository;
import com.vju.club.repository.SystemSettingsRepository;
import com.vju.club.security.Actor;
import com.vju.club.security.TokenCryptoService;
import com.vju.club.service.AuditService;
import com.vju.club.service.IpBlocklistService;
import com.vju.club.service.SupportTicketService;
import com.vju.club.service.SystemInfraHealthService;
import com.vju.club.service.TelegramAdminBotService;
import com.vju.club.service.TelegramAlertService;
import com.vju.club.service.TelegramAlertService.InlineButton;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static com.vju.club.service.impl.TelegramAlertServiceImpl.escapeHtml;

@Service
@Slf4j
@RequiredArgsConstructor
public class TelegramAdminBotServiceImpl implements TelegramAdminBotService {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Pattern TICKET_CODE_PATTERN = Pattern.compile("\\[(SUP-[A-Z0-9-]+)]");
    private static final Pattern EVENT_ID_PATTERN = Pattern.compile("#EV:([0-9a-fA-F-]{36})");

    private final RuntimeIntegrationConfig runtimeIntegrationConfig;
    private final TelegramAlertService telegramAlertService;
    private final SystemSettingsRepository systemSettingsRepository;
    private final SupportTicketService supportTicketService;
    private final SupportTicketRepository supportTicketRepository;
    private final EventApprovalServiceImpl eventApprovalService;
    private final IpBlocklistService ipBlocklistService;
    private final SystemInfraHealthService infraHealthService;
    private final ServiceHealthMonitor serviceHealthMonitor;
    private final AuditLogRepository auditLogRepository;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;

    @Autowired(required = false)
    private TokenCryptoService tokenCryptoService;

    @Override
    @Transactional
    public void handleWebhookUpdate(String secretTokenHeader, Map<String, Object> rawUpdate) {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isInteractiveActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "TELEGRAM_BOT_DISABLED", "Telegram interactive bot is not enabled");
        }
        if (secretTokenHeader == null || !constantTimeEquals(secretTokenHeader, cfg.webhookSecret())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "TELEGRAM_WEBHOOK_FORBIDDEN", "Invalid webhook secret token");
        }
        if (rawUpdate == null || rawUpdate.isEmpty()) {
            return;
        }
        JsonNode update = JSON.valueToTree(rawUpdate);
        if (update.has("callback_query")) {
            handleCallback(cfg, update.path("callback_query"));
        } else if (update.has("message")) {
            handleMessage(cfg, update.path("message"));
        }
    }

    @Override
    @Transactional
    @RequirePermission(SettingConstants.PERMISSION_UPDATE)
    public TelegramWebhookStatusResponse registerWebhook(
            Actor actor,
            RegisterTelegramWebhookRequest request,
            String requestOrigin) {
        SystemSettings settings = systemSettingsRepository.findSingleton().orElseThrow(() ->
                new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "SYSTEM_SETTINGS_MISSING", "System settings row is missing"));
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isConfigured()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_NOT_CONFIGURED",
                    "Vui lòng lưu Bot Token và Chat ID trước khi đăng ký Webhook");
        }

        String rawSecret = cfg.webhookSecret();
        if (rawSecret == null || rawSecret.isBlank() || (request != null && Boolean.TRUE.equals(request.rotateSecret()))) {
            rawSecret = generateWebhookSecret();
            settings.setTelegramWebhookSecret(tokenCryptoService != null ? tokenCryptoService.encrypt(rawSecret) : rawSecret);
        }
        settings.setTelegramBotInteractiveEnabled(true);
        systemSettingsRepository.saveAndFlush(settings);

        String baseUrl = resolvePublicBaseUrl(request == null ? null : request.publicBaseUrl(), requestOrigin, settings.getFrontendBaseUrl());
        if (!baseUrl.startsWith("https://")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TELEGRAM_HTTPS_REQUIRED",
                    "Telegram Webhook yêu cầu URL HTTPS công khai (ví dụ: https://staging.vju-club.all1.vn hoặc https://api.vju-club.all1.vn)");
        }
        String webhookUrl = (baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl)
                + ApiPaths.API_V1 + ApiPaths.PUBLIC_TELEGRAM_WEBHOOK;

        TelegramAlertService.WebhookStatus status = telegramAlertService.registerWebhook(webhookUrl, rawSecret);
        auditService.record(actor.id(), AuditAction.SYSTEM_SETTINGS_UPDATED, settings.getId(), null, null,
                Map.of("telegramWebhookRegistered", webhookUrl));
        return toDto(status);
    }

    @Override
    @Transactional
    @RequirePermission(SettingConstants.PERMISSION_UPDATE)
    public void deleteWebhook(Actor actor) {
        SystemSettings settings = systemSettingsRepository.findSingleton().orElseThrow(() ->
                new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "SYSTEM_SETTINGS_MISSING", "System settings row is missing"));
        settings.setTelegramBotInteractiveEnabled(false);
        systemSettingsRepository.saveAndFlush(settings);
        if (runtimeIntegrationConfig.telegram().isConfigured()) {
            telegramAlertService.deleteWebhook();
        }
        auditService.record(actor.id(), AuditAction.SYSTEM_SETTINGS_UPDATED, settings.getId(), null, null,
                Map.of("telegramWebhookDeleted", true));
    }

    @Override
    @Transactional(readOnly = true)
    @RequirePermission(SettingConstants.PERMISSION_VIEW)
    public TelegramWebhookStatusResponse inspectWebhook(Actor actor) {
        return toDto(telegramAlertService.inspectWebhook());
    }

    private void handleCallback(RuntimeIntegrationConfig.EffectiveTelegram cfg, JsonNode cb) {
        String cbId = cb.path("id").asText("");
        String data = cb.path("data").asText("");
        JsonNode msg = cb.path("message");
        String chatId = msg.path("chat").path("id").asText("");
        long messageId = msg.path("message_id").asLong(0L);
        String threadId = msg.hasNonNull("message_thread_id") ? msg.path("message_thread_id").asText() : cfg.threadId();
        long fromUserId = cb.path("from").path("id").asLong(0L);
        String fromUser = formatTelegramUser(cb.path("from"));

        if (!isAuthorizedChatAndUser(cfg, chatId, fromUserId)) {
            telegramAlertService.answerCallback(cbId, "Bạn không có quyền bấm nút Admin này.", true);
            return;
        }

        Actor adminActor = resolveSystemAdminActor();
        try {
            if ("menu:home".equals(data)) {
                telegramAlertService.answerCallback(cbId, "Đang mở Menu Admin", false);
                sendAdminMenu(cfg, chatId, threadId);
            } else if ("sys:status".equals(data)) {
                telegramAlertService.answerCallback(cbId, "Đang kiểm tra Service…", false);
                sendServiceStatus(cfg, adminActor, chatId, threadId);
            } else if ("menu:tickets".equals(data)) {
                telegramAlertService.answerCallback(cbId, "Đang tải phiếu hỗ trợ…", false);
                sendOpenTickets(cfg, adminActor, chatId, threadId);
            } else if ("menu:queue".equals(data)) {
                telegramAlertService.answerCallback(cbId, "Đang tải hàng đợi duyệt…", false);
                sendApprovalQueue(cfg, adminActor, chatId, threadId);
            } else if ("menu:security".equals(data)) {
                telegramAlertService.answerCallback(cbId, "Đang tải bảo mật…", false);
                sendSecuritySummary(cfg, adminActor, chatId, threadId);
            } else if (data.startsWith("logs:")) {
                int count = parsePositiveInt(data.substring("logs:".length()), 8, 20);
                telegramAlertService.answerCallback(cbId, "Đang tải " + count + " nhật ký…", false);
                sendRecentLogs(cfg, chatId, threadId, count);
            } else if (data.startsWith("tk:")) {
                handleTicketCallback(cfg, adminActor, cbId, data, chatId, messageId, fromUser);
            } else if (data.startsWith("ev:")) {
                handleEventCallback(cfg, adminActor, cbId, data, chatId, messageId, fromUser);
            } else if (data.startsWith("ip:")) {
                handleIpCallback(cfg, adminActor, cbId, data, chatId, threadId, fromUser);
            } else if (data.startsWith("maint:")) {
                handleMaintenanceCallback(cfg, adminActor, cbId, data, chatId, threadId, fromUser);
            } else {
                telegramAlertService.answerCallback(cbId, "Thao tác không hỗ trợ.", false);
            }
        } catch (ApiException e) {
            telegramAlertService.answerCallback(cbId, "Lỗi: " + e.getMessage(), true);
        } catch (Exception e) {
            log.warn("Telegram callback {} failed: {}", data, e.getMessage());
            telegramAlertService.answerCallback(cbId, "Thao tác thất bại: " + e.getMessage(), true);
        }
    }

    private void handleMessage(RuntimeIntegrationConfig.EffectiveTelegram cfg, JsonNode msg) {
        String chatId = msg.path("chat").path("id").asText("");
        String threadId = msg.hasNonNull("message_thread_id") ? msg.path("message_thread_id").asText() : cfg.threadId();
        long fromUserId = msg.path("from").path("id").asLong(0L);
        String fromUser = formatTelegramUser(msg.path("from"));
        String text = msg.path("text").asText("").trim();
        if (text.isEmpty() || !isAuthorizedChatAndUser(cfg, chatId, fromUserId)) {
            return;
        }

        Actor adminActor = resolveSystemAdminActor();
        try {
            if (text.startsWith("/")) {
                handleSlashCommand(cfg, adminActor, chatId, threadId, fromUser, text);
            } else if (msg.has("reply_to_message")) {
                handleReplyAction(cfg, adminActor, chatId, threadId, fromUser, text, msg.path("reply_to_message").path("text").asText(""));
            }
        } catch (ApiException e) {
            telegramAlertService.sendDirectMessage(chatId, threadId, "❌ <b>Lỗi:</b> " + escapeHtml(e.getMessage()), null);
        } catch (Exception e) {
            log.warn("Telegram message handling failed: {}", e.getMessage());
            telegramAlertService.sendDirectMessage(chatId, threadId, "❌ <b>Không xử lý được lệnh:</b> " + escapeHtml(e.getMessage()), null);
        }
    }

    private void handleSlashCommand(
            RuntimeIntegrationConfig.EffectiveTelegram cfg,
            Actor adminActor,
            String chatId,
            String threadId,
            String fromUser,
            String rawText) {
        String[] parts = rawText.split("\\s+", 3);
        String cmd = parts[0].toLowerCase(Locale.ROOT);
        int at = cmd.indexOf('@');
        if (at > 0) cmd = cmd.substring(0, at);

        switch (cmd) {
            case "/start", "/menu", "/help" -> sendAdminMenu(cfg, chatId, threadId);
            case "/status" -> sendServiceStatus(cfg, adminActor, chatId, threadId);
            case "/tickets" -> sendOpenTickets(cfg, adminActor, chatId, threadId);
            case "/queue" -> sendApprovalQueue(cfg, adminActor, chatId, threadId);
            case "/logs" -> {
                int n = parts.length >= 2 ? parsePositiveInt(parts[1], 8, 20) : 8;
                sendRecentLogs(cfg, chatId, threadId, n);
            }
            case "/security" -> sendSecuritySummary(cfg, adminActor, chatId, threadId);
            case "/maintenance" -> sendMaintenanceMenu(cfg, chatId, threadId);
            case "/block" -> {
                if (parts.length < 2) {
                    telegramAlertService.sendDirectMessage(chatId, threadId,
                            "Cú pháp: <code>/block &lt;IP&gt; [lý do]</code>", null);
                    return;
                }
                String ip = parts[1].trim();
                String reason = parts.length >= 3 ? parts[2].trim() : "Chặn từ Telegram bởi " + fromUser;
                BlockedIpResponse blocked = ipBlocklistService.blockIp(adminActor, new BlockIpRequest(ip, reason, 24));
                telegramAlertService.sendDirectMessage(chatId, threadId,
                        "🔒 Đã chặn IP <code>" + escapeHtml(blocked.ipAddress()) + "</code> trong 24h.",
                        List.of(List.of(new InlineButton("🔓 Mở chặn ngay", "ip:unblk:" + blocked.id()))));
            }
            default -> telegramAlertService.sendDirectMessage(chatId, threadId,
                    "Lệnh chưa hỗ trợ. Gõ /menu để mở bảng điều khiển Admin.", null);
        }
    }

    private void handleReplyAction(
            RuntimeIntegrationConfig.EffectiveTelegram cfg,
            Actor adminActor,
            String chatId,
            String threadId,
            String fromUser,
            String replyText,
            String originalText) {
        Matcher ticketMatcher = TICKET_CODE_PATTERN.matcher(originalText);
        if (ticketMatcher.find()) {
            String code = ticketMatcher.group(1);
            SupportTicket ticket = supportTicketRepository.findByTicketCode(code).orElse(null);
            if (ticket == null) {
                telegramAlertService.sendDirectMessage(chatId, threadId, "❌ Không tìm thấy phiếu <code>" + escapeHtml(code) + "</code>.", null);
                return;
            }
            boolean markResolved = replyText.toLowerCase(Locale.ROOT).startsWith("#done");
            String cleanNote = markResolved ? replyText.substring(5).trim() : replyText.trim();
            if (cleanNote.isEmpty()) cleanNote = "Đã tiếp nhận và xử lý qua Telegram bởi " + fromUser;
            String nextStatus = markResolved ? SupportTicketStatus.RESOLVED.name()
                    : (ticket.getStatus() == SupportTicketStatus.OPEN ? SupportTicketStatus.IN_PROGRESS.name() : ticket.getStatus().name());
            SupportTicketResponse updated = supportTicketService.updateTicket(
                    adminActor, ticket.getId(), new UpdateSupportTicketRequest(nextStatus, null, cleanNote));
            telegramAlertService.sendDirectMessage(chatId, threadId,
                    "✅ Đã phản hồi phiếu <code>[" + escapeHtml(updated.ticketCode()) + "]</code>\n"
                            + "• Trạng thái: <b>" + escapeHtml(updated.status()) + "</b>\n"
                            + "• Phản hồi lưu vào hệ thống: " + escapeHtml(cleanNote) + "\n"
                            + "• Thực hiện bởi: <code>" + escapeHtml(fromUser) + "</code>",
                    List.of(List.of(new InlineButton("✅ Đánh dấu Đã xử lý", "tk:rs:" + updated.id()),
                            new InlineButton("🚫 Đóng phiếu", "tk:cl:" + updated.id()))));
            return;
        }

        Matcher eventMatcher = EVENT_ID_PATTERN.matcher(originalText);
        if (eventMatcher.find()) {
            UUID eventId = UUID.fromString(eventMatcher.group(1));
            EventResponse updated = eventApprovalService.requestRevision(
                    adminActor, eventId, new RequestRevisionRequest(replyText + " (Telegram: " + fromUser + ")"));
            telegramAlertService.sendDirectMessage(chatId, threadId,
                    "✏️ Đã gửi <b>Yêu cầu chỉnh sửa</b> cho sự kiện <b>" + escapeHtml(updated.title()) + "</b> ("
                            + escapeHtml(updated.clubCode()) + ").",
                    List.of(List.of(new InlineButton("📋 Hàng đợi duyệt", "menu:queue"))));
        }
    }

    private void handleTicketCallback(
            RuntimeIntegrationConfig.EffectiveTelegram cfg,
            Actor adminActor,
            String cbId,
            String data,
            String chatId,
            long messageId,
            String fromUser) {
        String[] parts = data.split(":", 3);
        if (parts.length < 3) return;
        UUID ticketId = UUID.fromString(parts[2]);
        String targetStatus = switch (parts[1]) {
            case "ip" -> SupportTicketStatus.IN_PROGRESS.name();
            case "rs" -> SupportTicketStatus.RESOLVED.name();
            case "cl" -> SupportTicketStatus.CLOSED.name();
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ACTION", "Unknown ticket action");
        };
        SupportTicketResponse updated = supportTicketService.updateTicket(
                adminActor, ticketId,
                new UpdateSupportTicketRequest(targetStatus, null, "Cập nhật từ Telegram (" + fromUser + ")"));
        telegramAlertService.answerCallback(cbId, "Phiếu " + updated.ticketCode() + " → " + targetStatus, false);
        if (messageId > 0) {
            String summary = "<b>[VJU ClubHub · " + escapeHtml(cfg.envLabel()) + "] Phiếu hỗ trợ [" + escapeHtml(updated.ticketCode()) + "]</b>\n"
                    + "• Tiêu đề: <b>" + escapeHtml(updated.title()) + "</b>\n"
                    + "• Trạng thái mới: <b>" + escapeHtml(updated.status()) + "</b>\n"
                    + "• Xử lý bởi: <code>" + escapeHtml(fromUser) + "</code>\n"
                    + "<i>💬 Reply tin nhắn này nếu muốn ghi thêm phản hồi cho người gửi.</i>";
            List<List<InlineButton>> nextKb = "CLOSED".equals(updated.status())
                    ? List.of(List.of(new InlineButton("🎫 Phiếu đang mở", "menu:tickets")))
                    : List.of(List.of(new InlineButton("✅ Đã xử lý", "tk:rs:" + ticketId),
                            new InlineButton("🚫 Đóng phiếu", "tk:cl:" + ticketId)));
            telegramAlertService.editMessage(chatId, messageId, summary, nextKb);
        }
    }

    private void handleEventCallback(
            RuntimeIntegrationConfig.EffectiveTelegram cfg,
            Actor adminActor,
            String cbId,
            String data,
            String chatId,
            long messageId,
            String fromUser) {
        String[] parts = data.split(":", 3);
        if (parts.length < 3) return;
        UUID eventId = UUID.fromString(parts[2]);
        boolean planOnly = "ap".equals(parts[1]);
        EventResponse updated = eventApprovalService.approve(
                adminActor, eventId, new ApproveEventRequest("Duyệt qua Telegram (" + fromUser + ")", planOnly));
        telegramAlertService.answerCallback(cbId, "Đã duyệt: " + updated.status(), false);
        if (messageId > 0) {
            String summary = "<b>[VJU ClubHub · " + escapeHtml(cfg.envLabel()) + "] Đã duyệt sự kiện</b>\n"
                    + "• Đơn vị: <b>" + escapeHtml(updated.clubCode()) + "</b>\n"
                    + "• Sự kiện: <b>" + escapeHtml(updated.title()) + "</b>\n"
                    + "• Trạng thái mới: <b>" + escapeHtml(updated.status()) + "</b>\n"
                    + "• Duyệt bởi: <code>" + escapeHtml(fromUser) + "</code>";
            telegramAlertService.editMessage(chatId, messageId, summary,
                    List.of(List.of(new InlineButton("📋 Hàng đợi duyệt", "menu:queue"))));
        }
    }

    private void handleIpCallback(
            RuntimeIntegrationConfig.EffectiveTelegram cfg,
            Actor adminActor,
            String cbId,
            String data,
            String chatId,
            String threadId,
            String fromUser) {
        if (data.startsWith("ip:blk:")) {
            String ip = data.substring("ip:blk:".length());
            BlockedIpResponse blocked = ipBlocklistService.blockIp(
                    adminActor, new BlockIpRequest(ip, "Chặn nhanh từ Telegram bởi " + fromUser, 24));
            telegramAlertService.answerCallback(cbId, "Đã chặn IP " + ip + " (24h)", false);
            telegramAlertService.sendDirectMessage(chatId, threadId,
                    "🔒 Đã chặn IP <code>" + escapeHtml(blocked.ipAddress()) + "</code> trong 24h (bởi <code>" + escapeHtml(fromUser) + "</code>).",
                    List.of(List.of(new InlineButton("🔓 Mở chặn IP", "ip:unblk:" + blocked.id()))));
        } else if (data.startsWith("ip:unblk:")) {
            UUID ipId = UUID.fromString(data.substring("ip:unblk:".length()));
            ipBlocklistService.unblockIp(adminActor, ipId);
            telegramAlertService.answerCallback(cbId, "Đã mở chặn IP", false);
            telegramAlertService.sendDirectMessage(chatId, threadId,
                    "🔓 Đã mở chặn IP thành công (bởi <code>" + escapeHtml(fromUser) + "</code>).",
                    List.of(List.of(new InlineButton("🛡️ Xem Bảo mật", "menu:security"))));
        }
    }

    private void handleMaintenanceCallback(
            RuntimeIntegrationConfig.EffectiveTelegram cfg,
            Actor adminActor,
            String cbId,
            String data,
            String chatId,
            String threadId,
            String fromUser) {
        switch (data) {
            case "maint:menu" -> {
                telegramAlertService.answerCallback(cbId, "Chế độ bảo trì", false);
                sendMaintenanceMenu(cfg, chatId, threadId);
            }
            case "maint:ask:on" -> {
                telegramAlertService.answerCallback(cbId, "Xác nhận bật bảo trì", false);
                telegramAlertService.sendDirectMessage(chatId, threadId,
                        "⚠️ <b>Xác nhận BẬT chế độ bảo trì hệ thống?</b>\nNgười dùng thường sẽ tạm thời không thao tác được cho tới khi tắt.",
                        List.of(List.of(new InlineButton("⚠️ Xác nhận BẬT bảo trì", "maint:confirm:on"),
                                new InlineButton("Huỷ", "menu:home"))));
            }
            case "maint:ask:off" -> {
                telegramAlertService.answerCallback(cbId, "Xác nhận tắt bảo trì", false);
                telegramAlertService.sendDirectMessage(chatId, threadId,
                        "✅ <b>Xác nhận TẮT chế độ bảo trì?</b>\nHệ thống sẽ mở lại cho toàn bộ sinh viên.",
                        List.of(List.of(new InlineButton("✅ Xác nhận TẮT bảo trì", "maint:confirm:off"),
                                new InlineButton("Huỷ", "menu:home"))));
            }
            case "maint:confirm:on", "maint:confirm:off" -> {
                boolean enable = "maint:confirm:on".equals(data);
                SystemSettings s = systemSettingsRepository.findSingleton().orElseThrow();
                s.setMaintenanceMode(enable);
                systemSettingsRepository.saveAndFlush(s);
                auditService.record(adminActor.id(), AuditAction.SYSTEM_SETTINGS_UPDATED, s.getId(), null, null,
                        Map.of("maintenanceMode", enable, "via", "TELEGRAM_BOT", "operator", fromUser));
                telegramAlertService.answerCallback(cbId, enable ? "Đã BẬT bảo trì" : "Đã TẮT bảo trì", false);
                telegramAlertService.sendDirectMessage(chatId, threadId,
                        (enable ? "🔧 <b>Đã BẬT chế độ bảo trì</b>" : "✅ <b>Đã TẮT chế độ bảo trì</b>")
                                + " (bởi <code>" + escapeHtml(fromUser) + "</code>).",
                        List.of(List.of(new InlineButton("📋 Menu Admin", "menu:home"))));
            }
            default -> telegramAlertService.answerCallback(cbId, "Không hỗ trợ", false);
        }
    }

    private void sendAdminMenu(RuntimeIntegrationConfig.EffectiveTelegram cfg, String chatId, String threadId) {
        String text = """
                <b>[VJU ClubHub · %s] Trung tâm Điều hành Admin</b>
                Chọn thao tác nhanh bằng nút bên dưới hoặc gõ lệnh:
                • <code>/status</code> — Tình trạng Service, DB, JVM Heap
                • <code>/tickets</code> — Phiếu hỗ trợ đang chờ xử lý
                • <code>/queue</code> — Hàng đợi duyệt Sự kiện / Kế hoạch năm
                • <code>/logs 10</code> — 10 nhật ký hệ thống mới nhất
                • <code>/security</code> · <code>/block &lt;IP&gt;</code> — Bảo mật & chặn IP
                • <code>/maintenance</code> — Bật/tắt chế độ bảo trì"""
                .formatted(escapeHtml(cfg.envLabel()));
        List<List<InlineButton>> kb = List.of(
                List.of(new InlineButton("🏥 Trạng thái Service", "sys:status"),
                        new InlineButton("🎫 Phiếu hỗ trợ mở", "menu:tickets")),
                List.of(new InlineButton("📋 Hàng đợi duyệt SK", "menu:queue"),
                        new InlineButton("📜 8 Nhật ký mới nhất", "logs:8")),
                List.of(new InlineButton("🛡️ Bảo mật & IP chặn", "menu:security"),
                        new InlineButton("🔧 Chế độ bảo trì", "maint:menu")));
        telegramAlertService.sendDirectMessage(chatId, threadId, text, kb);
    }

    private void sendServiceStatus(RuntimeIntegrationConfig.EffectiveTelegram cfg, Actor adminActor, String chatId, String threadId) {
        SystemInfraHealthResponse health = infraHealthService.inspect(adminActor);
        boolean maintenance = systemSettingsRepository.findSingleton().map(SystemSettings::isMaintenanceMode).orElse(false);
        StringBuilder sb = new StringBuilder();
        sb.append("<b>[VJU ClubHub · ").append(escapeHtml(cfg.envLabel())).append("] Tình trạng Service</b>\n");
        sb.append("• Uptime: <code>").append(escapeHtml(serviceHealthMonitor.uptimeSummary())).append("</code>\n");
        sb.append("• JVM Heap: <code>").append(escapeHtml(serviceHealthMonitor.heapSummary())).append("</code>\n");
        sb.append("• Chế độ bảo trì: <b>").append(maintenance ? "ĐANG BẬT" : "Tắt").append("</b>\n");
        for (var item : health.services()) {
            String icon = "UP".equals(item.status()) ? "🟢" : ("DOWN".equals(item.status()) ? "🔴" : "⚪");
            sb.append(icon).append(" <b>").append(escapeHtml(item.name())).append("</b>: <code>")
                    .append(escapeHtml(item.status())).append("</code>");
            if (item.latencyMs() != null) sb.append(" (").append(item.latencyMs()).append(" ms)");
            sb.append("\n");
        }
        var st = health.storage();
        sb.append("• Dữ liệu: <b>").append(st.clubCount()).append("</b> đơn vị · <b>")
                .append(st.activeUsers()).append("/").append(st.totalUsers()).append("</b> tài khoản hoạt động");
        telegramAlertService.sendDirectMessage(chatId, threadId, sb.toString(),
                List.of(List.of(new InlineButton("🔄 Làm mới", "sys:status"),
                        new InlineButton("🔧 Bảo trì", "maint:menu"),
                        new InlineButton("📋 Menu", "menu:home"))));
    }

    private void sendOpenTickets(RuntimeIntegrationConfig.EffectiveTelegram cfg, Actor adminActor, String chatId, String threadId) {
        var page = supportTicketService.listAllTickets(adminActor, "OPEN", null, null, null, 0, 5);
        var inProg = supportTicketService.listAllTickets(adminActor, "IN_PROGRESS", null, null, null, 0, 5);
        List<SupportTicketResponse> combined = new ArrayList<>();
        combined.addAll(page.items());
        for (var t : inProg.items()) {
            if (combined.size() < 5) combined.add(t);
        }
        if (combined.isEmpty()) {
            telegramAlertService.sendDirectMessage(chatId, threadId,
                    "✅ Hiện không có phiếu hỗ trợ nào đang mở.",
                    List.of(List.of(new InlineButton("📋 Menu Admin", "menu:home"))));
            return;
        }
        StringBuilder sb = new StringBuilder();
        sb.append("<b>[VJU ClubHub · ").append(escapeHtml(cfg.envLabel())).append("] Phiếu hỗ trợ đang mở (")
                .append(page.summary().openCount() + page.summary().inProgressCount()).append(")</b>\n");
        List<List<InlineButton>> kb = new ArrayList<>();
        for (var t : combined) {
            sb.append("• <code>[").append(escapeHtml(t.ticketCode())).append("]</code> [<b>")
                    .append(escapeHtml(t.status())).append("</b>] ")
                    .append(escapeHtml(t.title())).append(" — <i>").append(escapeHtml(t.reporterName())).append("</i>\n");
            kb.add(List.of(
                    new InlineButton("👀 Nhận " + t.ticketCode(), "tk:ip:" + t.id()),
                    new InlineButton("✅ Xong", "tk:rs:" + t.id()),
                    new InlineButton("🚫 Đóng", "tk:cl:" + t.id())));
        }
        kb.add(List.of(new InlineButton("🔄 Làm mới", "menu:tickets"), new InlineButton("📋 Menu", "menu:home")));
        telegramAlertService.sendDirectMessage(chatId, threadId, sb.toString().stripTrailing(), kb);
    }

    private void sendApprovalQueue(RuntimeIntegrationConfig.EffectiveTelegram cfg, Actor adminActor, String chatId, String threadId) {
        var queue = eventApprovalService.listApprovalQueue(adminActor, 0, 5);
        if (queue.items().isEmpty()) {
            telegramAlertService.sendDirectMessage(chatId, threadId,
                    "✅ Hàng đợi phê duyệt sự kiện đang trống.",
                    List.of(List.of(new InlineButton("📋 Menu Admin", "menu:home"))));
            return;
        }
        StringBuilder sb = new StringBuilder();
        sb.append("<b>[VJU ClubHub · ").append(escapeHtml(cfg.envLabel())).append("] Hàng đợi duyệt (")
                .append(queue.total()).append(")</b>\n");
        List<List<InlineButton>> kb = new ArrayList<>();
        for (var ev : queue.items()) {
            String time = ev.startTime() != null ? ev.startTime().toLocalDate().toString()
                    : (ev.tentativeTimeLabel() != null ? ev.tentativeTimeLabel() : "Chưa chốt");
            sb.append("• <b>").append(escapeHtml(ev.clubCode())).append("</b>: ").append(escapeHtml(ev.title()))
                    .append(" (<code>").append(escapeHtml(time)).append("</code>)\n");
            List<InlineButton> row = new ArrayList<>();
            row.add(new InlineButton("✅ Duyệt KH · " + ev.clubCode(), "ev:ap:" + ev.id()));
            if (ev.startTime() != null && ev.endTime() != null) {
                row.add(new InlineButton("🚀 Mở ĐK", "ev:ao:" + ev.id()));
            }
            kb.add(row);
        }
        kb.add(List.of(new InlineButton("🔄 Làm mới", "menu:queue"), new InlineButton("📋 Menu", "menu:home")));
        telegramAlertService.sendDirectMessage(chatId, threadId, sb.toString().stripTrailing(), kb);
    }

    private void sendRecentLogs(RuntimeIntegrationConfig.EffectiveTelegram cfg, String chatId, String threadId, int count) {
        var page = auditLogRepository.findAll(PageRequest.of(0, count, Sort.by(Sort.Direction.DESC, "createdAt")));
        StringBuilder sb = new StringBuilder();
        sb.append("<b>[VJU ClubHub · ").append(escapeHtml(cfg.envLabel())).append("] ")
                .append(page.getNumberOfElements()).append(" nhật ký hệ thống mới nhất</b>\n");
        int i = 1;
        for (AuditLog row : page.getContent()) {
            sb.append(i++).append(". <code>").append(escapeHtml(row.getAction())).append("</code> · ")
                    .append(escapeHtml(row.getResourceType())).append(" · IP <code>")
                    .append(escapeHtml(row.getIpAddress() == null ? "-" : row.getIpAddress())).append("</code>\n");
        }
        telegramAlertService.sendDirectMessage(chatId, threadId, sb.toString().stripTrailing(),
                List.of(List.of(new InlineButton("🔄 Tải lại", "logs:" + count),
                        new InlineButton("📋 Menu", "menu:home"))));
    }

    private void sendSecuritySummary(RuntimeIntegrationConfig.EffectiveTelegram cfg, Actor adminActor, String chatId, String threadId) {
        List<BlockedIpResponse> blocked = ipBlocklistService.listActive(adminActor);
        StringBuilder sb = new StringBuilder();
        sb.append("<b>[VJU ClubHub · ").append(escapeHtml(cfg.envLabel())).append("] Bảo mật & IP đang chặn (")
                .append(blocked.size()).append(")</b>\n");
        List<List<InlineButton>> kb = new ArrayList<>();
        if (blocked.isEmpty()) {
            sb.append("• Không có địa chỉ IP nào đang bị chặn.\n");
        } else {
            for (var b : blocked.stream().limit(5).toList()) {
                sb.append("• <code>").append(escapeHtml(b.ipAddress())).append("</code> — ")
                        .append(escapeHtml(b.reason() == null ? "—" : b.reason())).append("\n");
                kb.add(List.of(new InlineButton("🔓 Mở chặn " + b.ipAddress(), "ip:unblk:" + b.id())));
            }
        }
        sb.append("<i>Gõ <code>/block &lt;IP&gt; [lý do]</code> để chặn nhanh 24h.</i>");
        kb.add(List.of(new InlineButton("🔄 Làm mới", "menu:security"), new InlineButton("📋 Menu", "menu:home")));
        telegramAlertService.sendDirectMessage(chatId, threadId, sb.toString(), kb);
    }

    private void sendMaintenanceMenu(RuntimeIntegrationConfig.EffectiveTelegram cfg, String chatId, String threadId) {
        boolean active = systemSettingsRepository.findSingleton().map(SystemSettings::isMaintenanceMode).orElse(false);
        String text = "<b>[VJU ClubHub · " + escapeHtml(cfg.envLabel()) + "] Chế độ bảo trì</b>\n"
                + "• Trạng thái hiện tại: <b>" + (active ? "ĐANG BẬT" : "Đang tắt") + "</b>";
        List<List<InlineButton>> kb = List.of(List.of(
                active ? new InlineButton("✅ Tắt bảo trì", "maint:ask:off")
                        : new InlineButton("⚠️ Bật bảo trì", "maint:ask:on"),
                new InlineButton("📋 Menu", "menu:home")));
        telegramAlertService.sendDirectMessage(chatId, threadId, text, kb);
    }

    private boolean isAuthorizedChatAndUser(RuntimeIntegrationConfig.EffectiveTelegram cfg, String chatId, long fromUserId) {
        if (chatId == null || !chatId.equals(cfg.chatId())) return false;
        return cfg.adminUserIds().isEmpty() || cfg.adminUserIds().contains(fromUserId);
    }

    private Actor resolveSystemAdminActor() {
        List<UUID> ids = jdbcTemplate.query(
                "SELECT ur.user_id FROM user_roles ur JOIN roles r ON r.id = ur.role_id "
                        + "JOIN users u ON u.id = ur.user_id "
                        + "WHERE r.code = 'SYSTEM_ADMIN' AND ur.revoked_at IS NULL AND u.status = 'ACTIVE' "
                        + "ORDER BY ur.granted_at ASC LIMIT 1",
                (rs, rowNum) -> UUID.fromString(rs.getString(1)));
        if (ids.isEmpty()) {
            ids = jdbcTemplate.query(
                    "SELECT up.user_id FROM user_permissions up JOIN permissions p ON p.id = up.permission_id "
                            + "JOIN users u ON u.id = up.user_id "
                            + "WHERE p.permission_key = 'setting.update' AND up.scope = 'GLOBAL' "
                            + "AND up.revoked_at IS NULL AND u.status = 'ACTIVE' "
                            + "ORDER BY up.granted_at ASC LIMIT 1",
                    (rs, rowNum) -> UUID.fromString(rs.getString(1)));
        }
        if (ids.isEmpty()) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "ADMIN_ACTOR_MISSING", "No active SYSTEM_ADMIN found");
        }
        return new Actor(ids.get(0));
    }

    private static String resolvePublicBaseUrl(String requested, String requestOrigin, String frontendBase) {
        for (String candidate : List.of(
                requested == null ? "" : requested.trim(),
                requestOrigin == null ? "" : requestOrigin.trim(),
                frontendBase == null ? "" : frontendBase.trim())) {
            if (candidate.startsWith("https://")) return candidate;
        }
        return requested != null && !requested.isBlank() ? requested.trim() : (requestOrigin == null ? "" : requestOrigin.trim());
    }

    private static String generateWebhookSecret() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null) return false;
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }

    private static String formatTelegramUser(JsonNode from) {
        String username = from.path("username").asText("");
        if (!username.isBlank()) return "@" + username;
        String first = from.path("first_name").asText("");
        String id = from.path("id").asText("admin");
        return first.isBlank() ? "tg:" + id : first + " (#" + id + ")";
    }

    private static int parsePositiveInt(String raw, int fallback, int max) {
        try {
            int val = Integer.parseInt(raw.trim());
            return Math.max(1, Math.min(max, val));
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private static TelegramWebhookStatusResponse toDto(TelegramAlertService.WebhookStatus s) {
        return new TelegramWebhookStatusResponse(s.configured(), s.interactiveEnabled(), s.url(), s.pendingUpdateCount(), s.lastErrorMessage());
    }
}
