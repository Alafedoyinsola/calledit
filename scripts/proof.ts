/**
 * pnpm proof <native tx hash>
 *
 * Reads a native-lane transaction (for example the `pnpm window open` one) from
 * the public REST endpoint and prints the evidence that validators verified
 * both signatures: the result code, the ML-DSA-87 signature size and the
 * pqc_hybrid_verify event.
 */
import { REST, run } from "./lib.js";

type Attr = { key: string; value: string };

run(async () => {
  const hash = process.argv[2]?.replace(/^0x/, "").toUpperCase();
  if (!hash) throw new Error("Usage: pnpm proof <tx hash>");
  const res = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${hash}`);
  if (!res.ok) throw new Error(`REST ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const tx = data.tx_response;
  const events: { type: string; attributes: Attr[] }[] = tx.events ?? [];
  const pqc = events.filter((e) => e.type === "pqc_hybrid_verify");

  const ext = JSON.stringify(data.tx?.body?.extension_options ?? data.tx?.body?.non_critical_extension_options ?? []);
  const sigMatch = /"pqc_signature"\s*:\s*"([A-Za-z0-9+/=]+)"/.exec(ext);
  const sigBytes = sigMatch ? Buffer.from(sigMatch[1], "base64").length : undefined;

  console.log(`tx        ${hash}`);
  console.log(`height    ${tx.height}`);
  console.log(`code      ${tx.code} ${tx.code === 0 ? "(success)" : "(FAILED)"}`);
  if (sigBytes) console.log(`ML-DSA-87 signature  ${sigBytes} bytes`);
  if (pqc.length === 0) console.log("pqc_hybrid_verify  not found");
  for (const e of pqc) {
    console.log("pqc_hybrid_verify:");
    for (const a of e.attributes) console.log(`  ${a.key} = ${a.value}`);
  }
  console.log(`explorer  https://explore.qore.network (Testnet) -> search ${hash}`);
});
