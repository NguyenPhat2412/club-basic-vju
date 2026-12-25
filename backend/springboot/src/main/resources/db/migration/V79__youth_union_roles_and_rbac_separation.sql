-- V79: Dedicated Youth Union (DOANVJU) system roles & strict RBAC separation from regular clubs
--
-- Goals:
-- 1. Add 2 dedicated Youth Union system roles:
--    - YOUTH_UNION_LEADER  (Thường trực BCH Đoàn, scope = CLUB)
--    - YOUTH_UNION_OFFICER (Ủy viên BCH Đoàn, scope = CLUB)
-- 2. Map Youth Union-only permissions (directive.create, directive.manage, directive.evaluate,
--    event.approve) exclusively to SYSTEM_ADMIN and Youth Union roles.
-- 3. Strip the 4 Youth Union-only permissions from all regular club/department roles
--    (CLUB_PRESIDENT, CLUB_VICE_PRESIDENT, CLUB_SECRETARY, DEPARTMENT_HEAD, DEPARTMENT_DEPUTY),
--    leaving clubs with club-side directive.view, directive.respond, and event.cohost only.
-- 4. Idempotently migrate existing active DOANVJU leadership/department assignments from
--    legacy club roles to YOUTH_UNION_LEADER / YOUTH_UNION_OFFICER so DOANVJU officers keep
--    seamless access immediately after migration.

-- -----------------------------------------------------------------------------
-- 1. Seed dedicated Youth Union system roles
-- -----------------------------------------------------------------------------
INSERT INTO roles (code, name, description, scope, system)
VALUES
    (
        'YOUTH_UNION_LEADER',
        'Thường trực BCH Đoàn',
        'Bí thư, Phó Bí thư và Thường trực BCH Đoàn trường: ban hành kế hoạch chỉ đạo, phê duyệt sự kiện CLB, nghiệm thu kết quả, cấp chứng nhận và quản lý các ban trực thuộc Đoàn.',
        'CLUB',
        TRUE
    ),
    (
        'YOUTH_UNION_OFFICER',
        'Ủy viên BCH Đoàn',
        'Ủy viên BCH Đoàn phụ trách mảng: soạn thảo kế hoạch triển khai về CLB, theo dõi tiến độ, nghiệm thu báo cáo và tổ chức hoạt động cấp Đoàn.',
        'CLUB',
        TRUE
    )
ON CONFLICT (lower(code)) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. Bind Youth Union permissions to YOUTH_UNION_LEADER & YOUTH_UNION_OFFICER
-- -----------------------------------------------------------------------------
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'directive.view',
    'directive.create',
    'directive.manage',
    'directive.evaluate',
    'event.approve',
    'club.view',
    'club.update',
    'department.view',
    'department.create',
    'department.update',
    'department.activate',
    'department.inactive',
    'department.member.view',
    'department.member.add',
    'department.member.remove',
    'member.view',
    'member.view_detail',
    'member.add',
    'member.update',
    'member.remove',
    'permission.view',
    'permission.assign',
    'permission.revoke',
    'role.view',
    'event.view',
    'event.create',
    'event.update',
    'event.attendance',
    'event.attendance_edit',
    'certificate.view',
    'certificate.issue',
    'certificate.template',
    'certificate.revoke',
    'report.training_points.view',
    'task.view',
    'task.create',
    'task.update',
    'task.verify',
    'document.view',
    'document.upload',
    'document.update',
    'document.delete',
    'document.restore',
    'notification.send',
    'chat.view',
    'chat.send',
    'chat.summarize'
)
WHERE r.code = 'YOUTH_UNION_LEADER'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'directive.view',
    'directive.create',
    'directive.evaluate',
    'club.view',
    'department.view',
    'department.member.view',
    'member.view',
    'event.view',
    'event.create',
    'event.update',
    'event.attendance',
    'certificate.view',
    'certificate.issue',
    'report.training_points.view',
    'task.view',
    'task.create',
    'task.update',
    'task.verify',
    'document.view',
    'document.upload',
    'document.update',
    'notification.send',
    'chat.view',
    'chat.send'
)
WHERE r.code = 'YOUTH_UNION_OFFICER'
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. Auto-migrate existing active DOANVJU officers to YOUTH_UNION_* roles
-- -----------------------------------------------------------------------------
WITH dtn AS (
    SELECT id FROM clubs WHERE lower(code) = 'doanvju' LIMIT 1
),
leader_role AS (
    SELECT id FROM roles WHERE code = 'YOUTH_UNION_LEADER' LIMIT 1
),
legacy_leaders AS (
    SELECT DISTINCT ur.user_id, dtn.id AS club_id, ur.granted_by
    FROM user_roles ur
    JOIN roles r ON r.id = ur.role_id
    CROSS JOIN dtn
    WHERE ur.revoked_at IS NULL
      AND ur.scope = 'CLUB'
      AND ur.club_id = dtn.id
      AND r.code IN ('CLUB_PRESIDENT', 'CLUB_VICE_PRESIDENT', 'CLUB_SECRETARY')
)
INSERT INTO user_roles (user_id, role_id, scope, club_id, department_id, granted_by)
SELECT ll.user_id, lr.id, 'CLUB', ll.club_id, NULL, ll.granted_by
FROM legacy_leaders ll
CROSS JOIN leader_role lr
WHERE NOT EXISTS (
    SELECT 1
    FROM user_roles existing
    WHERE existing.user_id = ll.user_id
      AND existing.role_id = lr.id
      AND existing.scope = 'CLUB'
      AND existing.club_id = ll.club_id
      AND existing.revoked_at IS NULL
);

UPDATE user_roles ur
SET revoked_at = CURRENT_TIMESTAMP
FROM roles r, clubs c
WHERE ur.role_id = r.id
  AND ur.club_id = c.id
  AND ur.revoked_at IS NULL
  AND ur.scope = 'CLUB'
  AND lower(c.code) = 'doanvju'
  AND r.code IN ('CLUB_PRESIDENT', 'CLUB_VICE_PRESIDENT', 'CLUB_SECRETARY');

WITH dtn AS (
    SELECT id FROM clubs WHERE lower(code) = 'doanvju' LIMIT 1
),
officer_role AS (
    SELECT id FROM roles WHERE code = 'YOUTH_UNION_OFFICER' LIMIT 1
),
legacy_officers AS (
    SELECT DISTINCT ur.user_id, dtn.id AS club_id, ur.granted_by
    FROM user_roles ur
    JOIN roles r ON r.id = ur.role_id
    LEFT JOIN departments dep ON dep.id = ur.department_id
    CROSS JOIN dtn
    WHERE ur.revoked_at IS NULL
      AND r.code IN ('DEPARTMENT_HEAD', 'DEPARTMENT_DEPUTY')
      AND (
          (ur.scope = 'CLUB' AND ur.club_id = dtn.id)
          OR (ur.scope = 'DEPARTMENT' AND dep.club_id = dtn.id)
      )
)
INSERT INTO user_roles (user_id, role_id, scope, club_id, department_id, granted_by)
SELECT lo.user_id, orole.id, 'CLUB', lo.club_id, NULL, lo.granted_by
FROM legacy_officers lo
CROSS JOIN officer_role orole
WHERE NOT EXISTS (
    SELECT 1
    FROM user_roles existing
    WHERE existing.user_id = lo.user_id
      AND existing.role_id = orole.id
      AND existing.scope = 'CLUB'
      AND existing.club_id = lo.club_id
      AND existing.revoked_at IS NULL
);

UPDATE user_roles ur
SET revoked_at = CURRENT_TIMESTAMP
FROM roles r, departments dep, clubs c
WHERE ur.role_id = r.id
  AND ur.department_id = dep.id
  AND dep.club_id = c.id
  AND ur.revoked_at IS NULL
  AND ur.scope = 'DEPARTMENT'
  AND lower(c.code) = 'doanvju'
  AND r.code IN ('DEPARTMENT_HEAD', 'DEPARTMENT_DEPUTY');

UPDATE user_roles ur
SET revoked_at = CURRENT_TIMESTAMP
FROM roles r, clubs c
WHERE ur.role_id = r.id
  AND ur.club_id = c.id
  AND ur.revoked_at IS NULL
  AND ur.scope = 'CLUB'
  AND lower(c.code) = 'doanvju'
  AND r.code IN ('DEPARTMENT_HEAD', 'DEPARTMENT_DEPUTY');

-- -----------------------------------------------------------------------------
-- 4. Strip Youth Union-only permissions from all regular Club & Department roles
-- -----------------------------------------------------------------------------
DELETE FROM role_permissions
WHERE role_id IN (
    SELECT id FROM roles
    WHERE code IN (
        'CLUB_PRESIDENT',
        'CLUB_VICE_PRESIDENT',
        'CLUB_SECRETARY',
        'DEPARTMENT_HEAD',
        'DEPARTMENT_DEPUTY'
    )
)
AND permission_id IN (
    SELECT id FROM permissions
    WHERE permission_key IN (
        'directive.create',
        'directive.manage',
        'directive.evaluate',
        'event.approve'
    )
);
