import assert from "node:assert/strict";
import test from "node:test";

import { noticeMatchesOffice, packageIdFromNotice } from "./notice-link-policy.mjs";

test("notice deep links prefer the explicit packageId in the payload", () => {
  const notice = {
    resourceType: "PACKAGE",
    resourceId: "resource-package",
    payload: JSON.stringify({
      packageId: "payload-package",
      officeLocationId: "office-1",
    }),
  };
  assert.equal(packageIdFromNotice(notice), "payload-package");
})

test("notice deep links fall back to the package resource id", () => {
  assert.equal(
    packageIdFromNotice({ resourceType: "PACKAGE", resourceId: "resource-package", payload: null }),
    "resource-package",
  )
  assert.equal(
    packageIdFromNotice({ resourceType: "TRANSFER", resourceId: "transfer-1", payload: JSON.stringify({ packageIds: "a, b" }) }),
    "a",
  )
  assert.equal(packageIdFromNotice({ resourceType: "TRANSFER", resourceId: "transfer-1", payload: null }), null)
})

test("notice office targeting is compared against the signed-in worker office", () => {
  const notice = {
    payload: JSON.stringify({ officeLocationId: "office-1" }),
    resourceType: "PACKAGE",
    resourceId: "pkg-1",
  };
  assert.equal(noticeMatchesOffice(notice, "office-1"), true)
  assert.equal(noticeMatchesOffice(notice, "office-2"), false)
  assert.equal(noticeMatchesOffice({ payload: null }, "office-1"), false)
})
