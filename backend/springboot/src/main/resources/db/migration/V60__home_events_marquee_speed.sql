-- Configurable home events marquee scroll pace (seconds per event card; higher = slower).
ALTER TABLE system_settings
    ADD COLUMN IF NOT EXISTS home_events_marquee_seconds_per_card INTEGER NOT NULL DEFAULT 9
        CONSTRAINT chk_system_settings_home_marquee_speed
            CHECK (home_events_marquee_seconds_per_card BETWEEN 3 AND 30);
