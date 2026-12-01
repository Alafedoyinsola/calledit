# CalledIt: demo video script (2:50)

**Goal:** within 10 seconds the judges know what CalledIt is. By the end they have seen every feature working on the real testnet, and the post-quantum proof.

**Trick that keeps it under 3 minutes:** seal a prediction *live* at the start with a 90-second lock. Show everything else while it's locked, then reveal it at the end. The judges watch the full seal → wait → reveal cycle with no cuts or fakes.

About 390 spoken words, at a calm pace of about 140 words a minute.

---

## Before you press record (5 minutes)

1. Open a terminal in `Documents\calledit`. Make the font large (Ctrl + scroll) and use a dark theme.
2. Re-open the EVM window, because it expires after a while:
   ```powershell
   pnpm window open
   ```
   Wait about 10 seconds. `pnpm window status` should say `window: live`.
3. Start the web page in a **second** terminal and leave it running:
   ```powershell
   pnpm web
   ```
4. Open http://localhost:5173 in your browser at 100 % zoom and scroll to the top.
5. Open a second tab at https://build.qorechain.io/p/calledit and scroll down to the **Kits / Network features** box with the VERIFIED badges.
6. Practise the read once. Record at 1080p (OBS, Loom or Xbox Game Bar with Win + Alt + R).

Lines in **bold quotes** are what you say. Lines in *italics* are what to do on screen.

---

## 1 · Hook (0:00 – 0:12)

*Screen: the web page hero, "Say it now. Prove it later."*

**"Anyone can say 'I called it' after the fact. CalledIt lets you prove it. You seal a prediction on QoreChain today, reveal it later, and the chain proves what you said and when, protected by post-quantum signatures."**

## 2 · Seal one live (0:12 – 0:40)

*Switch to the terminal. Type it, don't paste, so they see it happen:*

```powershell
pnpm seal --topic "Live demo for the judges" --text "This exact sentence will be revealed in 90 seconds" --in 90s
```

*While it runs:*

**"I'm sealing a prediction right now. My computer mixes the text with a random 32-byte salt and my address, then hashes it. Only that hash, a public topic and an unlock time go on chain. Nobody can read it, and I can't change it."**

*When it prints `✔ Sealed prediction #4`, point the cursor at the line.*

**"Prediction number four is sealed. I'll come back to it in ninety seconds."**

## 3 · The ledger (0:40 – 1:10)

*Switch to the browser and scroll to **The ledger**. Press F5 so #4 appears with its countdown.*

**"This is the live ledger, read straight from the CalledIt contract on the QoreChain testnet. There are three states."**

*Hover over each card as you name it.*

**"Sealed, with a live countdown, like the one I just made. Revealed, marked 'Called it'. And this one: unlocked, but the author hasn't revealed it. CalledIt never hides that, so nobody can quietly bury the calls they got wrong."**

*Point at "Witnesses: 1" on #2.*

**"Other accounts can sign as witnesses while a prediction is sealed. That makes the classic trick, sealing ten different guesses and revealing only the lucky one, visible to everyone."**

## 4 · Don't trust us: check the hash (1:10 – 1:35)

*On card #1, click **Re-check ↓**. The page scrolls to the checker and shows the green ✓.*

**"Every revealed prediction is re-hashed here, in your own browser. No server involved. It matches what was sealed."**

*Click at the end of the Prediction text box, type one `!`, then click **Compute**. It turns red.*

**"Change a single character and it no longer matches. The contract refuses a reveal like this too. And because my address is inside the hash, nobody can copy my reveal and claim the call as theirs."**

## 5 · The post-quantum part (1:35 – 2:05)

*Switch to the terminal.*

```powershell
pnpm proof 8E0776B9EAC5BA192272E7FC2371F000611548785DD0C8077250AA117CA6CA5E
```

*Highlight `ML-DSA-87 signature 4627 bytes` and `status = verified`.*

**"Here's why this matters after Q-Day. On QoreChain, my seals and reveals only get in through an authorisation window, and that window was opened with a hybrid signature: classic secp256k1 and post-quantum ML-DSA-87. The validators verified both. You can see the 4,627-byte post-quantum signature and 'status: verified'. So even if a quantum computer recovers my classical key, it can't seal, reveal or witness in my name."**

## 6 · The live reveal (2:05 – 2:30)

*90 seconds have passed by now. In the terminal:*

```powershell
pnpm reveal
```

**"Ninety seconds are up. Revealing."**

*When it prints `✔ #4 "This exact sentence will be revealed in 90 seconds"`, switch to the browser, press F5 and scroll to #4. It's green: "Called it ✓ Hash re-checked in your browser".*

**"There it is. The same sentence I sealed two minutes ago, checked by the contract on chain and again in the browser."**

## 7 · Quality and close (2:30 – 2:50)

*Terminal:*

```powershell
pnpm test
```

*It shows `11 passing`. Then switch to the fest page tab and show the VERIFIED badges.*

**"The contract has eleven tests covering early reveals, wrong text, front-running and witness rules. The fest site has verified the SDK, the hybrid transactions, the key registration and the EVM window on chain. Everything is open source, MIT, in the repo."**

*Back to the web page hero.*

**"CalledIt. Say it now, prove it later, even after Q-Day."**

*Stop recording.*

---

## If something goes wrong while recording

| Problem | Fix |
| --- | --- |
| `seal` or `reveal` says "window" or "no window" | `pnpm window open`, wait 10 s, run it again. Cut the pause out when editing. |
| `pnpm reveal` says "unlocks … not yet" | You were faster than 90 s. Talk over it ("a few more seconds…") and run it again. |
| The new card doesn't appear after F5 | Wait 5 s and press F5 again. The RPC sometimes lags a block. |
| You stumble on a line | Keep going and cut it later. Each section stands on its own. |

After recording: upload to YouTube (Unlisted is fine) or Loom, make sure it's **3:00 or shorter**, add the link in **Edit project** on the fest page, and send it to me for the README.
