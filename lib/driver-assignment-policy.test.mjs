import assert from "node:assert/strict";
import test from "node:test";

import {
  canObjectToAssignment,
  isAlreadyAccepted,
  normalizeAssignmentPackageIds,
} from "./driver-assignment-policy.mjs";

const assignedAt = 1_800_000_000_000;
const deadline = assignedAt + 10 * 60 * 1000;

test("assignments are accepted immediately but objectable for ten minutes", () => {
  assert.equal(isAlreadyAccepted(deadline), true);
  assert.equal(canObjectToAssignment({ objectionDeadline: deadline, objectedAt: null }, deadline - 1), true);
  assert.equal(canObjectToAssignment({ objectionDeadline: deadline, objectedAt: null }, deadline), true);
});

test("objection closes after deadline and after an objection", () => {
  assert.equal(canObjectToAssignment({ objectionDeadline: deadline, objectedAt: null }, deadline + 1), false);
  assert.equal(canObjectToAssignment({ objectionDeadline: deadline, objectedAt: assignedAt }, assignedAt + 1), false);
});

test("bulk assignment package ids are deduplicated and blank values removed", () => {
  assert.deepEqual(normalizeAssignmentPackageIds(["p1", " p2 ", "p1", ""]), ["p1", "p2"]);
});
