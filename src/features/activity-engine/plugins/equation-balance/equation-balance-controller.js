/**
 * Activity Engine — equation-balance controller (v2.1).
 *
 * Pure validation, balance ledger computation, and scoring logic for the
 * Equation Balance activity type.
 */

export function validateEquationBalanceAnswer(payload, correctAnswer) {
  const errors = []
  const terms = Array.isArray(payload?.terms) ? payload.terms : []
  const termIds = new Set(terms.map((t) => t.id))
  const coefficients = Array.isArray(correctAnswer?.coefficients) ? correctAnswer.coefficients : []
  const minCoeff = Number.isInteger(payload?.minCoefficient) ? payload.minCoefficient : 1
  const maxCoeff = Number.isInteger(payload?.maxCoefficient) ? payload.maxCoefficient : 10

  const hasLeft = terms.some((t) => t.side === 'left')
  const hasRight = terms.some((t) => t.side === 'right')
  if (!hasLeft || !hasRight) {
    errors.push({
      ruleId: 'equation-balance.both-sides',
      message: 'equation must contain at least one left term and one right term',
      path: '/terms',
    })
  }

  const seen = new Set()
  for (const c of coefficients) {
    const { termId, value } = c ?? {}
    if (!termIds.has(termId)) {
      errors.push({
        ruleId: 'equation-balance.coefficients-valid',
        message: `coefficient references unknown term "${termId}"`,
        path: '/',
      })
      continue
    }
    if (seen.has(termId)) {
      errors.push({
        ruleId: 'equation-balance.coefficients-valid',
        message: `term "${termId}" has more than one expected coefficient`,
        path: '/',
      })
      continue
    }
    if (!Number.isInteger(value) || value < minCoeff || value > maxCoeff) {
      errors.push({
        ruleId: 'equation-balance.coefficient-bounds',
        message: `expected coefficient for "${termId}" (${value}) must be between ${minCoeff} and ${maxCoeff}`,
        path: '/',
      })
    }
    seen.add(termId)
  }

  for (const t of terms) {
    if (!seen.has(t.id)) {
      errors.push({
        ruleId: 'equation-balance.coefficients-valid',
        message: `term "${t.id}" is missing an expected coefficient`,
        path: '/',
      })
    }
  }

  return errors
}

/**
 * Computes live client-safe balance diagnostics (atom ledger or unit weight sums)
 * using ONLY public payload fields (`terms[].atoms` or `terms[].unitWeight`).
 */
export function computeSideLedger(terms = [], coeffsByTermId = {}) {
  const atomElements = new Set()
  for (const term of terms) {
    if (term?.atoms && typeof term.atoms === 'object') {
      for (const el of Object.keys(term.atoms)) atomElements.add(el)
    }
  }

  if (atomElements.size > 0) {
    const atomRows = []
    let balanced = true
    let leftWeight = 0
    let rightWeight = 0
    for (const element of atomElements) {
      let left = 0
      let right = 0
      for (const term of terms) {
        const count = Number(term?.atoms?.[element]) || 0
        const coeff = Number(coeffsByTermId[term.id] ?? 1)
        if (term.side === 'left') left += count * coeff
        else right += count * coeff
      }
      leftWeight += left
      rightWeight += right
      if (left !== right) balanced = false
      atomRows.push({ element, left, right, balanced: left === right })
    }
    return { kind: 'atoms', atomRows, leftWeight, rightWeight, balanced }
  }

  const hasWeights = terms.some((t) => typeof t?.unitWeight === 'number' && Number.isFinite(t.unitWeight))
  if (hasWeights) {
    let leftWeight = 0
    let rightWeight = 0
    for (const term of terms) {
      const coeff = Number(coeffsByTermId[term.id] ?? 1)
      const val = (Number(term.unitWeight) || 0) * coeff
      if (term.side === 'left') leftWeight += val
      else rightWeight += val
    }
    const balanced = Math.abs(leftWeight - rightWeight) < 1e-6
    return { kind: 'weight', atomRows: [], leftWeight, rightWeight, balanced }
  }

  return { kind: 'none', atomRows: [], leftWeight: 0, rightWeight: 0, balanced: null }
}

export function scoreEquationCoefficients(payload, correctAnswer, submittedCoefficients) {
  const terms = Array.isArray(payload?.terms) ? payload.terms : []
  const expectedByTerm = new Map(
    (correctAnswer?.coefficients ?? []).map((c) => [c.termId, c.value])
  )
  const submittedByTerm = new Map()
  for (const entry of submittedCoefficients ?? []) {
    if (!submittedByTerm.has(entry.termId)) {
      submittedByTerm.set(entry.termId, entry.value)
    }
  }

  // Optional scaled-multiple check when chemistry stoichiometry accepts multiples (e.g. 4 H2 + 2 O2 -> 4 H2O)
  let uniformMultiple = false
  if (correctAnswer?.acceptMultiples === true && terms.length > 0) {
    let ratio = null
    let ok = true
    for (const t of terms) {
      const exp = expectedByTerm.get(t.id)
      const sub = submittedByTerm.get(t.id)
      if (!Number.isInteger(exp) || exp <= 0 || !Number.isInteger(sub) || sub <= 0 || sub % exp !== 0) {
        ok = false
        break
      }
      const k = sub / exp
      if (ratio === null) ratio = k
      else if (ratio !== k) {
        ok = false
        break
      }
    }
    if (ok && ratio !== null && ratio >= 1) uniformMultiple = true
  }

  const results = terms.map((t) => {
    const exp = expectedByTerm.get(t.id)
    const sub = submittedByTerm.get(t.id)
    const correct = uniformMultiple || (Number.isInteger(sub) && Number.isInteger(exp) && sub === exp)
    return Object.freeze({
      termId: t.id,
      submitted: sub ?? null,
      correct,
    })
  })

  return {
    total: results.length,
    correctCount: results.filter((r) => r.correct).length,
    results: Object.freeze(results),
  }
}

export default {
  validateEquationBalanceAnswer,
  computeSideLedger,
  scoreEquationCoefficients,
}
