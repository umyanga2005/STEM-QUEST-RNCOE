/**
 * Activity Engine — diagram-label controller (v2.1).
 *
 * Pure validation & scoring logic for the Diagram Label activity type.
 * Kept DOM-free and shared between authoring tooling and the server plugin.
 */

export function validateDiagramLabelAnswer(payload, correctAnswer) {
  const errors = []
  const hotspots = Array.isArray(payload?.hotspots) ? payload.hotspots : []
  const labels = Array.isArray(payload?.labels) ? payload.labels : []
  const hotspotIds = new Set(hotspots.map((h) => h.id))
  const labelIds = new Set(labels.map((l) => l.id))
  const placements = Array.isArray(correctAnswer?.placements) ? correctAnswer.placements : []

  const seenHotspots = new Set()
  const seenLabels = new Set()

  for (const p of placements) {
    const { hotspotId, labelId } = p ?? {}
    if (!hotspotIds.has(hotspotId)) {
      errors.push({
        ruleId: 'diagram-label.placements-valid',
        message: `placement references unknown hotspot "${hotspotId}"`,
        path: '/',
      })
      continue
    }
    if (!labelIds.has(labelId)) {
      errors.push({
        ruleId: 'diagram-label.placements-valid',
        message: `placement references unknown label "${labelId}"`,
        path: '/',
      })
      continue
    }
    if (seenHotspots.has(hotspotId)) {
      errors.push({
        ruleId: 'diagram-label.placements-valid',
        message: `hotspot "${hotspotId}" has more than one placement`,
        path: '/',
      })
      continue
    }
    if (seenLabels.has(labelId)) {
      errors.push({
        ruleId: 'diagram-label.placements-valid',
        message: `label "${labelId}" is assigned to more than one hotspot`,
        path: '/',
      })
      continue
    }
    seenHotspots.add(hotspotId)
    seenLabels.add(labelId)
  }

  for (const hs of hotspots) {
    if (!seenHotspots.has(hs.id)) {
      errors.push({
        ruleId: 'diagram-label.placements-valid',
        message: `hotspot "${hs.id}" has no correct label placement`,
        path: '/',
      })
    }
  }

  return errors
}

export function scoreDiagramPlacements(payload, correctAnswer, submittedPlacements) {
  const hotspots = Array.isArray(payload?.hotspots) ? payload.hotspots : []
  const expectedByHotspot = new Map(
    (correctAnswer?.placements ?? []).map((p) => [p.hotspotId, p.labelId])
  )
  const claimedByHotspot = new Map()
  for (const entry of submittedPlacements ?? []) {
    if (!claimedByHotspot.has(entry.hotspotId)) {
      claimedByHotspot.set(entry.hotspotId, entry.labelId)
    }
  }

  const results = hotspots.map((hs) => {
    const expectedLabelId = expectedByHotspot.get(hs.id) ?? null
    const submittedLabelId = claimedByHotspot.get(hs.id) ?? null
    const correct = Boolean(submittedLabelId && expectedLabelId && submittedLabelId === expectedLabelId)
    return Object.freeze({
      hotspotId: hs.id,
      placed: Boolean(submittedLabelId),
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
  validateDiagramLabelAnswer,
  scoreDiagramPlacements,
}
