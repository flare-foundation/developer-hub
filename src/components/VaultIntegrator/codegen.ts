import type {
  AbiSourceKind,
  FrameworkKind,
  NetworkId,
  VaultListItem,
  VaultTypeName,
  WalletKind,
} from "./types";
import { NETWORKS } from "./networks";

// Template sources are mirrored from examples/developer-hub-javascript/vault-integrator/
// as .txt so TypeScript does not try to typecheck webpack raw-loader paths.
import firelightEvmVault from "!!raw-loader!./templates/firelight-evm-vault.ts.txt";
import firelightEvmMain from "!!raw-loader!./templates/firelight-evm-main.ts.txt";
import firelightEvmWidget from "!!raw-loader!./templates/firelight-evm-widget.tsx.txt";
import upshiftEvmVault from "!!raw-loader!./templates/upshift-evm-vault.ts.txt";
import upshiftEvmMain from "!!raw-loader!./templates/upshift-evm-main.ts.txt";
import upshiftEvmWidget from "!!raw-loader!./templates/upshift-evm-widget.tsx.txt";
import firelightXrplVault from "!!raw-loader!./templates/firelight-xrpl-vault.ts.txt";
import firelightXrplMain from "!!raw-loader!./templates/firelight-xrpl-main.ts.txt";
import firelightXrplWidget from "!!raw-loader!./templates/firelight-xrpl-widget.tsx.txt";
import upshiftXrplVault from "!!raw-loader!./templates/upshift-xrpl-vault.ts.txt";
import upshiftXrplMain from "!!raw-loader!./templates/upshift-xrpl-main.ts.txt";
import upshiftXrplWidget from "!!raw-loader!./templates/upshift-xrpl-widget.tsx.txt";
import sharedTypes from "!!raw-loader!./templates/shared-types.ts.txt";
import sharedAbis from "!!raw-loader!./templates/shared-abis.ts.txt";
import sharedEncode from "!!raw-loader!./templates/shared-encode.ts.txt";
import sharedRegistry from "!!raw-loader!./templates/shared-registry.ts.txt";
import sharedWagmi from "!!raw-loader!./templates/shared-wagmi.ts.txt";
import sharedRegistryStatus from "!!raw-loader!./templates/shared-registry-status.tsx.txt";

const PERIPHERY_PKG = "@flarenetwork/flare-wagmi-periphery-package";
const PERIPHERY_VERSION = "^3.9.0";

/**
 * StackBlitz WebContainers drop registry sockets when npm fans out too wide.
 * The periphery package depends on @layerzerolabs/lz-evm-protocol-v2, whose
 * peers are hardhat-deploy and OpenZeppelin. npm installs those peers by
 * default, and hardhat-deploy pulls ethers v5 and bn.js — the request that
 * hangs. legacy-peer-deps skips that tree. The sample only needs the ABI
 * exports. Retries cover the packages that remain.
 */
const STACKBLITZ_NPMRC = `legacy-peer-deps=true
fetch-retries=5
fetch-retry-factor=2
fetch-retry-mintimeout=10000
fetch-retry-maxtimeout=60000
maxsockets=3
`;

/** wagmi peers the periphery ABI modules import. Not auto-installed once peers are ignored. */
const WAGMI_PEERS = {
  react: "^19.0.0",
  "@tanstack/react-query": "^5.0.0",
} as const;

export type GeneratedFile = {
  path: string;
  language: string;
  code: string;
};

export type GeneratedProject = {
  install: string;
  files: GeneratedFile[];
  title: string;
};

function fill(template: string, vars: Record<string, string>): string {
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.split(key).join(value),
    template,
  );
}

function varsFor(
  network: NetworkId,
  vault: VaultListItem,
): Record<string, string> {
  const cfg = NETWORKS[network];
  return {
    __VAULT_ADDRESS__: vault.address,
    __VAULT_ID__: String(vault.vaultId),
    __EXPLORER_URL__: cfg.explorer,
  };
}

function pickVault(
  typeName: VaultTypeName,
  wallet: WalletKind,
): { vault: string; main: string; widget: string } {
  if (typeName === "firelight" && wallet === "evm") {
    return {
      vault: firelightEvmVault,
      main: firelightEvmMain,
      widget: firelightEvmWidget,
    };
  }
  if (typeName === "firelight" && wallet === "xrpl") {
    return {
      vault: firelightXrplVault,
      main: firelightXrplMain,
      widget: firelightXrplWidget,
    };
  }
  if (typeName === "upshift" && wallet === "evm") {
    return {
      vault: upshiftEvmVault,
      main: upshiftEvmMain,
      widget: upshiftEvmWidget,
    };
  }
  return {
    vault: upshiftXrplVault,
    main: upshiftXrplMain,
    widget: upshiftXrplWidget,
  };
}

/** Rewrite relative shared imports for a flat StackBlitz / download layout. */
function rewriteImports(code: string): string {
  return code
    .replaceAll('from "../shared/abis.ts"', 'from "./shared/abis.ts"')
    .replaceAll('from "../shared/types.ts"', 'from "./shared/types.ts"')
    .replaceAll(
      'from "../shared/encodeInstruction.ts"',
      'from "./shared/encodeInstruction.ts"',
    )
    .replaceAll('from "../shared/registry.ts"', 'from "./shared/registry.ts"')
    .replaceAll('from "../firelight-evm-node/vault.ts"', 'from "./vault.ts"')
    .replaceAll('from "../upshift-evm-node/vault.ts"', 'from "./vault.ts"')
    .replaceAll('from "../firelight-xrpl-node/vault.ts"', 'from "./vault.ts"')
    .replaceAll('from "../upshift-xrpl-node/vault.ts"', 'from "./vault.ts"');
}

/**
 * When "periphery" is selected, pull registry + MasterAccountController ABIs
 * from @flarenetwork/flare-wagmi-periphery-package. Vault ABIs stay local.
 */
function applyAbiSource(code: string, abis: AbiSourceKind): string {
  if (abis === "minimal") return code;

  let out = code;

  out = out.replace(
    /import \{([^}]+)\} from "((?:\.\.\/|\.\/)shared\/abis\.ts)";/gs,
    (_match, body: string, fromPath: string) => {
      const names = body
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean);
      const local = names.filter(
        (n) => n !== "registryAbi" && n !== "masterAccountControllerAbi",
      );
      const needsRegistry = names.includes("registryAbi");
      const needsMac = names.includes("masterAccountControllerAbi");
      if (!needsRegistry && !needsMac) {
        return `import { ${names.join(", ")} } from "${fromPath}";`;
      }
      const parts: string[] = [];
      if (local.length > 0) {
        parts.push(
          local.length === 1
            ? `import { ${local[0]} } from "${fromPath}";`
            : `import {\n  ${local.join(",\n  ")},\n} from "${fromPath}";`,
        );
      }
      if (needsMac) {
        parts.push(
          `import { iMasterAccountControllerAbi } from "${PERIPHERY_PKG}/contracts/flare/IMasterAccountController";`,
        );
      }
      return parts.join("\n");
    },
  );

  out = out.replaceAll(
    "masterAccountControllerAbi",
    "iMasterAccountControllerAbi",
  );

  // Resolve MAC via shared/registry.ts (periphery package ABI).
  if (out.includes("async function resolveMasterAccountController")) {
    out = out.replace(
      /\/\*\* Flare Contract Registry — same on every Flare network\. \*\/\nexport const FLARE_CONTRACT_REGISTRY =\n {2}"0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019" as Address;\n\n/,
      "",
    );
    out = out.replace(
      /export const FLARE_CONTRACT_REGISTRY =\n {2}"0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019" as Address;\n\n/,
      "",
    );
    out = out.replace(
      /async function resolveMasterAccountController\(\): Promise<Address> \{\n {2}return publicClient\.readContract\(\{\n {4}address: FLARE_CONTRACT_REGISTRY,\n {4}abi: registryAbi,\n {4}functionName: "getContractAddressByName",\n {4}args: \["MasterAccountController"\],\n {2}\}\);\n\}/,
      `async function resolveMasterAccountController(): Promise<Address> {
  return getMasterAccountControllerAddress(publicClient);
}`,
    );
    if (
      out.includes("getMasterAccountControllerAddress(publicClient)") &&
      !out.includes('from "./shared/registry.ts"') &&
      !out.includes('from "../shared/registry.ts"')
    ) {
      const viemImport = /from "viem";\n/;
      if (viemImport.test(out)) {
        out = out.replace(
          viemImport,
          `from "viem";\nimport { getMasterAccountControllerAddress } from "./shared/registry.ts";\n`,
        );
      } else {
        out = `import { getMasterAccountControllerAddress } from "./shared/registry.ts";\n${out}`;
      }
    }
  }

  return out;
}

/** Drop registry / MAC / FTSO stubs from shared/abis when using the periphery package. */
function slimSharedAbis(abisSource: string, abis: AbiSourceKind): string {
  if (abis === "minimal") return abisSource;
  return abisSource
    .replace(/\nexport const registryAbi = \[[\s\S]*?\] as const;\n/, "\n")
    .replace(
      /\nexport const masterAccountControllerAbi = \[[\s\S]*?\] as const;\n/,
      "\n",
    )
    .replace(/\nexport const ftsoV2Abi = \[[\s\S]*?\] as const;\n/, "\n");
}

/**
 * React + periphery: RegistryStatus resolves MasterAccountController with a
 * wagmi hook and passes it in, so drop the viem registry fallback.
 */
function requireHookResolvedMac(code: string): string {
  return code
    .replace(
      /(\/\*\* Flare Contract Registry[^\n]*\*\/\n)?export const FLARE_CONTRACT_REGISTRY =\n {2}"0x[0-9a-fA-F]{40}" as Address;\n\n/,
      "",
    )
    .replace(
      /async function resolveMasterAccountController\(\): Promise<Address> \{[\s\S]*?\n\}\n\n/,
      "",
    )
    .replace(/\n {2}registryAbi,\n/, "\n")
    .replace(
      /const mac =\s*masterAccountController \?\? \(await resolveMasterAccountController\(\)\);/g,
      "const mac = masterAccountController;",
    )
    .replaceAll(
      "masterAccountController?: Address",
      "masterAccountController: Address",
    );
}

export function generateProject(params: {
  network: NetworkId;
  vault: VaultListItem;
  wallet: WalletKind;
  framework: FrameworkKind;
  abis: AbiSourceKind;
}): GeneratedProject {
  const { network, vault, wallet, framework, abis } = params;
  const v = varsFor(network, vault);
  const picked = pickVault(vault.typeName, wallet);
  const hookMac =
    framework === "react" && abis === "periphery" && wallet === "xrpl";
  const macTransform = (code: string) =>
    hookMac ? requireHookResolvedMac(code) : code;

  const vaultCode = rewriteImports(
    applyAbiSource(macTransform(fill(picked.vault, v)), abis),
  );
  const mainCode = rewriteImports(applyAbiSource(fill(picked.main, v), abis));
  const widgetCode = rewriteImports(
    applyAbiSource(macTransform(fill(picked.widget, v)), abis),
  );
  const abisCode = slimSharedAbis(sharedAbis, abis);

  const title = `${vault.typeName}-${wallet}-${framework}-${abis}-vault-${vault.vaultId}`;

  const peripheryDep =
    abis === "periphery" ? { [PERIPHERY_PKG]: PERIPHERY_VERSION } : {};

  const sharedFiles: GeneratedFile[] = [
    {
      path: "shared/types.ts",
      language: "typescript",
      code: sharedTypes,
    },
    { path: "shared/abis.ts", language: "typescript", code: abisCode },
    ...(wallet === "xrpl"
      ? [
          {
            path: "shared/encodeInstruction.ts",
            language: "typescript",
            code: sharedEncode,
          },
        ]
      : []),
    ...(abis === "periphery" && wallet === "xrpl" && !hookMac
      ? [
          {
            path: "shared/registry.ts",
            language: "typescript",
            code: rewriteImports(sharedRegistry),
          },
        ]
      : []),
  ];

  if (framework === "node") {
    const deps = [
      "viem",
      "tsx",
      "typescript",
      ...(abis === "periphery" ? [PERIPHERY_PKG] : []),
    ].join(" ");
    return {
      title,
      install: `npm install ${deps}`,
      files: [
        { path: "vault.ts", language: "typescript", code: vaultCode },
        { path: "main.ts", language: "typescript", code: mainCode },
        ...sharedFiles,
        {
          path: "package.json",
          language: "json",
          code: JSON.stringify(
            {
              name: title,
              private: true,
              type: "module",
              scripts: { start: "tsx main.ts" },
              dependencies: {
                viem: "^2.21.0",
                ...peripheryDep,
                // XRPL samples import periphery ABI modules, which load wagmi.
                ...(abis === "periphery" && wallet === "xrpl"
                  ? WAGMI_PEERS
                  : {}),
              },
              devDependencies: { tsx: "^4.19.0", typescript: "^5.6.0" },
              // Periphery depends on typescript 7, which downloads a native
              // binary per platform. Pin the compiler this project already runs.
              ...(abis === "periphery"
                ? { overrides: { typescript: "^5.6.0" } }
                : {}),
            },
            null,
            2,
          ),
        },
        {
          path: ".npmrc",
          language: "text",
          code: STACKBLITZ_NPMRC,
        },
      ],
    };
  }

  // React
  const useWagmi = abis === "periphery";
  const widgetJsx =
    wallet === "xrpl" ? "<VaultWidget />" : "<VaultWidget account={account} />";
  const accountConst =
    wallet === "xrpl"
      ? ""
      : `\nconst account = "0x0000000000000000000000000000000000000001" as const;\n`;

  const appTsx = useWagmi
    ? `import { createRoot } from "react-dom/client";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { config } from "./wagmi";
import RegistryStatus from "./RegistryStatus";
import VaultWidget from "./VaultWidget";

const queryClient = new QueryClient();
${accountConst}
createRoot(document.getElementById("root")!).render(
  <WagmiProvider config={config}>
    <QueryClientProvider client={queryClient}>
      ${
        wallet === "xrpl"
          ? `<RegistryStatus>
        {(masterAccountController) => (
          <VaultWidget masterAccountController={masterAccountController} />
        )}
      </RegistryStatus>`
          : `<RegistryStatus />
      ${widgetJsx}`
      }
    </QueryClientProvider>
  </WagmiProvider>,
);
`
    : `import { createRoot } from "react-dom/client";
import VaultWidget from "./VaultWidget";
${accountConst}
createRoot(document.getElementById("root")!).render(${widgetJsx});
`;

  const wagmiFiles: GeneratedFile[] = useWagmi
    ? [
        {
          path: "RegistryStatus.tsx",
          language: "tsx",
          code: sharedRegistryStatus.replace(
            /from "(?:\.\.\/)+[a-z-]+\/vault\.ts"/,
            'from "./vault"',
          ),
        },
        { path: "wagmi.ts", language: "typescript", code: sharedWagmi },
      ]
    : [];

  const indexHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;

  return {
    title,
    install:
      abis === "periphery"
        ? `npm install && npm run dev  # includes ${PERIPHERY_PKG} + wagmi`
        : "npm install && npm run dev",
    files: [
      { path: "vault.ts", language: "typescript", code: vaultCode },
      {
        path: "VaultWidget.tsx",
        language: "tsx",
        code: widgetCode
          .replace('from "./vault.ts"', 'from "./vault"')
          .replace('from "../shared/types.ts"', 'from "./shared/types"'),
      },
      ...wagmiFiles,
      ...sharedFiles,
      { path: "main.tsx", language: "tsx", code: appTsx },
      { path: "index.html", language: "html", code: indexHtml },
      {
        path: "package.json",
        language: "json",
        code: JSON.stringify(
          {
            name: title,
            private: true,
            type: "module",
            scripts: {
              dev: "vite",
              build: "vite build",
            },
            dependencies: {
              react: "^19.0.0",
              "react-dom": "^19.0.0",
              viem: "^2.21.0",
              ...peripheryDep,
              ...(useWagmi
                ? { wagmi: "^3.7.0", "@tanstack/react-query": "^5.0.0" }
                : {}),
            },
            devDependencies: {
              "@types/react": "^19.0.0",
              "@types/react-dom": "^19.0.0",
              "@vitejs/plugin-react": "^4.3.0",
              typescript: "^5.6.0",
              vite: "^6.0.0",
            },
            ...(abis === "periphery"
              ? { overrides: { typescript: "^5.6.0" } }
              : {}),
          },
          null,
          2,
        ),
      },
      {
        path: ".npmrc",
        language: "text",
        code: STACKBLITZ_NPMRC,
      },
      {
        path: "vite.config.ts",
        language: "typescript",
        code: `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
});
`,
      },
      {
        path: "tsconfig.json",
        language: "json",
        code: JSON.stringify(
          {
            compilerOptions: {
              target: "ES2022",
              module: "ESNext",
              moduleResolution: "bundler",
              jsx: "react-jsx",
              allowImportingTsExtensions: true,
              noEmit: true,
              strict: true,
              skipLibCheck: true,
            },
            include: ["src/**/*.ts", "src/**/*.tsx", "vite.config.ts"],
          },
          null,
          2,
        ),
      },
    ],
  };
}
