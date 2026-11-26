export declare const DEFAULT_PAGE_SIZE: 25;

export declare function shouldRefreshOfficeQueuesForNotice(eventType: unknown): boolean;

export declare function clampOfficePage(page: number, totalPages: number): number;

export interface OfficePageRange {
  page: number;
  from: number;
  to: number;
  total: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export declare function officePageRange(
  page: number,
  totalCount: number,
  size?: number,
): OfficePageRange;
