/**
 * Shared helpers for the CalledIt command-line tools.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  encodeAbiParameters,
  http,
  keccak256,
  type Abi,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

export const qorechainTestnet = defineChain({
  id: 9800,
  name: "QoreChain Testnet (diana)",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: ["https://evm-testnet.qore.host"] } },
  blockExplorers: { default: { name: "QoreChain Explorer", url: "https://explore.qore.network" } },
});

export const REST = "https://api-testnet.qore.host";
const DEPLOYED = "ignition/deployments/chain-9800/deployed_addresses.json";
const ARTIFACT = "artifacts/contracts/CalledIt.sol/CalledIt.json";
/** Where your text and salt are kept until you reveal. Never commit this file. */
export const SECRETS = ".calledit-secrets.json";

export type Secret = { id: string; topic: string; text: string; salt: Hex; unlockAt: string; sealTx: Hex };

export function abi(): Abi {
  if (!existsSync(ARTIFACT)) throw new Error("No build found. Run: pnpm build");
  return JSON.parse(readFileSync(ARTIFACT, "utf8")).abi;
}

export function contractAddress(): Address {
  const fromEnv = process.env.CALLEDIT_ADDRESS?.trim();
  if (fromEnv) return fromEnv as Address;
  if (!existsSync(DEPLOYED)) throw new Error("CalledIt is not deployed yet. Run: pnpm deploy:testnet");
  const addr = JSON.parse(readFileSync(DEPLOYED, "utf8"))["CalledItModule#CalledIt"];
  if (!addr) throw new Error(`No CalledItModule#CalledIt in ${DEPLOYED}`);
  return addr;
}

export function clients() {
  const key = process.env.PRIVATE_KEY?.trim() as Hex | undefined;
  if (!key || /^0x0+$/.test(key)) throw new Error("Set PRIVATE_KEY in .env first");
  const account = privateKeyToAccount(key);
  const transport = http(qorechainTestnet.rpcUrls.default.http[0]);
  return {
    account,
    publicClient: createPublicClient({ chain: qorechainTestnet, transport }),
    walletClient: createWalletClient({ account, chain: qorechainTestnet, transport }),
  };
}

export function commitment(author: Address, text: string, salt: Hex): Hex {
  return keccak256(encodeAbiParameters([{ type: "address" }, { type: "string" }, { type: "bytes32" }], [author, text, salt]));
}

export function loadSecrets(): Secret[] {
  return existsSync(SECRETS) ? JSON.parse(readFileSync(SECRETS, "utf8")) : [];
}

export function saveSecrets(list: Secret[]): void {
  writeFileSync(SECRETS, JSON.stringify(list, null, 2) + "\n");
}

/** Reads --name value pairs from the command line. */
export function args(): Record<string, string> {
  const out: Record<string, string> = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) out[argv[i].slice(2)] = argv[i + 1]?.startsWith("--") ? "true" : (argv[++i] ?? "true");
  }
  return out;
}

/** "90s", "15m", "2h", "7d" -> seconds. */
export function parseDuration(s: string): number {
  const m = /^(\d+)\s*([smhd])$/.exec(s.trim());
  if (!m) throw new Error(`Cannot read duration "${s}". Use 90s, 15m, 2h or 7d.`);
  return Number(m[1]) * { s: 1, m: 60, h: 3600, d: 86400 }[m[2] as "s" | "m" | "h" | "d"];
}

/** Turns a failed EVM transaction into an actionable message. */
export function explain(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/window|PQC key|classical fallback/i.test(msg)) {
    return `${msg.split("\n")[0]}\n\nOpen an EVM authorisation window first: pnpm window open (then wait ~10 s).`;
  }
  return msg.split("\n").slice(0, 3).join("\n");
}

export async function run(main: () => Promise<void>): Promise<void> {
  try {
    await main();
  } catch (e) {
    console.error(`\n✖ ${explain(e)}`);
    process.exit(1);
  }
}
