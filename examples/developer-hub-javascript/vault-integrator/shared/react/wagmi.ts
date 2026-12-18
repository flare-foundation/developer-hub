import { createConfig, http } from "wagmi";
import { flare } from "viem/chains";

export const config = createConfig({
  chains: [flare],
  transports: {
    [flare.id]: http(),
  },
});
