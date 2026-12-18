export type NetworkId = "flare";

export type WalletKind = "evm" | "xrpl";

export type FrameworkKind = "react" | "node";

/** Official typed ABIs vs slim inline ABIs in generated samples. */
export type AbiSourceKind = "periphery" | "minimal";

export type VaultTypeName = "firelight" | "upshift";

export type VaultListItem = {
  vaultId: number;
  address: `0x${string}`;
  vaultType: 1 | 2;
  typeName: VaultTypeName;
  /** Product name shown in the vault selector (e.g. Upshift pool title). */
  name: string | null;
  /** Strategist / operator label (e.g. Clearstar Labs, Monarq, Firelight). */
  operator: string | null;
};

/** Selector label: vault name (or operator fallback). No id, type, or address. */
export function vaultSelectLabel(v: VaultListItem): string {
  return v.name ?? v.operator ?? "Vault";
}

export type VaultStats = {
  vaultId: number;
  address: `0x${string}`;
  typeName: VaultTypeName;
  shareToken: string;
  shareTokenAddress: `0x${string}`;
  assetAddress: `0x${string}`;
  totalAssetsFxrp: string;
  totalAssetsUsd: string | null;
  sharePrice: string;
  withdrawalModel: string;
  timing: string;
  explorerUrl: string;
  xrpUsd: number | null;
};
