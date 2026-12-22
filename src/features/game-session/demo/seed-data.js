/**
 * Game Session — demo seed data (Task 4.4).
 *
 * In-memory base data for the local demo API and repository tests. Only
 * drag-drop questions are seeded (the ONLY integrated plugin — Task 4.2);
 * the 3-of-100 selection therefore exercises the D-022 fill pass (same-type
 * repeats), which is correct: diversity becomes strict once the remaining
 * activity plugins ship.
 *
 * Correct answers live here server-side only — they never reach the client.
 */

export const DEMO_STUDENT_ID = 1
export const DEMO_STREAM_ID = 1 // science
export const DEMO_LEVEL_ID = 1  // science · level 1

/** The 12 activity types, ids matching the live seed order (0002 + 0012 + 0014). */
export const DEMO_ACTIVITY_TYPES = [
  { id: 1, slug: 'drag-drop', name: 'Drag & Drop', isActive: true },
  { id: 2, slug: 'matching', name: 'Matching', isActive: true },
  { id: 3, slug: 'ordering', name: 'Ordering', isActive: true },
  { id: 4, slug: 'sorting', name: 'Sorting', isActive: true },
  { id: 5, slug: 'fill-complete', name: 'Fill / Complete', isActive: true },
  { id: 7, slug: 'pattern', name: 'Pattern', isActive: true },
  { id: 8, slug: 'memory', name: 'Memory', isActive: true },
  { id: 9, slug: 'scenario-challenge', name: 'Scenario Challenge', isActive: true },
  { id: 10, slug: 'number-logic', name: 'Number / Logic Challenge', isActive: true },
  { id: 11, slug: 'find-word', name: 'Find the Word', isActive: true },
  { id: 12, slug: 'diagram-label', name: 'Diagram Label', isActive: true },
  { id: 13, slug: 'equation-balance', name: 'Equation Balance', isActive: true },
]

/** 4 streams (ids 1..4). */
export const DEMO_STREAMS = [
  { id: 1, slug: 'science', name: 'Science', displayOrder: 1, isActive: true },
  { id: 2, slug: 'technology', name: 'Technology', displayOrder: 2, isActive: true },
  { id: 3, slug: 'engineering', name: 'Engineering', displayOrder: 3, isActive: true },
  { id: 4, slug: 'mathematics', name: 'Mathematics', displayOrder: 4, isActive: true },
]

/** 5 levels per stream; timers/overtime per D-034 (stream id X => 1..5). */
export function demoLevelsForStream(streamId) {
  const TIMERS = [
    { number: 1, name: 'Beginner', defaultTimeSeconds: 90, overtimePenaltyPerSecond: 1 },
    { number: 2, name: 'Easy', defaultTimeSeconds: 75, overtimePenaltyPerSecond: 2 },
    { number: 3, name: 'Intermediate', defaultTimeSeconds: 60, overtimePenaltyPerSecond: 3 },
    { number: 4, name: 'Advanced', defaultTimeSeconds: 50, overtimePenaltyPerSecond: 4 },
    { number: 5, name: 'Hard', defaultTimeSeconds: 45, overtimePenaltyPerSecond: 5 },
  ]
  return TIMERS.map((t) => ({
    id: (streamId - 1) * 5 + t.number,
    streamId,
    number: t.number,
    name: t.name,
    defaultTimeSeconds: t.defaultTimeSeconds,
    overtimePenaltyPerSecond: t.overtimePenaltyPerSecond,
    isActive: true,
  }))
}

export const DEMO_LEVELS = [
  ...demoLevelsForStream(1),
  ...demoLevelsForStream(2),
  ...demoLevelsForStream(3),
  ...demoLevelsForStream(4),
]

const DRAG_DROP_ACTIVITY_TYPE_ID = 1
const SCIENCE_STREAM_ID = 1
const LEVEL_1 = 1

function dragDropQuestion(id, { prompt, instructions, items, zones, mappings, hints, explanation = null, basePoints = 100, timerOverrideSeconds = null, streamId = SCIENCE_STREAM_ID, levelId = LEVEL_1, difficulty = 1 }) {
  return {
    id,
    streamId,
    levelId,
    activityTypeId: DRAG_DROP_ACTIVITY_TYPE_ID,
    activityType: 'drag-drop',
    prompt,
    instructions,
    explanation,
    payload: {
      schemaVersion: '1.0',
      mode: 'multi-target',
      randomizeItems: true,
      allowRetry: true,
      items,
      zones,
    },
    correctAnswer: { mappings },
    hints,
    basePoints,
    timerOverrideSeconds,
    difficulty,
    gradeMin: 6,
    gradeMax: 8,
    status: 'published',
  }
}

/** Exact 6 Science Level 1 drag-drop questions expected by session-service & production-api tests. */
export function demoQuestions() {
  return [
    dragDropQuestion(1, {
      prompt: 'Classify each energy source as renewable or non-renewable.',
      instructions: 'Drag or tap each energy source into the matching zone.',
      items: [
        { id: 'i1', label: 'Sunlight' },
        { id: 'i2', label: 'Wind' },
        { id: 'i3', label: 'Coal' },
        { id: 'i4', label: 'Natural gas' },
      ],
      zones: [
        { id: 'z1', label: 'Renewable' },
        { id: 'z2', label: 'Non-renewable' },
      ],
      mappings: [
        { itemId: 'i1', zoneId: 'z1' },
        { itemId: 'i2', zoneId: 'z1' },
        { itemId: 'i3', zoneId: 'z2' },
        { itemId: 'i4', zoneId: 'z2' },
      ],
      hints: [
        { level: 1, text: 'Renewable sources naturally replenish on a human timescale.' },
        { level: 2, text: 'Fossil fuels formed underground over millions of years.' },
      ],
      explanation: 'Sunlight and wind are continuously replenished by nature; coal and natural gas are fossil fuels.',
    }),
    dragDropQuestion(2, {
      prompt: 'Place each everyday substance into its state of matter at room temperature.',
      instructions: 'Match all four substances to Solid, Liquid, or Gas.',
      items: [
        { id: 'i1', label: 'Iron block' },
        { id: 'i2', label: 'Liquid water' },
        { id: 'i3', label: 'Oxygen' },
        { id: 'i4', label: 'Helium' },
      ],
      zones: [
        { id: 'z1', label: 'Solid' },
        { id: 'z2', label: 'Liquid' },
        { id: 'z3', label: 'Gas' },
      ],
      mappings: [
        { itemId: 'i1', zoneId: 'z1' },
        { itemId: 'i2', zoneId: 'z2' },
        { itemId: 'i3', zoneId: 'z3' },
        { itemId: 'i4', zoneId: 'z3' },
      ],
      hints: [{ level: 1, text: 'Solids keep a fixed shape; gases expand to fill any container.' }],
      explanation: 'Iron is solid, water is liquid, and oxygen and helium are gases at room temperature.',
    }),
    dragDropQuestion(3, {
      prompt: 'Sort each material by whether it conducts or blocks electricity.',
      instructions: 'Place each material into Conductor or Insulator.',
      items: [
        { id: 'i1', label: 'Copper wire' },
        { id: 'i2', label: 'Aluminium foil' },
        { id: 'i3', label: 'Rubber band' },
        { id: 'i4', label: 'Plastic straw' },
      ],
      zones: [
        { id: 'z1', label: 'Conductor' },
        { id: 'z2', label: 'Insulator' },
      ],
      mappings: [
        { itemId: 'i1', zoneId: 'z1' },
        { itemId: 'i2', zoneId: 'z1' },
        { itemId: 'i3', zoneId: 'z2' },
        { itemId: 'i4', zoneId: 'z2' },
      ],
      hints: [{ level: 1, text: 'Metals let electric current flow easily.' }],
      explanation: 'Copper and aluminium are conductive metals, whereas rubber and plastic are insulators.',
    }),
    dragDropQuestion(4, {
      prompt: 'Sort these quick-fire materials by whether a magnet attracts them.',
      instructions: '45-second quick check: place each object in the right zone.',
      basePoints: 80,
      timerOverrideSeconds: 45,
      items: [
        { id: 'i1', label: 'Steel paperclip' },
        { id: 'i2', label: 'Iron nail' },
        { id: 'i3', label: 'Wooden ruler' },
        { id: 'i4', label: 'Glass marble' },
      ],
      zones: [
        { id: 'z1', label: 'Magnetic' },
        { id: 'z2', label: 'Non-magnetic' },
      ],
      mappings: [
        { itemId: 'i1', zoneId: 'z1' },
        { itemId: 'i2', zoneId: 'z1' },
        { itemId: 'i3', zoneId: 'z2' },
        { itemId: 'i4', zoneId: 'z2' },
      ],
      hints: [{ level: 1, text: 'Steel and iron are ferromagnetic.' }],
      explanation: 'Magnets attract iron and steel, not wood or glass.',
    }),
    dragDropQuestion(5, {
      prompt: 'Order these computing layers from lowest hardware level to user software.',
      instructions: 'Place Kernel, Shell, and Application into their matching layer.',
      items: [
        { id: 'i1', label: 'Kernel' },
        { id: 'i2', label: 'Shell' },
        { id: 'i3', label: 'Application' },
      ],
      zones: [
        { id: 'z1', label: 'Lowest layer' },
        { id: 'z2', label: 'Middle layer' },
        { id: 'z3', label: 'Top layer' },
      ],
      mappings: [
        { itemId: 'i1', zoneId: 'z1' },
        { itemId: 'i2', zoneId: 'z2' },
        { itemId: 'i3', zoneId: 'z3' },
      ],
      hints: [{ level: 1, text: 'The kernel talks directly to hardware.' }],
      explanation: 'The kernel sits closest to hardware, the shell wraps system services, and apps run on top.',
    }),
    dragDropQuestion(6, {
      prompt: 'Place each food item into the Fruit zone.',
      instructions: 'Quick starter drag-and-drop warm-up.',
      items: [
        { id: 'i1', label: 'Apple' },
        { id: 'i2', label: 'Orange' },
      ],
      zones: [{ id: 'z1', label: 'Fruit' }],
      mappings: [
        { itemId: 'i1', zoneId: 'z1' },
        { itemId: 'i2', zoneId: 'z1' },
      ],
      hints: [{ level: 1, text: 'Both items belong in the Fruit zone.' }],
      explanation: 'Both apples and oranges are seed-bearing fruits.',
    }),
  ]
}

/** Convenience: a fully-populated in-memory store for the demo/API server. */
export function demoBaseData() {
  return {
    students: [
      {
        id: DEMO_STUDENT_ID,
        initials: 'QA',
        fullName: 'Quest Admin Demo',
        schoolId: 1,
        grade: 7,
        status: 'active',
      },
    ],
    streams: DEMO_STREAMS,
    levels: DEMO_LEVELS,
    activityTypes: DEMO_ACTIVITY_TYPES,
    questions: demoQuestions(),
    settings: [
      { key: 'session.questions_per_session', value: 3 },
      { key: 'scoring.hint_deduction', value: 5 },
      { key: 'scoring.attempt_deduction', value: 10 },
    ],
    specialAccess: [],
  }
}

/** Loads demo base data into any empty in-memory store. */
export function seedStoreFromBaseData(store, baseData) {
  const { students, streams, levels, activityTypes, questions, settings, specialAccess } = baseData
  store.students.push(...students)
  store.streams.push(...streams)
  store.levels.push(...levels)
  store.activityTypes.push(...activityTypes)
  store.questions.push(...questions)
  store.settings.push(...settings)
  if (specialAccess) store.specialAccess.push(...specialAccess)
  return store
}

export default {
  DEMO_STUDENT_ID,
  DEMO_STREAM_ID,
  DEMO_LEVEL_ID,
  demoBaseData,
  demoQuestions,
  demoLevelsForStream,
  seedStoreFromBaseData,
}