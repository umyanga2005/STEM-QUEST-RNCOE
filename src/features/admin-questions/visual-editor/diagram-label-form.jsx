/**
 * Admin Question Builder — Diagram Label visual authoring form (v2.1).
 *
 * Lets admins choose a built-in STEM SVG schematic, configure pin hotspots
 * (x%, y%, clue), edit label bank options (including optional distractors),
 * and select each pin's correct label from a dropdown with live SVG pin preview.
 */

import {
  Section,
  Row,
  LabeledInput,
  NumberField,
  SelectField,
  Toggle,
  AddButton,
  RemoveButton,
} from './primitives.jsx'
import { nextId, buildDiagramLabelAnswer } from './model.js'
import DiagramLabelScene from '../../activity-engine/plugins/diagram-label/DiagramLabelScene.jsx'

const DIAGRAM_OPTIONS = [
  { value: 'plant-cell', label: 'Plant Cell Cross-Section' },
  { value: 'series-circuit', label: 'Series Electric Circuit' },
  { value: 'lever-fulcrum', label: 'First-Class Lever & Fulcrum' },
  { value: 'right-triangle', label: 'Right Triangle Geometry' },
  { value: 'water-cycle', label: 'Hydrologic Water Cycle' },
  { value: 'custom-blueprint', label: 'Generic Blueprint Grid' },
]

const LIMITS = { hotspots: { min: 2, max: 8 }, labels: { min: 2, max: 10 } }

export default function DiagramLabelVisualForm({
  payload,
  correctAnswer,
  onChange,
  disabled = false,
}) {
  const hotspots = Array.isArray(payload.hotspots) ? payload.hotspots : []
  const labels = Array.isArray(payload.labels) ? payload.labels : []
  const placements = Array.isArray(correctAnswer?.placements) ? correctAnswer.placements : []
  const labelByHotspot = new Map(placements.map((p) => [p.hotspotId, p.labelId]))

  const emit = (nextPayload, nextPlacements = placements) => {
    onChange({
      payload: nextPayload,
      correctAnswer: buildDiagramLabelAnswer(nextPayload.hotspots, nextPayload.labels, nextPlacements),
    })
  }

  const patchHotspot = (index, patch) => {
    const next = hotspots.map((h, i) => (i === index ? { ...h, ...patch } : h))
    emit({ ...payload, hotspots: next })
  }

  const patchLabel = (index, text) => {
    const next = labels.map((l, i) => (i === index ? { ...l, text } : l))
    emit({ ...payload, labels: next })
  }

  const addHotspot = () => {
    if (hotspots.length >= LIMITS.hotspots.max) return
    const next = [...hotspots, { id: nextId('hs', hotspots.map((h) => h.id)), x: 50, y: 50, clue: '' }]
    emit({ ...payload, hotspots: next })
  }

  const removeHotspot = (index) => {
    if (hotspots.length <= LIMITS.hotspots.min) return
    emit({ ...payload, hotspots: hotspots.filter((_, i) => i !== index) })
  }

  const addLabel = () => {
    if (labels.length >= LIMITS.labels.max) return
    const next = [...labels, { id: nextId('lbl', labels.map((l) => l.id)), text: '' }]
    emit({ ...payload, labels: next })
  }

  const removeLabel = (index) => {
    if (labels.length <= LIMITS.labels.min) return
    emit({ ...payload, labels: labels.filter((_, i) => i !== index) })
  }

  const assignCorrectLabel = (hotspotId, labelId) => {
    const updated = placements.filter((p) => p.hotspotId !== hotspotId).concat({ hotspotId, labelId })
    onChange({ payload, correctAnswer: { placements: updated } })
  }

  const labelOptions = labels.map((l) => ({ value: l.id, label: l.text || l.id }))

  return (
    <div className="aq-ve aq-ve--diagram-label">
      <Section title="Diagram schematic" description="Choose a STEM schematic background and caption title.">
        <div className="aq-row">
          <SelectField
            label="Schematic"
            value={payload.diagramId ?? 'plant-cell'}
            onChange={(diagramId) => emit({ ...payload, diagramId })}
            options={DIAGRAM_OPTIONS}
            disabled={disabled}
          />
          <LabeledInput
            label="Diagram title"
            value={payload.diagramTitle ?? ''}
            onChange={(e) => emit({ ...payload, diagramTitle: e.target.value })}
            placeholder="Plant Cell Anatomy"
            disabled={disabled}
          />
        </div>

        <div style={{ position: 'relative', maxWidth: 420, marginTop: '0.6rem', borderRadius: 12, overflow: 'hidden', border: '1px solid rgba(56,189,248,0.28)' }}>
          <DiagramLabelScene diagramId={payload.diagramId} diagramTitle={payload.diagramTitle} />
          {hotspots.map((hs, idx) => (
            <span
              key={hs.id}
              style={{
                position: 'absolute',
                left: `${hs.x}%`,
                top: `${hs.y}%`,
                transform: 'translate(-50%, -50%)',
                width: 22,
                height: 22,
                borderRadius: 999,
                display: 'grid',
                placeItems: 'center',
                background: '#0f172a',
                border: '2px solid #38bdf8',
                color: '#f8fafc',
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              {idx + 1}
            </span>
          ))}
        </div>
      </Section>

      <Section title="Hotspot pins" description={`Numbered pin coordinates in % (${hotspots.length}/${LIMITS.hotspots.max}).`}>
        {hotspots.map((hs, i) => (
          <Row key={hs.id}>
            <NumberField
              label={`Pin ${i + 1} X%`}
              value={Number(hs.x) || 50}
              min={5}
              max={95}
              onChange={(v) => patchHotspot(i, { x: v })}
              disabled={disabled}
            />
            <NumberField
              label="Y%"
              value={Number(hs.y) || 50}
              min={5}
              max={95}
              onChange={(v) => patchHotspot(i, { y: v })}
              disabled={disabled}
            />
            <LabeledInput
              label="Clue"
              value={hs.clue ?? ''}
              onChange={(e) => patchHotspot(i, { clue: e.target.value })}
              placeholder="Optional short clue"
              disabled={disabled}
            />
            <SelectField
              label="Correct label"
              value={labelByHotspot.get(hs.id) ?? ''}
              onChange={(lblId) => assignCorrectLabel(hs.id, lblId)}
              options={[{ value: '', label: '— choose label —' }].concat(labelOptions)}
              disabled={disabled}
            />
            <RemoveButton
              onClick={() => removeHotspot(i)}
              label={`Remove pin ${i + 1}`}
              disabled={disabled || hotspots.length <= LIMITS.hotspots.min}
            />
          </Row>
        ))}
        <AddButton onClick={addHotspot} disabled={disabled || hotspots.length >= LIMITS.hotspots.max}>
          + Add pin
        </AddButton>
      </Section>

      <Section title="Label bank" description={`Candidate labels (${labels.length}/${LIMITS.labels.max}). Add extra labels beyond pin count for distractors.`}>
        {labels.map((lbl, i) => (
          <Row key={lbl.id}>
            <LabeledInput
              label={`Label ${i + 1}`}
              value={lbl.text ?? ''}
              onChange={(e) => patchLabel(i, e.target.value)}
              placeholder="Nucleus"
              disabled={disabled}
            />
            <RemoveButton
              onClick={() => removeLabel(i)}
              label={`Remove ${lbl.text || lbl.id}`}
              disabled={disabled || labels.length <= LIMITS.labels.min}
            />
          </Row>
        ))}
        <AddButton onClick={addLabel} disabled={disabled || labels.length >= LIMITS.labels.max}>
          + Add label
        </AddButton>
      </Section>

      <Toggle
        label="Allow students to reset and retry before submitting"
        checked={payload.allowRetry !== false}
        onChange={(v) => emit({ ...payload, allowRetry: v })}
        disabled={disabled}
      />

      <p className="aq-ve__note">
        Correct pin placements are generated automatically from each pin’s “Correct label” selection.
      </p>
    </div>
  )
}
