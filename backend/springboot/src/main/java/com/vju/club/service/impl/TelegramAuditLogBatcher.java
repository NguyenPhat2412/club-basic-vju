package com.vju.club.service.impl;

import com.vju.club.config.RuntimeIntegrationConfig;
import com.vju.club.enums.AuditAction;
import com.vju.club.service.TelegramAlertService;
import com.vju.club.service.TelegramAlertService.InlineButton;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentLinkedQueue;

import static com.vju.club.service.impl.TelegramAlertServiceImpl.escapeHtml;

/**
 * Buffers AuditLog entries and flushes them as a compact digest every 10 seconds
 * so high-throughput admin activity never hits Telegram's 20-messages/min group limit.
 */
@Component
@RequiredArgsConstructor
public class TelegramAuditLogBatcher {
    private static final int MAX_BUFFER = 100;
    private static final int MAX_ITEMS_PER_DIGEST = 10;
    // Skip actions that already send dedicated rich interactive cards
    private static final Set<AuditAction> DEDICATED_CARD_ACTIONS = Set.of(
            AuditAction.SUPPORT_TICKET_CREATED,
            AuditAction.EVENT_SUBMITTED_FOR_APPROVAL);

    private record Entry(String action, String resourceType, String actorHint, String ipAddress) {}

    private final RuntimeIntegrationConfig runtimeIntegrationConfig;
    private final TelegramAlertService telegramAlertService;
    private final ConcurrentLinkedQueue<Entry> queue = new ConcurrentLinkedQueue<>();

    public void enqueue(UUID actorUserId, AuditAction action, String ipAddress) {
        if (action == null || DEDICATED_CARD_ACTIONS.contains(action)) return;
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isActive() || !cfg.alertOnAuditLog()) return;
        if (queue.size() >= MAX_BUFFER) {
            queue.poll();
        }
        String actorHint = actorUserId == null ? "system" : actorUserId.toString().substring(0, 8);
        queue.offer(new Entry(action.name(), action.resourceType().name(), actorHint, ipAddress == null ? "-" : ipAddress));
    }

    @Scheduled(fixedDelay = 10_000L, initialDelay = 15_000L)
    public void flush() {
        if (queue.isEmpty()) return;
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isActive() || !cfg.alertOnAuditLog()) {
            queue.clear();
            return;
        }
        List<Entry> batch = new ArrayList<>();
        while (batch.size() < MAX_ITEMS_PER_DIGEST) {
            Entry e = queue.poll();
            if (e == null) break;
            batch.add(e);
        }
        int remaining = queue.size();
        if (batch.isEmpty()) return;

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < batch.size(); i++) {
            Entry e = batch.get(i);
            sb.append(i + 1).append(". <code>").append(escapeHtml(e.action())).append("</code> (")
                    .append(escapeHtml(e.resourceType())).append(") · actor <code>")
                    .append(escapeHtml(e.actorHint())).append("</code> · IP <code>")
                    .append(escapeHtml(e.ipAddress())).append("</code>\n");
        }
        if (remaining > 0) {
            sb.append("<i>… và ").append(remaining).append(" sự kiện khác đang chờ.</i>");
        }
        List<List<InlineButton>> kb = List.of(List.of(
                new InlineButton("📜 Xem 10 log mới nhất", "logs:10"),
                new InlineButton("📋 Menu Admin", "menu:home")));
        telegramAlertService.sendInteractiveAlertAsync(
                null,
                "Nhật ký hệ thống (" + batch.size() + " thao tác)",
                sb.toString().stripTrailing(),
                kb);
    }
}
