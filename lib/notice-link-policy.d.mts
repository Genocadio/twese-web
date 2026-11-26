export interface NoticeLinkSource {
  resourceType?: string | null
  resourceId?: string | null
  payload?: string | null
}

export declare function packageIdFromNotice(notice: NoticeLinkSource | null | undefined): string | null

export declare function noticeMatchesOffice(
  notice: NoticeLinkSource | null | undefined,
  officeLocationId: string | null | undefined,
): boolean
