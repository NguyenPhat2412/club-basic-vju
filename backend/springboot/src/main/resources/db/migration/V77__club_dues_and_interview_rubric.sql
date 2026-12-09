-- V77: Club interview rubric evaluation fields and periodic member dues cycles/payments.

ALTER TABLE club_applications
    ADD COLUMN IF NOT EXISTS interview_score_motivation SMALLINT,
    ADD COLUMN IF NOT EXISTS interview_score_skills SMALLINT,
    ADD COLUMN IF NOT EXISTS interview_score_fit SMALLINT,
    ADD COLUMN IF NOT EXISTS interview_evaluation_note VARCHAR(1000),
    ADD COLUMN IF NOT EXISTS interview_evaluated_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS interview_evaluated_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_club_applications_interview_evaluated_by
    ON club_applications (interview_evaluated_by);

CREATE TABLE IF NOT EXISTS club_dues_cycles (
    id UUID PRIMARY KEY,
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    title VARCHAR(180) NOT NULL,
    amount BIGINT NOT NULL,
    due_date DATE,
    note VARCHAR(500),
    status VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID,
    updated_by UUID
);

CREATE INDEX IF NOT EXISTS idx_club_dues_cycles_club_created
    ON club_dues_cycles (club_id, created_at DESC);

CREATE TABLE IF NOT EXISTS club_dues_payments (
    id UUID PRIMARY KEY,
    cycle_id UUID NOT NULL REFERENCES club_dues_cycles(id) ON DELETE CASCADE,
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    membership_id UUID NOT NULL REFERENCES memberships(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount BIGINT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'UNPAID',
    paid_at TIMESTAMPTZ,
    marked_by UUID REFERENCES users(id) ON DELETE SET NULL,
    finance_transaction_id UUID REFERENCES club_finance_transactions(id) ON DELETE SET NULL,
    reminded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID,
    updated_by UUID,
    CONSTRAINT uq_club_dues_payment_cycle_member UNIQUE (cycle_id, membership_id)
);

CREATE INDEX IF NOT EXISTS idx_club_dues_payments_cycle_status
    ON club_dues_payments (cycle_id, status);
CREATE INDEX IF NOT EXISTS idx_club_dues_payments_club_id
    ON club_dues_payments (club_id);
CREATE INDEX IF NOT EXISTS idx_club_dues_payments_user_id
    ON club_dues_payments (user_id);
CREATE INDEX IF NOT EXISTS idx_club_dues_payments_marked_by
    ON club_dues_payments (marked_by);
CREATE INDEX IF NOT EXISTS idx_club_dues_payments_tx_id
    ON club_dues_payments (finance_transaction_id);

CREATE INDEX IF NOT EXISTS idx_club_dues_payments_membership_id
    ON club_dues_payments (membership_id);
