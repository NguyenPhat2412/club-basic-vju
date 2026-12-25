-- V74: Align ARC departments to its real 3-department structure (Ban A, Ban R, Ban C)
-- and remove redundant default custom questions (motivation, skills, timeCommitment)
-- already covered by core application form fields.

DO $$
DECLARE
    v_arc_id UUID;
BEGIN
    SELECT id INTO v_arc_id FROM clubs WHERE UPPER(code) = 'ARC' LIMIT 1;

    IF v_arc_id IS NOT NULL THEN
        -- Rename seeded generic ARC departments in place to preserve existing FK references
        IF NOT EXISTS (SELECT 1 FROM departments WHERE club_id = v_arc_id AND LOWER(name) = LOWER('Ban A (Academic)')) THEN
            UPDATE departments
               SET name = 'Ban A (Academic)',
                   description = 'Ban A (Academic) — Chuyên môn học thuật, sinh hoạt chuyên đề và cố vấn học tập tại CLB ARC.'
             WHERE club_id = v_arc_id AND LOWER(name) = LOWER('Ban Nghiên cứu & Học thuật');
        END IF;

        IF NOT EXISTS (SELECT 1 FROM departments WHERE club_id = v_arc_id AND LOWER(name) = LOWER('Ban R (Research)')) THEN
            UPDATE departments
               SET name = 'Ban R (Research)',
                   description = 'Ban R (Research) — Nghiên cứu khoa học sinh viên, công bố bài báo và hội thảo nghiên cứu tại CLB ARC.'
             WHERE club_id = v_arc_id AND LOWER(name) = LOWER('Ban Sự kiện & Hội thảo');
        END IF;

        IF NOT EXISTS (SELECT 1 FROM departments WHERE club_id = v_arc_id AND LOWER(name) = LOWER('Ban C (Communication)')) THEN
            UPDATE departments
               SET name = 'Ban C (Communication)',
                   description = 'Ban C (Communication) — Truyền thông, đối ngoại và lan tỏa hoạt động học thuật của CLB ARC.'
             WHERE club_id = v_arc_id AND LOWER(name) = LOWER('Ban Truyền thông');
        END IF;

        -- Ensure all 3 real ARC departments exist and are ACTIVE
        INSERT INTO departments (club_id, name, description, status)
        SELECT v_arc_id, v.name, v.descr, 'ACTIVE'
          FROM (VALUES
              ('Ban A (Academic)', 'Ban A (Academic) — Chuyên môn học thuật, sinh hoạt chuyên đề và cố vấn học tập tại CLB ARC.'),
              ('Ban R (Research)', 'Ban R (Research) — Nghiên cứu khoa học sinh viên, công bố bài báo và hội thảo nghiên cứu tại CLB ARC.'),
              ('Ban C (Communication)', 'Ban C (Communication) — Truyền thông, đối ngoại và lan tỏa hoạt động học thuật của CLB ARC.')
          ) AS v(name, descr)
         WHERE NOT EXISTS (
             SELECT 1 FROM departments d WHERE d.club_id = v_arc_id AND LOWER(d.name) = LOWER(v.name)
         );

        -- Archive leftover 4th generic department safely (no hard delete to preserve any historical FKs)
        UPDATE departments
           SET status = 'INACTIVE'
         WHERE club_id = v_arc_id
           AND LOWER(name) = LOWER('Ban Đối ngoại');
    END IF;
END $$;

-- Strip the 3 redundant auto-seeded custom fields (motivation, skills, timeCommitment)
-- from club_application_forms.fields_config while preserving any genuinely custom club fields.
UPDATE club_application_forms f
   SET fields_config = COALESCE(
       (
           SELECT jsonb_agg(elem)::text
             FROM jsonb_array_elements(f.fields_config::jsonb) AS elem
            WHERE COALESCE(elem->>'key', '') NOT IN ('motivation', 'skills', 'timeCommitment')
       ),
       '[]'
   )
 WHERE jsonb_typeof(f.fields_config::jsonb) = 'array'
   AND EXISTS (
       SELECT 1
         FROM jsonb_array_elements(f.fields_config::jsonb) AS elem
        WHERE COALESCE(elem->>'key', '') IN ('motivation', 'skills', 'timeCommitment')
   );
