/**
 * Demo: plan a Firelight deposit and redeem from an XRPL wallet and print the
 * XRPL Payments to send. Nothing is signed or sent.
 *
 *   XRPL_ADDRESS=r... npx tsx main.ts
 */

import {
  planDeposit,
  planWithdraw,
  printPlan,
  getPersonalAccount,
  VAULT_ID,
} from "./vault.ts";

// Your XRPL classic address. The default is the XRPL genesis account, read-only.
const XRPL_ADDRESS =
  process.env.XRPL_ADDRESS ?? "rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh";

async function main() {
  const personalAccount = await getPersonalAccount(XRPL_ADDRESS);
  console.log(`XRPL address:     ${XRPL_ADDRESS}`);
  console.log(`Personal account: ${personalAccount}`);

  console.log(`\nplanDeposit (100 FXRP) for vaultId=${VAULT_ID}:`);
  printPlan(
    await planDeposit({ xrplAddress: XRPL_ADDRESS, amountFxrp: "100" }),
  );

  console.log(`\nplanWithdraw (1 share) for vaultId=${VAULT_ID}:`);
  printPlan(await planWithdraw({ xrplAddress: XRPL_ADDRESS, shares: "1" }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
