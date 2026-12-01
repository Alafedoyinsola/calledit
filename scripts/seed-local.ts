/**
 * pnpm seed:local  - deploys CalledIt to a local `npx hardhat node` and fills it
 * with sample predictions, so the web page can be previewed without the testnet.
 * Uses Hardhat's public, well-known development accounts only.
 */
import { createPublicClient, createTestClient, createWalletClient, http, toHex, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { hardhat } from "viem/chains";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { commitment } from "./lib.js";

const KEYS: Hex[] = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9bdc4e2b1d5a3",
];
const { abi, bytecode } = JSON.parse(readFileSync("artifacts/contracts/CalledIt.sol/CalledIt.json", "utf8"));
const transport = http("http://127.0.0.1:8545");
const pub = createPublicClient({ chain: hardhat, transport });
const test = createTestClient({ chain: hardhat, transport, mode: "hardhat" });
const wallets = KEYS.map((k) => createWalletClient({ account: privateKeyToAccount(k), chain: hardhat, transport }));

for (const w of wallets) await test.setBalance({ address: w.account.address, value: 10n ** 21n });
const hash = await wallets[0].deployContract({ abi, bytecode });
const address = (await pub.waitForTransactionReceipt({ hash })).contractAddress!;
const now = async () => Number((await pub.getBlock()).timestamp);

const plan = [
  { w: 0, topic: "First post-quantum mainnet migration", text: "A top-10 chain announces an ML-DSA migration before 2027", lock: 600, reveal: true, witnesses: [1, 2] },
  { w: 1, topic: "Fest projects by deadline", text: "More than 350 projects are submitted to Build Before Q-Day", lock: 900, reveal: true, witnesses: [0] },
  { w: 2, topic: "Winner of the Protocol Builders bounty", text: "A watchtower-first rollup takes 1st place", lock: 30 * 86400, reveal: false, witnesses: [0, 1] },
  { w: 0, topic: "QOR price, 31 Dec 2026", text: "QOR ends the year above its fest-launch price", lock: 7 * 86400, reveal: false, witnesses: [2] },
  { w: 1, topic: "Next NIST PQC standard", text: "HQC is published as a final FIPS in 2027", lock: 1200, reveal: false, witnesses: [] },
  { w: 2, topic: "Q-Day itself", text: "No public break of 256-bit ECC before 2030", lock: 3 * 3600, reveal: false, witnesses: [0] },
];

const secrets: { id: number; text: string; salt: Hex; w: number }[] = [];
for (const [i, p] of plan.entries()) {
  const w = wallets[p.w];
  const salt = toHex(randomBytes(32));
  await pub.waitForTransactionReceipt({
    hash: await w.writeContract({ address, abi, functionName: "seal", args: [commitment(w.account.address, p.text, salt), BigInt((await now()) + p.lock), p.topic] }),
  });
  for (const x of p.witnesses) await pub.waitForTransactionReceipt({ hash: await wallets[x].writeContract({ address, abi, functionName: "witness", args: [BigInt(i)] }) });
  secrets.push({ id: i, text: p.text, salt, w: p.w });
}
// Jump 25 minutes: the short ones unlock; reveal two, leave one unrevealed.
await test.increaseTime({ seconds: 1500 });
await test.mine({ blocks: 1 });
for (const [i, p] of plan.entries()) {
  if (!p.reveal) continue;
  const s = secrets[i];
  await pub.waitForTransactionReceipt({ hash: await wallets[s.w].writeContract({ address, abi, functionName: "reveal", args: [BigInt(i), s.text, s.salt] }) });
}
console.log(address);
