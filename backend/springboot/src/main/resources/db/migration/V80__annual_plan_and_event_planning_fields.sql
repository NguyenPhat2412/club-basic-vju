-- V80: Annual Plan & Two-Stage Event Lifecycle fields (aligned with VJU 2026-2027 Youth Union Master Plan)
--
-- Supports both general annual activities (Hoạt động chung) and recurring internal club activities
-- (Hoạt động thường kỳ nội bộ), including tentative schedules without fixed timestamps during early
-- planning (DRAFT / PENDING_APPROVAL / REVISION_REQUESTED / PLAN_APPROVED), requested budget support,
-- standardized scale (INTERNAL / CAMPUS / VNU / EXTERNAL), activity tier (MAJOR / MINOR / RECURRING),
-- campus zone, external co-hosts, and direct plan/budget/post-report document links.

-- 1. Allow start_time, end_time, registration_deadline to be NULL for unscheduled annual-plan items
ALTER TABLE events
    ALTER COLUMN start_time DROP NOT NULL,
    ALTER COLUMN end_time DROP NOT NULL,
    ALTER COLUMN registration_deadline DROP NOT NULL;

-- 2. Extend event status CHECK constraint to include PLAN_APPROVED ("Đã duyệt kế hoạch")
ALTER TABLE events DROP CONSTRAINT IF EXISTS ck_events_status;
ALTER TABLE events ADD CONSTRAINT ck_events_status CHECK (status IN (
    'DRAFT',
    'PENDING_APPROVAL',
    'REVISION_REQUESTED',
    'PLAN_APPROVED',
    'OPEN_REGISTRATION',
    'CLOSED_REGISTRATION',
    'COMPLETED',
    'CANCELLED'
));

-- 3. Enforce time integrity: registration-open / closed / completed events MUST have concrete timestamps;
--    early planning / cancelled items may omit concrete timestamps if using tentative_time_label.
ALTER TABLE events DROP CONSTRAINT IF EXISTS ck_events_time_order;
ALTER TABLE events ADD CONSTRAINT ck_events_time_order CHECK (
    (start_time IS NULL AND end_time IS NULL AND registration_deadline IS NULL
     AND status IN ('DRAFT', 'PENDING_APPROVAL', 'REVISION_REQUESTED', 'PLAN_APPROVED', 'CANCELLED'))
    OR
    (start_time IS NOT NULL AND end_time IS NOT NULL AND registration_deadline IS NOT NULL
     AND start_time < end_time AND registration_deadline <= start_time)
);

-- 4. Add annual-plan & governance fields
ALTER TABLE events
    ADD COLUMN IF NOT EXISTS academic_year VARCHAR(16),
    ADD COLUMN IF NOT EXISTS plan_category VARCHAR(24) NOT NULL DEFAULT 'GENERAL',
    ADD COLUMN IF NOT EXISTS activity_tier VARCHAR(16),
    ADD COLUMN IF NOT EXISTS event_scale VARCHAR(16) NOT NULL DEFAULT 'CAMPUS',
    ADD COLUMN IF NOT EXISTS campus_zone VARCHAR(16),
    ADD COLUMN IF NOT EXISTS tentative_time_label VARCHAR(160),
    ADD COLUMN IF NOT EXISTS duration_label VARCHAR(80),
    ADD COLUMN IF NOT EXISTS requested_budget_vnd BIGINT,
    ADD COLUMN IF NOT EXISTS external_co_hosts VARCHAR(300),
    ADD COLUMN IF NOT EXISTS plan_document_url VARCHAR(500),
    ADD COLUMN IF NOT EXISTS budget_document_url VARCHAR(500),
    ADD COLUMN IF NOT EXISTS post_report_url VARCHAR(500),
    ADD COLUMN IF NOT EXISTS plan_notes VARCHAR(1000);

ALTER TABLE events DROP CONSTRAINT IF EXISTS ck_events_plan_category;
ALTER TABLE events ADD CONSTRAINT ck_events_plan_category
    CHECK (plan_category IN ('GENERAL', 'RECURRING_INTERNAL'));

ALTER TABLE events DROP CONSTRAINT IF EXISTS ck_events_activity_tier;
ALTER TABLE events ADD CONSTRAINT ck_events_activity_tier
    CHECK (activity_tier IS NULL OR activity_tier IN ('MAJOR', 'MINOR', 'RECURRING'));

ALTER TABLE events DROP CONSTRAINT IF EXISTS ck_events_scale;
ALTER TABLE events ADD CONSTRAINT ck_events_scale
    CHECK (event_scale IN ('INTERNAL', 'CAMPUS', 'VNU', 'EXTERNAL'));

ALTER TABLE events DROP CONSTRAINT IF EXISTS ck_events_campus_zone;
ALTER TABLE events ADD CONSTRAINT ck_events_campus_zone
    CHECK (campus_zone IS NULL OR campus_zone IN ('HOA_LAC', 'MY_DINH', 'BOTH', 'EXTERNAL', 'TBD'));

ALTER TABLE events DROP CONSTRAINT IF EXISTS ck_events_requested_budget;
ALTER TABLE events ADD CONSTRAINT ck_events_requested_budget
    CHECK (requested_budget_vnd IS NULL OR requested_budget_vnd >= 0);

-- 5. Backfill academic_year & event_scale for existing rows
UPDATE events
SET academic_year = CASE
        WHEN academic_term ~ '^\d{4}-[123]$' THEN
            split_part(academic_term, '-', 1) || '-' || ((split_part(academic_term, '-', 1)::int) + 1)::text
        WHEN start_time IS NOT NULL THEN
            CASE
                WHEN EXTRACT(MONTH FROM start_time AT TIME ZONE 'Asia/Ho_Chi_Minh') >= 9
                    THEN EXTRACT(YEAR FROM start_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::int::text
                         || '-' || (EXTRACT(YEAR FROM start_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::int + 1)::text
                ELSE (EXTRACT(YEAR FROM start_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::int - 1)::text
                     || '-' || EXTRACT(YEAR FROM start_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::int::text
            END
        ELSE NULL
    END
WHERE academic_year IS NULL;

UPDATE events
SET event_scale = 'INTERNAL'
WHERE allow_public_attendees = FALSE
  AND allow_ctv = FALSE
  AND event_scale = 'CAMPUS';

-- 6. Composite index for Annual Plan queries & reporting
CREATE INDEX IF NOT EXISTS idx_events_annual_plan
    ON events (academic_year, plan_category, club_id, status);
