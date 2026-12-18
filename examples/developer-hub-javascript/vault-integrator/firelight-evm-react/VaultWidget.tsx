/**
 * Minimal Firelight vault widget (EVM).
 * Plans deposit / redeem / claim; the host app signs and sends the steps.
 * No wallet connect on the docs site — run this in StackBlitz or your app.
 */

import { useState } from "react";
import {
  planDeposit,
  planWithdraw,
  planClaim,
  VAULT_ADDRESS,
  VAULT_ID,
} from "./vault.ts";
import type { Plan } from "../shared/types.ts";

type Props = {
  /** Connected EVM account. */
  account: `0x${string}`;
  /** Optional: send each EVM step (approve, deposit, …). */
  sendStep?: (
    step: Extract<Plan["steps"][number], { kind: "evm" }>,
  ) => Promise<void>;
};

export function VaultWidget({ account, sendStep }: Props) {
  const [amount, setAmount] = useState("1");
  const [shares, setShares] = useState("1");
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
      if (sendStep && next.blockers.length === 0) {
        for (const step of next.steps) {
          if (step.kind === "evm") await sendStep(step);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ fontFamily: "system-ui", maxWidth: 480 }}>
      <h2>Firelight vault #{VAULT_ID}</h2>
      <p style={{ fontSize: 12, wordBreak: "break-all" }}>{VAULT_ADDRESS}</p>
      <p style={{ fontSize: 13 }}>
        Withdrawals record on period <code>currentPeriod() + 1</code>. After
        that period ends, use Claim.
      </p>

      <label>
        Deposit FXRP{" "}
        <input value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <button
        disabled={busy}
        onClick={() => run(() => planDeposit({ account, amountFxrp: amount }))}
      >
        Plan deposit
      </button>

      <label>
        Redeem shares{" "}
        <input value={shares} onChange={(e) => setShares(e.target.value)} />
      </label>
      <button
        disabled={busy}
        onClick={() => run(() => planWithdraw({ account, shares }))}
      >
        Plan redeem
      </button>

      <label>
        Claim period{" "}
        <input value={period} onChange={(e) => setPeriod(e.target.value)} />
      </label>
      <button
        disabled={busy}
        onClick={() =>
          run(() => planClaim({ account, period: BigInt(period || "0") }))
        }
      >
        Plan claim
      </button>

      {error && <pre style={{ color: "crimson" }}>{error}</pre>}
      {plan && (
        <pre style={{ background: "#111", color: "#eee", padding: 12 }}>
          {JSON.stringify(
            {
              blockers: plan.blockers,
              steps: plan.steps.map((s) =>
                s.kind === "evm"
                  ? { kind: s.kind, label: s.label, to: s.to, data: s.data }
                  : s,
              ),
            },
            null,
            2,
          )}
        </pre>
      )}
    </div>
  );
}

export default VaultWidget;
