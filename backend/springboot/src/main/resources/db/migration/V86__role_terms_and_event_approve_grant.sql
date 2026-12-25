-- V86: Role assignments with an end date (terms of office, temporary delegation), and a working event.approve.

ALTER TABLE user_roles
    ADD COLUMN expires_at TIMESTAMPTZ,
    ADD CONSTRAINT ck_user_roles_expires_at CHECK (expires_at IS NULL OR expires_at > granted_at);
CREATE INDEX idx_user_roles_expires_at ON user_roles (expires_at) WHERE expires_at IS NOT NULL AND revoked_at IS NULL;

-- Same view as V20 plus the expiry check, so permissions stop at the end date without waiting for the clean-up job.
CREATE OR REPLACE VIEW effective_user_permissions AS
SELECT up.user_id, p.id AS permission_id, p.permission_key, up.scope, up.club_id, up.department_id,
       'DIRECT'::VARCHAR(16) AS source, NULL::UUID AS role_id
FROM user_permissions up
JOIN permissions p ON p.id = up.permission_id AND p.active
LEFT JOIN departments d ON d.id = up.department_id
WHERE up.revoked_at IS NULL
  AND (
      up.scope = 'GLOBAL'
      OR NOT EXISTS (
          SELECT 1 FROM memberships m
          WHERE m.user_id = up.user_id
            AND m.club_id = COALESCE(up.club_id, d.club_id)
            AND m.status = 'SUSPENDED'
      )
  )
UNION ALL
SELECT ur.user_id, p.id, p.permission_key, ur.scope, ur.club_id, ur.department_id,
       'ROLE'::VARCHAR(16), r.id
FROM user_roles ur
JOIN roles r ON r.id = ur.role_id AND r.active
JOIN role_permissions rp ON rp.role_id = r.id
JOIN permissions p ON p.id = rp.permission_id AND p.active
LEFT JOIN departments d ON d.id = ur.department_id
WHERE ur.revoked_at IS NULL
  AND (ur.expires_at IS NULL OR ur.expires_at > now())
  AND (
      ur.scope = 'GLOBAL'
      OR NOT EXISTS (
          SELECT 1 FROM memberships m
          WHERE m.user_id = ur.user_id
            AND m.club_id = COALESCE(ur.club_id, d.club_id)
            AND m.status = 'SUSPENDED'
      )
  );

-- Approving club events used to follow event.create / event.update on the Youth Union, so event.approve did nothing.
-- It now decides; officers get it so that nobody who approves today loses that. Untick it in the role matrix to change this.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.permission_key = 'event.approve'
WHERE r.code = 'YOUTH_UNION_OFFICER'
ON CONFLICT DO NOTHING;
