/**
 * Demo: read Upshift vault status and plan a deposit (dry-run, no signing).
 *
 *   npx tsx main.ts
 */

import { erc20Abi, formatUnits } from "viem";
import {
  publicClient,
  VAULT_ADDRESS,
  planDeposit,
  printPlan,
} from "./vault.ts";
import { upshiftVaultAbi } from "../shared/abis.ts";

async function main() {
  const [asset, lp, totalAssets, sharePrice, lag] = await Promise.all([
    publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "asset",
    }),
    publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "lpTokenAddress",
    }),
    publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "getTotalAssets",
    }),
    publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "getSharePrice",
    }),
    publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "lagDuration",
    }),
  ]);

  let paused: boolean | null = null;
  try {
    paused = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "depositsPaused",
    });
  } catch {
    // Some registered vaults omit pause getters.
  }

  const [assetSymbol, lpSymbol, assetDecimals] = await Promise.all([
    publicClient.readContract({
      address: asset,
      abi: erc20Abi,
      functionName: "symbol",
    }),
    publicClient.readContract({
      address: lp,
      abi: erc20Abi,
      functionName: "symbol",
    }),
    publicClient.readContract({
      address: asset,
      abi: erc20Abi,
      functionName: "decimals",
    }),
  ]);

  console.log("Upshift vault", VAULT_ADDRESS);
  console.log(`  LP token: ${lpSymbol} (${lp})`);
  console.log(`  Asset: ${assetSymbol} (${asset})`);
  console.log(
    `  Total assets: ${formatUnits(totalAssets, assetDecimals)} ${assetSymbol}`,
  );
  console.log(`  Share price: ${formatUnits(sharePrice, assetDecimals)}`);
  console.log(`  Lag duration: ${Number(lag) / 86400} day(s)`);
  console.log(`  Deposits paused: ${paused}`);

  const plan = await planDeposit({
    account: "0x0000000000000000000000000000000000000001",
    amountFxrp: "1",
  });
  console.log("\nSample planDeposit(1 FXRP):");
  printPlan(plan);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
