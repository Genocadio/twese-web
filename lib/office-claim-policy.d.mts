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

export declare function normalizeClaimPackageIds(ids: readonly unknown[] | null | undefined): string[];
