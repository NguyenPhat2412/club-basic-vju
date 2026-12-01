-- V70: Ensure DEPARTMENT_HEAD (Trưởng ban) role is active and equipped with the complete
-- DEPARTMENT-scoped permission set across operations, delegation, certificates, chat, and polls.

INSERT INTO roles (code, name, description, scope, system, active, max_holders)
VALUES (
    'DEPARTMENT_HEAD',
    'Trưởng ban',
    'Điều hành toàn diện hoạt động, nhân sự, sự kiện, công việc, tài liệu và phân quyền trong phạm vi Ban phụ trách.',
    'DEPARTMENT',
    TRUE,
    TRUE,
    1
)
ON CONFLICT (lower(code)) DO UPDATE
SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    active = TRUE,
    max_holders = COALESCE(roles.max_holders, 1);

-- Grant full verified DEPARTMENT-scoped permissions (strictly respecting trg_role_permissions_scope)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'department.update',
    'department.member.view',
    'department.member.add',
    'department.member.remove',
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
    'report.training_points.view',
    'task.view',
    'task.create',
    'task.update',
    'task.verify',
    'document.view',
    'document.upload',
    'document.update',
    'chat.view',
    'chat.send',
    'chat.summarize',
    'notification.send',
    'poll.view',
    'poll.create',
    'poll.vote'
)
WHERE r.code = 'DEPARTMENT_HEAD'
  AND p.scope = 'DEPARTMENT'
ON CONFLICT DO NOTHING;
