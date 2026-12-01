-- V69: Dedicated 2-tier Email Center (System Admin & Per-Club Mail Configs, Templates, Delivery Logs)

CREATE TABLE club_mail_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id UUID NOT NULL UNIQUE REFERENCES clubs(id) ON DELETE CASCADE,
    transport_mode VARCHAR(24) NOT NULL DEFAULT 'SYSTEM_FALLBACK'
        CHECK (transport_mode IN ('SYSTEM_FALLBACK', 'CLUB_SMTP')),
    from_name VARCHAR(120),
    reply_to_email VARCHAR(320),
    signature_text VARCHAR(500),
    accent_tone VARCHAR(24) NOT NULL DEFAULT 'CRIMSON'
        CHECK (accent_tone IN ('CRIMSON', 'SLATE', 'EMERALD', 'AMBER')),
    show_club_logo BOOLEAN NOT NULL DEFAULT TRUE,
    smtp_host VARCHAR(255),
    smtp_port INT NOT NULL DEFAULT 587 CHECK (smtp_port >= 1 AND smtp_port <= 65535),
    smtp_username VARCHAR(320),
    smtp_password_encrypted TEXT,
    smtp_from_email VARCHAR(320),
    smtp_start_tls BOOLEAN NOT NULL DEFAULT TRUE,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID,
    updated_by UUID
);

CREATE TABLE email_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scope VARCHAR(16) NOT NULL CHECK (scope IN ('SYSTEM', 'CLUB')),
    club_id UUID NULL REFERENCES clubs(id) ON DELETE CASCADE,
    template_key VARCHAR(64) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    subject_template VARCHAR(255) NOT NULL,
    badge_label VARCHAR(80),
    heading_template VARCHAR(200) NOT NULL,
    greeting_template VARCHAR(200),
    body_template TEXT NOT NULL,
    cta_label VARCHAR(80),
    cta_url_template VARCHAR(500),
    footer_note VARCHAR(400),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID,
    updated_by UUID,
    CONSTRAINT chk_email_templates_scope_club CHECK (
        (scope = 'SYSTEM' AND club_id IS NULL) OR (scope = 'CLUB')
    )
);

CREATE UNIQUE INDEX uq_email_templates_key_club
    ON email_templates (template_key, COALESCE(club_id, '00000000-0000-0000-0000-000000000000'::uuid));

CREATE INDEX idx_email_templates_club_id
    ON email_templates (club_id);

CREATE TABLE email_delivery_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id UUID NULL REFERENCES clubs(id) ON DELETE SET NULL,
    template_key VARCHAR(64) NOT NULL,
    recipient_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    recipient_email VARCHAR(320) NOT NULL,
    recipient_name VARCHAR(160),
    subject VARCHAR(255) NOT NULL,
    transport_source VARCHAR(24) NOT NULL DEFAULT 'SYSTEM_SMTP'
        CHECK (transport_source IN ('SYSTEM_SMTP', 'CLUB_SMTP')),
    status VARCHAR(20) NOT NULL DEFAULT 'QUEUED'
        CHECK (status IN ('QUEUED', 'SENT', 'FAILED', 'SKIPPED')),
    error_message TEXT,
    retry_count INT NOT NULL DEFAULT 0,
    variables_json TEXT,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID,
    updated_by UUID
);

CREATE INDEX idx_email_delivery_logs_club_created
    ON email_delivery_logs (club_id, created_at DESC);

CREATE INDEX idx_email_delivery_logs_status_created
    ON email_delivery_logs (status, created_at DESC);

CREATE INDEX idx_email_delivery_logs_template_created
    ON email_delivery_logs (template_key, created_at DESC);

CREATE INDEX idx_email_delivery_logs_recipient_user
    ON email_delivery_logs (recipient_user_id);

-- RBAC permissions for per-club Email Center (matching V40 pattern)
INSERT INTO permissions (permission_key, module, action, scope, description)
VALUES
    ('club.email.view', 'club', 'email.view', 'CLUB', 'Xem cấu hình email, mẫu thư và nhật ký gửi email của câu lạc bộ'),
    ('club.email.manage', 'club', 'email.manage', 'CLUB', 'Cấu hình SMTP/người gửi, tùy biến mẫu email và gửi thử email của câu lạc bộ')
ON CONFLICT (permission_key) DO UPDATE
SET
    description = EXCLUDED.description,
    active = TRUE;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON (
    r.code IN ('SYSTEM_ADMIN', 'CLUB_PRESIDENT', 'CLUB_VICE_PRESIDENT')
    AND p.permission_key IN ('club.email.view', 'club.email.manage')
)
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON (
    r.code = 'CLUB_SECRETARY'
    AND p.permission_key = 'club.email.view'
)
ON CONFLICT DO NOTHING;
