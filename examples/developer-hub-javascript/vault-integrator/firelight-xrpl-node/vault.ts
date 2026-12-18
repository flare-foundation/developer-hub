/**
 * Firelight vault helpers (XRPL / Smart Accounts) — planDeposit / planWithdraw / planClaim.
 *
 * Each step is an XRPL Payment to the FAssets direct-minting (Core Vault) address.
 * Its memo is a 0xFF memo-field custom instruction: a PackedUserOperation the
 * user's personal account runs on Flare once the payment mints FXRP.
 *   Deposit:  approve FXRP (if needed), then mint FXRP and deposit it.
 *             stXRP shares go to the personal account.
 *   Withdraw: redeem shares; the FXRP is queued for period currentPeriod() + 1.
 *   Claim:    claimWithdraw(period) after that period ends.
 * An approve and a vault call do not fit in one 1024-byte memo, so they are two
 * payments. Send the second after waitForNonce() resolves for the first.
 * Amount = FXRP to mint (0 when fees only) + direct-minting fee + executor fee.
 * Never set a DestinationTag.
 */

import {
  erc20Abi,
  createPublicClient,
  encodeFunctionData,
  http,
  type Address,
} from "viem";
import { flare } from "viem/chains";
import {
  directMintingAbi,
  fAssetAbi,
  firelightVaultAbi,
  masterAccountControllerAbi,
  registryAbi,
} from "../shared/abis.ts";
import {
  encodeUserOpMemo,
  fxrpToUba,
  toMemoData,
  type Call,
} from "../shared/encodeInstruction.ts";
import type { Plan, XrplStep } from "../shared/types.ts";

export const VAULT_ADDRESS = "__VAULT_ADDRESS__" as Address;
export const VAULT_ID = Number("__VAULT_ID__");

/** Flare Contract Registry — same on every Flare network. */
export const FLARE_CONTRACT_REGISTRY =
  "0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019" as Address;

export const publicClient = createPublicClient({
  chain: flare,
  transport: http(),
});

async function resolveMasterAccountController(): Promise<Address> {
  return publicClient.readContract({
    address: FLARE_CONTRACT_REGISTRY,
    abi: registryAbi,
    functionName: "getContractAddressByName",
    args: ["MasterAccountController"],
  });
}

async function getMasterAccountController(
  masterAccountController?: Address,
): Promise<Address> {
  const mac =
    masterAccountController ?? (await resolveMasterAccountController());
  return mac;
}

/** Personal account that holds vault shares for an XRPL address. */
export async function getPersonalAccount(
  xrplAddress: string,
  masterAccountController?: Address,
): Promise<Address> {
  return publicClient.readContract({
    address: await getMasterAccountController(masterAccountController),
    abi: masterAccountControllerAbi,
    functionName: "getPersonalAccount",
    args: [xrplAddress],
  });
}

async function getAsset(): Promise<Address> {
  return publicClient.readContract({
    address: VAULT_ADDRESS,
    abi: firelightVaultAbi,
    functionName: "asset",
  });
}

export async function getAssetDecimals(): Promise<number> {
  return Number(
    await publicClient.readContract({
      address: await getAsset(),
      abi: erc20Abi,
      functionName: "decimals",
    }),
  );
}

/** Next user-operation nonce of a personal account. */
export async function getNonce(
  personalAccount: Address,
  masterAccountController?: Address,
): Promise<bigint> {
  return publicClient.readContract({
    address: await getMasterAccountController(masterAccountController),
    abi: masterAccountControllerAbi,
    functionName: "getNonce",
    args: [personalAccount],
  });
}

/**
 * Wait until the user operation with `nonce` has run (the account nonce moved
 * past it). Send a plan's next XRPL payment only after this resolves.
 */
export async function waitForNonce(
  personalAccount: Address,
  nonce: bigint,
  masterAccountController?: Address,
  pollMs = 5_000,
): Promise<void> {
  while ((await getNonce(personalAccount, masterAccountController)) <= nonce) {
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}

type DirectMinting = {
  destination: string;
  feeBips: bigint;
  minimumFeeUba: bigint;
  executorFeeUba: bigint;
};

/** Direct-minting address and fees, read from the FXRP AssetManager. */
async function getDirectMinting(): Promise<DirectMinting> {
  const assetManager = await publicClient.readContract({
    address: await getAsset(),
    abi: fAssetAbi,
    functionName: "assetManager",
  });
  const [destination, feeBips, minimumFeeUba, executorFeeUba] =
    await Promise.all([
      publicClient.readContract({
        address: assetManager,
        abi: directMintingAbi,
        functionName: "directMintingPaymentAddress",
      }),
      publicClient.readContract({
        address: assetManager,
        abi: directMintingAbi,
        functionName: "getDirectMintingFeeBIPS",
      }),
      publicClient.readContract({
        address: assetManager,
        abi: directMintingAbi,
        functionName: "getDirectMintingMinimumFeeUBA",
      }),
      publicClient.readContract({
        address: assetManager,
        abi: directMintingAbi,
        functionName: "getDirectMintingExecutorFeeUBA",
      }),
    ]);
  return { destination, feeBips, minimumFeeUba, executorFeeUba };
}

/**
 * One XRPL payment carrying one user operation. Amount in drops: FXRP to mint
 * (UBA and drops both have 6 decimals) plus the minting and executor fees.
 */
function xrplStep(
  dm: DirectMinting,
  params: {
    label: string;
    personalAccount: Address;
    nonce: bigint;
    calls: Call[];
    /** FXRP the payment mints to the personal account (0 for fees only). */
    mintUba: bigint;
    walletId?: number;
  },
): XrplStep {
  const proportionalFeeUba = (params.mintUba * dm.feeBips) / 10_000n;
  const mintingFeeUba =
    proportionalFeeUba > dm.minimumFeeUba
      ? proportionalFeeUba
      : dm.minimumFeeUba;
  const amountDrops = params.mintUba + mintingFeeUba + dm.executorFeeUba;
  const memo = encodeUserOpMemo({
    calls: params.calls,
    sender: params.personalAccount,
    nonce: params.nonce,
    walletId: params.walletId,
  });
  return {
    kind: "xrpl",
    label: params.label,
    destination: dm.destination,
    amountDrops: amountDrops.toString(),
    memoHex: toMemoData(memo),
    personalAccount: params.personalAccount,
    nonce: params.nonce.toString(),
  };
}

/**
 * Steps that approve `spender` for `amount` of `token` (only when the
 * allowance is short) and then run `calls`, minting `mintUba` FXRP with them.
 * An approve plus a vault call does not fit in one 1024-byte XRPL memo.
 */
async function approveThen(params: {
  personalAccount: Address;
  token: Address;
  amount: bigint;
  label: string;
  calls: Call[];
  mintUba: bigint;
  walletId?: number;
  masterAccountController?: Address;
}): Promise<XrplStep[]> {
  const [dm, nonce, allowance] = await Promise.all([
    getDirectMinting(),
    getNonce(params.personalAccount, params.masterAccountController),
    publicClient.readContract({
      address: params.token,
      abi: erc20Abi,
      functionName: "allowance",
      args: [params.personalAccount, VAULT_ADDRESS],
    }),
  ]);
  const steps: XrplStep[] = [];
  if (allowance < params.amount) {
    steps.push(
      xrplStep(dm, {
        label: "Approve the vault (fees only)",
        personalAccount: params.personalAccount,
        nonce,
        calls: [
          {
            target: params.token,
            value: 0n,
            data: encodeFunctionData({
              abi: erc20Abi,
              functionName: "approve",
              args: [VAULT_ADDRESS, params.amount],
            }),
          },
        ],
        mintUba: 0n,
        walletId: params.walletId,
      }),
    );
  }
  steps.push(
    xrplStep(dm, {
      label: steps.length
        ? `${params.label} (send after the approve has run)`
        : params.label,
      personalAccount: params.personalAccount,
      nonce: nonce + BigInt(steps.length),
      calls: params.calls,
      mintUba: params.mintUba,
      walletId: params.walletId,
    }),
  );
  return steps;
}

/** One fees-only step that runs `calls`. */
async function callStep(params: {
  personalAccount: Address;
  label: string;
  calls: Call[];
  walletId?: number;
  masterAccountController?: Address;
}): Promise<XrplStep[]> {
  const [dm, nonce] = await Promise.all([
    getDirectMinting(),
    getNonce(params.personalAccount, params.masterAccountController),
  ]);
  return [
    xrplStep(dm, {
      label: params.label,
      personalAccount: params.personalAccount,
      nonce,
      calls: params.calls,
      mintUba: 0n,
      walletId: params.walletId,
    }),
  ];
}

export async function planDeposit(params: {
  xrplAddress: string;
  amountFxrp: string;
  walletId?: number;
  masterAccountController?: Address;
}): Promise<Plan> {
  const asset = await getAsset();
  const amount = fxrpToUba(params.amountFxrp, await getAssetDecimals());
  const personalAccount = await getPersonalAccount(
    params.xrplAddress,
    params.masterAccountController,
  );
  const maxDeposit = await publicClient.readContract({
    address: VAULT_ADDRESS,
    abi: firelightVaultAbi,
    functionName: "maxDeposit",
    args: [personalAccount],
  });
  if (amount > maxDeposit) {
    return {
      steps: [],
      blockers: [
        {
          code: "ABOVE_MAX_DEPOSIT",
          message: `The vault accepts at most ${maxDeposit} UBA from this account.`,
        },
      ],
    };
  }

  // The deposit payment mints `amount` FXRP and deposits all of it, so a
  // failed deposit also undoes the mint.
  const steps = await approveThen({
    personalAccount,
    token: asset,
    amount,
    label: `Mint and deposit ${params.amountFxrp} FXRP into Firelight vault ${VAULT_ID}`,
    calls: [
      {
        target: VAULT_ADDRESS,
        value: 0n,
        data: encodeFunctionData({
          abi: firelightVaultAbi,
          functionName: "deposit",
          args: [amount, personalAccount],
        }),
      },
    ],
    mintUba: amount,
    walletId: params.walletId,
    masterAccountController: params.masterAccountController,
  });
  return { steps, blockers: [] };
}

/**
 * Queue a redeem. Shares burn immediately and the FXRP is recorded on period
 * currentPeriod() + 1. Claim it with planClaim after that period ends.
 */
export async function planWithdraw(params: {
  xrplAddress: string;
  shares: string;
  walletId?: number;
  masterAccountController?: Address;
}): Promise<Plan> {
  const personalAccount = await getPersonalAccount(
    params.xrplAddress,
    params.masterAccountController,
  );
  const [decimals, balance] = await Promise.all([
    publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: erc20Abi,
      functionName: "decimals",
    }),
    publicClient.readContract({
      address: VAULT_ADDRESS,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [personalAccount],
    }),
  ]);
  const shares = fxrpToUba(params.shares, Number(decimals));
  if (balance < shares) {
    return {
      steps: [],
      blockers: [
        {
          code: "INSUFFICIENT_BALANCE",
          message: `Need ${params.shares} stXRP shares; personal account ${personalAccount} has less.`,
        },
      ],
    };
  }

  const steps = await callStep({
    personalAccount,
    label: `Redeem ${params.shares} shares from Firelight vault ${VAULT_ID}`,
    calls: [
      {
        target: VAULT_ADDRESS,
        value: 0n,
        data: encodeFunctionData({
          abi: firelightVaultAbi,
          functionName: "redeem",
          args: [shares, personalAccount, personalAccount],
        }),
      },
    ],
    walletId: params.walletId,
    masterAccountController: params.masterAccountController,
  });
  return { steps, blockers: [] };
}

/** Claim FXRP after the period recorded on the withdrawal has ended. */
export async function planClaim(params: {
  xrplAddress: string;
  period: bigint;
  walletId?: number;
  masterAccountController?: Address;
}): Promise<Plan> {
  const personalAccount = await getPersonalAccount(
    params.xrplAddress,
    params.masterAccountController,
  );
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
        args: [params.period, personalAccount],
      }),
      publicClient.readContract({
        address: VAULT_ADDRESS,
        abi: firelightVaultAbi,
        functionName: "isWithdrawClaimed",
        args: [params.period, personalAccount],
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
  if (params.period >= currentPeriod) {
    const duration = BigInt(periodCfg.duration);
    const claimableAt = periodEnd + (params.period - currentPeriod) * duration;
    blockers.push({
      code: "NOT_CLAIMABLE_YET",
      message: `Period ${params.period} can be claimed after ${new Date(Number(claimableAt) * 1000).toISOString()}.`,
    });
  }
  if (blockers.length) return { steps: [], blockers };

  const steps = await callStep({
    personalAccount,
    label: `Claim Firelight withdraw (period ${params.period})`,
    calls: [
      {
        target: VAULT_ADDRESS,
        value: 0n,
        data: encodeFunctionData({
          abi: firelightVaultAbi,
          functionName: "claimWithdraw",
          args: [params.period],
        }),
      },
    ],
    walletId: params.walletId,
    masterAccountController: params.masterAccountController,
  });
  return { steps, blockers: [] };
}

export function printPlan(plan: Plan) {
  if (plan.blockers.length) {
    console.log("Blockers:");
    for (const b of plan.blockers) console.log(`  [${b.code}] ${b.message}`);
  }
  for (const step of plan.steps) {
    if (step.kind !== "xrpl") continue;
    console.log(`- ${step.label}`);
    console.log(`  Destination:      ${step.destination}`);
    console.log(`  Amount:           ${step.amountDrops} drops`);
    console.log(`  MemoData:         ${step.memoHex}`);
    console.log(
      `  Personal account: ${step.personalAccount} (nonce ${step.nonce})`,
    );
    console.log(`  DestinationTag:   DO NOT SET`);
  }
}
