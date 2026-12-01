# AI usage

CalledIt was built with **Claude Code** (Anthropic's AI coding agent, model Claude Opus 5.5) working in the developer's terminal and browser, on 1 December 2026.

## Workflow

1. **Research.** The agent read the fest site (prizes, rules, "Start here") and the Workshop 1 tutorial in a browser pane, then summarised the Quantum Pass requirements and the submission checks.
2. **Idea.** The agent proposed three small project ideas. The developer picked a time capsule, then asked for something "unique and quality, not a common one". The agent reworked it into **sealed predictions with commit–reveal, author binding and witnesses**.
3. **Scaffold.** `create-qorechain-dapp -t hardhat --network testnet`. The agent diagnosed two environment problems: pnpm blocking esbuild's build script, and a Windows path over 260 characters. It moved the project to a short path.
4. **Contract and tests first.** The agent wrote `CalledIt.sol` and 11 tests. It then changed the design to store the salt on reveal, so any browser can re-verify a reveal without trusting the contract, and re-ran the tests.
5. **Tools and front end.** The CLI scripts (`seal`, `reveal`, `witness`, `list`, `proof`) and the static web page.
6. **Local preview.** The agent deployed to a local Hardhat node with seeded sample data (`pnpm seed:local`) and drove the page in a browser. It found and fixed a CSS leak (a global `footer` rule styling card footers), a lead-time label bug and a broken regex escape. It then checked the in-browser hash verifier accepts the real reveal and rejects a tampered one.
7. **Testnet.** Key registration, the hybrid-signed window, deployment and real seals and reveals, with evidence collected by `pnpm proof`.

## What the AI generated

- `contracts/CalledIt.sol`, `test/CalledIt.ts`, `ignition/modules/CalledIt.ts`
- `scripts/lib.ts`, `seal.ts`, `reveal.ts`, `witness.ts`, `list.ts`, `proof.ts`, `seed-local.ts`, `web.mjs`
- `web/index.html`, `web/app.js`, `web/style.css`, `web/favicon.svg`
- `README.md`, this file

## What the human did

- Chose the fest, the Quantum Pass category and the time-capsule direction, and pushed for a more original, higher-quality build.
- Registered for the fest (GitHub, X, QoreX testnet wallet) and signed in to the faucet. The agent did not handle any credentials.
- Approved creating and publishing the public GitHub repository.
- Recorded the demo video and submitted the project.

## Guardrails used

- Test keys are generated straight into the git-ignored `.env` and are never printed or committed. Prediction secrets live in the git-ignored `.calledit-secrets.json`.
- Every contract change was followed by the full test suite. The UI was checked in a real browser, not only by reading code.
