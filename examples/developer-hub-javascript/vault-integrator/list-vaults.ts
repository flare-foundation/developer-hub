/**
 * List FXRP vaults registered on MasterAccountController (Flare Mainnet).
 *
 *   npx tsx list-vaults.ts
 */

import {
  createPublicClient,
  erc20Abi,
  formatUnits,
  http,
  type Address,
} from "viem";
import { flare } from "viem/chains";
import {
  firelightVaultAbi,
  masterAccountControllerAbi,
  registryAbi,
  upshiftVaultAbi,
} from "./shared/abis.ts";

const FLARE_CONTRACT_REGISTRY =
  "0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019" as Address;

async function main() {
  const client = createPublicClient({
    chain: flare,
    transport: http(),
  });

  const mac = await client.readContract({
    address: FLARE_CONTRACT_REGISTRY,
    abi: registryAbi,
    functionName: "getContractAddressByName",
    args: ["MasterAccountController"],
  });

  const [ids, addresses, types] = await client.readContract({
    address: mac,
    abi: masterAccountControllerAbi,
    functionName: "getVaults",
  });

  console.log(`Flare Mainnet · MasterAccountController ${mac}`);
  console.log(`Vaults: ${ids.length}\n`);

  for (let i = 0; i < ids.length; i++) {
    const id = Number(ids[i]);
    const address = addresses[i] as Address;
    const vaultType = Number(types[i]);
    if (vaultType !== 1 && vaultType !== 2) continue;
    const kind = vaultType === 1 ? "Firelight" : "Upshift";

    if (vaultType === 1) {
      const [symbol, total, duration, asset] = await Promise.all([
        client.readContract({
          address,
          abi: firelightVaultAbi,
          functionName: "symbol",
        }),
        client.readContract({
          address,
          abi: firelightVaultAbi,
          functionName: "totalAssets",
        }),
        client.readContract({
          address,
          abi: firelightVaultAbi,
          functionName: "currentPeriodConfiguration",
        }),
        client.readContract({
          address,
          abi: firelightVaultAbi,
          functionName: "asset",
        }),
      ]);
      const assetDecimals = Number(
        await client.readContract({
          address: asset,
          abi: erc20Abi,
          functionName: "decimals",
        }),
      );
      console.log(
        `#${id} ${kind} ${address}\n  share=${symbol} totalAssets=${formatUnits(total, assetDecimals)} FXRP period=${Number(duration.duration) / 86400}d\n`,
      );
    } else {
      const [lp, total, lag, price, asset] = await Promise.all([
        client.readContract({
          address,
          abi: upshiftVaultAbi,
          functionName: "lpTokenAddress",
        }),
        client.readContract({
          address,
          abi: upshiftVaultAbi,
          functionName: "getTotalAssets",
        }),
        client.readContract({
          address,
          abi: upshiftVaultAbi,
          functionName: "lagDuration",
        }),
        client.readContract({
          address,
          abi: upshiftVaultAbi,
          functionName: "getSharePrice",
        }),
        client.readContract({
          address,
          abi: upshiftVaultAbi,
          functionName: "asset",
        }),
      ]);
      const [lpSymbol, assetDecimals] = await Promise.all([
        client.readContract({
          address: lp,
          abi: erc20Abi,
          functionName: "symbol",
        }),
        client.readContract({
          address: asset,
          abi: erc20Abi,
          functionName: "decimals",
        }),
      ]);
      console.log(
        `#${id} ${kind} ${address}\n  lp=${lpSymbol} (${lp}) totalAssets=${formatUnits(total, Number(assetDecimals))} FXRP sharePrice=${formatUnits(price, Number(assetDecimals))} lag=${Number(lag) / 86400}d\n`,
      );
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
