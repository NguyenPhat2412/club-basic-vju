-- V84: Store uploaded finance receipt images (R2 / local DocumentStorage) on club_finance_transactions
ALTER TABLE club_finance_transactions
    ADD COLUMN IF NOT EXISTS receipt_storage_key VARCHAR(512),
    ADD COLUMN IF NOT EXISTS receipt_file_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS receipt_content_type VARCHAR(100);
