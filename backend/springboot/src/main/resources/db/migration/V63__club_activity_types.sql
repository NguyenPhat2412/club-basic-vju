CREATE TABLE club_activity_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
    code VARCHAR(64) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    allow_member_walk_in_attendance BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_club_activity_types_club_code UNIQUE (club_id, code)
);

CREATE INDEX idx_club_activity_types_club_sort
    ON club_activity_types (club_id, status, sort_order, name);

INSERT INTO club_activity_types (club_id, code, name, description, allow_member_walk_in_attendance, status, sort_order)
SELECT c.id, d.code, d.name, d.description, d.walk_in, 'ACTIVE', d.sort_order
FROM clubs c
CROSS JOIN (
    VALUES
        ('CLUB_EVENT', 'Sự kiện câu lạc bộ', 'Sự kiện chuyên đề, giao lưu hoặc chương trình do CLB tổ chức.', FALSE, 1),
        ('MEETING', 'Lịch sinh hoạt nội bộ CLB', 'Buổi họp, tập luyện định kỳ nội bộ; thành viên CLB có thể điểm danh trực tiếp không cần đăng ký trước.', TRUE, 2),
        ('WORKSHOP', 'Workshop / Hội thảo', 'Hội thảo chuyên môn, chia sẻ kỹ năng hoặc đào tạo.', FALSE, 3),
        ('RECRUITMENT', 'Tuyển thành viên / CTV', 'Hoạt động tuyển thành viên mới, phỏng vấn hoặc giới thiệu CLB.', FALSE, 4)
) AS d(code, name, description, walk_in, sort_order)
ON CONFLICT (club_id, code) DO NOTHING;

ALTER TABLE events DROP CONSTRAINT IF EXISTS ck_events_type;
ALTER TABLE events ALTER COLUMN event_type TYPE VARCHAR(64);
ALTER TABLE events ADD COLUMN IF NOT EXISTS activity_type_id UUID REFERENCES club_activity_types(id) ON DELETE SET NULL;

UPDATE events e
SET activity_type_id = cat.id
FROM club_activity_types cat
WHERE cat.club_id = e.club_id
  AND cat.code = e.event_type
  AND e.activity_type_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_events_activity_type_id ON events (activity_type_id);
