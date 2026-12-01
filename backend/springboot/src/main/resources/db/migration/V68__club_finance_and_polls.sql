-- V68: Club Finance Ledger (Thu / Chi) and Internal Club Polls (Biểu quyết nội bộ)

CREATE TABLE club_finance_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    event_id UUID NULL REFERENCES events(id) ON DELETE SET NULL,
    tx_type VARCHAR(16) NOT NULL CHECK (tx_type IN ('INCOME', 'EXPENSE')),
    category VARCHAR(64) NOT NULL,
    title VARCHAR(200) NOT NULL,
    amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status VARCHAR(16) NOT NULL DEFAULT 'APPROVED' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    note VARCHAR(1000),
    receipt_url VARCHAR(500),
    recorded_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    approved_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID,
    updated_by UUID
);

CREATE INDEX idx_club_finance_tx_club_occurred
    ON club_finance_transactions (club_id, occurred_at DESC);

CREATE INDEX idx_club_finance_tx_event
    ON club_finance_transactions (event_id);

CREATE TABLE club_polls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    department_id UUID NULL REFERENCES departments(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    description VARCHAR(1000),
    status VARCHAR(16) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
    allow_multiple BOOLEAN NOT NULL DEFAULT FALSE,
    anonymous BOOLEAN NOT NULL DEFAULT FALSE,
    closes_at TIMESTAMPTZ NULL,
    created_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID,
    updated_by UUID
);

CREATE INDEX idx_club_polls_club_created
    ON club_polls (club_id, created_at DESC);

CREATE TABLE club_poll_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id UUID NOT NULL REFERENCES club_polls(id) ON DELETE CASCADE,
    label VARCHAR(200) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0
);

CREATE INDEX idx_club_poll_options_poll_sort
    ON club_poll_options (poll_id, sort_order);

CREATE TABLE club_poll_votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id UUID NOT NULL REFERENCES club_polls(id) ON DELETE CASCADE,
    option_id UUID NOT NULL REFERENCES club_poll_options(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_club_poll_votes_poll_option_user UNIQUE (poll_id, option_id, user_id)
);

CREATE INDEX idx_club_poll_votes_poll_user
    ON club_poll_votes (poll_id, user_id);

-- Seed RBAC permissions (idempotent)
-- poll.* are DEPARTMENT-scoped so DEPARTMENT_HEAD / DEPARTMENT_DEPUTY satisfy trg_role_permissions_scope
INSERT INTO permissions (permission_key, module, action, scope, description)
VALUES
    ('finance.view', 'finance', 'view', 'CLUB', 'Xem sổ quỹ thu chi và tổng hợp tài chính câu lạc bộ'),
    ('finance.manage', 'finance', 'manage', 'CLUB', 'Ghi nhận, phê duyệt và quản lý giao dịch thu chi câu lạc bộ'),
    ('poll.view', 'poll', 'view', 'DEPARTMENT', 'Xem danh sách và kết quả biểu quyết nội bộ câu lạc bộ'),
    ('poll.create', 'poll', 'create', 'DEPARTMENT', 'Tạo, đóng mở và xoá biểu quyết nội bộ câu lạc bộ'),
    ('poll.vote', 'poll', 'vote', 'DEPARTMENT', 'Tham gia bình chọn trong các biểu quyết nội bộ câu lạc bộ')
ON CONFLICT (permission_key) DO NOTHING;

-- Auto-grant permissions to built-in roles (respecting trg_role_permissions_scope)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'finance.view',
    'finance.manage',
    'poll.view',
    'poll.create',
    'poll.vote'
)
WHERE r.code IN ('SYSTEM_ADMIN', 'CLUB_PRESIDENT', 'CLUB_VICE_PRESIDENT', 'CLUB_TREASURER')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'finance.view',
    'poll.view',
    'poll.create',
    'poll.vote'
)
WHERE r.code IN ('CLUB_SECRETARY')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'poll.view',
    'poll.create',
    'poll.vote'
)
WHERE r.code IN ('DEPARTMENT_HEAD', 'DEPARTMENT_DEPUTY')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.permission_key IN (
    'finance.view',
    'poll.view',
    'poll.vote'
)
WHERE r.code IN ('CLUB_MEMBER', 'CLUB_COLLABORATOR')
ON CONFLICT DO NOTHING;
