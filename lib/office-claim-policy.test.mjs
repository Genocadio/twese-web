import assert from "node:assert/strict";
import test from "node:test";

import {
  canDisputeOfficeClaim,
  isClaimFinal,
  isOfficeClaimable,
  normalizeClaimPackageIds,
  packageOfficeDirections,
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

test("office directions identify packages coming to and created from the worker office", () => {
  const office = "office-a";
  assert.deepEqual(packageOfficeDirections({
    originOfficeLocationId: office,
    destinationOfficeLocationId: "office-b",
  }, office), { incoming: false, outgoing: true });
  assert.deepEqual(packageOfficeDirections({
    originOfficeLocationId: "office-b",
    destinationOfficeLocationId: office,
  }, office), { incoming: true, outgoing: false });
  assert.deepEqual(packageOfficeDirections({
    originOfficeLocationId: office,
    destinationOfficeLocationId: office,
  }, office), { incoming: true, outgoing: true });
  assert.deepEqual(packageOfficeDirections({
    originOfficeLocationId: office,
    destinationOfficeLocationId: "office-b",
  }, null), { incoming: false, outgoing: false });
});

test("only driver-held packages can be claimed by the destination office", () => {
  for (const status of ["ASSIGNED_DRIVER", "PICKED_UP", "IN_TRANSIT", "DESTINATION_OFFICE"]) {
    assert.equal(isOfficeClaimable({ status }), true);
  }
  for (const status of ["CREATED", "ORIGIN_OFFICE", "DELIVERED", "CANCELLED"]) {
    assert.equal(isOfficeClaimable({ status }), false);
  }
});
