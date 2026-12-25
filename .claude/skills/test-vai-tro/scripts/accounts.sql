-- One account per role in the disposable database. Reuses the seeded student's password hash.
BEGIN;
CREATE TEMP TABLE t(login text, full_name text, role text, club text, department text) ON COMMIT DROP;
INSERT INTO t VALUES
    ('phochunhiem', 'Phó Chủ Nhiệm Test', 'CLUB_VICE_PRESIDENT', 'BIGHEART', NULL),
    ('thuquy',      'Thủ Quỹ Test',       'CLUB_TREASURER',      'BIGHEART', NULL),
    ('thuky',       'Thư Ký Test',        'CLUB_SECRETARY',      'BIGHEART', NULL),
    ('thanhvien',   'Thành Viên Test',    'CLUB_MEMBER',         'BIGHEART', NULL),
    ('ctv',         'Cộng Tác Viên Test', 'CLUB_COLLABORATOR',   'BIGHEART', NULL),
    ('truongban',   'Trưởng Ban Test',    'CLUB_MEMBER',         'BIGHEART', NULL),
    ('truongban',   'Trưởng Ban Test',    'DEPARTMENT_HEAD',     'BIGHEART', 'Ban Truyền thông'),
    ('phoban',      'Phó Ban Test',       'CLUB_MEMBER',         'BIGHEART', NULL),
    ('phoban',      'Phó Ban Test',       'DEPARTMENT_DEPUTY',   'BIGHEART', 'Ban Truyền thông'),
    ('bithu',       'Bí Thư Đoàn Test',   'YOUTH_UNION_LEADER',  'DOANVJU',  NULL),
    ('uyvien',      'Ủy Viên Đoàn Test',  'YOUTH_UNION_OFFICER', 'DOANVJU',  NULL),
    ('kiemnhiem',   'Kiêm Nhiệm Test',    'YOUTH_UNION_OFFICER', 'DOANVJU',  NULL),
    ('kiemnhiem',   'Kiêm Nhiệm Test',    'CLUB_VICE_PRESIDENT', 'BIGHEART', NULL);

INSERT INTO users(id, email, password_hash, full_name, status)
SELECT gen_random_uuid(), p.login || '.t@vju.club', s.password_hash, p.full_name, 'ACTIVE'
FROM (SELECT DISTINCT login, full_name FROM t) p, users s WHERE s.email = 'student@vju.club';

INSERT INTO memberships(id, user_id, club_id)
SELECT gen_random_uuid(), u.id, c.id
FROM (SELECT DISTINCT login, club FROM t) p
JOIN users u ON u.email = p.login || '.t@vju.club' JOIN clubs c ON c.code = p.club;

INSERT INTO user_roles(user_id, role_id, scope, club_id)
SELECT u.id, r.id, 'CLUB', c.id
FROM t JOIN users u ON u.email = t.login || '.t@vju.club' JOIN roles r ON r.code = t.role JOIN clubs c ON c.code = t.club
WHERE t.department IS NULL;

INSERT INTO user_roles(user_id, role_id, scope, department_id)
SELECT u.id, r.id, 'DEPARTMENT', d.id
FROM t JOIN users u ON u.email = t.login || '.t@vju.club' JOIN roles r ON r.code = t.role
JOIN clubs c ON c.code = t.club JOIN departments d ON d.club_id = c.id AND d.name = t.department;

INSERT INTO department_members(department_id, membership_id, club_id)
SELECT d.id, m.id, c.id
FROM t JOIN users u ON u.email = t.login || '.t@vju.club' JOIN clubs c ON c.code = t.club
JOIN memberships m ON m.user_id = u.id AND m.club_id = c.id
JOIN departments d ON d.club_id = c.id AND d.name = t.department;
COMMIT;
