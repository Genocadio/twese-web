import assert from "node:assert/strict";
import test from "node:test";

import {
  clampOfficePage,
  officePageRange,
  shouldRefreshOfficeQueuesForNotice,
} from "./office-queue-policy.mjs";

test("office pages are clamped to the available range", () => {
  assert.equal(clampOfficePage(-3, 4), 0);
  assert.equal(clampOfficePage(9, 4), 3);
  assert.equal(clampOfficePage(1, 4), 1);
  assert.equal(clampOfficePage(5, 0), 0);
  assert.equal(clampOfficePage(Number.NaN, 4), 0);
});

test("office notices that change queues trigger a realtime refresh", () => {
  for (const eventType of [
    'PACKAGE_OFFICE_UPDATE',
    'PACKAGE_CREATED',
    'PACKAGE_ASSIGNED_DRIVER',
    'PACKAGE_ASSIGNMENT_OBJECTED',
    'PACKAGE_OFFICE_CLAIM_CREATED',
    'PACKAGE_OFFICE_CLAIM_DISPUTED',
    'PACKAGE_DESTINATION_OFFICE',
    'PACKAGE_READY_FOR_COLLECTION',
    'PACKAGE_DELIVERED',
    'PACKAGE_COMPLETED',
    'PACKAGE_CANCELLED',
  ]) {
    assert.equal(shouldRefreshOfficeQueuesForNotice(eventType), true, eventType)
  }
  assert.equal(shouldRefreshOfficeQueuesForNotice('TRANSFER_PENDING'), false)
  assert.equal(shouldRefreshOfficeQueuesForNotice(undefined), false)
})

test("office page range describes the visible slice and navigation", () => {
  assert.deepEqual(officePageRange(0, 60, 25), {
    page: 0,
    from: 1,
    to: 25,
    total: 60,
    hasPrevious: false,
    hasNext: true,
  });
  assert.deepEqual(officePageRange(1, 60, 25), {
    page: 1,
    from: 26,
    to: 50,
    total: 60,
    hasPrevious: true,
    hasNext: true,
  });
  assert.deepEqual(officePageRange(2, 60, 25), {
    page: 2,
    from: 51,
    to: 60,
    total: 60,
    hasPrevious: true,
    hasNext: false,
  });
  assert.deepEqual(officePageRange(0, 0, 25), {
    page: 0,
    from: 0,
    to: 0,
    total: 0,
    hasPrevious: false,
    hasNext: false,
  });
});
