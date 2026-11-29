-- V59: Dynamic Support Channel settings + User Bug/Support Tickets + Dedicated RBAC permissions.

-- 1. Extend system_settings with dynamic Support Channel configuration
ALTER TABLE system_settings
    ADD COLUMN IF NOT EXISTS support_channel_url VARCHAR(500),
    ADD COLUMN IF NOT EXISTS support_channel_label VARCHAR(120),
    ADD COLUMN IF NOT EXISTS support_contact_email VARCHAR(320);

-- 2. Seed dedicated Support RBAC permissions (idempotent)
INSERT INTO permissions (permission_key, module, action, scope, description)
VALUES
    ('support.ticket.view', 'support', 'ticket.view', 'GLOBAL', 'Xem danh sách phiếu hỗ trợ và báo cáo lỗi người dùng gửi lên hệ thống'),
    ('support.ticket.manage', 'support', 'ticket.manage', 'GLOBAL', 'Tiếp nhận, cập nhật trạng thái xử lý và phản hồi phiếu hỗ trợ / báo lỗi')
ON CONFLICT (permission_key) DO NOTHING;

-- 3. Grant new support permissions to SYSTEM_ADMIN by default
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN ('support.ticket.view', 'support.ticket.manage')
WHERE r.code = 'SYSTEM_ADMIN'
ON CONFLICT DO NOTHING;

-- 4. Support & Bug Report Tickets table
CREATE TABLE IF NOT EXISTS support_tickets (
    id UUID PRIMARY KEY,
    ticket_code VARCHAR(32) NOT NULL UNIQUE,
    reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(32) NOT NULL DEFAULT 'BUG',
    severity VARCHAR(16) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    title VARCHAR(160) NOT NULL,
    description TEXT NOT NULL,
    page_path VARCHAR(300),
    user_agent VARCHAR(300),
    admin_note TEXT,
    resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_support_tickets_category CHECK (category IN ('BUG', 'ACCOUNT', 'PERMISSION', 'FEEDBACK', 'OTHER')),
    CONSTRAINT ck_support_tickets_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    CONSTRAINT ck_support_tickets_status CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'))
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_reporter_created
    ON support_tickets (reporter_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_support_tickets_status_created
    ON support_tickets (status, created_at DESC);
