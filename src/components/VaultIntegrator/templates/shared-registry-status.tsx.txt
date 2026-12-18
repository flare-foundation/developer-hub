/**
 * Resolves MasterAccountController from the Flare Contract Registry with
 * wagmi hooks, then checks the vault is registered via getVaults().
 * Children render once the address is known, so it can be passed on.
 */

import type { ReactNode } from "react";
import type { Address } from "viem";
import { useReadIFlareContractRegistryGetContractAddressByName } from "@flarenetwork/flare-wagmi-periphery-package/contracts/flare/IFlareContractRegistry";
import { useReadIMasterAccountController } from "@flarenetwork/flare-wagmi-periphery-package/contracts/flare/IMasterAccountController";
import { VAULT_ADDRESS, VAULT_ID } from "../../firelight-evm-node/vault.ts";

/** Same address on every Flare network. */
const FLARE_CONTRACT_REGISTRY = "0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019";

type Props = {
  children?: (masterAccountController: Address) => ReactNode;
};

export function RegistryStatus({ children }: Props) {
  const {
    data: masterAccountController,
    isLoading: macLoading,
    error: macError,
  } = useReadIFlareContractRegistryGetContractAddressByName({
    address: FLARE_CONTRACT_REGISTRY,
    args: ["MasterAccountController"],
  });

  const {
    data: vaults,
    isLoading: vaultsLoading,
    error: vaultsError,
  } = useReadIMasterAccountController({
    address: masterAccountController,
    functionName: "getVaults",
    query: { enabled: Boolean(masterAccountController) },
  });

  const error = macError ?? vaultsError;
  if (error) {
    return (
      <p style={{ color: "crimson" }}>Registry read failed: {error.message}</p>
    );
  }
  if (macLoading || vaultsLoading || !masterAccountController || !vaults) {
    return <p>Resolving MasterAccountController…</p>;
  }

  const [ids, addresses] = vaults;
  const index = addresses.findIndex(
    (a) => a.toLowerCase() === VAULT_ADDRESS.toLowerCase(),
  );

  return (
    <>
      <div style={{ fontFamily: "system-ui", fontSize: 13, marginBottom: 16 }}>
        <div>
          MasterAccountController: <code>{masterAccountController}</code>
        </div>
        <div>
          {index >= 0
            ? `Vault #${ids[index]} is registered (${ids.length} vaults total).`
            : VAULT_ID === 0
              ? "This vault is not in getVaults()."
              : `Vault #${VAULT_ID} is not in getVaults().`}
        </div>
      </div>
      {children?.(masterAccountController)}
    </>
  );
}

export default RegistryStatus;
