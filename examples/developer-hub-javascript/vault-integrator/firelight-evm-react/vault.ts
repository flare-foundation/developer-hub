/**
 * Firelight vault helpers (EVM) — shared by the React widget.
 * Same plan API as firelight-evm-node/vault.ts.
 */

export {
  VAULT_ADDRESS,
  VAULT_ID,
  publicClient,
  planDeposit,
  planWithdraw,
  planClaim,
  printPlan,
} from "../firelight-evm-node/vault.ts";
