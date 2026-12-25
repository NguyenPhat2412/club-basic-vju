-- V77: Youth Union Top-Down Directives (VJU Annual & VNU Directive),
--      Inter-Club Collaboration (event_co_hosts lifecycle), Campaign Fundraising Roll-up,
--      Inter-Club Task Assignment, and Explicit Hierarchical RBAC Permissions.

-- -----------------------------------------------------------------------------
-- 1. Youth Union Directives (Kế hoạch / Công văn chỉ đạo từ Đoàn -> CLB)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS youth_union_directives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(32) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    source_type VARCHAR(24) NOT NULL DEFAULT 'VJU_ANNUAL'
        CHECK (source_type IN ('VJU_ANNUAL', 'VNU_DIRECTIVE')),
    external_ref_no VARCHAR(64),
    owner_department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    campaign_event_id UUID REFERENCES events(id) ON DELETE SET NULL,
    attachment_document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
    academic_term VARCHAR(16),
    due_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'ISSUED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    reminder_sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID,
    updated_by UUID
);

CREATE INDEX IF NOT EXISTS idx_yu_directives_status_due
    ON youth_union_directives (status, due_at ASC);
CREATE INDEX IF NOT EXISTS idx_yu_directives_source_term
    ON youth_union_directives (source_type, academic_term);
CREATE INDEX IF NOT EXISTS idx_yu_directives_owner_dept
    ON youth_union_directives (owner_department_id);
CREATE INDEX IF NOT EXISTS idx_yu_directives_owner_user
    ON youth_union_directives (owner_user_id);
CREATE INDEX IF NOT EXISTS idx_yu_directives_campaign_event
    ON youth_union_directives (campaign_event_id);
CREATE INDEX IF NOT EXISTS idx_yu_directives_attachment_doc
    ON youth_union_directives (attachment_document_id);

-- -----------------------------------------------------------------------------
-- 2. Directive -> Club Assignments (Phân giao kế hoạch về từng CLB trực thuộc)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS directive_club_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    directive_id UUID NOT NULL REFERENCES youth_union_directives(id) ON DELETE CASCADE,
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    status VARCHAR(24) NOT NULL DEFAULT 'ASSIGNED'
        CHECK (status IN ('ASSIGNED', 'ACCEPTED', 'DECLINED', 'IN_PROGRESS', 'SUBMITTED', 'EVALUATED', 'WITHDRAWN')),
    linked_event_id UUID REFERENCES events(id) ON DELETE SET NULL,
    club_note VARCHAR(1000),
    report_summary TEXT,
    report_url VARCHAR(500),
    evaluation_rating VARCHAR(24)
        CHECK (evaluation_rating IS NULL OR evaluation_rating IN ('EXCELLENT', 'GOOD', 'SATISFACTORY', 'NEEDS_IMPROVEMENT', 'INCOMPLETE')),
    evaluation_score SMALLINT
        CHECK (evaluation_score IS NULL OR (evaluation_score >= 0 AND evaluation_score <= 100)),
    evaluation_note VARCHAR(1000),
    responded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    responded_at TIMESTAMPTZ,
    submitted_at TIMESTAMPTZ,
    evaluated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    evaluated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID,
    updated_by UUID,
    CONSTRAINT uq_directive_club_assignment UNIQUE (directive_id, club_id)
);

CREATE INDEX IF NOT EXISTS idx_directive_assign_directive
    ON directive_club_assignments (directive_id);
CREATE INDEX IF NOT EXISTS idx_directive_assign_club_status
    ON directive_club_assignments (club_id, status);
CREATE INDEX IF NOT EXISTS idx_directive_assign_linked_event
    ON directive_club_assignments (linked_event_id);
CREATE INDEX IF NOT EXISTS idx_directive_assign_responded_by
    ON directive_club_assignments (responded_by);
CREATE INDEX IF NOT EXISTS idx_directive_assign_evaluated_by
    ON directive_club_assignments (evaluated_by);

-- -----------------------------------------------------------------------------
-- 3. Upgrade event_co_hosts (V49) to full 2-way Inter-Club Collaboration workflow
--    Existing rows default to ACCEPTED for 100% backward compatibility.
-- -----------------------------------------------------------------------------
ALTER TABLE event_co_hosts
    ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'ACCEPTED'
        CHECK (status IN ('INVITED', 'ACCEPTED', 'DECLINED', 'REMOVED')),
    ADD COLUMN IF NOT EXISTS role_note VARCHAR(250),
    ADD COLUMN IF NOT EXISTS response_note VARCHAR(500),
    ADD COLUMN IF NOT EXISTS invited_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS responded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS responded_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_event_co_hosts_club_status
    ON event_co_hosts (club_id, status);
CREATE INDEX IF NOT EXISTS idx_event_co_hosts_invited_by
    ON event_co_hosts (invited_by);
CREATE INDEX IF NOT EXISTS idx_event_co_hosts_responded_by
    ON event_co_hosts (responded_by);

-- -----------------------------------------------------------------------------
-- 4. Extend events, tasks, club_finance_transactions
-- -----------------------------------------------------------------------------
ALTER TABLE events
    ADD COLUMN IF NOT EXISTS source_type VARCHAR(24) NOT NULL DEFAULT 'CLUB_INITIATIVE'
        CHECK (source_type IN ('CLUB_INITIATIVE', 'VJU_ANNUAL', 'VNU_DIRECTIVE')),
    ADD COLUMN IF NOT EXISTS directive_id UUID REFERENCES youth_union_directives(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_events_directive_id
    ON events (directive_id);
CREATE INDEX IF NOT EXISTS idx_events_source_type
    ON events (source_type);

ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS assigned_club_id UUID REFERENCES clubs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_assigned_club_id
    ON tasks (assigned_club_id);

ALTER TABLE club_finance_transactions
    ADD COLUMN IF NOT EXISTS is_campaign_contribution BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_club_finance_tx_campaign_contrib
    ON club_finance_transactions (event_id, status)
    WHERE is_campaign_contribution = TRUE;

-- -----------------------------------------------------------------------------
-- 5. Extend audit_logs resource_type CHECK constraint
-- -----------------------------------------------------------------------------
ALTER TABLE audit_logs DROP CONSTRAINT IF EXISTS ck_audit_logs_resource_type;
ALTER TABLE audit_logs ADD CONSTRAINT ck_audit_logs_resource_type CHECK (resource_type IN
    ('USER', 'CLUB', 'DEPARTMENT', 'MEMBERSHIP', 'DEPARTMENT_MEMBER', 'PERMISSION_GRANT', 'ROLE', 'ROLE_ASSIGNMENT',
     'APPLICATION', 'APPLICATION_FORM', 'DOCUMENT', 'EVENT', 'TASK', 'CHAT_CHANNEL', 'NOTIFICATION', 'SYSTEM_SETTINGS',
     'SECURITY', 'DIRECTIVE', 'EVENT_CO_HOST'));

-- -----------------------------------------------------------------------------
-- 6. Explicit Hierarchical RBAC Permissions (7 new keys)
-- -----------------------------------------------------------------------------
INSERT INTO permissions (permission_key, module, action, scope, description)
VALUES
    ('directive.view', 'directive', 'view', 'DEPARTMENT', 'Xem kế hoạch chỉ đạo của Đoàn Thanh niên liên quan tới đơn vị'),
    ('directive.create', 'directive', 'create', 'DEPARTMENT', 'Soạn thảo kế hoạch / công văn triển khai (phạm vi Đoàn Thanh niên hoặc Hệ thống)'),
    ('directive.manage', 'directive', 'manage', 'CLUB', 'Ban hành, điều chỉnh, thu hồi, điều chuyển CLB hoặc hủy kế hoạch chỉ đạo Đoàn'),
    ('directive.evaluate', 'directive', 'evaluate', 'DEPARTMENT', 'Nghiệm thu, xếp loại và nhận xét kết quả triển khai của CLB'),
    ('directive.respond', 'directive', 'respond', 'CLUB', 'Tiếp nhận, từ chối có lý do, gắn sự kiện và nộp báo cáo kế hoạch Đoàn giao'),
    ('event.approve', 'event', 'approve', 'CLUB', 'Phê duyệt hoặc yêu cầu chỉnh sửa kế hoạch sự kiện CLB gửi lên Đoàn'),
    ('event.cohost', 'event', 'cohost', 'CLUB', 'Mời CLB khác đồng tổ chức, phản hồi lời mời phối hợp và điều phối liên CLB')
ON CONFLICT (permission_key) DO NOTHING;

-- SYSTEM_ADMIN: all 7 permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.code = 'SYSTEM_ADMIN'
  AND p.permission_key IN (
      'directive.view', 'directive.create', 'directive.manage',
      'directive.evaluate', 'directive.respond', 'event.approve', 'event.cohost')
ON CONFLICT DO NOTHING;

-- CLUB_PRESIDENT, CLUB_VICE_PRESIDENT, CLUB_SECRETARY:
-- (Runtime YouthUnionAuthorizationSupport enforces that directive.create/manage/evaluate & event.approve
--  are strictly active ONLY for DOANVJU or GLOBAL actors, while normal clubs use directive.view/respond & event.cohost.)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('CLUB_PRESIDENT', 'CLUB_VICE_PRESIDENT', 'CLUB_SECRETARY')
  AND p.permission_key IN (
      'directive.view', 'directive.create', 'directive.manage',
      'directive.evaluate', 'directive.respond', 'event.approve', 'event.cohost')
ON CONFLICT DO NOTHING;

-- DEPARTMENT_HEAD, DEPARTMENT_DEPUTY:
-- (In DOANVJU: Ủy viên BCH / Trưởng-Phó ban mảng can view, create & evaluate directives for their board;
--  in regular clubs: can view directives assigned to their club and collaborate on ACCEPTED co-hosted events.)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('DEPARTMENT_HEAD', 'DEPARTMENT_DEPUTY')
  AND p.permission_key IN ('directive.view', 'directive.create', 'directive.evaluate')
ON CONFLICT DO NOTHING;
