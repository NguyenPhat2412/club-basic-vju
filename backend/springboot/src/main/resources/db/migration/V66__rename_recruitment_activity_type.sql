-- Clarify default RECRUITMENT activity type label so it is distinct from formal club membership recruitment forms.
UPDATE club_activity_types
SET name = 'Phỏng vấn / Tuyển CTV sự kiện',
    description = 'Buổi phỏng vấn tuyển quân, ngày hội giới thiệu CLB hoặc tuyển CTV chạy sự kiện.'
WHERE code = 'RECRUITMENT'
  AND name = 'Tuyển thành viên / CTV';
