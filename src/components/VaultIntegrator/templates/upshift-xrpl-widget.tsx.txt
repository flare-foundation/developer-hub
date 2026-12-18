/**
 * Upshift vault widget (XRPL / Xaman).
 * Plans XRPL Payments to the FAssets direct-minting address; the host signs
 * them with Xaman or xrpl.js. Delayed redeem → Claim on YYYYMMDD.
 * Never set DestinationTag.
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
  const [year, setYear] = useState(String(new Date().getUTCFullYear()));
  const [month, setMonth] = useState(String(new Date().getUTCMonth() + 1));
  const [day, setDay] = useState(String(new Date().getUTCDate()));
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showClaim, setShowClaim] = useState(false);

  async function run(builder: () => Promise<Plan>, after?: () => void) {
    setBusy(true);
    setError(null);
    try {
      const next = await builder();
      setPlan(next);
      after?.();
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
      <h2>Upshift vault #{VAULT_ID} (XRPL)</h2>
      <p style={{ fontSize: 12, wordBreak: "break-all" }}>{VAULT_ADDRESS}</p>
      <p style={{ fontSize: 13 }}>
        Each step is an XRPL Payment to the FAssets direct-minting address with
        a memo your personal account runs on Flare. Send the steps in order.
        Request redeem, wait the vault lag, then Claim with the YYYYMMDD date.
        Do <strong>not</strong> set a destination tag.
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
        Request redeem (shares){" "}
        <input value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <button
        disabled={busy || !xrplAddress}
        onClick={() =>
          run(
            () =>
              planWithdraw({
                xrplAddress,
                sharesFxrp: amount,
                masterAccountController,
              }),
            () => setShowClaim(true),
          )
        }
      >
        Plan request redeem
      </button>

      {showClaim && (
        <fieldset>
          <legend>Claim</legend>
          <label>
            Y <input value={year} onChange={(e) => setYear(e.target.value)} />
          </label>
          <label>
            M <input value={month} onChange={(e) => setMonth(e.target.value)} />
          </label>
          <label>
            D <input value={day} onChange={(e) => setDay(e.target.value)} />
          </label>
          <button
            disabled={busy || !xrplAddress}
            onClick={() =>
              run(() =>
                planClaim({
                  xrplAddress,
                  year: Number(year),
                  month: Number(month),
                  day: Number(day),
                  masterAccountController,
                }),
              )
            }
          >
            Claim
          </button>
        </fieldset>
      )}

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
