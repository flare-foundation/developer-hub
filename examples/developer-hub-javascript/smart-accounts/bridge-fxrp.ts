import { erc20Abi, formatUnits, pad, parseUnits, type Address } from "viem";
import { EndpointId } from "@layerzerolabs/lz-definitions";
import { account, publicClient, walletClient } from "./utils/client";
import { abi as fxrpOftAbi } from "./abis/FXRPOFT";
import { getFxrpBalance, getFxrpDecimals } from "./utils/fassets";
import { getFxrpAddress } from "./utils/flare-contract-registry";
import type { SendParam } from "./types";

const CONFIG = {
  COSTON2_OFT_ADAPTER: "0xCd3d2127935Ae82Af54Fc31cCD9D3440dbF46639" as Address,
  COSTON2_COMPOSER: (process.env.COSTON2_COMPOSER ??
    "0xa10569DFb38FE7Be211aCe4E4A566Cea387023b0") as Address,
  SEPOLIA_EID: EndpointId.SEPOLIA_V2_TESTNET,
} as const;

async function approveSpender(
  fAssetAddress: Address,
  spender: Address,
  amount: bigint,
) {
  const { request } = await publicClient.simulateContract({
    account,
    address: fAssetAddress,
    abi: erc20Abi,
    functionName: "approve",
    args: [spender, amount],
  });
  const txHash = await walletClient.writeContract(request);
  await publicClient.waitForTransactionReceipt({ hash: txHash });
}

async function approveTokens(
  fAssetAddress: Address,
  amountToBridge: bigint,
  decimals: number,
) {
  const underlyingToken = await publicClient.readContract({
    address: CONFIG.COSTON2_OFT_ADAPTER,
    abi: fxrpOftAbi,
    functionName: "token",
  });
  console.log("\nOFT Adapter underlying token:", underlyingToken);
  console.log("Expected token:", fAssetAddress);
  console.log(
    "Match:",
    underlyingToken.toLowerCase() === fAssetAddress.toLowerCase(),
  );

  console.log(
    "\nApproving FTestXRP for OFT Adapter:",
    CONFIG.COSTON2_OFT_ADAPTER,
  );
  console.log("Amount:", formatUnits(amountToBridge, decimals), "FXRP");
  await approveSpender(
    fAssetAddress,
    CONFIG.COSTON2_OFT_ADAPTER,
    amountToBridge,
  );
  console.log("OFT Adapter approved");

  if (CONFIG.COSTON2_COMPOSER) {
    console.log("\nApproving FTestXRP for Composer:", CONFIG.COSTON2_COMPOSER);
    await approveSpender(
      fAssetAddress,
      CONFIG.COSTON2_COMPOSER,
      amountToBridge,
    );
    console.log("Composer approved");
  }
}

function buildSendParam(recipient: Address, amountToBridge: bigint): SendParam {
  return {
    dstEid: CONFIG.SEPOLIA_EID,
    to: pad(recipient, { size: 32 }),
    amountLD: amountToBridge,
    minAmountLD: amountToBridge,
    extraOptions: "0x",
    composeMsg: "0x",
    oftCmd: "0x",
  };
}

async function quoteFee(sendParam: SendParam) {
  const { nativeFee } = await publicClient.readContract({
    address: CONFIG.COSTON2_OFT_ADAPTER,
    abi: fxrpOftAbi,
    functionName: "quoteSend",
    args: [sendParam, false],
  });
  console.log("LayerZero Fee:", formatUnits(nativeFee, 18), "C2FLR");
  return nativeFee;
}

async function executeBridge(
  sendParam: SendParam,
  nativeFee: bigint,
  signerAddress: Address,
) {
  console.log("\nSending FXRP to Sepolia...");

  const { request } = await publicClient.simulateContract({
    account,
    address: CONFIG.COSTON2_OFT_ADAPTER,
    abi: fxrpOftAbi,
    functionName: "send",
    args: [sendParam, { nativeFee, lzTokenFee: 0n }, signerAddress],
    value: nativeFee,
  });

  const txHash = await walletClient.writeContract(request);
  const receipt = await publicClient.waitForTransactionReceipt({
    hash: txHash,
  });

  console.log("Transaction sent:", txHash);
  console.log("Confirmed in block:", receipt.blockNumber);
  console.log("\nTrack your transaction:");
  console.log(`https://testnet.layerzeroscan.com/tx/${txHash}`);
  console.log("\nIt may take a few minutes to arrive on Sepolia.");
}

async function main() {
  const bridgeAmount = process.env.BRIDGE_AMOUNT ?? "1";
  const signerAddress = account.address;
  const [fAssetAddress, decimals] = await Promise.all([
    getFxrpAddress(),
    getFxrpDecimals(),
  ]);
  const amountToBridge = parseUnits(bridgeAmount, decimals);

  console.log("Using account:", signerAddress);
  console.log("Token address:", fAssetAddress);
  console.log("Token decimals:", decimals);

  console.log("\nBridge Details:");
  console.log("From: Coston2");
  console.log("To: Sepolia");
  console.log("Amount:", formatUnits(amountToBridge, decimals), "FXRP");
  console.log("Recipient:", signerAddress);

  const balance = await getFxrpBalance(signerAddress);
  console.log("\nYour FTestXRP balance:", formatUnits(balance, decimals));
  if (balance < amountToBridge) {
    throw new Error("Insufficient FTestXRP balance");
  }

  await approveTokens(fAssetAddress, amountToBridge, decimals);

  const sendParam = buildSendParam(signerAddress, amountToBridge);
  const nativeFee = await quoteFee(sendParam);
  await executeBridge(sendParam, nativeFee, signerAddress);
}

void main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
