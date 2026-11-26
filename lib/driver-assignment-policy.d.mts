export type TimestampLike = string | number | Date | null | undefined

/** Ten minutes, in milliseconds — mirrors DriverAssignmentFlowService. */
export declare const OBJECTION_WINDOW_MS: number

/**
 * Direct assignment does not wait for the driver to accept: the presence of an
 * objection deadline means the assignment has already been accepted. The
 * optional `now` argument is accepted for parity with the mobile client.
 */
export declare function isAlreadyAccepted(
  objectionDeadline: TimestampLike,
  now?: TimestampLike,
): boolean

export interface ObjectableAssignment {
  objectionDeadline?: TimestampLike
  objectedAt?: TimestampLike
}

/** A driver may object until the deadline, but only once. */
export declare function canObjectToAssignment(
  assignment: ObjectableAssignment | null | undefined,
  now: TimestampLike,
): boolean

/** Trimmed, non-empty, deduplicated package ids in their original order. */
export declare function normalizeAssignmentPackageIds(
  packageIds: Iterable<string | null | undefined> | null | undefined,
): string[]
