/**
 * Content Bank — Science, Level 5 (v2.0.0 RNCOE Exhibition Edition).
 */
import { src, dragDrop, matching, ordering, sorting, fillComplete, numberLogic, scenario } from './helpers.mjs'

const S = { level: 5, ...src('science') }

export default [
  dragDrop({
    items: [
      { id: 'i1', label: 'Mitochondria' },
      { id: 'i2', label: 'Chloroplast' },
      { id: 'i3', label: 'Ribosome' },
      { id: 'i4', label: 'Nucleus' },
    ],
    zones: [
      { id: 'z1', label: 'Releases ATP via respiration' },
      { id: 'z2', label: 'Performs photosynthesis' },
      { id: 'z3', label: 'Synthesizes proteins' },
      { id: 'z4', label: 'Stores genetic DNA' },
    ],
    mappings: [
      { itemId: 'i1', zoneId: 'z1' },
      { itemId: 'i2', zoneId: 'z2' },
      { itemId: 'i3', zoneId: 'z3' },
      { itemId: 'i4', zoneId: 'z4' },
    ],
    prompt: 'Map each cell organelle to its primary biochemical role.',
    explanation: 'Mitochondria release ATP, chloroplasts capture light energy, ribosomes build proteins, and the nucleus houses DNA.',
    objective: 'Connect cell organelles to cellular processes.',
    topic: 'life',
    subtopic: 'cells-organisms',
    difficulty: 3,
    gradeMin: 8,
    gradeMax: 11,
    hints: [{ level: 1, text: 'Photosynthesis occurs only in green plant organelles.' }],
    ...S,
  }),

  matching({
    leftItems: [
      { id: 'l1', text: 'F = m × a' },
      { id: 'l2', text: 'V = I × R' },
      { id: 'l3', text: 'pH < 7' },
      { id: 'l4', text: 'Kinetic energy' },
    ],
    rightItems: [
      { id: 'r1', text: 'Newton’s Second Law' },
      { id: 'r2', text: 'Ohm’s Law' },
      { id: 'r3', text: 'Acidic solution' },
      { id: 'r4', text: 'Energy of motion' },
    ],
    pairs: [
      { leftId: 'l1', rightId: 'r1' },
      { leftId: 'l2', rightId: 'r2' },
      { leftId: 'l3', rightId: 'r3' },
      { leftId: 'l4', rightId: 'r4' },
    ],
    prompt: 'Match each core scientific law or property to its meaning.',
    explanation: 'F=ma defines net force, V=IR defines electrical resistance, pH below 7 marks acids, and moving objects carry kinetic energy.',
    objective: 'Associate physical laws and chemical scales.',
    topic: 'physics',
    subtopic: 'forces-motion',
    difficulty: 4,
    gradeMin: 9,
    gradeMax: 11,
    hints: [{ level: 1, text: 'V is voltage, I is current, and R is resistance.' }],
    ...S,
  }),

  ordering({
    items: [
      { id: 'o1', label: 'Evaporation from oceans' },
      { id: 'o2', label: 'Condensation into clouds' },
      { id: 'o3', label: 'Precipitation as rain' },
      { id: 'o4', label: 'Surface runoff back to sea' },
    ],
    order: ['o1', 'o2', 'o3', 'o4'],
    prompt: 'Sequence the four main stages of the planetary water cycle starting from ocean heating.',
    explanation: 'Solar heating drives evaporation, rising vapour condenses into clouds, droplets fall as precipitation, and runoff returns to the sea.',
    objective: 'Sequence hydrological cycle stages.',
    topic: 'earth-space',
    subtopic: 'water-cycle',
    difficulty: 3,
    gradeMin: 8,
    gradeMax: 11,
    hints: [{ level: 1, text: 'Vapour must rise and cool before falling as rain.' }],
    ...S,
  }),

  sorting({
    items: [
      { id: 'i1', label: 'Sodium chloride (NaCl)' },
      { id: 'i2', label: 'Oxygen gas (O₂)' },
      { id: 'i3', label: 'Carbon dioxide (CO₂)' },
      { id: 'i4', label: 'Pure iron (Fe)' },
      { id: 'i5', label: 'Water (H₂O)' },
    ],
    categories: [
      { id: 'c_elem', label: 'Pure Element' },
      { id: 'c_comp', label: 'Chemical Compound' },
    ],
    assignments: [
      { itemId: 'i1', categoryId: 'c_comp' },
      { itemId: 'i2', categoryId: 'c_elem' },
      { itemId: 'i3', categoryId: 'c_comp' },
      { itemId: 'i4', categoryId: 'c_elem' },
      { itemId: 'i5', categoryId: 'c_comp' },
    ],
    prompt: 'Classify each substance as a pure element or a chemical compound.',
    explanation: 'O₂ and Fe contain only one type of atom (elements), whereas NaCl, CO₂, and H₂O bond different elements together (compounds).',
    objective: 'Distinguish chemical elements from compounds.',
    topic: 'chemistry',
    subtopic: 'matter',
    difficulty: 3,
    gradeMin: 8,
    gradeMax: 11,
    hints: [{ level: 1, text: 'Check whether the formula has more than one elemental symbol.' }],
    ...S,
  }),

  numberLogic({
    problem: 'An electric kettle draws 5 A of current from a 230 V mains supply. Calculate its power output in watts (P = V × I).',
    answerFormat: 'integer',
    answer: { type: 'exact', value: 1150 },
    prompt: 'A kettle draws 5 A at 230 V. What is its electrical power in watts (W)?',
    explanation: 'Power = Voltage × Current = 230 × 5 = 1150 W.',
    objective: 'Compute electrical power from voltage and current.',
    topic: 'physics',
    subtopic: 'electricity',
    difficulty: 4,
    gradeMin: 9,
    gradeMax: 11,
    hints: [{ level: 1, text: 'Multiply 230 volts by 5 amperes.' }],
    ...S,
  }),

  fillComplete({
    template: 'The balanced chemical reaction that converts carbon dioxide and water into glucose using light is ___.',
    blanks: [{ id: 'b1', type: 'text', label: 'process', maxLength: 18 }],
    answers: [{ blankId: 'b1', type: 'text', accepted: ['photosynthesis'] }],
    prompt: 'Name the light-driven chemical process that produces glucose from CO₂ and water.',
    explanation: 'Photosynthesis captures solar energy in chlorophyll to synthesize glucose and release oxygen.',
    objective: 'Identify the biochemical equation of photosynthesis.',
    topic: 'life',
    subtopic: 'plants',
    difficulty: 3,
    gradeMin: 8,
    gradeMax: 11,
    hints: [{ level: 1, text: 'Starts with "photo-" meaning light.' }],
    ...S,
  }),

  scenario({
    scenarioText: 'During an exhibition chemistry demo, an unknown clear solution turns blue litmus paper red and fizzes vigorously when dropped onto magnesium ribbon.',
    entryDecision: 'd1',
    decisions: [
      {
        id: 'd1',
        text: 'What kind of solution is this?',
        options: [
          { id: 'opt_acid', text: 'An acid solution releasing hydrogen gas', nextDecision: 'd2', outcomeText: 'Blue litmus turning red and H₂ fizzing with magnesium confirms an acid.' },
          { id: 'opt_base', text: 'A strong alkali', nextDecision: null, outcomeText: 'Alkalis turn red litmus blue, not blue litmus red.' },
          { id: 'opt_neutral', text: 'Pure distilled water', nextDecision: null, outcomeText: 'Neutral water does not change litmus colour or react rapidly with cold magnesium.' },
        ],
      },
      {
        id: 'd2',
        text: 'How do you safely neutralize a small acid spill on the lab tray?',
        options: [
          { id: 'opt_bicarb', text: 'Apply dilute sodium bicarbonate until fizzing stops', nextDecision: null, outcomeText: 'Weak sodium bicarbonate safely neutralizes dilute acid without excess heat.' },
          { id: 'opt_solvent', text: 'Pour concentrated alcohol over the tray', nextDecision: null, outcomeText: 'Organic solvents do not neutralize acids and create a fire risk.' },
        ],
      },
    ],
    optimalPath: [
      { decisionId: 'd1', optionId: 'opt_acid' },
      { decisionId: 'd2', optionId: 'opt_bicarb' },
    ],
    prompt: 'Diagnose the unknown clear solution and choose the safest neutralization step.',
    explanation: 'Acids turn blue litmus red, react with active metals to release H₂, and are safely neutralized with weak bicarbonate.',
    objective: 'Apply acid-base diagnostics and lab safety.',
    topic: 'chemistry',
    subtopic: 'acids-bases',
    difficulty: 4,
    gradeMin: 8,
    gradeMax: 11,
    hints: [{ level: 1, text: 'Acids turn blue litmus paper red.' }],
    ...S,
  }),
]
