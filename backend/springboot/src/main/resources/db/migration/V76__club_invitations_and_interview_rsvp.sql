-- V76: Club email/link invitations (JOIN_DIRECT & APPLY_FORM) and 2-way interview RSVP tracking.

CREATE TABLE IF NOT EXISTS club_invitations (
    id UUID PRIMARY KEY,
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    invitee_name VARCHAR(255),
    invite_type VARCHAR(24) NOT NULL,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    note VARCHAR(500),
    invited_by UUID NOT NULL REFERENCES users(id),
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    accepted_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    last_sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID,
    updated_by UUID
);

CREATE INDEX IF NOT EXISTS idx_club_invitations_club_status_created
    ON club_invitations (club_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_club_invitations_club_email
    ON club_invitations (club_id, LOWER(email));

CREATE INDEX IF NOT EXISTS idx_club_invitations_invited_by
    ON club_invitations (invited_by);

CREATE INDEX IF NOT EXISTS idx_club_invitations_department_id
    ON club_invitations (department_id);

CREATE INDEX IF NOT EXISTS idx_club_invitations_accepted_user_id
    ON club_invitations (accepted_user_id);

ALTER TABLE club_applications
    ADD COLUMN IF NOT EXISTS interview_rsvp_status VARCHAR(24),
    ADD COLUMN IF NOT EXISTS interview_rsvp_note VARCHAR(500),
    ADD COLUMN IF NOT EXISTS interview_rsvp_at TIMESTAMPTZ;
