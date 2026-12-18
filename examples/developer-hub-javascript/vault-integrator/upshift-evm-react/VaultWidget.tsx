/**
 * Minimal Upshift vault widget (EVM).
 * Supports instant redeem and delayed requestRedeem → Claim.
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
  account: `0x${string}`;
  sendStep?: (
    step: Extract<Plan["steps"][number], { kind: "evm" }>,
  ) => Promise<void>;
};

export function VaultWidget({ account, sendStep }: Props) {
  const [amount, setAmount] = useState("1");
  const [shares, setShares] = useState("1");
  const [mode, setMode] = useState<"instant" | "delayed">("delayed");
  const [year, setYear] = useState(String(new Date().getUTCFullYear()));
  const [month, setMonth] = useState(String(new Date().getUTCMonth() + 1));
  const [day, setDay] = useState(String(new Date().getUTCDate()));
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimDate, setClaimDate] = useState<string | null>(null);

  async function run(builder: () => Promise<Plan>) {
    setBusy(true);
    setError(null);
    try {
      const next = await builder();
      setPlan(next);
      if (
        mode === "delayed" &&
        next.steps.some((s) => s.label.includes("Request"))
      ) {
        // requestRedeem returns (claimableEpoch, year, month, day) onchain;
        // surface a Claim affordance once the user has a date.
        setClaimDate(`${year}-${month}-${day}`);
      }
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
      <h2>Upshift vault #{VAULT_ID}</h2>
      <p style={{ fontSize: 12, wordBreak: "break-all" }}>{VAULT_ADDRESS}</p>
      <p style={{ fontSize: 13 }}>
        Instant redeem pays <code>instantRedemptionFee()</code>. Delayed redeem
        waits <code>lagDuration()</code>, then Claim on the returned date.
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

      <fieldset>
        <legend>Withdraw</legend>
        <label>
          <input
            type="radio"
            checked={mode === "delayed"}
            onChange={() => setMode("delayed")}
          />{" "}
          Delayed
        </label>
        <label>
          <input
            type="radio"
            checked={mode === "instant"}
            onChange={() => setMode("instant")}
          />{" "}
          Instant
        </label>
        <label>
          Shares{" "}
          <input value={shares} onChange={(e) => setShares(e.target.value)} />
        </label>
        <button
          disabled={busy}
          onClick={() => run(() => planWithdraw({ account, shares, mode }))}
        >
          Plan withdraw
        </button>
      </fieldset>

      {(claimDate || mode === "delayed") && (
        <fieldset>
          <legend>Claim {claimDate ? `(${claimDate})` : ""}</legend>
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
            disabled={busy}
            onClick={() =>
              run(() =>
                planClaim({
                  account,
                  year: Number(year),
                  month: Number(month),
                  day: Number(day),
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
