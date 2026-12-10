package com.vju.club.service.impl;

import com.vju.club.service.TelegramAlertService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;

/**
 * Nightly bounded-batch housekeeping for high-growth transient and delivery-log tables
 * ({@code notifications}, {@code email_delivery_logs}, {@code password_reset_otps},
 * {@code security_otps}) so PostgreSQL stays compact and fast at 3,000+ students over
 * multi-year academic cycles. Immutable {@code audit_logs} and core academic records
 * (events, attendances, certificates, finances) are never modified.
 */
@Component
@Slf4j
public class DatabaseRetentionScheduler {
    private final JdbcTemplate jdbcTemplate;
    private final boolean enabled;
    private final int readNotificationDays;
    private final int allNotificationDays;
    private final int emailLogDays;
    private final int otpDays;
    private final int batchSize;

    @Autowired(required = false)
    private TelegramAlertService telegramAlertService;

    public DatabaseRetentionScheduler(
            JdbcTemplate jdbcTemplate,
            @Value("${app.retention.enabled:true}") boolean enabled,
            @Value("${app.retention.read-notification-days:90}") int readNotificationDays,
            @Value("${app.retention.all-notification-days:365}") int allNotificationDays,
            @Value("${app.retention.email-log-days:180}") int emailLogDays,
            @Value("${app.retention.otp-days:7}") int otpDays,
            @Value("${app.retention.batch-size:5000}") int batchSize) {
        this.jdbcTemplate = jdbcTemplate;
        this.enabled = enabled;
        this.readNotificationDays = Math.max(7, readNotificationDays);
        this.allNotificationDays = Math.max(this.readNotificationDays, allNotificationDays);
        this.emailLogDays = Math.max(30, emailLogDays);
        this.otpDays = Math.max(1, otpDays);
        this.batchSize = Math.max(100, Math.min(20_000, batchSize));
    }

    public record RetentionSummary(
            int readNotificationsDeleted,
            int expiredNotificationsDeleted,
            int emailLogsDeleted,
            int passwordResetOtpsDeleted,
            int securityOtpsDeleted) {
        public int totalDeleted() {
            return readNotificationsDeleted
                    + expiredNotificationsDeleted
                    + emailLogsDeleted
                    + passwordResetOtpsDeleted
                    + securityOtpsDeleted;
        }
    }

    @Scheduled(cron = "${app.retention.cron:0 15 3 * * *}", zone = "Asia/Ho_Chi_Minh")
    public void scheduledCleanup() {
        if (!enabled) {
            return;
        }
        try {
            RetentionSummary summary = runCleanupOnce();
            if (summary.totalDeleted() > 0) {
                log.info("DB retention cleanup completed: total={} (readNotifs={}, oldNotifs={}, emailLogs={}, resetOtps={}, secOtps={})",
                        summary.totalDeleted(),
                        summary.readNotificationsDeleted(),
                        summary.expiredNotificationsDeleted(),
                        summary.emailLogsDeleted(),
                        summary.passwordResetOtpsDeleted(),
                        summary.securityOtpsDeleted());
            }
        } catch (Exception ex) {
            log.error("DB retention cleanup failed: {}", ex.getMessage(), ex);
            if (telegramAlertService != null) {
                telegramAlertService.sendAlertAsync(
                        "db-retention-error",
                        "Lỗi dọn dữ liệu định kỳ (DB Retention)",
                        "• Chi tiết: <code>" + TelegramAlertServiceImpl.escapeHtml(String.valueOf(ex.getMessage())) + "</code>");
            }
        }
    }

    public RetentionSummary runCleanupOnce() {
        OffsetDateTime now = OffsetDateTime.now();
        int readNotifs = deleteInBatches(
                "DELETE FROM notifications WHERE id IN ("
                        + "SELECT id FROM notifications WHERE read = TRUE AND created_at < ? ORDER BY created_at LIMIT ?)",
                now.minusDays(readNotificationDays));
        int oldNotifs = deleteInBatches(
                "DELETE FROM notifications WHERE id IN ("
                        + "SELECT id FROM notifications WHERE created_at < ? ORDER BY created_at LIMIT ?)",
                now.minusDays(allNotificationDays));
        int emailLogs = deleteInBatches(
                "DELETE FROM email_delivery_logs WHERE id IN ("
                        + "SELECT id FROM email_delivery_logs WHERE created_at < ? ORDER BY created_at LIMIT ?)",
                now.minusDays(emailLogDays));
        int resetOtps = deleteInBatches(
                "DELETE FROM password_reset_otps WHERE id IN ("
                        + "SELECT id FROM password_reset_otps WHERE expires_at < ? ORDER BY expires_at LIMIT ?)",
                now.minusDays(otpDays));
        int secOtps = deleteInBatches(
                "DELETE FROM security_otps WHERE id IN ("
                        + "SELECT id FROM security_otps WHERE expires_at < ? ORDER BY expires_at LIMIT ?)",
                now.minusDays(otpDays));
        return new RetentionSummary(readNotifs, oldNotifs, emailLogs, resetOtps, secOtps);
    }

    private int deleteInBatches(String sql, OffsetDateTime cutoff) {
        int total = 0;
        for (int round = 0; round < 50; round++) {
            int deleted = jdbcTemplate.update(sql, cutoff, batchSize);
            total += deleted;
            if (deleted < batchSize) {
                break;
            }
        }
        return total;
    }
}
