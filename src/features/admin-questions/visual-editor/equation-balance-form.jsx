/**
 * Admin Question Builder — Equation Balance visual authoring form (v2.1).
 *
 * Authors chemistry stoichiometry or algebra/physics balance equations with
 * optional atom breakdowns / unit weights and derives `correctAnswer.coefficients`.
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
import { nextId, buildEquationBalanceAnswer } from './model.js'

const MODE_OPTIONS = [
  { value: 'chemistry', label: 'Chemistry (Atom Ledger)' },
  { value: 'algebra', label: 'Algebra / Physics Scale' },
]

const SIDE_OPTIONS = [
  { value: 'left', label: 'Left Side' },
  { value: 'right', label: 'Right Side' },
]

const LIMITS = { terms: { min: 2, max: 8 } }

function atomsToString(atoms) {
  if (!atoms || typeof atoms !== 'object') return ''
  return Object.entries(atoms)
    .map(([el, cnt]) => `${el}:${cnt}`)
    .join(', ')
}

function parseAtomsString(str) {
  const out = {}
  for (const part of String(str ?? '').split(',')) {
    const [rawKey, rawVal] = part.split(':').map((s) => s.trim())
    if (!rawKey) continue
    const num = Number(rawVal)
    if (Number.isInteger(num) && num >= 1 && num <= 50) {
      out[rawKey] = num
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

export default function EquationBalanceVisualForm({
  payload,
  correctAnswer,
  onChange,
  disabled = false,
}) {
  const terms = Array.isArray(payload.terms) ? payload.terms : []
  const coeffs = Array.isArray(correctAnswer?.coefficients) ? correctAnswer.coefficients : []
  const coeffByTerm = new Map(coeffs.map((c) => [c.termId, c.value]))
  const minCoeff = Number.isInteger(payload.minCoefficient) ? payload.minCoefficient : 1
  const maxCoeff = Number.isInteger(payload.maxCoefficient) ? payload.maxCoefficient : 10
  const acceptMultiples = correctAnswer?.acceptMultiples === true

  const emit = (nextPayload, nextCoeffs = coeffs, nextMultiples = acceptMultiples) => {
    onChange({
      payload: nextPayload,
      correctAnswer: buildEquationBalanceAnswer(nextPayload.terms, nextCoeffs, nextMultiples),
    })
  }

  const patchTerm = (index, patchFn) => {
    const next = terms.map((t, i) => (i === index ? { ...t, ...patchFn(t) } : t))
    emit({ ...payload, terms: next })
  }

  const setTermAtoms = (index, rawText) => {
    const next = terms.map((t, i) => {
      if (i !== index) return t
      const copy = { ...t }
      const parsed = parseAtomsString(rawText)
      if (parsed) copy.atoms = parsed
      else delete copy.atoms
      return copy
    })
    emit({ ...payload, terms: next })
  }

  const addTerm = () => {
    if (terms.length >= LIMITS.terms.max) return
    const next = [
      ...terms,
      { id: nextId('term', terms.map((t) => t.id)), side: 'right', formula: 'X' },
    ]
    emit({ ...payload, terms: next })
  }

  const removeTerm = (index) => {
    if (terms.length <= LIMITS.terms.min) return
    emit({ ...payload, terms: terms.filter((_, i) => i !== index) })
  }

  const setExpectedCoeff = (termId, value) => {
    const clean = Math.max(minCoeff, Math.min(maxCoeff, Math.round(Number(value) || 1)))
    const nextCoeffs = coeffs.filter((c) => c.termId !== termId).concat({ termId, value: clean })
    emit(payload, nextCoeffs)
  }

  return (
    <div className="aq-ve aq-ve--equation-balance">
      <Section title="Equation settings">
        <div className="aq-row">
          <SelectField
            label="Mode"
            value={payload.mode ?? 'chemistry'}
            onChange={(mode) => emit({ ...payload, mode })}
            options={MODE_OPTIONS}
            disabled={disabled}
          />
          <LabeledInput
            label="Title"
            value={payload.equationTitle ?? ''}
            onChange={(e) => emit({ ...payload, equationTitle: e.target.value })}
            placeholder="Synthesis of Water"
            disabled={disabled}
          />
          <NumberField
            label="Min coeff"
            value={minCoeff}
            min={0}
            max={9}
            onChange={(v) => emit({ ...payload, minCoefficient: v })}
            disabled={disabled}
          />
          <NumberField
            label="Max coeff"
            value={maxCoeff}
            min={2}
            max={20}
            onChange={(v) => emit({ ...payload, maxCoefficient: v })}
            disabled={disabled}
          />
        </div>
      </Section>

      <Section title="Terms & coefficients" description={`Left and right terms (${terms.length}/${LIMITS.terms.max}).`}>
        {terms.map((term, i) => (
          <Row key={term.id}>
            <SelectField
              label="Side"
              value={term.side ?? 'left'}
              onChange={(side) => patchTerm(i, () => ({ side }))}
              options={SIDE_OPTIONS}
              disabled={disabled}
            />
            <LabeledInput
              label="Formula"
              value={term.formula ?? ''}
              onChange={(e) => patchTerm(i, () => ({ formula: e.target.value }))}
              placeholder="H₂O"
              disabled={disabled}
            />
            {payload.mode === 'algebra' ? (
              <NumberField
                label="Unit value"
                value={typeof term.unitWeight === 'number' ? term.unitWeight : 1}
                min={-100}
                max={100}
                onChange={(v) => patchTerm(i, () => ({ unitWeight: v }))}
                disabled={disabled}
              />
            ) : (
              <LabeledInput
                label="Atoms (e.g. H:2, O:1)"
                value={atomsToString(term.atoms)}
                onChange={(e) => setTermAtoms(i, e.target.value)}
                placeholder="H:2, O:1"
                disabled={disabled}
              />
            )}
            <NumberField
              label="Correct coeff"
              value={coeffByTerm.get(term.id) ?? 1}
              min={minCoeff}
              max={maxCoeff}
              onChange={(v) => setExpectedCoeff(term.id, v)}
              disabled={disabled}
            />
            <RemoveButton
              onClick={() => removeTerm(i)}
              label={`Remove ${term.formula || term.id}`}
              disabled={disabled || terms.length <= LIMITS.terms.min}
            />
          </Row>
        ))}
        <AddButton onClick={addTerm} disabled={disabled || terms.length >= LIMITS.terms.max}>
          + Add term
        </AddButton>
      </Section>

      <Toggle
        label="Accept positive scaled multiples of the balanced coefficients (e.g. 4:2:4)"
        checked={acceptMultiples}
        onChange={(v) => emit(payload, coeffs, v)}
        disabled={disabled}
      />

      <p className="aq-ve__note">
        Correct coefficients are built automatically from each term’s “Correct coeff” field.
      </p>
    </div>
  )
}
