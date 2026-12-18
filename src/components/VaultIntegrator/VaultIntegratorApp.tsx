import React, { useEffect, useMemo, useState } from "react";
import Link from "@docusaurus/Link";
import CodeBlock from "@theme/CodeBlock";
import CopyButton from "../CopyButton";
import { generateProject } from "./codegen";
import { downloadProject } from "./downloadProject";
import { fetchVaultStats, listVaults } from "./fetchVaults";
import { openInStackBlitz } from "./stackblitz";
import styles from "./styles.module.css";
import {
  vaultSelectLabel,
  type AbiSourceKind,
  type FrameworkKind,
  type NetworkId,
  type VaultListItem,
  type VaultStats,
  type WalletKind,
} from "./types";

function TimingValue({ timing }: { timing: string }): React.ReactNode {
  const marker = " ends ";
  const splitAt = timing.indexOf(marker);
  if (splitAt === -1) return timing;
  return (
    <>
      {timing.slice(0, splitAt)}
      <br />
      ends {timing.slice(splitAt + marker.length)}
    </>
  );
}

function withdrawalNote(
  typeName: VaultListItem["typeName"],
  timing: string | undefined,
): React.ReactNode {
  if (typeName === "firelight") {
    return (
      <>
        Firelight: <code>withdraw</code> and <code>redeem</code> functions
        record the request on period <code>currentPeriod + 1</code>. The{" "}
        <code>claimWithdraw(period)</code> function pays after that period ends
        (the rest of the current period plus one full period).{" "}
        {timing ?? (
          <>
            Read <code>currentPeriod</code> and <code>nextPeriodEnd</code> on
            the vault.
          </>
        )}
      </>
    );
  }
  const lag = timing ?? "onchain";
  return (
    <>
      Upshift: the <code>instantRedeem</code> function pays{" "}
      <code>instantRedemptionFee</code> amount, or <code>requestRedeem</code>{" "}
      returns a a claim date after <code>lagDuration</code> ({lag}). Then the
      <code>claim(year, month, day, receiver)</code> function claims the shares.
      Approving the LP token is required before <code>redeem</code>.
    </>
  );
}

const NETWORK: NetworkId = "flare";

export default function VaultIntegratorApp(): React.JSX.Element {
  const [wallet, setWallet] = useState<WalletKind>("evm");
  const [framework, setFramework] = useState<FrameworkKind>("node");
  const [abis, setAbis] = useState<AbiSourceKind>("periphery");
  const [vaults, setVaults] = useState<VaultListItem[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);
  const [stats, setStats] = useState<VaultStats | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingStats, setLoadingStats] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState(0);
  const [stackBlitzBusy, setStackBlitzBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingList(true);
    setError(null);
    listVaults(NETWORK)
      .then((items) => {
        if (cancelled) return;
        setVaults(items);
        setSelectedAddress((prev) =>
          prev &&
          items.some((v) => v.address.toLowerCase() === prev.toLowerCase())
            ? prev
            : (items[0]?.address ?? null),
        );
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
        setVaults([]);
        setSelectedAddress(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = useMemo(
    () =>
      vaults.find(
        (v) => v.address.toLowerCase() === selectedAddress?.toLowerCase(),
      ) ?? null,
    [vaults, selectedAddress],
  );

  useEffect(() => {
    if (!selected) {
      setStats(null);
      return;
    }
    let cancelled = false;
    setLoadingStats(true);
    fetchVaultStats(NETWORK, selected)
      .then((s) => {
        if (!cancelled) setStats(s);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoadingStats(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const project = useMemo(() => {
    if (!selected) return null;
    return generateProject({
      network: NETWORK,
      vault: selected,
      wallet,
      framework,
      abis,
    });
  }, [selected, wallet, framework, abis]);

  useEffect(() => {
    setActiveFile(0);
  }, [project?.title]);

  const displayFiles =
    project?.files.filter(
      (f) =>
        f.path === "vault.ts" ||
        f.path === "VaultWidget.tsx" ||
        f.path === "main.ts" ||
        f.path === "main.tsx" ||
        f.path === "RegistryStatus.tsx" ||
        f.path === "wagmi.ts" ||
        f.path === "shared/registry.ts",
    ) ?? [];

  async function handleStackBlitz() {
    if (!project) return;
    setStackBlitzBusy(true);
    try {
      await openInStackBlitz(project);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setStackBlitzBusy(false);
    }
  }

  return (
    <div className={styles.root} data-markdown-ignore>
      <div className={styles.toolbar}>
        <div className={styles.field}>
          <label htmlFor="vi-vault">Vault</label>
          <select
            id="vi-vault"
            value={selectedAddress ?? ""}
            disabled={loadingList || !vaults.length}
            onChange={(e) => setSelectedAddress(e.target.value)}
          >
            {vaults.map((v) => (
              <option key={v.address} value={v.address}>
                {vaultSelectLabel(v)}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor="vi-wallet">Wallet</label>
          <select
            id="vi-wallet"
            value={wallet}
            onChange={(e) => setWallet(e.target.value as WalletKind)}
          >
            <option value="evm">EVM (browser / injected)</option>
            <option value="xrpl">XRPL (Xaman / xrpl.js)</option>
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor="vi-framework">Framework</label>
          <select
            id="vi-framework"
            value={framework}
            onChange={(e) => setFramework(e.target.value as FrameworkKind)}
          >
            <option value="node">Node script</option>
            <option value="react">React</option>
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor="vi-abis">Contract ABIs</label>
          <select
            id="vi-abis"
            value={abis}
            onChange={(e) => setAbis(e.target.value as AbiSourceKind)}
          >
            <option value="periphery">Flare periphery package</option>
            <option value="minimal">Minimal inline ABIs</option>
          </select>
        </div>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Type</span>
          <span className={styles.statValue}>
            {stats?.typeName ?? (loadingStats ? "…" : "—")}
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Share token</span>
          <span className={styles.statValue}>{stats?.shareToken ?? "—"}</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Total assets</span>
          <span className={styles.statValue}>
            {stats ? (
              <>
                {Number(stats.totalAssetsFxrp).toLocaleString(undefined, {
                  maximumFractionDigits: 2,
                })}{" "}
                FXRP
                {stats.totalAssetsUsd ? (
                  <>
                    <br />
                    {stats.totalAssetsUsd}
                  </>
                ) : null}
              </>
            ) : (
              "—"
            )}
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Share price</span>
          <span className={styles.statValue}>
            {stats ? `${stats.sharePrice} FXRP` : "—"}
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Withdrawal</span>
          <span className={styles.statValue}>
            {stats?.timing ? <TimingValue timing={stats.timing} /> : "—"}
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Address</span>
          <span className={styles.statValue}>
            {stats ? (
              <Link href={stats.explorerUrl} target="_blank" rel="noreferrer">
                {stats.address.slice(0, 10)}…{stats.address.slice(-6)}
              </Link>
            ) : (
              "—"
            )}
          </span>
        </div>
      </div>

      {selected && (
        <p className={styles.note}>
          {withdrawalNote(selected.typeName, stats?.timing)}
        </p>
      )}

      {project && (
        <>
          <div className={styles.installRow}>
            <div className={styles.installBar}>
              <pre className={styles.install}>
                <code>{project.install}</code>
              </pre>
              <CopyButton
                textToCopy={project.install}
                defaultLabel="Copy install command"
                copiedLabel="Copied install command"
                successMessage="Install command copied."
              />
            </div>
            <div className={styles.actions}>
              <button type="button" onClick={() => downloadProject(project)}>
                Download zip
              </button>
              <button
                type="button"
                className={styles.primary}
                disabled={stackBlitzBusy}
                onClick={() => void handleStackBlitz()}
              >
                {stackBlitzBusy ? "Opening…" : "Open in StackBlitz"}
              </button>
            </div>
          </div>

          <div className={styles.tabs}>
            {displayFiles.map((f, i) => (
              <button
                key={f.path}
                type="button"
                className={
                  i === activeFile
                    ? `${styles.tab} ${styles.tabActive}`
                    : styles.tab
                }
                onClick={() => setActiveFile(i)}
              >
                {f.path}
              </button>
            ))}
          </div>
          <div className={styles.codeWrap}>
            {displayFiles[activeFile] && (
              <CodeBlock
                language={displayFiles[activeFile].language}
                title={displayFiles[activeFile].path}
              >
                {displayFiles[activeFile].code}
              </CodeBlock>
            )}
          </div>
        </>
      )}

      <p className={styles.status}>
        {loadingList ? (
          "Loading vaults from MasterAccountController.getVaults()…"
        ) : loadingStats ? (
          "Refreshing onchain stats (cached ~60s)…"
        ) : (
          <>
            Live reads via <Link href="https://viem.sh">viem</Link>
            {" · "}
            ABIs from{" "}
            <Link href="https://www.npmjs.com/package/@flarenetwork/flare-wagmi-periphery-package">
              @flarenetwork/flare-wagmi-periphery-package
            </Link>
            {" · "}
            addresses from the{" "}
            <Link href="/network/guides/flare-contracts-registry">
              Flare Contract Registry
            </Link>
            .
          </>
        )}
      </p>
    </div>
  );
}
