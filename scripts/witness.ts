/** pnpm witness --id 3   put your address on record as a witness of a sealed prediction */
import { abi, args, clients, contractAddress, run } from "./lib.js";

run(async () => {
  const { id } = args();
  if (!id) throw new Error("Usage: pnpm witness --id <prediction id>");
  const { publicClient, walletClient } = clients();
  const hash = await walletClient.writeContract({
    address: contractAddress(),
    abi: abi(),
    functionName: "witness",
    args: [BigInt(id)],
  });
  const r = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`${r.status === "success" ? "✔ Witnessed" : "✖ Failed"} #${id}  tx ${hash}`);
});
