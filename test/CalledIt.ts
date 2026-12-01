import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";
import { encodeAbiParameters, keccak256, type Address, type Hex } from "viem";

const SALT: Hex = "0x9f1c2a7e4b6d8f0e1a3c5e7b9d2f4a6c8e0b1d3f5a7c9e2b4d6f8a0c1e3b5d7f";
const TEXT = "QOR closes 2026 above its fest-launch price";
const TOPIC = "QOR price, 31 Dec 2026";

function commitment(author: Address, text: string, salt: Hex): Hex {
  return keccak256(encodeAbiParameters([{ type: "address" }, { type: "string" }, { type: "bytes32" }], [author, text, salt]));
}

describe("CalledIt", async () => {
  // Runs on Hardhat's simulated network; no QoreChain endpoint is needed.
  const { viem, networkHelpers } = await network.create();
  const [alice, bob, carol] = await viem.getWalletClients();
  const ALICE = alice.account.address;

  async function sealed(lock = 3600n) {
    const app = await viem.deployContract("CalledIt");
    const now = BigInt(await networkHelpers.time.latest());
    await app.write.seal([commitment(ALICE, TEXT, SALT), now + lock, TOPIC]);
    return { app, unlockAt: now + lock };
  }

  it("matches the off-chain commitment", async () => {
    const app = await viem.deployContract("CalledIt");
    assert.equal(await app.read.commitmentOf([ALICE, TEXT, SALT]), commitment(ALICE, TEXT, SALT));
  });

  it("seals a prediction with only its hash on chain", async () => {
    const { app, unlockAt } = await sealed();
    const p = await app.read.get([0n]);
    assert.equal(await app.read.count(), 1n);
    assert.equal(p.author.toLowerCase(), ALICE.toLowerCase());
    assert.equal(p.unlockAt, unlockAt);
    assert.equal(p.text, "");
    assert.equal(p.revealedAt, 0n);
    assert.deepEqual(await app.read.predictionsOf([ALICE]), [0n]);
  });

  it("rejects an empty topic and a bad unlock time", async () => {
    const app = await viem.deployContract("CalledIt");
    const now = BigInt(await networkHelpers.time.latest());
    const c = commitment(ALICE, TEXT, SALT);
    await viem.assertions.revertWithCustomError(app.write.seal([c, now + 3600n, ""]), app, "EmptyTopic");
    await viem.assertions.revertWithCustomError(app.write.seal([c, now + 5n, TOPIC]), app, "BadLock");
    await viem.assertions.revertWithCustomError(app.write.seal([c, now + 3651n * 86400n, TOPIC]), app, "BadLock");
  });

  it("refuses a reveal before the unlock time", async () => {
    const { app } = await sealed();
    await viem.assertions.revertWithCustomError(app.write.reveal([0n, TEXT, SALT]), app, "StillSealed");
  });

  it("reveals after the unlock time and emits Revealed", async () => {
    const { app } = await sealed();
    await networkHelpers.time.increase(3601);
    await viem.assertions.emitWithArgs(app.write.reveal([0n, TEXT, SALT]), app, "Revealed", [0n, ALICE, TEXT, SALT]);
    const p = await app.read.get([0n]);
    assert.equal(p.text, TEXT);
    assert.equal(p.salt, SALT);
    assert.equal(commitment(p.author, p.text, p.salt), p.commitment);
    assert.ok(p.revealedAt > 0n);
  });

  it("rejects a different text or salt", async () => {
    const { app } = await sealed();
    await networkHelpers.time.increase(3601);
    await viem.assertions.revertWithCustomError(app.write.reveal([0n, TEXT + "!", SALT]), app, "CommitmentMismatch");
    const otherSalt = ("0x" + "11".repeat(32)) as Hex;
    await viem.assertions.revertWithCustomError(app.write.reveal([0n, TEXT, otherSalt]), app, "CommitmentMismatch");
  });

  it("does not let anyone else reveal, even with the text and salt", async () => {
    const { app } = await sealed();
    await networkHelpers.time.increase(3601);
    await viem.assertions.revertWithCustomError(
      app.write.reveal([0n, TEXT, SALT], { account: bob.account }),
      app,
      "NotAuthor",
    );
  });

  it("cannot be revealed twice", async () => {
    const { app } = await sealed();
    await networkHelpers.time.increase(3601);
    await app.write.reveal([0n, TEXT, SALT]);
    await viem.assertions.revertWithCustomError(app.write.reveal([0n, TEXT, SALT]), app, "AlreadyRevealed");
  });

  it("counts each witness once, never the author, only while sealed", async () => {
    const { app } = await sealed();
    await viem.assertions.revertWithCustomError(app.write.witness([0n]), app, "OwnPrediction");
    await viem.assertions.emitWithArgs(app.write.witness([0n], { account: bob.account }), app, "Witnessed", [
      0n,
      bob.account.address,
      1,
    ]);
    await viem.assertions.revertWithCustomError(
      app.write.witness([0n], { account: bob.account }),
      app,
      "AlreadyWitnessed",
    );
    await networkHelpers.time.increase(3601);
    await app.write.reveal([0n, TEXT, SALT]);
    await viem.assertions.revertWithCustomError(
      app.write.witness([0n], { account: carol.account }),
      app,
      "AlreadyRevealed",
    );
    assert.equal((await app.read.get([0n])).witnesses, 1);
  });

  it("pages newest first", async () => {
    const app = await viem.deployContract("CalledIt");
    const now = BigInt(await networkHelpers.time.latest());
    for (let i = 0; i < 3; i++) {
      await app.write.seal([commitment(ALICE, `p${i}`, SALT), now + 3600n, `topic ${i}`]);
    }
    const [page, ids] = await app.read.latest([0n, 2n]);
    assert.deepEqual(ids, [2n, 1n]);
    assert.equal(page[0].topic, "topic 2");
    const [rest] = await app.read.latest([2n, 10n]);
    assert.equal(rest.length, 1);
    const [none] = await app.read.latest([5n, 10n]);
    assert.equal(none.length, 0);
  });

  it("errors on an unknown id", async () => {
    const app = await viem.deployContract("CalledIt");
    await viem.assertions.revertWithCustomError(app.read.get([0n]), app, "UnknownPrediction");
  });
});
