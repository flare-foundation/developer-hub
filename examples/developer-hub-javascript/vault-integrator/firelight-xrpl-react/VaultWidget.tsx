/**
 * Firelight vault widget (XRPL / Xaman).
 * Plans XRPL Payments to the FAssets direct-minting address; the host signs
 * them with Xaman or xrpl.js. Never set DestinationTag.
 */

import { useState } from "react";
import type { Address } from "viem";
import {
  planDeposit,
  planWithdraw,
  planClaim,
  waitForNonce,
  VAULT_ADDRESS,
  VAULT_ID,
} from "./vault.ts";
import type { Plan, XrplStep } from "../shared/types.ts";

type Props = {
  /** MasterAccountController address, e.g. from a wagmi registry hook. */
  masterAccountController?: Address;
  /** Sign and submit one XRPL Payment (Xaman, xrpl.js, ...). */
  sendPayment?: (step: XrplStep) => Promise<void>;
};

export function VaultWidget({ masterAccountController, sendPayment }: Props) {
  const [xrplAddress, setXrplAddress] = useState("");
  const [amount, setAmount] = useState("1");
  const [period, setPeriod] = useState("0");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(builder: () => Promise<Plan>) {
    setBusy(true);
    setError(null);
    try {
      const next = await builder();
      setPlan(next);
      if (sendPayment && next.blockers.length === 0) {
        for (const step of next.steps) {
          if (step.kind !== "xrpl") continue;
          await sendPayment(step);
          // The next step spends the next nonce: wait for this one to run.
          await waitForNonce(
            step.personalAccount,
            BigInt(step.nonce),
            masterAccountController,
          );
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ fontFamily: "system-ui", maxWidth: 520 }}>
      <h2>Firelight vault #{VAULT_ID} (XRPL)</h2>
      <p style={{ fontSize: 12, wordBreak: "break-all" }}>{VAULT_ADDRESS}</p>
      <p style={{ fontSize: 13 }}>
        Each step is an XRPL Payment to the FAssets direct-minting address with
        a memo your personal account runs on Flare. Send the steps in order. Do{" "}
        <strong>not</strong> set a destination tag. Shares land in your personal
        account.
      </p>

      <label>
        XRPL address{" "}
        <input
          value={xrplAddress}
          placeholder="r..."
          onChange={(e) => setXrplAddress(e.target.value.trim())}
        />
      </label>

      <label>
        Deposit FXRP{" "}
        <input value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <button
        disabled={busy || !xrplAddress}
        onClick={() =>
          run(() =>
            planDeposit({
              xrplAddress,
              amountFxrp: amount,
              masterAccountController,
            }),
          )
        }
      >
        Plan deposit
      </button>

      <label>
        Redeem shares{" "}
        <input value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <button
        disabled={busy || !xrplAddress}
        onClick={() =>
          run(() =>
            planWithdraw({
              xrplAddress,
              shares: amount,
              masterAccountController,
            }),
          )
        }
      >
        Plan redeem
      </button>

      <label>
        Claim period{" "}
        <input value={period} onChange={(e) => setPeriod(e.target.value)} />
      </label>
      <button
        disabled={busy || !xrplAddress}
        onClick={() =>
          run(() =>
            planClaim({
              xrplAddress,
              period: BigInt(period || "0"),
              masterAccountController,
            }),
          )
        }
      >
        Plan claim
      </button>

      {error && <pre style={{ color: "crimson" }}>{error}</pre>}
      {plan && (
        <pre style={{ background: "#111", color: "#eee", padding: 12 }}>
          {JSON.stringify(plan, null, 2)}
        </pre>
      )}
    </div>
  );
}

export default VaultWidget;
