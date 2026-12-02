# CalledIt: say it now, prove it later

[![Built on QoreChain](https://build.qorechain.io/badge/calledit.svg)](https://build.qorechain.io/p/calledit)

**Seal a prediction as a hash today. Reveal it when it unlocks. QoreChain proves you said it first, and post-quantum signatures keep anyone else from saying it for you.**

Built for [Build Before Q-Day](https://build.qorechain.io), the QoreChain Developer Fest, in the **Quantum Pass** category.

[![CalledIt: watch the 2:49 demo](docs/cover.png)](https://youtu.be/UbNUB9bEAiU)

**▶ [Watch the demo (2:49)](https://youtu.be/UbNUB9bEAiU)**: a live seal and reveal on the QoreChain testnet, the in-browser hash check, and the hybrid ML-DSA-87 proof.

**🌐 [Try the live app](https://alafedoyinsola.github.io/calledit/)**: no install. It reads the testnet ledger directly, re-checks every reveal in your browser, and shows each author's on-chain ML-DSA-87 key status. Its **"Make your own call"** helper writes your prediction's salt and commitment in the browser and hands you the exact `pnpm seal` command, which refuses to seal if your account's hash differs. Prediction #5 was made this way.

> Fest page: [build.qorechain.io/p/calledit](https://build.qorechain.io/p/calledit) · Demo video: [youtu.be/UbNUB9bEAiU](https://youtu.be/UbNUB9bEAiU) · Live app: [alafedoyinsola.github.io/calledit](https://alafedoyinsola.github.io/calledit/) · Contracts: see [On-chain evidence](#on-chain-evidence)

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
| Trusting a page that says an author is PQ-protected | `CalledItLens` asks the chain's `pqcKeyStatus` precompile (`0x…0a02`) directly: registered key, algorithm ML-DSA-87, proof of possession |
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

### Contract: [`contracts/CalledItLens.sol`](contracts/CalledItLens.sol), with on-chain post-quantum proof for every author

A read-only companion that calls QoreChain's **`pqcKeyStatus` precompile** at `0x0000000000000000000000000000000000000a02`, so the chain itself vouches for each author. The web app shows the answer as a badge on every card.

| Function | What it does |
| --- | --- |
| `keyStatus(account)` | `registered`, `algorithmId` (1 = ML-DSA-87), `possessionProven`, public-key length (2,592 bytes for ML-DSA-87) |
| `isPqProtected(account)` | True only for a registered ML-DSA-87 key whose possession was proven |
| `authors(from, n)` | Key status of the authors of a range of predictions, clipped to the ledger |

Tested with a mock precompile installed at `0x…0a02` via `hardhat_setCode` (`test/CalledItLens.ts`).

## Run it

Requires Node.js 22+ and pnpm.

```sh
pnpm install
pnpm test            # 14 tests on Hardhat's simulated chain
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
# or: let the live app's helper pick the salt, then paste its command (adds --salt and --commitment)
pnpm send --to 0x... --amount 2   # fund a second account to act as a witness
pnpm witness --id 0         # from that other account
pnpm ledger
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
| **CalledIt contract** | `0xf80d18540d251432C2e3850Fb475B11AaF79B38e` |
| ML-DSA-87 key registration (native, classical-signed once by design) | `8EBC626F1F6F46BA9A864FA44A80438C069EB73FFE880438E1826B209F194575` |
| **Hybrid-signed window open** (secp256k1 + ML-DSA-87) | `8E0776B9EAC5BA192272E7FC2371F000611548785DD0C8077250AA117CA6CA5E` |
| Deploy (EVM, admitted by the window) | `0xaa135463a93ec201fca77dc7a2ae6a063a57ea0abda5c267029ec72419fcbeef` |
| Seal #0 · projects at the deadline (unlocked, awaiting reveal) | `0xb702ea3e8ae030d09d39437626c2837c4c86c518b6249ea3c582aac4b594da01` |
| Seal #1 · this demo | `0x3e88c6500398ad7068b8d448f81bd147ed3625c08ecc9edf7ba7eaf12a581b01` |
| **Reveal #1** (hash matched on chain) | `0xc78ba2e69c5935acdfdb9ad62e0a67fc18ddb4c48a642ae6c132dfdd85491998` |
| Seal #2 · Protocol Builders winner (unlocks 16 Dec 2026) | `0x3088b4ea521f6b6914e58f1fcf7e807f5114fa775240346ec6381940ebc1854e` |
| Seal #3 · PQ signatures on a top-20 L1 (unlocks 31 Dec 2027) | `0xcd82be945fd8e7e589bee5a37c68d0e7fb92d71d3f0d46bc5ac5812e416a34c2` |
| Witness account (own ML-DSA-87 key) | `qor1rgurh5vhxqh3tdsljqnl69m06dyzd869946xj8` (`0x1A383bD197302F15B61f9027FD176FD348269F45`) |
| Witness key registration / hybrid window open | `CFB217DC04CEE49365FCC6D9E90DD390DDE54905BFE3617C05F894256E0AE4D4` / `E245384D91C032CFB8CBAB628FBC9A86CCCAA9535F4FED12DB236AF9A4181CE9` |
| Witness #2 / #3 | `0x769320d5ca3589ac0d374061e6511f620efb84f20890f20b19c912c647a70a19` / `0xd2dfb5d91762092c05cb4e6b2d2184dfd33f49b6c9301152df77ea55c2588f50` |
| Seal #4 · live demo for the judges (89 s lock) | `0xea0ec2eaddddf929aa3a7f3fe713658d643845505f1f0f037799437c26ac0019` |
| **Reveal #4** | `0x90a09b5096523468f42c2fe5d4c7c5de9c2231b30b1528a1acfecc7c375b37d3` |
| Seal #5 · made with the in-browser helper (salt + commitment from the page) | `0x83c03c2d33ac293458d657ceac881d49e2f3069a87e8dd6d0cabc553bfbd998f` |
| **Reveal #5** (browser's commitment matched on chain) | `0xb293db0478b8840f8bf758e9d63328c1f4fd92a0164928aa4adbfe35983a705c` |
| **CalledItLens contract** (calls `pqcKeyStatus`) | `0xD13d53A8CEF28edE95a109e8a912026dB5d4c690`, deploy `0xbd984f90e71f9b1d31696572361f4659cf7102652774d18b6709cbb519c87c6f` |
| ML-KEM-1024 QoreSeal key registration (hybrid) | `2D1FAE2895B27C5E73691EA0BE125825834F89A807F10B8F4F52265EA72D6A0C` |
| Native AMM swap, pool 1 (hybrid) | `5C7CA0ECB753CBC40D273433BAFCD8AFC41063D69E12AE40C3A9332423E5663A` |

Live lens output (`authors(0, 10)`): every author reports `registered=true alg=1 proven=true pk=2592`, and an unregistered address reports `false`.

`pnpm proof 8E0776B9EAC5BA192272E7FC2371F000611548785DD0C8077250AA117CA6CA5E` prints:

```
code      0 (success)
ML-DSA-87 signature  4627 bytes
pqc_hybrid_verify:
  address = qor1jnujszyhm98zws40a4tfgkfl4ufeeqez4l6606
  algorithm_id = dilithium5
  status = verified
```

Check any of the native transactions yourself:

```sh
curl -s https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/<HASH> | jq '.tx_response.events[] | select(.type=="pqc_hybrid_verify")'
```

or search the hash on [explore.qore.network](https://explore.qore.network) (Testnet).

## Project layout

```
contracts/CalledIt.sol         the contract
contracts/CalledItLens.sol     on-chain ML-DSA-87 key status of authors (pqcKeyStatus precompile)
contracts/test/MockPqcKeys.sol test double for the precompile
test/                          14 tests (node:test + Hardhat viem assertions)
ignition/modules/              deploy modules (CalledIt, CalledItLens)
scripts/window.ts              register the ML-DSA-87 key, open the EVM window (from the template)
scripts/seal.ts, reveal.ts, witness.ts, list.ts, proof.ts   command-line tools
scripts/native-send.ts, ship-weeks.ts   hybrid-signed native messages (bank send, ML-KEM key, AMM swap)
.github/workflows/pages.yml    publishes web/ as the live app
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
