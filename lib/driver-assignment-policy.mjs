/**
 * Shared rules for the direct office -> driver assignment flow.
 *
 * Assignments are accepted at assignment time. The driver then has a short
 * window to object ("not received"); the backend enforces the same window so
 * these helpers are only used to normalize input and decide what the UI may
 * offer, never as a security boundary.
 */

/** Ten minutes, in milliseconds — mirrors DriverAssignmentFlowService. */
export const OBJECTION_WINDOW_MS = 10 * 60 * 1000

function toTimestamp(value) {
  if (value == null || value === '') return null
  if (value instanceof Date) {
    const time = value.getTime()
    return Number.isNaN(time) ? null : time
  }
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string') {
    const numeric = Number(value)
    if (Number.isFinite(numeric) && value.trim() !== '') return numeric
    const parsed = Date.parse(value)
    return Number.isNaN(parsed) ? null : parsed
  }
  return null
}

/**
 * Direct assignment does not wait for the driver to accept: the presence of an
 * objection deadline means the assignment has already been accepted. An
 * optional `now` argument is accepted for parity with the mobile client, but
 * the deadline's existence — not the current time — is what matters.
 */
export function isAlreadyAccepted(objectionDeadline, _now) {
  return toTimestamp(objectionDeadline) !== null
}

/**
 * A driver may object until the deadline, but only once. `now` may be a Date,
 * epoch millisecond value, or ISO timestamp.
 */
export function canObjectToAssignment(assignment, now) {
  if (!assignment || assignment.objectedAt != null) return false
  const deadline = toTimestamp(assignment.objectionDeadline)
  const current = toTimestamp(now)
  if (deadline === null || current === null) return false
  return current <= deadline
}

/** Trimmed, non-empty, deduplicated package ids in their original order. */
export function normalizeAssignmentPackageIds(packageIds) {
  if (!packageIds) return []
  const seen = new Set()
  const result = []
  for (const id of packageIds) {
    if (id == null) continue
    const normalized = String(id).trim()
    if (!normalized || seen.has(normalized)) continue
    seen.add(normalized)
    result.push(normalized)
  }
  return result
}
