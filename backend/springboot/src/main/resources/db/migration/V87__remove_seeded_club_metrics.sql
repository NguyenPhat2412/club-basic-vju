-- V27 seeded club pages with figures that no club entered and no data backs, yet students read them as facts.
-- Remove each seeded figure that is still unchanged; anything a club edited or added stays.
WITH seeded(code, label, value) AS (VALUES
    ('VJUS', 'Giải đấu thường niên', '04 giải'),
    ('VJUS', 'Đội hình thi đấu', '03 tuyến'),
    ('VJUS', 'Buổi tập duy trì', '80+ buổi'),
    ('VJUS', 'Cúp & Huy chương', '12 danh hiệu'),
    ('VJUB', 'Thể thức thi đấu', '3x3 & 5x5'),
    ('VJUB', 'Showdown Events', '03 giải'),
    ('VJUB', 'Tỷ lệ duy trì tập', '92%'),
    ('VJUB', 'Clinic tân binh', '16 buổi/kỳ'),
    ('SUNPINKEY', 'Đội hình hỗn hợp', 'Nam & Nữ'),
    ('SUNPINKEY', 'Giải giao hữu', '05 đợt/năm'),
    ('SUNPINKEY', 'Trại huấn luyện', '02 kỳ/năm'),
    ('SUNPINKEY', 'Hoàn thành cơ bản', '95%'),
    ('MONOZUKURI', 'Nguyên mẫu chế tạo', '18+ mô hình'),
    ('MONOZUKURI', 'Nhóm dự án Lab', '05 nhóm'),
    ('MONOZUKURI', 'Workshop thực hành', '10 buổi/năm'),
    ('MONOZUKURI', 'Sản phẩm triển lãm', '08 đề tài'),
    ('ARC', 'Tiểu ban nghiên cứu', '06 nhóm'),
    ('ARC', 'Seminar học thuật', '14 buổi/năm'),
    ('ARC', 'Đề tài & Báo cáo SV', '22+ công trình'),
    ('ARC', 'Hồ sơ học bổng cố vấn', '30+ hồ sơ'),
    ('NEB', 'Lễ hội văn hóa', '04 mùa/năm'),
    ('NEB', 'Lưu học sinh kết nối', '35+ SV Nhật'),
    ('NEB', 'Workshop truyền thống', '12 chủ đề'),
    ('NEB', 'CTV vận hành lễ hội', '120+ lượt'),
    ('VJUA', 'Phân ban biểu diễn', '03 mảng'),
    ('VJUA', 'Sân khấu thường niên', '09 show'),
    ('VJUA', 'Tiết mục dàn dựng', '35+ tiết mục'),
    ('VJUA', 'Nghệ sĩ & Hậu đài', '40+ thành viên'),
    ('VAC', 'Triển lãm mỹ thuật', '03 kỳ/năm'),
    ('VAC', 'Tác phẩm lưu trữ', '150+ bức'),
    ('VAC', 'Chuyến ký họa thực tế', '12 buổi/năm'),
    ('VAC', 'Bộ sưu tập Artbook', '05 ấn phẩm'),
    ('VJUP', 'Sự kiện tác nghiệp', '25+ sự kiện'),
    ('VJUP', 'Kho ảnh tư liệu', '8.000+ ảnh'),
    ('VJUP', 'Photowalk sáng tác', '10 chuyến/năm'),
    ('VJUP', 'Chuyên đề kỹ thuật', '06 buổi/năm'),
    ('BIGHEART', 'Chiến dịch trọng điểm', '05 đợt/năm'),
    ('BIGHEART', 'Giờ tình nguyện', '1.600+ giờ'),
    ('BIGHEART', 'Cộng tác viên đồng hành', '240+ lượt'),
    ('BIGHEART', 'Điểm trường hỗ trợ', '08 địa điểm'),
    ('OUVEVJU', 'Chiến dịch truyền thông', '18+ chiến dịch'),
    ('OUVEVJU', 'Sự kiện điều phối', '08 chương trình'),
    ('OUVEVJU', 'Độ phủ truyền thông', '250K+ lượt xem'),
    ('OUVEVJU', 'Tổ chuyên môn', '04 tổ'),
    ('HASUKO', 'Workshop ẩm thực', '10 buổi/năm'),
    ('HASUKO', 'Chuyên đề dinh dưỡng', '24 bài viết'),
    ('HASUKO', 'Gian hàng lễ hội', '04 kỳ/năm'),
    ('HASUKO', 'Lượt trải nghiệm', '90+ sinh viên')
)
UPDATE clubs c
SET overview_config = jsonb_set(
    c.overview_config::jsonb,
    '{customMetrics}',
    COALESCE((
        SELECT jsonb_agg(m.item ORDER BY m.position)
        FROM jsonb_array_elements(c.overview_config::jsonb -> 'customMetrics') WITH ORDINALITY AS m(item, position)
        WHERE NOT EXISTS (
            SELECT 1 FROM seeded s
            WHERE s.code = UPPER(c.code) AND s.label = m.item ->> 'label' AND s.value = m.item ->> 'value'
        )
    ), '[]'::jsonb)
)::text
WHERE UPPER(c.code) IN (SELECT code FROM seeded)
  AND jsonb_typeof(c.overview_config::jsonb -> 'customMetrics') = 'array';
