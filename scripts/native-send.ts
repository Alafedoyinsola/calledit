/**
 * pnpm native-send --to qor1... --uqor 1 --memo "text"
 *
 * A native-lane bank send, hybrid-signed (secp256k1 + ML-DSA-87), with an
 * optional memo. Used for the fest's QoreX registration proof (a tiny send to
 * your own address with a link memo) from the project account in .env.
 */
import { StargateClient } from "@cosmjs/stargate";
import { EthNativeSigner, isValidRecoveryCode, unifiedAccountFromSeed } from "@qorechain/sdk";
import { args, run } from "./lib.js";

const NET = { chainId: "qorechain-diana", rest: "https://api-testnet.qore.host", rpc: "https://rpc-testnet.qore.host" };

run(async () => {
  const a = args();
  if (!a.to || !a.uqor) throw new Error('Usage: pnpm native-send --to qor1... --uqor 1 [--memo "text"]');
  const key = process.env.PRIVATE_KEY?.trim() ?? "";
  const code = process.env.QORE_PQC_RECOVERY_CODE?.trim() ?? "";
  if (!/^0x[0-9a-fA-F]{64}$/.test(key) || !isValidRecoveryCode(code)) throw new Error("Set PRIVATE_KEY and QORE_PQC_RECOVERY_CODE in .env");
  const acc = unifiedAccountFromSeed(Uint8Array.from(Buffer.from(key.slice(2), "hex")), { recoveryCode: code });

  const res = await fetch(`${NET.rest}/cosmos/auth/v1beta1/accounts/${acc.cosmos}`);
  if (!res.ok) throw new Error(`account query failed: HTTP ${res.status}`);
  const body = (await res.json()) as { account?: Record<string, unknown> };
  const info = (body.account?.base_account ?? body.account ?? {}) as Record<string, string>;

  const signer = new EthNativeSigner(acc, { signMode: "hybrid", rest: NET.rest });
  const transport = await StargateClient.connect(NET.rpc);
  try {
    const out = await signer.signAndBroadcast(transport, {
      chainId: NET.chainId,
      accountNumber: BigInt(info.account_number ?? "0"),
      sequence: BigInt(info.sequence ?? "0"),
      fee: { amount: [{ denom: "uqor", amount: "100000" }], gas: "800000" },
      memo: a.memo ?? "",
      messages: [
        {
          typeUrl: "/cosmos.bank.v1beta1.MsgSend",
          value: { fromAddress: acc.cosmos, toAddress: a.to, amount: [{ denom: "uqor", amount: a.uqor }] },
        },
      ],
    });
    console.log(`✔ sent ${a.uqor} uqor from ${acc.cosmos} to ${a.to}${a.memo ? ` with memo "${a.memo}"` : ""}\n  tx ${out.transactionHash}`);
  } finally {
    transport.disconnect();
  }
});
