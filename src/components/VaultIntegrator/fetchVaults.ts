import { iFlareContractRegistryAbi } from "@flarenetwork/flare-wagmi-periphery-package/contracts/flare/IFlareContractRegistry";
import { iMasterAccountControllerAbi } from "@flarenetwork/flare-wagmi-periphery-package/contracts/flare/IMasterAccountController";
import { ftsoV2InterfaceAbi } from "@flarenetwork/flare-wagmi-periphery-package/contracts/flare/FtsoV2Interface";
import {
  createPublicClient,
  erc20Abi,
  formatUnits,
  http,
  type Address,
} from "viem";
import { flare } from "viem/chains";
import { firelightVaultAbi, upshiftVaultAbi } from "./abis";
import { FLARE_CONTRACT_REGISTRY, NETWORKS, XRP_USD_FEED_ID } from "./networks";
import type {
  NetworkId,
  VaultListItem,
  VaultStats,
  VaultTypeName,
} from "./types";

const CACHE_TTL_MS = 60_000;

type CacheEntry<T> = { at: number; value: T };

const listCache = new Map<NetworkId, CacheEntry<VaultListItem[]>>();
const statsCache = new Map<string, CacheEntry<VaultStats>>();

function clientFor(_network: NetworkId) {
  return createPublicClient({
    chain: flare,
    transport: http(),
  });
}

type PublicClient = ReturnType<typeof clientFor>;

/**
 * Thin wrapper around readContract.
 * viem 2.58's PublicClient typings incorrectly require authorizationList on plain reads.
 */
function readContract<T>(
  client: PublicClient,
  params: {
    address: Address;
    abi: readonly unknown[] | unknown[];
    functionName: string;
    args?: readonly unknown[];
  },
): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return client.readContract(params as any) as Promise<T>;
}

async function resolveMasterAccountController(
  network: NetworkId,
): Promise<Address> {
  const client = clientFor(network);
  return readContract<Address>(client, {
    address: FLARE_CONTRACT_REGISTRY,
    abi: iFlareContractRegistryAbi,
    functionName: "getContractAddressByName",
    args: ["MasterAccountController"],
  });
}

function typeName(vaultType: number): VaultTypeName {
  return vaultType === 1 ? "firelight" : "upshift";
}

/**
 * Known vault product names + strategists (Upshift "Strategist" / Firelight).
 * Keyed by lowercase vault address. Used for selector labels only.
 */
const VAULT_META: Record<string, { name: string; operator: string }> = {
  // Flare Mainnet — selector labels (name only; operator unused when name is set)
  "0x4c18ff3c89632c3dd62e796c0afa5c07c4c1b2b3": {
    name: "Firelight stXRP",
    operator: "Firelight",
  },
  "0x373d7d201c8134d4a2f7b5c63560da217e3dea28": {
    name: "XRP Yield Vault - Clearstar Labs",
    operator: "Clearstar Labs",
  },
  "0x2439d4bb753a0f3777d4c9011afacc475ba6b951": {
    name: "XRP Yield Vault - Monarq",
    operator: "Monarq",
  },
};

/** Onchain Upshift operatorAddress → strategist label when known. */
const OPERATOR_LABEL: Record<string, string> = {
  "0x0e316aad9b8ee9b195b9fb3410c9ffb3a52d52ba": "Clearstar Labs",
  "0xa5e9670d32aa53e72dff7912bd1fa7fab371cd00": "Monarq",
};

async function enrichVaultMeta(
  client: PublicClient,
  item: VaultListItem,
): Promise<VaultListItem> {
  const known = VAULT_META[item.address.toLowerCase()];
  if (known) {
    return { ...item, name: known.name, operator: known.operator };
  }

  if (item.typeName === "firelight") {
    let name: string | null = null;
    try {
      name = await readContract<string>(client, {
        address: item.address,
        abi: firelightVaultAbi,
        functionName: "name",
      });
    } catch {
      /* ignore */
    }
    return {
      ...item,
      name: name || "Firelight",
      operator: "Firelight",
    };
  }

  // Upshift: prefer LP ERC-20 name; map operatorAddress when known.
  let name: string | null = null;
  let operator: string | null = "Upshift";
  try {
    const [lp, operatorAddr] = await Promise.all([
      readContract<Address>(client, {
        address: item.address,
        abi: upshiftVaultAbi,
        functionName: "lpTokenAddress",
      }),
      readContract<Address>(client, {
        address: item.address,
        abi: upshiftVaultAbi,
        functionName: "operatorAddress",
      }),
    ]);
    try {
      name = await readContract<string>(client, {
        address: lp,
        abi: erc20Abi,
        functionName: "name",
      });
    } catch {
      try {
        name = await readContract<string>(client, {
          address: lp,
          abi: erc20Abi,
          functionName: "symbol",
        });
      } catch {
        name = null;
      }
    }
    operator = OPERATOR_LABEL[operatorAddr.toLowerCase()] ?? "Upshift";
  } catch {
    /* keep defaults */
  }
  return { ...item, name, operator };
}

export async function listVaults(network: NetworkId): Promise<VaultListItem[]> {
  const hit = listCache.get(network);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const client = clientFor(network);
  const mac = await resolveMasterAccountController(network);
  const [ids, addresses, types] = await readContract<
    [readonly bigint[], readonly Address[], readonly number[]]
  >(client, {
    address: mac,
    abi: iMasterAccountControllerAbi,
    functionName: "getVaults",
  });

  const base: VaultListItem[] = ids.flatMap((id, i) => {
    const vaultType = types[i];
    if (vaultType !== 1 && vaultType !== 2) return [];
    return [
      {
        vaultId: Number(id),
        address: addresses[i],
        vaultType,
        typeName: typeName(vaultType),
        name: null,
        operator: null,
      },
    ];
  });

  const items = await Promise.all(
    base.map((item) => enrichVaultMeta(client, item)),
  );

  items.sort((a, b) => a.vaultId - b.vaultId);
  listCache.set(network, { at: Date.now(), value: items });
  return items;
}

async function readXrpUsd(network: NetworkId): Promise<number | null> {
  try {
    const client = clientFor(network);
    const ftso = await readContract<Address>(client, {
      address: FLARE_CONTRACT_REGISTRY,
      abi: iFlareContractRegistryAbi,
      functionName: "getContractAddressByName",
      args: ["FtsoV2"],
    });
    const [values, decimals] = await readContract<
      [readonly bigint[], readonly number[], bigint]
    >(client, {
      address: ftso,
      abi: ftsoV2InterfaceAbi,
      functionName: "getFeedsById",
      args: [[XRP_USD_FEED_ID]],
    });
    const raw = values[0];
    const dec = Number(decimals[0]);
    return Number(raw) / 10 ** dec;
  } catch {
    return null;
  }
}

function formatDays(seconds: bigint): string {
  const days = Number(seconds) / 86400;
  if (Number.isInteger(days)) return `${days} day${days === 1 ? "" : "s"}`;
  return `${days.toFixed(2)} days`;
}

export async function fetchVaultStats(
  network: NetworkId,
  vault: VaultListItem,
): Promise<VaultStats> {
  const key = `${network}:${vault.address}`;
  const hit = statsCache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const client = clientFor(network);
  const cfg = NETWORKS[network];
  const xrpUsd = await readXrpUsd(network);

  let shareToken: string;
  let shareTokenAddress: `0x${string}`;
  let assetAddress: `0x${string}`;
  let totalAssets: bigint;
  let sharePriceRaw: bigint;
  let withdrawalModel: string;
  let timing: string;

  let assetDecimals: number;

  if (vault.typeName === "firelight") {
    const [
      asset,
      symbol,
      shareDecimalsRaw,
      total,
      periodCfg,
      period,
      periodEnd,
    ] = await Promise.all([
      readContract<Address>(client, {
        address: vault.address,
        abi: firelightVaultAbi,
        functionName: "asset",
      }),
      readContract<string>(client, {
        address: vault.address,
        abi: firelightVaultAbi,
        functionName: "symbol",
      }),
      readContract<number>(client, {
        address: vault.address,
        abi: erc20Abi,
        functionName: "decimals",
      }),
      readContract<bigint>(client, {
        address: vault.address,
        abi: firelightVaultAbi,
        functionName: "totalAssets",
      }),
      readContract<{ duration: number }>(client, {
        address: vault.address,
        abi: firelightVaultAbi,
        functionName: "currentPeriodConfiguration",
      }),
      readContract<bigint>(client, {
        address: vault.address,
        abi: firelightVaultAbi,
        functionName: "currentPeriod",
      }),
      readContract<bigint>(client, {
        address: vault.address,
        abi: firelightVaultAbi,
        functionName: "currentPeriodEnd",
      }),
    ]);
    const oneShare = 10n ** BigInt(shareDecimalsRaw);
    const [assetDecimalsRaw, price] = await Promise.all([
      readContract<number>(client, {
        address: asset,
        abi: erc20Abi,
        functionName: "decimals",
      }),
      readContract<bigint>(client, {
        address: vault.address,
        abi: firelightVaultAbi,
        functionName: "convertToAssets",
        args: [oneShare],
      }),
    ]);
    assetAddress = asset;
    assetDecimals = Number(assetDecimalsRaw);
    shareToken = symbol;
    shareTokenAddress = vault.address;
    totalAssets = total;
    sharePriceRaw = price;
    withdrawalModel = "Period queue → claimWithdraw(period)";
    const periodEndLabel = new Date(Number(periodEnd) * 1000)
      .toISOString()
      .replace(/\.000Z$/, "");
    timing = `${formatDays(BigInt(periodCfg.duration))} period · #${period} ends ${periodEndLabel}`;
  } else {
    const [asset, lp, total, price, lag] = await Promise.all([
      readContract<Address>(client, {
        address: vault.address,
        abi: upshiftVaultAbi,
        functionName: "asset",
      }),
      readContract<Address>(client, {
        address: vault.address,
        abi: upshiftVaultAbi,
        functionName: "lpTokenAddress",
      }),
      readContract<bigint>(client, {
        address: vault.address,
        abi: upshiftVaultAbi,
        functionName: "getTotalAssets",
      }),
      readContract<bigint>(client, {
        address: vault.address,
        abi: upshiftVaultAbi,
        functionName: "getSharePrice",
      }),
      readContract<bigint>(client, {
        address: vault.address,
        abi: upshiftVaultAbi,
        functionName: "lagDuration",
      }),
    ]);
    let instantFeeLabel = "n/a";
    try {
      const instantFee = await readContract<bigint>(client, {
        address: vault.address,
        abi: upshiftVaultAbi,
        functionName: "instantRedemptionFee",
      });
      instantFeeLabel = instantFee.toString();
    } catch {
      /* optional on some vaults */
    }
    const [lpSymbol, assetDecimalsRaw] = await Promise.all([
      readContract<string>(client, {
        address: lp,
        abi: erc20Abi,
        functionName: "symbol",
      }).catch(() => "LP"),
      readContract<number>(client, {
        address: asset,
        abi: erc20Abi,
        functionName: "decimals",
      }),
    ]);
    assetAddress = asset;
    assetDecimals = Number(assetDecimalsRaw);
    shareToken = lpSymbol;
    shareTokenAddress = lp;
    totalAssets = total;
    sharePriceRaw = price;
    withdrawalModel = `Instant (fee ${instantFeeLabel}) or delayed requestRedeem → claim`;
    timing = `Lag ${formatDays(lag)}`;
  }

  const totalAssetsFxrp = formatUnits(totalAssets, assetDecimals);
  const sharePrice = formatUnits(sharePriceRaw, assetDecimals);
  const totalAssetsUsd =
    xrpUsd == null
      ? null
      : (Number(totalAssetsFxrp) * xrpUsd).toLocaleString(undefined, {
          style: "currency",
          currency: "USD",
          maximumFractionDigits: 0,
        });

  const stats: VaultStats = {
    vaultId: vault.vaultId,
    address: vault.address,
    typeName: vault.typeName,
    shareToken,
    shareTokenAddress,
    assetAddress,
    totalAssetsFxrp,
    totalAssetsUsd,
    sharePrice,
    withdrawalModel,
    timing,
    explorerUrl: `${cfg.explorer}/address/${vault.address}`,
    xrpUsd,
  };

  statsCache.set(key, { at: Date.now(), value: stats });
  return stats;
}
