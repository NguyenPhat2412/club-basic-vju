package com.vju.club.service.impl;

import com.vju.club.config.RuntimeIntegrationConfig;
import com.vju.club.service.TelegramAlertService;
import com.vju.club.service.TelegramAlertService.InlineButton;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.lang.management.ManagementFactory;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

import static com.vju.club.service.impl.TelegramAlertServiceImpl.escapeHtml;

/**
 * Monitors backend runtime health (startup, shutdown, PostgreSQL latency, JVM Heap)
 * and dispatches Telegram alerts only on lifecycle or state transitions (degraded <-> recovered).
 */
@Component
@Slf4j
@RequiredArgsConstructor
public class ServiceHealthMonitor {
    private static final double HEAP_WARN_PCT = 85.0;
    private static final long DB_SLOW_MS = 1_500L;

    private final JdbcTemplate jdbcTemplate;
    private final RuntimeIntegrationConfig runtimeIntegrationConfig;
    private final TelegramAlertService telegramAlertService;

    private final AtomicBoolean degraded = new AtomicBoolean(false);

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isActive() || !cfg.alertOnServiceHealth()) return;
        String body = """
                • Trạng thái: <b>Backend đã khởi động sẵn sàng</b>
                • JVM Heap: <code>%s</code>
                • PostgreSQL: <code>%s</code>"""
                .formatted(escapeHtml(heapSummary()), escapeHtml(probeDbBrief()));
        telegramAlertService.sendInteractiveAlertAsync(
                "service-startup",
                "Service khởi động thành công",
                body,
                List.of(List.of(new InlineButton("🏥 Xem chi tiết", "sys:status"),
                        new InlineButton("📋 Menu Admin", "menu:home"))));
    }

    @PreDestroy
    public void onShutdown() {
        try {
            RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
            if (!cfg.isActive() || !cfg.alertOnServiceHealth()) return;
            String body = "• Trạng thái: <b>Backend đang tắt / khởi động lại</b>\n• Uptime trước khi tắt: <code>"
                    + escapeHtml(uptimeSummary()) + "</code>";
            telegramAlertService.sendAlertAsync("service-shutdown", "Service đang khởi động lại", body);
        } catch (Exception ignored) {
        }
    }

    @Scheduled(fixedDelay = 300_000L, initialDelay = 120_000L)
    public void checkHealth() {
        RuntimeIntegrationConfig.EffectiveTelegram cfg = runtimeIntegrationConfig.telegram();
        if (!cfg.isActive() || !cfg.alertOnServiceHealth()) return;

        double heapPct = heapUsedPercent();
        long dbMs = probeDbLatencyMs();
        boolean issue = heapPct >= HEAP_WARN_PCT || dbMs < 0 || dbMs >= DB_SLOW_MS;

        if (issue) {
            degraded.set(true);
            String body = """
                    • Cảnh báo: <b>Tài nguyên / CSDL vượt ngưỡng</b>
                    • JVM Heap: <code>%s</code>
                    • PostgreSQL: <code>%s</code>
                    • Uptime: <code>%s</code>"""
                    .formatted(
                            escapeHtml(heapSummary()),
                            dbMs < 0 ? "LỖI KẾT NỐI" : dbMs + " ms",
                            escapeHtml(uptimeSummary()));
            telegramAlertService.sendInteractiveAlertAsync(
                    "service-health-degraded",
                    "Cảnh báo sức khỏe Service",
                    body,
                    List.of(List.of(new InlineButton("🏥 Kiểm tra lại", "sys:status"),
                            new InlineButton("🔧 Chế độ bảo trì", "maint:menu"))));
        } else if (degraded.compareAndSet(true, false)) {
            String body = """
                    • Trạng thái: <b>Service đã phục hồi ổn định</b>
                    • JVM Heap: <code>%s</code>
                    • PostgreSQL: <code>%d ms</code>"""
                    .formatted(escapeHtml(heapSummary()), dbMs);
            telegramAlertService.sendInteractiveAlertAsync(
                    "service-health-recovered",
                    "Service đã phục hồi",
                    body,
                    List.of(List.of(new InlineButton("🏥 Kiểm tra Service", "sys:status"))));
        }
    }

    public String heapSummary() {
        Runtime rt = Runtime.getRuntime();
        long usedMb = (rt.totalMemory() - rt.freeMemory()) / (1024 * 1024);
        long maxMb = Math.max(1L, rt.maxMemory() / (1024 * 1024));
        return String.format("%d / %d MB (%.0f%%)", usedMb, maxMb, (usedMb * 100.0) / maxMb);
    }

    public double heapUsedPercent() {
        Runtime rt = Runtime.getRuntime();
        long used = rt.totalMemory() - rt.freeMemory();
        long max = Math.max(1L, rt.maxMemory());
        return (used * 100.0) / max;
    }

    public String uptimeSummary() {
        long ms = ManagementFactory.getRuntimeMXBean().getUptime();
        Duration d = Duration.ofMillis(ms);
        long days = d.toDays();
        long hours = d.toHoursPart();
        long mins = d.toMinutesPart();
        if (days > 0) return days + "d " + hours + "h " + mins + "m";
        if (hours > 0) return hours + "h " + mins + "m";
        return mins + "m " + d.toSecondsPart() + "s";
    }

    public long probeDbLatencyMs() {
        long t0 = System.nanoTime();
        try {
            Integer val = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            if (val == null || val != 1) return -1L;
            return (System.nanoTime() - t0) / 1_000_000L;
        } catch (Exception e) {
            log.warn("ServiceHealthMonitor DB probe failed: {}", e.getMessage());
            return -1L;
        }
    }

    private String probeDbBrief() {
        long ms = probeDbLatencyMs();
        return ms < 0 ? "DOWN" : "UP (" + ms + " ms)";
    }
}
