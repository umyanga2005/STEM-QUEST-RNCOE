/**
 * Game Session — Post-Submission Official Answer Summary (v2.0.0).
 *
 * Strictly server-side helper called ONLY from `GameSessionService.submitRound()`
 * AFTER validation and scoring complete. Never called from `startSession` or
 * `getCurrentRound`. Produces a safe, student-readable explanation of the
 * official answer for the `RoundResultPanel` educational review.
 */

function labelMap(list = [], key = 'id', textKey = 'label') {
  const m = new Map()
  for (const entry of list) {
    if (!entry) continue
    m.set(entry[key], entry[textKey] ?? entry.text ?? entry.name ?? String(entry[key]))
  }
  return m
}

function formatPatternElement(el) {
  if (!el) return ''
  if (typeof el.number === 'number') return String(el.number)
  if (el.text) return el.text
  if (el.shape) return el.shape
  return el.id ?? ''
}

export function buildCorrectAnswerSummary(question) {
  if (!question || !question.activityType || !question.correctAnswer) return null

  const type = question.activityType
  const payload = question.payload ?? {}
  const answer = question.correctAnswer ?? {}
  const explanation = typeof question.explanation === 'string' && question.explanation.trim()
    ? question.explanation.trim()
    : null

  const items = []

  switch (type) {
    case 'drag-drop': {
      const itemLabels = labelMap(payload.items)
      const zoneLabels = labelMap(payload.zones)
      for (const m of answer.mappings ?? []) {
        items.push(`${itemLabels.get(m.itemId) ?? m.itemId} -> ${zoneLabels.get(m.zoneId) ?? m.zoneId}`)
      }
      break
    }
    case 'matching': {
      const leftLabels = labelMap(payload.leftItems, 'id', 'text')
      const rightLabels = labelMap(payload.rightItems, 'id', 'text')
      for (const p of answer.pairs ?? []) {
        items.push(`${leftLabels.get(p.leftId) ?? p.leftId} = ${rightLabels.get(p.rightId) ?? p.rightId}`)
      }
      break
    }
    case 'ordering': {
      const itemLabels = labelMap(payload.items)
      const ordered = (answer.order ?? []).map((id) => itemLabels.get(id) ?? id)
      if (ordered.length > 0) items.push(ordered.join(' -> '))
      break
    }
    case 'sorting': {
      const itemLabels = labelMap(payload.items)
      const catLabels = labelMap(payload.categories)
      const grouped = new Map()
      for (const a of answer.assignments ?? []) {
        const cat = catLabels.get(a.categoryId) ?? a.categoryId
        if (!grouped.has(cat)) grouped.set(cat, [])
        grouped.get(cat).push(itemLabels.get(a.itemId) ?? a.itemId)
      }
      for (const [cat, list] of grouped.entries()) {
        items.push(`${cat}: ${list.join(', ')}`)
      }
      break
    }
    case 'fill-complete': {
      const blankLabels = labelMap(payload.blanks)
      for (const entry of answer.answers ?? []) {
        const label = blankLabels.get(entry.blankId) ?? entry.blankId
        const val = Array.isArray(entry.accepted) ? entry.accepted[0] : ''
        if (val !== undefined && val !== '') items.push(`${label}: ${val}`)
      }
      for (const entry of answer.numeric ?? []) {
        const label = blankLabels.get(entry.blankId) ?? entry.blankId
        items.push(`${label}: ${entry.value}`)
      }
      for (const entry of answer.expression ?? []) {
        const label = blankLabels.get(entry.blankId) ?? entry.blankId
        const val = Array.isArray(entry.accepted) ? entry.accepted[0] : entry.canonical ?? ''
        if (val !== undefined && val !== '') items.push(`${label}: ${val}`)
      }
      break
    }
    case 'find-word': {
      const wordLabels = labelMap(payload.words)
      for (const p of answer.placements ?? []) {
        const word = wordLabels.get(p.wordId) ?? p.wordId
        items.push(`${word} (Row ${p.startRow + 1}, Col ${p.startCol + 1} to Row ${p.endRow + 1}, Col ${p.endCol + 1})`)
      }
      break
    }
    case 'pattern': {
      if (answer.type === 'candidate') {
        const byId = new Map((payload.candidates ?? []).map((c) => [c.id, formatPatternElement(c)]))
        const accepted = (answer.acceptableIds ?? []).map((id) => byId.get(id) ?? id)
        if (accepted.length > 0) items.push(`Answer: ${accepted.join(' or ')}`)
      } else if (answer.type === 'numeric') {
        const val = answer.min !== undefined && answer.max !== undefined
          ? `${answer.min} to ${answer.max}`
          : String(answer.value)
        items.push(`Value: ${val}`)
      } else if (answer.type === 'text') {
        items.push(`Answer: ${(answer.accepted ?? []).join(' / ')}`)
      }
      if (typeof answer.rule === 'string' && answer.rule.trim()) {
        items.push(`Rule: ${answer.rule.trim()}`)
      }
      break
    }
    case 'memory': {
      const cardLabels = labelMap(payload.cards, 'id', 'text')
      for (const g of answer.groups ?? []) {
        const names = (g.cardIds ?? []).map((id) => cardLabels.get(id) ?? id)
        items.push(names.join(' + '))
      }
      break
    }
    case 'scenario-challenge': {
      const decisionById = new Map((payload.decisions ?? []).map((d) => [d.id, d]))
      for (const step of answer.optimalPath ?? []) {
        const decision = decisionById.get(step.decisionId)
        const opt = decision?.options?.find((o) => o.id === step.optionId)
        if (opt?.text) items.push(opt.text)
      }
      break
    }
    case 'number-logic': {
      if (Array.isArray(answer.parts) && answer.parts.length > 0) {
        const partLabels = labelMap(payload.parts)
        for (const p of answer.parts) {
          const val = p.type === 'fraction' ? `${p.numerator}/${p.denominator}` : p.value
          items.push(`${partLabels.get(p.partId) ?? p.partId}: ${val}`)
        }
      } else if (answer.type === 'fraction') {
        items.push(`${answer.numerator}/${answer.denominator}`)
      } else if (answer.type === 'exact' || answer.type === 'tolerance') {
        items.push(String(answer.value))
      } else if (answer.type === 'text') {
        items.push((answer.accepted ?? []).join(' / '))
      }
      break
    }
    case 'diagram-label': {
      const labelById = labelMap(payload.labels, 'id', 'text')
      const hotspots = payload.hotspots ?? []
      for (const p of answer.placements ?? []) {
        const hsIdx = hotspots.findIndex((h) => h.id === p.hotspotId)
        const pinName = hsIdx >= 0 ? `Pin ${hsIdx + 1}` : p.hotspotId
        const lbl = labelById.get(p.labelId) ?? p.labelId
        items.push(`${pinName}: ${lbl}`)
      }
      break
    }
    case 'equation-balance': {
      const termById = new Map((payload.terms ?? []).map((t) => [t.id, t]))
      const coeffById = new Map((answer.coefficients ?? []).map((c) => [c.termId, c.value]))
      const left = (payload.terms ?? [])
        .filter((t) => t.side === 'left')
        .map((t) => `${coeffById.get(t.id) ?? 1} ${t.formula}`)
        .join(' + ')
      const right = (payload.terms ?? [])
        .filter((t) => t.side === 'right')
        .map((t) => `${coeffById.get(t.id) ?? 1} ${t.formula}`)
        .join(' + ')
      const arrow = payload.mode === 'algebra' ? '=' : '->'
      if (left && right) {
        items.push(`${left} ${arrow} ${right}`)
      } else {
        for (const c of answer.coefficients ?? []) {
          const term = termById.get(c.termId)
          items.push(`${term?.formula ?? c.termId}: ${c.value}`)
        }
      }
      break
    }
    default:
      break
  }

  if (!explanation && items.length === 0) return null
  return Object.freeze({
    explanation,
    items: Object.freeze(items),
  })
}

export default { buildCorrectAnswerSummary }
