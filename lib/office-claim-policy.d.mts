export interface ClaimDisputeState {
  disputeDeadline: string | number;
  disputedAt?: string | null;
}

export declare const DEFAULT_CLAIM_DISPUTE_WINDOW_MS: number;

export declare function canDisputeOfficeClaim(
  claim: ClaimDisputeState | null | undefined,
  nowMs?: number,
): boolean;

export declare function isClaimFinal(
  claim: ClaimDisputeState | null | undefined,
  nowMs?: number,
): boolean;

export interface OfficeDirectionInput {
  originOfficeLocationId?: string | null;
  destinationOfficeLocationId?: string | null;
  status?: string;
}

export declare function isOfficeClaimable(pkg: OfficeDirectionInput | null | undefined): boolean;

export declare function packageOfficeDirections(
  pkg: OfficeDirectionInput | null | undefined,
  officeLocationId: string | null | undefined,
): { incoming: boolean; outgoing: boolean };

export declare function normalizeClaimPackageIds(ids: readonly unknown[] | null | undefined): string[];
