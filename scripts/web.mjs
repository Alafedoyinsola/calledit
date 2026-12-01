// pnpm web  ->  writes web/config.json (ABI + deployed address) and serves web/ on http://localhost:5173
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const ROOT = "web";
const artifact = "artifacts/contracts/CalledIt.sol/CalledIt.json";
const deployed = "ignition/deployments/chain-9800/deployed_addresses.json";

if (existsSync(artifact) && !process.argv.includes("--serve-only")) {
  const address =
    process.env.CALLEDIT_ADDRESS ??
    (existsSync(deployed) ? JSON.parse(readFileSync(deployed, "utf8"))["CalledItModule#CalledIt"] : null);
  const lensArtifact = "artifacts/contracts/CalledItLens.sol/CalledItLens.json";
  const lensAddress =
    process.env.CALLEDIT_LENS_ADDRESS ??
    (existsSync(deployed) ? JSON.parse(readFileSync(deployed, "utf8"))["CalledItLensModule#CalledItLens"] ?? null : null);
  const config = {
    address,
    chainId: Number(process.env.CALLEDIT_CHAIN_ID ?? 9800),
    rpc: process.env.CALLEDIT_RPC ?? "https://evm-testnet.qore.host",
    abi: JSON.parse(readFileSync(artifact, "utf8")).abi,
    lensAddress,
    lensAbi: existsSync(lensArtifact) ? JSON.parse(readFileSync(lensArtifact, "utf8")).abi : null,
  };
  writeFileSync(join(ROOT, "config.json"), JSON.stringify(config, null, 2) + "\n");
  console.log(`web/config.json written (address: ${address ?? "not deployed yet"})`);
}

if (process.argv.includes("--build")) process.exit(0);

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const port = Number(process.env.PORT ?? 5173);
createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
  const file = join(ROOT, path || "index.html");
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end("not found");
    return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
  res.end(readFileSync(file));
}).listen(port, () => console.log(`CalledIt: http://localhost:${port}`));
