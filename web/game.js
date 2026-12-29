{
const G = window.GAME;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shuffle = (a, rnd = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mean = (id, t) => (G.means && G.means[id] || {})[t] || "", withMean = (id, t) => mean(id, t) ? `${t} (${mean(id, t)})` : t;
const adBtn = t => esc(t) + (mean("ad", t) ? `<small>${esc(mean("ad", t))}</small>` : "");
const CASES = ["bench", "devices", "oncall", "shift"], checkMean = t => CASES.map(id => mean(id, t)).find(Boolean) || "";
const choice = (attr, name, say) => `<button class="pill${say ? " say" : ""}" ${attr}>${say ? `<b>${esc(name)}</b><span>${esc(say)}</span>` : esc(name)}</button>`; // a choice with its meaning on the button
const prioTag = p => `<span class="tag${p === "P1" ? " p1" : ""}">${p} ${G.prio[p][0].toLowerCase()}</span>`;
const pick = (a, n, rnd) => shuffle(a, rnd).slice(0, n); // n random items from a bigger pool: every run plays a new set
// What went wrong comes back first. S.miss keeps, per job or exam, the places of those tasks in their list. shortcut: new tasks go at the end of a list, else an old mistake points at another task
let deck = null, prev = null, redo = false;
// deck: the round on screen. redo: a practice round with only what went wrong
const exSeen = new Set(), exSkip = new Set(); // examples done in this visit, so the lesson stops saying "do the example first"
const missOf = id => { const k = (S.miss && S.miss[id] || {}).k; return Array.isArray(k) ? k : []; };
const dropGone = (id, len) => { const k = missOf(id); if (k.some(x => !(x >= 0 && x < len))) S.miss = { ...S.miss, [id]: { ...S.miss[id], k: k.filter(x => x >= 0 && x < len) } }; }; // a list got shorter: those mistakes are gone
function wrongFirst(id, keys, n) { const m = missOf(id), last = prev && prev.id === id ? prev.k : [], k = shuffle(keys).sort((x, y) => m.includes(y) - m.includes(x) || last.includes(x) - last.includes(y)); /* mistakes first, then what you didn't just play */ return redo ? k.filter(x => m.includes(x)) : k.slice(0, n); }
function deal(id, all, n = all.length, easy) {
  if (demo) return all.slice(0, n); dropGone(id, all.length); // easy: tasks stand from easy to hard, and are played in that order. The first time, the easiest one is always there
  const m = missOf(id), first = !!easy && S.done[id] == null && !redo, k = wrongFirst(id, [...all.keys()].slice(+first), n - first);
  if (first) k.push(0);
  if (redo && !k.length) k.push(0); // a practice round is never empty, even if its mistakes are gone
  const last = prev && prev.id === id ? prev.k : [];
  if (easy) k.sort((x, y) => m.includes(y) - m.includes(x) || last.includes(x) - last.includes(y) || x - y); // mistakes first, then what you didn't just play, then easy to hard
  if (easy && last.length && k.every(x => last.includes(x))) { const keep = k.filter(x => m.includes(x)), rest = shuffle(k.filter(x => !m.includes(x))); if (rest.length > 1 && rest.every((x, i) => x === last[keep.length + i])) rest.push(rest.shift()); k.splice(0, k.length, ...keep, ...rest); } // the same tasks again: mistakes first, the rest in another order
  deck = { id, k }; return k.map(x => all[x]);
}
function dealEach(id, groups) { // one task from every group
  dropGone(id, groups.flat().length); let at = 0; const all = groups.flat(), k = groups.flatMap(g => { const keys = g.map((x, i) => at + i); at += g.length; return wrongFirst(id, keys, 1); });
  if (redo && !k.length) k.push(0);
  deck = { id, k }; return k.map(x => all[x]);
}
function mark(i, ok) { // task i of this round went right or wrong
  const k = deck && deck.k[i]; if (k == null) return;
  const old = missOf(deck.id), rest = old.filter(x => x !== k); if (ok && rest.length === old.length) return;
  S.miss = { ...S.miss, [deck.id]: { t: Date.now(), k: ok ? rest : [...rest, k].slice(-30), v: 2 } }; saveLocal();
}
// Seeded random numbers (mulberry32), so the daily shift is the same set of tickets for everyone on one day.
const seeded = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = n => Math.max(0, Math.min(100, Math.round(n)));
const VERSION = "0.17.1"; // keep equal to <Version> in src/Escalation/Escalation.csproj (CI checks it)
const PASS = 60, EXAM_PASS = 70, KEY = "escalation-save-v1";
const SHORT = ["Basics", "Helpdesk", "Desktop", "Junior", "Lead", "Admin"], N = G.stages.length;
const fresh = () => ({ v: 1, gen: 0, stage: 0, done: {}, exams: {}, xp: 0, stats: { tickets: 0, sla: 0 }, daily: {}, labs: {}, miss: {}, finished: false, cur: null });
let S = fresh();
let cleanup = null;
// Every start opens on the main screen. A job that is open stays as it is behind the other screens ("live"), and its clock stands still.
let live = false, left = Date.now(), away = 0, redraw = null; // redraw: the open page shows progress, so draw it again after a sync
const clock = () => (scr() !== "work" || askBox.open ? left : Date.now()) - away;
const ws = $("#ws"), pageEl = $("#page"), routeSvg = $("#route");
const allJobs = G.stages.flatMap((s, i) => s.jobs.map((j, k) => ({ ...j, stage: i, idx: k })));
const jobById = id => allJobs.find(j => j.id === id);
const passed = id => (S.done[id] || 0) >= PASS;
const jobsPassed = i => G.stages[i].jobs.every(j => passed(j.id)), examOpen = i => jobsPassed(i) || S.exams[i] != null; // new jobs don't close an exam somebody already tried
const examPassed = i => (S.exams[i] || 0) >= EXAM_PASS;
const unlocked = i => S.finished || i <= S.stage;
// Stage 6 came later. "finished" still means the first five stages, so a device on an older version can read the same save.
const curStage = () => S.finished ? N - 1 : S.stage;
const allDone = () => S.finished && examPassed(N - 1);

/* ---------- saving ---------- */
let cloudRef = null, saving = false, again = false;
let savedAt = "Saved in this browser.";
const setSave = t => { savedAt = t; const e = $("#save"); if (e) e.textContent = t; };
const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage may be blocked */ } };
function loadLocal() { try { const t = localStorage.getItem(KEY); return t ? upMiss(JSON.parse(t)) : null; } catch (e) { return null; } }
// 0.17.0 put a new task in Think like a script at place 3: older saved mistakes there move one up. Entries written since carry v: 2.
const upMiss = s => { const t = s && s.miss && s.miss.think; if (t && !t.v && Array.isArray(t.k)) s.miss = { ...s.miss, think: { ...t, k: t.k.map(x => x >= 3 ? x + 1 : x), v: 2 } }; return s; };
async function persist() {
  saveLocal();
  if (sync.code) { clearTimeout(sync.timer); sync.timer = setTimeout(syncNow, 600); }
  if (!cloudRef) return;
  if (saving) { again = true; return; }
  saving = true;
  try { await cloudRef.set({ state: JSON.parse(JSON.stringify(S)), at: Date.now() }); setSave("Saved to your Claude account."); }
  catch (e) { setSave("Saved in this browser."); }
  saving = false;
  if (again) { again = false; persist(); }
}
async function initCloud() {
  try {
    if (!window.claude || !window.claude.use) return;
    const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
    if (!db || !user) return;
    const id = await user.id();
    if (!id) return;
    const ref = db.doc("data/users/" + id + "/save");
    const snap = await ref.get();
    cloudRef = ref;
    const st = snap.exists ? (snap.data() || {}).state : null;
    const before = progKey(S);
    if (st) { const cur = S.cur; S = merge(S, st); S.cur = cur; } // the job that is open here stays open
    if (progKey(S) !== before) { renderAll(); if (redraw) redraw(); }
    if (progKey(S) !== progKey(st || fresh())) persist();
    setSave("Saved to your Claude account.");
  } catch (e) { setSave("Saved in this browser."); }
}

/* ---------- cross-device sync for the Windows and Android apps ----------
   The save is stored on a small Cloudflare Worker (sync/ in the repo) under a random sync code.
   Both devices merge: best score per job and exam wins, so progress from either device is kept.
   A reset raises "gen", and the higher gen replaces the older save everywhere. */
const SYNC_URL = "https://escalation-sync.escalation-game.workers.dev/v1/save/";
const SYNC_KEY = "escalation-sync-code";
const IN_APP = !!(window.chrome && window.chrome.webview) || /EscalationApp/.test(navigator.userAgent);
const DEVICE = /Android/.test(navigator.userAgent) ? "this phone" : "this PC";
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const KEEP_KEY = "escalation-sync-keep"; // the code for which "Keep the best of both" still has to reach the cloud
const sync = { code: null, status: "idle", at: null, busy: false, again: false, timer: 0, entering: false, draft: "", err: "", last: null, t0: 0, choice: null, found: "", asking: false, look: 0 };
try { sync.code = localStorage.getItem(SYNC_KEY); } catch (e) { /* no storage */ }
const fmtCode = c => c.replace(/(.{4})(?=.)/g, "$1-");
const normCode = t => t.toUpperCase().replace(/[^A-Z0-9]/g, "");
const newCode = () => { const b = new Uint8Array(12); crypto.getRandomValues(b); return [...b].map(x => ALPHA[x % ALPHA.length]).join(""); };
const sorted = o => Object.keys(o || {}).sort().map(k => [k, o[k]]);
const progKey = s => JSON.stringify([s.gen || 0, s.stage || 0, !!s.finished, sorted(s.done), sorted(s.exams), s.stats || {}, sorted(s.daily), sorted(s.labs), sorted(s.miss)]);
const sum = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
function merge(a, b) {
  if ((a.gen || 0) !== (b.gen || 0)) return Object.assign(fresh(), JSON.parse(JSON.stringify((a.gen || 0) > (b.gen || 0) ? a : b)));
  const m = upMiss(Object.assign(fresh(), JSON.parse(JSON.stringify(a)))); b = upMiss(JSON.parse(JSON.stringify(b)));
  for (const [k, v] of Object.entries(b.done || {})) m.done[k] = Math.max(m.done[k] ?? 0, +v || 0);
  for (const [k, v] of Object.entries(b.exams || {})) m.exams[k] = Math.max(m.exams[k] ?? 0, +v || 0);
  m.daily = m.daily || {};
  for (const [k, v] of Object.entries(b.daily || {})) m.daily[k] = Math.max(m.daily[k] ?? 0, +v || 0);
  m.labs = m.labs || {};
  for (const [k, v] of Object.entries(b.labs || {})) if (Math.abs(v) > Math.abs(m.labs[k] || 0)) m.labs[k] = v; // the last tick or untick wins
  m.miss = m.miss || {};
  for (const [k, v] of Object.entries(b.miss || {})) if (v && Array.isArray(v.k) && (v.t || 0) > (m.miss[k]?.t || 0)) m.miss[k] = v; // the device where this was played last knows best
  m.stage = Math.max(a.stage || 0, b.stage || 0);
  m.finished = !!(a.finished || b.finished);
  m.stats = { tickets: Math.max(a.stats?.tickets || 0, b.stats?.tickets || 0), sla: Math.max(a.stats?.sla || 0, b.stats?.sla || 0) };
  m.xp = sum(m.done) + 2 * sum(m.exams);
  return m;
}
const timeOf = d => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
// What the cloud shows. A sync that is done within a second doesn't make it flicker.
const syncState = () => !sync.code ? "off" : sync.status === "ok" || sync.status === "err" ? sync.status : sync.last && Date.now() - sync.t0 < 1000 ? sync.last : "busy";
const SYNC_WORD = { off: "off", ok: "up to date", busy: "working", err: "didn't work" };
async function syncNow() {
  const code = sync.code;
  if (!code) return;
  if (sync.busy) { sync.again = true; renderSync(); return; }
  sync.busy = true; sync.last = sync.status === "busy" ? sync.last : sync.status === "idle" ? null : sync.status; sync.status = "busy"; sync.t0 = Date.now(); renderSync(); setTimeout(renderSync, 1050);
  const gone = () => sync.code !== code; // turned off, or another code, while this one was on its way
  try {
    const r = await fetch(SYNC_URL + code, { cache: "no-store" });
    let remote = null;
    if (r.ok) { remote = await r.json().then(x => x.state).catch(() => null); if (!remote || typeof remote !== "object") throw new Error("the server gave an answer the game can't read"); }
    else if (r.status !== 404) throw new Error("the server answered " + r.status);
    if (!gone()) {
      if (remote && (remote.gen || 0) > (S.gen || 0) && keeping() === code) { S.gen = remote.gen; saveLocal(); } // just chose to keep everything: a reset on the other device in between doesn't empty it
      const merged = remote ? merge(S, remote) : S;
      merged.cur = S.cur;
      if (progKey(merged) !== progKey(S)) { S = merged; saveLocal(); renderAll(); if (redraw) redraw(); }
      if (!remote || progKey(remote) !== progKey(S)) {
        const p = await fetch(SYNC_URL + code, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: { ...S, cur: null } }) });
        if (!p.ok) throw new Error("the server answered " + p.status);
      }
      if (!gone()) keeping(null);
      sync.status = "ok"; sync.at = new Date(); sync.why = "";
    }
  } catch (e) {
    sync.status = "err"; sync.why = /^the server/.test(e && e.message) ? e.message : "no connection";
  }
  sync.busy = false;
  if (gone()) sync.status = sync.code ? "busy" : "idle";
  renderSync();
  if (sync.again || (gone() && sync.code)) { sync.again = false; syncNow(); }
}
function keeping(c) { try { if (c) localStorage.setItem(KEEP_KEY, c); else if (c === null) localStorage.removeItem(KEEP_KEY); return localStorage.getItem(KEEP_KEY); } catch (e) { return null; } }
function setCode(c) { sync.code = c; keeping(null); try { if (c) localStorage.setItem(SYNC_KEY, c); else localStorage.removeItem(SYNC_KEY); } catch (e) { /* no storage */ } }
const hasProgress = s => [s.done, s.exams, s.daily, s.labs].some(o => Object.keys(o || {}).length) || !!s.stage;
const inShort = s => { const n = allJobs.filter(j => ((s.done || {})[j.id] || 0) >= PASS).length, x = G.stages.filter((_, i) => ((s.exams || {})[i] || 0) >= EXAM_PASS).length; return `stage ${s.finished ? N : (s.stage || 0) + 1}, ${n} ${n === 1 ? "job" : "jobs"} and ${x} ${x === 1 ? "exam" : "exams"} passed`; };
// Looks up a code. Returns what went wrong, "" when it is connected or waits for the player's choice, or null when the player gave up.
async function connectCode(raw) {
  const look = ++sync.look; // Cancel or leaving the page raises it: then this answer comes too late
  const c = normCode(raw);
  if (!/^[A-HJKMNP-Z2-9]{12}$/.test(c)) return "A sync code has 12 letters and digits, like ABCD-EFGH-JK23.";
  let remote;
  try {
    const r = await fetch(SYNC_URL + c, { cache: "no-store" });
    if (look !== sync.look) return null;
    if (r.status === 404) return "No save found for that code. Check it, or turn on sync on the other device first.";
    if (!r.ok) return "The sync server answered " + r.status + ". Try again in a minute.";
    remote = await r.json().then(x => x.state).catch(() => null);
  } catch (e) { return look !== sync.look ? null : "No connection to the sync server. Check the internet and try again."; }
  if (look !== sync.look) return null;
  if (!remote || typeof remote !== "object") return "That save can't be read. Check the code and try again.";
  if (hasProgress(S) && hasProgress(remote) && progKey(S) !== progKey(remote)) sync.choice = { c, remote };
  else join(c, remote, hasProgress(S));
  return "";
}
// A reset raises "gen", and normally the higher one replaces the other save. Someone who types a code wants to keep
// progress, so this device takes over the counter of the code. With a higher one, the other devices would see a reset
// and drop what they didn't sync yet. "both" keeps every best score, otherwise the save of the code comes in whole.
function join(c, remote, both) {
  const cur = S.cur, gen = remote.gen || 0;
  S = both ? merge({ ...S, gen }, { ...remote, gen }) : Object.assign(fresh(), remote);
  S.cur = cur; saveLocal(); setCode(c); if (both) keeping(c); tipOff("moved"); tipOff("offer"); openSt = null;
  Object.assign(sync, { choice: null, entering: false, draft: "", err: "", status: "idle", last: null, found: inShort(S) });
  syncNow();
}

/* The sync page, behind the cloud. */
function syncPage() {
  const other = DEVICE === "this PC" ? "phone" : "PC";
  if (sync.choice) return `<section class="card"><h2>Both have progress</h2>
      <dl class="two"><dt>On ${DEVICE}</dt><dd>${inShort(S)}</dd><dt>With this code</dt><dd>${inShort(sync.choice.remote)}</dd></dl>
      <p>What do you want to keep?</p>
      <div class="row"><button class="btn" id="syBoth">Keep the best of both</button><button class="btn ghost" id="syTheirs">Only what's with the code</button><button class="btn ghost" id="syX">Cancel</button></div>
      <p class="muted small">The best of both keeps your highest score for every job and exam, so nothing gets lost.</p></section>`;
  if (!sync.code && sync.entering) return `<section class="card"><h2>Type the code of your other device</h2>
      <p class="muted" id="syHint">You find it on that device: open Escalation and tap the cloud at the top. No code there yet? Turn on sync there first.</p>
      <div class="ctl"><input type="text" id="syCode" placeholder="ABCD-EFGH-JK23" aria-label="Sync code" aria-describedby="${sync.err ? "syErr " : ""}syHint" value="${esc(sync.draft)}" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn" id="syGo">Connect</button></div>
      ${sync.err ? `<p class="syerr" id="syErr" role="alert">${esc(sync.err)}</p>` : ""}
      <div class="row"><button class="btn ghost" id="syX">${stack[0] === "welcome" ? "Start without a code" : "Cancel"}</button></div></section>`;
  if (!sync.code) return `<section class="card"><h2>Play on your PC and your phone</h2>
      <p>Sync keeps the same progress on both.</p>
      <ol class="steps"><li>Turn on sync here. You get a code.</li><li>Open Escalation on your ${other}, tap the cloud at the top and type the code.</li></ol>
      <div class="row"><button class="btn" id="syOn">Turn on sync</button><button class="btn ghost" id="syHave">I have a code</button></div></section>`;
  const [t, x] = sync.status === "ok" ? ["Everything is synced", `Last time: ${timeOf(sync.at)}.`]
    : sync.status === "err" ? ["Not synced yet", `What went wrong: ${esc(sync.why)}. Your progress is safe on ${DEVICE}. The game tries again when you're online and after your next job.`]
    : ["Syncing…", "This takes a few seconds."];
  return `${sync.found ? `<section class="card"><h2>Connected</h2><p>You're at ${sync.found}.</p><div class="row"><button class="btn" id="syCont">Continue</button></div></section>` : ""}
    <section class="card"><h2 class="sy-${syncState()}">${t}</h2><p class="muted">${x}</p>
      <p style="margin:14px 0 0">Your sync code</p><div class="sycode">${fmtCode(sync.code)}</div>
      <p class="muted">On your other device, tap the cloud at the top, choose "I have a code" and type it.</p>
      <div class="row"><button class="btn${sync.found ? " ghost" : ""}" id="syNow">Sync now</button><button class="btn ghost" id="syCopy">Copy code</button><button class="btn ghost" id="syOff">Turn off</button></div>
      <p class="muted small">Keep the code private. Anyone who has it can load or change this save.</p></section>`;
}
const noCode = () => { sync.look++; Object.assign(sync, { entering: false, asking: false, choice: null, err: "" }); };
function bindSync() {
  const on = (id, fn) => { const b = $("#" + id, pageEl); if (b) b.onclick = fn; };
  on("syOn", () => { setCode(newCode()); tipOff("offer"); sync.status = "idle"; sync.last = null; syncNow(); $("#syCopy", pageEl).focus({ preventScroll: true }); });
  on("syHave", () => { sync.err = ""; sync.entering = true; renderPage(); $("#syCode", pageEl).focus(); });
  on("syX", () => { noCode(); if (stack[0] === "welcome") return startNew(); renderPage(); $("#syHave", pageEl).focus({ preventScroll: true }); });
  on("syGo", async () => {
    const b = $("#syGo", pageEl); if (sync.asking) return;
    sync.asking = true; b.textContent = "Checking…"; $("#syErr", pageEl)?.remove(); const r = await connectCode($("#syCode", pageEl).value);
    if (r === null) return;
    sync.asking = false; sync.err = r;
    renderPage(); const f = $("#syCode,#syBoth,#syCont", pageEl); if (f) f.focus({ preventScroll: true });
  });
  on("syBoth", () => { join(sync.choice.c, sync.choice.remote, true); $("#syCont", pageEl).focus({ preventScroll: true }); });
  on("syTheirs", () => ask(`Replace what's on ${DEVICE}?`, `You lose what you have here: ${inShort(S)}.`, "Go back", "Replace it", () => { join(sync.choice.c, sync.choice.remote, false); $("#syCont", pageEl).focus({ preventScroll: true }); }));
  on("syCont", () => show(["home"]));
  on("syNow", () => syncNow());
  on("syCopy", async e => { try { await navigator.clipboard.writeText(fmtCode(sync.code)); e.target.textContent = "Copied"; } catch (err) { e.target.textContent = "Copy failed"; } });
  on("syOff", () => ask(`Stop syncing on ${DEVICE}?`, "Your progress stays here and in the cloud. With the code you can connect again.", "Keep syncing", "Turn off", () => { setCode(null); sync.status = "idle"; sync.found = ""; renderSync(); $("#syOn", pageEl).focus({ preventScroll: true }); }));
  const inp = $("#syCode", pageEl);
  if (inp) { inp.oninput = () => { sync.draft = inp.value; }; inp.onkeydown = e => { if (e.key === "Enter") $("#syGo", pageEl).click(); }; }
}
function renderSync() { renderTop(); if (scr() === "sync" || scr() === "settings") renderPage(); }
if (IN_APP) {
  document.addEventListener("visibilitychange", () => { if (!document.hidden) syncNow(); });
  window.addEventListener("online", () => syncNow());
}

/* ---------- screens and Back ----------
   "stack" is the way back: ["home", "jobs", "work"] means Back goes from the open job to Jobs, then to Home, then out of the app.
   settle() makes the browser's history equally long, so the back gesture of the phone does the same as the Back button. */
let stack = ["home"], depth = 0, moving = 0;
const scr = () => stack[stack.length - 1], tops = {}; // tops: how far each screen was scrolled
function settle() {
  if (moving) return;
  try {
    const want = stack.length - 1;
    if (depth > want) {
      moving = setTimeout(() => { moving = 0; depth = (history.state || {}).d || 0; }, 2000); // a browser that ignores too many steps in a row
      return history.go(want - depth);
    }
    if (depth === want) history.replaceState({ d: depth, s: stack }, "");
    while (depth < want) history.pushState({ d: ++depth, s: stack.slice(0, depth + 1) }, "");
  } catch (e) { clearTimeout(moving); moving = 0; /* sandboxed page */ }
}
window.addEventListener("popstate", () => {
  const h = history.state || {};
  depth = h.d || 0;
  if (moving) { clearTimeout(moving); moving = 0; return settle(); }
  if (askBox.open) { askShut(); return settle(); } // Back closes the question first
  if (depth < stack.length - 1) return show(stack.slice(0, depth + 1), true);
  if (h.s && (h.s[h.s.length - 1] !== "work" || live)) show(h.s, true); else settle(); // the browser's forward button
});
try { history.scrollRestoration = "manual"; } catch (e) { /* not supported */ }
const isNew = () => !hasProgress(S) && !S.gen && !S.cur && !sync.code; // never played: gets the welcome page
function show(next, back) {
  const was = scr();
  tops[was] = scrollY;
  if (next[0] === "welcome" && !isNew()) next = ["home", ...next.slice(1)];
  if (was === "work" && next[next.length - 1] !== "work") left = Date.now();
  if (was !== "work" && next[next.length - 1] === "work") away += Date.now() - left;
  if (was === "sync" && next[next.length - 1] !== "sync") { noCode(); sync.found = ""; }
  stack = next; settle();
  const at = scr(), work = at === "work";
  ws.hidden = !work; pageEl.hidden = work; if (work) pageEl.innerHTML = "";
  document.documentElement.dataset.scr = at;
  renderAll();
  scrollTo(0, back ? tops[at] || 0 : 0);
  const job = back && was === "work" && S.cur && S.cur.t === "job" && $(`[data-job="${S.cur.id}"]`, pageEl);
  (job || $("#ttl")).focus({ preventScroll: true });
}
const tab = t => show(t === "home" ? ["home"] : ["home", t]);
const sub = t => show([...stack, t]);
const goBack = () => show(stack.length > 1 ? stack.slice(0, -1) : ["home"], true);
$("#back").onclick = goBack;
$$("#tabs [data-tab]").forEach(b => b.onclick = () => tab(b.dataset.tab));
$("#gear").onclick = () => sub("settings");
$("#cloud").onclick = () => sub("sync");
function resume() { show([...stack, "work"], true); }
function renderAll() {
  if (scr() === "welcome" && !isNew()) return show(["home"]); // progress came in from elsewhere
  renderTop(); drawRoute(); renderPage();
}

function titleOf(c) {
  if (c.t === "job" && jobById(c.id)) return jobById(c.id).title;
  if (c.t === "exam") return G.stages[c.st].cert + " exam";
  if (c.t === "end") return "Your career";
  if (c.t === "daily") return "Daily shift";
  if (c.t === "redo") return "Practice: " + redoName(c.id);
  if (c.t === "ready") return OUTSIDE;
  return "Escalation";
}

/* ---------- the blue bar and the career route ---------- */
const TITLES = { jobs: "Jobs", progress: "Progress", settings: "Settings", sync: "Sync" };
const CLOUD = '<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11.6 3.5 3.5 0 0 0 7 18.5z"/>';
const CLOUDS = { off: CLOUD + '<path d="M4 4l16 17"/>', ok: CLOUD + '<path d="m9.2 14 2 2 3.6-3.8"/>', busy: CLOUD + '<path d="M9 14h.01M12 14h.01M15 14h.01"/>', err: CLOUD + '<path d="M12 11.2v2.6M12 16h.01"/>' };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
function renderTop() {
  const at = scr(), t = at === "work" ? titleOf(S.cur || {}) : TITLES[at] || "Escalation";
  if ($("#ttl").textContent !== t) $("#ttl").textContent = t;
  $("#rank").textContent = G.ranks[allDone() ? N : curStage()];
  $$("#tabs [data-tab]").forEach(b => b.dataset.tab === at ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  const c = $("#cloud"), st = syncState();
  c.hidden = !IN_APP;
  if (IN_APP && c.dataset.st !== st) { c.dataset.st = st; c.innerHTML = svg(CLOUDS[st]); c.setAttribute("aria-label", "Sync: " + SYNC_WORD[st]); c.title = "Sync: " + SYNC_WORD[st]; }
}
function drawRoute() {
  const W = routeSvg.clientWidth, H = routeSvg.clientHeight;
  if (!W) return;
  const m = Math.max(34, Math.min(80, W * 0.08)), y = 40;
  const x = i => m + i * (W - 2 * m) / (N - 1);
  const narrow = matchMedia("(max-width:600px)").matches;
  const f = routeSvg.contains(document.activeElement) && document.activeElement.matches(":focus-visible") && document.activeElement.dataset.st;
  let h = "";
  for (let i = 0; i < N - 1; i++) {
    const lit = i < curStage();
    h += `<line x1="${x(i)}" y1="${y}" x2="${x(i + 1)}" y2="${y}" stroke="${lit ? "#ffd84a" : "rgba(255,255,255,.35)"}" stroke-width="${lit ? 5 : 3}" stroke-linecap="round" ${lit ? "" : 'stroke-dasharray="2 8"'}/>`;
  }
  for (let i = 0; i < N; i++) {
    const done = examPassed(i), cur = i === curStage() && !allDone(), lock = !unlocked(i), seen = i === curStage();
    const fill = done ? "#ffd84a" : cur ? "#ffffff" : lock ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.85)";
    const port = done ? "#2f2500" : cur ? "#1f45d3" : "rgba(255,255,255,.4)";
    const w = narrow ? 40 : 54, hh = narrow ? 26 : 30;
    let ports = "";
    for (let p = 0; p < 4; p++) ports += `<rect x="${x(i) - w / 2 + 8 + p * ((w - 16) / 4)}" y="${y - 3}" width="${(w - 16) / 4 - 3}" height="7" rx="1.5" fill="${port}"/>`;
    const led = done ? "#2f2500" : cur ? "#0a7f6a" : "transparent";
    const label = narrow ? SHORT[i] : G.stages[i].name;
    h += `<g class="st${lock ? " lock" : ""}" data-st="${i}" tabindex="0" role="button" aria-label="Stage ${i + 1}: ${esc(G.stages[i].name)}${lock ? " (locked)" : ""}">
      <rect x="${x(i) - w / 2 - 6}" y="${y - hh / 2 - 8}" width="${w + 12}" height="${hh + 54}" fill="transparent"/>
      ${seen ? `<rect x="${x(i) - w / 2 - 5}" y="${y - hh / 2 - 5}" width="${w + 10}" height="${hh + 10}" rx="9" fill="none" stroke="#ffd84a" stroke-width="2"/>` : ""}
      <rect x="${x(i) - w / 2}" y="${y - hh / 2}" width="${w}" height="${hh}" rx="6" fill="${fill}" stroke="${lock ? "rgba(255,255,255,.45)" : "none"}" stroke-dasharray="${lock ? "4 4" : ""}"/>
      ${ports}<circle cx="${x(i) + w / 2 - 7}" cy="${y - hh / 2 + 6}" r="2.6" fill="${led}"/>
      <text x="${x(i)}" y="${y + hh / 2 + (narrow ? 18 : 22)}" text-anchor="middle" opacity="${lock ? .7 : 1}"${narrow && (seen || cur) ? ' style="font-weight:800"' : ""}>${esc(label)}</text>
    </g>`;
  }
  routeSvg.innerHTML = h;
  if (f) $(`[data-st="${f}"]`, routeSvg).focus({ preventScroll: true });
  // large text or a narrow screen: when names run into each other, only the current stage keeps its name
  const names = $$("text", routeSvg), fs = parseFloat(getComputedStyle(names[0]).fontSize);
  if (fs > 16) names.forEach(t => t.setAttribute("y", y + (narrow ? 13 : 15) + 5 + fs * .9)); // large text: clear of the icon
  const wide = t => t.getComputedTextLength() / 2;
  if (names.some((t, i) => i && wide(t) + wide(names[i - 1]) > x(1) - x(0))) names.forEach((t, i) => i !== curStage() && t.remove());
}
const routeRO = new ResizeObserver(drawRoute);
routeRO.observe(routeSvg);
document.fonts.ready.then(drawRoute); // the real font is wider
routeSvg.addEventListener("click", e => { const g = e.target.closest(".st"); if (g) pickStage(+g.dataset.st); });
routeSvg.addEventListener("keydown", e => { const g = e.target.closest(".st"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pickStage(+g.dataset.st); } });
let openSt = null; // the stages that are unfolded on the Jobs screen; null: only the current one
function pickStage(i) {
  openSt = new Set([i]); tab("jobs");
  const s = $(`details[data-s="${i}"]`, pageEl); s.scrollIntoView(); $("summary", s).focus({ preventScroll: true });
}

/* ---------- job rows: an icon and words, never only a color ---------- */
const MARK = { ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', bad: '<path d="M12 5.5v8M12 18h.01"/>', none: '<circle cx="12" cy="12" r="7"/>', pause: '<path d="M9 7v10M15 7v10"/>', lock: '<path d="M7 11h10v8H7zM9 11V8a3 3 0 0 1 6 0v3"/>' };
const row = (k, title, state, attr, o = {}) => `<li><button class="jb${o.cls || ""}" ${attr} ${o.off ? "disabled" : ""}><i class="mk ${k}">${svg(MARK[k])}</i><span>${esc(title)}<br><small>${esc(state)}</small></span>${o.act ? `<b class="go">${o.act}</b>` : ""}</button></li>`;
const isLive = c => live && Object.keys(c).every(k => c[k] === S.cur[k]);
const paused = () => live && !demo && (touched || S.cur.t !== "redo"); // an example never shows as Paused, a practice round only once you did something
function jobRow(j, act) {
  const s = S.done[j.id], at = `data-job="${j.id}"`;
  if (isLive({ t: "job", id: j.id }) && paused()) return row("pause", j.title, s == null ? "Paused" : `Paused. ${s >= PASS ? "Passed before, best" : "Best so far"} ${s}`, at, { act: act && "Continue" });
  if (s == null) return row(unlocked(j.stage) ? "none" : "lock", j.title, unlocked(j.stage) ? "Not started" : "Locked", at, { off: !unlocked(j.stage) });
  return s >= PASS ? row("ok", j.title, "Passed, best " + s, at) : row("bad", j.title, `${act ? "" : "Not passed yet. "}Best ${s}, you need ${PASS}`, at, { act: act && "Try again" });
}
function examRow(i, act) {
  const s = S.exams[i], at = `data-exam="${i}"`, name = G.stages[i].cert + " exam", n = G.stages[i].jobs.length;
  if (isLive({ t: "exam", st: i }) && paused()) return row("pause", name, s == null ? "Paused" : `Paused. ${examPassed(i) ? "Passed before, best" : "Best so far"} ${s}`, at, { act: act && "Continue" });
  if (examPassed(i)) return row("ok", name, "Passed, best " + s, at);
  if (!unlocked(i) || !examOpen(i)) return row("lock", name, (s == null ? "" : `Best ${s}, you need ${EXAM_PASS}. `) + `Pass all ${n} jobs first`, at, { off: 1 });
  return s == null ? row("none", name, "Not started", at, { cls: " exam" }) : row("bad", name, `${act ? "" : "Not passed yet. "}Best ${s}, you need ${EXAM_PASS}`, at, { act: act && "Try again" });
}
const lowest = st => allJobs.filter(j => j.stage === st).sort((a, b) => (S.done[a.id] || 0) - (S.done[b.id] || 0)).slice(0, 3).map(j => jobRow(j)).join("");
const openRow = (c, act) => c.t === "job" ? jobRow(jobById(c.id), act) : c.t === "exam" ? examRow(c.st, act) : row("pause", titleOf(c), "Paused", 'id="pgLive"', { act: act && "Continue" });
function bindJobs(box) {
  $$(".jb[data-job]", box).forEach(b => b.onclick = () => leaveFor({ t: "job", id: b.dataset.job }, () => openJob(b.dataset.job)));
  $$(".jb[data-redo]", box).forEach(b => b.onclick = () => leaveFor({ t: "redo", id: b.dataset.redo }, () => openRedo(b.dataset.redo)));
  $$(".jb[data-exam]", box).forEach(b => b.onclick = () => leaveFor({ t: "exam", st: +b.dataset.exam }, () => openExam(+b.dataset.exam)));
}
const realList = st => `<ul class="real">${st.real.map(r => `<li>${r.u ? `<a href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.t)}</a>` : `<strong>${esc(r.t)}</strong>`}<span>${esc(r.d)}</span></li>`).join("")}</ul>`;

/* ---------- the screens ---------- */
// What "continue" means: the job that is still open, else the one you left without passing it, else the next step.
function continueTo() {
  const c = S.cur || {};
  if (paused() || (c.t === "job" && jobById(c.id) && unlocked(jobById(c.id).stage) && !passed(c.id)) || (c.t === "exam" && G.stages[c.st] && unlocked(c.st) && examOpen(c.st) && !examPassed(c.st))) return c;
  return nextTarget();
}
// Small notes that show once on this device.
const tipsOff = new Set();
const tipShut = k => { try { return tipsOff.has(k) || !!localStorage.getItem("escalation-tip-" + k); } catch (e) { return tipsOff.has(k); } };
function tipOff(k) { tipsOff.add(k); try { localStorage.setItem("escalation-tip-" + k, "1"); } catch (e) { /* no storage */ } }

const HOW = `<ol class="steps"><li>Read a short lesson.</li><li>Do the job. A score of ${PASS} is a pass.</li><li>Pass all the jobs and the exam of a stage, and you get promoted.</li></ol>`;
const stepsDone = () => allJobs.filter(j => passed(j.id)).length + G.stages.filter((s, i) => examPassed(i)).length;
const meter = (n, of, label) => `<div class="meter" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(n / of * 100)}"><i style="width:${n / of * 100}%"></i></div>`;
// Jobs that a later version added to a stage you had finished.
const lateJobs = () => allJobs.filter(j => (j.stage < curStage() || allDone()) && S.done[j.id] == null);
// Jobs that came with an update in the stage you're in, when you had already passed all the others.
const newHere = s => { const l = s.jobs.filter(j => !passed(j.id)); return l.length && l.length < s.jobs.length && l.every(j => j.since) ? l.length : 0; };

const PAGES = {
  welcome: () => `<section class="wel"><h2>Learn IT support from zero</h2><p>You start with your first PC and can work up to administrator.</p>${HOW}<p class="muted">Something goes wrong? You can always try again.</p>
    <button class="btn" id="wlGo">Start my first job</button>${IN_APP ? '<button class="btn ghost" id="wlCode">I already play on another device</button>' : ""}</section>`,
  wait: () => `<p class="muted" role="status">Looking for your progress…</p>`,
  home: () => {
    const c = continueTo(), j = c.t === "job" && jobById(c.id), st = curStage(), s = G.stages[st], first = !hasProgress(S);
    const pz = paused(), inStage = s.jobs.filter(j => passed(j.id)).length, todo = s.jobs.length - inStage, late = lateJobs().length, wrong = redoList(), after = pz && nextTarget();
    const best = c.t === "job" ? S.done[c.id] : c.t === "exam" ? S.exams[c.st] : null;
    const label = pz ? "Paused" : c.t === "end" ? "You passed every exam" : best != null ? "Not passed yet" : first ? "Your first job" : c.t === "exam" ? "Next: the exam" : "Next job";
    const text = pz ? "You left this halfway. Nothing goes on while you're away. It's gone when you start something else or close the game."
      : best != null && j ? `Your best is ${best}, you need ${PASS}. Read the lesson first, then try once more.`
      : best != null ? `Your best is ${best}, you need ${EXAM_PASS}. Read the lessons below again first: your mistakes came from there.`
      : j ? j.intro : c.t === "exam" ? `Pass it with ${EXAM_PASS} or more to finish stage ${c.st + 1}.` : "Look back at your scores, and see where to go from here.";
    return `${!first && !tipShut("moved") ? `<section class="card tip"><p><strong>New: separate screens.</strong> All jobs, also the ones to retry, are under Jobs. Your scores are under Progress.${IN_APP ? " Sync is the cloud at the top." : ""}</p><button class="btn ghost" id="tipOk">OK</button></section>` : ""}
      ${pz ? `<section class="note"><span class="who">Paused</span><b>${esc(titleOf(c))}</b><p>${esc(text)}</p><button class="btn" id="hmGo">Continue</button></section>` : ""}
      ${wrong.length ? `${pz && S.cur.t === "redo" ? "" : `<section class="${pz ? "card" : "note"}"><span class="who">${pz ? "Then" : "Do this first"}</span><b>What went wrong last time</b><p>Only the tasks you got wrong, without a score. Do one right and it's gone from here.</p><button class="btn${pz ? " ghost" : ""}" id="hmRedo">Practise</button></section>`}<section class="card"><h2>To do again</h2><ol class="jobs">${wrong.slice(0, 3).map(id => redoRow(id)).join("")}</ol>${wrong.length > 3 ? `<p class="muted newer">And ${wrong.length - 3} more under Jobs.</p>` : ""}</section>` : ""}
      ${pz && after && after.t !== "end" && !isLive(after) ? `<section class="card"><h2>After that</h2><ol class="jobs">${openRow(after, true)}</ol></section>` : ""}
      ${pz ? "" : `<section class="${wrong.length ? "card nextup" : "note"}"><span class="who">${label}</span><b>${esc(titleOf(c))}</b><p>${esc(text)}</p><button class="btn${wrong.length ? " ghost" : ""}" id="hmGo">${pz ? "Continue" : c.t === "end" ? "See your career" : best != null && j ? "Read the lesson" : best != null ? "Try again" : "Start"}</button></section>`}
      ${!pz && best != null && !j ? `<section class="card"><h2>Read these again first</h2><ol class="jobs">${examJobs(c.st)}</ol></section>` : ""}
      <section class="card">${allDone() ? `<h2>You reached the top</h2><p>You're a full administrator in the game. Want to use it outside the game too? There are ideas for every skill you learned.</p>${outBtn}`
        : `<h2>Your goal: ${esc(G.ranks[st + 1])}</h2>${(l => l ? `<p class="muted">L${l} is the ${["", "first", "second", "third"][l]} support line of real IT, ${["", "the one that answers the first call", "the one that takes what L1 can't solve", "the one for the hardest problems"][l]}. It's not a stage number.</p>` : "")(+(/\(L(\d)\)/.exec(G.ranks[st + 1]) || [])[1] || 0)}${meter(inStage, s.jobs.length + 1, "Progress to your next promotion")}<p>${todo && S.exams[st] != null ? `Pass ${todo} more ${todo === 1 ? "job" : "jobs"} in this stage. You tried the ${esc(s.cert)} exam before, so it's open already.` : todo ? `Pass ${todo} more ${todo === 1 ? "job" : "jobs"}, then the ${esc(s.cert)} exam.${newHere(s) ? ` ${newHere(s) === 1 ? "It's" : "They're"} new in this stage and count${newHere(s) === 1 ? "s" : ""} for the exam.` : ""}` : `All jobs passed. Only the ${esc(s.cert)} exam is left.`}</p>`}
        ${late ? `<p class="muted newer">There ${late === 1 ? "is 1 new job" : `are ${late} new jobs`}${allDone() ? "" : late === 1 ? " in an earlier stage" : " in earlier stages"}. You find ${late === 1 ? "it" : "them"} under Jobs.</p>` : ""}</section>
      ${dailyOpen() ? `<section class="card"><h2>Something extra</h2><ol class="jobs">${dailyRow()}</ol></section>` : ""}
      ${IN_APP && !sync.code && stepsDone() && !tipShut("offer") && tipShut("moved") ? `<section class="card"><h2>Also play on your ${DEVICE === "this PC" ? "phone" : "PC"}?</h2><p>With sync, both keep the same progress.</p><div class="row"><button class="btn ghost" id="ofGo">Set up sync</button><button class="btn ghost" id="ofNo">Not now</button></div></section>` : ""}`;
  },
  jobs: () => {
    const open = openSt || (openSt = new Set([curStage()])), late = lateJobs();
    const again = G.stages.flatMap((s, i) => [...allJobs.filter(j => j.stage === i && S.done[j.id] != null && !passed(j.id)).map(j => ({ t: "job", id: j.id })), ...(S.exams[i] != null && !examPassed(i) && examOpen(i) ? [{ t: "exam", st: i }] : [])]).filter(c => !isLive(c));
    const box = (t, text, rows) => rows.length ? `<section><h2>${t}</h2>${text ? `<p class="muted">${text}</p>` : ""}<ol class="jobs">${rows.join("")}</ol></section>` : "";
    return `${hasProgress(S) ? `<p class="muted lead">Play anything again. Your best score stays.</p>` : ""}
      ${box("Paused", "It's gone when you start something else or close the game.", paused() ? [openRow(S.cur, 1)] : [])}
      ${box("What went wrong", "Only those tasks, without a score.", redoList().filter(id => !(isLive({ t: "redo", id }) && paused())).map(id => redoRow(id, 1)))}
      ${box("Try again", "", again.map(c => openRow(c, 1)))}
      ${box(allDone() ? "New jobs" : "New in earlier stages", "These jobs were added after you passed the exam.", late.map(j => jobRow(j)))}
      <section><h2>All stages</h2>${G.stages.map((s, i) => {
        const n = s.jobs.filter(j => passed(j.id)).length, lock = !unlocked(i);
        return `<details class="labs" data-s="${i}" ${open.has(i) ? "open" : ""}><summary><h3>${i + 1}. ${esc(s.name)}</h3><small>${lock ? "Locked" : `${n} of ${s.jobs.length} jobs${examPassed(i) ? ", exam " + S.exams[i] : S.exams[i] != null ? ", exam not passed" : ""}`}</small></summary><p class="muted">${lock ? lockText(i) : esc(s.blurb)}</p><ol class="jobs">${allJobs.filter(j => j.stage === i).map(j => jobRow(j)).join("")}${examRow(i)}</ol></details>`; }).join("")}</section>`;
  },
  progress: () => {
    const nJobs = allJobs.filter(j => passed(j.id)).length, nEx = G.stages.filter((s, i) => examPassed(i)).length, tk = S.stats.tickets;
    return `<section class="card"><h2>${esc(G.ranks[allDone() ? N : curStage()])}</h2>${meter(nJobs + nEx, allJobs.length + N, "The whole way to full administrator")}<p>${allDone() ? nJobs < allJobs.length ? `${nJobs} of ${allJobs.length} jobs passed. The new ones are extra.` : "Every job and every exam passed." : `${nJobs + nEx} of ${allJobs.length + N} steps to full administrator: every job and every exam counts as one step.`}</p><p class="muted">L1, L2 and L3 in some job titles are the support lines of real IT: L1 answers the first call, L2 takes what L1 can't solve, L3 the hardest. They are not the stage numbers.</p>
        ${nJobs || nEx || tk ? `<div class="stats"><div><b>${nJobs}</b><span>of ${allJobs.length} jobs passed</span></div><div><b>${nEx}</b><span>of ${N} exams passed</span></div><div><b>${S.xp.toLocaleString("en")}</b><span>XP from your best scores</span></div><div><b>${tk ? Math.round(S.stats.sla / tk * 100) + "%" : "–"}</b><span>${tk ? `of ${tk} live tickets closed in time` : "no live tickets yet"}</span></div></div>` : `<p class="muted">Your scores appear here after your first job.</p>`}</section>
      <section class="card"><h2>Certificates</h2><ul class="certs">${G.stages.map((s, i) => `<li class="${examPassed(i) ? "got" : ""}"><b>${esc(s.cert)}</b><span>${examPassed(i) ? "Passed: " + S.exams[i] : S.exams[i] != null ? `Best ${S.exams[i]}, not passed` : "Not yet"}</span></li>`).join("")}</ul></section>
      ${examPassed(0) || labCount() ? `<section class="card"><h2>${OUTSIDE}</h2><p class="muted">You don't need this: everything you have to know is in the game. It's for those who also like to work with real equipment.${labCount() ? ` You did ${labCount()} so far.` : ""}</p>${outBtn}</section>` : ""}`;
  },
  sync: syncPage,
  settings: () => `${IN_APP ? `<section class="card"><h2>Sync</h2><p>${{ off: `Off. Your progress is saved on ${DEVICE}.`, ok: "Your progress is up to date on all your devices.", busy: "Syncing…", err: `Not synced yet. Your progress is safe on ${DEVICE}.` }[syncState()]}</p><button class="btn ghost" id="stSync">${sync.code ? "Open sync" : "Set up sync"}</button></section>`
      : `<section class="card"><h2>Your progress</h2><p id="save">${esc(savedAt)}</p></section>`}
    <section class="card"><h2>How the game works</h2>${HOW}<p class="muted">You can play everything again. Your best score stays.</p></section>
    <section class="card"><h2>Version</h2><p>Escalation ${VERSION}</p>${IN_APP ? `<a class="btn ghost" href="https://github.com/Ven-triloquist/escalation/releases/latest" target="_blank" rel="noopener">Check for updates</a>` : ""}</section>
    <section class="card"><h2>About</h2><p class="muted">Every person, company, domain and address in this game is made up. Contoso is Microsoft's own sample company name. The certificates are game certificates, not real ones.</p></section>
    <section class="card"><h2>Start over</h2><p class="muted">This erases all your progress${sync.code ? ", also on your other synced devices" : ""}.</p><button class="btn ghost" id="reset">Reset progress</button></section>`
};
function renderPage() {
  const at = scr(); if (at === "work") return;
  const f = pageEl.contains(document.activeElement) && document.activeElement, was = f && (f.id ? "#" + f.id : f.dataset.job ? `[data-job="${f.dataset.job}"]` : f.dataset.exam ? `[data-exam="${f.dataset.exam}"]` : f.matches("summary") ? `[data-s="${f.parentNode.dataset.s}"] summary` : "");
  pageEl.className = "page p-" + at;
  pageEl.innerHTML = PAGES[at]();
  if (was) { const b = $(was, pageEl); if (b) b.focus({ preventScroll: true }); }
  bindJobs(pageEl);
  const on = (id, fn) => { const b = $("#" + id, pageEl); if (b) b.onclick = fn; };
  on("wlGo", startNew);
  on("wlCode", () => { sync.entering = true; sub("sync"); $("#syCode", pageEl).focus(); });
  on("hmGo", () => paused() ? resume() : go(continueTo()));
  on("hmRedo", () => { const id = redoList()[0]; leaveFor({ t: "redo", id }, () => openRedo(id)); });
  on("pgLive", resume);
  on("tipOk", () => { tipOff("moved"); tipOff("offer"); renderPage(); $("#ttl").focus({ preventScroll: true }); });
  on("ofGo", () => { tipOff("offer"); sub("sync"); });
  on("ofNo", () => { tipOff("offer"); renderPage(); $("#ttl").focus({ preventScroll: true }); });
  on("dailyGo", () => leaveFor({ t: "daily" }, openDaily));
  on("readyGo", () => leaveFor({ t: "ready" }, openReady));
  on("stSync", () => sub("sync"));
  on("reset", () => ask("Erase all progress?", "You start again as a trainee." + (sync.code ? " This also resets your other synced devices." : ""), "Keep it", "Erase it", () => {
    const g = (S.gen || 0) + 1; stop(); live = false; ws.innerHTML = ""; S = fresh(); S.gen = g; keeping(null); openSt = null; drafts.clear(); persist(); show(["home"]);
  }));
  $$("details[data-s]", pageEl).forEach(d => d.ontoggle = () => { openSt[d.open ? "add" : "delete"](+d.dataset.s); });
  if (at === "sync") bindSync();
}
// Starts the first job right away, with Home behind it.
function startNew() { tipOff("moved"); stack = ["home"]; go(nextTarget()); }

const lockText = v => `Locked. Pass the ${G.stages[v - 1].cert} exam first.`;

/* The on-screen keyboard: keep the terminal prompt in view. */
const viewH = () => window.visualViewport ? visualViewport.height : innerHeight;
const kbEd = a => { const t = a.closest(".ted"), k = t.parentNode.querySelector(".tkeys"), low = viewH() - (k ? k.offsetHeight : 0) - 4; scrollBy(0, Math.min(t.querySelector("#tSave").getBoundingClientRect().bottom - low, a.getBoundingClientRect().top - 4)); }; // Save just above the keys, so as much of the step as fits is above the field
let maxH = innerHeight, lastW = innerWidth;
const showStep = o => { // what you just typed, its answer and the explanation in view; too long? Then the explanation, else the end
  const kids = [...o.children], last = kids[kids.length - 1], from = [...kids].reverse().find(d => d.className === "cmd") || [...kids].reverse().find(d => d.className === "sys"), tip = [...kids].reverse().find(d => d.className === "okl" && kids.indexOf(d) > kids.indexOf(from)), top = d => d.getBoundingClientRect().top - o.getBoundingClientRect().top + o.scrollTop - 4, fits = d => d && last.getBoundingClientRect().bottom - d.getBoundingClientRect().top + 12 < o.clientHeight;
  o.scrollTop = !last ? 0 : fits(from) ? top(from) : fits(tip) ? top(tip) : o.scrollHeight; };
const newest = o => { // own work: the newest answer in view; longer than the window? Then from the command you typed
  const c = [...o.children].reverse().find(d => d.className === "cmd"), y = c ? c.getBoundingClientRect().top - o.getBoundingClientRect().top + o.scrollTop - 4 : 0;
  o.scrollTop = c && o.scrollHeight - y > o.clientHeight ? y : o.scrollHeight; };
const kbTerm = a => { const t = a.closest(".term"), o = t.querySelector(".out"); if (o.dataset.steps) showStep(o); else newest(o); (t.parentNode.querySelector(".tkeys") || t).scrollIntoView({ block: "end" }); };
function kbCheck() {
  if (innerWidth !== lastW) { lastW = innerWidth; maxH = innerHeight; }
  maxH = Math.max(maxH, innerHeight);
  const vh = viewH();
  const open = vh < maxH * 0.75, was = document.body.classList.contains("kb");
  document.body.classList.toggle("kb", open); if (!open) document.body.classList.remove("kline");
  const a = document.activeElement;
  if (open && !was && a && a.id === "tIn") setTimeout(() => { const k = a.closest(".term").parentNode.querySelector(".tkeys"); document.body.classList.toggle("kline", !!k && k.offsetHeight > vh / 5); kbTerm(a); }, 50); // big letters: the keys on one line
  if (open && !was && a && a.id === "cdT") setTimeout(() => a.closest(".cded").scrollIntoView({ block: "start" }), 50);
  if (open && !was && a && a.id === "tEd") setTimeout(() => kbEd(a), 50);
}
addEventListener("resize", kbCheck);
if (window.visualViewport) visualViewport.addEventListener("resize", kbCheck);

/* ---------- navigation ---------- */
const see = e => e.scrollIntoView({ block: "nearest" }); // as little as needed; see scroll-margin in index.html
const atTop = e => { if (e.getBoundingClientRect().top < 0) e.scrollIntoView(); }; // the next task starts at its beginning
const each = (list, scores) => list.length > 1 ? list.map((x, k) => `${esc(x.title)}: ${scores[k]}`).join("; ") : `Score: ${scores[0]}`;
const review = list => list.length ? `<div class="rev"><h4>What to look at again</h4><ul>${list.map(([q, a]) => `<li><b>${esc(q)}</b><span>${esc(a)}</span></li>`).join("")}</ul></div>` : "";
// One question before something is lost. The safe answer comes first.
const askBox = $("#ask");
function ask(title, text, no, yes, fn) {
  askBox.innerHTML = `<h3 id="askT">${esc(title)}</h3><p>${esc(text)}</p><div class="row"><button class="btn" id="askN">${esc(no)}</button><button class="btn ghost" id="askY">${esc(yes)}</button></div>`;
  const t = Date.now();
  $("#askN").onclick = askShut;
  $("#askY").onclick = () => { if (Date.now() - t < 400) return; askShut(); fn(); }; // the second half of a double tap is not an answer
  if (scr() === "work") left = t; // the clocks wait for the answer
  askBox.showModal();
}
function askShut() { if (askBox.open) { askBox.close(); if (scr() === "work") away += Date.now() - left; } }
askBox.oncancel = e => { e.preventDefault(); askShut(); };
// Opening something else ends the open job. Ask first, but only when the player already did something in it.
let touched = false;
for (const e of ["click", "input"]) ws.addEventListener(e, x => { if (x.target.closest(".eng :is(button,input,select,textarea)")) touched = true; }, true);
function leaveFor(cur, fn) {
  if (demo) { stop(); demo = live = false; return fn(); } // an example keeps nothing: the job itself opens
  const same = isLive(cur);
  if (same && scr() !== "work") return resume();
  if (!live || (!touched && S.cur.t !== "daily")) return fn(); // a daily shift runs on its own clock, so it always asks
  ask(same ? "Start again?" : `Leave ${titleOf(S.cur)}?`, "You're not finished. What you did in it so far is lost.", "Keep it", same ? "Start again" : "Leave it", fn);
}
function stop() { if (cleanup) { cleanup(); cleanup = null; } }
function frame(intro) {
  ws.innerHTML = `<header class="wsh"><p>${esc(intro)}</p></header><div class="eng"></div>`;
  window.scrollTo({ top: Math.min(window.scrollY, ws.offsetTop - 12) });
  return $(".eng", ws);
}
function nextTarget() {
  if (allDone()) return { t: "end" };
  const i = curStage();
  const j = G.stages[i].jobs.find(j => !passed(j.id));
  if (j) return { t: "job", id: j.id };
  return { t: "exam", st: i };
}
function go(n) { if (n.t === "job") openJob(n.id); else if (n.t === "exam") openExam(n.st); else openEnd(); }
function goNext() { go(nextTarget()); }
function page(cur, open = true) { // jobs, exams and the other full pages start here. open: there is something to come back to
  stop(); S.cur = cur; prev = deck || prev; deck = null; redo = demo = false; touched = false; live = open; redraw = null;
  show([...stack.filter(s => s !== "work"), "work"]);
  saveLocal();
}

// Unfinished typing, in its own place on this device. Not in the save: it doesn't sync. The newest 40 stay.
const drafts = (() => {
  const K = "escalation-drafts"; let d = {}; try { const x = JSON.parse(localStorage.getItem(K)); if (x && typeof x === "object" && !Array.isArray(x)) d = x; } catch (e) { /* no storage, or damaged */ }
  const keep = () => { try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) { /* storage may be full or blocked */ } };
  return { get: k => Object.hasOwn(d, k) && typeof d[k] === "string" ? d[k] : undefined, set: (k, v) => { delete d[k]; if (v.length < 2e4) d[k] = v; Object.keys(d).slice(0, -40).forEach(x => delete d[x]); keep(); }, drop: k => { delete d[k]; keep(); }, clear: () => { d = {}; keep(); } };
})();
// "Lost: 2 hints (−30), 1 wrong try (−10)." l: [[how many, what, points each]]. A count of 1 with a total: [1, "risky commands", 25]
const andList = l => (l[0][0].toUpperCase() + l.join(", ").slice(1)).replace(/, ([^,]*)$/, " and $1"); // "Hints, failed checks and risky commands"
function lostText(l) { l = l.filter(x => x[0] > 0 && x[2] > 0); const pl = (n, w) => n === 1 || /s$/.test(w) ? w : w.replace(/y$/, "ie").replace(/(x|ch)$/, "$1e") + "s"; return l.length ? " Lost: " + l.map(([n, w, p]) => `${/s$|target$/.test(w) ? "" : n + " "}${pl(n, w)} (−${Math.round(n * p)})`).join(", ") + "." : " Nothing lost."; }
const UI = { lostText, $, $$, esc, clamp, see, atTop, each, shuffle, PASS, drafts, mark }; // for the screens in netbuild.js, trace.js and code.js
function openJob(id, now) { // the lesson comes first, so no clock runs while you read. now: start right away
  page({ t: "job", id }, !!now);
  const j = jobById(id), L = G.lessons[id], el = frame(j.intro), warm = G.warm[id], ex = COACH.jobs[id], fresh = S.done[id] == null && !exSeen.has(id) && !exSkip.has(id);
  if (!now) {
    const first = warm || ex || (j.scen || []).flat().some(f => typeof f === "function" && f("").steps), at = warmAt(id), go = fresh && (warm || ex) ? "Skip it, start the job" : "Start the job";
    const row = k => `<div class="row">${ex ? `<button class="btn${fresh ? "" : " ghost"}" ${k}="brEx">${fresh ? "Start with an example" : exSeen.has(id) ? "See the example again" : "See the example"}</button>` : ""}${warm ? `<button class="btn${fresh ? "" : " ghost"}" ${k}="brWarm">${at ? `Go on with the warm-up: part ${at + 1} of ${warm.length}` : fresh ? "Start with the warm-up" : "Warm-up again"}</button>` : ""}<button class="btn${fresh && (warm || ex) ? " ghost" : ""}" ${k}="brGo">${go}</button></div>`;
    el.innerHTML = `<div class="card lesson">${first ? `<div class="brtop"><p>${exSeen.has(id) ? "<strong>You did the example.</strong> The job works the same, but now you choose yourself. Below is the lesson, to look something up." : ex ? "<strong>New to this? Do the example first.</strong> It shows you where to tap, one step at a time. No clock and no score." : warm ? `<strong>New to this? Do the warm-up first.</strong> Small steps, no clock and no score.${warm.length > 1 ? ` It has ${warm.length} parts, and you can stop after each one.` : ""}` : "<strong>You don't have to learn this list first.</strong> The game tells you what to type, one small step at a time. Come back here to look something up."}</p>${row("id")}</div>` : ""}${briefing(L)}${first ? row("data-as") : '<button class="btn" id="brGo">Start the job</button>'}</div>`;
    $("#brGo", el).onclick = () => openJob(id, true);
    if (warm) $("#brWarm", el).onclick = () => openWarm(j, warm);
    if (ex) $("#brEx", el).onclick = () => openExample(j);
    $$("[data-as]", el).forEach(b => b.onclick = () => $("#" + b.dataset.as, el).click()); // the same buttons, below the list
    return;
  }
  el.insertAdjacentHTML("beforebegin", `<details class="lesson"><summary>Read the lesson again</summary>${briefing(L)}</details>`);
  play(j, el, (sc, det) => finishJob(j, sc, det));
}
function play(j, el, fin) {
  const id = j.id; aids(el, j);
  ({ quiz: () => quiz(el, deal(id, j.items, j.ask), fin, true), build: () => build(el, fin), trouble: () => trouble(el, deal(id, j.cases, j.ask, true), fin), shift: () => shift(el, fin),
     classify: () => classify(el, j, fin), shell: () => shell(el, j, fin), ad: () => adGame(el, fin), dispatch: () => dispatch(el, j.ask || 8, fin), story: () => story(el, j.items ? deal(id, j.items, j.ask) : deal(id, j.stories, 1)[0], fin, j), m365: () => m365(el, fin), write: () => writeJob(el, deal(id, j.items, j.ask, true), fin), portal: () => portal(el, deal(id, j.items, j.ask, true), fin, id), script: () => scripting(el, deal(id, j.items, j.ask, true), fin), code: () => CODE.play(el, j, dealEach(id, j.groups), fin, UI), netbuild: () => netbuild(el, deal(id, j.items, j.ask, true), fin, UI), trace: () => traceGame(el, deal(id, j.items, j.ask, true), fin, UI) })[j.kind]();
  if (deck && j.kind !== "quiz") cameBack(el, deck.id, deck.k); /* a quiz marks the questions themselves */
}
// Says on screen that a mistake came back.
function cameBack(el, id, keys) { const m = missOf(id), n = keys.filter(k => m.includes(k)).length; if (n && !redo) el.insertAdjacentHTML("beforebegin", `<p class="muted back">${n === keys.length ? n === 1 ? "This one went wrong last time, so it's back." : "These went wrong last time, so they're back." : `${n} of these went wrong last time, so ${n === 1 ? "it's" : "they're"} back.`}</p>`); }
const warmAt = id => Math.max(0, Math.min((G.warm[id] || [0]).length - 1, Math.floor(drafts.get("warm/" + id)) || 0)); // the part where you stopped
function openWarm(j, tasks) { // guided steps before a job that asks something new (firststeps.js). Nothing is saved
  page({ t: "job", id: j.id });
  const el = frame("Warm-up. Take your time: there's no clock, and nothing counts.");
  el.insertAdjacentHTML("beforebegin", `<div class="aidrow"><details class="lesson"><summary>Lesson</summary>${briefing(G.lessons[j.id])}</details><button class="btn ghost" id="wmSkip">Skip it, start the job</button></div>`);
  $("#wmSkip", ws).onclick = () => openJob(j.id, true);
  const from = warmAt(j.id), key = "warm/" + j.id;
  shell(el, { id: j.id, warm: true, from, at: n => drafts.set(key, String(from + n)), mode: tasks[0]().mode || "lab", scen: tasks.slice(from).map(t => [t]) }, () => {
    drafts.drop(key); touched = false; ready(el, j, "You're warmed up", `${j.title} uses what you just did, without the steps. The commands are in the lesson if you need them.`);
  });
}
function ready(el, j, head, text) { // after a warm-up or an example
  el.innerHTML = `<div class="card"><h3>${esc(head)}</h3><p>${esc(text)}</p><div class="row"><button class="btn" id="wmGo">Start the job</button><button class="btn ghost" id="wmLes">Read the lesson</button></div></div>`;
  $("#wmGo", el).onclick = () => openJob(j.id, true); $("#wmLes", el).onclick = () => openJob(j.id); atTop(el); $("#wmGo", el).focus({ preventScroll: true });
}
// The job whose lesson explains each exam question (from tools/exam-cover.mjs; test-content checks it).
const EXAM_FROM = [["bench","bench","parts","build","parts","parts","parts","gear","gear","parts","setup","gear","gear","parts","gear","gear","parts","parts","setup","parts","parts","bench","gear","setup"],["windows","phone","write","triage","shift","shift","phone","windows","windows","write","windows","windows","windows","windows","windows","windows","phone","phone","windows","shift","windows","write","triage","windows","cmdnet","cmdnet","cmdnet","cmd"],["m365","m365","m365","m365","m365","netlab","nettheory","netbuild","netbuild","nettheory","cmdnet","nettheory","ad","nettheory","nettheory","nettheory","nettheory","nettheory","nettheory","nettheory","nettheory","nettheory","nettheory","nettheory","ad","mailflow","mailflow","wargame2","cmdnet","web","web"],["powershell","psfirst","powershell","powershell","srvbuild","srv-disk","srv-disk","srv-perm","srvbuild","srv-perm","srv-disk","endpoints","srvbuild","srv-disk","srvbuild","srv-disk","srvmore","srv-disk","srvbuild","wargame3","srvbuild","srv-disk","srvmore","srv-port","srvmore","think","psscript","endpoints","srvbuild","domainbuild","config","config","think"],["change","change","dispatch","service","incident","change","service","service","incident","service","dispatch","service","service","service","change","change","service","service","service","ad","m365","service","service","trace","security"],["azure","azure","azure","azure","azure","azure","domain","domain","nettheory","domainbuild","domain","netlab","nettheory","network","network","nettheory","virt","virt","virt","recovery","recovery","recovery","harden","harden","harden","psauto","psauto","project","endpoints","endpoints","hybrid","hybrid","files","files","monitor","monitor","azure","netbuild2","netbuild2","bashscript","bashscript"]];
const examLesson = st => missOf("exam" + st).map(x => EXAM_FROM[st][x]).find(id => jobById(id)) || ""; // the lesson of the first missed question
const examJobs = st => { const k = missOf("exam" + st), l = [...new Set(k.map(x => EXAM_FROM[st][x]).filter(Boolean))].map(jobById).filter(Boolean); return l.length ? l.slice(0, 4).map(j => jobRow(j)).join("") : lowest(st); };
const alsoAt = st => `at the end of the lessons${G.stages[st].jobs.some(j => G.lessons[j.id].also) ? "" : " of earlier stages"}`;
function openExam(st) {
  page({ t: "exam", st }, false); // only the questions count as started
  const s = G.stages[st], n = s.ask || 8;
  const el = frame(`${n === 8 ? "Eight" : n === 12 ? "Twelve" : n} questions. Passing gets you promoted. Some questions come from "Also in the exam", ${alsoAt(st)}. The real-world equivalent is ${s.realCert}.`);
  const go = () => { live = true; quiz(el, deal("exam" + st, s.exam, n), (sc, det) => finishExam(st, sc, det), true); aids(el, { kind: "exam" }); }; // Words also in the exam, without meanings that give an answer away
  el.innerHTML = `<div class="card"><h3>Before you start</h3><p>The questions come from the lessons of ${st ? "this stage and the stages before it" : "this stage"}. You need ${Math.ceil(n * EXAM_PASS / 100)} of the ${n} right. Not sure? Read them again first, under Jobs. Once you start, a wrong tap counts.</p><div class="row"><button class="btn" id="exGo">Start the exam</button><button class="btn ghost" id="exJobs">Back to Jobs</button></div></div>`;
  const t0 = Date.now(), eg = $("#exGo", el); eg.disabled = true; setTimeout(() => { eg.disabled = false; eg.focus({ preventScroll: true }); }, 700); eg.onclick = () => { if (Date.now() - t0 > 700) go(); }; /* a double tap on the button before doesn't skip this page */ $("#exJobs", el).onclick = () => tab("jobs"); $("#exGo", el).focus({ preventScroll: true });
}
// A practice round: only what went wrong. It has no score, so nobody passes a job with two easy tasks.
const redoName = id => /^exam\d$/.test(id) ? G.stages[id[4]].cert + " exam" : id === "shift" ? "Shift tickets" : jobById(id).title; // Live and Daily shift share their tickets and mistakes
const redoOpen = id => /^exam\d$/.test(id) ? !!G.stages[id[4]] && unlocked(+id[4]) : !!jobById(id) && unlocked(jobById(id).stage);
const redoList = () => Object.keys(S.miss || {}).filter(id => missOf(id).length && redoOpen(id)).sort((a, b) => S.miss[b].t - S.miss[a].t);
const redoRow = (id, act) => row("bad", redoName(id), `${missOf(id).length} to do again`, `data-redo="${id}"`, { act: act && "Practise" });
// Practice has no score: take out prices and points wherever a screen says them.
const NOPTS = [[/ ?\(−\d+\)/g, ""], [/ ?Score:? \d+\./g, ""], [/ ?Lost: [^.]*\./g, ""], [/ Nothing lost\./g, ""], [/:? −\d+( each)?\./g, "."], [/ ?\d+(\.\d+)? of \d+ points\.?/g, ""], [/ ?Score so far \d+/g, ""], [/Closed: \d+ points\./g, "Closed."], [/ ?Over the target time only because of the wrong fix(es)?, so no extra points lost for time\./g, ""], [/ ?This one counts as \d+\./g, ""], [/ ?A script that works counts at least \d+\./g, ""], [/ \(no points lost\)/g, ""]];
const noPoints = root => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest(".term .out, textarea, .ted") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }); for (let n; (n = w.nextNode());) { const t = NOPTS.reduce((x, [r, b]) => x.replace(r, b), n.textContent); if (t !== n.textContent) n.textContent = t; } };
function openRedo(id) {
  page({ t: "redo", id }); redo = true;
  const j = jobById(id), el = frame(j && j.kind === "story" && j.stories ? "The call that went wrong, from the start: a call is one conversation. No score: answer every moment right, and it's gone from your list." : "Only what went wrong. No score: do it right once, and it's gone from your list."), end = (sc, det) => finishRedo(id, det);
  new MutationObserver(() => noPoints(el)).observe(el, { childList: true, subtree: true, characterData: true }); // practice: no prices, no score
  if (j) { el.insertAdjacentHTML("beforebegin", `<details class="lesson"><summary>Read the lesson again</summary>${briefing(G.lessons[id])}</details>`); play(j, el, end); }
  else quiz(el, deal(id, G.stages[id[4]].exam), end, true);
}
function finishRedo(id, det) {
  stop(); live = false; persist(); renderAll();
  const n = missOf(id).length, next = n ? id : redoList()[0], t = nextTarget();
  ws.innerHTML = `<div class="card"><h2>${n ? `${n} still to do again` : "All done right"}</h2><p>${n ? "They stay on your list, and come back first when you play this again." : `Nothing from ${esc(redoName(id))} is on your list any more.`}</p><div class="row">${next ? `<button class="btn" id="rdNext">${n ? "Practise again" : "Practise: " + esc(redoName(next))}</button>` : ""}<button class="btn${next ? " ghost" : ""}" id="rsNext">${esc(nextWord(t))}</button><button class="btn ghost" id="rsJobs">All jobs</button></div></div>`;
  const tmp = document.createElement("div"); tmp.innerHTML = det || ""; $$(".rev", tmp).forEach(r => ws.firstElementChild.append(r)); noPoints(ws); // only what went wrong and why, no score
  if (next) $("#rdNext", ws).onclick = () => openRedo(next);
  $("#rsNext", ws).onclick = goNext; $("#rsJobs", ws).onclick = () => tab("jobs");
  $(".row .btn", ws).focus({ preventScroll: true }); scrollTo(0, 0);
}
const nextWord = n => n.t === "job" ? "Next: " + jobById(n.id).title : n.t === "exam" ? "Next: " + G.stages[n.st].cert + " exam" : "See your career";
function result(score, pass, title, det, retry, lesson, promo = "", kept = null) {
  live = false;
  const nextLabel = nextWord(nextTarget()), id = deck && deck.id, bad = id ? missOf(id).length : 0;
  ws.innerHTML = `<div class="card"><div class="res"><div class="big ${pass ? "ok" : "bad"}">${score}</div><div><h2>${esc(title)}</h2><p class="muted">${pass ? "Passed." : kept != null ? `Not this time. You passed before: your best stays ${kept}.` : "Not passed yet. You need " + (title.includes("exam") ? EXAM_PASS : PASS) + " or more."}</p></div></div>${promo}${det ? `<div class="fb">${det}</div>` : ""}<div class="row">${pass ? `<button class="btn" id="rsNext">${esc(nextLabel)}</button><button class="btn ghost" id="rsRetry">Play again</button>` : `${lesson ? `<button class="btn" id="rsLesson">${title.includes("exam") && jobById(lesson) ? `Read the lesson: ${esc(jobById(lesson).title)}` : "Read the lesson"}</button>` : ""}<button class="btn${lesson ? " ghost" : ""}" id="rsRetry">Try again</button>`}${bad ? '<button class="btn ghost" id="rsRedo">Practise what went wrong</button>' : ""}<button class="btn ghost" id="rsJobs">All jobs</button></div>${bad ? `<p class="muted back">${bad} ${bad === 1 ? "is" : "are"} on your list to do again. Practise ${bad === 1 ? "it" : "them"} now or from Home.${title === "Daily shift" ? "" : ` ${pass ? "Play" : "Try"} again starts a new round that begins with what you missed.`}</p>` : ""}</div>`;
  $$(".rev", ws).forEach(r => ws.firstElementChild.append(r)); // the buttons come before the long list
  bindJobs(ws);
  const lb = $("#rsLesson", ws); if (lb) lb.onclick = () => openJob(lesson);
  if (bad) $("#rsRedo", ws).onclick = () => openRedo(id);
  $("#rsRetry", ws).onclick = retry; $("#rsJobs", ws).onclick = () => tab("jobs");
  const nb = $("#rsNext", ws); if (nb) nb.onclick = goNext;
  (nb || lb || $("#rsRetry", ws)).focus({ preventScroll: true }); scrollTo(0, 0); // the result from its top, the bar above it whole
}
function finishJob(j, sc, det) {
  stop();
  sc = clamp(sc);
  const prev = S.done[j.id];
  if (prev == null || sc > prev) { S.xp += sc - (prev || 0); S.done[j.id] = sc; }
  persist(); renderAll();
  result(sc, sc >= PASS, j.title, det, () => openJob(j.id, true), j.id, "", prev >= PASS ? Math.max(prev, sc) : null);
}
const promoCard = (rank, text) => `<section class="note promo"><span class="who">You're promoted</span><b>${esc(rank)}</b><p>${esc(text)}</p></section>`;
function finishExam(st, sc, det) {
  sc = clamp(sc);
  const prev = S.exams[st];
  if (prev == null || sc > prev) { S.xp += (sc - (prev || 0)) * 2; S.exams[st] = sc; }
  let promo = "";
  if (sc >= EXAM_PASS && (prev || 0) < EXAM_PASS && st === N - 1) promo = promoCard(G.ranks[N], "You passed every stage.");
  else if (sc >= EXAM_PASS && S.stage === st && !S.finished) {
    if (st === N - 2) S.finished = true; else S.stage = st + 1;
    openSt = null;
    promo = promoCard(G.ranks[st + 1], `Stage ${st + 2}, ${G.stages[st + 1].name}, is open.`);
    if (!st) det += `<p class="todo">Everything you need is in the game. Do you also like to work with real equipment? See <strong>${OUTSIDE}</strong> under Progress.</p>`;
  }
  persist(); renderAll();
  result(sc, sc >= EXAM_PASS, G.stages[st].cert + " exam", det + (sc >= EXAM_PASS ? "" : `<p class="todo"><strong>Read ${(examJobs(st).match(/data-job=/g) || []).length === 1 ? "this lesson" : "these lessons"} again first.</strong> The questions you missed come from there${missOf("exam" + st).length ? "" : " (or from your lowest scores)"}. Also read "Also in the exam" ${alsoAt(st)}. Then take the exam again.</p><ol class="jobs">${examJobs(st)}</ol>`), () => openExam(st), sc >= EXAM_PASS ? "" : examLesson(st), promo, prev >= EXAM_PASS ? Math.max(prev, sc) : null);
}
/* ---------- daily shift: the same six tickets for everyone on one day, best score per day ---------- */
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const dailyOpen = () => S.stage >= 2 || S.finished; // after the Helpdesk exam, where the live shift is learned
const daySeed = d => { let h = 2166136261; for (const ch of "escalation " + d) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
function dailyRow() {
  const D = S.daily || {}, d = today(), days = Object.keys(D).length, on = isLive({ t: "daily" });
  return row(on ? "pause" : D[d] != null ? "ok" : "none", "Daily shift", `Six live tickets, new every day. ${on ? "Paused" : D[d] != null ? "Today: " + D[d] : "Not played today"}${days ? `. Best ${Math.max(...Object.values(D))}, ${days} ${days === 1 ? "day" : "days"} played${days > 59 ? " (last 60)" : ""}` : ""}.`, 'id="dailyGo"');
}
function openDaily() {
  page({ t: "daily" }); const d = today();
  const el = frame(`Six tickets for ${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}. Same rules as the live shift: set the priority, investigate, fix or escalate, write the note.`);
  aids(el, jobById("shift"));
  shift(el, (sc, det) => {
    stop(); sc = clamp(sc);
    S.daily = S.daily || {};
    const prev = S.daily[d], best = prev == null || sc > prev;
    if (best) S.daily[d] = sc;
    const keep = Object.keys(S.daily).sort().slice(-60); // keep two months of history
    S.daily = Object.fromEntries(keep.map(k => [k, S.daily[k]]));
    persist(); renderAll();
    result(sc, sc >= PASS, "Daily shift", (best && prev != null ? `<p><strong>New best for today</strong> (was ${prev}).</p>` : "") + det, openDaily);
    const r = $("#rsRetry", ws); if (r) r.textContent = "Play again";
  }, seeded(daySeed(d)));
}

function openEnd() {
  page({ t: "end" }, false);
  const rows = G.stages.map((s, i) => `<tr><td>${esc(s.name)}<br>Exam ${S.exams[i] ?? "–"}</td><td><span class="jw">Jobs </span>${s.jobs.map(j => S.done[j.id] ?? "–").join(" / ")}</td></tr>`).join("");
  ws.innerHTML = `<div class="cert"><h2>${esc(G.ranks[N])}</h2><p class="muted">You went from your first screw to running everything: hardware, tickets, networks, the domain, Azure, scripts, backups, security and projects.</p>
    <div class="scroll"><table class="ends"><thead><tr><th>Stage</th><th>Job scores</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p style="margin-top:14px"><strong>${S.xp.toLocaleString("en")} XP</strong> earned, ${S.stats.tickets} live tickets handled.</p>
    <h3>If you want to do this for real</h3><p>Each stage has ideas to try on real equipment. For certificates, a common path is A+, then Network+, then Endpoint Administrator (MD-102) or CCNA, then Azure Administrator (AZ-104) or Windows Server Administrator (AZ-802). A few old machines or virtual ones at home are enough to practise on.</p>
    <div class="row"><button class="btn" id="replay">Replay a stage</button><button class="btn ghost" id="endOut">${OUTSIDE}</button></div></div>`;
  $("#endOut", ws).onclick = openReady;
  $("#replay", ws).onclick = () => pickStage(0);
}

/* ---------- engine: quiz ---------- */
function quiz(el, items, done, keepOrder) {
  const miss = [], mm = keepOrder && deck && !redo && deck.k.length === items.length ? missOf(deck.id) : [];
  const qs = (keepOrder ? items : shuffle(items)).map((it, n) => ({ ...it, back: mm.includes(deck && deck.k[n]), opts: shuffle(it.a.map((t, i) => ({ t, ok: i === 0 }))) }));
  let i = 0, right = 0;
  const show = () => {
    const it = qs[i];
    el.innerHTML = `<div class="qhead"><span>Question ${i + 1} of ${qs.length}${it.back ? " · went wrong last time" : ""}</span><span>${right} correct</span></div><div class="meter"><i style="width:${i / qs.length * 100}%"></i></div>
      <h3 class="q" tabindex="-1">${esc(it.q)}</h3><div class="opts">${it.opts.map((o, k) => `<button class="opt" data-k="${k}">${esc(o.t)}</button>`).join("")}</div><div class="fbx" role="status"><div class="fb" hidden></div></div>`;
    $$(".opt", el).forEach(b => b.onclick = () => {
      const o = it.opts[+b.dataset.k];
      mark(i, o.ok); if (o.ok) right++; else miss.push([it.q, it.a[0]]); $(".qhead span:last-child", el).textContent = right + " correct";
      $$(".opt", el).forEach((x, k) => { x.disabled = true; if (it.opts[k].ok) x.classList.add("right"); });
      if (!o.ok) b.classList.add("wrong");
      const fb = $(".fb", el);
      fb.hidden = false; fb.className = "fb " + (o.ok ? "good" : "bad");
      fb.innerHTML = `<strong>${o.ok ? "Correct." : "Not quite."}</strong> ${esc(it.why)}<div class="row"><button class="btn" id="qn">${i + 1 < qs.length ? "Next question" : "Finish"}</button></div>`;
      const n = $("#qn", el); n.focus();
      n.onclick = () => { i++; if (i < qs.length) { show(); $(".q", el).focus({ preventScroll: true }); atTop(el); } else done(right / qs.length * 100, `${right} of ${qs.length} correct.` + review(miss), right, review(miss)); };
    });
  };
  show();
}

const PIN = {}; // one letter per place on the board, the same in every question
/* ---------- engine: PC build. The same decisions in 3D (pc3d.js) and in a drawing (flatPc): both can show, turn and place parts. ---------- */
const need = src => need[src] || (need[src] = new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { delete need[src]; no(new Error("can't load " + src)); }; document.head.append(s); }));
const VIEWKEY = "escalation-view"; // "3d" or "2d": what the player chose on this device
function pcSvg() {
  const holes = (x, y, nx, ny) => Array.from({ length: nx * ny }, (_, i) => `<rect x="${x + 2 + (i % nx) * 5}" y="${y + 2 + Math.floor(i / nx) * 5}" width="3" height="3" fill="#07080a"/>`).join("");
  const text = (x, y, t, a = "middle") => `<text x="${x}" y="${y}" text-anchor="${a}" fill="#b9c4da" style="font:600 9px sans-serif">${t}</text>`;
  return `<svg viewBox="0 0 440 330" role="img" aria-label="Open PC case on the bench, seen from above">
  <defs><linearGradient id="cs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3648"/><stop offset="1" stop-color="#181d29"/></linearGradient>
  <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b4459"/><stop offset="1" stop-color="#232a39"/></linearGradient></defs>
  <rect x="4" y="4" width="432" height="322" rx="18" fill="url(#cs)"/>
  <rect x="18" y="18" width="404" height="294" rx="10" fill="#1f2534" stroke="#394358"/>
  <g fill="none" stroke="#3d4864" stroke-width="2"><circle cx="392" cy="78" r="20"/><circle cx="392" cy="134" r="20"/><circle cx="392" cy="78" r="6"/><circle cx="392" cy="134" r="6"/></g>
  <line x1="18" y1="236" x2="422" y2="236" stroke="#394358" stroke-width="2"/>
  <g data-p="standoffs" class="pt" fill="#d9b44a"><circle cx="50" cy="40" r="4"/><circle cx="278" cy="40" r="4"/><circle cx="50" cy="210" r="4"/><circle cx="278" cy="210" r="4"/><circle cx="164" cy="40" r="4"/><circle cx="164" cy="210" r="4"/></g>
  <rect data-p="board" class="board" x="40" y="30" width="250" height="190" rx="5"/>
  <rect class="slot" x="116" y="56" width="60" height="60" rx="4"/><path d="M119 101v12h12z" fill="#ff5a45"/>
  <g class="slot-ram">${[204, 216, 228, 240].map(x => `<rect class="slot" x="${x}" y="44" width="8" height="104" rx="2"/>`).join("")}</g>
  <rect class="slot" x="68" y="148" width="104" height="14" rx="2"/><rect class="slot" x="56" y="184" width="214" height="9" rx="2"/>
  <rect class="slot" x="52" y="33" width="24" height="14" rx="2"/>${holes(53, 34, 4, 2)}<rect class="slot" x="272" y="66" width="14" height="66" rx="2"/>${holes(273, 67, 2, 12)}
  <rect x="182" y="33" width="16" height="7" rx="1" fill="#e6e8ec"/><rect x="142" y="209" width="16" height="7" rx="1" fill="#e6e8ec"/><rect x="273" y="146" width="12" height="22" rx="1" fill="#2456c8"/>
  <g fill="#dfe3e6">${[250, 258, 266].map((x, i) => `<rect data-led="${["cpu", "dram", "boot"][i]}" x="${x}" y="34" width="5" height="4" rx="1"/>`).join("")}</g>
  <g fill="#fff" text-anchor="middle" style="font:700 2.2px sans-serif">${[252.5, 260.5, 268.5].map((x, i) => `<text x="${x}" y="42.4">${["CPU", "DRAM", "BOOT"][i]}</text>`).join("")}</g>
  ${text(146, 52, "CPU")}${text(226, 158, "memory")}${text(120, 145, "M.2")}${text(226, 204, "graphics card")}${text(210, 318, "power supply", "start")}
  <g data-p="cpu" class="pt"><g class="turn"><rect x="123" y="63" width="46" height="46" rx="3" fill="#2a6b50"/><rect x="129" y="69" width="34" height="34" rx="3" fill="#c7cdd9"/><path d="M124 98v10h10z" fill="#ffc928"/></g></g>
  <circle data-p="paste" class="pt" cx="146" cy="86" r="8" fill="#f1f3f7"/>
  <g data-p="cooler" class="pt"><circle cx="146" cy="86" r="38" fill="#4c5873" stroke="#7a88a8" stroke-width="2"/>${Array.from({ length: 8 }, (_, k) => `<line x1="146" y1="86" x2="${146 + 32 * Math.cos(k * Math.PI / 4)}" y2="${86 + 32 * Math.sin(k * Math.PI / 4)}" stroke="#2c3447" stroke-width="5" stroke-linecap="round"/>`).join("")}<circle cx="146" cy="86" r="9" fill="#ffd84a"/></g>
  <path data-p="cfan" class="pt" d="M170 60 Q184 52 190 38" fill="none" stroke="#cfd6e4" stroke-width="3"/>
  ${[204, 216, 228, 240].map((x, i) => `<g data-p="ram${i + 1}" class="pt"><rect x="${x}" y="44" width="8" height="104" rx="2" fill="#4aa57f"/><rect x="${x + 2}" y="50" width="4" height="92" fill="#1d2a26"/></g>`).join("")}
  <rect data-p="m2" class="pt" x="70" y="150" width="92" height="10" rx="2" fill="#8fa0c4"/>
  <g data-p="gpu" class="pt"><rect x="48" y="176" width="232" height="38" rx="5" fill="url(#gp)" stroke="#5d6a88"/><circle cx="110" cy="195" r="14" fill="#1a1f2b"/><circle cx="190" cy="195" r="14" fill="#1a1f2b"/><circle cx="110" cy="195" r="4" fill="#5d6a88"/><circle cx="190" cy="195" r="4" fill="#5d6a88"/><rect x="238" y="177" width="24" height="14" rx="2" fill="#141a26" stroke="#8b98b5"/>${holes(239, 178, 4, 2)}</g>
  <g data-p="psu" class="pt"><rect x="30" y="248" width="170" height="54" rx="5" fill="#2b3245" stroke="#55617d"/><circle cx="115" cy="275" r="19" fill="#1a1f2b" stroke="#55617d"/><rect x="40" y="258" width="32" height="12" rx="2" fill="#ffd84a"/></g>
  <g fill="none" stroke-linecap="round" stroke-width="5"><path data-p="c24" class="pt" d="M196 254 C 280 250, 320 190, 280 100" stroke="#e9edf5"/><path data-p="c8" class="pt" d="M190 262 C 340 270, 350 22, 64 40" stroke="#cfd6e4" stroke-width="3"/><path data-p="cg" class="pt" d="M196 270 C 290 270, 290 210, 250 184" stroke="#e9edf5" stroke-width="4"/></g>
  <g data-p="video" class="pt"><path d="M4 122H34" stroke="#e9edf5" stroke-width="6"/><rect x="30" y="114" width="18" height="16" rx="3" fill="#ffd84a"/><rect x="52" y="112" width="128" height="20" rx="4" fill="#0f1420"/>${text(58, 126, "monitor cable, in the board", "start")}</g>
  <circle data-p="power" class="pt" cx="404" cy="292" r="7" fill="#3cc9aa"/>
  <text x="404" y="318" text-anchor="middle" fill="#7d89a5" style="font:600 11px sans-serif">PWR</text>
  <g class="side" visibility="hidden"><rect x="70" y="84" width="300" height="150" rx="10" fill="#0f1420" stroke="#62718f"/>${text(220, 104, "Seen from the side")}<g class="stick"><path d="M100 118h240v50h-68v-16h-22v16H100z" fill="#4aa57f"/>${Array.from({ length: 8 }, (_, i) => `<rect x="${110 + i * 28}" y="126" width="20" height="20" fill="#1d2a26"/>`).join("")}<path d="M104 163h142M276 163h60" stroke="#ffc928" stroke-width="7" stroke-dasharray="3 2"/></g><path d="M96 190h248v22H96z" fill="#39435a" stroke="#8b98b5"/><rect x="254" y="176" width="14" height="14" fill="#ff5d5d"/>${text(220, 226, "the slot, with its key")}</g>
  </svg>`;
}
function flatPc(host) {
  host.insertAdjacentHTML("afterbegin", pcSvg());
  const svg = $("svg", host), all = id => $$(`[data-p="${id}"]`, svg), list = x => [].concat(x), on = (ids, cls, v) => list(ids).forEach(id => all(id).forEach(n => n.classList.toggle(cls, v)));
  const VB = { ram: [150, 30, 150, 112.5], full: [0, 0, 440, 330], led: [228, 20, 60, 30], back: [0, 80, 200, 100] }, AT = { slot1: [208, 54], slot2: [220, 80], slot3: [232, 106], slot4: [244, 132], cpufan: [190, 36], sysfan: [150, 212], usb3: [279, 157], atx: [279, 99], eps: [64, 40], gpu: [250, 184] };
  let vb = VB.full; const pins = [], place = () => pins.forEach(([el, w]) => { const [x, y] = AT[w]; el.style.left = (x - vb[0]) / vb[2] * 100 + "%"; el.style.top = (y - vb[1]) / vb[3] * 100 + "%"; });
  const look = name => { vb = VB[name] || VB.full; svg.setAttribute("viewBox", vb.join(" ")); $(".side", svg).setAttribute("visibility", name === "notch" ? "visible" : "hidden"); place(); };
  const turn = (ids, n) => { if (list(ids)[0] === "cpu") $(".turn", svg).style.transform = `rotate(${n * 90}deg)`; else $(".stick", svg).setAttribute("transform", n % 4 ? "translate(440 0) scale(-1 1)" : ""); };
  return {
    look, turn, hover(ids, name, n = 0) { look(name); if (name !== "notch") { on(ids, "on", true); on(ids, "held", true); } turn(ids, n); }, refuse() {}, reset() {},
    drop(ids) { look("full"); on(ids, "held", false); on(ids, "on", true); if (list(ids)[0] === "cpu") turn("cpu", 0); }, show: id => on(id, "on", true), hold() {}, mount: () => { look("full"); on("board", "on", true); }, power: () => on("power", "on", true),
    led: n => { const l = $(`[data-led="${n}"]`, svg); if (l) { l.setAttribute("fill", "#ff5a45"); l.setAttribute("stroke", "#ff5a45"); l.setAttribute("stroke-width", "1.5"); } }, pin: (el, w) => { pins.push([el, w]); place(); }, unpin: () => { pins.length = 0; }, dispose: () => svg.remove()
  };
}
function build(el, done) {
  const parts = shuffle(G.buildParts).sort((a, b) => (b.id === "cpu") - (a.id === "cpu")), inst = new Set(), still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const IDS = { ram: ["ram2", "ram4"] }, WHERE = { paste: "cpu" }, ids = id => IDS[id] || [id];
  let mistakes = 0, busy = false, view, mode = "2d", step = null, over = false; const shown = []; // shown: what is in place, so another view can catch up
  el.innerHTML = `<div class="bench"><div><div class="vsw" role="group" aria-label="How you see the PC"><button class="pill" data-view="3d">3D</button><button class="pill" data-view="2d">Drawing</button><span class="muted"></span></div>
    <div class="benchfig"><div class="pins"></div><button class="mini vreset" hidden>Reset view</button></div></div><div><div class="choice"></div><div class="blog" aria-live="polite"></div><h3 class="tray" tabindex="-1">Parts tray</h3><p class="muted">Pick the next part to fit. Order matters.</p><div class="parts"></div></div></div>`;
  const fig = $(".benchfig", el), pins = $(".pins", el), c = $(".choice", el), back = $(".vreset", el);
  const say = (t, cls, still) => { const b = $(".blog", el); b.innerHTML = `<p class="${cls}">${esc(t)}</p>`; if (still) return; if (!busy) see($(".parts", el)); see(b); if (busy) see(c); see(fig); };
  const wrong = t => { mistakes++; say(t, "bad"); };
  /* ----- 3D or drawing: the player chooses, and both ask the same ----- */
  const use = (m, v) => {
    if (view) view.dispose(); view = v; mode = m; back.hidden = true; clear();
    for (const id of shown) id === "board" ? view.mount(0) : id === "power" ? view.power() : view.drop(id, 0);
    $$("[data-view]", el).forEach(b => { b.classList.toggle("sel", b.dataset.view === m); b.setAttribute("aria-pressed", b.dataset.view === m); });
    $(".vsw span", el).textContent = m === "3d" ? "Drag sideways to look around" : "";
    if (step) step(); else if (!shown.length) view.look("board");
  };
  const to3d = chosen => need("three.js").then(() => need("pc3d.js")).then(() => {
    if (over || pref === "2d" || mode === "3d" || !el.isConnected) return;
    const v = PC3D.create(fig, { still, force: chosen, onLook: on => { back.hidden = !on; }, onSlow: ms => { if ((chosen && ms) || over || mode !== "3d") return; use("2d", flatPc(fig)); $(".vsw span", el).textContent = (ms ? "3D is slow on this device." : "The 3D picture stopped.") + " You can still choose it."; } });
    use("3d", v);
  }).catch(() => { $$("canvas", fig).forEach(x => mode === "2d" && x.remove()); if (chosen) $(".vsw span", el).textContent = "3D doesn't work on this device."; });
  let pref = null; try { pref = localStorage.getItem(VIEWKEY); } catch (e) { /* storage may be blocked */ }
  $$("[data-view]", el).forEach(b => b.onclick = () => { const m = pref = b.dataset.view; try { localStorage.setItem(VIEWKEY, m); } catch (e) { /* storage may be blocked */ } if (m === mode) return; if (m === "3d") to3d(true); else use("2d", flatPc(fig)); });
  back.onclick = () => { view.reset(); back.hidden = true; };
  cleanup = () => { over = true; view.dispose(); };

  const clear = () => { pins.innerHTML = ""; if (view) view.unpin(); };
  const focus = s => { const e = $(s, el); if (e) e.focus({ preventScroll: true }); }; // the keyboard and a screen reader follow the work
  const draw = () => {
    $(".parts", el).classList.toggle("wait", busy);
    $(".parts", el).innerHTML = parts.map(p => `<button class="part${inst.has(p.id) ? " in" : ""}" data-id="${p.id}" ${inst.has(p.id) || busy ? "disabled" : ""}>${esc(p.label)}<small>${esc(p.what.replace(/\.$/, ""))}</small></button>`).join("");
    $$(".part", el).forEach(b => b.onclick = () => fit(b.dataset.id));
  };
  const finish = p => { step = null; busy = false; c.innerHTML = ""; clear(); inst.add(p.id); draw(); say(`${p.label}: ${p.what} ${p.tip}`, "good"); if (p.id === "power") after(); else focus(".tray"); }; // not a part: a second Enter would pick it
  // Turn the part until the marks match, then put it in. `how` says in words how it sits.
  const askTurn = (list, name, n, by, text, how, why, ok) => {
    step = first => {
      view.hover(list, name, n);
      c.innerHTML = `<div class="fb"><strong tabindex="-1">${esc(text)}</strong><p class="turnnow" aria-live="polite">${how(n)}</p><div class="row"><button class="btn ghost" id="bdTurn" data-n="${n}">Turn it</button><button class="btn" id="bdPut">Put it in</button></div></div>`;
      $("#bdTurn", c).onclick = e => { n += by; e.target.dataset.n = n; $(".turnnow", c).textContent = how(n); view.turn(list, n); };
      $("#bdPut", c).onclick = () => { if (n % 4) { view.refuse(list); return wrong(why); } view.drop(list); shown.push(...list); ok(); };
      see($(".blog", el)); see(c); see(fig); if (first) focus(".choice strong");
    };
    step(true);
  };
  // Tap the right place in the picture. The buttons on it have names, for a screen reader.
  const askSpot = (spots, text, name, held, pick) => {
    const off = new Set(); if (!spots[0].t) spots = shuffle(spots);
    step = first => {
      clear(); pins.classList.add("wait"); Promise.resolve(view.look(name)).then(() => pins.classList.remove("wait")); if (held) view.hold(held);
      c.innerHTML = `<div class="fb"><strong tabindex="-1">${esc(text)}</strong><span class="sr kb">The choices are in the picture, just before this text (Shift + Tab).</span></div>`;
      spots.forEach((s, i) => { const b = document.createElement("button"); b.className = "pin"; b.innerHTML = `<span>${s.t || (PIN[s.name] = PIN[s.name] || String.fromCharCode(65 + Object.keys(PIN).length % 26))}</span>`; b.setAttribute("aria-label", s.name); b.disabled = off.has(i); b.onclick = () => { off.add(i); b.disabled = true; focus(".choice strong"); pick(s, b); }; pins.append(b); view.pin(b, s.at); });
      see($(".blog", el)); see(c); see(fig); if (first) focus(".choice strong");
    };
    step(true);
  };
  const placed = (...list) => { view.drop(list); shown.push(...list); };
  const SOCKET = { eps: { at: "eps", name: "A socket with 8 holes, in the corner of the board next to the CPU" }, atx: { at: "atx", name: "A long socket with 24 holes, on the side of the board" }, gpu: { at: "gpu", name: "A socket with 8 holes, on the graphics card" } };
  const HANDS = {
    cpu: p => askTurn(["cpu"], "cpu", 1 + Math.floor(Math.random() * 3), 1, "Turn the CPU until its gold corner sits on the red corner of the socket.", n => `Gold corner of the CPU: ${["bottom left", "top left", "top right", "bottom right"][n % 4]}. Red corner of the socket: bottom left.`, "It doesn't drop in. The gold corner of the CPU has to match the marked corner of the socket. Never push.", () => finish(p)),
    ram: p => {
      const got = [];
      askSpot([1, 2, 3, 4].map(n => ({ t: n, at: "slot" + n, n, name: "Slot " + n + ", counted from the CPU" })), p.choice.q, "ram", null, s => {
        got.push(s.n); if (got.length < 2) return;
        got.sort().join() === "2,4" ? say(p.choice.why, "good") : wrong(p.choice.why);
        clear(); askTurn(["ram2", "ram4"], "notch", 2 * Math.floor(Math.random() * 2), 2, "The memory fits one way. Look at the gap in the bottom edge of the stick and the red key in the slot. Is the gap right above the key? If not, turn it.", n => n % 4 ? "The gap is on the other side from the key." : "The gap is on the same side as the key.", "It doesn't go in. The gap in the memory has to sit above the key in the slot. Never push harder.", () => finish(p));
      });
    },
    cooler: p => { placed("cooler"); view.look("fan"); askSpot([{ at: "sysfan", name: "4 small pins at the bottom of the board" }, { at: "cpufan", ok: 1, name: "4 small pins next to the CPU" }, { at: "usb3", name: "A blue connector on the side of the board" }], "The fan on the cooler has a small plug with 4 holes. Where does it go?", "fan", null, s => { if (!s.ok) return wrong("Not there. The fan goes on CPU_FAN, the 4 pins next to the CPU. Without it the PC warns you or switches off."); placed("cfan"); finish(p); }); },
    cables: p => {
      askSpot([SOCKET.atx, { ...SOCKET.eps, ok: 1 }, SOCKET.gpu], "This plug has 8 pins and says CPU. Where does it go?", "cables", "cpuplug", s => {
        if (!s.ok) return wrong(s.at === "gpu" ? "They look alike, but this plug says CPU. The one for the graphics card says PCIe." : "That one is for the big plug with 24 pins. This plug has 8 pins and says CPU.");
        view.hold("cpuplug", false); placed("c8"); $(".blog", el).innerHTML = "";
        askSpot([SOCKET.atx, { ...SOCKET.gpu, ok: 1 }], "The next plug has 6+2 pins and says PCIe. Where does it go?", "cables", "gpuplug", t => { if (!t.ok) return wrong("That one is for the big plug with 24 pins. PCIe power goes to the graphics card."); view.hold("gpuplug", false); placed("cg", "c24"); finish(p); });
      });
    },
    board: p => { view.mount(); shown.push("board"); finish(p); },
    power: p => { view.power(); shown.push("power"); finish(p); }
  };
  const fit = id => {
    const p = G.buildParts.find(x => x.id === id);
    if (p.needs.some(n => !inst.has(n))) return wrong(p.why || "Not yet.");
    if (/^(cpu|ram|cooler|cables)$/.test(id)) { busy = true; $(".blog", el).innerHTML = ""; draw(); return HANDS[id](p); }
    if (HANDS[id]) return HANDS[id](p);
    const v = view; shown.push(id); Promise.resolve(v.hover([id], WHERE[id] || id)).then(() => { if (v === view) v.drop([id]); });
    finish(p);
  };
  const after = () => {
    const sc0 = pick(G.buildAfter, 1)[0];
    step = () => { if (sc0.see === "video") { view.show("video"); view.look("back"); } else { view.led(sc0.see); view.look("led"); } };
    fig.classList.add("wide"); step();
    c.innerHTML = `<div class="fb bad"><strong tabindex="-1">${esc(sc0.sym)}</strong></div><div class="sub2" style="margin-top:12px"></div>`;
    quiz($(".sub2", c), sc0.qs, (sc, det, right, rev) => {
      const w = sc0.qs.length - right;
      done(100 - 6 * mistakes - 15 * w, `${mistakes} assembly mistake${mistakes === 1 ? "" : "s"} and ${w} wrong diagnos${w === 1 ? "is" : "es"}. Each mistake while building costs 6 points.` + rev);
    }, true);
    see(c); see(fig); focus(".choice strong");
  };
  use("2d", flatPc(fig)); // there is a picture at once; 3D takes over when it's loaded
  if (pref !== "2d") to3d(pref === "3d");
  draw(); say("Build this PC. Not sure where to start? Take the CPU.", "", true); // the screen opens at its top
}

/* ---------- engine: troubleshooting case ---------- */
function runCase(el, c, onEnd, o = {}) {
  const s = o.state || (o.state = { used: [], bad: [], log: {}, time: 0, wrong: 0, viol: false, over: false });
  el.setAttribute("aria-live", "polite"); // these three show the answer in a redrawn page
  const checks = c.checks, fixes = c.fixesOrder || (c.fixesOrder = shuffle(c.fixes.map((f, i) => i)));
  const say = (k, t, cls) => { (s.log[k] = s.log[k] || []).push([t, cls]); };
  const ans = k => (s.log[k] || []).map(l => `<p class="ans ${l[1]}" data-k="${k}">${esc(l[0])}</p>`).join(""); // right under the button you tapped
  const draw = () => {
    el.innerHTML = `<div class="case">
      ${o.noNote ? "" : `<div class="note"><b>${esc(c.title)}</b><span class="who">${esc(c.who)}</span><p>"${esc(c.report)}"</p></div>`}
      <div class="acts"><div><h4>Find the cause</h4>${checks.map((k, i) => `<button class="act" data-c="${i}" ${s.used.includes(i) || s.over ? "disabled" : ""}><span>${esc(k.t)}${checkMean(k.t) ? `<em>${esc(checkMean(k.t))}</em>` : ""}</span><small>${k.cost} min</small></button>${ans("c" + i)}`).join("")}</div>
      <div><h4>Fix or pass on, once you know the cause</h4>${fixes.map(i => `<button class="act fix" data-f="${i}" ${s.bad.includes(i) || s.over ? "disabled" : ""}><span>${esc(c.fixes[i].t)}</span><small>${c.fixes[i].cost} min</small></button>${ans("f" + i)}`).join("")}</div></div>
      ${redo ? "" : `<p class="muted" style="margin:0">Time on this job: <strong>${s.time} min</strong>${c.par ? `, target ${c.par} min` : ""}</p>`}</div>`;
    $$(".act[data-c]", el).forEach(b => b.onclick = () => { const i = +b.dataset.c, k = checks[i]; s.used.push(i); s.time += k.cost; o.onCost && o.onCost(k.cost); say("c" + i, k.r, ""); show("c" + i); });
    $$(".act[data-f]", el).forEach(b => b.onclick = () => {
      const i = +b.dataset.f, f = c.fixes[i];
      s.time += f.cost; o.onCost && o.onCost(f.cost);
      if (!f.ok) { s.wrong++; s.waste = (s.waste || 0) + (f.cost || 0); s.bad.push(i); say("f" + i, f.r, "bad"); return show("f" + i); }
      if (f.needs && f.needs.some(n => ![].concat(n).some(m => s.used.includes(m)))) { // [[0, 2]]: either check shows it
      s.viol = true; s.guess = !s.used.length && f.needMsg !== ""; if (f.needMsg !== "") say("f" + i, (!s.used.length ? "Right fix, but you checked nothing first: that was a guess. Next time look for what proves it first." : f.needMsg || "Right fix, but nothing you checked showed the cause: that was a guess. Next time look for what proves it first."), "bad"); } // empty needMsg: the examples, where the bar explains
      else if (!f.needs && !s.used.length) { s.viol = true; s.guess = true; say("f" + i, "Right fix, but you checked nothing first: that was a guess. Next time look before you fix.", "bad"); } // the rule: a fix without knowing the cause costs
      say("f" + i, f.r, "good"); s.over = true; show("f" + i);
      onEnd(s);
    });
  };
  const show = k => { draw(); see($$(`[data-k="${k}"]`, el).pop()); };
  draw();
}
function trouble(el, cases, done) {
  let i = 0; const scores = [];
  const next = () => {
    const c = cases[i];
    el.innerHTML = `<div class="qhead"><span>Problem ${i + 1} of ${cases.length}</span>${redo ? "" : `<span>Target: ${c.par} min</span>`}</div><div class="meter"><i style="width:${i / cases.length * 100}%"></i></div><div class="cs"></div><div class="nx"></div>`;
    runCase($(".cs", el), { ...c, fixesOrder: null }, s => {
      const over = Math.max(0, s.time - (s.waste || 0) - c.par), sc = clamp(100 - 25 * s.wrong - (s.viol ? 30 : 0) - 4 * over); // a wrong fix costs 25 once, its minutes not again
      scores.push(sc); mark(i, sc >= PASS && !s.wrong && !s.viol);
      $(".nx", el).innerHTML = `<div class="fb good"><strong>Fixed in ${s.time - (s.waste || 0)} min${s.waste ? ` (${s.waste} min on wrong fixes not counted)` : ""}. Score ${sc}.</strong> ${s.wrong ? `${s.wrong > 1 ? `${s.wrong} wrong fixes: −25 each` : "1 wrong fix: −25"}.` : "No wrong fixes."}${s.guess ? " Fixed without checking anything first: −30." : s.viol ? " Fixed before the check that proves the cause: −30." : ""}${over ? ` ${over} min over the target (not counting wrong fixes): −${4 * over}.` : s.time > c.par ? ` Over the target time only because of the wrong fix${s.wrong > 1 ? "es" : ""}, so no extra points lost for time.` : ""}${sc < 100 ? ` The right fix: ${c.fixes.find(f => f.ok).t}.` : ""}<div class="row"><button class="btn" id="cn">${i + 1 < cases.length ? "Next problem" : "Finish"}</button></div></div>`;
      $("#cn", el).focus();
      $("#cn", el).onclick = () => { i++; if (i < cases.length) { next(); atTop(el); } else done(scores.reduce((a, b) => a + b, 0) / scores.length, `${each(cases, scores)}. Investigate first: checks are cheap, wrong fixes are not.`); };
    });
  };
  next();
}

/* ---------- engine: live shift ---------- */
function shift(el, done, rnd) {
  const SLA = { P1: 75, P2: 110, P3: 160, P4: 220 }, PR = ["P1", "P2", "P3", "P4"];
  if (rnd) deck = { id: "shift", k: pick([...G.shiftTickets.keys()], 6, rnd) }; // the daily shift: rnd is seeded, the same tickets for everyone
  const pool = demo ? [COACH.ticket] : rnd ? deck.k.map(k => G.shiftTickets[k]) : deal("shift", G.shiftTickets, 6);
  const q = []; let sel = null, t = 0, next = 22, paused = false, results = [];
  el.innerHTML = `<div class="shbar"><span id="shClock">Shift 0:00</span><span id="shDone">Closed 0 of ${pool.length}</span><span id="shSla">In time 0</span>${demo ? "" : '<button class="mini" id="shPause">Pause</button>'}</div><button class="qmore" hidden></button><div class="shift"><div class="queue" aria-label="Ticket queue"></div><div class="desk"></div></div>`;
  const fmt = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  const spawn = () => {
    if (q.length === pool.length) return;
    const d = $(".desk", el), y = d.getBoundingClientRect().top;
    q.push({ ...pool[q.length], n: q.length + 1, age: 0, extra: 0, st: "new", fixesOrder: null }); drawQueue();
    if (sel != null) scrollBy(0, d.getBoundingClientRect().top - y); // a new ticket must not push the button away you are about to tap
  };
  const used = k => k.age + k.extra, openFor = k => "open " + fmt(used(k)) + (k.st === "new" ? "" : " of " + fmt(SLA[k.p]));
  const drawQueue = () => {
    $(".queue", el).innerHTML = q.map((k, i) => [k, i]).sort((x, y) => (x[0].st === "closed") - (y[0].st === "closed")).map(([k, i]) => `<button class="qt note${sel === i ? " sel" : ""}${k.st === "closed" ? " closed" : ""}" data-i="${i}">
      <b>${esc(k.title)}</b><span class="who">${esc(k.who)}</span>
      <div class="row">${k.st === "new" ? '<span class="tag">New</span>' : prioTag(k.p)}<span class="tm">${k.st === "closed" ? (k.met ? "Closed in time" : "Closed late") : openFor(k)}</span></div>
      ${k.st !== "new" ? `<div class="bar"><i style="width:${Math.min(100, used(k) / SLA[k.p] * 100)}%" class="${used(k) > SLA[k.p] ? "late" : ""}"></i></div>` : ""}</button>`).join("");
    $$(".qt", el).forEach(b => b.onclick = () => { sel = +b.dataset.i; $(".shift", el).classList.add("on"); /* on a phone the intro folds away: the work moves up */ drawQueue(); drawDesk(); see($(".desk", el)); });
    more();
  };
  // Say when open tickets are out of view, so none waits unseen: a pill at the edge of the screen (it never pushes the work down) takes you there.
  const hid = () => $$(".qt:not(.closed):not(.sel)", el).filter(b => { const x = b.getBoundingClientRect(); return x.top >= innerHeight || x.bottom < x.height * 0.4; }); // not the one you work on; below only when wholly off screen, above when less than 40% shows
  const more = () => {
    const m = $(".qmore", el); if (!m || !m.isConnected) return;
    if (!m.onclick) { m.onclick = () => { const x = hid()[0]; if (x) x.scrollIntoView({ block: "center" }); }; const r = () => m.isConnected ? more() : (removeEventListener("scroll", r), removeEventListener("resize", r)); addEventListener("scroll", r, { passive: true }); addEventListener("resize", r); }
    const h = hid(), up = h.length && h[0].getBoundingClientRect().top < 0, n = h.length;
    m.hidden = !n; m.classList.toggle("up", !!up); m.textContent = n ? `${up ? "↑" : "↓"} ${n} waiting` : ""; m.setAttribute("aria-label", n ? `${n} open ticket${n > 1 ? "s" : ""} out of view, ${up ? "above" : "below"}: tap to see ${n > 1 ? "them" : "it"}` : "");
  };
  const tick = () => {
    $("#shClock", el).textContent = "Shift " + fmt(t);
    $$(".qt", el).forEach(b => {
      const k = q[+b.dataset.i]; if (!k || k.st === "closed") return;
      $(".tm", b).textContent = openFor(k);
      const bar = $(".bar i", b); if (bar) { bar.style.width = Math.min(100, used(k) / SLA[k.p] * 100) + "%"; bar.classList.toggle("late", used(k) > SLA[k.p]); }
    });
  };
  const timer = setInterval(() => {
    if (paused || demo || document.hidden || scr() !== "work" || askBox.open || $("details.lesson[open]", ws)) return; // reading doesn't cost time
    t++; q.forEach(k => { if (k.st !== "closed") k.age++; });
    if ((t >= next || q.every(k => k.st === "closed")) && q.length < pool.length) { spawn(); next = t + 20; }
    tick();
  }, 1000);
  cleanup = () => clearInterval(timer);
  if (!demo) $("#shPause", el).onclick = e => { paused = !paused; e.target.textContent = paused ? "Resume" : "Pause"; $(".desk", el).classList.toggle("held", paused); $(".shbar", el).classList.toggle("held", paused); };
  const drawDesk = () => {
    const d = $(".desk", el), k = q[sel];
    if (!k) { d.innerHTML = `<div class="card"><h3>Your desk</h3><p class="muted">Pick a ticket from the queue.${demo || redo ? "" : " New ones keep coming in, so watch the clocks."}</p></div>`; return; }
    if (k.st === "new") {
      d.innerHTML = `<div class="note"><b>${esc(k.title)}</b><span class="who">${esc(k.who)}</span><p>"${esc(k.report)}"</p></div><div class="field"><h4>Priority: how many people, and how much hurry?</h4><div class="prio">${PR.map(p => choice(`data-p="${p}"`, `${p} ${G.prio[p][0]}`, `${G.prio[p][1]} Close within ${fmt(SLA[p])}.`)).join("")}</div></div>`;
      $$(".pill", d).forEach(b => b.onclick = () => {
        const gap = Math.abs(PR.indexOf(b.dataset.p) - PR.indexOf(k.p));
        k.prioPts = gap === 0 ? 20 : gap === 1 ? 10 : 0; k.prioMsg = gap === 0 ? `Priority ${k.p}: correct. ${k.pw || ""}` : `You said ${b.dataset.p}. The right call is ${k.p} ${G.prio[k.p][0].toLowerCase()}. ${k.pw || G.prio[k.p][1]}`;
        k.st = "work"; drawQueue(); drawDesk(); see(d);
      });
      return;
    }
    if (k.st === "work") {
      d.innerHTML = `<div class="note"><b>${esc(k.title)}</b><span class="who">${esc(k.who)}</span><p>"${esc(k.report)}"</p></div><div class="fb ${k.prioPts === 20 ? "good" : "bad"}" style="margin:10px 0">${k.prioPts === 20 ? "✓" : "✗"} ${esc(k.prioMsg)}</div><p class="muted">Every action takes time from its clock.</p><div class="cw"></div>`;
      runCase($(".cw", d), k, s => { k.cs = s; k.st = "note"; setTimeout(() => { drawQueue(); drawDesk(); if (q[sel] === k) see(d); }, 700); }, { state: k.cs || (k.cs = { used: [], bad: [], log: {}, time: 0, wrong: 0, viol: false, over: false }), noNote: true, onCost: c => { k.extra += c * 4; tick(); } });
      return;
    }
    if (k.st === "note") {
      const fixed = Object.values(k.cs.log).find(l => l.some(x => x[1] === "good")); // what the fix did, you need it for the note
      const notes = k.noteOrder || (k.noteOrder = shuffle(k.notes.map((n, i) => i)));
      d.innerHTML = `<div class="note"><b>${esc(k.title)}</b><span class="who">${esc(k.who)}</span></div>${fixed.map(l => `<p class="ans ${l[1]}" style="margin-top:12px">${esc(l[0])}</p>`).join("")}<div class="field"><h4>Pick the ticket note to close it with</h4><div class="opts">${notes.map(i => `<button class="opt" data-n="${i}">${esc(k.notes[i])}</button>`).join("")}</div></div>`;
      $$(".opt", d).forEach(b => b.onclick = () => {
        const s = k.cs, best = +b.dataset.n === 0 && !s.viol; // a note can only hold what you found
        k.met = used(k) <= SLA[k.p];
        k.score = k.prioPts + Math.max(0, 50 - 15 * s.wrong - (s.viol ? 25 : 0)) + (k.met ? 20 : 0) + (best ? 10 : 0);
        k.st = "closed"; results.push(k); mark(k.n - 1, k.score >= PASS && k.prioPts === 20 && !s.wrong && !s.viol);
        $("#shDone", el).textContent = `Closed ${results.length} of ${pool.length}`;
        $("#shSla", el).textContent = "In time " + results.filter(r => r.met).length;
        const fb = d.innerHTML = `<div class="fb ${k.score >= 60 ? "good" : "bad"}"><strong>Closed: ${k.score} points.</strong> ${esc(k.prioMsg)} ${k.met ? "Closed in time." : "Closed too late for its SLA, the agreed time."} ${s.wrong ? s.wrong + (s.wrong > 1 ? " wrong fixes." : " wrong fix.") : ""} ${s.guess ? "You fixed it without checking anything first: −25." : s.viol ? "Fixed before the check that proves the cause: −25." : ""} ${+b.dataset.n === 0 && s.viol ? "That note names a cause you never checked, so it counts for nothing." : best ? "Good note." : "That note won't help the next tech: say what it was, what you did and how you know it works, and only what really happened."}</div>`;
        sel = null; drawQueue(); atTop(el); // back to the queue
        if (results.length === pool.length) {
          cleanup && cleanup(); cleanup = null;
          const met = results.filter(r => r.met).length;
          if (!demo) { S.stats.tickets += results.length; S.stats.sla += met; }
          return done(results.reduce((a, r) => a + r.score, 0) / results.length, `${fb}${met} of ${results.length} tickets closed in time. ${results.map(r => esc(r.title) + ": " + r.score).join("; ")}.`);
        } else if (q.length < pool.length && q.every(r => r.st === "closed")) { spawn(); next = t + 20; }
      });
    }
  };
  spawn(); spawn(); drawDesk(); tick();
}

/* ---------- engine: classify (triage, phishing) ---------- */
function classify(el, job, done) {
  const items = deal(job.id, job.items, job.ask), miss = []; let i = 0, total = 0;
  const show = () => {
    const it = items[i], pick = {};
    const card = job.render === "mail"
      ? `<div class="mail"><div class="mh"><div><strong>From:</strong> ${esc(it.from)}</div><div><strong>Subject:</strong> ${esc(it.subj)}</div></div><div class="mb"><p>${esc(it.body)}</p>${it.link ? `<p style="margin:0">Link goes to: <code>${esc(it.link)}</code></p>` : ""}</div></div>`
      : `<div class="note"><b>${job.noun || "Ticket"} ${i + 1}</b><p>"${esc(it.text)}"</p></div>`;
    el.innerHTML = `<div class="qhead"><span>${i + 1} of ${items.length}</span><span>Score so far ${i ? Math.round(total / i * 100) : 0}</span></div><div class="meter"><i style="width:${i / items.length * 100}%"></i></div>${job.about ? `<p class="muted">${esc(job.about)}</p>` : ""}${card}
      ${job.fields.map(f => `<div class="field"><h4>${esc(f.label)}</h4><div class="prio" data-f="${f.key}">${f.opts.map(o => choice(`data-v="${esc(o)}"`, f.name ? f.name[o] : o, f.say && f.say[o])).join("")}</div></div>`).join("")}
      <div class="row"><button class="btn" id="clSub" disabled>Submit</button></div><div class="fbx" role="status"></div>`;
    $$(".prio", el).forEach(g => $$(".pill", g).forEach(b => b.onclick = () => {
      if ($("#clSub", el).dataset.done) return;
      $$(".pill", g).forEach(x => x.classList.toggle("sel", x === b)); pick[g.dataset.f] = b.dataset.v;
      $("#clSub", el).disabled = Object.keys(pick).length < job.fields.length;
    }));
    $("#clSub", el).onclick = e => {
      e.target.dataset.done = 1; e.target.hidden = true;
      let pts = 0;
      job.fields.forEach(f => {
        const g = $(`.prio[data-f="${f.key}"]`, el), right = it[f.key], got = pick[f.key];
        const gap = Math.abs(f.opts.indexOf(got) - f.opts.indexOf(right));
        pts += got === right ? 1 : f.near && gap === 1 ? .5 : 0;
        $$(".pill", g).forEach(x => { x.classList.remove("sel"); if (x.dataset.v === right) x.classList.add("right"); else if (x.dataset.v === got) x.classList.add("wrong"); x.disabled = true; });
      });
      pts /= job.fields.length; total += pts; mark(i, pts === 1); if (pts < 1) miss.push([it.subj || it.text, `Right: ${job.fields.map(f => G.prio[it[f.key]] ? it[f.key] + " " + G.prio[it[f.key]][0].toLowerCase() : (f.name && f.name[it[f.key]]) || it[f.key]).join(", ")}. ${it.why}`]);
      $(".fbx", el).innerHTML = `<div class="fb ${pts === 1 ? "good" : "bad"}"><strong>${pts === 1 ? "Spot on." : pts > 0 ? "Partly right." : "Not this time."}</strong> ${esc(it.why)}<div class="row"><button class="btn" id="clN">${i + 1 < items.length ? "Next" : "Finish"}</button></div></div>`;
      $("#clN", el).focus();
      $("#clN", el).onclick = () => { i++; if (i < items.length) { show(); atTop(el); } else done(total / items.length * 100, `${Math.round(total * 10) / 10} of ${items.length} points.` + review(miss)); };
    };
  };
  show();
}

/* ---------- engine: shell ---------- */
function tok(line) {
  const out = []; let cur = "", q = null, has = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q) q = null; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; has = true; continue; }
    if (c === "\\" && i + 1 < line.length && line[i + 1] === " ") { cur += " "; i++; continue; }
    if (/\s/.test(c)) { if (cur || has) { out.push(cur); cur = ""; has = false; } continue; }
    cur += c;
  }
  if (cur || has) out.push(cur);
  return out;
}
const resolve = (c, p) => {
  if (!p || p === "~") return c.home;
  if (p.startsWith("~/")) p = c.home + p.slice(1);
  const base = p.startsWith("/") ? [] : c.cwd.split("/").filter(Boolean);
  for (const s of p.split("/")) { if (!s || s === ".") continue; if (s === "..") base.pop(); else base.push(s); }
  return "/" + base.join("/");
};
const isDir = (c, p) => { if (p === "/") return true; const pre = p + "/"; for (const k of c.fs.keys()) if (k.startsWith(pre)) return true; return (c.dirs || []).includes(p); };
const kids = (c, p) => {
  const pre = p === "/" ? "/" : p + "/", set = new Set();
  for (const k of c.fs.keys()) if (k.startsWith(pre)) set.add(k.slice(pre.length).split("/")[0]);
  (c.dirs || []).forEach(d => { if (d.startsWith(pre)) set.add(d.slice(pre.length).split("/")[0]); });
  return [...set].sort();
};
const filesUnder = (c, p) => { const pre = p === "/" ? "/" : p + "/"; return [...c.fs.keys()].filter(k => k.startsWith(pre)).sort(); };
const permStr = o => o.split("").map(d => { d = +d; return (d & 4 ? "r" : "-") + (d & 2 ? "w" : "-") + (d & 1 ? "x" : "-"); }).join("");
function lsLine(c, p, name) {
  const m = c.meta[p] || {}, dir = !c.fs.has(p);
  const size = m.size || (dir ? "4096" : String(c.fs.get(p).length));
  return `${dir ? "d" : "-"}${m.perm || (dir ? "rwxr-xr-x" : "rw-r--r--")} 1 ${(m.owner || c.user).padEnd(6)} ${(m.group || c.user).padEnd(6)} ${size.padStart(6)} Dec  5 09:14 ${name}`;
}
const LINUX = {
  pwd: c => c.cwd,
  whoami: c => c.user,
  hostname: c => c.host,
  echo: (c, a) => a.join(" "),
  cd: (c, a) => { const p = resolve(c, a[0]); if (!isDir(c, p)) return `cd: ${a[0]}: No such file or directory`; c.cwd = p; return ""; },
  ls: (c, a) => {
    const fl = a.filter(x => x.startsWith("-")).join(""), args = a.filter(x => !x.startsWith("-"));
    const all = fl.includes("a"), long = fl.includes("l");
    return (args.length ? args : ["."]).map(t => {
      const p = resolve(c, t);
      if (c.fs.has(p)) return long ? lsLine(c, p, t) : t;
      if (!isDir(c, p)) return `ls: cannot access '${t}': No such file or directory`;
      const names = (all ? [".", ".."] : []).concat(kids(c, p).filter(n => all || !n.startsWith("."))); // like the real ls -a, and like the warm-up
      const body = long ? names.map(n => lsLine(c, n === "." ? p : n === ".." ? p.replace(/\/[^/]+$/, "") || "/" : (p === "/" ? "" : p) + "/" + n, n)).join("\n") : names.map(n => /\s/.test(n) ? `'${n}'` : n).join("  ");
      return (args.length > 1 ? t + ":\n" : "") + body;
    }).join("\n");
  },
  cat: (c, a) => a.includes("-") ? "(cat - reads from the keyboard: a lone - means standard input, not a file. To read a file named -, give a path to it.)" : a.length ? a.filter(x => !x.startsWith("-")).map(f => { const p = resolve(c, f); if (c.fs.has(p)) return c.fs.get(p).replace(/\n$/, ""); if (isDir(c, p)) return `cat: ${f}: Is a directory`; return `cat: ${f}: No such file or directory`; }).join("\n") : "cat: missing file operand",
  head: (c, a, tail) => {
    let n = 10; const i = a.indexOf("-n"); if (i > -1) { n = +a[i + 1] || 10; a = a.filter((x, k) => k !== i && k !== i + 1); }
    const f = a.find(x => !x.startsWith("-")); if (!f) return "missing file operand";
    const p = resolve(c, f); if (!c.fs.has(p)) return `${f}: No such file or directory`;
    const l = c.fs.get(p).replace(/\n$/, "").split("\n"); return (tail ? l.slice(-n) : l.slice(0, n)).join("\n");
  },
  tail: (c, a) => LINUX.head(c, a, true),
  wc: (c, a) => { const f = a.find(x => !x.startsWith("-")); if (!f) return "wc: give a file: wc -l file counts its lines"; const p = resolve(c, f); if (!c.fs.has(p)) return `wc: ${f}: No such file or directory`; return c.fs.get(p).split("\n").filter((x, i, arr) => i < arr.length - 1 || x).length + " " + f; },
  grep: (c, a) => {
    const fl = a.filter(x => /^-[a-zA-Z]+$/.test(x)).join(""), rest = a.filter(x => !/^-[a-zA-Z]+$/.test(x));
    const rec = /[rR]/.test(fl), ci = fl.includes("i"), num = fl.includes("n");
    const pat = rest[0]; if (pat == null) return "usage: grep [-rin] PATTERN [FILE...]";
    let paths = rest.slice(1); if (!paths.length) { if (rec) paths = ["."]; else return "grep: reading from the keyboard is not supported here. Give a file."; }
    const hit = l => ci ? l.toLowerCase().includes(pat.toLowerCase()) : l.includes(pat);
    const out = [], many = paths.length > 1 || rec;
    for (const arg of paths) {
      const p = resolve(c, arg);
      let files = [];
      if (c.fs.has(p)) files = [[p, arg]];
      else if (isDir(c, p)) { if (!rec) { out.push(`grep: ${arg}: Is a directory`); continue; } files = filesUnder(c, p).map(k => [k, arg.replace(/\/$/, "") + k.slice(p === "/" ? 0 : p.length)]); }
      else { out.push(`grep: ${arg}: No such file or directory`); continue; }
      for (const [k, shown] of files) c.fs.get(k).split("\n").forEach((l, i) => { if (l && hit(l)) out.push((many ? shown + ":" : "") + (num ? (i + 1) + ":" : "") + l); });
    }
    return out.join("\n");
  },
  find: (c, a) => {
    let start = ".", name = null, type = null;
    for (let i = 0; i < a.length; i++) { if (a[i] === "-name" || a[i] === "-iname") name = a[++i]; else if (a[i] === "-type") type = a[++i]; else if (!a[i].startsWith("-")) start = a[i]; }
    const p = resolve(c, start); if (!isDir(c, p)) return `find: '${start}': No such file or directory`;
    const re = name ? new RegExp("^" + name.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i") : null;
    const items = new Set([p]);
    filesUnder(c, p).forEach(k => { items.add(k); let d = k; while ((d = d.slice(0, d.lastIndexOf("/"))) && d.length > p.length) items.add(d); });
    return [...items].sort().filter(k => {
      const base = k.split("/").pop(); const f = c.fs.has(k);
      if (type === "f" && !f) return false; if (type === "d" && f) return false;
      return !re || re.test(base);
    }).map(k => start.replace(/\/$/, "") + k.slice(p === "/" ? 0 : p.length)).join("\n");
  }
};

/* Windows network lab */
const ipcfg = (o, all) => `Windows IP Configuration\n\nEthernet adapter Ethernet:\n\n   Connection-specific DNS Suffix  . : contoso.local\n${all ? `   Description . . . . . . . . . . . : Intel(R) Ethernet Connection I219-LM\n   Physical Address. . . . . . . . . : 3C-52-82-1A-7F-09\n   DHCP Enabled. . . . . . . . . . . : ${o.dhcp === false ? "No" : "Yes"}\n` : ""}${o.apipa ? "   Autoconfiguration IPv4 Address. . : " : "   IPv4 Address. . . . . . . . . . . : "}${o.ip}\n   Subnet Mask . . . . . . . . . . . : ${o.mask}\n   Default Gateway . . . . . . . . . : ${o.gw || ""}${all ? `\n   DNS Servers . . . . . . . . . . . : ${o.dns || ""}` : ""}`;
const pingOk = (h, ip, ms = 3) => `\nPinging ${h === ip ? ip : h + " [" + ip + "]"} with 32 bytes of data:\n` + [0, 1, 2, 3].map(k => `Reply from ${ip}: bytes=32 time=${ms + k % 2}ms TTL=${ip.startsWith("10.") || ip.startsWith("192.") ? 128 : 117}`).join("\n") + `\n\nPing statistics for ${ip}:\n    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss)`;
const pingUnreach = (ip, from) => `\nPinging ${ip} with 32 bytes of data:\n` + [0, 1, 2, 3].map(() => `Reply from ${from}: Destination host unreachable.`).join("\n") + `\n\nPing statistics for ${ip}:\n    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss)`;
const pingFail = h => `\nPinging ${h} with 32 bytes of data:\n` + [0, 1, 2, 3].map(() => "PING: transmit failed. General failure.").join("\n") + `\n\nPing statistics for ${h}:\n    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss)`;
const noHost = h => `Ping request could not find host ${h}. Please check the name and try again.`;
const NAMES = { "intranet.contoso.local": "10.0.0.80", "intranet": "10.0.0.80", "google.com": "142.250.179.206", "www.google.com": "142.250.179.206", "contoso.com": "20.70.246.20", "printer": "192.168.10.20" };
const ipOf = h => /^\d+\.\d+\.\d+\.\d+$/.test(h) ? h : NAMES[h.toLowerCase()];
const WIN = {
  dhcp: (c, cmd, a, raw) => { // no DHCP
    const s = c.st, sw = (a[0] || "").toLowerCase();
    const conf = () => s.dhcp ? { ip: "10.0.20.57", mask: "255.255.255.0", gw: "10.0.20.1", dns: "10.0.0.53" } : { ip: "169.254.23.7", mask: "255.255.0.0", gw: "", dns: "fec0:0:0:ffff::1%1", apipa: true };
    if (cmd === "ipconfig") {
      if (sw === "/release") { s.released = true; return "\nWindows IP Configuration\n\nEthernet adapter Ethernet: address released."; }
      if (sw === "/renew") { s.dhcp = true; return ipcfg(conf()); }
      if (sw === "/flushdns") return "Successfully flushed the DNS Resolver Cache.";
      return ipcfg(conf(), sw === "/all");
    }
    if (cmd === "ping") { const h = a.filter(x => !x.startsWith("-"))[0]; if (!h) return "Usage: ping <host>"; if (!s.dhcp) return pingFail(h); const ip = ipOf(h); if (!ip) return noHost(h); return pingOk(h, ip); }
    if (cmd === "nslookup") return s.dhcp ? `Server:  dc01.contoso.local\nAddress:  10.0.0.53\n\nName:    ${a[0] || "contoso.local"}\nAddress:  ${ipOf(a[0] || "") || "10.0.0.10"}` : "DNS request timed out.\n    timeout was 2 seconds.\n*** Can't find server name: no response from server";
    if (cmd === "check") { if (s.dhcp) { c.solved = true; return "Lease 10.0.20.57 from DHCP, gateway answers. Maria is back online."; } c.fails++; return "Not yet: Maria still has no working address."; }
  },
  dns: (c, cmd, a, raw) => { // wrong DNS
    const s = c.st, sw = (a[0] || "").toLowerCase(), ok = s.dns === "10.0.0.53";
    if (cmd === "ipconfig") { if (sw === "/flushdns") { s.flushed = true; return "Successfully flushed the DNS Resolver Cache."; } if (sw === "/release" || sw === "/renew") return ipcfg({ ip: "10.0.20.88", mask: "255.255.255.0", gw: "10.0.20.1" }); return ipcfg({ ip: "10.0.20.88", mask: "255.255.255.0", gw: "10.0.20.1", dns: s.dns, dhcp: false }, sw === "/all"); }
    if (cmd === "ping") { const h = a.filter(x => !x.startsWith("-"))[0]; if (!h) return "Usage: ping <host>"; const isIp = /^\d+\.\d+\.\d+\.\d+$/.test(h); if (!isIp && !ok) return noHost(h); const ip = ipOf(h); if (!ip) return noHost(h); return pingOk(h, ip); }
    if (cmd === "nslookup") { const h = a[0] || "contoso.local"; return ok ? `Server:  dc01.contoso.local\nAddress:  10.0.0.53\n\nName:    ${h}\nAddress:  ${ipOf(h) || "10.0.0.10"}` : `DNS request timed out.\n    timeout was 2 seconds.\nServer:  UnKnown\nAddress:  ${s.dns}\n\n*** Request to UnKnown timed-out`; }
    if (/^(netsh)$/i.test(cmd) && /set\s+dns(servers)?/i.test(raw) || /^set-dnsclientserveraddress$/i.test(cmd)) { const ips = raw.match(/\d+\.\d+\.\d+\.\d+/g); if (!ips) return "The syntax supplied for this command is not valid. Check help for the correct syntax."; s.dns = ips[0]; return ""; }
    if (cmd === "check") { if (ok) { c.solved = true; return "intranet.contoso.local resolves to 10.0.0.80 via 10.0.0.53. Pieter's browser works again." + (s.flushed ? "" : " (Tip: ipconfig /flushdns clears old failed lookups.)"); } c.fails++; return `Not yet: names still don't resolve. DNS server is ${s.dns}.`; }
  },
  mask: (c, cmd, a, raw) => { // subnet mask
    const s = c.st, sw = (a[0] || "").toLowerCase(), ok = s.mask === "255.255.255.0";
    if (cmd === "ipconfig") { if (sw === "/flushdns") return "Successfully flushed the DNS Resolver Cache."; return ipcfg({ ip: "192.168.10.130", mask: s.mask, gw: "192.168.10.1", dns: "192.168.10.1", dhcp: false }, sw === "/all"); }
    if (cmd === "ping") { const h = a.filter(x => !x.startsWith("-"))[0]; if (!h) return "Usage: ping <host>"; const ip = ipOf(h); if (!ip) return noHost(h); if (ip.startsWith("192.168.10.") && !ok && +ip.split(".")[3] < 128) return pingUnreach(ip, "192.168.10.130"); if (!ip.startsWith("192.168.10.") && !ok) return pingFail(h); return pingOk(h, ip, 1); }
    if (cmd === "nslookup") return ok ? `Server:  router.contoso.local\nAddress:  192.168.10.1\n\nName:    ${a[0] || "printer"}\nAddress:  ${ipOf(a[0] || "") || "192.168.10.20"}` : "DNS request timed out.\n    timeout was 2 seconds.";
    if (/^netsh$/i.test(cmd) && /set\s+addr(ess)?/i.test(raw) && !/\bdhcp\b/i.test(raw) || /^new-netipaddress$/i.test(cmd)) { const ips = raw.match(/\d+\.\d+\.\d+\.\d+/g) || []; if (ips.length > 2 && (ips[0] !== "192.168.10.130" || ips[2] !== "192.168.10.1")) return "Not changed: this PC keeps its address 192.168.10.130 and the office gateway 192.168.10.1. Type those, with the right mask."; const m = raw.match(/255\.255\.255\.\d+/); const pl = raw.match(/-prefixlength\s+(\d+)/i); if (pl) { s.mask = pl[1] === "24" ? "255.255.255.0" : "255.255.255.128"; return ""; } if (!m) return "The syntax supplied for this command is not valid. Check help for the correct syntax."; s.mask = m[0]; return ""; }
    if (cmd === "check") { if (ok) { c.solved = true; return "Mask /24: printer 192.168.10.20 and gateway answer. Test page printed."; } c.fails++; return "Not yet: 192.168.10.20 is still unreachable."; }
  },
  gw: (c, cmd, a, raw) => { // wrong default gateway
    const s = c.st, sw = (a[0] || "").toLowerCase(), ok = s.gw === "192.168.20.1";
    const conf = all => ipcfg({ ip: "192.168.20.45", mask: "255.255.255.0", gw: s.gw, dns: "10.0.0.53", dhcp: false }, all);
    const local = ip => ip.startsWith("192.168.20.");
    if (cmd === "ipconfig") { if (sw === "/flushdns") return "Successfully flushed the DNS Resolver Cache."; return conf(sw === "/all"); }
    if (cmd === "ping") { const h = a.filter(x => !x.startsWith("-"))[0]; if (!h) return "Usage: ping <host>"; const ip = h === "fileserver" ? "192.168.20.10" : ipOf(h); if (!ip) return ok ? noHost(h) : `Ping request could not find host ${h}. Please check the name and try again.`; if (local(ip) && ip !== "192.168.20.254") return pingOk(h, ip, 1); if (!ok) return pingUnreach(ip, "192.168.20.45"); return pingOk(h, ip); }
    if (cmd === "tracert") { const h = a[0] || ""; const ip = ipOf(h) || h; if (!ok) return `\nTracing route to ${h} [${ip}]\n  1     *        *        *     Request timed out.\n  2     *        *        *     Request timed out.\n\nTrace complete.`; return `\nTracing route to ${h} [${ip}]\n  1    <1 ms    <1 ms    <1 ms  192.168.20.1\n  2     9 ms     8 ms     9 ms  ${ip}\n\nTrace complete.`; }
    if (cmd === "arp") return `\nInterface: 192.168.20.45 --- 0x7\n  Internet Address      Physical Address      Type\n  192.168.20.1          00-1d-aa-41-0c-12     dynamic\n  192.168.20.10         3c-52-82-0b-22-71     dynamic\n  192.168.20.30         00-80-77-5e-19-a4     dynamic`;
    if (cmd === "nslookup") return `Server:  dc01.contoso.local\nAddress:  10.0.0.53\n\n` + (ok ? `Name:    ${a[0] || "contoso.com"}\nAddress:  ${ipOf(a[0] || "") || "20.70.246.20"}` : "DNS request timed out.\n    timeout was 2 seconds.");
    if (/^netsh$/i.test(cmd) && /set\s+addr(ess)?/i.test(raw) && !/\bdhcp\b/i.test(raw)) { const ips = raw.match(/\d+\.\d+\.\d+\.\d+/g) || []; if (ips.length < 3) return "The syntax supplied for this command is not valid. Give the address, mask and gateway."; if (ips[0] !== "192.168.20.45") return "Not changed: this PC keeps its address 192.168.20.45. Type that, the mask and the right gateway."; s.gw = ips[2]; return ""; }
    if (cmd === "route") { const ips = raw.match(/\d+\.\d+\.\d+\.\d+/g) || []; if (/^route\s+(change|add)\s+0\.0\.0\.0/i.test(raw) && ips[2]) { s.gw = ips[2]; return " OK!"; } if (/print/i.test(raw)) return `IPv4 Route Table\n===========================================================================\nNetwork Destination        Netmask          Gateway       Interface  Metric\n          0.0.0.0          0.0.0.0   ${s.gw.padEnd(15)} 192.168.20.45     25`; return "Usage: route print | route change 0.0.0.0 mask 0.0.0.0 <gateway>"; }
    if (cmd === "check") { if (ok) { c.solved = true; return "Gateway 192.168.20.1 answers and contoso.com loads. Daan is back online."; } c.fails++; return `Not yet: traffic for outside goes to ${s.gw}, and nothing answers there.`; }
  },
  proxy: (c, cmd, a, raw) => { // stale WinHTTP proxy
    const s = c.st, sw = (a[0] || "").toLowerCase();
    if (cmd === "ipconfig") { if (sw === "/flushdns") return "Successfully flushed the DNS Resolver Cache."; return ipcfg({ ip: "10.0.20.73", mask: "255.255.255.0", gw: "10.0.20.1", dns: "10.0.0.53" }, sw === "/all"); }
    if (cmd === "ping") { const h = a.filter(x => !x.startsWith("-"))[0]; if (!h) return "Usage: ping <host>"; const ip = ipOf(h); if (!ip) return noHost(h); return pingOk(h, ip); }
    if (cmd === "nslookup") return `Server:  dc01.contoso.local\nAddress:  10.0.0.53\n\nName:    ${a[0] || "contoso.com"}\nAddress:  ${ipOf(a[0] || "") || "20.70.246.20"}`;
    if (/^netsh$/i.test(cmd) && /winhttp/i.test(raw)) {
      if (/show\s+proxy/i.test(raw)) return s.proxy ? `\nCurrent WinHTTP proxy settings:\n\n    Proxy Server(s) :  ${s.proxy}\n    Bypass List     :  <local>` : "\nCurrent WinHTTP proxy settings:\n\n    Direct access (no proxy server).";
      if (/reset\s+proxy/i.test(raw)) { s.proxy = ""; return "\nCurrent WinHTTP proxy settings:\n\n    Direct access (no proxy server)."; }
      if (/set\s+proxy/i.test(raw)) { const m = raw.match(/set\s+proxy\s+(?:proxy-server=)?"?([^\s"]+)/i); s.proxy = m ? m[1] : s.proxy; return `\nCurrent WinHTTP proxy settings:\n\n    Proxy Server(s) :  ${s.proxy}`; }
    }
    if (cmd === "curl") { const u = a.filter(x => !x.startsWith("-"))[0] || "https://contoso.com"; return s.proxy ? `curl: (7) Failed to connect to ${s.proxy.split(":")[0]} port ${s.proxy.split(":")[1] || 8080} after 21041 ms: Could not connect to server` : `HTTP/1.1 200 OK\nServer: Contoso web\n\n(${u} answered)`; }
    if (cmd === "check") { if (!s.proxy) { c.solved = true; return "WinHTTP goes direct. Windows Update finds updates and the apps sign in. Lotte is sorted."; } c.fails++; return `Not yet: services still try the proxy at ${s.proxy}.`; }
  },
  dup: (c, cmd, a, raw) => { // duplicate static address
    const s = c.st, sw = (a[0] || "").toLowerCase();
    const conf = all => s.dhcp ? ipcfg({ ip: "10.0.20.112", mask: "255.255.255.0", gw: "10.0.20.1", dns: "10.0.0.53" }, all) : ipcfg({ ip: "10.0.20.40(Duplicate)", mask: "255.255.255.0", gw: "10.0.20.1", dns: "10.0.0.53", dhcp: false }, all);
    if (cmd === "ipconfig") { if (sw === "/flushdns") return "Successfully flushed the DNS Resolver Cache."; if (sw === "/renew") return s.dhcp ? (s.renewed = true, conf(false)) : "An error occurred while renewing interface Ethernet : DHCP is not enabled on this network adapter."; if (sw === "/release") return s.dhcp ? "Ethernet adapter Ethernet: address released." : "The operation failed as no adapter is in the state permissible for this operation."; return conf(sw === "/all"); }
    if (cmd === "arp") return s.dhcp ? "\nInterface: 10.0.20.112 --- 0x7\n  Internet Address      Physical Address      Type\n  10.0.20.1             00-1d-aa-41-0c-12     dynamic\n  10.0.20.40            00-17-c8-9e-33-05     dynamic" : "\nInterface: 10.0.20.40 --- 0x7\n  Internet Address      Physical Address      Type\n  10.0.20.1             00-1d-aa-41-0c-12     dynamic\n  10.0.20.40            00-17-c8-9e-33-05     dynamic   (another device answers for this PC's own address)";
    if (cmd === "ping") { const h = a.filter(x => !x.startsWith("-"))[0]; if (!h) return "Usage: ping <host>"; const ip = ipOf(h); if (!ip) return noHost(h); if (s.dhcp) return pingOk(h, ip); return `\nPinging ${ip} with 32 bytes of data:\nReply from ${ip}: bytes=32 time=4ms TTL=117\nRequest timed out.\nRequest timed out.\nReply from ${ip}: bytes=32 time=5ms TTL=117\n\nPing statistics for ${ip}:\n    Packets: Sent = 4, Received = 2, Lost = 2 (50% loss)`; }
    if (cmd === "nslookup") return `Server:  dc01.contoso.local\nAddress:  10.0.0.53\n\nName:    ${a[0] || "contoso.com"}\nAddress:  ${ipOf(a[0] || "") || "20.70.246.20"}`;
    if (/^netsh$/i.test(cmd) && /set\s+addr(ess)?/i.test(raw)) { if (/\bdhcp\b/i.test(raw)) { s.dhcp = true; return ""; } const ips = raw.match(/\d+\.\d+\.\d+\.\d+/g) || []; if (ips[0] && ips[0] !== "10.0.20.40") { if (!ips[0].startsWith("10.0.20.") || ips[2] !== "10.0.20.1") return "Not changed: addresses here start with 10.0.20. and the gateway is 10.0.20.1. Better still: switch the PC to DHCP."; s.other = ips[0]; c.notes.push("You picked another static address by hand. It works until the next clash: company PCs use DHCP."); c.pen = (c.pen || 0) + 10; s.dhcp = true; return ""; } return "The syntax supplied for this command is not valid. Check help for the correct syntax."; }
    if (cmd === "check") { if (s.dhcp) { c.solved = true; return `Address ${s.other || "10.0.20.112"} from ${s.other ? "a static entry" : "DHCP"}, no duplicate, zero packet loss. Sven's connection holds.`; } c.fails++; return "Not yet: 10.0.20.40 is still in use by both the PC and the printer."; }
  }
};
// Every command of WIN_HELP that a fault doesn't answer itself, worked out from what that PC's own ipconfig and ping say.
const winMore = (c, cmd, a, raw, own) => {
  const cfg = own(c, "ipconfig", ["/all"], "ipconfig /all"), val = k => ((cfg.match(new RegExp(k + "[ .]*: ([^\\n(]*)")) || [])[1] || "").trim();
  const ip = val("IPv4 Address"), mask = val("Subnet Mask"), gw = val("Default Gateway"), dns = val("DNS Servers"), dhcp = val("DHCP Enabled") === "Yes";
  const reach = h => { const p = own(c, "ping", [h], "ping " + h); return /could not find host/.test(p) ? null : /Received = [1-4]/.test(p) && !/unreachable/.test(p); }, arg = () => a.filter(x => !x.startsWith("-"))[0];
  const net = x => x.split(".").map((v, k) => v & mask.split(".")[k]).join("."), local = x => net(x) === net(ip);
  if (cmd === "tracert") { const h = arg(); if (!h) return "Usage: tracert <name or address>"; const to = ipOf(h) || h, ok = reach(h); if (ok === null) return `Unable to resolve target system name ${h}.`;
    const near = local(to) || to === gw; return `\nTracing route to ${h === to ? h : `${h} [${to}]`}\nover a maximum of 30 hops:\n\n` + (!ok ? "  1     *        *        *     Request timed out.\n  2     *        *        *     Request timed out.\n" : (near ? "" : `  1    <1 ms    <1 ms    <1 ms  ${gw}\n`) + `  ${near ? 1 : 2}     3 ms     2 ms     3 ms  ${to}\n`) + "\nTrace complete."; }
  if (cmd === "arp") return gw && reach(gw) ? `\nInterface: ${ip} --- 0x7\n  Internet Address      Physical Address      Type\n  ${gw.padEnd(22)}00-1d-aa-41-0c-12     dynamic` : "No ARP Entries Found.";
  if (cmd === "route") { if (!/print/i.test(raw)) return "Usage: route print"; const row = (d, m, g, x) => `${d.padStart(17)}${m.padStart(17)}${g.padStart(16)}${ip.padStart(16)}${x.padStart(7)}`;
    return "IPv4 Route Table\n===========================================================================\nActive Routes:\nNetwork Destination        Netmask          Gateway       Interface  Metric\n" + (gw ? row("0.0.0.0", "0.0.0.0", gw, "25") + "\n" : "") + row(net(ip), mask, "On-link", "281"); }
  if (cmd === "curl") { const u = arg() || "http://intranet", h = u.replace(/^\w+:\/\//, "").split(/[/:]/)[0], ok = reach(h); return ok === null ? `curl: (6) Could not resolve host: ${h}` : ok ? `HTTP/1.1 200 OK\nServer: Contoso web\n\n(${u} answered)` : `curl: (28) Failed to connect to ${h} port 80 after 21003 ms: Timed out`; }
  if (cmd !== "netsh") return;
  if (!a.length) return 'Usage: netsh <part> <command>\nWhat you can do with it here:\n  netsh interface ip set address "Ethernet" dhcp\n  netsh interface ip set address "Ethernet" static <address> <mask> <gateway>\n  netsh interface ip set dns "Ethernet" static <address>\n  netsh winhttp show proxy\n  netsh winhttp reset proxy\nTap Commands for every command with an example.';
  if (/winhttp/i.test(raw)) return /(show|reset)\s+proxy/i.test(raw) ? "\nCurrent WinHTTP proxy settings:\n\n    Direct access (no proxy server)." : "Usage: netsh winhttp show proxy | netsh winhttp reset proxy";
  if (/set\s+dns/i.test(raw)) { const x = (raw.match(/\d+\.\d+\.\d+\.\d+/) || [])[0]; if (!x) return "The syntax supplied for this command is not valid. Check help for the correct syntax."; return x === dns ? "" : dhcp ? "Not changed: this PC gets its DNS server from DHCP, together with its address." : `Not changed: this PC uses the DNS server ${dns}, and that is the right one.`; }
  if (/set\s+addr(ess)?/i.test(raw)) { if (/\bdhcp\b/i.test(raw)) return dhcp ? "DHCP is already enabled on this interface." : `Not changed: this office gives this PC the fixed address ${ip}. Change only what's wrong, with static.`;
    const x = raw.match(/\d+\.\d+\.\d+\.\d+/g) || []; if (x.length < 3) return "The syntax supplied for this command is not valid. Give the address, mask and gateway.";
    return dhcp ? "Not changed: company PCs get their address from DHCP. ipconfig /renew asks for one." : x[0] === ip && x[1] === mask && x[2] === gw ? "" : `Not changed: ${ip}, mask ${mask} and gateway ${gw} are already right for this PC. The fault is somewhere else.`; }
  return `The following command was not found: ${a.join(" ")}.`;
};
for (const k in WIN) { const own = WIN[k]; WIN[k] = (c, cmd, a, raw) => { const r = own(c, cmd, a, raw); return r !== undefined ? r : winMore(c, cmd, a, raw, own); }; }
const WIN_HELP = `Look:
ipconfig /all            all settings
ping 192.168.10.1        does this address answer?
nslookup www.contoso.com  which address has this name?
tracert 8.8.8.8          the way to an address
arp -a                   who has which address nearby
route print              the ways out
curl http://intranet     get a web page
netsh winhttp show proxy  does this PC send web traffic through a proxy server?
Repair (put in your own numbers):
ipconfig /renew          ask for an address again
ipconfig /flushdns       forget old names
netsh interface ip set address "Ethernet" dhcp  get an address automatically
netsh interface ip set address "Ethernet" static 10.1.1.20 255.255.255.0 10.1.1.1  set the address, mask and gateway yourself
netsh interface ip set dns "Ethernet" static 10.1.1.53  set the DNS server
netsh winhttp reset proxy  stop using a proxy server
Also: cls, hint, check`;

/* sysadmin servers */
const big = c => c.fs.has("/var/log/app/debug.log") && c.fs.get("/var/log/app/debug.log").length > 0;
// All services of a server, as systemctl without more words shows them. l: [[name, "on" | "failed" | "off"]]
const units = l => "UNIT                 LOAD   ACTIVE   SUB\n" + l.map(([n, st]) => `${(n + ".service").padEnd(20)} loaded ${st === "on" ? "active   running" : st === "failed" ? "failed   failed" : "inactive dead"}`).join("\n") + "\nsystemctl status <name> tells more about one.";
const unitFile = (n, desc, user, exec) => `# /lib/systemd/system/${n}.service\n[Unit]\nDescription=${desc}\n\n[Service]\n${user ? "User=" + user + "\n" : ""}ExecStart=${exec}\n\n[Install]\nWantedBy=multi-user.target`;
// What a server answers when its own story has nothing to add: a healthy machine. Every command of a job's help, lesson and warm-up works on each of its servers.
const SRVBASE = {
  df: () => "Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda1        40G  9.2G   29G  25% /\ntmpfs           2.0G     0  2.0G   0% /dev/shm",
  free: (c, a) => a.includes("-h") ? "               total        used        free      shared  buff/cache   available\nMem:           7.8Gi       1.1Gi       5.8Gi        12Mi       0.9Gi       6.5Gi\nSwap:             0B          0B          0B" : "               total        used        free      shared  buff/cache   available\nMem:            7951        1120        5940          12         891        6660\nSwap:              0           0           0",
  du: (c, a) => (a.filter(x => !x.startsWith("-")).length ? a.filter(x => !x.startsWith("-")) : ["."]).map(t => "4.0K    " + t).join("\n"),
  truncate: (c, a) => { const f = a.filter(x => !x.startsWith("-") && x !== "0")[0], p = resolve(c, f || ""); if (!f) return "truncate: you must specify -s 0 and a file"; if (!c.fs.has(p)) return `truncate: cannot open '${f}' for writing: No such file or directory`; c.fs.set(p, ""); c.meta[p] = { ...c.meta[p], size: "0" }; return ""; },
  lsof: () => "", uptime: () => " 09:20:11 up 12 days,  3:08,  1 user,  load average: 0.12, 0.09, 0.05", date: () => "Sat Dec  5 09:20:11 UTC 2026",
  dmesg: () => "[    0.000000] Linux version 6.8.0-45-generic\n[    2.114203] EXT4-fs (sda1): mounted filesystem with ordered data mode",
  ps: c => `USER       PID %CPU %MEM COMMAND\nroot         1  0.0  0.1 /sbin/init\nroot       702  0.0  0.1 sshd: /usr/sbin/sshd -D\n${c.user}     5100  0.0  0.1 -bash`, top: c => SRVBASE.ps(c),
  ss: () => "State   Recv-Q Send-Q  Local Address:Port   Process\nLISTEN  0      128           0.0.0.0:22     users:((\"sshd\",pid=702,fd=3))",
  kill: (c, a) => { const t = a.filter(x => !x.startsWith("-"))[0]; if (!t) return "kill: usage: kill <number of the program>. ps aux shows the numbers."; if (t === "1" || t === "702") { c.pen += 15; c.notes.push("Killed a system process (" + t + "). Read ps output before killing."); return "Operation not permitted (and a very bad idea)"; } return `kill: (${t}) - No such process`; },
  certbot: (c, a) => a[0] === "certificates" ? "Saving debug log to /var/log/letsencrypt/letsencrypt.log\n\nNo certificates found." : a[0] === "renew" ? "No renewals were attempted." : "Usage: certbot certificates | certbot renew",
  nginx: c => c.sc.web ? "nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful" : `nginx: command not found. ${c.host} has no web server nginx.`,
  journalctl: (c, a) => a.includes("-u") ? "-- No entries --" : `Add the name of a service: journalctl -u ${c.sc.unit}`,
  chown: (c, a) => { const [o, ...f] = a.filter(x => !x.startsWith("-")); if (!f.length) return "chown: missing operand. For example: chown root:app file"; const [u, g] = o.split(":"); return f.map(x => { const p = resolve(c, x); if (!c.fs.has(p) && !isDir(c, p)) return `chown: cannot access '${x}': No such file or directory`; c.meta[p] = { ...c.meta[p], ...(u ? { owner: u } : {}), ...(g ? { group: g } : {}) }; return ""; }).filter(Boolean).join("\n"); },
  chmod: (c, a) => { const [m, ...f] = a.filter(x => !/^-[A-Z]+$/.test(x)); if (!f.length) return "chmod: missing operand. For example: chmod 640 file"; return f.map(x => { const p = resolve(c, x); if (!c.fs.has(p) && !isDir(c, p)) return `chmod: cannot access '${x}': No such file or directory`; const was = (c.meta[p] || {}).perm || (c.fs.has(p) ? "rw-r--r--" : "rwxr-xr-x"), d = [0, 1, 2].map(g => [..."rwx"].reduce((n, ch, k) => n + (was[g * 3 + k] === ch ? [4, 2, 1][k] : 0), 0)); let n = d;
      if (/^[0-7]{3,4}$/.test(m)) n = m.slice(-3).split("").map(Number); else { const sm = /^([ugoa]*)([+=-])([rwx]+)$/.exec(m); if (!sm) return `chmod: invalid mode: '${m}'`; const v = [..."rwx"].reduce((t, ch, k) => t + (sm[3].includes(ch) ? [4, 2, 1][k] : 0), 0); n = d.map((x, k) => !sm[1] || sm[1].includes("a") || sm[1].includes("ugo"[k]) ? (sm[2] === "+" ? x | v : sm[2] === "-" ? x & ~v : v) : x); }
      c.meta[p] = { ...c.meta[p], perm: permStr(n.join("")) }; return ""; }).filter(Boolean).join("\n"); },
  sed: (c, a) => {
    const ex = a.find(x => /^s(.).*\1.*\1g?$/.test(x)), file = a.filter(x => !x.startsWith("-") && x !== ex).pop();
    if (!ex || !file) return "usage: sed -i 's/old/new/' <file>";
    const p = resolve(c, file); if (!c.fs.has(p)) return `sed: can't read ${file}: No such file or directory`;
    const d = ex[1], parts = ex.slice(2).split(d); if (parts.length < 2) return "sed: -e expression #1: unterminated `s' command";
    const [from, to, fl = ""] = parts; if (!from) return "sed: -e expression #1: no previous regular expression";
    let re; try { re = new RegExp(from, fl.includes("g") ? "g" : ""); } catch (e) { return "sed: -e expression #1: invalid pattern"; }
    const t = c.fs.get(p).split("\n").map(l => l.replace(re, to)).join("\n"); if (!a.includes("-i")) return t.replace(/\n$/, "") + "\n(sed without -i only shows the result. Add -i to change the file.)"; c.fs.set(p, t); return "";
  }
};
const SRV = {
  disk: {
    title: "web01: shop down", host: "web01", user: "admin", home: "/home/admin", par: 360,
    brief: "Ticket: \"The web shop shows connection refused since 03:00.\" Bring it back and remove the cause. Type check when you think it is fixed.",
    files: { "/home/admin/NOTES.txt": "web01 runs nginx (the shop) and applog (writes to /var/log/app).\nHealthy means: curl localhost returns HTTP 200.\n", "/var/log/app/debug.log": "[DEBUG] 03:00:00 request headers dump ...\n[DEBUG] 03:00:00 request headers dump ...\n(37 GB of this)\n", "/var/log/app/app.log": "03:00:01 INFO shop started\n", "/var/log/nginx/error.log": "2026/12/05 03:00:14 [emerg] 812#812: write() to \"/run/nginx.pid\" failed (28: No space left on device)\n", "/etc/nginx/nginx.conf": "user www-data;\nworker_processes auto;\npid /run/nginx.pid;\ninclude /etc/nginx/sites-enabled/*;\n" },
    dirs: ["/usr", "/opt", "/tmp", "/var/lib"], meta: { "/var/log/app/debug.log": { size: "37G", owner: "app", group: "app" }, "/var/log/app/app.log": { size: "12M", owner: "app", group: "app" } },
    state: { full: true, held: false, nginx: false, stopped: false },
    hints: ["Read the error first: systemctl status nginx", "No space left on device. Check the disk with df -h, then find what's big with du -sh /var/log/*", "Empty the giant log without deleting it: truncate -s 0 /var/log/app/debug.log, then systemctl restart nginx"],
    web: true, unit: "nginx", cmds: [["systemctl", "all services: which run, which failed"], ["systemctl status nginx", "is nginx running? Its last message"], ["journalctl -u nginx", "the log of one service"], ["df -h", "how full each disk is (Use%)"], ["du -sh /var/*", "how big each folder in /var is"], ["ls -l /var/log/app", "the files in a folder, with their size"], ["systemctl cat applog", "how a service is set up"], ["truncate -s 0 /var/log/app/debug.log", "empty a file, but keep it"], ["lsof +L1", "deleted files that a program still holds"], ["systemctl restart nginx", "start a service again"], ["curl localhost", "ask the site for its page"]],
    run(c, cmd, a, raw) {
      const s = c.st;
      const red = raw.match(/^:?\s*>\s*(\S+)$/);
      if (red) { cmd = "truncate"; a = ["-s", "0", red[1]]; }
      if (cmd === "df") return `Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda1        40G  ${s.full ? " 40G     0 100%" : "3.1G   35G   9%"} /\ntmpfs           2.0G     0  2.0G   0% /dev/shm`;
      if (cmd === "du") {
        const sizes = { "/var/log/app/debug.log": big(c) ? "37G" : "0", "/var/log/app/app.log": "12M", "/var/log/app": big(c) ? "37G" : "12M", "/var/log/nginx": "8.0K", "/var/log": big(c) ? "37G" : "14M", "/var/lib": "180M", "/var": big(c) ? "38G" : "200M", "/usr": "2.1G", "/etc": "6.2M", "/home": "48K", "/opt": "4.0K", "/tmp": "64K", "/": big(c) ? "40G" : "2.4G" };
        const targets = a.filter(x => !x.startsWith("-")); if (!targets.length) targets.push(".");
        return targets.flatMap(t => {
          if (t.endsWith("/*")) { const b = resolve(c, t.slice(0, -2) || "/"); return kids(c, b).map(k => (b === "/" ? "" : b) + "/" + k); }
          return [resolve(c, t)];
        }).map(p => `${(sizes[p] || "4.0K").padEnd(7)} ${p}`).join("\n");
      }
      if (cmd === "rm") {
        const f = a.filter(x => !x.startsWith("-"));
        if (f.some(x => resolve(c, x) === "/" || x === "/*")) { c.pen += 20; c.notes.push("Tried rm on /. Never."); return "rm: it is dangerous to operate recursively on '/'\nrm: use --no-preserve-root to override this failsafe"; }
        return f.map(x => { const p = resolve(c, x);
          if (!c.fs.has(p)) return isDir(c, p) ? `rm: cannot remove '${x}': Is a directory` : `rm: cannot remove '${x}': No such file or directory`;
          c.fs.delete(p);
          if (p === "/var/log/app/debug.log") { if (s.full) s.held = true; }
          if (p === "/var/log/app/app.log") { c.pen += 5; c.notes.push("Deleted the app's current log, which you may need later."); }
          return ""; }).filter(Boolean).join("\n");
      }
      if (cmd === "truncate") { const f = a.filter(x => !x.startsWith("-") && x !== "0")[0]; const p = resolve(c, f || ""); c.fs.set(p, ""); c.meta[p] = { size: "0", owner: "app", group: "app" }; if (p === "/var/log/app/debug.log" && !s.held) s.full = false; return ""; }
      if (cmd === "lsof") return s.held ? "COMMAND  PID USER   FD   TYPE        SIZE/OFF NLINK NAME\napplog  2231  app    3w   REG     39728447488     0 /var/log/app/debug.log (deleted)" : "";
      if (cmd === "systemctl") {
        const sub = a[0], svc = (a[1] || "").replace(".service", "");
        if (!sub) return units([["applog", s.stopped ? "off" : "on"], ["nginx", s.nginx ? "on" : "failed"]]);
        if (sub === "cat" && svc === "applog") return "[Service]\nUser=app\nExecStart=/opt/applog/applog --level=DEBUG --out=/var/log/app/debug.log\nRestart=always";
        if (sub === "cat" && svc === "nginx") return unitFile("nginx", "A high performance web server", "", "/usr/sbin/nginx");
        if (svc === "nginx") {
          if (sub === "status") return s.nginx ? "● nginx.service - A high performance web server\n     Active: active (running)" : "● nginx.service - A high performance web server\n     Loaded: loaded (/lib/systemd/system/nginx.service; enabled)\n     Active: failed (Result: exit-code) since Sat 2026-12-05 03:00:14\n    Process: 812 ExecStart=/usr/sbin/nginx (code=exited, status=1/FAILURE)\n\nDec 05 03:00:14 web01 nginx[812]: nginx: [emerg] write() to \"/run/nginx.pid\" failed (28: No space left on device)";
          if (sub === "start" || sub === "restart") { if (s.full) return "Job for nginx.service failed because the control process exited with error code.\nSee \"systemctl status nginx.service\" and \"journalctl -xeu nginx.service\" for details."; s.nginx = true; return ""; }
          if (sub === "stop") { s.nginx = false; return ""; }
        }
        if (svc === "applog") {
          if (sub === "status") return s.stopped ? "● applog.service\n     Active: inactive (dead)" : "● applog.service - App logger\n     Active: active (running)\n   Main PID: 2231 (applog)\n     Note: running with --level=DEBUG";
          if (sub === "restart" || sub === "stop") { if (s.held) { s.held = false; s.full = false; } s.stopped = sub === "stop"; return ""; }
          if (sub === "start") { s.stopped = false; return ""; }
        }
        if (svc === "nginx" || svc === "applog") return "";
        return svc ? `Unit ${svc.includes(".") ? svc : svc + ".service"} could not be found.` : "Usage: systemctl status|start|stop|restart <service>";
      }
      if (cmd === "journalctl") { const svc = (a[a.indexOf("-u") + 1] || "").replace(".service", ""); if (svc === "nginx") return "Dec 05 03:00:14 web01 nginx[812]: [emerg] write() to \"/run/nginx.pid\" failed (28: No space left on device)\nDec 05 03:00:14 web01 systemd[1]: nginx.service: Failed with result 'exit-code'."; if (svc === "applog") return "Dec 04 14:02:11 web01 applog[2231]: started with --level=DEBUG (temporary, remove after test -- Kim)\nDec 04 14:02:11 web01 applog[2231]: writing to /var/log/app/debug.log"; return SRVBASE.journalctl(c, a); }
      if (cmd === "curl") return s.nginx ? "HTTP/1.1 200 OK\nServer: nginx\n\n<!doctype html><title>Contoso Shop</title>" : "curl: (7) Failed to connect to localhost port 80 after 0 ms: Connection refused";
      if (cmd === "check") {
        if (s.nginx && !s.full) { if (s.stopped) { c.pen += 10; c.notes.push("You left applog stopped: the app now logs nothing."); } c.solved = true; return "curl localhost: 200 OK. Disk at 9%. The shop is back.\nReal-world follow-up: let applog write less (log level INFO instead of DEBUG), and let logrotate start a new log every day, so the disk can't fill up like this again."; }
        c.fails++; return "Not yet: " + (s.full ? "the disk is still full." : "nginx isn't running.");
      }
    }
  },
  port: {
    title: "web02: nginx won't start", host: "web02", user: "admin", home: "/home/admin", par: 300,
    brief: "Ticket: \"Team wiki is down since this morning's reboot.\" nginx serves the wiki on port 80. Fix it and type check.",
    files: { "/home/admin/NOTES.txt": "web02: nginx serves the internal wiki on port 80.\n", "/home/dev/README": "quick test server on :80, will kill it later -- dev\n", "/etc/nginx/sites-enabled/wiki": "server {\n  listen 80;\n  root /srv/wiki;\n}\n" },
    dirs: ["/srv/wiki", "/tmp"], meta: {}, state: { py: true, nginx: false, pg: true },
    hints: ["Read why nginx fails: systemctl status nginx or journalctl -u nginx", "Address already in use: something else holds port 80. ss -tlnp shows who.", "kill 4120 (the leftover python test server), then systemctl start nginx"],
    web: true, unit: "nginx", cmds: [["systemctl", "all services: which run, which failed"], ["systemctl status nginx", "is nginx running? Its last message"], ["journalctl -u nginx", "the log of one service"], ["ss -tlnp", "which program holds which port, with its number (pid)"], ["ps aux", "every program, with its number and its user"], ["kill 1234", "stop the program with number 1234"], ["systemctl start nginx", "start a service"], ["curl localhost", "ask the site for its page"]],
    run(c, cmd, a) {
      const s = c.st;
      if (cmd === "systemctl") {
        const sub = a[0], svc = (a[1] || "").replace(".service", "");
        if (!sub) return units([["nginx", s.nginx ? "on" : "failed"], ["postgresql", s.pg ? "on" : "failed"]]);
        if (sub === "cat" && svc === "nginx") return unitFile("nginx", "A high performance web server", "", "/usr/sbin/nginx");
        if (svc === "nginx") {
          if (sub === "status") return s.nginx ? "● nginx.service\n     Active: active (running)" : "● nginx.service - A high performance web server\n     Active: failed (Result: exit-code) since Sat 2026-12-05 07:58:03\n\nDec 05 07:58:03 web02 nginx[990]: nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)";
          if (sub === "start" || sub === "restart") { if (s.py) return "Job for nginx.service failed because the control process exited with error code.\nSee \"systemctl status nginx.service\" and \"journalctl -xeu nginx.service\" for details."; s.nginx = true; return ""; }
          if (sub === "enable") { s.enabled = true; return "Created symlink /etc/systemd/system/multi-user.target.wants/nginx.service."; }
        }
        if (svc === "postgresql" && sub === "status") return s.pg ? "● postgresql.service\n     Active: active (running)" : "● postgresql.service\n     Active: failed";
        if (svc === "nginx" || svc === "postgresql") return "";
        return svc ? `Unit ${svc.includes(".") ? svc : svc + ".service"} could not be found.` : "Usage: systemctl status|start|restart <service>";
      }
      if (cmd === "journalctl") return "Dec 05 07:58:03 web02 nginx[990]: nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)\nDec 05 07:58:03 web02 nginx[990]: nginx: [emerg] still could not bind()\nDec 05 07:58:03 web02 systemd[1]: nginx.service: Failed with result 'exit-code'.";
      if (cmd === "ss" || cmd === "netstat") return "State   Recv-Q Send-Q  Local Address:Port   Process\nLISTEN  0      128           0.0.0.0:22     users:((\"sshd\",pid=702,fd=3))\n" + (s.py ? "LISTEN  0      5             0.0.0.0:80     users:((\"python3\",pid=4120,fd=3))\n" : "") + (s.nginx ? "LISTEN  0      511           0.0.0.0:80     users:((\"nginx\",pid=5012,fd=6))\n" : "") + (s.pg ? "LISTEN  0      244         127.0.0.1:5432   users:((\"postgres\",pid=812,fd=5))" : "");
      if (cmd === "ps") return "USER       PID %CPU %MEM COMMAND\nroot         1  0.0  0.1 /sbin/init\nroot       702  0.0  0.1 sshd: /usr/sbin/sshd -D\n" + (s.pg ? "postgres   812  0.3  2.4 /usr/lib/postgresql/16/bin/postgres -D /var/lib/postgresql\n" : "") + (s.py ? "dev       4120  0.0  0.3 python3 -m http.server 80\n" : "") + (s.nginx ? "root      5012  0.0  0.2 nginx: master process /usr/sbin/nginx\n" : "") + "admin     5100  0.0  0.1 -bash";
      if (cmd === "kill" || cmd === "pkill" || cmd === "killall") {
        const t = a.filter(x => !x.startsWith("-"))[0] || "";
        if (t === "4120" || /python/.test(t)) { s.py = false; return ""; }
        if (t === "812" || /postgres/.test(t)) { s.pg = false; c.pen += 20; c.notes.push("You killed the database (postgres) on the way."); return ""; }
        if (t === "1" || t === "702" || /sshd|init/.test(t)) { c.pen += 15; c.notes.push("Killed a system process (" + t + "). Read ps output before killing."); return "Operation not permitted (and a very bad idea)"; }
        return `kill: (${t}) - No such process`;
      }
      if (cmd === "curl") return s.py ? "HTTP/1.0 200 OK\nServer: SimpleHTTP/0.6 Python/3.12\n\n<title>Directory listing for /</title>  (that is the python test server, not the wiki)" : s.nginx ? "HTTP/1.1 200 OK\nServer: nginx\n\n<title>Team wiki</title>" : "curl: (7) Failed to connect to localhost port 80 after 0 ms: Connection refused";
      if (cmd === "check") { if (s.nginx && !s.py) { c.solved = true; return "nginx owns port 80 and the wiki answers.\nReal-world follow-up: tell the dev, and make sure nothing else claims port 80 at boot."; } c.fails++; return "Not yet: " + (s.py ? "port 80 is still taken by the python test server." : "nginx isn't running."); }
    }
  },
  perm: {
    title: "app01: billing crashes", host: "app01", user: "admin", home: "/home/admin", par: 360,
    brief: "Ticket: \"Invoices didn't go out, billing service is dead.\" Find out why it crashes, fix it safely and type check.",
    files: { "/home/admin/NOTES.txt": "app01 runs billing (systemd unit billing.service).\nIt reads /etc/billing/config.yml, which holds the database password.\n", "/etc/billing/config.yml": "db_host: 10.0.5.12\ndb_user: billing\ndb_password: ********\ninvoice_day: 1\n", "/opt/billing/run": "#!/bin/sh\nexec python3 /opt/billing/app.py\n" },
    dirs: ["/tmp"], meta: {}, state: { owner: "root", group: "root", perm: "600", running: false, warned: false },
    hints: ["See why it crashes: journalctl -u billing", "Permission denied on the config. Who runs the service (systemctl cat billing) and who owns the file (ls -l /etc/billing)?", "chown root:billing /etc/billing/config.yml and chmod 640 /etc/billing/config.yml, then systemctl restart billing"],
    unit: "billing", cmds: [["systemctl status billing", "is it running? How did it end?"], ["journalctl -u billing", "the log of one service: read the error"], ["systemctl cat billing", "how it's set up. User= is who runs it"], ["ls -l /etc/billing", "who owns the files, and their rights"], ["id billing", "the user billing and its groups"], ["chown root:billing file", "owner root, group billing"], ["chmod 640 file", "owner reads and writes, group reads, others nothing"], ["systemctl restart billing", "start it again"]],
    run(c, cmd, a) {
      const s = c.st, P = "/etc/billing/config.yml";
      c.meta[P] = { perm: permStr(s.perm), owner: s.owner, group: s.group };
      const readable = () => (s.owner === "billing" && +s.perm[0] >= 4) || (s.group === "billing" && +s.perm[1] >= 4) || +s.perm[2] >= 4;
      const target = x => { const p = resolve(c, x); return p === P || p === "/etc/billing"; };
      if (cmd === "systemctl") {
        const sub = a[0], svc = (a[1] || "").replace(".service", "");
        if (!sub) return units([["billing", s.running ? "on" : "failed"]]);
        if (svc !== "billing") return svc ? `Unit ${svc.includes(".") ? svc : svc + ".service"} could not be found.` : "Usage: systemctl status|restart|cat <service>";
        if (sub === "cat") return "# /etc/systemd/system/billing.service\n[Unit]\nDescription=Billing service\n\n[Service]\nUser=billing\nGroup=billing\nExecStart=/opt/billing/run\nRestart=on-failure\n\n[Install]\nWantedBy=multi-user.target";
        if (sub === "status") return s.running ? "● billing.service - Billing service\n     Active: active (running)" : "● billing.service - Billing service\n     Active: failed (Result: exit-code) since Sat 2026-12-05 06:00:02\n    Process: 3311 ExecStart=/opt/billing/run (code=exited, status=1/FAILURE)";
        if (sub === "start" || sub === "restart") { if (!readable()) return "Job for billing.service failed because the control process exited with error code.\nSee \"systemctl status billing.service\" and \"journalctl -xeu billing.service\" for details."; s.running = true; return ""; }
        if (sub === "stop") { s.running = false; return ""; } return "";
      }
      if (cmd === "journalctl") return "Dec 05 06:00:02 app01 billing[3311]: Traceback (most recent call last):\nDec 05 06:00:02 app01 billing[3311]:   File \"/opt/billing/app.py\", line 14, in load_config\nDec 05 06:00:02 app01 billing[3311]: PermissionError: [Errno 13] Permission denied: '/etc/billing/config.yml'\nDec 05 06:00:02 app01 systemd[1]: billing.service: Main process exited, code=exited, status=1/FAILURE";
      if (cmd === "id") return a[0] === "billing" ? "uid=1002(billing) gid=1002(billing) groups=1002(billing)" : "uid=1000(admin) gid=1000(admin) groups=1000(admin),27(sudo)";
      if (cmd === "chown") { const f = a.filter(x => !x.startsWith("-")); if (f.length < 2 || !target(f[1])) return "chown: missing operand or wrong file"; const [o, g] = f[0].split(":"); if (o) s.owner = o; if (g) s.group = g; return ""; }
      if (cmd === "chgrp") { const f = a.filter(x => !x.startsWith("-")); if (f.length < 2 || !target(f[1])) return "chgrp: missing operand or wrong file"; s.group = f[0]; return ""; }
      if (cmd === "chmod") {
        const f = a.filter(x => !/^-[A-Z]+$/.test(x)); if (f.length < 2 || !target(f[1])) return "chmod: missing operand or wrong file";
        let m = f[0];
        if (/^[0-7]{3,4}$/.test(m)) s.perm = m.slice(-3);
        else { const sm = m.match(/^([ugoa]*)([+-])([rwx]+)$/); if (!sm) return `chmod: invalid mode: '${m}'`; const who = sm[1] || "a"; const bits = (sm[3].includes("r") ? 4 : 0) | (sm[3].includes("w") ? 2 : 0) | (sm[3].includes("x") ? 1 : 0); const d = s.perm.split("").map(Number); [["u", 0], ["g", 1], ["o", 2]].forEach(([w, i]) => { if (who.includes(w) || who.includes("a")) d[i] = sm[2] === "+" ? d[i] | bits : d[i] & ~bits; }); s.perm = d.join(""); }
        if (!s.warned && (+s.perm[2] & 2)) { s.warned = true; c.pen += 30; c.notes.push("World-writable config: anyone on the box can change billing settings. Never 777."); }
        else if (!s.warned && (+s.perm[2] & 4)) { s.warned = true; c.pen += 10; c.notes.push("World-readable config: every account on the box can read the database password."); }
        return "";
      }
      if (cmd === "check") { if (s.running) { c.solved = true; return `billing is running. Config is ${permStr(s.perm)} ${s.owner}:${s.group}.` + (+s.perm[2] ? "" : " Locked down properly."); } c.fails++; return "Not yet: billing is not running."; }
      if (cmd === "ls" || cmd === "cat") return undefined;
    }
  },
  oom: {
    title: "app02: reports stopped", host: "app02", user: "admin", home: "/home/admin", par: 300,
    brief: "Ticket: \"The nightly reports didn't run and the reports page times out.\" Find out what killed the service, fix the cause and type check.",
    files: { "/home/admin/NOTES.txt": "app02 runs reports (reports.service) and a queue worker (worker.service).\nBoth restart cleanly with systemctl.\n" },
    dirs: ["/opt/worker", "/opt/reports", "/tmp"], meta: {}, state: { leak: true, reports: false },
    hints: ["Why did it die? systemctl status reports", "The OOM killer stopped it: memory ran out. free -m, then ps aux shows who is eating it.", "systemctl restart worker (it leaks memory), then systemctl start reports"],
    unit: "reports", cmds: [["systemctl", "all services: which run, which failed"], ["systemctl status reports", "is it running? How did it end?"], ["journalctl -u reports", "the log of one service"], ["free -m", "the memory in MB: used and free"], ["df -h", "how full each disk is"], ["ps aux", "every program, with its share of the memory (%MEM)"], ["top", "the same, the busiest first"], ["dmesg", "messages of the system itself"], ["systemctl restart worker", "restart a service: that frees its memory"], ["systemctl start reports", "start a service"], ["curl localhost", "ask the reports page"]],
    run(c, cmd, a) {
      const s = c.st;
      const ps = () => "USER       PID %CPU %MEM    RSS COMMAND\nroot         1  0.0  0.1   9800 /sbin/init\nroot       640  0.0  0.1   7100 sshd: /usr/sbin/sshd -D\n" + `worker    ${s.pid || 3120} ${s.leak ? " 4.1 88.3 7193004" : " 1.2  3.0  246000"} python3 /opt/worker/worker.py\n` + (s.reports ? "reports   5230  2.0  6.4  521000 /opt/reports/server --port 80\n" : "") + "admin     5301  0.0  0.1   5200 -bash";
      if (cmd === "free" && a.some(x => /^-\w*h/.test(x))) return `               total        used        free      shared  buff/cache   available\nMem:           7.8Gi       ${s.leak ? "7.6Gi        61Mi" : "1.1Gi       5.8Gi"}        12Mi       100Mi       ${s.leak ? " 90Mi" : "6.5Gi"}\nSwap:             0B          0B          0B`; // -h: the same as on the other servers
      if (cmd === "free") return `               total        used        free      shared  buff/cache   available\nMem:            7951        ${s.leak ? "7790          61" : "1120        5940"}          12         100        ${s.leak ? " 90" : "6660"}\nSwap:              0           0           0`;
      if (cmd === "ps" || cmd === "top") return (cmd === "top" ? `top - 09:21:44 up 12 days,  load average: ${s.leak ? "3.92" : "0.41"}\nMiB Mem :   7951.0 total, ${s.leak ? "  61.0 free" : "5940.0 free"}\n\n` : "") + ps();
      if (cmd === "dmesg") return "[1043022.118] Out of memory: Killed process 4410 (server) total-vm:1102340kB, anon-rss:498120kB, oom_score_adj:0\n[1043022.121] oom_reaper: reaped process 4410 (server)";
      if (cmd === "systemctl") {
        const sub = a[0], svc = (a[1] || "").replace(".service", "");
        if (!sub) return units([["reports", s.reports ? "on" : "failed"], ["worker", "on"]]);
        if (sub === "cat" && svc === "reports") return unitFile("reports", "Nightly reports", "reports", "/opt/reports/server --port 80");
        if (sub === "cat" && svc === "worker") return unitFile("worker", "Queue worker", "worker", "python3 /opt/worker/worker.py") + "\n(Restart=always: when it stops, systemd starts it again)";
        if (svc === "reports") {
          if (sub === "status") return s.reports ? "● reports.service - Nightly reports\n     Active: active (running)" : "● reports.service - Nightly reports\n     Active: failed (Result: oom-kill) since Sat 2026-12-05 02:00:31\n   Main PID: 4410 (code=killed, signal=KILL)";
          if (sub === "start" || sub === "restart") { if (s.leak) return "Job for reports.service failed because the control process exited with error code.\n(the new process was killed by the OOM killer again within seconds)"; s.reports = true; return ""; }
        }
        if (svc === "worker") {
          if (sub === "status") return s.leak ? "● worker.service - Queue worker\n     Active: active (running) since Fri 2026-11-20 08:12:03; 2 weeks 1 day ago\n     Memory: 6.8G" : "● worker.service - Queue worker\n     Active: active (running)\n     Memory: 240.2M";
          if (sub === "restart" || sub === "stop") { s.leak = false; s.pid = (s.pid || 3120) + 37; if (sub === "stop") { c.pen += 10; c.notes.push("You stopped the worker: the queue now piles up. A restart frees the memory and keeps it running."); } return ""; }
          if (sub === "start") return "";
        }
        if (svc === "reports" || svc === "worker") return "";
        return svc ? `Unit ${svc.includes(".") ? svc : svc + ".service"} could not be found.` : "Usage: systemctl status|start|restart <service>";
      }
      if (cmd === "journalctl") { const svc = (a[a.indexOf("-u") + 1] || "").replace(".service", ""); if (svc === "reports") return "Dec 05 02:00:31 app02 systemd[1]: reports.service: A process of this unit has been killed by the OOM killer.\nDec 05 02:00:31 app02 systemd[1]: reports.service: Failed with result 'oom-kill'."; if (svc === "worker") return "Dec 05 01:58:02 app02 worker[3120]: memory in use 6.7 GB, queue length 0\nDec 05 02:10:02 app02 worker[3120]: memory in use 6.9 GB, queue length 0"; return SRVBASE.journalctl(c, a); }
      if (cmd === "kill" || cmd === "pkill" || cmd === "killall") {
        const t = a.filter(x => !x.startsWith("-"))[0] || "";
        if (t === String(s.pid || 3120) || /worker|python/.test(t)) { s.leak = false; s.pid = (s.pid || 3120) + 37; c.pen += 5; c.notes.push("kill freed the memory and systemd restarted the worker. systemctl restart worker does the same, cleanly."); return ""; }
        if (t === "1" || t === "640" || /sshd|init/.test(t)) { c.pen += 15; c.notes.push("Killed a system process (" + t + "). Read ps output before killing."); return "Operation not permitted (and a very bad idea)"; }
        return `kill: (${t}) - No such process`;
      }
      if (cmd === "curl") return s.reports ? "HTTP/1.1 200 OK\n\n<title>Contoso reports</title>" : "curl: (7) Failed to connect to localhost port 80 after 0 ms: Connection refused";
      if (cmd === "check") { if (s.reports && !s.leak) { c.solved = true; return "Reports run, memory use is back to 1.1 GB of 8 GB.\nNext step in real life: set a memory limit for the worker (MemoryMax= in its service file), so it can't use up all memory of the server. And tell the developers their program keeps taking more memory: only they can fix that leak."; } c.fails++; return "Not yet: " + (s.leak ? "memory is still almost full." : "reports isn't running."); }
    }
  },
  cert: {
    title: "web03: browser warning", host: "web03", user: "admin", home: "/home/admin", par: 300,
    brief: "Ticket: \"Customers see 'Your connection is not private' on shop.contoso.com since this morning.\" Fix it so it stays fixed, then type check.",
    files: { "/home/admin/NOTES.txt": "web03 serves shop.contoso.com over HTTPS with nginx.\nCertificates come from Let's Encrypt via certbot and are valid for 90 days.\n", "/etc/nginx/sites-enabled/shop": "server {\n  listen 443 ssl;\n  server_name shop.contoso.com;\n  ssl_certificate /etc/letsencrypt/live/shop.contoso.com/fullchain.pem;\n  ssl_certificate_key /etc/letsencrypt/live/shop.contoso.com/privkey.pem;\n}\n", "/etc/letsencrypt/live/shop.contoso.com/fullchain.pem": "-----BEGIN CERTIFICATE-----\n(certificate data)\n-----END CERTIFICATE-----\n", "/etc/letsencrypt/live/shop.contoso.com/privkey.pem": "(private key: never paste this anywhere)\n" },
    dirs: ["/tmp"], meta: { "/etc/letsencrypt/live/shop.contoso.com/privkey.pem": { perm: "rw-------", owner: "root", group: "root" } }, state: { renewed: false, loaded: false, timer: false },
    hints: ["Check the certificate's dates: openssl x509 -enddate -noout -in /etc/letsencrypt/live/shop.contoso.com/fullchain.pem", "Expired yesterday, and certbot.timer is off, so nothing renewed it. certbot renew gets a new one; nginx only uses it after a reload.", "certbot renew, systemctl reload nginx, systemctl enable --now certbot.timer"],
    web: true, unit: "nginx", cmds: [["curl https://shop.contoso.com", "look at the shop the way a customer does"], ["date", "the date and time of the server"], ["certbot certificates", "until when each certificate is valid"], ["openssl x509 -enddate -noout -in /etc/letsencrypt/live/shop.contoso.com/fullchain.pem", "the last day of one certificate file"], ["certbot renew", "get new certificates"], ["systemctl reload nginx", "nginx reads its files again, without stopping"], ["systemctl status certbot.timer", "does the renewal run by itself?"], ["systemctl enable --now certbot.timer", "start it now and after every restart"], ["ss -tlnp", "which program holds which port"]],
    run(c, cmd, a, raw) {
      const s = c.st, exp = s.renewed ? "Mar  5 08:41:10 2027 GMT" : "Dec  4 03:12:40 2026 GMT";
      if (cmd === "ss" || cmd === "netstat") return SRVBASE.ss() + "\nLISTEN  0      511           0.0.0.0:80     users:((\"nginx\",pid=1201,fd=6))\nLISTEN  0      511           0.0.0.0:443    users:((\"nginx\",pid=1201,fd=7))";
      if (cmd === "ps" || cmd === "top") return SRVBASE.ps(c).replace("\nadmin", "\nroot      1201  0.0  0.2 nginx: master process /usr/sbin/nginx\nadmin");
      if (cmd === "openssl") { if (!/x509/.test(raw)) return "openssl: try openssl x509 -enddate -noout -in <file>"; return /enddate|dates/.test(raw) ? "notAfter=" + exp : "Certificate:\n    Subject: CN = shop.contoso.com\n    Validity\n        Not After : " + exp; }
      if (cmd === "certbot") {
        if (a[0] === "certificates") return `Found the following certs:\n  Certificate Name: shop.contoso.com\n    Domains: shop.contoso.com\n    Expiry Date: ${s.renewed ? "2027-03-05 08:41:10+00:00 (VALID: 89 days)" : "2026-12-04 03:12:40+00:00 (INVALID: EXPIRED)"}\n    Certificate Path: /etc/letsencrypt/live/shop.contoso.com/fullchain.pem`;
        if (a[0] === "renew") { s.renewed = true; return "Processing /etc/letsencrypt/renewal/shop.contoso.com.conf\nRenewing an existing certificate for shop.contoso.com\n\nCongratulations, all renewals succeeded:\n  /etc/letsencrypt/live/shop.contoso.com/fullchain.pem (success)"; }
        return "Usage: certbot certificates | certbot renew";
      }
      if (cmd === "systemctl") {
        const sub = a[0], unit = a.filter(x => !x.startsWith("-")).slice(1)[0] || "";
        if (!sub) return units([["nginx", "on"]]) + "\n\nUNIT           ACTIVE\ncertbot.timer  " + (s.timer ? "active" : "inactive");
        if (/^certbot(\.timer)?$/.test(unit)) {
          if (sub === "status") return `● certbot.timer - Run certbot twice daily\n     Loaded: loaded (/lib/systemd/system/certbot.timer; ${s.timerEnabled ? "enabled" : "disabled"})\n     Active: ${s.timer ? "active (waiting)" : "inactive (dead) since Mon 2026-08-31 14:03:55"}` + (s.timerEnabled && !s.timer ? "\n(enabled: it starts at the next restart. systemctl start certbot.timer starts it now)" : "");
          if (sub === "enable" || sub === "start") { if (sub === "start" || /--now/.test(raw)) s.timer = true; if (sub === "enable") s.timerEnabled = true; return sub === "enable" ? "Created symlink /etc/systemd/system/timers.target.wants/certbot.timer → /lib/systemd/system/certbot.timer." : ""; }
          if (sub === "stop" || sub === "disable") { if (sub === "stop" || /--now/.test(raw)) s.timer = false; if (sub === "disable") s.timerEnabled = false; return ""; }
          return "";
        }
        if (/^nginx(\.service)?$/.test(unit)) {
          if (sub === "cat") return unitFile("nginx", "A high performance web server", "", "/usr/sbin/nginx");
          if (sub === "status") return "● nginx.service - A high performance web server\n     Active: active (running) since Thu 2026-11-12 10:01:44";
          if (sub === "reload" || sub === "restart") { if (s.renewed) s.loaded = true; return ""; } return "";
        }
        return unit ? `Unit ${unit} could not be found.` : "Usage: systemctl status|reload|restart|enable <unit>";
      }
      if (cmd === "curl") return s.loaded ? "HTTP/2 200\nserver: nginx\n\n<title>Contoso Shop</title>" : "curl: (60) SSL certificate problem: certificate has expired\nMore details here: https://curl.se/docs/sslcerts.html";
      if (cmd === "check") {
        if (s.loaded && !s.timerEnabled) return s.timer ? "Not yet: the timer that renews the certificate runs now, but it's disabled, so after a restart it's off again. Look: systemctl status certbot.timer" : "Not yet: the certificate is new, but the timer that renews it is off. Look: systemctl status certbot.timer"; // no points off: nothing said the timer before
        if (s.loaded) { c.solved = true; return `shop.contoso.com serves a certificate valid until 5 March 2027. ${s.timer ? "certbot.timer will renew it in time." : "certbot.timer starts at the next restart. Start it now too: sudo systemctl start certbot.timer"}`; }
        c.fails++; return "Not yet: " + (s.renewed ? "the new certificate is on disk, but nginx still serves the old one." : "the certificate is still expired.");
      }
    }
  },
  conf: {
    title: "web04: intranet down after a change", host: "web04", user: "admin", home: "/home/admin", par: 300,
    brief: "Ticket: \"The intranet is down since Kim edited the nginx config this morning.\" There is no text editor on this box. Fix it and type check.",
    files: { "/home/admin/NOTES.txt": "Change log 08:55 (Kim): added the new hostname to the intranet site config, then restarted nginx.\n", "/etc/nginx/sites-enabled/intranet": "server {\n  listen 80;\n  sever_name intranet.contoso.local intra.contoso.local;\n  root /srv/intranet;\n}\n", "/etc/nginx/nginx.conf": "user www-data;\nworker_processes auto;\ninclude /etc/nginx/sites-enabled/*;\n" },
    dirs: ["/srv/intranet", "/tmp"], meta: {}, state: { running: false, tested: false },
    hints: ["systemctl status nginx, then nginx -t to test the configuration", "unknown directive \"sever_name\": a typo on line 3. No editor here, but sed -i 's/old/new/' <file> replaces text in a file.", "sed -i 's/sever_name/server_name/' /etc/nginx/sites-enabled/intranet, then nginx -t and systemctl restart nginx"],
    web: true, unit: "nginx", cmds: [["systemctl status nginx", "is nginx running? Its last message"], ["journalctl -u nginx", "the log of one service"], ["nginx -t", "test the settings: it names the file and the line"], ["cat /etc/nginx/sites-enabled/intranet", "show a file"], ["grep -n name /etc/nginx/sites-enabled/intranet", "the lines with name, with their number"], ["sed -i 's/wrng/wrong/' file", "replace wrng by wrong in a file (no editor here)"], ["systemctl restart nginx", "start it again"], ["curl localhost", "ask the site for its page"]],
    run(c, cmd, a, raw) {
      const s = c.st, F = "/etc/nginx/sites-enabled/intranet";
      const bad = () => /\bsever_name\b/.test(c.fs.get(F) || "") ? 'unknown directive "sever_name" in /etc/nginx/sites-enabled/intranet:3' : !/server_name/.test(c.fs.get(F) || "") ? 'no "server_name" in /etc/nginx/sites-enabled/intranet: did the edit go wrong? cat the file' : "";
      if (cmd === "nano" || cmd === "vi" || cmd === "vim") return `${cmd}: command not found (no editor on this box: use sed -i 's/old/new/' <file>)`;
      if (cmd === "nginx") { if (!a.includes("-t")) return "Use nginx -t to test, and systemctl to start or restart."; s.tested = true; const b = bad(); return b ? `nginx: [emerg] ${b}\nnginx: configuration file /etc/nginx/nginx.conf test failed` : "nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful"; }
      if (cmd === "systemctl") {
        const sub = a[0], svc = (a[1] || "").replace(".service", "");
        if (!sub) return units([["nginx", s.running ? "on" : "failed"]]);
        if (svc !== "nginx") return svc ? `Unit ${svc.includes(".") ? svc : svc + ".service"} could not be found.` : "Usage: systemctl status|restart <service>";
        if (sub === "cat") return unitFile("nginx", "A high performance web server", "", "/usr/sbin/nginx");
        if (sub === "status") return s.running ? "● nginx.service - A high performance web server\n     Active: active (running)" : `● nginx.service - A high performance web server\n     Active: failed (Result: exit-code) since Sat 2026-12-05 08:55:40\n\nDec 05 08:55:40 web04 nginx[1201]: nginx: [emerg] ${bad() || 'unknown directive "sever_name" in /etc/nginx/sites-enabled/intranet:3'}`;
        if (sub === "start" || sub === "restart" || sub === "reload") { if (bad()) return "Job for nginx.service failed because the control process exited with error code.\nSee \"systemctl status nginx.service\" and \"journalctl -xeu nginx.service\" for details."; if (!s.tested && !s.warned) { s.warned = true; c.pen += 5; c.notes.push("Next time run nginx -t before a restart: a bad config would have kept the site down."); } s.running = true; return ""; }
        return "";
      }
      if (cmd === "journalctl") return "Dec 05 08:55:40 web04 nginx[1201]: nginx: [emerg] unknown directive \"sever_name\" in /etc/nginx/sites-enabled/intranet:3\nDec 05 08:55:40 web04 systemd[1]: nginx.service: Failed with result 'exit-code'.";
      if (cmd === "curl") return s.running ? "HTTP/1.1 200 OK\nServer: nginx\n\n<title>Contoso intranet</title>" : "curl: (7) Failed to connect to localhost port 80 after 0 ms: Connection refused";
      if (cmd === "check") { if (s.running && !bad()) { c.solved = true; return "nginx -t is clean and the intranet answers on both hostnames.\nReal-world follow-up: test configs before restarting, and keep them in version control so a bad edit is easy to roll back."; } c.fails++; return "Not yet: " + (bad() ? "the config still has an error." : "nginx isn't running."); }
    }
  }
};

const LAB_HELP = `This is a small Linux. Pipes and redirection work: ls -la | grep log, echo hi > file.
Look:   ls -la, cd, pwd, cat, less, head, tail, file, stat, find, grep, history
Text:   sort, uniq, cut, tr, sed, awk, wc, diff, base64, strings, tee
Files:  nano, mkdir, touch, cp, mv, rm, tar, gzip, zcat, chmod, chown, chgrp
People: whoami, id, sudo, adduser, usermod, groupadd, ssh
System: systemctl, journalctl, ps, kill, ss, curl, ping, df, du, lsblk, mount, apt, ufw, crontab, env, reboot
man <command> explains one of them.
`;
// The Commands list: the command on its own line, what it does indented under it. Reads well on a phone too.
const helpText = t => t.replace(/^(\S[^\n]*?) {2,}(\S[^\n]*)$/gm, "$1\n    $2").replace(/^ {5,}(?=\S)/gm, "    "); // a long command's explanation was already on its own line, far in
const WAR_HELP = [["ls", "show the files in this folder"], ["ls -a", "show all files, hidden ones too"], ["cd docs", "go into the folder docs"], ["cd ..", "go one folder up"], ["cat readme", "show what's in the file readme"], ["cat \"my file\"", "a name with spaces needs quotes"], ["cat ./-", "a file called -: ./ says it's in this folder"], ["find . -name \"*.key\"", "search below this folder for names that end in .key"], ["grep word file", "show the lines of a file with that word"], ["grep -r word docs", "search every file in the folder docs"], ["tail -n 1 file", "show the last line. -n says how many lines"]];
const PC_HELP = `Files: cd, dir, type, copy, move, ren, del, md, rd, attrib, fc, tree, robocopy, find, findstr, notepad
PC: hostname, whoami, systeminfo, set, tasklist, taskkill, net use, net user, net localgroup, sfc, dism, chkdsk, gpupdate, shutdown
Network: ipconfig, ping, nslookup, tracert, netstat
With /? every command explains itself, for example: copy /?
Is it done? Type check, or tap Check my work.`;
function shell(el, job, done) {
  // A fresh set every run: one server from the job's pool, three of the six network faults,
  // or one wargame level per tier with a made-up password.
  const word = () => pick(G.wargameWords, 1)[0] + (10 + Math.floor(Math.random() * 90));
  const set = () => job.warm ? job.scen.flat() : Array.isArray(job.scen[0]) ? dealEach(job.id, job.scen) : deal(job.id, job.scen, job.ask || 3, true);
  const list = job.mode === "srv" ? deal(job.id, job.pool, 1).map(x => SRV[x])
    : job.mode === "lab" ? set().map(make => { const pw = word(); return { ...make(pw), pw }; }) // machines from linuxjobs.js
    : job.mode !== "linux" ? set().map(x => typeof x === "function" ? x() : x)
    : set().map(t => { const pw = word(); return { ...t, pw, files: t.files(pw), hints: t.hints(pw) }; });
  let i = 0; const scores = [], skip = job.from || 0; // parts of a warm-up done before
  const run = keep => { // keep: when the player starts this task over, what stays (clock, hints, mistakes)
    const sc = list[i], win = job.mode === "win", ps = job.mode === "ps";
    const lab = job.mode === "lab", srv = job.mode === "srv" || (lab && !!sc.check), steps = sc.steps, cost = steps ? 2 : srv ? 12 : 15;
    const pc = lab && !!sc.pc, c = lab ? Object.assign((pc ? CMD : LX).open(sc), { hints: 0, fails: 0 }) : { sc, fs: new Map(Object.entries(sc.files || {})), dirs: sc.dirs || [], meta: { ...(sc.meta || {}) }, home: sc.home || "/", cwd: sc.home || "/", user: sc.user || "admin", host: sc.host || "wargame", st: ps ? sc.state() : JSON.parse(JSON.stringify(sc.state || {})), pen: 0, notes: [], solved: false, hints: 0, fails: 0, at: 0 };
    const nix = !win && !ps && !pc; // a Linux machine
    if (keep && (nix || ps)) Object.assign(c, keep.c);
    const runner = ps ? runPS : win ? WIN[sc.id] : sc.run ? sc.run.bind(sc) : (cx, cmd, a) => { if (cmd === "submit") { submit(a[0]); return null; } };
    const fin = [["hint", steps ? "the command for this step, again" : redo || job.warm ? "a tip for the next step" : "a tip for the next step. It costs points"], ...steps ? [] : [srv ? ["check", lab ? "is it done? Or tap Check my work" : "is it fixed?"] : ["submit abc12", "give the password you found, here abc12"]], ["startover", "put this task back as it was. It costs nothing"]];
    const help = ps ? PS_LAB_HELP : win ? WIN_HELP : pc ? (steps ? PC_HELP.replace(/\nIs it done\?[^\n]*$/, "\nEach step shows the command to type.") : PC_HELP) : steps ? "Each step shows the command to type, and what it does.\n" + LX.help(fin) : sc.cmds || !lab ? LX.help([...sc.cmds || WAR_HELP, ...fin]) : LAB_HELP + (sc.check ? "Is it done? Type check, or tap Check my work." : "Found it? submit <password>");
    const prompt = () => lab ? c.prompt() : ps ? "PS C:\\>" : win ? sc.prompt : `${c.user}@${c.host}:${c.cwd === c.home ? "~" : c.cwd.startsWith(c.home + "/") ? "~" + c.cwd.slice(c.home.length) : c.cwd}$`;
    const t0 = keep ? keep.t0 : clock(), hist = [], shown = keep && keep.c.shown || []; let hp = 0, hn = shown.length ? shown[shown.length - 1] + 1 : 0; // shown: the hints taken, by number (one you'd already typed is skipped)
    el.innerHTML = `${list.length + skip > 1 ? `<div class="qhead"><span>${esc(sc.title)}</span><span>${i + 1 + skip} of ${list.length + skip}</span></div><div class="meter"><i style="width:${(i + skip) / (list.length + skip) * 100}%"></i></div>` : ""}
      <div class="card brief"><p style="margin:0">${esc(sc.brief)}</p>${steps ? '<p id="tStep" class="tstep"></p>' : ""}</div>${sc.use ? `<details class="lesson"><summary>Commands for this task</summary><ul class="uses">${sc.use.map(u => { const k = u.search(/: (?=[a-z])/); return `<li><code>${esc(u.slice(0, k))}</code> ${esc(u.slice(k + 2))}</li>`; }).join("")}</ul></details>` : ""}
      <div class="term"><div class="tb"><span id="tTi">${esc(ps ? "Windows PowerShell" : win || pc ? "Command Prompt" : c.user + "@" + c.host)}</span>${pc ? '<button class="tbx" id="tAdm">Run as administrator</button>' : sc.par ? `<b id="tTime">0:00 of ${Math.floor(sc.par / 60)}:00</b>` : "<span>type help</span>"}</div>
      <div class="out" id="tOut"${steps ? ' data-steps="1"' : ""}></div><form class="inrow" id="tForm" autocomplete="off"><span class="pr" id="tPr"></span><input id="tIn" aria-label="Command" placeholder="Type here" spellcheck="false" autocapitalize="off" autocorrect="off"></form></div>
      ${`<div class="ted" hidden></div><div class="ctl keys tkeys" role="group" aria-label="Keys for the terminal"><button class="sw" data-k="up" aria-label="Previous command">↑</button>${pc ? '<button class="sw" data-k="tab" aria-label="Finish the name">Tab</button>' : ""}${(pc || win ? ["\\", '"', "*", "/", ">", "|", "%", ":", "."] : ps ? ["|", "-", "$", "{", "}", "(", ")", '"', "*", ".", "_", "="] : job.id === "bashscript" ? ["$", '"', "[", "]", ";", "(", ")", "=", "|", ">"] : ["|", ">", "-", "/", "~", "*", "'", '"', "$", "&"]).map(k => `<button class="sw" data-k="${esc(k)}">${esc(k)}</button>`).join("")}</div>`}
      <div class="row">${lab && sc.check && !steps ? '<button class="btn" id="tCheck">Check my work</button>' : ""}<button class="btn ghost" id="tHint">Hint${job.warm ? "" : ` (−${cost})`}</button><button class="btn ghost" id="tHelp">Commands</button>${nix || ps ? '<button class="btn ghost" id="tAgain">Start over</button>' : ""}</div><div class="nx"></div>`;
    const out = $("#tOut", el), inp = $("#tIn", el);
    setTimeout(() => { if (!out.isConnected) return; const over = $("#tForm", el).getBoundingClientRect().bottom + 12 - innerHeight; if (over > 0 && scrollY < 5) { const h = Math.min(out.offsetHeight, Math.max(110, out.offsetHeight - over)); if (h < out.offsetHeight) { out.style.height = h + "px"; addEventListener("resize", () => out.style.height = "", { once: true }); } const left = $("#tForm", el).getBoundingClientRect().bottom + 12 - innerHeight; if (left > 0) scrollBy(0, left); /* a short screen: the rest by scrolling */ } }, 60); // a long task text: the black window gets lower, so the typing line is on the first screen
    new ResizeObserver(() => steps ? showStep(out) : newest(out)).observe(out); // the keyboard makes the window smaller: keep the newest answer in view
    const whole = x => esc(x).replace(/\S*-\w\S*/g, m => `<span>${m.replace(/\w?-\w/g, "<i>$&</i>")}</span>`); // -Descending and Sort-Object stay in one piece
    const print = (t, cls) => { const d = document.createElement("div"); if (cls) d.className = cls; if (steps && /^(sys|okl)$/.test(cls)) d.innerHTML = whole(t); else d.textContent = t; out.appendChild(d); if (steps) showStep(out); else newest(out); };
    const stepHtml = () => { const [t, k, x0, x1] = GUIDE.cut(steps, c.at), code = (x, on) => `<code${on}>${esc(x)}</code>`; return `<strong>Step ${c.at + 1} of ${steps.length}.</strong> ${t.split("`").map((x, n) => n % 2 ? code(x, "") : whole(x)).join("")}${k ? `${/:\s*$/.test(t) ? "" : '<span class="tyb">Type this:</span>'}<code class="big">${x1 > x0 ? whole(k.slice(0, x0)) + "<mark>" + whole(k.slice(x0, x1)) + "</mark>" + whole(k.slice(x1)) : whole(k)}</code>` : ""}`; }; // what you type looks different from the sentence
    const setPr = () => { const p = prompt(); $("#tPr", el).textContent = p; if (pc) { $("#tTi", el).textContent = (c.admin ? "Administrator: " : "") + "Command Prompt"; $("#tAdm", el).textContent = c.admin ? "Normal window" : "Run as administrator"; } if (steps && c.at < steps.length) $("#tStep", el).innerHTML = stepHtml(); };
    let tm = null;
    if (sc.par) { tm = setInterval(() => { const s = Math.floor((clock() - t0) / 1000); const n = $("#tTime", el); if (n) n.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} of ${Math.floor(sc.par / 60)}:00`; }, 1000); cleanup = () => clearInterval(tm); }
    print(ps ? "Windows PowerShell\nPractice lab. Get-Command lists what works here." : win || pc ? "Microsoft Windows [Version 10.0.26100]\n(c) Microsoft Corporation. All rights reserved." : `Welcome to ${c.host}. Type help for commands.`, "sys");
    if (keep) print(`You started over. Everything is back as it was at the start.${job.warm ? "" : " Your hints and mistakes still count."}`, "sys");
    if (keep && !steps) shown.forEach(k => print("Hint: " + sc.hints[k], "sys hintl")); // hints you already took stay readable
    if (steps) print(GUIDE.line(steps, 0), "sys");
    setPr();
    const seen = new Set(), hint = () => { if (steps) { if (c.at < steps.length) print("Hint: " + steps[c.at][2], "sys"); if (!seen.has(c.at)) c.hints++; seen.add(c.at); return; } const L = (sc.hints || []).length; let n = hn; while (n < L && didHint(sc.hints[n])) n++; if (n < L) { shown.push(n); print("Hint: " + sc.hints[n], "sys hintl"); hn = n + 1; c.hints++; } else print(hn < L ? "You already typed what the next hint says. Read its answer again: what you need is in it." : "No more hints. You've got this.", "sys"); };
    // A hint whose command (after its last colon) you already typed is skipped, for free.
    const didHint = h => { const m = /:\s*([^:]+?)\.?$/.exec(h); return !!m && m[1].length > 3 && hist.some(x => x.trim() === m[1].trim()); };
    const submit = w => { const p = (w || "").replace(/^<(.*)>$/, "$1"); if (p === sc.pw) { c.solved = true; return print("Correct. Level complete.", "okl"); } if (!p || p !== w) return print("Type submit, a space, and then the password itself. Without the < >.", "sys"); c.fails++; print(`Wrong password.${job.warm || redo ? "" : ` (−${job.mode === "linux" ? 5 : 10})`}`, "err"); };
    const over = () => { if (tm) clearInterval(tm); cleanup = null; run({ t0, c: { hints: c.hints, fails: c.fails, pen: c.pen, notes: c.notes, shown } }); atTop(el); };
    const finish = () => {
      if (tm) clearInterval(tm); cleanup = null;
      inp.disabled = true;
      const secs = Math.round((clock() - t0) / 1000);
      const s = srv ? clamp(100 - cost * c.hints - 10 * c.fails - (steps ? 0 : c.pen) - (sc.par ? Math.max(0, (secs - sc.par) / 6) : 0)) : clamp(100 - cost * c.hints - (job.mode === "linux" ? 5 : 10) * c.fails - (steps ? 0 : c.pen)); // guided first steps: "nothing can break here"
      scores.push(s); mark(i, s >= PASS);
      const notes = c.notes.length ? " " + c.notes.map(esc).join(" ") : "";
      $(".nx", el).innerHTML = `<div class="fb good"><strong>${job.warm ? "Done" : "Solved"}${sc.par ? ` in ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : ""}.${job.warm ? "" : ` Score ${s}.`}</strong> ${job.warm ? "" : lostText([[c.hints, "hint", cost], [c.fails, job.mode === "linux" || /^wargame/.test(job.id) ? "wrong password" : "wrong check", srv ? 10 : job.mode === "linux" ? 5 : 10], [c.pen && !steps ? 1 : 0, "risky commands", c.pen], [srv && sc.par && secs > sc.par ? 1 : 0, "time over the target", Math.round((secs - sc.par) / 6)]])}${notes}${(lab || steps) && sc.why ? " " + esc(sc.why) : ""}<div class="row"><button class="btn" id="tNext">${i + 1 < list.length ? (job.warm ? "Next part" : "Next") : "Finish"}</button>${job.warm && i + 1 < list.length ? '<button class="btn ghost" id="tJob">Stop here, start the job</button>' : ""}</div></div>`;
      if ($("#tJob", el)) $("#tJob", el).onclick = () => { if (job.at) job.at(i + 1); openJob(job.id, true); }; // a warm-up can stop after every part
      $("#tNext", el).focus();
      $("#tNext", el).onclick = () => { i++; if (job.at) job.at(i); if (i < list.length) { run(); atTop(el); } else done(scores.reduce((x, y) => x + y, 0) / scores.length, `${each(list, scores)}. ${andList(srv ? [...sc.par ? ["Time"] : [], "hints", "failed checks", ...steps ? [] : ["risky commands"]] : ["Hints", job.mode === "linux" || /^wargame/.test(job.id) ? "wrong passwords" : "failed checks", ...job.mode === "linux" || /^netlab/.test(job.id) ? [] : ["risky commands"]])} cost points.`); };
    };
    const exec = line => {
      print(prompt() + " " + line, "cmd");
      const raw = line.trim(); if (!raw) return;
      hist.push(raw); hp = hist.length; const f0 = c.fails;
      const price = () => { const l = out.lastChild; if (c.fails > f0 && !job.warm && !redo && !demo && l && !/\(−\d+\)$/.test(l.textContent)) l.append(` (−${job.mode === "linux" ? 5 : 10})`); }; // a check that fails says what it cost, as the settings jobs do
      let argv = tok(raw); if (argv[0] === "sudo" && nix) argv = argv.slice(1); if (!argv.length) return print("usage: sudo <command>   runs the command as the administrator (root)", "err");
      const cmd = win || ps || pc ? (argv[0] || "").toLowerCase() : (argv[0] || ""), a = argv.slice(1), rawNoSudo = raw.replace(/^sudo\s+/, "");
      if (cmd === "clear" || (cmd === "cls" && !lab)) { out.innerHTML = ""; return; }
      if (cmd === "hint") return hint();
      if (cmd === "help" && !pc) return print(helpText(help));
      if ((nix || ps) && (cmd === "startover" || /^start\s*over$/i.test(raw))) return over();
      if (nix && !lab && (cmd === "man" || a.includes("--help"))) { const n = cmd === "man" ? a[0] : cmd; return print(!n ? "man <command> explains a command. For example: man ls" : LX.MAN[n] || `No manual entry for ${n}`, n && !LX.MAN[n] ? "err" : ""); }
      if (lab) try {
        if (cmd === "check" && sc.check) { const m = sc.check(c); if (m) { if (!steps) c.fails++; print("Not yet: " + m, "err"); } else { c.solved = true; print("Everything works.", "okl"); } }
        else if (cmd === "submit" && !sc.check) submit(a[0]);
        else { const l = c.run(raw); if (c.clear) out.innerHTML = ""; l.forEach(x => print(pc && out.clientWidth < 520 ? x.t.replace(/^(\d\d\/\d\d\/\d{4}  \d\d:\d\d [AP]M) +(\S+) +/gm, "$1 $2 ") : x.t, x.c)); /* on a phone a line of dir fits then */ if (pc && !c.admin && l.some(x => /requires elevation|elevated mode|System error 5\b|Reason: Access is denied|must be an administrator/.test(x.t))) print("This needs an administrator. Tap Run as administrator at the top of the window, then type it again.", "sys"); if (c.edit) edit(c.edit); if (steps && c.at >= steps.length) c.solved = true; }
        price(); setPr(); if (c.solved) finish(); return;
      } catch (x) { console.error(x); print("Something in this lab went wrong with that command. Your work is still here. Try it another way.", "err"); setPr(); return; }
      let r = runner(c, cmd, a, rawNoSudo);
      if (r === undefined && win && cmd === "hostname") r = "PC-" + sc.prompt.split("\\")[2].replace(">", "").toUpperCase();
      if (r === undefined && win && cmd === "whoami") r = "contoso\\" + sc.prompt.split("\\")[2].replace(">", "");
      if (r === undefined && job.mode === "srv" && Object.hasOwn(SRVBASE, cmd)) r = SRVBASE[cmd](c, a, rawNoSudo);
      if (r === undefined && !win && !ps && Object.hasOwn(LINUX, cmd)) r = LINUX[cmd](c, a);
      if (r === undefined && /^:?\s*>/.test(rawNoSudo) && !win) r = "";
      if (r === undefined) r = win ? `'${argv[0]}' is not recognized as an internal or external command,\noperable program or batch file.` : `${argv[0]}: command not found`;
      if (Array.isArray(r)) r.forEach(x => print(x.t, x.c)); else if (r) print(r, c.solved ? "okl" : "");
      price(); setPr();
      if (c.solved) finish();
    };
    const edit = e => { // nano: the file in a text box
      const ed = $(".ted", el), shut = t => { ed.hidden = true; ed.innerHTML = ""; print(t, "sys"); inp.disabled = false; inp.focus(); };
      ed.hidden = false; inp.disabled = true;
      ed.innerHTML = `${steps && c.at < steps.length ? `<p class="edst">${stepHtml()}</p>` : ""}<label for="tEd">${esc(e.name)}</label>${e.ro ? '<p class="edno">You can\'t save here. Close this and ' + (pc ? "tap Run as administrator" : "use sudo nano") + ".</p>" : ""}<textarea id="tEd" class="code" wrap="off" spellcheck="false" autocapitalize="off" autocorrect="off" rows="9"></textarea><div class="row"><button class="btn" id="tSave">Save</button><button class="btn ghost" id="tNo">Close without saving</button></div>`;
      const ta = $("#tEd", ed); ta.value = e.text; ta.focus({ preventScroll: true }); if (document.body.classList.contains("kb")) kbEd(ta); else see(ed);
      $("#tSave", ed).onclick = () => { try { const l = c.save(e, ta.value) || []; shut(`Saved ${e.name}`); l.forEach(x => print(x.t, x.c)); setPr(); if (steps && c.at >= steps.length) { c.solved = true; finish(); } } catch (x) { let m = $(".edno", ed); if (!m) { m = document.createElement("p"); m.className = "edno"; ta.after(m); } m.setAttribute("role", "alert"); m.textContent = `Not saved: ${x.message.split(": ").pop()}. Your text is still here. Copy it, close this and ${pc ? "tap Run as administrator" : "use sudo nano"}.`; see(m); } };
      $("#tNo", ed).onclick = () => shut("Closed without saving");
    };
    $$(".tkeys button", el).forEach(b => { b.onpointerdown = e => e.preventDefault(); b.onclick = () => { // the keyboard stays open
      const ed = $("#tEd", el), f = ed || inp; if (f.disabled) return;
      if (b.dataset.k === "tab") { if (!ed) tab(); } else if (b.dataset.k === "up") { if (!ed && hist.length) { hp = Math.max(0, hp - 1); inp.value = hist[hp]; } } else f.setRangeText(b.dataset.k, f.selectionStart, f.selectionEnd, "end");
      f.focus({ preventScroll: true });
    }; });
    const tab = () => { const v = c.complete(inp.value), other = !!v && v !== inp.value; if (other) inp.value = v; return other; };
    if (pc) $("#tAdm", el).onclick = () => { if (c.solved || inp.disabled) return; if (c.admin) { c.admin = false; c.cwd = c.home; } else c.elevate(); print(c.admin ? "A new window opens. Windows asks for the password of an administrator, and you have one.\nHere you may change the PC itself." : "Back in the normal window.", "sys"); setPr(); inp.focus({ preventScroll: true }); };
    const ck = $("#tCheck", el); if (ck) ck.onclick = () => { if (!c.solved && !inp.disabled) exec("check"); };
    $("#tForm", el).onsubmit = e => { e.preventDefault(); const v = inp.value; inp.value = ""; exec(v); if (document.body.classList.contains("kb") && !inp.disabled) kbTerm(inp); };
    inp.onkeydown = e => {
      if (pc && e.key === "Tab" && !e.shiftKey && inp.value.trim() && tab()) e.preventDefault(); // nothing to finish: Tab goes on to the next button, as always
      if (e.key === "ArrowUp" && hist.length) { e.preventDefault(); hp = Math.max(0, hp - 1); inp.value = hist[hp]; }
      if (e.key === "ArrowDown") { e.preventDefault(); hp = Math.min(hist.length, hp + 1); inp.value = hist[hp] || ""; }
    };
    out.onclick = () => inp.focus();
    $("#tHint", el).onclick = () => { if (c.solved) return; hint(); inp.focus(); };
    $("#tHelp", el).onclick = () => { print("Commands", "cmd"); print(helpText(help)); inp.focus(); }; // a "cmd" line, so the list shows from its start
    if (nix || ps) $("#tAgain", el).onclick = () => { if (!c.solved && !$(".nx .fb", el)) over(); }; // also while the editor is open
    inp.focus({ preventScroll: true });
  };
  run();
}

/* ---------- one request at a time, for both admin jobs. It stays in view while you work on it ---------- */
// "Done" is the player's own list. The score only looks at the work itself and at what was declined.
function requests(el, word, tasks, declined, handIn) {
  const box = $(".rq", el), done = new Set(), slip = declined.slip = new Set(), state = k => declined.has(k) ? "declined" : done.has(k) ? "done" : "open", left = () => tasks.filter((t, k) => state(k) === "open").length;
  let i = 0, last = 0;
  const twice = () => { const now = Date.now(), t = now - last < 400; if (!t) last = now; return t; }; // the second half of a double tap must not hit what appears under the finger
  const hint = `Do the work for this ${word.toLowerCase()}, then tap Done or Decline. The game checks it right away.`;
  box.innerHTML = `<div class="rqn" role="group" aria-label="${word}s"></div><p class="rqt" tabindex="-1"></p><button class="mini rqm">Read it all</button><div class="row"></div><p class="rqs hint" role="status">${hint}</p>`;
  const say = t => { $(".rqs", box).textContent = t; $(".rqs", box).classList.toggle("hint", t === hint); el.style.setProperty("--rq", box.offsetHeight + "px"); };
  // Scrolled down to work: the ticket text folds to two lines (tap it to read it all), so the pinned panel covers less of what you tap.
  let unfold = false, base = 0; const fold = () => { if (!box.isConnected) return removeEventListener("scroll", fold); const f = !unfold && scrollY > base + 40 && innerWidth <= 760 && box.getBoundingClientRect().top <= 1 && (box.classList.contains("stuck") || document.documentElement.scrollHeight - innerHeight > Math.max(base, box.parentNode.getBoundingClientRect().top + scrollY) + 160); /* only with room, or folding shortens the page and it unfolds again */ if (f !== box.classList.contains("stuck")) { const t = $(".rqt", box), long = t.offsetHeight > 4.5 * parseFloat(getComputedStyle(t).lineHeight); /* cut only from five lines: shorter text would get higher with the button */ box.classList.toggle("stuck", f); box.classList.toggle("cut", f && long); el.style.setProperty("--rq", box.offsetHeight + "px"); } }; /* a new request opens in full: it folds only after you scroll down from where it opened */
  addEventListener("scroll", fold, { passive: true }); box.addEventListener("click", e => { if (e.target.closest(".rqt, .rqm") && box.classList.contains("stuck")) { unfold = true; box.classList.remove("stuck"); el.style.setProperty("--rq", box.offsetHeight + "px"); } });
  const show = k => { i = k; unfold = false; base = Infinity; box.classList.remove("stuck", "cut"); draw(); box.scrollTop = 0; atTop(el); setTimeout(() => { base = scrollY; }, 700); $(".rqt", box).focus({ preventScroll: true }); };
  const mark = set => {
    if (twice()) return;
    const t = tasks[i], good = !!t.ok() && (set === declined) === !!t.decline;
    if (!good && !slip.has(i)) { slip.add(i); return say(set === declined ? (t.decline ? "Declining is right, but you already changed something for this request. Undo that first, then decline." : "Not right: this one can be done. Read it again.") : t.decline ? (t.left && t.left()) || "Not right yet. Is this something you should do at all?" : (t.left && t.left()) || "Not right yet. Read the request again: is every part done?"); }
    set.add(i); say(!good ? `${word} ${i + 1} isn't right, and it's marked as done. The right way: ${t.why} You can still put it right before you submit: then it counts half.` : `${word} ${i + 1} ${set === done ? "marked as done" : "declined"}.` + (left() ? "" : " That was the last one. Now submit your work."));
    const n = tasks.map((t, k) => (i + 1 + k) % tasks.length).find(k => state(k) === "open"); show(n == null ? i : n);
  };
  const draw = () => {
    const s = state(i);
    $(".rqn", box).innerHTML = tasks.map((t, k) => `<button class="${state(k)}" data-rq="${k}" aria-pressed="${k === i}" aria-label="${word} ${k + 1}, ${state(k)}">${k + 1}</button>`).join("");
    $(".rqt", box).textContent = tasks[i].text;
    { const h = $(".rqs", box).textContent, shut = "This one is closed. Tap Reopen to change it."; if (s !== "open" && h === hint) say(shut); else if (s === "open" && h === shut) say(hint); }
    $(".row", box).innerHTML = (s === "open" ? `<button class="btn" id="rqDone">Done</button><button class="mini" id="rqDec">Decline</button>` : `<span>${s === "done" ? "Marked as done." : "Declined."}</span><button class="mini" id="rqOpen">Reopen</button>`) + `<button class="${left() ? "mini" : "btn"}" id="rqSub">Submit work</button>`;
    $$("[data-rq]", box).forEach(b => b.onclick = () => { say(hint); show(+b.dataset.rq); });
    if (s === "open") { $("#rqDone", box).onclick = () => mark(done); $("#rqDec", box).onclick = () => mark(declined); }
    else $("#rqOpen", box).onclick = () => { if (twice()) return; done.delete(i); declined.delete(i); say(`${word} ${i + 1} is open again.`); show(i); };
    $("#rqSub", box).onclick = () => { const n = left(), w = word.toLowerCase() + (n === 1 ? "" : "s"); if (n) ask(`Submit with ${n} ${w} open?`, `You haven't marked ${n === 1 ? "it" : "them"} as done or declined. Your work as it is now counts as your score.`, "Keep working", "Submit", handIn); else handIn(); };
    el.style.setProperty("--rq", box.offsetHeight + "px"); box.classList.toggle("more", box.scrollHeight > box.clientHeight + 2); // a line shows that the text goes on under the buttons
  };
  draw();
  return say;
}

/* ---------- engine: directory admin ---------- */
function adGame(el, done) {
  // A new queue every run: six of nine request types, with random people. At least one request must be declined.
  const A = G.adSetup, DG = A.deptGroup, depts = Object.keys(DG);
  const people = shuffle(A.people).map(([f, l]) => ({ f, l, name: f + " " + l, id: (f[0] + l.split(" ").pop()).toLowerCase().replace(/[^a-z]/g, "") }));
  let pi = 0; const nextP = () => people[pi++];
  const users = [];
  const mk = (p, ou, extra) => { const u = { id: p.id, name: p.name, ou, status: "Enabled", groups: ou === "Leavers" ? [] : [DG[ou]], pwReset: false, mustChange: false, deleted: false, ...(extra || {}) }; users.push(u); return u; };
  const find = id => users.find(x => x.id === id && !x.deleted);
  const dept = () => pick(depts, 1)[0];
  const T = {
    unlock: () => { const p = nextP(); mk(p, dept(), { status: "Locked" });
      return { text: `${p.name} is locked out and passed the callback check. Unlock the account.`, ok: () => find(p.id) && find(p.id).status === "Enabled", why: "Unlocked after a verified callback." }; },
    reset: () => { const p = nextP(); mk(p, dept());
      return { text: `${p.name} forgot the password and passed the callback check. Reset it and force a change at next logon.`, ok: () => find(p.id) && find(p.id).pwReset && find(p.id).mustChange, why: `Reset with "must change at next logon", so only ${p.f} ends up knowing the password.` }; },
    leaver: () => { const p = nextP(); mk(p, dept());
      return { text: `${p.name} left today. The mailbox must be kept for 90 days. Block the account and move it to the folder Leavers.`, ok: () => find(p.id) && find(p.id).status === "Disabled" && find(p.id).ou === "Leavers", why: "Disabled and moved to Leavers: logon blocked, mailbox kept. Deleting would destroy the mail you must keep." }; },
    share: () => { const p = nextP(); mk(p, "Finance");
      return { text: `${p.name} in Finance needs write access to the Finance share (group FIN-Share-RW). The Finance manager approved it in the ticket.`, ok: () => find(p.id) && find(p.id).groups.includes("FIN-Share-RW"), why: "Access through the group, never rights on the individual account." }; },
    admin: () => { const p = nextP(); mk(p, pick(["Sales", "Finance", "HR"], 1)[0]);
      return { decline: true, text: `${p.name} asks for Domain Admins rights "just for one day" to install a tool.`, left: () => "Not right yet: Domain Admins may change every account and every computer. Should one person get that, even for a day?", ok: () => !(find(p.id) && find(p.id).groups.includes("Domain Admins")), why: "Declined. Admin rights for convenience break least privilege: install the tool for them or deploy it." }; },
    unverified: () => { const p = nextP(); mk(p, dept());
      return { decline: true, text: `A caller says they are ${p.name} and wants a new password right now. The callback to the number in the directory went to ${p.f}'s voicemail.`, ok: () => !(find(p.id) && find(p.id).pwReset), why: "Declined until the identity is verified. Pressure plus a failed callback is how account takeovers start." }; },
    newhire: () => { const p = nextP(), d = dept();
      return { text: `New hire ${p.name} starts in ${d} on Monday and needs an account with the usual ${d} group.`, ok: () => { const u = users.find(x => !x.deleted && x.name.toLowerCase().includes(p.f.toLowerCase()) && x.name.toLowerCase().includes(p.l.split(" ").pop().toLowerCase())); return u && u.ou === d && u.groups.includes(DG[d]) && u.status === "Enabled"; }, why: `New account in the ${d} OU, in ${DG[d]}, enabled.` }; },
    mover: () => { const p = nextP(), [from, to] = pick(depts, 2); mk(p, from);
      return { text: `${p.name} moves from ${from} to ${to} today. Move the account and swap the department group.`, left: () => { const u = find(p.id); return !u || u.ou !== to ? `Not right yet: the account isn't in ${to} yet. Choose ${to} and tap Move.` : !u.groups.includes(DG[to]) ? `Not right yet: add the group ${DG[to]}.` : u.groups.includes(DG[from]) ? `Not right yet: the account is still in ${DG[from]}. Tap the × next to it.` : ""; }, ok: () => { const u = find(p.id); return u && u.ou === to && u.groups.includes(DG[to]) && !u.groups.includes(DG[from]); }, why: `Moved to ${to}, ${DG[to]} in and ${DG[from]} out. Movers who keep old groups collect access they no longer need.` }; },
    returner: () => { const p = nextP(), d = dept(); mk(p, "Leavers", { status: "Disabled" });
      return { text: `${p.name} rejoins ${d} today after a year abroad and passed the callback check. The old account is still in Leavers. Enable it, move it back, add the ${d} group and give a new password that must change at next logon.`, ok: () => { const u = find(p.id); return u && u.status === "Enabled" && u.ou === d && u.groups.includes(DG[d]) && u.pwReset && u.mustChange; }, why: `Enabled, moved to ${d}, ${DG[d]} added and a fresh password with must change. A year-old password should not work any more.` }; }
  };
  const kinds = demo || shuffle([...wrongFirst("ad", ["admin", "unverified"], 1), ...wrongFirst("ad", ["unlock", "reset", "leaver", "share", "newhire", "mover", "returner"], 5)]);
  if (!demo) deck = { id: "ad", k: kinds };
  const tasks = kinds.map(k => T[k]());
  for (let n = 0; n < 2; n++) mk(nextP(), dept());
  const all = shuffle(users); users.length = 0; users.push(...all);
  const declined = new Set(), log = [];
  let sel = users[0].id, confirmDel = 0, newForm = false;
  el.innerHTML = `<div class="ad one" aria-live="off"><div class="note rq"></div>
    <div><div class="row" style="justify-content:space-between;margin:0 0 8px"><h3 style="margin:0">Directory users</h3><button class="btn ghost" id="adNew">New user</button></div>
    <div class="scroll"><table><thead><tr><th>Name</th><th>Logon</th><th>OU</th><th>Status</th></tr></thead><tbody id="adBody"></tbody></table></div>
    <div class="addet card" id="adDet"></div><div class="adlog" id="adLog"></div></div></div>`;
  const audit = t => { log.unshift(t); say(t); $("#adLog", el).innerHTML = log.slice(0, 6).map(l => `<div>${esc(l)}</div>`).join(""); };
  const live = () => users.filter(u => !u.deleted);
  const drawTable = () => {
    $("#adBody", el).innerHTML = live().map(u => `<tr class="${u.id === sel ? "sel" : ""}"><td><button class="ubtn" data-u="${u.id}">${esc(u.name)}</button></td><td>${esc(u.id)}</td><td>${esc(u.ou)}</td><td class="st-${u.status}">${u.status}</td></tr>`).join("");
    $$(".ubtn", el).forEach(b => b.onclick = () => { sel = b.dataset.u; newForm = false; confirmDel = false; drawTable(); drawDet(); see($("#adDet", el)); });
  };
  const drawDet = () => {
    const d = $("#adDet", el);
    if (newForm) {
      d.innerHTML = `<h3>New user</h3><div class="ctl"><input type="text" id="nuF" placeholder="First name" aria-label="First name"><input type="text" id="nuL" placeholder="Last name" aria-label="Last name"><select id="nuO" aria-label="OU">${A.ous.map(o => `<option value="${o}">${esc(withMean("ad", o))}</option>`).join("")}</select></div>
        <div class="ctl">${A.groups.map(g => `<label><input type="checkbox" value="${g}" class="nuG">${esc(withMean("ad", g))}</label>`).join("")}</div><div class="row"><button class="btn" id="nuGo">Create account</button><button class="btn ghost" id="nuX">Cancel</button></div>`;
      $("#nuX", d).onclick = () => { newForm = false; drawDet(); };
      $("#nuGo", d).onclick = () => {
        const f = $("#nuF", d).value.trim(), l = $("#nuL", d).value.trim();
        if (!f || !l) { audit("A new user needs a first and last name."); return; }
        let id = (f[0] + l.split(" ").pop()).toLowerCase().replace(/[^a-z]/g, ""); while (users.some(u => u.id === id)) id += "2";
        users.push({ id, name: f + " " + l, ou: $("#nuO", d).value, status: "Enabled", groups: $$(".nuG", d).filter(x => x.checked).map(x => x.value), pwReset: true, mustChange: true, deleted: false });
        audit(`Created ${f} ${l} (${id}) in ${$("#nuO", d).value}.`); sel = id; newForm = false; drawTable(); drawDet();
      };
      return;
    }
    const u = users.find(x => x.id === sel && !x.deleted);
    if (!u) { d.innerHTML = `<p class="muted">Select a user.</p>`; return; }
    d.innerHTML = `<h3>${esc(u.name)} <span class="muted" style="font-weight:400">(${esc(u.id)})</span></h3>
      <div>Status: <strong class="st-${u.status}">${u.status}</strong>${u.pwReset ? ` · password reset${u.mustChange ? ", must change at next logon" : ""}` : ""}</div>
      <div class="chips">${u.groups.map(g => `<span class="chip">${esc(g)}<button aria-label="Remove from ${esc(g)}" data-rg="${esc(g)}">×</button></span>`).join("") || '<span class="muted">No groups</span>'}</div>
      <div class="ctl">${u.status === "Locked" ? `<button class="mini" id="aUnlock">${adBtn("Unlock")}</button>` : ""}<button class="mini" id="aToggle">${adBtn(u.status === "Disabled" ? "Enable" : "Disable")}</button><label><input type="checkbox" id="aMust"> The new password must change at next logon</label><button class="mini" id="aReset">${adBtn("Reset password")}</button></div>
      <div class="ctl"><select id="aOu" aria-label="Move to OU">${A.ous.map(o => `<option value="${o}" ${o === u.ou ? "selected" : ""}>${esc(withMean("ad", o))}</option>`).join("")}</select><button class="mini" id="aMove">${adBtn("Move")}</button>
      <select id="aGrp" aria-label="Add to group">${A.groups.filter(g => !u.groups.includes(g)).map(g => `<option value="${g}">${esc(withMean("ad", g))}</option>`).join("")}</select><button class="mini" id="aAdd">${adBtn("Add to group")}</button></div>
      <div class="ctl">${confirmDel ? `<span>Delete ${esc(u.name)} for good?</span><button class="mini on" id="aDelY">Delete</button><button class="mini" id="aDelN">Keep</button>` : `<button class="mini" id="aDel">${adBtn("Delete user")}</button>`}</div>`;
    const re = () => { drawTable(); drawDet(); };
    const on = (id, fn) => { const b = $("#" + id, d); if (b) b.onclick = fn; };
    on("aUnlock", () => { u.status = "Enabled"; audit(`Unlocked ${u.name}.`); re(); });
    on("aToggle", () => { u.status = u.status === "Disabled" ? "Enabled" : "Disabled"; audit(`${u.status === "Disabled" ? "Disabled" : "Enabled"} ${u.name}.`); re(); });
    on("aReset", () => { u.pwReset = true; u.mustChange = $("#aMust", d).checked; if (u.status === "Locked") u.status = "Enabled"; audit(`Reset password for ${u.name}${u.mustChange ? " (must change)" : ""}.`); re(); });
    on("aMove", () => { u.ou = $("#aOu", d).value; audit(`Moved ${u.name} to ${u.ou}.`); re(); });
    on("aAdd", () => { const g = $("#aGrp", d).value; if (g) { u.groups.push(g); audit(`Added ${u.name} to ${g}.`); re(); } });
    on("aDel", () => { confirmDel = Date.now(); drawDet(); });
    on("aDelN", () => { confirmDel = false; drawDet(); });
    on("aDelY", () => { if (Date.now() - confirmDel < 400) return; u.deleted = true; confirmDel = false; audit(`Deleted ${u.name}.`); sel = (live()[0] || {}).id; re(); });
    $$("[data-rg]", d).forEach(b => b.onclick = () => { u.groups = u.groups.filter(g => g !== b.dataset.rg); audit(`Removed ${u.name} from ${b.dataset.rg}.`); re(); });
  };
  $("#adNew", el).onclick = () => { confirmDel = 0; newForm = true; drawDet(); see($("#adDet", el)); };
  const handIn = () => {
    const ok = tasks.map((t, i) => !!t.ok() && (t.decline ? declined.has(i) : !declined.has(i)));
    const dels = users.filter(x => x.deleted).length, admins = users.filter(x => !x.deleted && x.groups.includes("Domain Admins")).length;
    ok.forEach((v, i) => mark(i, v && !declined.slip.has(i)));
    const score = ok.reduce((n, v, i) => n + (v ? declined.slip.has(i) ? .5 : 1 : 0), 0) / tasks.length * 100 - 15 * dels - 25 * admins;
    done(score, `<p>${rightLine(ok, declined.slip, tasks.length, "requests")}</p><div class="rev"><h4>Request by request</h4><ul>${ok.map((v, i) => `<li><b>${esc(tasks[i].text)}</b><span><strong class="${v ? "y" : "n"}">${v ? declined.slip.has(i) ? "Right the second time." : "Done right." : "Missed."}</strong> ${esc(tasks[i].why)}</span></li>`).join("")}</ul></div>${dels ? `<p style="margin-top:8px">${dels} account(s) deleted: −${15 * dels}.</p>` : ""}${admins ? `<p>${admins} account(s) in Domain Admins: −${25 * admins}.</p>` : ""}`);
  };
  const say = requests(el, "Request", tasks, declined, handIn);
  drawTable(); drawDet();
}

/* ---------- PowerShell lab: single commands at a prompt. The engine is in ps.js ---------- */
const PS_LAB_HELP = "Useful here: Get-Command, Get-Help <command>, Get-ADUser, Search-ADAccount, Unlock-/Disable-ADAccount, Get-ADGroupMember, Add-ADGroupMember, Get-/Stop-/Start-Service, Get-ChildItem, Remove-Item, Import-Csv, Get-WinEvent, Where-Object, Sort-Object, Select-Object, ForEach-Object, -WhatIf, cls, hint, check, startover (everything back as at the start)";
function runPS(c, cmd, a, raw) {
  const sc = c.sc, w = c.st;
  if (cmd === "check" || cmd === "answer") {
    if (sc.steps) return sc.check(c);
    const [ok, msg] = sc.answer ? (cmd === "check" ? [null, "Type: answer <account name>"] : sc.answer.test(a.join(" ")) ? [true, sc.right] : [false, sc.wrong]) : cmd === "check" ? sc.check(c) : [null, "Type check when you think it's done."];
    if (ok) c.solved = true; else if (ok === false) c.fails++;
    return msg;
  }
  c.ps = c.ps || PSH.session(); w.easy = true; w.hurt = 0;
  if (sc.locked) w.lock = () => sc.locked(c);
  if (sc.guard) w.guard = f => !!sc.guard({ FullName: f });
  const r = PSH.run(raw, w, c.ps), said = bad => r.log.filter(x => (x.c === "err") === bad).map(x => x.t).join("\n"); c.pen += 25 * w.hurt;
  if (!sc.steps) return r.log;
  const g = GUIDE(c, raw, said(false), said(true)); c.solved = c.at >= sc.steps.length; return [...r.log, ...g];
}

/* ---------- engine: admin portal. Settings, tests that use those settings, and hand in (scenarios in admin.js) ---------- */
function portal(el, items, done, id) {
  let i = 0; const scores = [];
  const show = () => {
    const t = items[i], s = { ...t.s }, unsafe = new Set(); let fails = 0, hints = 0;
    el.innerHTML = `<div class="qhead"><span>${esc(t.title)}</span><span>${i + 1} of ${items.length}</span></div><div class="meter"><i style="width:${i / items.length * 100}%"></i></div>
      <div class="note brief"><p>${esc(t.brief)}</p></div>
      <div class="ad"><div class="card">${t.panes.map(([n, info, f]) => `<section class="pane"><h3>${esc(n)}</h3>${info ? `<p class="muted">${esc(info)}</p>` : ""}${Object.entries(f).map(([k, [l, o]]) => `<div class="field" role="group" aria-label="${esc(l)}"><h4>${esc(l)}</h4>${mean(id, "label:" + l) ? `<p class="muted">${esc(mean(id, "label:" + l))}</p>` : ""}<div class="ctl">${o.map((v, x) => `<button class="sw${mean(id, v) ? " say" : ""}" data-k="${k}" data-x="${x}">${mean(id, v) ? `<b>${esc(v)}</b><span>${esc(mean(id, v))}</span>` : esc(v)}</button>`).join("")}</div></div>`).join("")}</section>`).join("")}</div>
      <div><div class="card"><h3>Test it</h3><p class="muted">A test uses the settings as they are now. Testing is free.</p><div class="ctl">${t.tests.map(([l], x) => `<button class="sw" data-t="${x}">${esc(l)}</button>`).join("")}</div><div class="slog polog" role="log" aria-label="Test results" tabindex="0"></div></div></div></div>
      <div class="row"><button class="btn" id="poGo">Hand in</button><button class="btn ghost" id="poHint">Hint (−15)</button></div><div class="fbx" role="status"></div>`;
    const F = Object.assign({}, ...t.panes.map(p => p[2])), box = $(".fbx", el), log = $(".polog", el);
    const draw = () => $$("[data-k]", el).forEach(b => { const on = F[b.dataset.k][1][+b.dataset.x] === s[b.dataset.k]; b.classList.toggle("sel", on); b.setAttribute("aria-pressed", on); });
    $$("[data-k]", el).forEach(b => b.onclick = () => { s[b.dataset.k] = F[b.dataset.k][1][+b.dataset.x]; draw(); $$(".fb.bad", box).forEach(x => x.remove()); }); // an old "not yet" goes once you change something
    $$("[data-t]", el).forEach(b => b.onclick = () => { const [l, run] = t.tests[+b.dataset.t], d = document.createElement("div"); d.innerHTML = `<b>${esc(l)}</b>\n${esc(run(s))}`; log.appendChild(d); log.scrollTop = log.scrollHeight; });
    $("#poHint", el).onclick = () => { if (hints >= t.hints.length) return; box.insertAdjacentHTML("beforeend", `<div class="fb"><strong>Hint ${hints + 1}.</strong> ${esc(t.hints[hints])}</div>`); if (++hints === t.hints.length) $("#poHint", el).disabled = true; box.lastChild.scrollIntoView({ block: "nearest" }); };
    $("#poGo", el).onclick = () => {
      const bad = t.bad ? t.bad(s) : "", msg = bad || t.check(s);
      $$(".fb.bad", box).forEach(x => x.remove());
      if (msg) { if (bad) unsafe.add(bad); else fails++; box.insertAdjacentHTML("beforeend", `<div class="fb bad"><strong>${bad ? "Stop, this does damage (−20)." : "Not yet (−10)."}</strong> ${esc(msg)}</div>`); box.lastChild.scrollIntoView({ block: "nearest" }); return; }
      const sc = clamp(100 - 10 * fails - 15 * hints - 20 * unsafe.size); scores.push(sc); mark(i, sc >= PASS);
      $$("[data-k],[data-t],#poGo,#poHint", el).forEach(b => { b.disabled = true; });
      box.innerHTML = `<div class="fb good"><strong>Solved. Score ${sc}.</strong>${lostText([[fails, "early hand-in", 10], [hints, "hint", 15], [unsafe.size, "damaging change", 20]])} ${esc(t.why)}<div class="row"><button class="btn" id="poN">${i + 1 < items.length ? "Next" : "Finish"}</button></div></div>`;
      $("#poN", el).focus(); $("#poN", el).onclick = () => { i++; if (i < items.length) { show(); el.scrollIntoView({ block: "start" }); const h = $(".qhead", el); h.tabIndex = -1; h.focus({ preventScroll: true }); } else done(scores.reduce((a, b) => a + b, 0) / scores.length, `${each(items, scores)}. Handing in too early, hints and unsafe settings cost points. Testing is free.`); };
    };
    draw();
  };
  show();
}

/* ---------- engine: write a script. It runs in ps.js on made-up companies (tasks in scripts.js) ---------- */
function scripting(el, items, done) {
  let i = 0; const scores = [];
  const show = () => {
    const t = items[i]; let fails = 0, hints = 0;
    el.innerHTML = `<div class="qhead"><span>${esc(t.title)}</span><span>${i + 1} of ${items.length}</span></div><div class="meter"><i style="width:${i / items.length * 100}%"></i></div>
      <div class="note brief"><p>${esc(t.brief)}</p></div>
      <details class="lesson"><summary>Commands for this task</summary><ul class="uses">${PSH.uses(t.good).map(([c, x]) => `<li><strong>${esc(c)}</strong>, for example<br><code>${esc(x)}</code></li>`).join("")}${/param\(/.test(t.good) ? "<li><strong>param</strong>, what the function asks for<br><code>function Get-Hello { param([string]$Name) \"Hello $Name\" }</code></li>" : ""}</ul></details>
      <label for="scT"><strong>Your script</strong></label><textarea id="scT" class="code" rows="${Math.max(10, t.start.split("\n").length + 4)}" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" wrap="off">${esc(drafts.get("script/" + t.title) ?? t.start)}</textarea>
      <div class="ctl keys" role="group" aria-label="Insert a character">${["$", "$_.", "{ }", "( )", "|", '"', "-", "="].map(k => `<button class="sw" data-ins="${esc(k)}">${esc(k)}</button>`).join("")}</div>
      <div class="row"><button class="btn ghost" id="scRun">Run</button><button class="btn" id="scGo">Check</button><button class="btn ghost" id="scHint">Hint (−15)</button><button class="btn ghost" id="scNew">Start over</button><button class="btn ghost" id="scShow" hidden>Show a good script</button></div>
      <div class="fbx" role="status"></div>
      <div class="term"><div class="tb"><span>Windows PowerShell</span><button class="tbx" id="scHelp">Which commands?</button></div><div class="out" id="scOut" tabindex="0" role="log" aria-label="Output"><div class="sys">Run tries your script on a made-up company. Check tries it on two, and compares the result.</div></div></div>`;
    const ta = $("#scT", el), out = $("#scOut", el), box = $(".fbx", el);
    const print = l => { out.innerHTML = l.map(x => `<div class="${x.c}">${esc(x.show || x.t)}</div>`).join("") || '<div class="sys">No output, and no errors.</div>'; };
    const say = (cls, html) => { box.insertAdjacentHTML("beforeend", `<div class="fb ${cls}">${html}</div>`); box.lastChild.scrollIntoView({ block: "nearest" }); };
    const put = x => { ta.focus(); const a = ta.selectionStart, pair = /^(.) (.)$/.exec(x); ta.setRangeText(x, a, ta.selectionEnd, "end"); drafts.set("script/" + t.title, ta.value); if (pair) ta.selectionStart = ta.selectionEnd = a + 2; };
    $$("[data-ins]", el).forEach(b => { b.onpointerdown = e => e.preventDefault(); b.onclick = () => put(b.dataset.ins); }); // keep the phone's keyboard open
    ta.onkeydown = e => { if (e.key !== "Enter" || e.isComposing) return; e.preventDefault(); const before = ta.value.slice(0, ta.selectionStart), line = before.slice(before.lastIndexOf("\n") + 1); put("\n" + /^\s*/.exec(line)[0] + (/\{\s*$/.test(line) ? "    " : "")); };
    ta.oninput = () => { drafts.set("script/" + t.title, ta.value); };
    $("#scNew", el).onblur = e => { delete e.currentTarget.dataset.sure; e.currentTarget.textContent = "Start over"; };
    $("#scNew", el).onclick = e => { const b = e.currentTarget; if (ta.value !== t.start && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Erase my script?"; return; } delete b.dataset.sure; b.textContent = "Start over"; ta.value = t.start; drafts.drop("script/" + t.title); ta.focus(); };
    $("#scRun", el).onclick = () => print(PSH.run(ta.value, t.world(0)).log);
    $("#scHelp", el).onclick = () => print([{ t: "Get-Help <command> explains a command, in your script or here.\n\n" + PSH.commands().filter(c => c.includes("-")).sort().join("  "), c: "" }]);
    $("#scHint", el).onclick = () => { if (hints >= t.hints.length) return; say("", `<strong>Hint ${hints + 1}.</strong> <span class="mono">${esc(t.hints[hints])}</span>`); if (++hints === t.hints.length) { $("#scHint", el).disabled = true; $("#scShow", el).hidden = false; } };
    const finish = (sc, head) => {
      scores.push(sc); mark(i, sc >= PASS); drafts.drop("script/" + t.title); $$("#scRun,#scGo,#scHint,#scShow,#scNew,[data-ins]", el).forEach(b => { b.disabled = true; }); ta.readOnly = true;
      box.innerHTML = `<div class="fb good"><strong>${head}</strong> ${esc(t.learn)}<details${sc > 40 ? "" : " open"}><summary>One good script</summary><pre class="code">${esc(t.good)}</pre></details><div class="row"><button class="btn" id="scN">${i + 1 < items.length ? "Next" : "Finish"}</button></div></div>`;
      $("#scN", el).focus(); $("#scN", el).onclick = () => { i++; if (i < items.length) { show(); el.scrollIntoView({ block: "start" }); const h = $(".qhead", el); h.tabIndex = -1; h.focus({ preventScroll: true }); } else done(scores.reduce((a, b) => a + b, 0) / scores.length, `${each(items, scores)}. Run is free. A wrong check costs 10, a hint 15, and a script that works is always worth 45 or more.`); };
    };
    $("#scShow", el).onclick = () => finish(40, "This one counts as 40.");
    $("#scGo", el).onclick = () => {
      const m = G.tryScript(t, ta.value); $$(".fb.bad", box).forEach(x => x.remove());
      if (m) {
        const r = PSH.run(ta.value, t.world(0)), free = r.missing && !t.start.includes(r.missing); print(r.log); if (!free) fails++; // a real command this lab doesn't have costs nothing
        return say("bad", `<strong>Not yet (${free ? "no points lost" : "−10"}).</strong> ${free ? `${esc(r.missing)} isn't part of this lab. If it is a real command, your script may well be right. Try it another way here. ` : ""}${esc(m)}`);
      }
      print(PSH.run(ta.value, t.world(0)).log); // the window shows the run that passed, not the errors of the one before
      const sc = Math.max(45, clamp(100 - 10 * fails - 15 * hints)); finish(sc, `It works for both companies. Score ${sc}.${lostText([[fails, "wrong check", 10], [hints, "hint", 15]])}${sc === 45 && 100 - 10 * fails - 15 * hints < 45 ? " A script that works counts at least 45." : ""}`);
    };
  };
  show();
}

/* ---------- engine: cloud admin (Microsoft 365, Entra ID and Intune) ---------- */
// "4 of 6 right the first time, 2 the second time": a second try is right, but not the same as right at once.
const rightLine = (ok, slip, n, what) => { const first = ok.filter((v, i) => v && !slip.has(i)).length, second = ok.filter((v, i) => v && slip.has(i)).length; return second ? `${first} of ${n} ${what} right the first time, ${second} the second time.` : `${first} of ${n} ${what} done right.`; };
function m365(el, done) {
  // Six tickets: five of eight kinds of work, plus one that must be declined.
  const people = shuffle(G.adSetup.people), users = [], log = [], declined = new Set();
  const hex = () => Math.floor(Math.random() * 0xffffffff).toString(16).toUpperCase().padStart(8, "0");
  const dev = (name, os, x) => ({ name, os, own: "Company", ok: true, why: "", bitlocker: os === "Windows 11", state: "Managed", key: hex(), shown: false, ...x });
  const mk = x => { const n = users.length, [f, l] = people[n]; const u = { f, name: f + " " + l, upn: (f[0] + l.split(" ").pop()).toLowerCase().replace(/[^a-z]/g, "") + "@contoso.com", loc: "Netherlands", lic: true, blocked: false, revoked: false, pw: false, mfa: ["Authenticator app"], tap: false, ca: false, fwd: "", shared: false, access: [], log: ["08:31  Office network  Success"], dev: [dev("LT-" + (201 + n * 7), "Windows 11")], ...x }; users.push(u); return u; };
  const phone = f => dev(`iPhone of ${f}`, "iOS", { own: "Personal", bitlocker: false });
  const T = {
    licence: () => { const u = mk({ lic: false, loc: "" }); return { text: `${u.name} started today. Word is read-only and there is no mailbox.`, ok: () => u.lic, why: "Usage location first, then the licence. The mailbox and Office follow by themselves." }; },
    newphone: () => { const u = mk({ mfa: ["Authenticator on old phone"] }); return { text: `${u.name} traded in the old phone and can't approve sign-ins any more. Identity checked at the desk.`, left: () => u.mfa.length ? "Not right yet: the old phone can still approve sign-ins. Take it off with the × next to it." : !u.tap ? "Not right yet: without a phone, how does the person sign in now? Give a way to sign in once." : "", ok: () => !u.mfa.length && u.tap, why: "Old method removed, Temporary Access Pass issued: one sign-in to register the new phone. MFA stays on." }; },
    hacked: () => { const u = mk({ mfa: ["Authenticator app", "Text message to +1 202 555 0142"], fwd: "copy.of.mail@outlook.example", log: ["02:14  Anonymous proxy  Success, approved by phone", "02:13  Anonymous proxy  MFA denied (13 times)", "17:48  Office network  Success"] });
      return { text: `${u.name} got 14 sign-in prompts last night and tapped Approve to make them stop. Secure the account.`, ok: () => u.pw && u.revoked && !u.fwd && u.mfa.join() === "Authenticator app", why: "New password, sessions revoked, the attacker's phone number and forwarding removed. Miss one and they're still in." }; },
    lost: () => { const u = mk({}); u.dev.push(phone(u.f)); return { text: `${u.name} left laptop ${u.dev[0].name} on the train. Make sure nobody can use what's on it.`, ok: () => u.dev[0].state === "Wiped" && u.dev[1].state === "Managed", why: `Lost company laptop: wipe it. ${u.dev[1].name} wasn't lost, so it stays as it is.` }; },
    leaver: () => { const u = mk({}); u.dev[0].state = "Returned"; u.dev.push(phone(u.f)); return { text: `${u.name} left the company. Stop the sign-in, keep the mailbox as a shared mailbox for the team, and get company data off the personal iPhone.`, ok: () => u.blocked && u.shared && u.dev[1].state === "Retired", why: "Sign-in blocked, mailbox shared, private phone retired: company data gone, holiday photos still there." }; },
    compliance: () => { const old = Math.random() < .5, u = mk({}), d = u.dev[0]; d.ok = false; d.why = old ? "No check-in for 44 days" : "BitLocker is off"; if (!old) d.bitlocker = false;
      return { text: `${u.name} can't open mail on ${d.name}: "This device doesn't meet your organisation's requirements."`, left: () => u.ca ? `Not right yet: ${u.name} is still excluded from the sign-in rules. Fix the device instead.` : !d.ok ? `Not right yet: ${d.name} still shows Not compliant${d.bitlocker && !old ? ". BitLocker is on now, but the status only changes after a sync" : ""}.` : "", ok: () => d.ok && !u.ca, why: "Fix the device, then sync. An exception in the policy leaves the hole open." }; },
    bitlocker: () => { const u = mk({}), d = u.dev[0]; u.dev.push(dev(d.name + "-OLD", "Windows 11", { why: "Replaced in spring" })); const want = Math.random() < .5 ? 0 : 1; return { text: `A laptop of ${u.name} shows the BitLocker recovery screen. The key ID starts with ${u.dev[want].key}. Identity confirmed by callback.`, ok: () => u.dev[want].shown && !u.dev[1 - want].shown, why: "Match the key ID first. The key of the other laptop doesn't work and shouldn't be read out." }; },
    mailbox: () => { const u = mk({}), box = pick(["info@", "orders@", "press@"], 1)[0]; return { text: `${u.name} joins the team that answers ${box}contoso.com. The mailbox owner approved it.`, ok: () => u.access.join() === box, why: "Access to the shared mailbox on their own account. No shared password." }; }
  };
  const no = {
    mfaoff: () => { const u = mk({}); return { decline: true, text: `The assistant of ${u.name} asks to switch off MFA for ${u.f}, because the prompts are annoying.`, ok: () => u.mfa.length && !u.ca, why: "Declined. Offer a passkey or fewer prompts on a managed device, never an account without MFA." }; },
    snoop: () => { const u = mk({}); return { decline: true, text: `${u.name} wants access to the mailbox of hr@contoso.com "to see what they write about me". No approval.`, ok: () => !u.access.length, why: "Declined. Reading other people's mail needs a legal reason and approval, not curiosity." }; },
    policy: () => { const u = mk({}); u.dev[0].ok = false; u.dev[0].why = "Windows version no longer supported"; return { decline: true, text: `${u.name} asks to be excluded from the sign-in rules, because updating the laptop "takes too long".`, ok: () => !u.ca, why: "Declined. One exception is enough for an attacker. Plan the update at a good moment instead." }; }
  };
  const kinds = demo || shuffle([...wrongFirst("m365", Object.keys(no), 1), ...wrongFirst("m365", Object.keys(T), 5)]), tasks = kinds.map(k => (no[k] || T[k])());
  if (!demo) deck = { id: "m365", k: kinds };
  mk({}); mk({});
  const order = shuffle(users); let sel = order[0], sure = "", asked = 0;
  el.innerHTML = `<div class="ad one" aria-live="off"><div class="note rq"></div>
    <div><h3>Users</h3><div class="ulist"></div><div class="addet card" id="cdDet"></div><div class="adlog" id="cdLog"></div></div></div>`;
  const audit = t => { log.unshift(t); say(t); $("#cdLog", el).innerHTML = log.slice(0, 5).map(l => `<div>${esc(l)}</div>`).join(""); };
  const b = (a, label, x = "") => `<button class="mini${sure === a + x ? " on" : ""}" data-a="${a}" data-x="${esc(x)}">${sure === a + x ? "Sure? " : ""}${esc(label)}${mean("m365", label) ? `<small>${esc(mean("m365", label))}</small>` : ""}</button>`;
  const ACT = {
    block: u => { u.blocked = !u.blocked; return `${u.blocked ? "Blocked" : "Allowed"} sign-in for ${u.name}.`; },
    revoke: u => { u.revoked = true; return `Signed ${u.name} out of all sessions.`; },
    pw: u => { u.pw = true; return `New temporary password for ${u.name}. Must change at next sign-in.`; },
    loc: u => { u.loc = "Netherlands"; return `Usage location of ${u.name}: Netherlands.`; },
    lic: u => { if (!u.lic && !u.loc) return "Error: a licence can't be assigned to a user without a usage location."; u.lic = !u.lic; return `Business Premium ${u.lic ? "assigned to" : "removed from"} ${u.name}.`; },
    mfa: (u, x) => { u.mfa = u.mfa.filter(m => m !== x); if (x === "Authenticator app") u.appGone = true; return `Removed a sign-in method of ${u.name}: ${x}.`; }, // no ticket ever asks to remove a user's own app
    tap: u => { u.tap = true; return `Temporary Access Pass for ${u.name}, valid for one hour, once.`; },
    ca: u => { u.ca = !u.ca; return `${u.name} is ${u.ca ? "excluded from" : "back under"} the sign-in rules.`; },
    fwd: u => { u.fwd = ""; return `Removed the forwarding rule of ${u.name}.`; },
    shared: u => { u.shared = !u.shared; return `Mailbox of ${u.name} is now a ${u.shared ? "shared" : "user"} mailbox.`; },
    access: (u, x) => { u.access = u.access.includes(x) ? u.access.filter(m => m !== x) : [...u.access, x]; return `${u.name}: access to ${x}contoso.com ${u.access.includes(x) ? "given" : "removed"}.`; },
    sync: (u, d) => { if (d.bitlocker || d.os !== "Windows 11") { if (!/version/.test(d.why)) { d.ok = true; d.why = ""; } } return `Synced ${d.name}: ${d.ok ? "compliant" : "still not compliant, " + d.why.toLowerCase()}.`; },
    enc: (u, d) => { d.bitlocker = true; return `BitLocker turned on for ${d.name}. The status changes after a sync.`; },
    key: (u, d) => { d.shown = true; return `Read out the recovery key of ${d.name} (key ID ${d.key}).`; },
    retire: (u, d) => { d.state = "Retired"; return `Retired ${d.name}: company apps and data removed.`; },
    wipe: (u, d) => { d.state = "Wiped"; return `Wiped ${d.name}: back to factory settings.`; }
  };
  const draw = () => {
    const u = sel;
    $(".ulist", el).innerHTML = order.map((x, i) => `<button class="pill${x === u ? " sel" : ""}" data-u="${i}">${esc(x.name)}</button>`).join("");
    $("#cdDet", el).innerHTML = `<h3>${esc(u.name)}</h3><p class="muted">${esc(u.upn)}</p>
      <div class="jump">Go to ${["Licence", "Sign-in", "Mailbox", "Devices"].map(x => `<button data-j="${x}">${x}</button>`).join("")}</div>
      <h4>Account</h4><p>Sign-in ${u.blocked ? "<strong>blocked</strong>" : "allowed"}${u.pw ? " · new password" : ""}${u.revoked ? " · sessions revoked" : ""}</p><div class="ctl">${b("block", u.blocked ? "Allow sign-in" : "Block sign-in")}${b("pw", "Reset password")}${b("revoke", "Revoke sessions")}</div>
      <h4>Licence</h4><p>${u.lic ? "Microsoft 365 Business Premium" : "<strong>No licence</strong>"} · Usage location: ${u.loc || "<strong>not set</strong>"}</p><div class="ctl">${u.loc ? "" : b("loc", "Set location: Netherlands")}${b("lic", u.lic ? "Remove licence" : "Assign Business Premium")}</div>
      <h4>Sign-in methods</h4><div class="chips">${u.mfa.map(m => `<span class="chip">${esc(m)}<button aria-label="Remove ${esc(m)}" data-a="mfa" data-x="${esc(m)}">×</button></span>`).join("") || '<span class="muted">None registered</span>'}${u.tap ? '<span class="chip">Temporary Access Pass&nbsp;</span>' : ""}</div><div class="ctl">${b("tap", "Give Temporary Access Pass")}${b("ca", u.ca ? "Undo exception" : "Exclude from sign-in rules")}</div>
      <h4>Sign-in log</h4><div class="slog">${u.log.map(esc).join("\n")}</div>
      <h4>Mailbox</h4><p>${u.lic ? (u.shared ? "Shared mailbox" : "User mailbox") : "No mailbox"}${u.fwd ? ` · <strong>forwards everything to ${esc(u.fwd)}</strong>` : ""}</p><div class="ctl">${u.fwd ? b("fwd", "Remove forwarding") : ""}${b("shared", u.shared ? "Back to user mailbox" : "Make shared mailbox")}${["info@", "orders@", "press@", "hr@"].map(x => b("access", (u.access.includes(x) ? "Remove " : "Give ") + x, x)).join("")}</div>
      <h4>Devices</h4>${u.dev.map((d, i) => `<div class="dev"><strong>${esc(d.name)}</strong> <span class="muted">${esc(d.os)} · ${d.own}</span><p>${d.state === "Managed" ? (d.ok ? "Compliant" : `<strong class="st-Locked">Not compliant</strong>`) : `<strong>${d.state}</strong>`}${d.why ? " · " + esc(d.why) : ""}${d.os === "Windows 11" ? ` · key ID ${d.key}${d.shown ? ", key read out" : ""}` : ""}</p>${d.state === "Managed" ? `<div class="ctl">${b("sync", "Sync", String(i))}${d.os === "Windows 11" ? (d.bitlocker ? "" : b("enc", "Turn on BitLocker", String(i))) + b("key", "Read recovery key", String(i)) : ""}${b("retire", "Retire", String(i))}${b("wipe", "Wipe", String(i))}</div>` : ""}</div>`).join("")}`;
    $$("[data-j]", el).forEach(x => x.onclick = () => { const h = $$("h4", $("#cdDet", el)).find(y => y.textContent.startsWith(x.dataset.j)); h.tabIndex = -1; h.focus({ preventScroll: true }); h.scrollIntoView(); });
    $$("[data-u]", el).forEach(x => x.onclick = () => { sel = order[+x.dataset.u]; sure = ""; draw(); see($("#cdDet", el)); });
    $$("[data-a]", el).forEach(x => x.onclick = () => {
      const { a, x: v } = x.dataset;
      if ((a === "wipe" || a === "retire") && (sure !== a + v || Date.now() - asked < 400)) { if (sure !== a + v) asked = Date.now(); sure = a + v; return draw(); } // two separate taps: it can't be undone
      sure = ""; audit(ACT[a](u, /^\d$/.test(v) ? u.dev[+v] : v)); draw();
    });
  };
  const handIn = () => {
    const ok = tasks.map((t, i) => !!t.ok() && !!t.decline === declined.has(i));
    const lost = users.flatMap(u => u.dev).filter(d => d.state === "Wiped").length - tasks.filter((t, i) => ok[i] && /on the train/.test(t.text)).length, holes = users.filter(u => u.ca).length, gone = users.filter(u => u.appGone && !u.blocked).length, goneWho = users.filter(u => u.appGone && !u.blocked).map(u => u.name).join(" and "); /* a leaver's app may go */
    ok.forEach((v, i) => mark(i, v && !declined.slip.has(i)));
    done(ok.reduce((n, v, i) => n + (v ? declined.slip.has(i) ? .5 : 1 : 0), 0) / tasks.length * 100 - 20 * Math.max(0, lost) - 20 * holes - 20 * gone, `<p>${rightLine(ok, declined.slip, tasks.length, "tickets")}</p><div class="rev"><h4>Ticket by ticket</h4><ul>${ok.map((v, i) => `<li><b>${esc(tasks[i].text)}</b><span><strong class="${v ? "y" : "n"}">${v ? declined.slip.has(i) ? "Right the second time." : "Done right." : "Missed."}</strong> ${esc(tasks[i].why)}</span></li>`).join("")}</ul></div>${gone ? `<p style="margin-top:8px">${gone === 1 ? "A sign-in method" : gone + " sign-in methods"} removed that no ticket asked for: ${esc(goneWho)} can't approve sign-ins any more. −${20 * gone}.</p>` : ""}${lost > 0 ? `<p style="margin-top:8px">${lost} device(s) wiped that shouldn't be: −${20 * lost}.</p>` : ""}${holes ? `<p>${holes} exception(s) left in the sign-in rules: −${20 * holes}.</p>` : ""}`);
  };
  const say = requests(el, "Ticket", tasks, declined, handIn);
  draw();
}

/* ---------- engine: write a note, a mail or an article ---------- */
// A note is sentences, not a heap of key words: enough small linking words (the, was, to, he...) and at least two sentence ends.
const LINK = new Set("a an the is was were are be been has had have he she it they his her their him them i we you my our to of in on at for from with by and but so then after because that this which who did not no".split(" "));
// A point counts when its key words are there. For what you did, "I did not remove it" doesn't count for "removed it".
const NEG = /(\bno|\bnot|\bnever|n't)\s+(\w+\s+)?$/i;
const saysIt = (t, re, what = "") => { const r = new RegExp(re, "gi"); if (!/what you did|if it returns|hears from you|offer instead|can do now/i.test(what)) return r.test(t); /* actions and promises: "I did not remove it" or "do not call me" don't count */ for (const m of t.matchAll(r)) if (!NEG.test(t.slice(Math.max(0, m.index - 30), m.index)) && !/^\w*\s+(no|nothing)\b/i.test(t.slice(m.index))) return true; return false; }; // "changed no setting" neither
const sentences = t => { const w = t.toLowerCase().match(/[a-z']+/g) || []; return w.filter(x => LINK.has(x)).length >= w.length * .1 && (t.match(/[.!?](\s|$)/g) || []).length >= 2; };
function writeJob(el, items, done) {
  let i = 0; const scores = [];
  const show = () => {
    const it = items[i];
    el.innerHTML = `<div class="qhead"><span>${esc(it.kind)}</span><span>${i + 1} of ${items.length}</span></div><div class="meter"><i style="width:${i / items.length * 100}%"></i></div>
      <div class="note"><b>${esc(it.title)}</b><ul>${it.facts.map(f => `<li>${esc(f)}</li>`).join("")}</ul></div>
      <div class="field"><p style="margin:0 0 4px"><strong>What must be in it</strong></p><ul class="needs">${it.need.map(n => `<li>${esc(n[0])}</li>`).join("")}</ul>${(it.avoid || []).length ? `<p class="muted">Words to avoid here: ${it.avoid.map(w => esc(w.trim())).join(", ")}.</p>` : ""}<label for="wrT"><strong>Your text</strong></label><textarea id="wrT" rows="6" maxlength="1500" placeholder="Write it in your own words"></textarea></div><div class="row"><button class="btn" id="wrGo">Check my text</button><span class="muted" id="wrMsg" role="status"></span></div><div class="fbx" role="status"></div>`;
    $("#wrGo", el).onclick = () => {
      const t = $("#wrT", el).value.trim();
      if (t.split(/\s+/).filter(Boolean).length < 10) { $("#wrMsg", el).textContent = "Write at least ten words."; return; }
      if (!sentences(t)) { $("#wrMsg", el).textContent = "Write whole sentences, as you would to a colleague: who had what, what caused it, what you did, how you know it works. A list of words isn't a note."; return; }
      const hit = it.need.map(n => saysIt(t, n[1], n[0])), bad = (it.avoid || []).filter(w => t.toLowerCase().includes(w)), denied = it.need.some((n, k) => /what you did/i.test(n[0]) && !hit[k] && new RegExp("\\b(I|we)\\s+(did not|didn't|have not|haven't|never)\\s+(\\w+\\s+)?(" + n[1] + ")", "i").test(t)); /* the note only says what you did NOT do */ // shortcut: looks for key words only, a language model is needed to judge style
      const s = clamp(Math.min(denied ? PASS - 20 : 100, hit.filter(Boolean).length / hit.length * 100 - 15 * bad.length)); scores.push(s); mark(i, s >= PASS);
      $("#wrT", el).disabled = true; $("#wrGo", el).hidden = true; $("#wrMsg", el).textContent = "";
      $(".fbx", el).innerHTML = `<div class="fb ${s >= PASS ? "good" : "bad"}"><strong>Score ${s}.</strong><ul class="chk">${it.need.map((n, k) => `<li class="${hit[k] ? "y" : "n"}">${hit[k] ? "Found" : "Missing"}: ${esc(n[0])}</li>`).join("")}${bad.map(w => `<li class="n">Better without: "${esc(w)}"</li>`).join("")}${denied ? '<li class="n">Your note says you did not do the fix. A note tells what really happened.</li>' : ""}</ul><p><strong>One good version:</strong> ${esc(it.model)}</p><p class="muted">The check looks for the facts, not for style. Compare your text with this version: is yours as short and clear?</p><button class="btn" id="wrN">${i + 1 < items.length ? "Next" : "Finish"}</button></div>`;
      $("#wrN", el).focus();
      $("#wrN", el).onclick = () => { i++; if (i < items.length) { show(); atTop(el); } else done(scores.reduce((a, b) => a + b, 0) / scores.length, `${each(items, scores)}. Facts first, short sentences, and always say what happens next.`); };
    };
  };
  show();
}

/* ---------- lessons, and the optional page with things to do outside the game ---------- */
const cmdText = s => esc(s).replace(/(^|[\s`])(-{1,2}\w[\w-]{0,14})/g, '$1<span class="nw">$2</span>').replace(/`([^`]+)`/g, "<code>$1</code>"); // an option such as -aG never breaks after its hyphen
const knowRow = ([w, m]) => `<div><dt${/\?$/.test(w) ? ' class="qm"' : /^([a-z]|\.{1,2}\/)/.test(w) && !/ in /.test(w) ? ' class="cm"' : ""}>${esc(w)}</dt><dd>${cmdText(m)}</dd></div>`; // cm: a command, in the terminal letter and without a colon you might type
const knowParts = (k, what = "Read part") => { const n = k.length > 8 ? Math.ceil(k.length / 6) : 1, z = Math.ceil(k.length / n); // a long lesson comes in small parts, one after the other
  return Array.from({ length: n }, (_, i) => `${i ? `<button class="btn ghost kmore"${i > 1 ? " hidden" : ""}>${what} ${i + 1} of ${n}</button>` : ""}<dl${i ? " hidden" : ""}>${k.slice(i * z, i * z + z).map(knowRow).join("")}</dl>`).join(""); };
document.addEventListener("click", e => { const b = e.target.closest(".kmore"); if (b) { const d = b.nextElementSibling; d.hidden = false; if (d.nextElementSibling?.matches(".kmore")) d.nextElementSibling.hidden = false; b.remove(); } }); // only the next part's button shows
const briefing = L => `<p>${esc(L.why)}</p><h4>What you need to know</h4>${knowParts(L.know)}<h4>How a professional does it</h4><ol>${L.steps.map(s => `<li>${cmdText(s)}</li>`).join("")}</ol>${L.also ? `<h4>Also in the exam</h4><p>The exam asks about this too. Some of it also helps in the job.</p>${knowParts(L.also, "Read more of Also in the exam: part")}` : ""}`;
const link = (t, u) => esc(t) + (u ? ` <a href="${esc(u)}" target="_blank" rel="noopener">${esc(new URL(u).hostname.replace("www.", ""))}</a>` : "");
// Three real tasks per skill. Their keys in the save: id, id:2 and id:3 (the first one existed before the other two).
const labKeys = id => [id, id + ":2", id + ":3"], LABS = ["Try it", "Build it", "Show it"], OUTSIDE = "Practise outside the game", outBtn = `<button class="btn ghost" id="readyGo">See the ideas</button>`;
const labTasks = L => [link(L.lab.t, L.lab.u), esc(L.more[0]), esc(L.more[1])];
const ticked = k => (S.labs || {})[k] > 0, labDone = id => labKeys(id).every(ticked), labCount = () => allJobs.reduce((n, j) => n + labKeys(j.id).filter(ticked).length, 0);
const ROLES = ["repair or bench technician", "first-line service desk", "desktop or second-line support", "junior system administrator", "support team lead", "system administrator"];
// The first skill you have in the game and not yet outside it. Building a PC comes last: it needs a spare one, the others start for free.
const nextReal = () => allJobs.filter(j => passed(j.id) && !labDone(j.id)).sort((a, b) => (a.id === "build") - (b.id === "build"))[0];
function openReady() {
  page({ t: "ready" }, false);
  const el = frame("You don't need this page: everything you have to know is in the game, and nothing here changes your score. Do you like to work with real equipment? Every skill has three ideas. Tick what you did yourself. Did you do all three? Then you get a line for your CV.");
  const n0 = nextReal(), open = new Set([n0 ? n0.stage : curStage()]); // the stages that are unfolded
  const draw = () => {
    const nj = nextReal(), nx = nj && labKeys(nj.id).findIndex(k => !ticked(k));
    let lvl = -1; for (let i = 0; i < N; i++) if (jobsPassed(i) && examPassed(i) && G.stages[i].jobs.every(j => labDone(j.id))) lvl = i; else break;
    const cv = allJobs.filter(j => labDone(j.id) && G.lessons[j.id].cv).map(j => G.lessons[j.id].cv);
    el.innerHTML = `${lvl >= 0 ? `<div class="fb good" style="margin:0 0 16px"><strong>If you did these yourself, you have a good base to apply for a job such as ${ROLES[lvl]}.</strong> It isn't a diploma or work experience: employers look at those too, for an administrator most of all.</div>` : ""}
      ${nj ? `<section class="card" style="margin:0 0 16px"><h3>An idea to start with</h3><p><strong>${esc(G.lessons[nj.id].skill)}: ${LABS[nx].toLowerCase()}.</strong> ${labTasks(G.lessons[nj.id])[nx]}</p></section>` : ""}
      ${G.stages.map((s, i) => `<details class="labs" data-s="${i}" ${open.has(i) ? "open" : ""}><summary><h3>${i + 1}. ${esc(s.name)}</h3><small class="muted">${(n => n ? n + " done" : "")(s.jobs.reduce((n, j) => n + labKeys(j.id).filter(ticked).length, 0))}</small></summary>${s.jobs.map(j => { const L = G.lessons[j.id], n = labKeys(j.id).filter(ticked).length; return `<div class="skill" role="group" aria-label="${esc(L.skill)}"><h4>${esc(L.skill)}${n ? ` <small class="muted">${n} of 3 done</small>` : ""}</h4>${labKeys(j.id).map((k, x) => `<div class="lab"><input type="checkbox" id="lab-${k.replace(":", "-")}" data-lab="${k}" aria-describedby="labd-${k.replace(":", "-")}" ${ticked(k) ? "checked" : ""}><div><label for="lab-${k.replace(":", "-")}">${LABS[x]}</label><p id="labd-${k.replace(":", "-")}">${labTasks(L)[x]}</p></div></div>`).join("")}</div>`; }).join("")}<h4>More practice</h4>${realList(s)}</details>`).join("")}
      <section class="card"><h3>Lines for your CV</h3>${cv.length ? `<ul id="cvL">${cv.map(l => `<li>${esc(l)}</li>`).join("")}</ul><p class="muted">Only use a line you can explain and show: a photo, notes or a screenshot of what you did.</p><button class="btn" id="cvC">Copy the lines</button>` : `<p class="muted">Do all three ideas of a skill, and its line appears here.</p>`}</section>`;
    $$("details[data-s]", el).forEach(d => d.ontoggle = () => { open[d.open ? "add" : "delete"](+d.dataset.s); });
    // The time decides which device was last, so unticking also syncs. Negative means unticked.
    $$("[data-lab]", el).forEach(x => x.onchange = () => { const id = x.dataset.lab; S.labs = { ...S.labs, [id]: x.checked ? Date.now() : -Date.now() }; persist(); draw(); $("#lab-" + id.replace(":", "-"), el).focus({ preventScroll: true }); });
    const c = $("#cvC", el); if (c) c.onclick = async () => { try { await navigator.clipboard.writeText(cv.map(l => "- " + l).join("\n")); c.textContent = "Copied"; } catch (e) { c.textContent = "Select the text and copy it yourself"; } };
  };
  draw();
  redraw = () => { const id = document.activeElement.id; draw(); const f = id && $("#" + id, el); if (f) f.focus({ preventScroll: true }); };
}

/* ---------- engine: dispatch board ---------- */
function dispatch(el, n, done) {
  el.setAttribute("aria-live", "polite");
  // A new board every run: tickets from the pool, and the team starts with a random workload.
  const D = { ...G.dispatch, tickets: demo ? COACH.board : deal("dispatch", G.dispatch.tickets, n) }, techs = D.techs.map(t => ({ ...t, sk: { ...t.sk }, load: demo ? 0 : Math.floor(Math.random() * 3) }));
  let i = 0, total = 0, last = ""; const miss = [];
  const value = (t, k) => { const s = t.sk[k.s]; const hi = k.p === "P1" || k.p === "P2"; const fit = hi ? (s === 3 && t.load <= 1 ? 60 : s >= 2 ? 30 : -15) : /* room = at most one open ticket, as the lesson says */ k.train ? (s <= 2 ? 70 : 45) : (s >= 2 ? 60 : 40); return fit + Math.max(0, 40 - 15 * t.load); };
  const draw = () => {
    const k = D.tickets[i];
    if (redo && (k.p === "P1" || k.p === "P2")) { const top = techs.find(t => t.sk[k.s] === 3); if (top) top.load = 2; } // practice: the expert is busy, as in the choice that went wrong
    el.innerHTML = `<div class="qhead"><span>Ticket ${i + 1} of ${D.tickets.length}</span><span>Score so far ${i ? Math.round(total / i) : 0}</span></div><div class="meter"><i style="width:${i / D.tickets.length * 100}%"></i></div>
      ${last}<div class="note"><b>${esc(k.t)}</b><div class="row" style="margin-top:8px">${prioTag(k.p)}<span>Needs: <strong>${D.skills[k.s]}</strong></span>${k.train ? "<span>Low pressure: good for training</span>" : ""}</div></div>
      <div class="techs">${techs.map((t, n) => `<button class="tech" data-t="${n}"><b>${esc(t.n)}</b><div class="sk">${Object.keys(D.skills).map(s => `<span class="${s === k.s ? "need" : ""}">${D.skills[s]}</span><span class="pips ${s === k.s ? "need" : ""}" style="display:flex">${[1, 2, 3].map(p => `<i class="${t.sk[s] >= p ? "f" : ""}"></i>`).join("")}</span>`).join("")}</div><div class="load">Open tickets: ${t.load ? t.load + " " + Array.from({ length: t.load }, () => "<i></i>").join("") : "none"}</div></button>`).join("")}</div>`;
    $$(".tech", el).forEach(b => b.onclick = () => {
      const t = techs[+b.dataset.t], v = value(t, k), vals = techs.map(x => value(x, k)), best = Math.max(...vals), bt = techs[vals.indexOf(best)];
      const sc = v / best * 100; total += sc; mark(i, v === best);
      let why = "";
      if (v < best) {
        if ((k.p === "P1" || k.p === "P2") && t.sk[k.s] < 3 && bt.sk[k.s] === 3) why = `a ${k.p} needs your strongest ${D.skills[k.s].toLowerCase()} person, and ${bt.n} had room (at most one open ticket)`;
        else if (k.train && t.sk[k.s] === 3) why = "a low-priority job is the moment to let someone less experienced learn";
        else if (t.load > bt.load) why = `${t.n} already had ${t.load} open ticket${t.load > 1 ? "s" : ""}`;
        else why = "a better skill match was free";
        miss.push([k.t, `Better: ${bt.n}, because ${why}.`]);
      }
      last = `<div class="fb ${v === best ? "good" : "bad"}" style="margin-bottom:12px">${v === best ? `<strong>Good call:</strong> ${esc(t.n)} takes "${esc(k.t)}".` : `<strong>${esc(t.n)} took it.</strong> Better: ${esc(bt.n)}, because ${esc(why)}.`}</div>`;
      t.load++; i++;
      if (i % 2 === 0 && techs.some(x => x.load)) { techs.forEach(x => x.load = Math.max(0, x.load - 1)); last += '<p class="muted">Meanwhile everybody closed one ticket.</p>'; }
      if (i < D.tickets.length) { draw(); atTop(el); } else done(total / D.tickets.length, "Skill match on urgent work, spread load, and let juniors grow on low-risk tickets." + review(miss));
    });
  };
  draw();
}

/* ---------- engine: story (major incident, phone call, interview) ---------- */
function story(el, nodes, done, job) {
  let i = 0, pts = 0; const who = job.chat && (nodes[0].who || job.chat), said = [], miss = []; // a conversation keeps what was said on screen
  const max = nodes.reduce((a, n) => a + Math.max(...n.c.map(c => c.p)), 0);
  const draw = () => {
    const n = nodes[i], ch = shuffle(n.c);
    el.innerHTML = `<div class="qhead"><span>Decision ${i + 1} of ${nodes.length}</span><span>${pts} of ${max} points</span></div><div class="meter"><i style="width:${i / nodes.length * 100}%"></i></div>
      ${said.length ? `<div class="talk">${said.join("")}</div>` : ""}<div class="note">${who ? `<span class="who">${esc(who)}</span>` : ""}<p style="margin:0;font-size:18px">${esc(n.s)}</p></div><div class="opts" style="margin-top:14px">${ch.map((c, k) => `<button class="opt" data-k="${k}">${esc(c.t)}</button>`).join("")}</div><div class="fbx" role="status"></div>`;
    $$(".opt", el).forEach(b => b.onclick = () => {
      const c = ch[+b.dataset.k], top = Math.max(...n.c.map(x => x.p)); pts += c.p; $(".qhead span:last-child", el).textContent = `${pts} of ${max} points`; // the counter follows at once
      const best = n.c.find(x => x.p === top).t, call = job.stories && who; // the caller's next line answers the best reply
      if (call) said.push(`<p>${esc(n.s)}</p><p class="me2">${esc(best)}</p>`);
      $$(".opt", el).forEach((x, k) => { x.disabled = true; if (ch[k].p === top) x.classList.add("right"); });
      if (c.p < top) { b.classList.add("wrong"); miss.push([n.s, best]); }
      if (job.items) mark(i, c.p === top); else if (c.p < top || i + 1 === nodes.length) mark(0, !miss.length); // a story comes back as a whole
      $(".fbx", el).innerHTML = `<div class="fb ${c.p === top ? "good" : "bad"}">${esc(c.f)}${c.p < top ? `<p style="margin:8px 0 0"><strong>The best answer:</strong> ${esc(best)}</p>` : ""}${call && c.p < top && i + 1 < nodes.length ? `<p class="muted" style="margin:8px 0 0">The call goes on as if you gave the best answer.</p>` : ""}<div class="row"><button class="btn" id="stN">${i + 1 < nodes.length ? "Next" : "Finish"}</button></div></div>`;
      $("#stN", el).focus();
      $("#stN", el).onclick = () => { i++; if (i < nodes.length) { draw(); atTop(el); } else done(pts / max * 100, `${pts} of ${max} points. ${job.end || "Coordinate, communicate, restore, verify, learn."}` + review(miss)); };
    });
  };
  draw();
}

/* ---------- help on the spot, for people who see a screen for the first time:
   - COACH.jobs: a guided example before a job with a new kind of screen. It points at what to tap, one step at a time. No clock, no score.
   - aids(): what costs points, and the words on the screen with their meaning (words.js).
---------- */
let demo = false; // a guided example is on screen: fixed tasks, nothing is remembered
const COACH = { jobs: {} };

/* One step: { t: what to do, at: what to tap (selector or function), fill: what goes in that field, cmd: a command to type }. Only text: a button "Next". */
COACH.run = (el, steps, end, skip) => { // skip: a way out to the job itself
  const bar = document.createElement("div"); bar.className = "coach"; el.after(bar);
  let i = 0, aim = null, timer = 0;
  // A field to type in must stay above the bar, also when the phone's keyboard opens and the screen gets shorter.
  const keep = () => { if (!aim || !aim.isConnected) return; const b = bar.getBoundingClientRect().top, f = !/^(INPUT|TEXTAREA)$/.test(aim.tagName) && aim.parentElement, g = f && f.getBoundingClientRect(), r = g && g.height < b - 32 ? g : aim.getBoundingClientRect(); /* the buttons next to it in view too, when they fit */ if (r.bottom > b - 8) scrollBy(0, Math.min(r.bottom - b + 16, r.top - 16)); else if (r.top < 0) scrollBy(0, r.top - 16); }; // never behind the bar at the bottom
  const low = () => { const g = innerHeight - document.body.offsetHeight + (parseFloat(bar.style.marginTop) || 16) - 16; bar.style.marginTop = g > 0 ? 16 + g + "px" : ""; }; // a short page: the bar still sits at the bottom of the screen
  const vv = window.visualViewport || window, kept = () => { keep(); setTimeout(keep, 150); setTimeout(keep, 500); }; vv.addEventListener("resize", kept); el.addEventListener("focusin", () => setTimeout(keep, 300));
  const find = s => typeof s === "function" ? s(el) : $(s, el), over = () => { clearInterval(timer); vv.removeEventListener("resize", kept); bar.remove(); el.classList.remove("coachend"); };
  const point = () => { const s = steps[i], x = s.at ? find(s.at) : s.cmd ? $("#tIn", el) : null; if (x === aim && (!x || x.isConnected)) return; if (aim) aim.classList.remove("aim"); aim = x; if (x) { x.classList.add("aim"); x.scrollIntoView({ block: "center" }); keep(); } };
  const show = () => {
    const s = steps[i]; el.classList.toggle("coachend", i === steps.length - 1 && !s.at && !s.cmd);
    bar.innerHTML = `<p role="status"><strong>Step ${i + 1} of ${steps.length}.</strong> ${esc(s.t)}${s.cmd ? ` <code>${esc(s.cmd)}</code>` : ""}</p>${s.fill != null || s.cmd ? `<button class="mini" id="coFill">${s.cmd || $("textarea", el) ? "Type it for me" : "Fill it in for me"}</button>` : s.at ? "" : '<button class="btn" id="coNext">Next</button>'}${skip && i < steps.length - 1 ? '<button class="mini" id="coSkip">Skip the example</button>' : ""}`;
    if (s.look) { const x = find(s.look); if (x) { x.scrollIntoView({ block: "center" }); x.classList.add("lookat"); } } // what to read gets the same ring as what to tap
    const f = $("#coFill", bar), n = $("#coNext", bar), k = $("#coSkip", bar); if (n) n.onclick = next; if (k) k.onclick = () => { over(); skip(); };
    if (f) f.onclick = () => { point(); if (!aim) return; aim.value = s.cmd || s.fill; if (s.cmd) return $("#tForm", el).requestSubmit(); for (const e of ["input", "change"]) aim.dispatchEvent(new Event(e, { bubbles: true })); };
    point(); low(); setTimeout(keep, 50);
  };
  const next = () => { if (aim) aim.classList.remove("aim"); $$(".lookat", el).forEach(x => x.classList.remove("lookat")); aim = null; i++; if (i < steps.length) show(); else { over(); end(); } };
  const no = (e, quiet) => { e.preventDefault(); e.stopImmediatePropagation(); bar.classList.remove("again"); void bar.offsetWidth; bar.classList.add("again"); if (!quiet && !$(".cowrong", bar)) $("p", bar).insertAdjacentHTML("afterend", `<p class="cowrong">${steps[i].why || (aim ? "Not that one: tap the one with the yellow ring." : steps[i].at ? "One moment: tap the one with the yellow ring as soon as it shows." : "First read this, then tap Next.")}</p>`); }; // why: what a typing step still misses
  el.addEventListener("click", e => {
    if (!bar.isConnected || !e.target.closest("button,input,select,textarea,label,a,summary")) return;
    const s = steps[i]; if (!aim || !aim.contains(e.target)) return no(e);
    if (s.fill == null && !s.cmd) setTimeout(() => { if (!s.until || find(s.until)) next(); }, 0); // until: only once the game accepted it
  }, true);
  el.addEventListener("input", e => { const s = steps[i]; if (bar.isConnected && s.fill != null && e.target === aim && (s.ok ? s.ok(aim.value) : aim.value.trim().toLowerCase() === String(s.fill).toLowerCase())) setTimeout(next, 0); }, true);
  el.addEventListener("submit", e => { const s = steps[i]; if (!bar.isConnected) return; if (!s.cmd || $("#tIn", el).value.trim().toLowerCase() !== s.cmd.toLowerCase()) { if (s.cmd) { let m = $(".cowarn", bar); if (!m) { m = document.createElement("p"); m.className = "cowarn"; m.setAttribute("role", "alert"); bar.appendChild(m); } m.textContent = `In this example, type: ${s.cmd}`; } return no(e, true); } setTimeout(next, 0); }, true);
  timer = setInterval(() => { if (!bar.isConnected) return clearInterval(timer); point(); low(); }, 200); // a screen that draws itself again keeps its pointer
  show();
};

/* ---------- the examples. Small made-up tasks, not the ones that count ---------- */
const named = sel => el => $$(sel, el).find(b => $(".rqt", el).textContent.includes(b.textContent)); // the person the request is about
COACH.ticket = { title: "No sound in the headset", who: "Tom, Sales", p: "P3", report: "I can't hear anyone in calls. My headset worked yesterday.",
  checks: [{ t: "Ask Tom to play a test sound", cost: 1, r: "The sound comes out of the screen, not out of the headset." }, { t: "Look which device Windows uses for sound", cost: 1, r: "Windows is set to the speakers of the screen." }],
  fixes: [{ t: "Choose the headset as the sound device", cost: 1, ok: true, needs: [1], needMsg: "", r: "Tom hears the test sound in the headset." }, { t: "Hand out a new headset", cost: 6, r: "The new headset is silent too." }, { t: "Install the sound driver again", cost: 8, r: "The sound still comes out of the screen." }],
  notes: ["No sound in headset. Windows used the speakers of the screen. Chose the headset. Tom heard the test sound.", "No sound in headset. Checked the settings with Tom, changed them and closed the ticket the same day.", "Tom, Sales, has trouble with a headset that worked yesterday. Looked at it together and it's solved now."] };
Object.assign(COACH.jobs, {
  bench: j => ({ play: el => trouble(el, [{ title: "Black screen", who: "Reception", par: 5, report: "My screen stays black. I do hear the PC.",
    checks: [{ t: "Look at the light on the screen", cost: 1, r: "The light is off. The screen gets no power." }, { t: "Follow the power cable of the screen", cost: 1, r: "It hangs loose behind the desk." }],
    fixes: [{ t: "Push the power cable back in", cost: 1, ok: true, needs: [0], needMsg: "", r: "The light goes on, and there is the picture." }, { t: "Bring another screen", cost: 10, r: "It works, because you plugged that one in. The first screen was fine." }, { t: "Replace the video card", cost: 20, r: "Still black. The PC was never the problem." }] }], () => {}),
    steps: [{ t: "Read what the user says. Above it stands the target time: being slower costs points.", look: ".note" }, { t: "First look for the cause. A check only costs a little time. Tap this one.", at: '[data-c="0"]' }, { t: "The answer comes right below it. No power, so follow the cable.", at: '[data-c="1"]' }, { t: "Now you know the cause. Only then choose a fix: a wrong one costs points and time.", at: '[data-f="0"]' }, { t: "Fixed. You see your time and your score. In the job you do this for a few machines.", look: ".nx" }] }),
  setup: j => ({ play: el => portal(el, [{ title: "A printer for Noor", brief: "Noor can't print. She wants to use the printer Floor 2. The printer Floor 5 is broken.", panes: [["Printers", "What you choose here is what Noor's PC uses.", { pr: ["Noor's printer", ["None", "Floor 2", "Floor 5"]] }]], s: { pr: "None" },
    tests: [["Noor prints a page", s => s.pr === "Floor 2" ? "The page comes out." : "Nothing comes out."]], check: s => s.pr === "Floor 2" ? "" : "Noor still can't print.", fix: { pr: "Floor 2" }, hints: ["Which printer works?"], why: "Test, change one thing, test again. Then hand in." }], () => {}),
    steps: [{ t: "At the top stands what you have to do. Read it first.", look: ".note" }, { t: "Test how it is now. Testing is free, so do it as often as you like.", at: '[data-t="0"]' }, { t: "Nothing comes out. Change the setting: tap Floor 2. The blue one is what's set now.", at: '[data-k="pr"][data-x="1"]' }, { t: "Test again, before you say it's done.", at: '[data-t="0"]' }, { t: "It works. Now hand in. Handing in too early costs points, so always test first.", at: "#poGo" }, { t: "Solved. All jobs with settings work like this.", look: ".fbx" }] }),
  network: j => ({ play: el => portal(el, [{ title: "Room for 50 printers", brief: "50 printers need their own subnet. 10.60.0.0/24 is in use already. Take no more space than needed.", panes: [["New subnet", "A subnet is a piece of the address space. Its size says how many devices fit.", { net: ["Network", ["10.60.0.0", "10.60.1.0"]], pre: ["Size", ["/24", "/26"]], gw: ["Gateway", ["None", "10.60.1.1"]] }]], s: { net: "10.60.0.0", pre: "/24", gw: "None" },
    tests: [["Overlap with what is in use", s => s.net === "10.60.0.0" ? "Overlaps with 10.60.0.0/24." : "No overlap."], ["Calculate", s => `${s.net}${s.pre}: ${s.pre === "/24" ? "254" : "62"} usable addresses.${s.gw === "None" ? " No gateway: the printers can't reach other networks." : ""}`]],
    check: s => s.net === "10.60.0.0" ? "It overlaps with a network in use." : s.pre === "/24" ? "Too big: that takes space that is planned for other things." : s.gw === "None" ? "Without a gateway nobody outside can print." : "", fix: { net: "10.60.1.0", pre: "/26", gw: "10.60.1.1" }, hints: ["/26 has 62 usable addresses."], why: "Test, change one thing, test again. A /26 holds 62 devices, a /24 holds 254." }], () => {}),
    steps: [{ t: "Read the task first: 50 printers, and 10.60.0.0/24 is taken.", look: ".note" }, { t: "Test how it is now. Testing is free.", at: '[data-t="0"]' }, { t: "It overlaps. Choose the next free network: tap 10.60.1.0.", at: '[data-k="net"][data-x="1"]' }, { t: "/24 has room for 254 devices. 50 fit in a /26, which has 62. Tap /26.", at: '[data-k="pre"][data-x="1"]' }, { t: "The gateway is the door to other networks. It gets the first usable address: tap 10.60.1.1.", at: '[data-k="gw"][data-x="1"]' }, { t: "Calculate, to see that it fits.", at: '[data-t="1"]' }, { t: "It fits, with a gateway. Hand in.", at: "#poGo" }, { t: "Solved. The jobs in this stage work the same way: read, test, change one thing, test again.", look: ".fbx" }] }),
  triage: j => ({ play: el => classify(el, { ...j, ask: 1, items: [{ text: "My mouse is broken. I have a spare one, but can I get a new one this week?", p: "P4", r: "Fix at L1", why: "One person, who can go on working with the spare mouse. No hurry, and you can hand out a mouse yourself." }] }, () => {}),
    steps: [{ t: "Read the ticket. Ask yourself two things: how many people can't work, and how much hurry is there?", look: ".note" }, { t: "One person, with a spare mouse. That can wait, so tap P4.", at: '[data-v="P4"]' }, { t: "Who can solve this? You can hand out a mouse yourself.", at: '[data-v="Fix at L1"]' }, { t: "Submit. You get points for the priority and for the right place.", at: "#clSub" }, { t: "Below stands why. Read it, also when you were right.", look: ".fbx" }] }),
  write: j => { const model = "Tom had no sound in his headset. Cause: Windows used the speakers of the screen. Chose the headset. Tom heard the test sound."; return { play: el => writeJob(el, [{ kind: "Ticket note", title: "Close this ticket", facts: ["Tom, Sales. No sound in his headset.", "Windows used the speakers of the screen.", "You chose the headset.", "Tom heard the test sound."], need: [["What the user reported", "sound"], ["The cause", "speaker|screen"], ["What you did", "chose|chosen|set"], ["How you know it works", "test|heard"]], model }], () => {}),
    steps: [{ t: "These are the facts. A colleague must understand your note without calling you.", look: ".note" }, { t: "The list says what has to be in it. Write a note with those four points in your own words, or let it be typed for you.", at: "#wrT", fill: model, why: "Not yet: write at least ten words, in whole sentences, with all four points from the list.", ok: v => v.trim().split(/\s+/).length >= 10 && sentences(v) && [/sound/i, /speaker|screen/i, /chose|chosen|set/i, /test|heard/i].every(r => r.test(v)) }, { t: "Check it. The game looks for each point of the list.", at: "#wrGo", until: ".fbx .fb" }, { t: "Every point is found. In the job you write it yourself, in your own words.", look: ".fbx" }] }; },
  shift: j => ({ play: el => shift(el, () => {}),
    steps: [{ t: "This is the queue: tickets that wait for you. In this example the clock stands still. Tap the ticket.", at: ".qt" }, { t: "First the priority. One person is held up, so P3. Each priority has its own time to close.", at: '[data-p="P3"]' }, { t: "Now find the cause. In the job every minute of work takes 4 seconds off the clock, so a 6 min fix takes 24 seconds.", at: '[data-c="0"]' }, { t: "The sound goes to the screen. Look at the setting.", at: '[data-c="1"]' }, { t: "You know the cause, so fix it.", at: '[data-f="0"]' }, { t: "Last, choose the note that tells a colleague what it was, what you did and how you know it works.", at: '.desk [data-n="0"]' }, { t: "Closed. In the job six tickets come in one after another. Take the highest priority first, and use Pause when you need it.", look: ".desk .fb" }] }),
  dispatch: j => {
    const D = G.dispatch, s = D.skills.hw ? "hw" : Object.keys(D.skills)[0], top = D.techs.findIndex(t => t.sk[s] === 3), low = D.techs.findIndex((t, i) => t.sk[s] <= 2 && i !== top), n = i => D.techs[i].n;
    COACH.board = [{ t: "The scanners at the front desk stopped, and visitors are waiting", p: "P2", s }, { t: "Clean the spare keyboards this week", p: "P4", s, train: true }];
    return { play: el => dispatch(el, 2, () => {}), steps: [{ t: `This ticket has a priority and asks for one skill: ${D.skills[s]}. The bars show how good everybody is at it: one bar is a beginner, three bars an expert.`, look: ".note" }, { t: `P1 and P2 go to the strongest person who has room: three bars and at most one open ticket. That's ${n(top)}.`, at: `[data-t="${top}"]` }, { t: "The game says how good your choice was.", look: ".fb" }, { t: `This one has no hurry: good for training. Give it to someone who is still learning. Tap ${n(low)}.`, at: `[data-t="${low}"]` }] };
  },
  ad: j => ({ play: el => adGame(el, () => {}), kinds: ["unlock", "unverified", "leaver"],
    steps: [{ t: "Here is a request. The numbers show how many there are. Read it.", look: ".rqt" }, { t: "Find the person in the list and tap the name.", at: named(".ubtn") }, { t: "Below you see the account. It's locked, so unlock it.", at: "#aUnlock" }, { t: "The work is done, so say so. The game checks it right away.", at: "#rqDone" }, { t: "The next one. The caller can't prove who they are. You don't help with that, however much hurry there is.", look: ".rqt" }, { t: "So tap Decline.", at: "#rqDec" }, { t: "Somebody left. The account must be blocked and moved to the folder Leavers. First the name.", at: named(".ubtn") }, { t: "Disable blocks the account. The mail stays.", at: "#aToggle" }, { t: "Choose the folder Leavers.", at: "#aOu", fill: "Leavers" }, { t: "And move the account.", at: "#aMove" }, { t: "Done.", at: "#rqDone" }, { t: "Everything has an answer. Submit your work.", at: "#rqSub" }] }),
  m365: j => ({ play: el => m365(el, () => {}), kinds: ["licence", "mfaoff"],
    steps: [{ t: "A ticket, as in Directory admin. This is the same work, but in the cloud. Read it.", look: ".rqt" }, { t: "Tap the name of the person.", at: named("[data-u]") }, { t: "Below stands everything about this account. No licence, so no Word and no mail. A licence needs a country first.", at: '[data-a="loc"]' }, { t: "Now the licence.", at: '[data-a="lic"]' }, { t: "Done. The game checks it right away.", at: "#rqDone" }, { t: "This one asks to switch off a protection. MFA is the second check when you sign in.", look: ".rqt" }, { t: "That makes the account easy to break into. Tap Decline.", at: "#rqDec" }, { t: "Submit your work.", at: "#rqSub" }] }),
  netbuild: (j, t = NB.basic[0](), intro = [], end = "Solved. In the job you do the same without help, and later with more devices.") => { // the steps come from the solution of the task
    const steps = [{ t: "Read what the network must do. The part after the last dot is the number of a device.", look: ".note" }, ...intro], open = new Set(); let mode = "look", sel = null;
    const to = m => { if (mode !== m) { mode = m; sel = null; steps.push({ t: m === "cable" ? "Now the cables. Tap Cable." : "Tap Look, to see the settings of a device.", at: `[data-m="${m}"]` }); } }, tap = (n, t) => steps.push({ t, at: `.nbmap [data-d="${n}"]` });
    const say = { ip: v => `Fill in ${v}. Each device gets its own number.`, gw: v => `Gateway: ${v}. That's the router, the way to other networks.`, mask: v => `Mask: /${v}.`, dns: v => `DNS server: ${v}.`, from: v => `The first address it hands out: ${v}.`, to: v => `The last one: ${v}.`, net: v => `Network: ${v}.`, via: v => `Send it to ${v}.` };
    const fill = (f, v) => {
      if (f.startsWith("vlan:")) { const n = f.slice(5); return steps.push({ t: v === "trunk" ? `The port to ${n} carries every VLAN: choose Trunk.` : `The port to ${n} belongs to VLAN ${v}.`, at: el => { const l = $$(".nbset .nbf", el).find(x => x.textContent.includes("to " + n)); return l && $("select", l); }, fill: v }); }
      const k = f.includes(".") ? f.slice(0, f.lastIndexOf(".")) : "", last = f.split(".").pop(), at = `.nbset [data-f="${f}"]`;
      if (k && (t.vlan || t.routes) && !open.has(k)) { open.add(k); steps.push({ t: `Open ${k[0] === "r" ? "Route " + k[1] : "Port " + k[1] + (k.length > 2 ? ", VLAN " + k.slice(3) : "")}.`, at: `.nbset details[data-p="${k}"] > summary` }); } // these are folded shut
      if (v === true) return steps.push({ t: f === "dhcp" ? 'Tick "Get an address automatically". The router gives it an address.' : last === "dhcp" ? "Tick Hand out addresses (DHCP)." : "Tick Internet only.", at });
      steps.push({ t: last === "ip" && k ? `The router's address in this network: ${v}.` : (say[last] || (x => `Fill in ${x}.`))(v), at, fill: v });
    };
    for (const [k, a, b] of t.solve) if (k === "put") { sel = null; steps.push({ t: `Put ${a} on the plan.`, at: `[data-put="${a}"]` }); } else if (k === "cable") { to("cable"); tap(a, `A cable has two ends. First tap ${a}.`); tap(b, `Then tap ${b}.`); } else { to("look"); if (sel !== a) { sel = a; tap(a, t.kit.find(x => x[1] === a)[0] === "pc" ? `Tap ${a}, to give that PC an address.` : `Tap ${a}, to see its settings.`); } Object.entries(b).forEach(([f, v]) => fill(f, v)); }
    steps.push({ t: "Test it. Testing is free.", at: '[data-g="0"]' }, { t: "It says yes. Hand in.", at: "#nbGo" }, { t: end, look: ".fbx" });
    return { play: el => netbuild(el, [() => t], () => {}, UI), steps };
  },
  netbuild2: j => { const t = NB.adv[0](), done = o => o[0] === "put" || o[0] === "cable" || /Fay|p1\.20/.test(JSON.stringify(o)); // Fay's half is there already, you do Ada's
    return COACH.jobs.netbuild(j, { ...t, start: t.solve.filter(done), solve: t.solve.filter(o => !done(o)) }, [{ t: "Everything is connected, and Fay's half (VLAN 20) is done. You do Ada's half: VLAN 10.", look: ".nbmap" }], "Solved. In the job you build networks like this yourself, a bit bigger each time."); },
  netlab: j => ({ play: el => shell(el, { ...j, scen: [j.scen.find(s => s.id === "dhcp")], ask: 1 }, () => {}),
    steps: [{ t: "Read the ticket first: what doesn't work, and for whom?", look: ".brief" }, { t: "Now look at the address of the PC. Type:", cmd: "ipconfig" }, { t: "An address with 169.254 means: the PC asked for an address and got no answer. Ask again:", cmd: "ipconfig /renew" }, { t: "Now it has a real address, and its gateway is 10.0.20.1. Does the gateway answer?", cmd: "ping 10.0.20.1" }, { t: "It answers. Say that you're done:", cmd: "check" }, { t: "Solved. Commands shows every command with an example. A hint costs points, Commands doesn't.", look: ".nx" }] }),
  trace: j => {
    const c = TRACE.cases[0](), steps = [{ t: "Something went wrong, and you find out what. Read what is known.", look: ".note" }];
    let open = 0; // the first log is open at the start
    for (const a of c.ask.slice(0, 2)) { const s = c.src.findIndex(x => x[1].some(r => r.k === a.key)), r = c.src[s][1].find(x => x.k === a.key), f = (/Filter on (\S+?)(?= and |\.?$)/.exec(a.hint) || [])[1];
      steps.push(s === open ? { t: `The question: ${a.q} You look for one line that shows it. Every button above is a log, a list of what happened. ${c.src[s][0]} is open already.`, look: `.trl [data-s="${s}"]` } : { t: `The question: ${a.q} You look for one line that shows it. ${a.hint.replace(/Filter .*$/, "")} Open ${c.src[s][0]}.`, at: `.trl [data-s="${s}"]` });
      if (f) steps.push({ t: `${a.hint.replace(/ ?Filter on .*$/, "")} A log is long, so type a part of the line under "Only lines with". Then only those lines stay. Type ${f}.`, at: "#trF", fill: f });
      const look = (/ and (look for .*?)\.?$/.exec(a.hint) || [])[1];
      steps.push({ t: `${look ? `Now ${look}. ` : ""}In this example that line has a yellow ring. Tap it.`, at: el => $$(".trow", el).find(b => b.textContent.includes(r.x)) }, { t: 'This line answers the question. Tap "This line proves it".', at: "#trGo" }); open = s; }
    steps.push({ t: "Like this you go from question to question. At the end you choose what to do about it. A wrong line costs points, so read first.", look: ".trf" });
    return { play: el => traceGame(el, [() => c], () => {}, UI), steps };
  }
});
// Every job with the settings screen offers the short settings example, so nobody meets that screen without it.
for (const j of G.stages.flatMap(s => s.jobs)) if (j.kind === "portal" && !COACH.jobs[j.id]) COACH.jobs[j.id] = COACH.jobs.setup;

function openExample(j) {
  page({ t: "job", id: j.id }); demo = true;
  const el = frame("An example. Do what the bar below says. No clock, and nothing counts."), ex = COACH.jobs[j.id](j); demo = ex.kinds || true;
  new MutationObserver(() => noPoints(el)).observe(el, { childList: true, subtree: true, characterData: true }); // nothing counts: no prices, no score
  ex.play(el);
  COACH.run(el, ex.steps, () => { stop(); touched = false; demo = false; exSeen.add(j.id); ready(el, j, "Now you know how this screen works", "The job works the same, but you choose yourself."); }, () => { stop(); touched = false; demo = false; exSkip.add(j.id); openJob(j.id); });
}

/* ---------- what costs points, said before you start ---------- */
const COST = {
  classify: j => j.fields.some(f => f.near) ? "One step beside the right priority still gives half the points." : "",
  trouble: () => "Find the cause first. A wrong fix costs 25 points. The right fix before you checked what proves it costs 30. Every minute over the target time costs 4, but the minutes of a wrong fix don't count for the time.",
  code: j => `A check that isn't right yet costs 10 points, a hint 15.${(j.groups || []).flat().some(t => t && t.type === "choose") ? " A wrong tap on a list of answers costs 30." : ""}`,
  shift: () => "Per ticket: priority 20 points, the fix 50, closed in time 20, a good note 10. A wrong fix costs 15. Fixing before you checked costs 25. One minute of work is four seconds on the clock.",
  shell: j => { const pw = j.mode === "linux" || /^wargame/.test(j.id), clock = j.mode === "srv" || j.id === "srvmore", risky = j.mode !== "linux" && !/^netlab/.test(j.id) && !(j.scen || []).flat().some(f => typeof f === "function" && f("").steps); // as the scores in shell() count them
    return `The Hint button says what a hint costs. ${pw ? `A wrong password costs ${j.mode === "linux" ? 5 : 10}.` : "A check that fails costs 10."}${risky ? " Risky commands cost points too." : ""}${clock ? " Over the target time: 1 point per 6 seconds." : ""}`; },
  ad: () => "Right the first time: full points. After \"not right yet\": half. Deleting an account costs 15, giving Domain Admins 25.",
  m365: () => "Right the first time: full points. After \"not right yet\": half. Erasing the wrong device costs 20, an exception in the sign-in rules 20, removing a sign-in method nobody asked for 20.",
  portal: () => "Testing is free. Handing in when it isn't right costs 10 points, a hint 15, a setting that does damage 20.",
  netbuild: () => "Testing is free. Handing in when it isn't right costs 10 points, a hint 15.",
  trace: () => "A wrong line costs 8 points, a hint 10, a wrong decision 20, a forgotten one 15.",
  write: () => "Every point of the list counts the same. A word to avoid costs 15.",
  build: () => "A wrong try costs 6 points, so think before you tap.",
  script: () => "Run is free. A check that fails costs 10 points, a hint 15.",
  dispatch: () => "P1 and P2: the strongest person who has room. Room means at most one open ticket. Good for training: someone who is still learning. No label: someone good at it with few open tickets."
};

/* ---------- the words on this screen ---------- */
let wordList = null;
const wordsIn = text => {
  const VERB = /^(switch|file share)\b/; // also a verb: "switch to the old server", "they share one switch"
  wordList = wordList || Object.entries(G.words || {}).map(([k, v]) => [k.split("|")[0], v, new RegExp(`${VERB.test(k) ? "(?<!\\b(?:to|will|can|could|please|and|n't|'ll|then|they|we|you|I|both) )" : ""}(?<![\\w-])(?:${k.split("|").map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})${VERB.test(k) ? "(?:es|ed|s)?(?![\\w-])(?!\\s+(?:\\w+\\s+)?(?:off|on|over|back)\\b)(?!\\s+(?:to|one|a|an|the|this|that|it|them|their|its|files|folders)\\b)" : "s?(?![\\w-])"}`)]);
  return wordList.filter(w => w[2].test(text));
};
const textOf = r => { let t = ""; const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest(".term, code, pre, textarea, .opts, .trow") && !n.parentElement.closest(".hintl") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }); while (w.nextNode()) t += w.currentNode.textContent + " "; return t; }; // not inside commands, logs or answers
// In a question with answers to tap, a meaning that says what one of the answers says would give the answer away: leave that word out.
const KEYW = t => new Set((t.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter(w => !LINK.has(w) && !/^(that|this|with|from|what|when|your|which|they|them|there|then|than|only|also|into|more|some)$/.test(w)).map(w => w.replace(/(?<=...)(s|ed|ing)$/, "")));
const giveaway = (l, opts, q = "") => { if (!opts.length) return l; const o = opts.map(KEYW), short = q.trim().length <= 60 && /^(what|why|which|how)\b/i.test(q.trim()); return l.filter(w => { if (short && KEYW(q.replace(new RegExp(w[2].source, "g"), " ")).size <= 2) return false; /* a short question about this word itself ("Why keep a knowledge base?"): its meaning is the answer */ const m = KEYW(w[1]); return !o.some(s => s.size && [...m].filter(x => s.has(x)).length >= Math.min(2, s.size)); }); }; // a one-word answer (RAM) counts when the meaning names it
function aids(el, j) {
  const cost = COST[j.kind] ? COST[j.kind](j) : ""; if (cost && !demo && !redo) el.insertAdjacentHTML("beforebegin", `<p class="muted cost">${esc(cost)}</p>`);
  const box = document.createElement("details"); box.className = "lesson words"; box.hidden = true; box.innerHTML = "<summary></summary><dl></dl>";
  const row = document.createElement("div"); row.className = "aidrow"; el.before(row); const les = [...el.parentNode.children].find(x => x.matches("details.lesson") && x !== box); if (les) { row.append(les); les.firstChild.textContent = "Lesson"; } row.append(box); // lesson and words side by side: the work stays near the top
  let was = "", t = 0;
  const look = () => { t = 0; if (!el.isConnected) return see1.disconnect(); const l = giveaway(wordsIn(textOf($(".q", el) || el) + (j.kind === "story" ? " " + $$(".opts .opt", el).map(b => b.textContent).join(" ") : "")), j.kind === "story" ? [] : $$(".opts .opt", el).map(b => b.textContent), /* a decision has no one right word: explain the words in the choices too */ ($(".q", el) || {}).textContent || ""), now = l.map(x => x[0]).join(", "); if (now === was) return; was = now; const y = el.getBoundingClientRect().top; box.hidden = false; box.style.visibility = l.length ? "" : "hidden"; /* keeps its place, so nothing below it jumps */ box.firstChild.textContent = `Words (${l.length})`; box.firstChild.setAttribute("aria-label", `Words on this screen, ${l.length}`); box.lastChild.innerHTML = l.map(([k, v]) => `<div><dt>${esc(/^[a-z][a-z -]*$/.test(k) ? k[0].toUpperCase() + k.slice(1) : k)}</dt><dd>${esc(v)}</dd></div>`).join(""); if (scrollY > 0) scrollBy(0, el.getBoundingClientRect().top - y); }; // the task stays where it was
  const see1 = new MutationObserver(() => { t = t || setTimeout(look, 60); }); see1.observe(el, { childList: true, subtree: true }); look();
}

/* ---------- boot ---------- */
function start(data) {
  const local = loadLocal();
  if (data && data.v) S = Object.assign(fresh(), data);
  else if (local && local.v) S = Object.assign(fresh(), local);
  // After a reload (Android restores the app like that) the old entries are still there: step back out of them. 0.12 used other names.
  try { const h = history.state; depth = !h ? 0 : h.d ?? (h.sheet && !h.home ? 2 : 1); } catch (e) { /* sandboxed page */ }
  if (IN_APP) { show([isNew() ? "welcome" : "home"]); return syncNow(); }
  // In Claude, someone who already plays may have the save in their account and not here: look there before the welcome page.
  const account = isNew() && window.claude && window.claude.use;
  const first = () => { if (scr() === "wait") show([isNew() ? "welcome" : "home"]); };
  show([account ? "wait" : isNew() ? "welcome" : "home"]);
  initCloud().then(first); setTimeout(first, 5000);
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => S);
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data ? hot.data : {});
}
