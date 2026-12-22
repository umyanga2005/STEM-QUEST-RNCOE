/**
 * Game Session — equation-balance demo questions (v2.1).
 *
 * Interactive chemical stoichiometry and algebra/physics balance challenges
 * across all four STEM streams. Expected coefficients stay server-side only.
 */

const EQUATION_BALANCE_ACTIVITY_TYPE_ID = 13

function equationBalanceQuestion(
  id,
  {
    prompt,
    instructions = 'Adjust the − and + coefficient steppers until the left and right sides balance.',
    explanation = null,
    mode = 'chemistry',
    equationTitle,
    minCoefficient = 1,
    maxCoefficient = 10,
    terms,
    coefficients,
    acceptMultiples = false,
    hints = [],
    streamId = 1,
    levelId = 1,
    difficulty = 1,
    gradeMin = 6,
    gradeMax = 11,
    basePoints = 100,
  }
) {
  return {
    id,
    streamId,
    levelId,
    activityTypeId: EQUATION_BALANCE_ACTIVITY_TYPE_ID,
    activityType: 'equation-balance',
    prompt,
    instructions,
    explanation,
    payload: {
      schemaVersion: '1.0',
      mode,
      equationTitle,
      minCoefficient,
      maxCoefficient,
      terms,
      allowRetry: true,
    },
    correctAnswer: acceptMultiples ? { coefficients, acceptMultiples: true } : { coefficients },
    hints,
    basePoints,
    timerOverrideSeconds: null,
    difficulty,
    gradeMin,
    gradeMax,
    status: 'published',
  }
}

export function demoEquationBalanceQuestions() {
  return [
    equationBalanceQuestion(941, {
      streamId: 1,
      levelId: 1,
      mode: 'chemistry',
      equationTitle: 'Synthesis of Water (H₂ + O₂ → H₂O)',
      prompt: 'Balance the chemical equation for combining hydrogen and oxygen gas to form water.',
      explanation: '2 molecules of H₂ provide 4 H atoms and 1 molecule of O₂ provides 2 O atoms, forming 2 molecules of H₂O.',
      terms: [
        { id: 't1', side: 'left', formula: 'H₂', atoms: { H: 2 } },
        { id: 't2', side: 'left', formula: 'O₂', atoms: { O: 2 } },
        { id: 't3', side: 'right', formula: 'H₂O', atoms: { H: 2, O: 1 } },
      ],
      coefficients: [
        { termId: 't1', value: 2 },
        { termId: 't2', value: 1 },
        { termId: 't3', value: 2 },
      ],
      hints: [
        { level: 1, text: 'Start by doubling H₂O on the right so Oxygen atoms become 2 on both sides.' },
      ],
    }),
    equationBalanceQuestion(942, {
      streamId: 2,
      levelId: 6,
      mode: 'algebra',
      equationTitle: 'Binary Power Packet Balance (k · 4 + m · 2 = p · 10)',
      prompt: 'Choose small whole-number packet multipliers so total data weight equals 20 units on both sides.',
      explanation: '3 × 4 + 4 × 2 = 20 on the left, balancing 2 × 10 = 20 on the right.',
      terms: [
        { id: 't1', side: 'left', formula: '(4-bit packet)', unitWeight: 4 },
        { id: 't2', side: 'left', formula: '(2-bit flag)', unitWeight: 2 },
        { id: 't3', side: 'right', formula: '(10-bit frame)', unitWeight: 10 },
      ],
      coefficients: [
        { termId: 't1', value: 3 },
        { termId: 't2', value: 4 },
        { termId: 't3', value: 2 },
      ],
      acceptMultiples: true,
      hints: [
        { level: 1, text: 'Set the right 10-bit frame multiplier to 2 so both sides target 20.' },
      ],
    }),
    equationBalanceQuestion(943, {
      streamId: 3,
      levelId: 11,
      mode: 'algebra',
      equationTitle: 'Beam Torque Equilibrium (N·m)',
      prompt: 'Balance the clockwise and counter-clockwise torques across the fulcrum beam.',
      explanation: '2 × 3 N·m + 1 × 6 N·m = 12 N·m counter-clockwise, matching 3 × 4 N·m = 12 N·m clockwise.',
      terms: [
        { id: 't1', side: 'left', formula: '(3 N·m load)', unitWeight: 3 },
        { id: 't2', side: 'left', formula: '(6 N·m counterweight)', unitWeight: 6 },
        { id: 't3', side: 'right', formula: '(4 N·m actuator)', unitWeight: 4 },
      ],
      coefficients: [
        { termId: 't1', value: 2 },
        { termId: 't2', value: 1 },
        { termId: 't3', value: 3 },
      ],
      acceptMultiples: true,
      hints: [
        { level: 1, text: 'Try reaching 12 N·m on each side using integer multipliers.' },
      ],
    }),
    equationBalanceQuestion(944, {
      streamId: 4,
      levelId: 16,
      mode: 'chemistry',
      equationTitle: 'Methane Combustion Ratio (CH₄ + O₂ → CO₂ + H₂O)',
      prompt: 'Balance the stoichiometric coefficients for complete combustion of methane.',
      explanation: '1 CH₄ + 2 O₂ yields 1 CO₂ + 2 H₂O (1 C, 4 H, and 4 O atoms on both sides).',
      terms: [
        { id: 't1', side: 'left', formula: 'CH₄', atoms: { C: 1, H: 4 } },
        { id: 't2', side: 'left', formula: 'O₂', atoms: { O: 2 } },
        { id: 't3', side: 'right', formula: 'CO₂', atoms: { C: 1, O: 2 } },
        { id: 't4', side: 'right', formula: 'H₂O', atoms: { H: 2, O: 1 } },
      ],
      coefficients: [
        { termId: 't1', value: 1 },
        { termId: 't2', value: 2 },
        { termId: 't3', value: 1 },
        { termId: 't4', value: 2 },
      ],
      hints: [
        { level: 1, text: 'Balance Hydrogen first with H₂O = 2, then count total Oxygen atoms.' },
      ],
    }),
  ]
}

export default { demoEquationBalanceQuestions }
