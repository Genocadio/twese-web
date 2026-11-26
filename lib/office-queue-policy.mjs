export const DEFAULT_PAGE_SIZE = 25;

const OFFICE_QUEUE_NOTICE_EVENTS = new Set([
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
]);

/** Package/office events that can add or remove rows from an office queue. */
export function shouldRefreshOfficeQueuesForNotice(eventType) {
  return OFFICE_QUEUE_NOTICE_EVENTS.has(eventType);
}

/** Keeps a requested page inside the range reported by the backend. */
export function clampOfficePage(page, totalPages) {
  const max = Math.max(0, Math.floor(totalPages || 0) - 1);
  const requested = Number.isFinite(page) ? Math.floor(page) : 0;
  return Math.min(Math.max(requested, 0), max);
}

/** 1-based display range plus navigation flags for an office queue page. */
export function officePageRange(page, totalCount, size = DEFAULT_PAGE_SIZE) {
  const pageSize = size > 0 ? size : DEFAULT_PAGE_SIZE;
  const pages = totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0;
  const current = clampOfficePage(page, pages);
  const from = totalCount === 0 ? 0 : current * pageSize + 1;
  const to = Math.min(from + pageSize - 1, totalCount);
  return {
    page: current,
    from,
    to,
    total: totalCount,
    hasPrevious: current > 0,
    hasNext: to < totalCount,
  };
}
