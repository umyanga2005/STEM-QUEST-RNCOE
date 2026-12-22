-- =============================================================================
-- STEM QUEST — 0013_v2_student_quiz_profile_and_find_word.sql
-- v2.0.0 RNCOE Exhibition Edition
--   1. Adds `quiz_profile` jsonb column to `public.students` for per-student
--      activity restrictions, extra time / untimed mode, extra hearts, and
--      difficulty/grade overrides (idempotent).
--   2. Seeds published `find-word` questions per stream so all 10 active
--      activity types are playable out of the box in Supabase.
-- =============================================================================

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS quiz_profile jsonb NOT NULL DEFAULT '{}'::jsonb;

INSERT INTO activity_types (slug, name, description)
VALUES (
  'find-word',
  'Find the Word',
  'Letter-grid word search — students find hidden STEM vocabulary terms in the grid.'
)
ON CONFLICT (slug) DO NOTHING;

DO $$
DECLARE
  v_find_word_id bigint;
  v_science_l1 bigint;
  v_tech_l1 bigint;
  v_eng_l1 bigint;
  v_math_l1 bigint;
BEGIN
  SELECT id INTO v_find_word_id FROM activity_types WHERE slug = 'find-word' LIMIT 1;
  IF v_find_word_id IS NULL THEN
    RETURN;
  END IF;

  SELECT l.id INTO v_science_l1
  FROM levels l JOIN streams s ON s.id = l.stream_id
  WHERE s.slug = 'science' AND l.number = 1 LIMIT 1;

  SELECT l.id INTO v_tech_l1
  FROM levels l JOIN streams s ON s.id = l.stream_id
  WHERE s.slug = 'technology' AND l.number = 1 LIMIT 1;

  SELECT l.id INTO v_eng_l1
  FROM levels l JOIN streams s ON s.id = l.stream_id
  WHERE s.slug = 'engineering' AND l.number = 1 LIMIT 1;

  SELECT l.id INTO v_math_l1
  FROM levels l JOIN streams s ON s.id = l.stream_id
  WHERE s.slug = 'mathematics' AND l.number = 1 LIMIT 1;

  IF v_science_l1 IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM questions WHERE activity_type_id = v_find_word_id AND level_id = v_science_l1
  ) THEN
    INSERT INTO questions (
      stream_id, level_id, activity_type_id, prompt, instructions, explanation,
      payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status
    )
    SELECT
      l.stream_id, l.id, v_find_word_id,
      'Find the 3 foundational science terms hidden in the grid: ATOM, CELL, ENERGY.',
      'Tap or swipe from the first letter to the last letter of each hidden STEM word.',
      'Atoms form matter, cells form living organisms, and energy drives physical change.',
      '{"schemaVersion":"1.0","grid":[["A","T","O","M","X","P"],["K","R","B","Q","V","D"],["J","C","E","L","L","N"],["W","S","I","H","U","T"],["F","G","Z","Y","P","M"],["E","N","E","R","G","Y"]],"words":[{"id":"w1","label":"ATOM"},{"id":"w2","label":"CELL"},{"id":"w3","label":"ENERGY"}],"allowRetry":true}'::jsonb,
      '{"placements":[{"wordId":"w1","startRow":0,"startCol":0,"endRow":0,"endCol":3},{"wordId":"w2","startRow":2,"startCol":1,"endRow":2,"endCol":4},{"wordId":"w3","startRow":5,"startCol":0,"endRow":5,"endCol":5}]}'::jsonb,
      '[{"level":1,"text":"Scan rows 1, 3, and 6 left-to-right."}]'::jsonb,
      100, 1, 6, 8, 'published'
    FROM levels l WHERE l.id = v_science_l1;
  END IF;

  IF v_tech_l1 IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM questions WHERE activity_type_id = v_find_word_id AND level_id = v_tech_l1
  ) THEN
    INSERT INTO questions (
      stream_id, level_id, activity_type_id, prompt, instructions, explanation,
      payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status
    )
    SELECT
      l.stream_id, l.id, v_find_word_id,
      'Find the 3 computing words hidden in the grid: BINARY, CODE, ROBOT.',
      'Tap or swipe from the first letter to the last letter of each hidden STEM word.',
      'Computers process binary data using code that can control hardware such as robots.',
      '{"schemaVersion":"1.0","grid":[["B","I","N","A","R","Y","K"],["M","P","T","V","L","Q","C"],["G","H","S","W","X","Z","O"],["F","J","U","K","A","N","D"],["L","M","P","Q","V","R","E"],["T","R","O","B","O","T","Y"],["Z","C","S","D","W","X","P"]],"words":[{"id":"w1","label":"BINARY"},{"id":"w2","label":"CODE"},{"id":"w3","label":"ROBOT"}],"allowRetry":true}'::jsonb,
      '{"placements":[{"wordId":"w1","startRow":0,"startCol":0,"endRow":0,"endCol":5},{"wordId":"w2","startRow":1,"startCol":6,"endRow":4,"endCol":6},{"wordId":"w3","startRow":5,"startCol":1,"endRow":5,"endCol":5}]}'::jsonb,
      '[{"level":1,"text":"CODE runs vertically along the rightmost column."}]'::jsonb,
      100, 1, 6, 8, 'published'
    FROM levels l WHERE l.id = v_tech_l1;
  END IF;

  IF v_eng_l1 IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM questions WHERE activity_type_id = v_find_word_id AND level_id = v_eng_l1
  ) THEN
    INSERT INTO questions (
      stream_id, level_id, activity_type_id, prompt, instructions, explanation,
      payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status
    )
    SELECT
      l.stream_id, l.id, v_find_word_id,
      'Find the 3 engineering terms in the grid: LEVER, GEAR, BRIDGE.',
      'Tap or swipe from the first letter to the last letter of each hidden STEM word.',
      'Levers and gears transmit mechanical advantage; bridges span gaps under load.',
      '{"schemaVersion":"1.0","grid":[["K","L","E","V","E","R","M"],["G","P","T","Q","W","X","N"],["E","S","D","F","H","J","Z"],["A","C","V","N","M","Y","T"],["R","H","K","L","P","W","Q"],["X","Z","T","U","O","A","S"],["D","B","R","I","D","G","E"]],"words":[{"id":"w1","label":"LEVER"},{"id":"w2","label":"GEAR"},{"id":"w3","label":"BRIDGE"}],"allowRetry":true}'::jsonb,
      '{"placements":[{"wordId":"w1","startRow":0,"startCol":1,"endRow":0,"endCol":5},{"wordId":"w2","startRow":1,"startCol":0,"endRow":4,"endCol":0},{"wordId":"w3","startRow":6,"startCol":1,"endRow":6,"endCol":6}]}'::jsonb,
      '[{"level":1,"text":"BRIDGE sits along the bottom row."}]'::jsonb,
      100, 1, 6, 8, 'published'
    FROM levels l WHERE l.id = v_eng_l1;
  END IF;

  IF v_math_l1 IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM questions WHERE activity_type_id = v_find_word_id AND level_id = v_math_l1
  ) THEN
    INSERT INTO questions (
      stream_id, level_id, activity_type_id, prompt, instructions, explanation,
      payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status
    )
    SELECT
      l.stream_id, l.id, v_find_word_id,
      'Find the 3 mathematics terms in the grid: ANGLE, PRIME, RATIO.',
      'Tap or swipe from the first letter to the last letter of each hidden STEM word.',
      'Angles measure turns, primes have two divisors, and ratios compare quantities.',
      '{"schemaVersion":"1.0","grid":[["K","A","N","G","L","E","T"],["P","V","B","N","M","Q","W"],["R","X","C","D","F","H","J"],["I","S","K","L","Z","Y","U"],["M","T","P","G","W","N","C"],["E","B","H","J","D","V","S"],["Q","X","R","A","T","I","O"]],"words":[{"id":"w1","label":"ANGLE"},{"id":"w2","label":"PRIME"},{"id":"w3","label":"RATIO"}],"allowRetry":true}'::jsonb,
      '{"placements":[{"wordId":"w1","startRow":0,"startCol":1,"endRow":0,"endCol":5},{"wordId":"w2","startRow":1,"startCol":0,"endRow":5,"endCol":0},{"wordId":"w3","startRow":6,"startCol":2,"endRow":6,"endCol":6}]}'::jsonb,
      '[{"level":1,"text":"PRIME goes vertically down column 1."}]'::jsonb,
      100, 1, 6, 8, 'published'
    FROM levels l WHERE l.id = v_math_l1;
  END IF;
END $$;
