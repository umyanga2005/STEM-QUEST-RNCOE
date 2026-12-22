/**
 * Game Session — diagram-label demo questions (v2.1).
 *
 * Interactive STEM schematic hotspot labeling challenges across all four streams.
 * Correct placements stay server-side only.
 */

const DIAGRAM_LABEL_ACTIVITY_TYPE_ID = 12

function diagramLabelQuestion(
  id,
  {
    prompt,
    instructions = 'Tap a label chip from the bank, then tap the matching numbered pin on the diagram.',
    explanation = null,
    diagramId,
    diagramTitle,
    hotspots,
    labels,
    placements,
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
    activityTypeId: DIAGRAM_LABEL_ACTIVITY_TYPE_ID,
    activityType: 'diagram-label',
    prompt,
    instructions,
    explanation,
    payload: {
      schemaVersion: '1.0',
      diagramId,
      diagramTitle,
      hotspots,
      labels,
      allowRetry: true,
    },
    correctAnswer: { placements },
    hints,
    basePoints,
    timerOverrideSeconds: null,
    difficulty,
    gradeMin,
    gradeMax,
    status: 'published',
  }
}

export function demoDiagramLabelQuestions() {
  return [
    diagramLabelQuestion(921, {
      streamId: 1,
      levelId: 1,
      prompt: 'Identify the key organelles in this plant cell schematic.',
      explanation: 'The outer cell wall gives support, the nucleus holds DNA, the vacuole stores water, and chloroplasts perform photosynthesis.',
      diagramId: 'plant-cell',
      diagramTitle: 'Plant Cell Cross-Section',
      hotspots: [
        { id: 'hs1', x: 14, y: 18, clue: 'Rigid outer structural layer' },
        { id: 'hs2', x: 30, y: 43, clue: 'Spherical organelle containing DNA' },
        { id: 'hs3', x: 64, y: 50, clue: 'Large fluid-filled sac' },
        { id: 'hs4', x: 28, y: 70, clue: 'Green site of photosynthesis' },
      ],
      labels: [
        { id: 'lbl1', text: 'Cell Wall' },
        { id: 'lbl2', text: 'Nucleus' },
        { id: 'lbl3', text: 'Central Vacuole' },
        { id: 'lbl4', text: 'Chloroplast' },
        { id: 'lbl5', text: 'Golgi Body' },
      ],
      placements: [
        { hotspotId: 'hs1', labelId: 'lbl1' },
        { hotspotId: 'hs2', labelId: 'lbl2' },
        { hotspotId: 'hs3', labelId: 'lbl3' },
        { hotspotId: 'hs4', labelId: 'lbl4' },
      ],
      hints: [
        { level: 1, text: 'The outer green boundary is the Cell Wall; the largest internal sac is the Vacuole.' },
      ],
    }),
    diagramLabelQuestion(922, {
      streamId: 2,
      levelId: 6,
      prompt: 'Label each component in the series electric circuit diagram.',
      explanation: 'The battery supplies voltage, the switch opens or closes current flow, the resistor limits current, and the bulb converts electrical energy to light.',
      diagramId: 'series-circuit',
      diagramTitle: 'Series Electric Circuit',
      hotspots: [
        { id: 'hs1', x: 17, y: 50, clue: 'DC power source on left' },
        { id: 'hs2', x: 50, y: 18, clue: 'Control gate at top' },
        { id: 'hs3', x: 83, y: 50, clue: 'Zigzag current limiter on right' },
        { id: 'hs4', x: 50, y: 82, clue: 'Output load at bottom' },
      ],
      labels: [
        { id: 'lbl1', text: 'Battery' },
        { id: 'lbl2', text: 'Switch' },
        { id: 'lbl3', text: 'Resistor' },
        { id: 'lbl4', text: 'Light Bulb' },
      ],
      placements: [
        { hotspotId: 'hs1', labelId: 'lbl1' },
        { hotspotId: 'hs2', labelId: 'lbl2' },
        { hotspotId: 'hs3', labelId: 'lbl3' },
        { hotspotId: 'hs4', labelId: 'lbl4' },
      ],
      hints: [
        { level: 1, text: 'Zigzag symbols represent resistors; parallel long/short bars represent a battery.' },
      ],
    }),
    diagramLabelQuestion(923, {
      streamId: 3,
      levelId: 11,
      prompt: 'Label the three mechanical parts of a Class 1 lever.',
      explanation: 'A Class 1 lever pivots at a central fulcrum between the heavy load on one side and the applied effort force on the other.',
      diagramId: 'lever-fulcrum',
      diagramTitle: 'First-Class Lever',
      hotspots: [
        { id: 'hs1', x: 20, y: 54, clue: 'Heavy mass being lifted' },
        { id: 'hs2', x: 50, y: 74, clue: 'Fixed pivot triangle' },
        { id: 'hs3', x: 83, y: 31, clue: 'Downward input push' },
      ],
      labels: [
        { id: 'lbl1', text: 'Load' },
        { id: 'lbl2', text: 'Fulcrum' },
        { id: 'lbl3', text: 'Effort Force' },
        { id: 'lbl4', text: 'Friction Torque' },
      ],
      placements: [
        { hotspotId: 'hs1', labelId: 'lbl1' },
        { hotspotId: 'hs2', labelId: 'lbl2' },
        { hotspotId: 'hs3', labelId: 'lbl3' },
      ],
      hints: [
        { level: 1, text: 'The fulcrum supports the beam from underneath.' },
      ],
    }),
    diagramLabelQuestion(924, {
      streamId: 4,
      levelId: 16,
      prompt: 'Label the sides and reference angle on this right triangle relative to angle θ.',
      explanation: 'Across from the 90° angle sits the Hypotenuse; across from θ is the Opposite side, and next to θ is the Adjacent side.',
      diagramId: 'right-triangle',
      diagramTitle: 'Right Triangle Trigonometry',
      hotspots: [
        { id: 'hs1', x: 21, y: 52, clue: 'Vertical side across from θ' },
        { id: 'hs2', x: 54, y: 45, clue: 'Longest slanted side opposite 90°' },
        { id: 'hs3', x: 50, y: 82, clue: 'Base side touching angle θ' },
      ],
      labels: [
        { id: 'lbl1', text: 'Opposite' },
        { id: 'lbl2', text: 'Hypotenuse' },
        { id: 'lbl3', text: 'Adjacent' },
      ],
      placements: [
        { hotspotId: 'hs1', labelId: 'lbl1' },
        { hotspotId: 'hs2', labelId: 'lbl2' },
        { hotspotId: 'hs3', labelId: 'lbl3' },
      ],
      hints: [
        { level: 1, text: 'The hypotenuse is always the longest side facing the right-angle square.' },
      ],
    }),
  ]
}

export default { demoDiagramLabelQuestions }
