import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";
import { encodeAbiParameters, keccak256, type Address, type Hex } from "viem";

const PQC_KEYS: Address = "0x0000000000000000000000000000000000000a02";
const SALT: Hex = "0x9f1c2a7e4b6d8f0e1a3c5e7b9d2f4a6c8e0b1d3f5a7c9e2b4d6f8a0c1e3b5d7f";
const ML_DSA_87_PUBKEY = 2592;

const commitment = (author: Address, text: string): Hex =>
  keccak256(encodeAbiParameters([{ type: "address" }, { type: "string" }, { type: "bytes32" }], [author, text, SALT]));

describe("CalledItLens", async () => {
  const { viem, networkHelpers } = await network.create();
  const [alice, bob, carol] = await viem.getWalletClients();

  async function setup() {
    // Install the mock at the real precompile address, then configure it there.
    const mock = await viem.deployContract("MockPqcKeys");
    const publicClient = await viem.getPublicClient();
    const code = await publicClient.getCode({ address: mock.address });
    await networkHelpers.setCode(PQC_KEYS, code!);
    const keys = await viem.getContractAt("MockPqcKeys", PQC_KEYS);
    await keys.write.set([alice.account.address, true, 1, true, BigInt(ML_DSA_87_PUBKEY)]); // ML-DSA-87, proven
    await keys.write.set([bob.account.address, true, 1, false, BigInt(ML_DSA_87_PUBKEY)]); // registered, not proven
    // carol: nothing registered

    const app = await viem.deployContract("CalledIt");
    const lens = await viem.deployContract("CalledItLens", [app.address]);
    const now = BigInt(await networkHelpers.time.latest());
    for (const w of [alice, bob, carol]) {
      await app.write.seal([commitment(w.account.address, "call"), now + 3600n, "topic"], { account: w.account });
    }
    return { app, lens };
  }

  it("reports a proven ML-DSA-87 key as PQ-protected", async () => {
    const { lens } = await setup();
    assert.equal(await lens.read.isPqProtected([alice.account.address]), true);
    const [registered, algorithmId, proven, len] = await lens.read.keyStatus([alice.account.address]);
    assert.deepEqual([registered, algorithmId, proven, len], [true, 1, true, BigInt(ML_DSA_87_PUBKEY)]);
  });

  it("does not count a key without proof of possession, or no key at all", async () => {
    const { lens } = await setup();
    assert.equal(await lens.read.isPqProtected([bob.account.address]), false);
    assert.equal(await lens.read.isPqProtected([carol.account.address]), false);
  });

  it("lists authors of a range of predictions with their key status, clipped to the ledger", async () => {
    const { lens } = await setup();
    const rows = await lens.read.authors([0n, 10n]);
    assert.equal(rows.length, 3);
    assert.equal(rows[0].author.toLowerCase(), alice.account.address.toLowerCase());
    assert.equal(rows[0].possessionProven, true);
    assert.equal(rows[1].registered, true);
    assert.equal(rows[1].possessionProven, false);
    assert.equal(rows[2].registered, false);
    assert.equal((await lens.read.authors([1n, 1n]))[0].id, 1n);
    assert.equal((await lens.read.authors([5n, 3n])).length, 0);
  });
});
