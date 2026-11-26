function payloadObject(notice) {
  if (!notice?.payload) return null
  try {
    const parsed = JSON.parse(notice.payload)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

function firstPackageId(value) {
  if (typeof value !== 'string') return null
  const first = value.split(',')[0]?.trim() ?? ''
  return first || null
}

/** Resolve the package a notice should open, with legacy payload fallbacks. */
export function packageIdFromNotice(notice) {
  const payload = payloadObject(notice)
  const explicit = firstPackageId(payload?.packageId)
  if (explicit) return explicit

  if (String(notice?.resourceType ?? '').toUpperCase() === 'PACKAGE') {
    return firstPackageId(notice?.resourceId)
  }

  // Older transfer notices stored a comma-separated packageIds field.
  const transferIds = firstPackageId(payload?.packageIds)
  return transferIds
}

/** True when an office-targeted notice belongs to the given worker office. */
export function noticeMatchesOffice(notice, officeLocationId) {
  if (!officeLocationId) return false
  const payload = payloadObject(notice)
  return payload?.officeLocationId === officeLocationId
}
