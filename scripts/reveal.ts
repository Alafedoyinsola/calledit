/**
 * pnpm reveal --id 3      reveal one prediction
 * pnpm reveal             reveal every saved prediction whose time has come
 */
import { abi, args, clients, contractAddress, loadSecrets, run } from "./lib.js";

run(async () => {
  const a = args();
  const now = Math.floor(Date.now() / 1000);
  const { publicClient, walletClient } = clients();
  const address = contractAddress();
  const contractAbi = abi();

  const due = loadSecrets().filter((s) => (a.id ? s.id === a.id : Number(s.unlockAt) <= now));
  if (due.length === 0) {
    console.log(a.id ? `No saved secret for #${a.id}.` : "Nothing to reveal yet.");
    return;
  }
  for (const s of due) {
    const p = (await publicClient.readContract({ address, abi: contractAbi, functionName: "get", args: [BigInt(s.id)] })) as {
      revealedAt: bigint;
      unlockAt: bigint;
    };
    if (p.revealedAt !== 0n) {
      console.log(`#${s.id} already revealed.`);
      continue;
    }
    if (Number(p.unlockAt) > now) {
      console.log(`#${s.id} unlocks ${new Date(Number(p.unlockAt) * 1000).toISOString()}, not yet.`);
      continue;
    }
    const hash = await walletClient.writeContract({
      address,
      abi: contractAbi,
      functionName: "reveal",
      args: [BigInt(s.id), s.text, s.salt],
    });
    const r = await publicClient.waitForTransactionReceipt({ hash });
    console.log(`${r.status === "success" ? "✔" : "✖"} #${s.id} "${s.text}"  tx ${hash}`);
  }
});
