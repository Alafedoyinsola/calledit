/** pnpm send --to 0x... --amount 2   send test QOR over the EVM (e.g. to fund a witness account) */
import { parseEther, type Address } from "viem";
import { args, clients, run } from "./lib.js";

run(async () => {
  const { to, amount } = args();
  if (!to || !amount) throw new Error("Usage: pnpm send --to 0x... --amount 2");
  const { publicClient, walletClient } = clients();
  const hash = await walletClient.sendTransaction({ to: to as Address, value: parseEther(amount) });
  const r = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`${r.status === "success" ? "✔ Sent" : "✖ Failed"} ${amount} QOR to ${to}  tx ${hash}`);
});
