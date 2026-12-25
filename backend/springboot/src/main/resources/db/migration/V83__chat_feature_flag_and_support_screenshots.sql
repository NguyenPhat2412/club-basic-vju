-- V83: System-wide Chat feature flag (default OFF since units use Zalo) & Support ticket screenshot attachments
ALTER TABLE system_settings
    ADD COLUMN IF NOT EXISTS chat_enabled BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE support_tickets
    ADD COLUMN IF NOT EXISTS screenshot_storage_key VARCHAR(500),
    ADD COLUMN IF NOT EXISTS screenshot_file_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS screenshot_content_type VARCHAR(100);
