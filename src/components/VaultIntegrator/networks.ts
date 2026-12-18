import type { NetworkId } from "./types";

/** Flare Contract Registry — identical on every Flare network. */
export const FLARE_CONTRACT_REGISTRY =
  "0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019" as const;

/** Explorer base URLs for stats links. Chain RPC/id come from `viem/chains`. */
export const NETWORKS: Record<
  NetworkId,
  {
    label: string;
    explorer: string;
  }
> = {
  flare: {
    label: "Flare Mainnet",
    explorer: "https://flare-explorer.flare.network",
  },
};

/** XRP/USD FTSO feed id (category 1 + "XRP/USD"). */
export const XRP_USD_FEED_ID =
  "0x015852502f55534400000000000000000000000000" as const;
