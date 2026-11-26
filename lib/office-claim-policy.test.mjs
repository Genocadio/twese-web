import assert from "node:assert/strict";
import test from "node:test";

import {
  canDisputeOfficeClaim,
  isClaimFinal,
  normalizeClaimPackageIds,
} from "./office-claim-policy.mjs";

const claimedAt = 1_800_000_000_000;
const deadline = claimedAt + 10 * 60 * 1000;

test("driver can dispute an office claim until the deadline", () => {
  assert.equal(canDisputeOfficeClaim({ disputeDeadline: deadline, disputedAt: null }, deadline - 1), true);
  assert.equal(canDisputeOfficeClaim({ disputeDeadline: deadline, disputedAt: null }, deadline), true);
});

test("dispute closes after the deadline or after a dispute", () => {
  assert.equal(canDisputeOfficeClaim({ disputeDeadline: deadline, disputedAt: null }, deadline + 1), false);
  assert.equal(canDisputeOfficeClaim({ disputeDeadline: deadline, disputedAt: claimedAt }, claimedAt + 1), false);
  assert.equal(isClaimFinal({ disputeDeadline: deadline, disputedAt: null }, deadline + 1), true);
});

test("claim package ids are deduplicated and blank values removed", () => {
  assert.deepEqual(normalizeClaimPackageIds(["p1", " p2 ", "p1", ""]), ["p1", "p2"]);
});
