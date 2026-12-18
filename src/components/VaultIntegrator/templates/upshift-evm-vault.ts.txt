/**
 * Upshift TokenizedVault helpers (EVM / Node) — planDeposit / planWithdraw / planClaim.
 *
 * Withdrawals: instantRedeem (fee) or requestRedeem → claim(year, month, day).
 * Redeeming requires approving the LP token to the vault.
 */

import {
  erc20Abi,
  createPublicClient,
  encodeFunctionData,
  http,
  parseUnits,
  type Address,
  type Hex,
} from "viem";
import { flare } from "viem/chains";
import { upshiftVaultAbi } from "../shared/abis.ts";
import type { Plan } from "../shared/types.ts";

export const VAULT_ADDRESS = "__VAULT_ADDRESS__" as Address;
export const VAULT_ID = Number("__VAULT_ID__");

export const publicClient = createPublicClient({
  chain: flare,
  transport: http(),
});

async function getAssetAndLp(): Promise<{ asset: Address; lp: Address }> {
  const asset = await publicClient.readContract({
    address: VAULT_ADDRESS,
    abi: upshiftVaultAbi,
    functionName: "asset",
  });
  let lp: Address = VAULT_ADDRESS;
  try {
    lp = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "lpTokenAddress",
    });
  } catch {
    // Some vaults are the share token themselves (ERC-4626 hybrid).
  }
  return { asset, lp };
}

async function getTokenDecimals(token: Address): Promise<number> {
  return Number(
    await publicClient.readContract({
      address: token,
      abi: erc20Abi,
      functionName: "decimals",
    }),
  );
}

export async function planDeposit(params: {
  account: Address;
  amountFxrp: string;
}): Promise<Plan> {
  const { asset } = await getAssetAndLp();
  const amount = parseUnits(params.amountFxrp, await getTokenDecimals(asset));
  const [balance, allowance] = await Promise.all([
    publicClient.readContract({
      address: asset,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [params.account],
    }),
    publicClient.readContract({
      address: asset,
      abi: erc20Abi,
      functionName: "allowance",
      args: [params.account, VAULT_ADDRESS],
    }),
  ]);

  let paused = false;
  try {
    paused = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "depositsPaused",
    });
  } catch {
    // Optional on some testnet deployments.
  }

  let maxDeposit: bigint | null = null;
  let depositCap: bigint | null = null;
  try {
    maxDeposit = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "maxDepositAmount",
    });
  } catch {
    /* optional */
  }
  try {
    depositCap = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "depositCap",
    });
  } catch {
    /* optional */
  }

  const blockers: Plan["blockers"] = [];
  if (paused) {
    blockers.push({
      code: "DEPOSITS_PAUSED",
      message: "Vault deposits are paused.",
    });
  }
  if (balance < amount) {
    blockers.push({
      code: "INSUFFICIENT_BALANCE",
      message: `Need ${params.amountFxrp} FXRP; wallet has less.`,
    });
  }
  if (maxDeposit != null && amount > maxDeposit) {
    blockers.push({
      code: "ABOVE_MAX_DEPOSIT",
      message: `Amount exceeds maxDepositAmount (${maxDeposit}).`,
    });
  }
  if (depositCap != null && amount > depositCap) {
    blockers.push({
      code: "ABOVE_MAX_DEPOSIT",
      message: `Amount exceeds depositCap (${depositCap}).`,
    });
  }
  if (blockers.length) return { steps: [], blockers };

  const steps: Plan["steps"] = [];
  if (allowance < amount) {
    steps.push({
      kind: "evm",
      label: "Approve FXRP",
      to: asset,
      data: encodeFunctionData({
        abi: erc20Abi,
        functionName: "approve",
        args: [VAULT_ADDRESS, amount],
      }),
    });
  }
  steps.push({
    kind: "evm",
    label: "Deposit FXRP",
    to: VAULT_ADDRESS,
    data: encodeFunctionData({
      abi: upshiftVaultAbi,
      functionName: "deposit",
      args: [asset, amount, params.account],
    }),
  });
  return { steps, blockers };
}

/**
 * Exit path.
 * - instant: instantRedeem (pays instantRedemptionFee)
 * - delayed: requestRedeem → returns claim date; later planClaim
 */
export async function planWithdraw(params: {
  account: Address;
  shares: string;
  mode?: "instant" | "delayed";
}): Promise<Plan> {
  const mode = params.mode ?? "delayed";
  const { lp } = await getAssetAndLp();
  const shareAmount = parseUnits(params.shares, await getTokenDecimals(lp));
  const [lpBalance, allowance] = await Promise.all([
    publicClient.readContract({
      address: lp,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [params.account],
    }),
    publicClient.readContract({
      address: lp,
      abi: erc20Abi,
      functionName: "allowance",
      args: [params.account, VAULT_ADDRESS],
    }),
  ]);

  let withdrawalsPaused = false;
  try {
    withdrawalsPaused = await publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: upshiftVaultAbi,
      functionName: "withdrawalsPaused",
    });
  } catch {
    /* optional */
  }

  const blockers: Plan["blockers"] = [];
  if (withdrawalsPaused) {
    blockers.push({
      code: "DEPOSITS_PAUSED",
      message: "Vault withdrawals are paused.",
    });
  }
  if (lpBalance < shareAmount) {
    blockers.push({
      code: "INSUFFICIENT_BALANCE",
      message: `Need ${params.shares} LP shares; wallet has less.`,
    });
  }
  if (blockers.length) return { steps: [], blockers };

  const steps: Plan["steps"] = [];
  if (allowance < shareAmount) {
    steps.push({
      kind: "evm",
      label: "Approve LP token",
      to: lp,
      data: encodeFunctionData({
        abi: erc20Abi,
        functionName: "approve",
        args: [VAULT_ADDRESS, shareAmount],
      }),
    });
  }
  if (mode === "instant") {
    steps.push({
      kind: "evm",
      label: "Instant redeem",
      to: VAULT_ADDRESS,
      data: encodeFunctionData({
        abi: upshiftVaultAbi,
        functionName: "instantRedeem",
        args: [shareAmount, params.account],
      }),
    });
  } else {
    steps.push({
      kind: "evm",
      label: "Request redeem (delayed)",
      to: VAULT_ADDRESS,
      data: encodeFunctionData({
        abi: upshiftVaultAbi,
        functionName: "requestRedeem",
        args: [shareAmount, params.account],
      }),
    });
  }
  return { steps, blockers };
}

/** Claim after lagDuration from a requestRedeem claim date. */
export async function planClaim(params: {
  account: Address;
  year: number;
  month: number;
  day: number;
}): Promise<Plan> {
  const [, , , claimableEpoch] = await publicClient.readContract({
    address: VAULT_ADDRESS,
    abi: upshiftVaultAbi,
    functionName: "getWithdrawalEpoch",
  });
  const now = (await publicClient.getBlock()).timestamp;

  const blockers: Plan["blockers"] = [];
  // claimableEpoch is a unix timestamp; claims for dates before it are ready.
  if (now < claimableEpoch) {
    blockers.push({
      code: "NOT_CLAIMABLE_YET",
      message: `Claims unlock around ${new Date(Number(claimableEpoch) * 1000).toISOString()}.`,
    });
  }
  if (blockers.length) return { steps: [], blockers };

  return {
    blockers: [],
    steps: [
      {
        kind: "evm",
        label: `Claim ${params.year}-${params.month}-${params.day}`,
        to: VAULT_ADDRESS,
        data: encodeFunctionData({
          abi: upshiftVaultAbi,
          functionName: "claim",
          args: [
            BigInt(params.year),
            BigInt(params.month),
            BigInt(params.day),
            params.account,
          ],
        }),
      },
    ],
  };
}

export function printPlan(plan: Plan) {
  if (plan.blockers.length) {
    console.log("Blockers:");
    for (const b of plan.blockers) console.log(`  [${b.code}] ${b.message}`);
  }
  if (!plan.steps.length) return;
  console.log("Steps:");
  for (const step of plan.steps) {
    if (step.kind === "evm") {
      console.log(`  - ${step.label}`);
      console.log(`    to:   ${step.to}`);
      console.log(`    data: ${(step.data as Hex).slice(0, 74)}…`);
    }
  }
}
