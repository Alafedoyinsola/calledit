/**
 * pnpm ship-weeks kem    register an ML-KEM-1024 encryption key on chain (QoreSeal), secret kept in .qoreseal-key.json
 * pnpm ship-weeks swap   swap 0.1 test QOR in the native AMM pool 1
 *
 * Both are native-lane messages, hybrid-signed (secp256k1 + ML-DSA-87) from the account in .env.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { StargateClient } from "@cosmjs/stargate";
import { ml_kem1024 } from "@noble/post-quantum/ml-kem.js";
import { EthNativeSigner, KEM_ALGORITHM_ML_KEM_1024, REGISTER_KEM_KEY_TYPE_URL, isValidRecoveryCode, unifiedAccountFromSeed } from "@qorechain/sdk";
import { run } from "./lib.js";

const NET = { chainId: "qorechain-diana", rest: "https://api-testnet.qore.host", rpc: "https://rpc-testnet.qore.host" };
const KEM_FILE = ".qoreseal-key.json";

function account() {
  const key = process.env.PRIVATE_KEY?.trim() ?? "";
  const code = process.env.QORE_PQC_RECOVERY_CODE?.trim() ?? "";
  if (!/^0x[0-9a-fA-F]{64}$/.test(key) || !isValidRecoveryCode(code)) throw new Error("Set PRIVATE_KEY and QORE_PQC_RECOVERY_CODE in .env");
  return unifiedAccountFromSeed(Uint8Array.from(Buffer.from(key.slice(2), "hex")), { recoveryCode: code });
}

async function broadcast(messages: { typeUrl: string; value: unknown }[]) {
  const acc = account();
  const res = await fetch(`${NET.rest}/cosmos/auth/v1beta1/accounts/${acc.cosmos}`);
  const body = (await res.json()) as { account?: Record<string, unknown> };
  const info = (body.account?.base_account ?? body.account ?? {}) as Record<string, string>;
  const signer = new EthNativeSigner(acc, { signMode: "hybrid", rest: NET.rest });
  const transport = await StargateClient.connect(NET.rpc);
  try {
    const out = await signer.signAndBroadcast(transport, {
      chainId: NET.chainId,
      accountNumber: BigInt(info.account_number ?? "0"),
      sequence: BigInt(info.sequence ?? "0"),
      fee: { amount: [{ denom: "uqor", amount: "150000" }], gas: "1200000" },
      messages: messages as never,
    });
    return { hash: out.transactionHash, cosmos: acc.cosmos };
  } finally {
    transport.disconnect();
  }
}

run(async () => {
  const cmd = process.argv[2];
  const acc = account();
  if (cmd === "kem") {
    let keys: { publicKey: string; secretKey: string };
    if (existsSync(KEM_FILE)) {
      keys = JSON.parse(readFileSync(KEM_FILE, "utf8"));
    } else {
      const kp = ml_kem1024.keygen();
      keys = { publicKey: Buffer.from(kp.publicKey).toString("hex"), secretKey: Buffer.from(kp.secretKey).toString("hex") };
      writeFileSync(KEM_FILE, JSON.stringify(keys, null, 2) + "\n");
    }
    const publicKey = Uint8Array.from(Buffer.from(keys.publicKey, "hex"));
    const { hash } = await broadcast([{ typeUrl: REGISTER_KEM_KEY_TYPE_URL, value: { sender: acc.cosmos, algorithmId: KEM_ALGORITHM_ML_KEM_1024, publicKey } }]);
    console.log(`✔ registered ML-KEM-1024 key (${publicKey.length} bytes) for ${acc.cosmos}\n  tx ${hash}\n  secret key kept in ${KEM_FILE} (never commit it)`);
  } else if (cmd === "swap") {
    const { hash } = await broadcast([
      {
        typeUrl: "/qorechain.amm.v1.MsgSwapExactIn",
        value: { sender: acc.cosmos, poolId: "1", tokenIn: { denom: "uqor", amount: "100000" }, denomOut: "erc20:0x02292293c13880a26242690eb70a0e42B8E91c28", minOut: "1" },
      },
    ]);
    console.log(`✔ swapped 0.1 QOR in AMM pool 1\n  tx ${hash}`);
  } else {
    throw new Error("Usage: pnpm ship-weeks kem | swap");
  }
});
