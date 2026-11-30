-- Ensure every foreign key column has a leading B-Tree index (enforced by DatabaseConstraintsTest).
CREATE INDEX IF NOT EXISTS idx_notification_campaigns_updated_by
    ON notification_campaigns (updated_by);

CREATE INDEX IF NOT EXISTS idx_support_tickets_resolved_by
    ON support_tickets (resolved_by);
