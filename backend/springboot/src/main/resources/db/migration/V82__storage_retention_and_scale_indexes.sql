-- V82: Targeted retention & 3,000-student scale indexes for fast nightly cleanup
-- of high-growth transient/log tables without full-table scans.

CREATE INDEX IF NOT EXISTS idx_notifications_retention_read
    ON notifications (created_at)
    WHERE read = TRUE;

CREATE INDEX IF NOT EXISTS idx_notifications_retention_created
    ON notifications (created_at);

CREATE INDEX IF NOT EXISTS idx_email_delivery_logs_created
    ON email_delivery_logs (created_at);

CREATE INDEX IF NOT EXISTS idx_password_reset_otps_expires
    ON password_reset_otps (expires_at);

CREATE INDEX IF NOT EXISTS idx_security_otps_expires
    ON security_otps (expires_at);
