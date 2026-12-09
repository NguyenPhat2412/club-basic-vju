-- Every FK column is indexed (DatabaseConstraintsTest): covers V68 finance/polls and V72 approval columns.
CREATE INDEX IF NOT EXISTS idx_club_finance_transactions_recorded_by ON club_finance_transactions (recorded_by);
CREATE INDEX IF NOT EXISTS idx_club_finance_transactions_approved_by ON club_finance_transactions (approved_by);
CREATE INDEX IF NOT EXISTS idx_club_poll_votes_option_id ON club_poll_votes (option_id);
CREATE INDEX IF NOT EXISTS idx_club_poll_votes_user_id ON club_poll_votes (user_id);
CREATE INDEX IF NOT EXISTS idx_club_polls_created_by_user_id ON club_polls (created_by_user_id);
CREATE INDEX IF NOT EXISTS idx_club_polls_department_id ON club_polls (department_id);
CREATE INDEX IF NOT EXISTS idx_events_approved_by ON events (approved_by);
CREATE INDEX IF NOT EXISTS idx_events_submitted_for_approval_by ON events (submitted_for_approval_by);
