/**
 * Demo: read Firelight vault status and plan a deposit (dry-run, no signing).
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
import { firelightVaultAbi } from "../shared/abis.ts";

async function main() {
  const [asset, totalAssets, period, periodEnd, symbol, shareDecimals] =
    await Promise.all([
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "asset",
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "totalAssets",
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "currentPeriod",
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "currentPeriodEnd",
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "symbol",
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: erc20Abi,
        functionName: "decimals",
      }),
    ]);

  const [assetSymbol, assetDecimals, sharePrice] = await Promise.all([
    publicClient.readContract({
      address: asset,
      abi: erc20Abi,
      functionName: "symbol",
    }),
    publicClient.readContract({
      address: asset,
      abi: erc20Abi,
      functionName: "decimals",
    }),
    publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: firelightVaultAbi,
      functionName: "convertToAssets",
      args: [10n ** BigInt(shareDecimals)],
    }),
  ]);

  console.log("Firelight vault", VAULT_ADDRESS);
  console.log(`  Share token: ${symbol}`);
  console.log(`  Asset: ${assetSymbol} (${asset})`);
  console.log(
    `  Total assets: ${formatUnits(totalAssets, assetDecimals)} ${assetSymbol}`,
  );
  console.log(
    `  Share price (1 share): ${formatUnits(sharePrice, assetDecimals)} ${assetSymbol}`,
  );
  console.log(`  Current period: ${period}`);
  console.log(
    `  Period ends: ${new Date(Number(periodEnd) * 1000).toISOString()}`,
  );

  // Dry-run plan against the zero address (expect INSUFFICIENT_BALANCE).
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
