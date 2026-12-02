import { createPublicClient, defineChain, encodeAbiParameters, http, isAddress, isHex, keccak256 } from "https://esm.sh/viem@2.47.6";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const short = (h, a = 6, b = 4) => (h ? `${h.slice(0, a)}…${h.slice(-b)}` : "");
const ZERO32 = "0x" + "0".repeat(64);
const EXPLORER = "https://explore.qore.network";

const commitmentOf = (author, text, salt) =>
  keccak256(encodeAbiParameters([{ type: "address" }, { type: "string" }, { type: "bytes32" }], [author, text, salt]));

let items = [];
let filter = "all";
let chainNow = Math.floor(Date.now() / 1000);

function state(p) {
  if (p.revealedAt > 0n) return "revealed";
  return Number(p.unlockAt) > chainNow ? "sealed" : "lapsed";
}

function countdown(sec) {
  if (sec <= 0) return "unlocked";
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return d > 0 ? `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m` : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const fmtDate = (t) => new Date(Number(t) * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function lead(p) {
  const sec = Number(p.unlockAt) - Number(p.sealedAt);
  const fmt = (x) => x.toFixed(x < 10 ? 1 : 0).replace(/\.0$/, "");
  if (sec >= 86400) return `${fmt(sec / 86400)} days ahead`;
  if (sec >= 3600) return `${fmt(sec / 3600)} h ahead`;
  return `${Math.round(sec / 60)} min ahead`;
}

/** Author's post-quantum key status, as answered on chain by CalledItLens -> pqcKeyStatus precompile. */
let pqStatus = new Map();
function pqBadge(p) {
  const s = pqStatus.get(String(p.id));
  if (!s) return "";
  const ok = s.registered && s.possessionProven && s.algorithmId === 1;
  return ok
    ? `<div class="pq-badge ok" title="pqcKeyStatus precompile: registered ML-DSA-87 key (${s.pubkeyLength} bytes), proof of possession verified">🛡 Author PQ-protected · ML-DSA-87 key proven on chain</div>`
    : `<div class="pq-badge no" title="pqcKeyStatus precompile: no proven ML-DSA-87 key">Author has no proven ML-DSA-87 key</div>`;
}

function card(p) {
  const st = state(p);
  const verified = st === "revealed" && p.salt !== ZERO32 && commitmentOf(p.author, p.text, p.salt) === p.commitment;
  const body =
    st === "revealed"
      ? `<blockquote>“${esc(p.text)}”</blockquote>
         <div class="check ${verified ? "ok" : "bad"}">${verified ? "✓ Hash re-checked in your browser" : "✗ Hash does not match"}</div>`
      : st === "sealed"
        ? `<div class="sealed-box"><span class="lock" aria-hidden="true"></span><span class="cd" data-unlock="${p.unlockAt}">${countdown(Number(p.unlockAt) - chainNow)}</span><span class="cd-l">until reveal</span></div>`
        : `<div class="lapsed-box">Unlocked ${fmtDate(p.unlockAt)}, but the author has not revealed it yet.</div>`;
  return `<article class="card ${st}" data-state="${st}">
    <header><span class="id">#${p.id}</span><span class="chip ${st}">${{ sealed: "Sealed", revealed: "Called it", lapsed: "Awaiting reveal" }[st]}</span></header>
    <h3>${esc(p.topic)}</h3>
    ${body}
    ${pqBadge(p)}
    <dl>
      <div><dt>Author</dt><dd><a href="${EXPLORER}" title="${p.author}" class="mono">${short(p.author)}</a></dd></div>
      <div><dt>Sealed</dt><dd>${fmtDate(p.sealedAt)}</dd></div>
      <div><dt>Called</dt><dd>${lead(p)}</dd></div>
      <div><dt>Witnesses</dt><dd>${p.witnesses}</dd></div>
    </dl>
    <footer><span class="mono hash" title="${p.commitment}">${short(p.commitment, 10, 8)}</span>
      ${st === "revealed" ? `<button class="link recheck" data-id="${p.id}">Re-check ↓</button>` : ""}</footer>
  </article>`;
}

function render() {
  const list = items.filter((p) => filter === "all" || state(p) === filter);
  $("#feed").innerHTML = list.length
    ? list.map(card).join("")
    : `<p class="empty">${items.length ? "Nothing in this view yet." : "No predictions yet. Be the first to call it."}</p>`;
  $("#s-total").textContent = items.length;
  $("#s-sealed").textContent = items.filter((p) => state(p) === "sealed").length;
  $("#s-revealed").textContent = items.filter((p) => state(p) === "revealed").length;
  $("#s-witness").textContent = items.reduce((n, p) => n + Number(p.witnesses), 0);
}

function tick() {
  chainNow += 1;
  let flipped = false;
  document.querySelectorAll(".cd").forEach((el) => {
    const left = Number(el.dataset.unlock) - chainNow;
    el.textContent = countdown(left);
    if (left <= 0) flipped = true;
  });
  if (flipped) render();
}

async function load() {
  let cfg;
  try {
    cfg = await (await fetch("config.json", { cache: "no-store" })).json();
  } catch {
    return notice("config.json is missing. Run pnpm web from the project folder.");
  }
  const address = new URLSearchParams(location.search).get("address") || cfg.address;
  if (!address) return notice("The contract is not deployed yet. Run pnpm deploy:testnet, then reload.");

  const chain = defineChain({ id: cfg.chainId, name: "QoreChain testnet", nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 }, rpcUrls: { default: { http: [cfg.rpc] } } });
  const client = createPublicClient({ chain, transport: http() });
  $("#contract-link").innerHTML = `Contract <span class="mono" title="${address}">${short(address)}</span>`;

  try {
    const block = await client.getBlock();
    chainNow = Number(block.timestamp);
    $("#net-dot").classList.add("live");
    $("#net-label").textContent = `Testnet · block ${block.number.toLocaleString()}`;
    const [page, ids] = await client.readContract({ address, abi: cfg.abi, functionName: "latest", args: [0n, 100n] });
    items = page.map((p, i) => ({ ...p, id: ids[i] }));
    render();
    if (cfg.lensAddress && cfg.lensAbi && items.length) {
      try {
        const rows = await client.readContract({ address: cfg.lensAddress, abi: cfg.lensAbi, functionName: "authors", args: [0n, BigInt(items.length)] });
        pqStatus = new Map(rows.map((r) => [String(r.id), { ...r, pubkeyLength: Number(r.pubkeyLength) }]));
        render();
      } catch (e) {
        console.warn("lens read failed", e);
      }
    }
  } catch (e) {
    console.error(e);
    notice("Could not reach the QoreChain testnet RPC. Retrying in 15 s.");
    setTimeout(load, 15000);
  }
}

function notice(msg) {
  const n = $("#notice");
  n.textContent = msg;
  n.hidden = false;
  $("#feed").innerHTML = "";
}

document.querySelectorAll(".filters button").forEach((b) =>
  b.addEventListener("click", () => {
    document.querySelectorAll(".filters button").forEach((x) => {
      x.classList.toggle("on", x === b);
      x.setAttribute("aria-selected", x === b);
    });
    filter = b.dataset.f;
    render();
  }),
);

$("#feed").addEventListener("click", (e) => {
  const btn = e.target.closest(".recheck");
  if (!btn) return;
  const p = items.find((x) => String(x.id) === btn.dataset.id);
  const f = $("#vform");
  f.author.value = p.author;
  f.text.value = p.text;
  f.salt.value = p.salt;
  f.commitment.value = p.commitment;
  $("#verify").scrollIntoView({ behavior: "smooth" });
  f.requestSubmit();
});

$("#vform").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const out = $("#vout");
  const [author, salt, want] = [f.author.value.trim(), f.salt.value.trim(), f.commitment.value.trim().toLowerCase()];
  if (!isAddress(author)) return (out.className = "vout bad"), (out.textContent = "That author is not a valid 0x address.");
  if (!isHex(salt) || salt.length !== 66) return (out.className = "vout bad"), (out.textContent = "The salt must be 0x followed by 64 hex characters.");
  const got = commitmentOf(author, f.text.value, salt);
  const ok = got.toLowerCase() === want;
  out.className = `vout ${ok ? "ok" : "bad"}`;
  out.innerHTML = `<span class="mono">${got}</span><b>${ok ? "✓ Matches the sealed commitment. This is exactly what was sealed." : "✗ Does not match. This text was not what was sealed."}</b>`;
});

/* ── Make your own call: salt + commitment computed in the browser, nothing is sent anywhere ── */
const hex = (bytes) => "0x" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const UNSAFE = /["`$\\]/; // characters that would need shell escaping (and would change the hash if mangled)
let lastCall = null;

$("#mform").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const out = $("#mout");
  const author = f.author.value.trim();
  const topic = f.topic.value.trim();
  const text = f.text.value;
  const err = $("#m-err");
  const fail = (msg) => {
    out.hidden = true;
    err.hidden = false;
    err.textContent = msg;
  };
  err.hidden = true;
  if (!isAddress(author)) return fail("Enter the 0x address of the account that will seal (pnpm window status shows it).");
  if (!topic || !text.trim()) return fail("Write a topic and a prediction.");
  if (UNSAFE.test(topic) || UNSAFE.test(text)) return fail('Please avoid " ` $ and \\ so the command can be pasted into any terminal unchanged.');

  const salt = hex(crypto.getRandomValues(new Uint8Array(32)));
  const commitment = commitmentOf(author, text, salt);
  const cmd = `pnpm seal --topic "${topic}" --text "${text}" --in ${f.lock.value} --salt ${salt} --commitment ${commitment}`;
  lastCall = { author, topic, text, salt, commitment, lock: f.lock.value, createdAt: new Date().toISOString() };

  out.hidden = false;
  $("#m-commit").textContent = commitment;
  $("#m-salt").textContent = salt;
  $("#m-cmd").textContent = cmd;
});

document.addEventListener("click", async (e) => {
  if (e.target.id === "m-copy" && lastCall) {
    await navigator.clipboard.writeText($("#m-cmd").textContent);
    e.target.textContent = "✓ Copied";
    setTimeout(() => (e.target.textContent = "⧉ Copy seal command"), 1500);
  }
  if (e.target.id === "m-save" && lastCall) {
    const blob = new Blob([JSON.stringify(lastCall, null, 2)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `calledit-${lastCall.commitment.slice(2, 10)}.json` });
    a.click();
    URL.revokeObjectURL(a.href);
  }
});

load();
setInterval(tick, 1000);
setInterval(load, 60000);
