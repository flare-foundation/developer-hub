import React, { type JSX } from "react";
import BrowserOnly from "@docusaurus/BrowserOnly";

/**
 * Interactive FXRP vault integrator.
 * Browser-only: onchain reads and StackBlitz must not run during SSR.
 */
export default function VaultIntegrator(): JSX.Element {
  return (
    <BrowserOnly
      fallback={
        <div data-markdown-ignore>
          <p>
            Loading vault integrator… (requires JavaScript for live onchain
            stats)
          </p>
        </div>
      }
    >
      {() => {
        // Lazy require keeps viem / StackBlitz out of the SSR path.
        const App =
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          require("./VaultIntegratorApp").default as React.ComponentType;
        return <App />;
      }}
    </BrowserOnly>
  );
}
