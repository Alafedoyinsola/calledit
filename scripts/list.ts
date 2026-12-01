/** pnpm ledger   show the latest predictions straight from the chain */
import { createPublicClient, http } from "viem";
import { abi, contractAddress, qorechainTestnet, run } from "./lib.js";

type P = { author: string; unlockAt: bigint; revealedAt: bigint; witnesses: number; topic: string; text: string };

run(async () => {
  const client = createPublicClient({ chain: qorechainTestnet, transport: http() });
  const address = contractAddress();
  const [page, ids] = (await client.readContract({ address, abi: abi(), functionName: "latest", args: [0n, 20n] })) as [P[], bigint[]];
  console.log(`CalledIt at ${address}: ${page.length} most recent\n`);
  const now = BigInt(Math.floor(Date.now() / 1000));
  page.forEach((p, i) => {
    const state = p.revealedAt ? `REVEALED  "${p.text}"` : p.unlockAt > now ? `SEALED until ${new Date(Number(p.unlockAt) * 1000).toISOString()}` : "UNLOCKED, not revealed";
    console.log(`#${ids[i]}  ${p.topic}\n     ${state}\n     by ${p.author}  ·  ${p.witnesses} witness(es)\n`);
  });
});
