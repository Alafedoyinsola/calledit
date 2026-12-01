# CalledIt: say it now, prove it later

**Seal a prediction as a hash today. Reveal it when it unlocks. QoreChain proves you said it first, and post-quantum signatures keep anyone else from saying it for you.**

Built for [Build Before Q-Day](https://build.qorechain.io), the QoreChain Developer Fest, in the **Quantum Pass** category.

![CalledIt web app](docs/cover.png)

> Demo video: _link added before submission_ · Live contract: see [On-chain evidence](#on-chain-evidence)

---

## Why

"I called it" is cheap to say after the fact. Screenshots can be faked and posts can be edited or deleted. CalledIt makes a prediction **provable**:

- **Hidden until it unlocks.** Only `keccak256(author, text, salt)` goes on chain when you seal. Nobody can read your call early, and a random 32-byte salt stops anyone from guessing short answers ("yes", "BTC > 100k") by brute force.
- **Impossible to change.** The reveal must hash to exactly the sealed commitment, or the contract refuses it.
- **Bound to its author.** Your address is part of the hash, so someone who copies your revealed text and salt can't claim the call as theirs, and a front-run reveal from another address fails.
- **Witnessed.** Others can sign a sealed prediction as witnesses before it unlocks. That makes the old trick of sealing ten contradicting calls and revealing only the lucky one visible and costly.
- **Honest about silence.** A prediction that unlocked without a reveal stays on the ledger as *Awaiting reveal*, so authors can't quietly bury the calls they got wrong.
- **Verifiable without trusting anyone.** The web page re-computes every revealed hash in your browser, and anyone can paste values into the built-in checker.

## Why post-quantum matters here

A prediction ledger is only as trustworthy as the keys that write to it. If an attacker can recover a classical ECDSA key (the Q-Day scenario), they could seal, reveal and witness in someone else's name and rewrite their reputation.

On QoreChain, an EVM transaction is admitted only through an **authorisation window** opened by a **hybrid-signed** native transaction: secp256k1 **and** ML-DSA-87 (NIST FIPS 204). Validators verify both signatures. Each CalledIt author registers an ML-DSA-87 key once, so a leaked classical key alone can't open a window, which means it can't seal, reveal or witness.

| Threat | What stops it |
| --- | --- |
| Reading a prediction before unlock | Only the salted hash is on chain; the salt is 256 bits of randomness kept on the author's machine |
| Changing a prediction after the fact | `reveal` re-hashes and reverts with `CommitmentMismatch` |
| Revealing early | `reveal` reverts with `StillSealed` before `unlockAt` |
| Stealing authorship of a revealed call | The author's address is inside the commitment; only the author may reveal (`NotAuthor`) |
| Sealing many contradicting calls, revealing one | All seals are public with author and topic; unrevealed ones stay visible; witnesses vouch only for specific seals |
| Forging transactions with a stolen ECDSA key (Q-Day) | EVM transactions need a window opened with a hybrid secp256k1 + ML-DSA-87 signature |
| A front end lying about verification | The page recomputes `keccak256(abi.encode(author, text, salt))` locally; the checker works on pasted values too |

**Limits:** the salt and text live in `.calledit-secrets.json` on the author's machine until reveal, so if that file is lost the prediction can never be revealed. The block timestamp is the clock, which validators can skew by a few seconds. Topics are public by design.

## How it works

```
 author's computer                         QoreChain testnet (EVM, chain 9800)
 ─────────────────                         ───────────────────────────────────
 text + random salt
 commitment = keccak256(author, text, salt) ──seal(commitment, unlockAt, topic)──▶ CalledIt
                                                                                  │  Sealed event
 witnesses ─────────────────────────────────witness(id)─────────────────────────▶ │  Witnessed event
 after unlockAt:                                                                  │
 text, salt ────────────────────────────────reveal(id, text, salt)──────────────▶ │  re-hash, compare, store
                                                                                  ▼  Revealed event
 web page  ◀──────────────── latest(offset, limit) ─────────────────────────────── reads + re-checks hashes
```

Every arrow into the chain is an EVM transaction admitted by a window that was opened with a hybrid secp256k1 + ML-DSA-87 signature (`pnpm window open`).

### Contract: [`contracts/CalledIt.sol`](contracts/CalledIt.sol)

| Function | What it does |
| --- | --- |
| `seal(commitment, unlockAt, topic)` | Stores a hash, a public topic (≤ 80 bytes) and an unlock time (1 min to 10 years ahead) |
| `witness(id)` | Records the caller as a witness, once per address, never the author, only while sealed |
| `reveal(id, text, salt)` | Author only, after `unlockAt`, text ≤ 280 bytes, and the hash must match |
| `latest(offset, limit)` | Newest-first page for front ends |
| `get(id)`, `count()`, `predictionsOf(author)`, `commitmentOf(author, text, salt)` | Reads |

Custom errors (`StillSealed`, `CommitmentMismatch`, `NotAuthor`, …) keep failures cheap and readable.

## Run it

Requires Node.js 22+ and pnpm.

```sh
pnpm install
pnpm test            # 11 tests on Hardhat's simulated chain
```

### Use it on the QoreChain testnet

```sh
# 1. a throwaway testnet account in .env (PRIVATE_KEY + QORE_PQC_RECOVERY_CODE)
pnpm window recovery-code
pnpm window status          # shows your qor1... address; fund it at dashboard.qorechain.io/faucet

# 2. post-quantum setup: register the ML-DSA-87 key once, then open a hybrid-signed window
pnpm window register
pnpm window open

# 3. deploy (or set CALLEDIT_ADDRESS in .env to use the live contract below)
pnpm deploy:testnet

# 4. make calls
pnpm seal --topic "QOR price, 31 Dec 2026" --text "QOR ends the year above 1 USD" --in 30d
pnpm witness --id 0         # from another account
pnpm list
pnpm reveal                 # reveals every saved prediction that has unlocked

# 5. the web page
pnpm web                    # http://localhost:5173

# evidence: show the hybrid signature check for any native tx hash
pnpm proof <hash>
```

`pnpm seed:local` deploys to a local `npx hardhat node` and fills it with sample predictions, so you can preview the page offline.

## On-chain evidence

| What | Value |
| --- | --- |
| Network | QoreChain testnet `qorechain-diana`, EVM chain id 9800 |
| Deployer / author account | `qor1jnujszyhm98zws40a4tfgkfl4ufeeqez4l6606` (`0x94F9280897D94e2742aFeD5694593FaF139c8322`) |
| CalledIt contract | _filled after deploy_ |
| ML-DSA-87 key registration tx | _filled after deploy_ |
| Hybrid-signed window open tx | _filled after deploy_ |
| Deploy tx | _filled after deploy_ |
| Example seal / reveal | _filled after deploy_ |

Check any of the native transactions yourself:

```sh
curl -s https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/<HASH> | jq '.tx_response.events[] | select(.type=="pqc_hybrid_verify")'
```

or search the hash on [explore.qore.network](https://explore.qore.network) (Testnet).

## Project layout

```
contracts/CalledIt.sol         the contract
test/CalledIt.ts               11 tests (node:test + Hardhat viem assertions)
ignition/modules/CalledIt.ts   deploy module
scripts/window.ts              register the ML-DSA-87 key, open the EVM window (from the template)
scripts/seal.ts, reveal.ts, witness.ts, list.ts, proof.ts   command-line tools
scripts/web.mjs                writes web/config.json and serves web/
web/                           static front end (no build step; viem from esm.sh)
```

## Credits

- Scaffolded with [`create-qorechain-dapp`](https://www.npmjs.com/package/create-qorechain-dapp) 0.14 (`-t hardhat --network testnet`). The EVM window helper `scripts/window.ts`, `hardhat.config.ts` and `.env.example` come from that template. `contracts/`, `test/`, the other `scripts/` and `web/` were written for this project.
- [`@qorechain/sdk`](https://www.npmjs.com/package/@qorechain/sdk) and [`@qorechain/evm`](https://www.npmjs.com/package/@qorechain/evm) for hybrid signing and the authorisation window.
- [Hardhat 3](https://hardhat.org), [viem](https://viem.sh), [CosmJS](https://github.com/cosmos/cosmjs).
- Fonts: Fraunces, Inter and JetBrains Mono via Google Fonts (SIL Open Font License).
- Built with an AI coding assistant; see [AI_USAGE.md](AI_USAGE.md).

## License

[MIT](LICENSE)
