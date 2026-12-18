/**
 * Shared plan types for FXRP vault integration helpers.
 * planDeposit / planWithdraw / planClaim return { steps, blockers }.
 */

export type BlockerCode =
  | "INSUFFICIENT_BALANCE"
  | "DEPOSITS_PAUSED"
  | "ABOVE_MAX_DEPOSIT"
  | "NOT_CLAIMABLE_YET";

export type PlanBlocker = {
  code: BlockerCode;
  message: string;
};

/** Unsigned EVM call the wallet must send. */
export type EvmStep = {
  kind: "evm";
  label: string;
  to: `0x${string}`;
  data: `0x${string}`;
  value?: bigint;
};

/** XRPL Payment the XRPL wallet must send (never set DestinationTag). */
export type XrplStep = {
  kind: "xrpl";
  label: string;
  /** FAssets direct-minting (Core Vault) XRPL address. */
  destination: string;
  /** XRP amount in drops: FXRP to mint plus minting and executor fees. */
  amountDrops: string;
  /** 0xFF memo-field custom instruction hex without 0x prefix (MemoData). */
  memoHex: string;
  /** Personal account that runs the user operation on Flare. */
  personalAccount: `0x${string}`;
  /** Personal account nonce the user operation spends. */
  nonce: string;
};

export type PlanStep = EvmStep | XrplStep;

export type Plan = {
  steps: PlanStep[];
  blockers: PlanBlocker[];
};

export type VaultNetwork = "flare";

export type VaultType = "firelight" | "upshift";
