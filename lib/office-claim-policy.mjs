export const DEFAULT_CLAIM_DISPUTE_WINDOW_MS = 10 * 60 * 1000;

/**
 * A driver may report an office claim as "not delivered" until the dispute
 * deadline. The deadline itself is still inside the window.
 */
function toMillis(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Date.parse(value);
  return Number.NaN;
}

export function canDisputeOfficeClaim(claim, nowMs = Date.now()) {
  if (!claim || claim.disputedAt) return false;
  const deadline = toMillis(claim.disputeDeadline);
  if (!Number.isFinite(deadline)) return false;
  return nowMs <= deadline;
}

/** A claim becomes final when the dispute window closes without a dispute. */
export function isClaimFinal(claim, nowMs = Date.now()) {
  if (!claim || claim.disputedAt) return false;
  const deadline = toMillis(claim.disputeDeadline);
  return Number.isFinite(deadline) && nowMs > deadline;
}

const OFFICE_CLAIMABLE_STATUSES = new Set([
  "ASSIGNED_DRIVER",
  "PICKED_UP",
  "IN_TRANSIT",
  "DESTINATION_OFFICE",
]);

/** Only driver-held packages can be taken directly into a destination office. */
export function isOfficeClaimable(pkg) {
  return Boolean(pkg && OFFICE_CLAIMABLE_STATUSES.has(pkg.status));
}

/**
 * A package can be both created from and destined for the same office. Keep
 * the two flags independent so each workspace queue can show it accurately.
 */
export function packageOfficeDirections(pkg, officeLocationId) {
  if (!officeLocationId || !pkg) return { incoming: false, outgoing: false };
  return {
    incoming: pkg.destinationOfficeLocationId === officeLocationId,
    outgoing: pkg.originOfficeLocationId === officeLocationId,
  };
}

/** Trims, drops blank IDs and removes duplicates while preserving order. */
export function normalizeClaimPackageIds(ids) {
  return [...new Set((ids ?? []).map((id) => String(id ?? "").trim()).filter(Boolean))];
}
