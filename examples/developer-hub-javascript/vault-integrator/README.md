# Vault integrator templates

Plan-pattern helpers for FXRP Firelight and Upshift vaults.

## Layout

- `shared/` — ABIs, plan types, XRPL instruction encoding
- `shared/react/` — wagmi config and `RegistryStatus`, which uses the `@flarenetwork/flare-wagmi-periphery-package` hooks (React samples with the periphery option)
- `*-evm-node/` / `*-xrpl-node/` — Node scripts (`vault.ts` + `main.ts`)
- `*-evm-react/` / `*-xrpl-react/` — React widgets
- `list-vaults.ts` — `npx tsx list-vaults.ts` (Flare Mainnet)

Placeholders in templates: `__VAULT_ADDRESS__`, `__VAULT_ID__`.
Chain id and RPC come from `flare` in `viem/chains` (`createPublicClient({ chain: flare, transport: http() })`).

The Dev Hub `<VaultIntegrator />` mirrors these sources into `src/components/VaultIntegrator/templates/*.txt` for webpack `raw-loader` (TypeScript cannot resolve `!!raw-loader!…/*.ts` paths). After editing an example template, re-copy into that folder.
