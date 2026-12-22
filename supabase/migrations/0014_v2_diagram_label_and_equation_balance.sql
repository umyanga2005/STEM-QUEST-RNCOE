-- =============================================================================
-- STEM QUEST — 0014_v2_diagram_label_and_equation_balance.sql
-- v2.1 New STEM Interactive Activity Types:
--   1. Registers `diagram-label` and `equation-balance` in `activity_types`.
--   2. Seeds initial published questions across all 4 STEM streams (Level 1)
--      idempotently so every stream includes all 12 activity types.
-- =============================================================================

INSERT INTO activity_types (slug, name, description)
VALUES
  (
    'diagram-label',
    'Diagram Label',
    'Interactive SVG STEM schematic labeling — students map scientific labels to numbered diagram pins.'
  ),
  (
    'equation-balance',
    'Equation Balance',
    'Interactive chemical stoichiometry and numeric equation balancer with live side-balance feedback.'
  )
ON CONFLICT (slug) DO NOTHING;

DO $$
DECLARE
  v_dl_id bigint;
  v_eb_id bigint;
  v_science_l1 bigint;
  v_tech_l1 bigint;
  v_eng_l1 bigint;
  v_math_l1 bigint;
BEGIN
  SELECT id INTO v_dl_id FROM activity_types WHERE slug = 'diagram-label' LIMIT 1;
  SELECT id INTO v_eb_id FROM activity_types WHERE slug = 'equation-balance' LIMIT 1;

  SELECT l.id INTO v_science_l1 FROM levels l JOIN streams s ON s.id = l.stream_id WHERE s.slug = 'science' AND l.number = 1 LIMIT 1;
  SELECT l.id INTO v_tech_l1 FROM levels l JOIN streams s ON s.id = l.stream_id WHERE s.slug = 'technology' AND l.number = 1 LIMIT 1;
  SELECT l.id INTO v_eng_l1 FROM levels l JOIN streams s ON s.id = l.stream_id WHERE s.slug = 'engineering' AND l.number = 1 LIMIT 1;
  SELECT l.id INTO v_math_l1 FROM levels l JOIN streams s ON s.id = l.stream_id WHERE s.slug = 'mathematics' AND l.number = 1 LIMIT 1;

  IF v_dl_id IS NOT NULL THEN
    IF v_science_l1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM questions WHERE activity_type_id = v_dl_id AND level_id = v_science_l1) THEN
      INSERT INTO questions (stream_id, level_id, activity_type_id, prompt, instructions, explanation, payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status)
      SELECT l.stream_id, l.id, v_dl_id,
        'Identify the key organelles in this plant cell schematic.',
        'Tap a label chip from the bank, then tap the matching numbered pin on the diagram.',
        'The cell wall gives structure, the nucleus holds DNA, the vacuole stores water, and chloroplasts perform photosynthesis.',
        '{"schemaVersion":"1.0","diagramId":"plant-cell","diagramTitle":"Plant Cell Cross-Section","hotspots":[{"id":"hs1","x":14,"y":18,"clue":"Rigid outer structural layer"},{"id":"hs2","x":30,"y":43,"clue":"Spherical organelle containing DNA"},{"id":"hs3","x":64,"y":50,"clue":"Large fluid-filled sac"},{"id":"hs4","x":28,"y":70,"clue":"Green site of photosynthesis"}],"labels":[{"id":"lbl1","text":"Cell Wall"},{"id":"lbl2","text":"Nucleus"},{"id":"lbl3","text":"Central Vacuole"},{"id":"lbl4","text":"Chloroplast"},{"id":"lbl5","text":"Golgi Body"}],"allowRetry":true}'::jsonb,
        '{"placements":[{"hotspotId":"hs1","labelId":"lbl1"},{"hotspotId":"hs2","labelId":"lbl2"},{"hotspotId":"hs3","labelId":"lbl3"},{"hotspotId":"hs4","labelId":"lbl4"}]}'::jsonb,
        '[{"level":1,"text":"The outer green boundary is the Cell Wall; the largest internal sac is the Vacuole."}]'::jsonb,
        100, 1, 6, 9, 'published'
      FROM levels l WHERE l.id = v_science_l1;
    END IF;

    IF v_tech_l1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM questions WHERE activity_type_id = v_dl_id AND level_id = v_tech_l1) THEN
      INSERT INTO questions (stream_id, level_id, activity_type_id, prompt, instructions, explanation, payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status)
      SELECT l.stream_id, l.id, v_dl_id,
        'Label each component in the series electric circuit diagram.',
        'Tap a label chip from the bank, then tap the matching numbered pin on the diagram.',
        'The battery supplies voltage, the switch opens or closes the circuit, the resistor limits current, and the light bulb converts energy to light.',
        '{"schemaVersion":"1.0","diagramId":"series-circuit","diagramTitle":"Series Electric Circuit","hotspots":[{"id":"hs1","x":17,"y":50,"clue":"DC power source on left"},{"id":"hs2","x":50,"y":18,"clue":"Control gate at top"},{"id":"hs3","x":83,"y":50,"clue":"Zigzag current limiter on right"},{"id":"hs4","x":50,"y":82,"clue":"Output load at bottom"}],"labels":[{"id":"lbl1","text":"Battery"},{"id":"lbl2","text":"Switch"},{"id":"lbl3","text":"Resistor"},{"id":"lbl4","text":"Light Bulb"}],"allowRetry":true}'::jsonb,
        '{"placements":[{"hotspotId":"hs1","labelId":"lbl1"},{"hotspotId":"hs2","labelId":"lbl2"},{"hotspotId":"hs3","labelId":"lbl3"},{"hotspotId":"hs4","labelId":"lbl4"}]}'::jsonb,
        '[{"level":1,"text":"Zigzag lines mark the resistor; parallel bars mark the battery."}]'::jsonb,
        100, 1, 6, 9, 'published'
      FROM levels l WHERE l.id = v_tech_l1;
    END IF;

    IF v_eng_l1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM questions WHERE activity_type_id = v_dl_id AND level_id = v_eng_l1) THEN
      INSERT INTO questions (stream_id, level_id, activity_type_id, prompt, instructions, explanation, payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status)
      SELECT l.stream_id, l.id, v_dl_id,
        'Label the three mechanical parts of a Class 1 lever.',
        'Tap a label chip from the bank, then tap the matching numbered pin on the diagram.',
        'A Class 1 lever pivots on a fulcrum placed between the heavy load and the applied effort force.',
        '{"schemaVersion":"1.0","diagramId":"lever-fulcrum","diagramTitle":"First-Class Lever","hotspots":[{"id":"hs1","x":20,"y":54,"clue":"Heavy mass being lifted"},{"id":"hs2","x":50,"y":74,"clue":"Fixed pivot triangle"},{"id":"hs3","x":83,"y":31,"clue":"Downward input push"}],"labels":[{"id":"lbl1","text":"Load"},{"id":"lbl2","text":"Fulcrum"},{"id":"lbl3","text":"Effort Force"}],"allowRetry":true}'::jsonb,
        '{"placements":[{"hotspotId":"hs1","labelId":"lbl1"},{"hotspotId":"hs2","labelId":"lbl2"},{"hotspotId":"hs3","labelId":"lbl3"}]}'::jsonb,
        '[{"level":1,"text":"The fulcrum supports the lever beam at its pivot triangle."}]'::jsonb,
        100, 1, 6, 9, 'published'
      FROM levels l WHERE l.id = v_eng_l1;
    END IF;

    IF v_math_l1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM questions WHERE activity_type_id = v_dl_id AND level_id = v_math_l1) THEN
      INSERT INTO questions (stream_id, level_id, activity_type_id, prompt, instructions, explanation, payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status)
      SELECT l.stream_id, l.id, v_dl_id,
        'Label the sides and hypotenuse of this right triangle relative to angle θ.',
        'Tap a label chip from the bank, then tap the matching numbered pin on the diagram.',
        'Across from the 90 degree angle sits the Hypotenuse; across from theta sits Opposite, and beside theta sits Adjacent.',
        '{"schemaVersion":"1.0","diagramId":"right-triangle","diagramTitle":"Right Triangle Trigonometry","hotspots":[{"id":"hs1","x":21,"y":52,"clue":"Vertical side across from theta"},{"id":"hs2","x":54,"y":45,"clue":"Longest slanted side opposite 90 degrees"},{"id":"hs3","x":50,"y":82,"clue":"Base side touching angle theta"}],"labels":[{"id":"lbl1","text":"Opposite"},{"id":"lbl2","text":"Hypotenuse"},{"id":"lbl3","text":"Adjacent"}],"allowRetry":true}'::jsonb,
        '{"placements":[{"hotspotId":"hs1","labelId":"lbl1"},{"hotspotId":"hs2","labelId":"lbl2"},{"hotspotId":"hs3","labelId":"lbl3"}]}'::jsonb,
        '[{"level":1,"text":"The hypotenuse is always opposite the right-angle square."}]'::jsonb,
        100, 1, 7, 11, 'published'
      FROM levels l WHERE l.id = v_math_l1;
    END IF;
  END IF;

  IF v_eb_id IS NOT NULL THEN
    IF v_science_l1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM questions WHERE activity_type_id = v_eb_id AND level_id = v_science_l1) THEN
      INSERT INTO questions (stream_id, level_id, activity_type_id, prompt, instructions, explanation, payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status)
      SELECT l.stream_id, l.id, v_eb_id,
        'Balance the chemical equation for combining hydrogen and oxygen gas to form water.',
        'Adjust the - and + coefficient steppers until the left and right sides balance.',
        '2 molecules of H2 plus 1 molecule of O2 produce 2 molecules of H2O.',
        '{"schemaVersion":"1.0","mode":"chemistry","equationTitle":"Synthesis of Water","minCoefficient":1,"maxCoefficient":10,"terms":[{"id":"t1","side":"left","formula":"H₂","atoms":{"H":2}},{"id":"t2","side":"left","formula":"O₂","atoms":{"O":2}},{"id":"t3","side":"right","formula":"H₂O","atoms":{"H":2,"O":1}}],"allowRetry":true}'::jsonb,
        '{"coefficients":[{"termId":"t1","value":2},{"termId":"t2","value":1},{"termId":"t3","value":2}]}'::jsonb,
        '[{"level":1,"text":"Double H2O on the right first to balance Oxygen atoms."}]'::jsonb,
        100, 1, 6, 10, 'published'
      FROM levels l WHERE l.id = v_science_l1;
    END IF;

    IF v_tech_l1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM questions WHERE activity_type_id = v_eb_id AND level_id = v_tech_l1) THEN
      INSERT INTO questions (stream_id, level_id, activity_type_id, prompt, instructions, explanation, payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status)
      SELECT l.stream_id, l.id, v_eb_id,
        'Choose small whole-number packet multipliers so total data weight equals 20 units on both sides.',
        'Adjust the - and + coefficient steppers until the left and right sides balance.',
        '3 x 4 + 4 x 2 = 20 balances 2 x 10 = 20.',
        '{"schemaVersion":"1.0","mode":"algebra","equationTitle":"Binary Power Packet Balance","minCoefficient":1,"maxCoefficient":10,"terms":[{"id":"t1","side":"left","formula":"(4-bit packet)","unitWeight":4},{"id":"t2","side":"left","formula":"(2-bit flag)","unitWeight":2},{"id":"t3","side":"right","formula":"(10-bit frame)","unitWeight":10}],"allowRetry":true}'::jsonb,
        '{"coefficients":[{"termId":"t1","value":3},{"termId":"t2","value":4},{"termId":"t3","value":2}],"acceptMultiples":true}'::jsonb,
        '[{"level":1,"text":"Try setting the 10-bit frame multiplier to 2."}]'::jsonb,
        100, 1, 6, 10, 'published'
      FROM levels l WHERE l.id = v_tech_l1;
    END IF;

    IF v_eng_l1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM questions WHERE activity_type_id = v_eb_id AND level_id = v_eng_l1) THEN
      INSERT INTO questions (stream_id, level_id, activity_type_id, prompt, instructions, explanation, payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status)
      SELECT l.stream_id, l.id, v_eb_id,
        'Balance the clockwise and counter-clockwise torques across the fulcrum beam.',
        'Adjust the - and + coefficient steppers until the left and right sides balance.',
        '2 x 3 N·m + 1 x 6 N·m = 12 N·m balances 3 x 4 N·m = 12 N·m.',
        '{"schemaVersion":"1.0","mode":"algebra","equationTitle":"Beam Torque Equilibrium","minCoefficient":1,"maxCoefficient":10,"terms":[{"id":"t1","side":"left","formula":"(3 N·m load)","unitWeight":3},{"id":"t2","side":"left","formula":"(6 N·m counterweight)","unitWeight":6},{"id":"t3","side":"right","formula":"(4 N·m actuator)","unitWeight":4}],"allowRetry":true}'::jsonb,
        '{"coefficients":[{"termId":"t1","value":2},{"termId":"t2","value":1},{"termId":"t3","value":3}],"acceptMultiples":true}'::jsonb,
        '[{"level":1,"text":"Reach 12 N·m on each side using integer multipliers."}]'::jsonb,
        100, 1, 7, 11, 'published'
      FROM levels l WHERE l.id = v_eng_l1;
    END IF;

    IF v_math_l1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM questions WHERE activity_type_id = v_eb_id AND level_id = v_math_l1) THEN
      INSERT INTO questions (stream_id, level_id, activity_type_id, prompt, instructions, explanation, payload, correct_answer, hints, base_points, difficulty, grade_min, grade_max, status)
      SELECT l.stream_id, l.id, v_eb_id,
        'Balance the stoichiometric coefficients for complete combustion of methane.',
        'Adjust the - and + coefficient steppers until the left and right sides balance.',
        '1 CH4 + 2 O2 produces 1 CO2 + 2 H2O.',
        '{"schemaVersion":"1.0","mode":"chemistry","equationTitle":"Methane Combustion","minCoefficient":1,"maxCoefficient":10,"terms":[{"id":"t1","side":"left","formula":"CH₄","atoms":{"C":1,"H":4}},{"id":"t2","side":"left","formula":"O₂","atoms":{"O":2}},{"id":"t3","side":"right","formula":"CO₂","atoms":{"C":1,"O":2}},{"id":"t4","side":"right","formula":"H₂O","atoms":{"H":2,"O":1}}],"allowRetry":true}'::jsonb,
        '{"coefficients":[{"termId":"t1","value":1},{"termId":"t2","value":2},{"termId":"t3","value":1},{"termId":"t4","value":2}]}'::jsonb,
        '[{"level":1,"text":"Balance Hydrogen first by setting H2O to 2."}]'::jsonb,
        100, 1, 7, 11, 'published'
      FROM levels l WHERE l.id = v_math_l1;
    END IF;
  END IF;
END $$;
