-- V81: Telegram Admin ChatOps (two-way interactive bot, expanded alert streams & webhook security)
ALTER TABLE system_settings
    ADD COLUMN IF NOT EXISTS telegram_alert_on_audit_log BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS telegram_alert_on_support_ticket BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS telegram_alert_on_event_approval BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS telegram_alert_on_service_health BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS telegram_bot_interactive_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS telegram_webhook_secret VARCHAR(128),
    ADD COLUMN IF NOT EXISTS telegram_admin_user_ids VARCHAR(500);
