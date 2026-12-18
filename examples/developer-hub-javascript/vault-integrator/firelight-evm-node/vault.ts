/**
 * Firelight vault helpers (EVM / Node) — planDeposit / planWithdraw / planClaim.
 *
 * Placeholders are filled by the Dev Hub Vault Integrator.
 * Resolve MasterAccountController via the Flare Contract Registry; never hardcode it.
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
import { firelightVaultAbi } from "../shared/abis.ts";
import type { Plan } from "../shared/types.ts";

export const VAULT_ADDRESS = "__VAULT_ADDRESS__" as Address;
export const VAULT_ID = Number("__VAULT_ID__");

export const publicClient = createPublicClient({
  chain: flare,
  transport: http(),
});

async function getAsset(): Promise<Address> {
  return publicClient.readContract({
    address: VAULT_ADDRESS,
    abi: firelightVaultAbi,
    functionName: "asset",
  });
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

/** Build approve + deposit steps (or blockers). */
export async function planDeposit(params: {
  account: Address;
  amountFxrp: string;
}): Promise<Plan> {
  const asset = await getAsset();
  const amount = parseUnits(params.amountFxrp, await getTokenDecimals(asset));
  const [balance, maxDeposit, allowance] = await Promise.all([
    publicClient.readContract({
      address: asset,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [params.account],
    }),
    publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: firelightVaultAbi,
      functionName: "maxDeposit",
      args: [params.account],
    }),
    publicClient.readContract({
      address: asset,
      abi: erc20Abi,
      functionName: "allowance",
      args: [params.account, VAULT_ADDRESS],
    }),
  ]);

  const blockers: Plan["blockers"] = [];
  if (balance < amount) {
    blockers.push({
      code: "INSUFFICIENT_BALANCE",
      message: `Need ${params.amountFxrp} FXRP; wallet has less.`,
    });
  }
  if (amount > maxDeposit) {
    blockers.push({
      code: "ABOVE_MAX_DEPOSIT",
      message: `Amount exceeds maxDeposit (${maxDeposit}).`,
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
      abi: firelightVaultAbi,
      functionName: "deposit",
      args: [amount, params.account],
    }),
  });
  return { steps, blockers };
}

/**
 * Queue a redeem.
 * Shares burn immediately. The FXRP is recorded on period currentPeriod() + 1.
 * claimWithdraw pays after that period ends.
 */
export async function planWithdraw(params: {
  account: Address;
  shares: string;
}): Promise<Plan> {
  const shareAmount = parseUnits(
    params.shares,
    await getTokenDecimals(VAULT_ADDRESS),
  );
  const balance = await publicClient.readContract({
    address: VAULT_ADDRESS,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [params.account],
  });

  const blockers: Plan["blockers"] = [];
  if (balance < shareAmount) {
    blockers.push({
      code: "INSUFFICIENT_BALANCE",
      message: `Need ${params.shares} stXRP shares; wallet has less.`,
    });
  }
  if (blockers.length) return { steps: [], blockers };

  return {
    blockers: [],
    steps: [
      {
        kind: "evm",
        label: "Redeem shares (queue withdrawal)",
        to: VAULT_ADDRESS,
        data: encodeFunctionData({
          abi: firelightVaultAbi,
          functionName: "redeem",
          args: [shareAmount, params.account, params.account],
        }),
      },
    ],
  };
}

/** Claim FXRP after the period recorded on the withdrawal has ended. */
export async function planClaim(params: {
  account: Address;
  period: bigint;
}): Promise<Plan> {
  const [periodEnd, withdrawals, claimed, currentPeriod, periodCfg] =
    await Promise.all([
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "currentPeriodEnd",
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "withdrawalsOf",
        args: [params.period, params.account],
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "isWithdrawClaimed",
        args: [params.period, params.account],
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "currentPeriod",
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "currentPeriodConfiguration",
      }),
    ]);

  const blockers: Plan["blockers"] = [];
  if (withdrawals === 0n || claimed) {
    blockers.push({
      code: "INSUFFICIENT_BALANCE",
      message: `No claimable withdrawal for period ${params.period}.`,
    });
  }
  // claimWithdraw reverts while period >= currentPeriod().
  // withdraw/redeem store the request at currentPeriod + 1, so a new
  // request pays at the end of that next period.
  if (params.period >= currentPeriod) {
    const duration = BigInt(periodCfg.duration);
    const claimableAt = periodEnd + (params.period - currentPeriod) * duration;
    blockers.push({
      code: "NOT_CLAIMABLE_YET",
      message: `Period ${params.period} can be claimed after ${new Date(Number(claimableAt) * 1000).toISOString()}.`,
    });
  }
  if (blockers.length) return { steps: [], blockers };

  return {
    blockers: [],
    steps: [
      {
        kind: "evm",
        label: `Claim withdraw (period ${params.period})`,
        to: VAULT_ADDRESS,
        data: encodeFunctionData({
          abi: firelightVaultAbi,
          functionName: "claimWithdraw",
          args: [params.period],
        }),
      },
    ],
  };
}

/** Pretty-print a plan (unsigned). */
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
