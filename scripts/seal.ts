/**
 * pnpm seal --topic "BTC on 1 Jan 2027" --text "BTC closes above 150k" --in 7d
 *
 * Makes a random salt, computes the commitment on your computer and seals only
 * the hash on chain. The text and salt stay in .calledit-secrets.json until you reveal.
 */
import { randomBytes } from "node:crypto";
import { decodeEventLog, toHex } from "viem";
import { abi, args, clients, commitment, contractAddress, loadSecrets, parseDuration, run, saveSecrets } from "./lib.js";

run(async () => {
  const a = args();
  if (!a.topic || !a.text) throw new Error('Usage: pnpm seal --topic "..." --text "..." --in 7d   (or --at 2027-01-01T00:00:00Z)');
  const unlockAt = a.at ? Math.floor(Date.parse(a.at) / 1000) : Math.floor(Date.now() / 1000) + parseDuration(a.in ?? "1d");
  if (!Number.isFinite(unlockAt)) throw new Error(`Cannot read date "${a.at}"`);

  const { account, publicClient, walletClient } = clients();
  const address = contractAddress();
  const contractAbi = abi();
  // --salt lets the web app's "Make your own call" helper pick the salt in the browser,
  // so the commitment shown there is exactly the one sealed here.
  if (a.salt && !/^0x[0-9a-fA-F]{64}$/.test(a.salt)) throw new Error("--salt must be 0x followed by 64 hex characters");
  const salt = (a.salt as `0x${string}` | undefined) ?? toHex(randomBytes(32));
  const c = commitment(account.address, a.text, salt);
  if (a.commitment && a.commitment.toLowerCase() !== c.toLowerCase()) {
    throw new Error(`Commitment mismatch: the web helper computed ${a.commitment} but this account (${account.address}) gives ${c}. Use the same 0x address in the helper as in .env.`);
  }

  console.log(`Sealing "${a.topic}" until ${new Date(unlockAt * 1000).toISOString()}`);
  console.log(`commitment ${c}`);
  const hash = await walletClient.writeContract({
    address,
    abi: contractAbi,
    functionName: "seal",
    args: [c, BigInt(unlockAt), a.topic],
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`seal reverted: ${hash}`);

  let id = "?";
  for (const log of receipt.logs) {
    try {
      const ev = decodeEventLog({ abi: contractAbi, data: log.data, topics: log.topics });
      if (ev.eventName === "Sealed") id = String((ev.args as unknown as { id: bigint }).id);
    } catch {
      /* not ours */
    }
  }
  saveSecrets([...loadSecrets(), { id, topic: a.topic, text: a.text, salt, unlockAt: String(unlockAt), sealTx: hash }]);
  console.log(`\n✔ Sealed prediction #${id}\n  tx ${hash}\n  text and salt saved in .calledit-secrets.json (keep it, never commit it)`);
});
