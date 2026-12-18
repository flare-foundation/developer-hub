/**
 * Encode a Flare Smart Accounts memo-field custom instruction (opcode 0xFF).
 *
 * The XRPL Payment goes to the FAssets direct-minting (Core Vault) address.
 * Its memo carries a PackedUserOperation that the user's personal account
 * runs on Flare once the payment mints FXRP.
 *
 * Layout:
 *   byte 0     = 0xFF (memo-field custom instruction)
 *   byte 1     = walletId (usually 0)
 *   bytes 2-9  = executorFeeUBA (uint64 big-endian, paid in FXRP)
 *   bytes 10+  = ABI-encoded PackedUserOperation (EIP-4337 v0.7)
 *
 * MasterAccountController checks three PackedUserOperation fields:
 * `sender` (the personal account), `nonce` (its current nonce) and
 * `callData` (`executeUserOp(calls)`). An empty `signature` means no expiry.
 * Same layout as MemoFieldUserOpCustomInstruction in
 * @flarenetwork/smart-accounts-encoder.
 *
 * Never set an XRPL DestinationTag on these payments.
 */

import {
  concatHex,
  encodeAbiParameters,
  encodeFunctionData,
  numberToHex,
  parseUnits,
  size,
  type Address,
  type Hex,
} from "viem";

/** One call the personal account makes. */
export type Call = {
  target: Address;
  value: bigint;
  data: Hex;
};

/** XRPL caps the memo field at 1024 bytes. */
export const MAX_MEMO_BYTES = 1024;

const MEMO_FIELD_USER_OP = 0xff;

const executeUserOpAbi = [
  {
    type: "function",
    name: "executeUserOp",
    stateMutability: "payable",
    inputs: [
      {
        name: "_calls",
        type: "tuple[]",
        components: [
          { name: "target", type: "address" },
          { name: "value", type: "uint256" },
          { name: "data", type: "bytes" },
        ],
      },
    ],
    outputs: [],
  },
] as const;

const PACKED_USER_OPERATION = {
  type: "tuple",
  components: [
    { name: "sender", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "initCode", type: "bytes" },
    { name: "callData", type: "bytes" },
    { name: "accountGasLimits", type: "bytes32" },
    { name: "preVerificationGas", type: "uint256" },
    { name: "gasFees", type: "bytes32" },
    { name: "paymasterAndData", type: "bytes" },
    { name: "signature", type: "bytes" },
  ],
} as const;

const ZERO_BYTES32 = `0x${"00".repeat(32)}` as Hex;

/** Encode `calls` as a 0xFF memo for `sender` at `nonce`. */
export function encodeUserOpMemo(params: {
  calls: Call[];
  sender: Address;
  nonce: bigint;
  walletId?: number;
  executorFeeUBA?: bigint;
}): Hex {
  const walletId = params.walletId ?? 0;
  if (walletId < 0 || walletId > 255) throw new Error("walletId out of range");
  const executorFeeUBA = params.executorFeeUBA ?? 0n;

  const callData = encodeFunctionData({
    abi: executeUserOpAbi,
    functionName: "executeUserOp",
    args: [params.calls],
  });

  const packedUserOperation = encodeAbiParameters(
    [PACKED_USER_OPERATION],
    [
      {
        sender: params.sender,
        nonce: params.nonce,
        initCode: "0x",
        callData,
        accountGasLimits: ZERO_BYTES32,
        preVerificationGas: 0n,
        gasFees: ZERO_BYTES32,
        paymasterAndData: "0x",
        signature: "0x",
      },
    ],
  );

  const memo = concatHex([
    numberToHex(MEMO_FIELD_USER_OP, { size: 1 }),
    numberToHex(walletId, { size: 1 }),
    numberToHex(executorFeeUBA, { size: 8 }),
    packedUserOperation,
  ]);
  if (size(memo) > MAX_MEMO_BYTES) {
    throw new Error(
      `Memo is ${size(memo)} bytes; XRPL allows ${MAX_MEMO_BYTES}. Split the calls.`,
    );
  }
  return memo;
}

/** MemoData for XRPL Payment (no 0x prefix, uppercase). */
export function toMemoData(memo: Hex): string {
  return memo.slice(2).toUpperCase();
}

/** Convert a human FXRP amount to UBA using the asset token's `decimals()`. */
export function fxrpToUba(amount: string | number, decimals: number): bigint {
  return parseUnits(String(amount), decimals);
}
