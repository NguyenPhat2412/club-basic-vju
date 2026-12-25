-- V75: Seed department-specific application questions for ARC (Ban A, Ban R, Ban C)
-- so selecting each department dynamically reveals its tailored question right below Section 3.

DO $$
DECLARE
    v_arc_id UUID;
    v_ban_a UUID;
    v_ban_r UUID;
    v_ban_c UUID;
    v_questions JSONB;
BEGIN
    SELECT id INTO v_arc_id FROM clubs WHERE UPPER(code) = 'ARC' LIMIT 1;
    IF v_arc_id IS NULL THEN
        RETURN;
    END IF;

    SELECT id INTO v_ban_a FROM departments
     WHERE club_id = v_arc_id AND status = 'ACTIVE' AND LOWER(name) LIKE 'ban a%' LIMIT 1;
    SELECT id INTO v_ban_r FROM departments
     WHERE club_id = v_arc_id AND status = 'ACTIVE' AND LOWER(name) LIKE 'ban r%' LIMIT 1;
    SELECT id INTO v_ban_c FROM departments
     WHERE club_id = v_arc_id AND status = 'ACTIVE' AND LOWER(name) LIKE 'ban c%' LIMIT 1;

    v_questions := '[]'::jsonb;
    IF v_ban_a IS NOT NULL THEN
        v_questions := v_questions || jsonb_build_array(jsonb_build_object(
            'key', 'arc_ban_a_academic_focus',
            'label', 'Bạn quan tâm đến chủ đề học thuật hoặc hoạt động cố vấn học tập nào tại Ban A?',
            'type', 'TEXTAREA',
            'required', true,
            'placeholder', 'VD: Seminar chuyên ngành, mentoring học bổng, tài liệu ôn thi...',
            'options', '[]'::jsonb,
            'departmentId', v_ban_a::text
        ));
    END IF;
    IF v_ban_r IS NOT NULL THEN
        v_questions := v_questions || jsonb_build_array(jsonb_build_object(
            'key', 'arc_ban_r_research_interest',
            'label', 'Bạn đã từng tham gia hoặc muốn theo đuổi hướng nghiên cứu khoa học nào tại Ban R?',
            'type', 'TEXTAREA',
            'required', true,
            'placeholder', 'VD: NCKH sinh viên, viết bài báo khoa học, phân tích dữ liệu...',
            'options', '[]'::jsonb,
            'departmentId', v_ban_r::text
        ));
    END IF;
    IF v_ban_c IS NOT NULL THEN
        v_questions := v_questions || jsonb_build_array(jsonb_build_object(
            'key', 'arc_ban_c_comm_strength',
            'label', 'Bạn mạnh ở mảng truyền thông nào và có sản phẩm/ý tưởng muốn chia sẻ cho Ban C không?',
            'type', 'TEXTAREA',
            'required', true,
            'placeholder', 'VD: Viết nội dung, thiết kế Canva/PTS, chụp ảnh/quay dựng, đối ngoại...',
            'options', '[]'::jsonb,
            'departmentId', v_ban_c::text
        ));
    END IF;

    IF jsonb_array_length(v_questions) > 0 THEN
        UPDATE club_application_forms
           SET fields_config = v_questions::text
         WHERE club_id = v_arc_id
           AND is_default = TRUE
           AND COALESCE(NULLIF(TRIM(fields_config), ''), '[]') = '[]';
    END IF;
END $$;
