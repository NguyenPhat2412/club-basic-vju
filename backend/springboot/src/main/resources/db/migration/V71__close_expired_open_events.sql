-- BUG-001: Close expired OPEN_REGISTRATION events whose end_time or registration_deadline has already passed.
UPDATE events
SET status = 'COMPLETED',
    completed_at = COALESCE(completed_at, end_time)
WHERE status = 'OPEN_REGISTRATION'
  AND end_time <= NOW();

UPDATE events
SET status = 'CLOSED_REGISTRATION'
WHERE status = 'OPEN_REGISTRATION'
  AND end_time > NOW()
  AND registration_deadline <= NOW();
