-- V72: Event approval workflow (DRAFT -> PENDING_APPROVAL -> OPEN_REGISTRATION / REVISION_REQUESTED)
-- and optional event training points (DRL / Youth Union point norm).

ALTER TABLE events DROP CONSTRAINT IF EXISTS ck_events_status;
ALTER TABLE events ADD CONSTRAINT ck_events_status
    CHECK (status IN (
        'DRAFT',
        'PENDING_APPROVAL',
        'REVISION_REQUESTED',
        'OPEN_REGISTRATION',
        'CLOSED_REGISTRATION',
        'COMPLETED',
        'CANCELLED'
    ));

ALTER TABLE events ADD COLUMN IF NOT EXISTS approval_note VARCHAR(1000);
ALTER TABLE events ADD COLUMN IF NOT EXISTS submitted_for_approval_at TIMESTAMPTZ;
ALTER TABLE events ADD COLUMN IF NOT EXISTS submitted_for_approval_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE events ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE events ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
ALTER TABLE events ADD COLUMN IF NOT EXISTS training_points NUMERIC(4, 1);

CREATE INDEX IF NOT EXISTS idx_events_pending_approval
    ON events (submitted_for_approval_at DESC, created_at DESC)
    WHERE status = 'PENDING_APPROVAL';
