-- V85: Youth Union member book (Sổ Đoàn viên). Keyed by student code, not by account, because many
-- members have never signed in. created_by / updated_by are plain UUIDs on purpose (see V9).
CREATE TABLE union_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_code VARCHAR(50) NOT NULL CHECK (student_code = upper(student_code)),
    full_name VARCHAR(200) NOT NULL,
    cohort VARCHAR(30) NOT NULL,
    branch VARCHAR(120) NOT NULL,
    book_status VARCHAR(16) NOT NULL DEFAULT 'NOT_SUBMITTED'
        CHECK (book_status IN ('NOT_SUBMITTED', 'SUBMITTED', 'RETURNED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by UUID,
    updated_by UUID,
    CONSTRAINT uq_union_members_student_code UNIQUE (student_code)
);

CREATE INDEX idx_union_members_branch ON union_members (branch, student_code);
