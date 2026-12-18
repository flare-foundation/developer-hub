/** Minimal ABIs used by vault-integrator plan helpers. */

export const firelightVaultAbi = [
  {
    type: "function",
    name: "asset",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "deposit",
    stateMutability: "nonpayable",
    inputs: [
      { name: "assets", type: "uint256" },
      { name: "receiver", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "redeem",
    stateMutability: "nonpayable",
    inputs: [
      { name: "shares", type: "uint256" },
      { name: "receiver", type: "address" },
      { name: "owner", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "claimWithdraw",
    stateMutability: "nonpayable",
    inputs: [{ name: "period", type: "uint256" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "maxDeposit",
    stateMutability: "view",
    inputs: [{ name: "receiver", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "currentPeriod",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "currentPeriodEnd",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "withdrawalsOf",
    stateMutability: "view",
    inputs: [
      { name: "period", type: "uint256" },
      { name: "account", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "isWithdrawClaimed",
    stateMutability: "view",
    inputs: [
      { name: "period", type: "uint256" },
      { name: "account", type: "address" },
    ],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "totalAssets",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "convertToAssets",
    stateMutability: "view",
    inputs: [{ name: "shares", type: "uint256" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "symbol",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "string" }],
  },
  {
    type: "function",
    name: "name",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "string" }],
  },
  {
    type: "function",
    name: "currentPeriodConfiguration",
    stateMutability: "view",
    inputs: [],
    outputs: [
      {
        type: "tuple",
        components: [
          { name: "epoch", type: "uint48" },
          { name: "duration", type: "uint48" },
          { name: "startingPeriod", type: "uint256" },
        ],
      },
    ],
  },
] as const;

export const upshiftVaultAbi = [
  {
    type: "function",
    name: "asset",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "lpTokenAddress",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "deposit",
    stateMutability: "nonpayable",
    inputs: [
      { name: "assetIn", type: "address" },
      { name: "amountIn", type: "uint256" },
      { name: "receiverAddr", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "instantRedeem",
    stateMutability: "nonpayable",
    inputs: [
      { name: "shares", type: "uint256" },
      { name: "receiverAddr", type: "address" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "requestRedeem",
    stateMutability: "nonpayable",
    inputs: [
      { name: "shares", type: "uint256" },
      { name: "receiverAddr", type: "address" },
    ],
    outputs: [
      { name: "claimableEpoch", type: "uint256" },
      { name: "year", type: "uint256" },
      { name: "month", type: "uint256" },
      { name: "day", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "claim",
    stateMutability: "nonpayable",
    inputs: [
      { name: "year", type: "uint256" },
      { name: "month", type: "uint256" },
      { name: "day", type: "uint256" },
      { name: "receiverAddr", type: "address" },
    ],
    outputs: [{ type: "uint256" }, { type: "uint256" }],
  },
  {
    type: "function",
    name: "getTotalAssets",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "getSharePrice",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "lagDuration",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "instantRedemptionFee",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "depositCap",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "maxDepositAmount",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "depositsPaused",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "withdrawalsPaused",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "getWithdrawalEpoch",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "year", type: "uint256" },
      { name: "month", type: "uint256" },
      { name: "day", type: "uint256" },
      { name: "claimableEpoch", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "previewDeposit",
    stateMutability: "view",
    inputs: [
      { name: "assetIn", type: "address" },
      { name: "amountIn", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }, { type: "uint256" }],
  },
  {
    type: "function",
    name: "previewRedemption",
    stateMutability: "view",
    inputs: [
      { name: "shares", type: "uint256" },
      { name: "isInstant", type: "bool" },
    ],
    outputs: [
      { name: "assetsAmount", type: "uint256" },
      { name: "assetsAfterFee", type: "uint256" },
    ],
  },
] as const;

/** FAsset token (FXRP): points to its AssetManager. */
export const fAssetAbi = [
  {
    type: "function",
    name: "assetManager",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
] as const;

/** AssetManager direct-minting address and fees (Smart Accounts XRPL path). */
export const directMintingAbi = [
  {
    type: "function",
    name: "directMintingPaymentAddress",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "string" }],
  },
  {
    type: "function",
    name: "getDirectMintingFeeBIPS",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "getDirectMintingMinimumFeeUBA",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "getDirectMintingExecutorFeeUBA",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
] as const;

export const registryAbi = [
  {
    type: "function",
    name: "getContractAddressByName",
    stateMutability: "view",
    inputs: [{ name: "name", type: "string" }],
    outputs: [{ type: "address" }],
  },
] as const;

export const masterAccountControllerAbi = [
  {
    type: "function",
    name: "getVaults",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "_vaultIds", type: "uint256[]" },
      { name: "_vaultAddresses", type: "address[]" },
      { name: "_vaultTypes", type: "uint8[]" },
    ],
  },
  {
    type: "function",
    name: "getPersonalAccount",
    stateMutability: "view",
    inputs: [{ name: "_xrplOwner", type: "string" }],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "getNonce",
    stateMutability: "view",
    inputs: [{ name: "_personalAccount", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
] as const;

export const ftsoV2Abi = [
  {
    type: "function",
    name: "getFeedsById",
    stateMutability: "view",
    inputs: [{ name: "feedIds", type: "bytes21[]" }],
    outputs: [
      { name: "_feedValues", type: "uint256[]" },
      { name: "_decimals", type: "int8[]" },
      { name: "_timestamp", type: "uint64" },
    ],
  },
] as const;
