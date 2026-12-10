package com.vju.club.integration;

import com.vju.club.service.impl.DatabaseRetentionScheduler;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.OffsetDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class DatabaseRetentionSchedulerTest extends ApiIntegrationTest {
    @Autowired
    private DatabaseRetentionScheduler retentionScheduler;

    @Test
    void cleansExpiredTransientRowsWhilePreservingActiveRecords() {
        OffsetDateTime now = OffsetDateTime.now();

        // 1. Notifications: read >90d deleted, unread 120d kept, unread >365d deleted, read 10d kept
        UUID oldReadNotif = UUID.randomUUID();
        UUID midUnreadNotif = UUID.randomUUID();
        UUID ancientUnreadNotif = UUID.randomUUID();
        UUID recentReadNotif = UUID.randomUUID();

        insertNotification(oldReadNotif, member, true, now.minusDays(100));
        insertNotification(midUnreadNotif, member, false, now.minusDays(120));
        insertNotification(ancientUnreadNotif, member, false, now.minusDays(400));
        insertNotification(recentReadNotif, member, true, now.minusDays(10));

        // 2. Email delivery logs: >180d deleted, 30d kept
        UUID oldEmailLog = UUID.randomUUID();
        UUID recentEmailLog = UUID.randomUUID();
        db.update("INSERT INTO email_delivery_logs (id, template_key, recipient_email, subject, status, created_at) "
                + "VALUES (?, 'WELCOME', 'a@vju.local', 'Old', 'SENT', ?)", oldEmailLog, now.minusDays(200));
        db.update("INSERT INTO email_delivery_logs (id, template_key, recipient_email, subject, status, created_at) "
                + "VALUES (?, 'WELCOME', 'b@vju.local', 'Recent', 'SENT', ?)", recentEmailLog, now.minusDays(30));

        // 3. OTP tables: expired >7d deleted, recent/active kept
        UUID oldResetOtp = UUID.randomUUID();
        UUID recentResetOtp = UUID.randomUUID();
        db.update("INSERT INTO password_reset_otps (id, user_id, otp_hash, expires_at) VALUES (?, ?, 'hash', ?)",
                oldResetOtp, member, now.minusDays(10));
        db.update("INSERT INTO password_reset_otps (id, user_id, otp_hash, expires_at) VALUES (?, ?, 'hash', ?)",
                recentResetOtp, member, now.minusDays(2));

        UUID oldSecOtp = UUID.randomUUID();
        UUID recentSecOtp = UUID.randomUUID();
        db.update("INSERT INTO security_otps (id, user_id, purpose, otp_hash, expires_at) VALUES (?, ?, 'TWO_FACTOR', 'hash', ?)",
                oldSecOtp, member, now.minusDays(10));
        db.update("INSERT INTO security_otps (id, user_id, purpose, otp_hash, expires_at) VALUES (?, ?, 'TWO_FACTOR', 'hash', ?)",
                recentSecOtp, member, now.plusMinutes(5));

        DatabaseRetentionScheduler.RetentionSummary summary = retentionScheduler.runCleanupOnce();

        assertThat(summary.readNotificationsDeleted()).isEqualTo(1);
        assertThat(summary.expiredNotificationsDeleted()).isEqualTo(1);
        assertThat(summary.emailLogsDeleted()).isEqualTo(1);
        assertThat(summary.passwordResetOtpsDeleted()).isEqualTo(1);
        assertThat(summary.securityOtpsDeleted()).isEqualTo(1);

        assertThat(count("SELECT count(*) FROM notifications WHERE id = ?", oldReadNotif)).isZero();
        assertThat(count("SELECT count(*) FROM notifications WHERE id = ?", ancientUnreadNotif)).isZero();
        assertThat(count("SELECT count(*) FROM notifications WHERE id = ?", midUnreadNotif)).isEqualTo(1);
        assertThat(count("SELECT count(*) FROM notifications WHERE id = ?", recentReadNotif)).isEqualTo(1);

        assertThat(count("SELECT count(*) FROM email_delivery_logs WHERE id = ?", oldEmailLog)).isZero();
        assertThat(count("SELECT count(*) FROM email_delivery_logs WHERE id = ?", recentEmailLog)).isEqualTo(1);

        assertThat(count("SELECT count(*) FROM password_reset_otps WHERE id = ?", oldResetOtp)).isZero();
        assertThat(count("SELECT count(*) FROM password_reset_otps WHERE id = ?", recentResetOtp)).isEqualTo(1);

        assertThat(count("SELECT count(*) FROM security_otps WHERE id = ?", oldSecOtp)).isZero();
        assertThat(count("SELECT count(*) FROM security_otps WHERE id = ?", recentSecOtp)).isEqualTo(1);
    }

    private void insertNotification(UUID id, UUID userId, boolean read, OffsetDateTime createdAt) {
        db.update("INSERT INTO notifications (id, user_id, title, message, read, created_at) VALUES (?, ?, 'T', 'M', ?, ?)",
                id, userId, read, createdAt);
    }
}
