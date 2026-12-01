-- V67: Operational club system roles & permission presets
-- Adds 4 built-in operational roles:
--   1. DEPARTMENT_DEPUTY (Phó ban, scope = DEPARTMENT)
--   2. CLUB_SECRETARY    (Thư ký / Hành chính CLB, scope = CLUB)
--   3. CLUB_TREASURER    (Thủ quỹ CLB, scope = CLUB)
--   4. CLUB_COLLABORATOR (Cộng tác viên / Tập sự, scope = CLUB)
--
-- Notes:
-- - roles has unique index uq_roles_code_ci ON roles (lower(code)), so conflict target is (lower(code)).
-- - trg_role_permissions_scope requires scope_rank(permission.scope) <= scope_rank(role.scope),
--   so DEPARTMENT_DEPUTY only binds DEPARTMENT-scoped permissions (club/department/member view come from CLUB_MEMBER).
-- - Every permission_key below is verified against V1..V66 migrations.

INSERT INTO roles (code, name, description, scope, system)
VALUES
    (
        'DEPARTMENT_DEPUTY',
        'Phó ban',
        'Hỗ trợ Trưởng ban điều phối công việc, tổ chức sinh hoạt và điểm danh trong phạm vi Ban.',
        'DEPARTMENT',
        TRUE
    ),
    (
        'CLUB_SECRETARY',
        'Thư ký / Hành chính CLB',
        'Quản lý điểm danh sự kiện, báo cáo điểm rèn luyện (ĐRL), cấp chứng nhận và lưu trữ kho tài liệu, văn bản CLB.',
        'CLUB',
        TRUE
    ),
    (
        'CLUB_TREASURER',
        'Thủ quỹ CLB',
        'Phụ trách quản lý quỹ, thu chi minh bạch, lưu trữ chứng từ tài chính và báo cáo định kỳ cho Ban Chủ nhiệm.',
        'CLUB',
        TRUE
    ),
    (
        'CLUB_COLLABORATOR',
        'Cộng tác viên / Tập sự',
        'Thành viên tập sự hoặc cộng tác viên sự kiện: xem lịch hoạt động, nhận công việc được giao và trao đổi nhóm.',
        'CLUB',
        TRUE
    )
ON CONFLICT (lower(code)) DO NOTHING;

-- 1. DEPARTMENT_DEPUTY (14 DEPARTMENT-scoped permissions; no department.member.remove / permission.assign / club.update)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'department.member.view',
    'event.view',
    'event.create',
    'event.update',
    'event.attendance',
    'task.view',
    'task.create',
    'task.update',
    'task.verify',
    'document.view',
    'document.upload',
    'chat.view',
    'chat.send',
    'notification.send'
)
WHERE r.code = 'DEPARTMENT_DEPUTY'
ON CONFLICT DO NOTHING;

-- 2. CLUB_SECRETARY (20 CLUB/DEPARTMENT-scoped permissions; no club.inactive / permission.assign / member.remove)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'club.view',
    'department.view',
    'member.view',
    'member.view_detail',
    'application.view',
    'application.view_detail',
    'event.view',
    'event.attendance',
    'event.attendance_edit',
    'certificate.view',
    'certificate.issue',
    'report.training_points.view',
    'document.view',
    'document.upload',
    'document.update',
    'document.delete',
    'notification.send',
    'task.view',
    'chat.view',
    'chat.send'
)
WHERE r.code = 'CLUB_SECRETARY'
ON CONFLICT DO NOTHING;

-- 3. CLUB_TREASURER (11 base CLUB/DEPARTMENT-scoped permissions; V68 attaches finance.* and poll.*)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'club.view',
    'department.view',
    'member.view',
    'event.view',
    'document.view',
    'document.upload',
    'document.update',
    'notification.send',
    'task.view',
    'chat.view',
    'chat.send'
)
WHERE r.code = 'CLUB_TREASURER'
ON CONFLICT DO NOTHING;

-- 4. CLUB_COLLABORATOR (7 read/participation CLUB/DEPARTMENT-scoped permissions)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'club.view',
    'department.view',
    'event.view',
    'task.view',
    'document.view',
    'chat.view',
    'chat.send'
)
WHERE r.code = 'CLUB_COLLABORATOR'
ON CONFLICT DO NOTHING;
