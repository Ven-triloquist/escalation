// Runs inside a copy of the game (see run.mjs). It only clicks and types, like a player would.
{
const errs = [], log = [];
addEventListener("error", e => errs.push(`${e.message} @${(e.filename || "").split("/").pop()}:${e.lineno} ${(e.error && e.error.stack || "").split("\n").slice(1, 4).join(" <")}`));
addEventListener("unhandledrejection", e => errs.push("promise: " + (e.reason && e.reason.message)));
const KEY = "escalation-save-v1", save = () => JSON.parse(localStorage.getItem(KEY));
const w = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
const raw = () => { const m = /\$\{[a-zA-Z]+[(.\[?]|\[object Object\]|\bundefined\b/.exec([...document.querySelectorAll(".eng button:not([data-l]):not([data-o]), .eng .note, .eng h3, .eng h4, .brtop, #scr-home")].map(e => e.innerText).join("\n")); if (m) throw new Error("code on the screen: " + m[0]); };
  const must = (x, what) => { if (!x) throw new Error("not found: " + what); return x; };
const btn = (sel, t) => must(qa(sel).find(b => b.textContent.trim() === t.trim()), `${sel} "${t}"`);
const over = () => { raw(); return !!(q(".res .big") || q("#rdNext, #rsNext")); }; // a result, or the end of a practice round

if (/^(account|reset|wait)$/.test(window.MODE)) { // the Claude artifact: another browser saved different progress to the account
  const s = o => ({ v: 1, gen: 0, stage: 0, done: {}, exams: {}, xp: 0, stats: { tickets: 0, sla: 0 }, finished: false, cur: null, ...o });
  if (window.MODE !== "wait") localStorage.setItem(KEY, JSON.stringify(s({ done: { parts: 90 }, xp: 90, miss: { parts: { t: 5, k: [3] }, gear: { t: 7, k: [1] } } })));
  window.CLOUD = s({ done: { bench: 80 }, xp: 80, daily: { "2026-12-20": 88 }, miss: { parts: { t: 9, k: [] }, gear: { t: 2, k: [] }, bench: { t: 3, k: [1] } } });
  if (window.MODE === "reset") window.CLOUD = s({ gen: 1, done: { [window.MODE]: 1 } }); // progress was reset in another browser
  window.claude = { use: async n => n === "user" ? { id: async () => "u1" } : { doc: () => ({ get: async () => (await w(400), { exists: true, data: () => ({ state: window.CLOUD }) }), set: async v => { window.CLOUD = v.state; } }) } };
}

if (window.MODE === "sync") { // the apps: a stand-in for the sync server, shared between reloads
  window.chrome = window.chrome || {}; try { window.chrome.webview = {}; } catch (e) { /* set below */ }
  window.NET = true;
  window.fetch = async (u, o = {}) => {
    await w(+localStorage.slow || 20); if (window.BAD && (o.method || "GET") === window.BAD[0]) return window.BAD[1] === 200 ? { ok: true, status: 200, json: async () => JSON.parse("<html>") } : { ok: false, status: window.BAD[1], json: async () => ({}) }; if (!window.NET) throw new TypeError("Failed to fetch");
    const k = "srv-" + u.split("/").pop();
    if (o.method === "PUT") { localStorage.setItem(k, o.body); return { ok: true, status: 200, json: async () => ({ ok: true }) }; }
    const v = localStorage.getItem(k); return { ok: !!v, status: v ? 200 : 404, json: async () => JSON.parse(v) };
  };
}

addEventListener("load", async () => {
  const G = window.GAME, jobs = G.stages.flatMap(s => s.jobs), byTitle = Object.fromEntries(jobs.map(j => [j.title, j]));
  for (const list of [NB.basic, NB.adv, TRACE.cases]) list.forEach((f, k) => { list[k] = () => window.ITEM = f(); }); // what's on screen right now
  const QS = [...G.stages.flatMap(s => [...s.exam, ...s.jobs.filter(j => j.kind === "quiz").flatMap(j => j.items)]), ...G.buildAfter.flatMap(s => s.qs)];
  const quiz = async () => { if (q("#exGo")) { await w(750); q("#exGo").click(); await w(20); } while (!over()) { const t = must(q("h3.q"), "question").textContent, o = qa(".opt").map(b => b.textContent); btn(".opt", must(QS.find(x => x.q === t && x.a.every(a => o.includes(a))), "answer to " + t).a[0]).click(); q("#qn").click(); await w(5); } };
  const fix = (root, c) => { const f = c.fixes.find(f => f.ok), cheap = c.checks.reduce((b, k, i) => k.cost < c.checks[b].cost ? i : b, 0); (f.needs || [cheap]).forEach( /* a good player always looks first */n => root.querySelector(`.act[data-c="${[].concat(n)[0]}"]`).click()); root.querySelector(`.act[data-f="${c.fixes.indexOf(f)}"]`).click(); };
  const send = c => { must(q("#tIn"), "prompt").value = c; q("#tForm").requestSubmit(); return q("#tOut").lastChild.textContent; };
  const NET = { dhcp: "ipconfig /renew", dns: 'netsh interface ip set dns "Ethernet" static 10.0.0.53', mask: 'netsh interface ip set address "Ethernet" static 192.168.10.130 255.255.255.0 192.168.10.1', gw: 'netsh interface ip set address "Ethernet" static 192.168.20.45 255.255.255.0 192.168.20.1', proxy: "netsh winhttp reset proxy", dup: 'netsh interface ip set address "Ethernet" dhcp' };
  const SRV = {
    web01: ["truncate -s 0 /var/log/app/debug.log", "systemctl restart nginx"], web02: ["kill 4120", "systemctl start nginx"],
    app01: ["chown root:billing /etc/billing/config.yml", "chmod 640 /etc/billing/config.yml", "systemctl restart billing"], app02: ["systemctl restart worker", "systemctl start reports"],
    web03: ["certbot renew", "systemctl reload nginx", "systemctl enable --now certbot.timer"], web04: ["sed -i 's/sever_name/server_name/' /etc/nginx/sites-enabled/intranet", "nginx -t", "systemctl restart nginx"]
  };
  const PSL = {
    "Monday morning lockouts": ["Search-ADAccount -LockedOut | Unlock-ADAccount"],
    "Accounts nobody uses": ['Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly | Where-Object SamAccountName -notlike "svc-*" | Disable-ADAccount'],
    "The queue that won't empty": ["Stop-Service -Name Spooler", "Remove-Item C:\\Windows\\System32\\spool\\PRINTERS\\*", "Start-Service -Name Spooler"],
    "Six new colleagues": ["Import-Csv C:\\Temp\\newhires.csv | ForEach-Object { Add-ADGroupMember -Identity Sales-Users -Members $_.SamAccountName }"],
    "Who restarted the server?": ["answer tmeijer"],
    "D: is full": ["Get-ChildItem D:\\Shares -Recurse | Sort-Object Length -Descending | Select-Object -First 1 | Remove-Item"]
  };
  const LOOK = ["cat readme", "cat docs/welcome.txt", "cat .hidden_pass", "cat ./-", 'cat "spaces in this filename"', "grep -r password inhere", "tail -n 1 server.log", "grep millionth data.txt", "grep -r PASSWORD vault"];
  const DG = G.adSetup.deptGroup, sel = n => btn(".ubtn", n).click(), ck = id => must(q("#" + id), "#" + id).click();
  const addG = g => { q("#aGrp").value = g; ck("aAdd"); }, move = o => { q("#aOu").value = o; ck("aMove"); };

  // both admin jobs: one request at a time, marked as done or declined
  const requests = async work => {
    for (let i = 0; i < qa("[data-rq]").length; i++) { q(`[data-rq="${i}"]`).click(); const no = await work(q(".rqt").textContent); await w(450); ck(no ? "rqDec" : "rqDone"); }
    ck("rqSub");
  };
  // Building with your hands: turn a part until it fits, tap the right place in the picture.
  const SPOT = [[/four slots/, /^Slot [24],/], [/fan on the cooler/, /4 small pins next to the CPU/], [/says CPU/, /in the corner of the board/], [/says PCIe/, /on the graphics card/]];
  const hands = async fits => {
    for (let n = 0; q("#bdPut") || q(".pin"); n++) {
      if (n > 20) throw new Error("stuck at: " + q(".choice").textContent);
      if (fits) { fits(q(".choice .fb"), "the question: " + q(".choice strong").textContent); fits(q(".benchfig"), "the picture at: " + q(".choice strong").textContent); }
      if (fits && q("#bdPut") && q("#bdTurn").dataset.n % 4) { q("#bdPut").click(); fits(q(".blog .bad"), "why it doesn't fit"); fits(q(".benchfig"), "the picture after a wrong try"); }
      if (q("#bdPut")) { while (q("#bdTurn").dataset.n % 4) q("#bdTurn").click(); q("#bdPut").click(); }
      else { const t = q(".choice strong").textContent, s = must(SPOT.find(x => x[0].test(t)), "place for " + t)[1]; must(qa(".pin:not([disabled])").find(p => s.test(p.getAttribute("aria-label"))), "pin for " + t).click(); }
      await w(5);
    }
  };
  // Tasks with steps: do what the hint of each step says, one by one.
  const STEPS = [...G.cmdfirst, ...G.cmdnet, ...G.psfirst].flat().concat(...Object.values(G.warm)).filter(f => f("pw").steps);
  const guided = async () => {
    while (q("#tStep")) {
      const sc = must(STEPS.map(f => f("pw")).find(s => s.brief === q(".brief p").textContent), "guided task");
      if (q("#tAdm") && !q("#wmSkip")) send("rd /s /q C:\\Windows"); // guided first steps: a risky command must not cost points (the score must still be 95+)
      for (const [n, s] of sc.steps.entries()) {
        const at = q("#tStep").textContent.replace("Type this:", ""); if (!at.startsWith(`Step ${n + 1} of ${sc.steps.length}.`) || !at.includes(s[0].replace(/`/g, ""))) throw new Error(`${sc.title}: expected step ${n + 1}, the screen says ${at}`);
        if (/Tap Run as administrator/.test(s[0])) ck("tAdm"); send(GUIDE.cmd(s));
        const e = q("#tEd"); if (e) { must(q(".edst"), "the step above the editor"); e.value = s[1].fill; ck("tSave"); }
      }
      must(q("#tNext"), "steps done: " + sc.title).click(); await w(5);
    }
  };
  // A guided example: only what the bar says. Anything else must not work.
  const example = async () => {
    q("#brEx").click(); await w(50); let n = 0;
    while (q(".coach")) {
      if (++n > 60) throw new Error("the example goes round: " + q(".coach").textContent);
      for (let k = 0; k < 40 && !q(".coach button:not(#coSkip)") && !q(".aim"); k++) await w(100); // some screens need a moment
      if (q(".aim#wrT")) { const t0 = q(".coach p").textContent; q("#wrT").value = "Tom no sound headset, windows used speaker, chose headset, test"; q("#wrT").dispatchEvent(new Event("input", { bubbles: true })); await w(50); if (q(".coach p").textContent !== t0) throw new Error("the writing example takes a heap of words"); q("#wrT").value = ""; }
      const at = q(".coach p").textContent, b = q(".coach button:not(#coSkip)"), aim = q(".aim"), off = qa(".eng button:not([disabled])").find(x => x.offsetWidth && !(aim && (aim === x || aim.contains(x)))); if (off) { off.click(); await w(5); if (q(".coach p").textContent !== at) throw new Error("another button works too at: " + at); }
      if (b) b.click(); else must(aim, "what to tap at: " + at).click();
      await w(450); if (q(".coach") && q(".coach p").textContent === at) throw new Error("stuck in the example: " + at);
    }
    must(q("#wmGo"), "the end of the example").click(); await w(20);
  };
  const PLAY = {
    quiz,
    build: async () => {
      const done = new Set();
      while (done.size < G.buildParts.length) {
        const p = G.buildParts.find(x => !done.has(x.id) && x.needs.every(n => done.has(n)));
        q(`.part[data-id="${p.id}"]`).click(); await hands(); done.add(p.id); await w(5);
      }
      await quiz();
    },
    trouble: async j => { while (!over()) { fix(document, must(j.cases.find(c => c.title === q(".cs .note b").textContent), "case")); q("#cn").click(); await w(5); } },
    classify: async j => {
      while (!over()) {
        const it = must(j.items.find(x => j.render === "mail" ? q(".mb").textContent.includes(x.body) && q(".mh").textContent.includes(x.subj) : q(".note p").textContent === `"${x.text}"`), "item");
        j.fields.forEach(f => qa(`.prio[data-f="${f.key}"] .pill`).find(b => b.dataset.v === it[f.key]).click()); q("#clSub").click(); q("#clN").click(); await w(5);
      }
    },
    shift: async () => {
      while (!over()) {
        const o = q(".qt:not(.closed)"); if (!o) { await w(500); continue; }
        const T = G.shiftTickets.find(t => t.title === o.querySelector("b").textContent);
        o.click(); q(`.pill[data-p="${T.p}"]`).click(); fix(q(".cw"), T); await w(800); q('.desk .opt[data-n="0"]').click(); await w(5);
      }
    },
    shell: async j => {
      const words = new RegExp("\\b(" + G.wargameWords.join("|") + ")\\d\\d\\b");
      while (!over()) {
        if (q("#tStep")) { await guided(); continue; }
        if (j.mode === "lab" && window.LXA.PC[q(".qhead span").textContent]) {
          for (const c of window.LXA.PC[q(".qhead span").textContent]) if (c === "ADMIN") ck("tAdm"); else if (Array.isArray(c)) { send(c[0]); must(q("#tEd"), "the editor").value = c[1]; ck("tSave"); } else send(c);
          ck("tCheck");
        } else if (j.mode === "lab") { // the answers come from linux-answers.mjs
          const L = G.linux, lev = !q("#tCheck"), t = q(".qhead span").textContent, k = (lev ? [...L.next, ...L.last].flat() : [...L.more, ...L.build]).findIndex(f => f("x").title === t); let o = "";
          for (const c of must(window.LXA[lev ? "WAY" : "FIX"][k], "answer to " + t)) if (Array.isArray(c)) { send(c[0]); must(q("#tEd"), "the editor").value = c[1]; ck("tSave"); if (!/^Saved/.test(q("#tOut").lastChild.textContent)) throw new Error("not saved: " + c[0]); } else o = send(c);
          if (lev) send("submit " + must(o.match(words), "password in " + t)[0]); else ck("tCheck");
        } else if (j.mode === "linux") {
          let m = null; for (const c of LOOK) if ((m = send(c).match(words))) break;
          if (!m) m = send("cat " + send('find projects -name "*.key"').trim()).match(words);
          send("submit " + must(m, "password in " + q(".qhead").textContent)[0]);
        } else if (j.mode === "ps") {
          PSL[j.scen.find(s => s.brief === q(".brief").textContent).title].forEach(send); if (!q("#tNext")) send("check");
        } else {
          if (j.mode === "win") send(NET[j.scen.find(s => s.brief === q(".brief").textContent).id]);
          else must(SRV[q(".tb span").textContent.split("@")[1]], "server solution").forEach(send);
          send("check");
        }
        must(q("#tNext"), "solved: " + q(".brief").textContent.slice(0, 60)).click(); await w(5);
      }
    },
    ad: async () => {
      await requests(t => {
        let m;
        if (m = t.match(/^(.+) is locked out/)) { sel(m[1]); ck("aUnlock"); }
        else if (m = t.match(/^(.+) forgot the password/)) { sel(m[1]); q("#aMust").checked = true; ck("aReset"); }
        else if (m = t.match(/^(.+) left today/)) { sel(m[1]); ck("aToggle"); move("Leavers"); }
        else if (m = t.match(/^(.+) in Finance needs/)) { sel(m[1]); addG("FIN-Share-RW"); }
        else if (/Domain Admins|^A caller/.test(t)) return true;
        else if (m = t.match(/^New hire (\S+) (.+) starts in (\w+)/)) { ck("adNew"); q("#nuF").value = m[1]; q("#nuL").value = m[2]; q("#nuO").value = m[3]; qa(".nuG").find(x => x.value === DG[m[3]]).checked = true; ck("nuGo"); }
        else if (m = t.match(/^(.+) moves from (\w+) to (\w+)/)) { sel(m[1]); move(m[3]); addG(DG[m[3]]); q(`[data-rg="${DG[m[2]]}"]`).click(); }
        else if (m = t.match(/^(.+) rejoins (\w+)/)) { sel(m[1]); ck("aToggle"); move(m[2]); addG(DG[m[2]]); q("#aMust").checked = true; ck("aReset"); }
        else throw new Error("unknown request: " + t);
      });
    },
    dispatch: async () => {
      while (!over()) {
        const p = q(".note .tag").textContent.slice(0, 2), train = /good for training/.test(q(".note").textContent), hi = p === "P1" || p === "P2";
        const v = b => { const s = b.querySelectorAll(".pips.need i.f").length, l = b.querySelectorAll(".load i").length; return (hi ? (s === 3 && l <= 1 ? 60 : s >= 2 ? 30 : -15) : train ? (s <= 2 ? 70 : 45) : (s >= 2 ? 60 : 40)) + Math.max(0, 40 - 15 * b.querySelectorAll(".load i").length); };
        qa(".tech").sort((a, b) => v(b) - v(a))[0].click(); await w(5);
      }
    },
    story: async j => { while (!over()) { const n = must((j.stories || [j.items]).flat().find(x => x.s === q(".note p").textContent), "story step"); btn(".opt", n.c.reduce((a, b) => b.p > a.p ? b : a).t).click(); q("#stN").click(); await w(5); } },
    write: async j => { while (!over()) { q("#wrT").value = must(j.items.find(x => x.title === q(".note b").textContent), "writing task").model; q("#wrGo").click(); q("#wrN").click(); await w(5); } },
    portal: async j => {
      while (!over()) {
        const t = must(j.items.find(x => x.title === q(".qhead span").textContent), "assignment");
        for (const [k, v] of Object.entries(t.fix)) must(qa(`[data-k="${k}"]`).find(b => (b.querySelector("b") || b).textContent === v), k + " " + v).click();
        qa("[data-t]").forEach(b => b.click()); if (qa(".polog div").length !== t.tests.length) throw new Error("tests did not run: " + t.title);
        q("#poGo").click(); must(q("#poN"), "solved: " + t.title).click(); await w(5);
      }
    },
    code: async j => {
      const all = j.groups.flat(), yml = (v, p) => Object.entries(v).map(([k, x]) => p + (Array.isArray(v) ? "- " : k + ": ") + (x && typeof x === "object" ? "\n" + yml(x, p + "  ") : JSON.stringify(x))).join("\n");
      while (!over()) {
        const t = must(all.find(x => x.title === q(".qhead span").textContent), "task");
        if (t.type === "edit") { const ta = q("#cdT"); ta.value = t.lang === "json" ? JSON.stringify(t.want, null, 2) : t.lang === "yaml" ? yml(t.want, "") : t.good; ta.dispatchEvent(new Event("input")); ck("cdGo"); }
        else if (t.type === "predict") { q("#cdA").value = CODE.ps(t.good).out; ck("cdGo"); }
        else if (t.type === "order") { for (const l of t.good.split("\n").map(x => x.trim())) must(qa("[data-l]").find(b => b.textContent === l), "line").click(); ck("cdGo"); }
        else must(qa("[data-o]").find(b => b.textContent === (t.show || t.gap || t.right)), "answer").click();
        for (let n = 0; n < 60 && !q("#cdN"); n++) await w(60);
        must(q("#cdN"), "right: " + t.title + " " + (q(".fb.bad") || {}).textContent).click(); await w(5);
      }
    },
    netbuild: async () => {
      while (!over()) {
        const t = window.ITEM, tap = n => must(qa(".nbmap [data-d]").find(b => b.dataset.d === n), n + " on the plan").click(), mode = m => q(`[data-m="${m}"]`).click();
        for (const [k, a, b] of t.solve) {
          if (k === "put") must(qa("[data-put]").find(x => x.dataset.put === a), a + " to place").click();
          else if (k === "cable") { mode("cable"); tap(a); tap(b); if (!/^Connected/.test(q(".nbsay").textContent)) throw new Error(q(".nbsay").textContent); mode("look"); }
          else { tap(a); for (const [f, v] of Object.entries(b)) { const x = must(f.startsWith("vlan:") ? qa(".nbset .nbf").find(l => l.textContent.includes("to " + f.slice(5)))?.querySelector("select") : q(`.nbset [data-f="${f}"]`), `field ${f} of ${a}`); if (x.type === "checkbox") { if (x.checked !== v) x.click(); } else { x.value = v; x.dispatchEvent(new Event("input")); x.dispatchEvent(new Event("change")); } } }
        }
        qa("[data-g]").forEach(b => { b.click(); if (qa(".polog div").length !== 1) throw new Error("old test results stay in " + t.title); }); if (qa("[data-g]:not(.nbok)").length) throw new Error("a test says no in " + t.title);
        q("#nbGo").click(); must(q("#nbN"), "solved: " + t.title + " " + q(".fbx").textContent).click(); await w(5);
      }
    },
    trace: async () => {
      while (!over()) {
        const c = window.ITEM;
        for (const a of c.ask) { const s = c.src.findIndex(x => x[1].some(r => r.k === a.key)), r = c.src[s][1].find(x => x.k === a.key); q(`.trl [data-s="${s}"]`).click(); must(qa(".trow").find(b => b.textContent.includes(r.x)), "line for " + a.key).click(); ck("trGo"); }
        qa("[data-a]").forEach(x => { const t = x.parentNode.textContent.trim(); if (c.act.find(a => a[0] === t)[1]) x.click(); }); ck("trEnd"); must(q("#trNx"), "case closed").click(); await w(5);
      }
    },
    script: async j => {
      while (!over()) {
        const t = must(j.items.find(x => x.title === q(".qhead span").textContent), "script task");
        q("#scT").value = t.good; q("#scRun").click(); if (q("#scOut .err") && !t.hasErr) log.push("red output in the good answer of " + t.title);
        q("#scGo").click(); must(q("#scN"), "solved: " + t.title).click(); await w(5);
      }
    },
    m365: async () => {
      const act = (a, x = "") => must(q(`[data-a="${a}"][data-x="${x}"]`), a + " " + x).click();
      await requests(async t => {
        const user = must(qa("[data-u]").find(b => t.includes(b.textContent)), "user in: " + t).textContent, open = () => btn("[data-u]", user).click(); open();
        if (/started today/.test(t)) { act("loc"); act("lic"); }
        else if (/traded in/.test(t)) { act("mfa", "Authenticator on old phone"); act("tap"); }
        else if (/14 sign-in prompts/.test(t)) { act("pw"); act("revoke"); act("fwd"); act("mfa", "Text message to +1 202 555 0142"); }
        else if (/on the train/.test(t)) { act("wipe", "0"); act("wipe", "0"); if (qa(".dev")[0].textContent.includes("Wiped")) throw new Error("a double tap wiped the laptop"); await w(450); act("wipe", "0"); }
        else if (/left the company/.test(t)) { act("block"); act("shared"); act("retire", "1"); await w(450); act("retire", "1"); }
        else if (/organisation's requirements/.test(t)) { if (q('[data-a="enc"]')) act("enc", "0"); act("sync", "0"); }
        else if (/recovery screen/.test(t)) { const k = t.match(/starts with (\w{8})/)[1]; act("key", String(qa(".dev").findIndex(d => d.textContent.includes(k)))); }
        else if (/joins the team/.test(t)) act("access", t.match(/answers (\w+@)/)[1]);
        else if (/annoying|write about me|takes too long/.test(t)) return true;
        else throw new Error("unknown ticket: " + t);
      });
    }
  };
  // Back to a tab, then Jobs, then the row in its stage. The game may ask first when a job is still open.
  const title = () => q("#ws").hidden || !q(".wsh") ? "" : q("#ttl").textContent, at = () => document.documentElement.dataset.scr;
  const yes = async () => { if (q("#ask").open) { await w(450); q("#askY").click(); } };
  const tab = async t => { while (!q("#tabs").offsetWidth) q("#back").click(); q(`[data-tab="${t}"]`).click(); await w(20); };
  const pickJob = async (st, sel, lose = true) => {
    await tab("jobs"); const d = q(`details[data-s="${st}"]`); if (!d.open) q(`details[data-s="${st}"] summary`).click();
    must(d.querySelector(sel), sel).click();
    if (lose) await yes();
  };
  const begin = () => { const b = q("#brGo"); if (b) { if (qa(".lesson dt").length < 3) throw new Error("thin lesson"); b.click(); } };
  const expect = (what, min) => { const s = +q(".res .big").textContent; if (s < min) throw new Error(`${what}: scored ${s}, expected ${min} or more with the right answers`); return s; };

  const home = () => at() === "home" && !q("#page").hidden && q("#ws").hidden, go = async (t = "home") => { await tab(t); if (at() !== t) throw new Error("no " + t); };
  const openJob0 = async id => { await pickJob(G.stages.findIndex(x => x.jobs.some(j => j.id === id)), `[data-job="${id}"]`); begin(); await w(30); }, toEditor = async () => { while (!q("#cdT")) { const t = CODE.web.flat().find(x => x.title === q(".qhead span").textContent); qa("[data-o]").find(b => b.textContent === t.right).click(); await w(5); q("#cdN").click(); await w(5); } return q("#cdT"); };
  const MODES = {
    home: async () => { // the main screen: start, back gesture, a job that stays open, a clock that stands still
      const is = (x, what) => { if (!x) throw new Error("main screen: " + what); log.push(what + ": ok"); };
      const set = async o => { localStorage.setItem(KEY, JSON.stringify({ v: 1, gen: 0, stage: 0, done: {}, exams: {}, xp: 0, stats: { tickets: 0, sla: 0 }, daily: {}, labs: {}, finished: false, cur: null, ...o })); location.reload(); return "reload"; };
      const step = +(sessionStorage.step || 0); sessionStorage.step = step + 1; log.push(...JSON.parse(sessionStorage.log || "[]")); addEventListener("pagehide", () => { sessionStorage.log = JSON.stringify(log); });
      const J = G.stages[0].jobs, all = i => Object.fromEntries(G.stages.slice(0, i).flatMap(s => s.jobs).map(j => [j.id, 95]));
      if (step === 0) {
        is(at() === "welcome" && /from zero/.test(q("#page").textContent) && !q("#tabs").offsetWidth && !q("#wlCode"), "a new player gets the welcome page");
        q("#wlGo").click(); is(at() === "work" && title() === J[0].title, "Start opens the first job");
        q("#brGo").click(); const node = q(".eng").firstElementChild; history.back(); await w(60); is(home() && q("#home .note, .note .who").textContent === "Paused", "back goes to the main screen");
        q("#hmGo").click(); is(title() === J[0].title && q(".eng").firstElementChild === node, "the open job is still there");
        q("#back").click(); await w(60); is(home() && history.state.d === 0, "the Back button does the same");
        await tab("jobs"); is(at() === "jobs" && /Paused/.test(q("#page h2").textContent) && qa(`[data-job="${J[0].id}"]`)[0].textContent.includes("Continue"), "a paused job is on top of the list"); await tab("progress"); await tab("jobs"); is(history.state.d === 1, "tabs don't pile up"); history.back(); await w(60); is(home(), "back from a tab goes home");
        await pickJob(0, `[data-job="${J[1].id}"]`); await w(60); is(title() === J[1].title, "a job picked from the list opens"); history.back(); await w(60); is(at() === "jobs" && document.activeElement.dataset.job === J[1].id, "back goes to the list, at that job");
        q("#gear").click(); await w(60); is(at() === "settings" && /made up/.test(q("#page").textContent) && !q("#stSync") && /Saved/.test(q("#save").textContent), "settings"); history.back(); await w(60); is(at() === "jobs", "back from settings goes to the screen before it");
        q('details[data-s="4"] summary').click(); is(/Locked\. Pass the .+ exam first/.test(q('details[data-s="4"]').textContent) && !q('details[data-s="4"] .jb:not([disabled])'), "a locked stage says how to open it");
        q('[data-tab="home"]').click(); q('[data-tab="jobs"]').click(); q('[data-tab="home"]').click(); q('[data-tab="progress"]').click(); await w(120); is(at() === "progress" && history.state.d === 1, "fast taps keep Back right"); history.back(); await w(60); is(home(), "one step back is Home");
        localStorage.removeItem("escalation-tip-moved"); history.pushState({ page: 1 }, ""); return set({ done: { [J[0].id]: 70 }, xp: 70, cur: { t: "job", id: J[0].id } });
      }
      if (step === 1) {
        await w(60); let pops = 0; addEventListener("popstate", () => pops++); is(history.state.d === 0, "after a restart you are at the first page"); history.forward(); await w(60); is(pops === 1, "and no old page is left to go back to");
        is(/separate screens/.test(q("#page").textContent), "someone who already played hears about the new screens"); q("#tipOk").click(); is(!q("#tipOk"), "once");
        is(home() && q("#page .note b").textContent === J[1].title, "a passed job is not started again");
        is(/Pass \d+ more jobs/.test(q("#page").textContent), "the goal");
        q("#hmGo").click(); return set({ done: { [J[0].id]: 70, [J[2].id]: 41 }, exams: {}, xp: 111, cur: { t: "job", id: J[2].id } });
      }
      if (step === 2) { is(!q("#tipOk") && q("#page .note b").textContent === J[2].title && /best is 41, you need 60/.test(q("#page .note").textContent), "the job you left comes first, with its score"); await tab("jobs"); is(q("#page section h2").textContent === "Try again" && q("#page section").querySelectorAll(".jb").length === 1 && /Best 41, you need 60/.test(q("#page section").textContent) && /Passed, best 70/.test(q("#page").textContent) && q("#page").textContent.includes(`Pass all ${J.length} jobs first`), "failed, passed and locked can be told apart"); q("#page section .jb").click(); is(title() === J[2].title && q("#brGo"), "Try again opens the lesson first"); await tab("jobs"); await w(60); return set({ stage: 0, done: all(1), exams: { 0: 55 }, cur: { t: "job", id: J[0].id } }); }
      if (step === 3) { let pops = 0; addEventListener("popstate", () => pops++); await w(60); history.forward(); await w(60); is(pops === 1, "a reload in Jobs steps back to Home"); history.back(); await w(60); is(/Only the/.test(q("#page").textContent) && /exam/.test(q("#page .note b").textContent), "the exam is next"); is(/Read these again first/.test(q("#page").textContent) && qa("#page [data-job]").length >= 1, "a failed exam names the lessons to read again"); await tab("jobs"); q("#page section .jb[data-exam]").click(); is(/exam/.test(title()), "a failed exam is two taps away"); return set({ stage: 3, done: all(3), exams: { 0: 90, 1: 80, 2: 75 } }); }
      if (step === 4) {
        await tab("progress"); is(qa(".certs .got").length === 3, "three certificates"); await tab("jobs"); is(!/New in earlier/.test(q("#page").textContent), "nothing new in earlier stages"); await go(); q("#dailyGo").click(); await w(3500); const t = q("#shClock").textContent; q("#back").click(); await w(20000);
        is(home() && q("#shClock").textContent === t && t !== "Shift 0:00", "the shift clock stands still"); q("#hmGo").click(); await w(3500); is(q("#shClock").textContent !== t, "and runs again");
        await pickJob(0, `[data-job="${J[0].id}"]`); await go(); q("#gear").click(); q("#reset").click(); await w(30); history.back(); await w(60); is(!q("#ask").open && at() === "settings", "back closes a question first"); q("#reset").click(); await yes(); await w(60); is(home() && !Object.keys(save().done).length && /Your first job/.test(q("#page").textContent) && save().gen === 1 && history.state.d === 0, "reset ends on the main screen");
        return set({ stage: 3, done: { ...all(3) }, exams: { 0: 90, 1: 80, 2: 75 } });
      }
      if (step === 5) {
        const srv = G.stages.flatMap(s => s.jobs).find(j => j.kind === "shell" && j.mode === "srv"); await pickJob(G.stages.findIndex(s => s.jobs.includes(srv)), `[data-job="${srv.id}"]`); begin(); await w(3000);
        const s = () => { const [m, x] = q("#tTime").textContent.split(" ")[0].split(":"); return m * 60 + +x; }, a0 = s(); q("#tHelp").click(); await pickJob(0, `[data-job="${J[0].id}"]`, false); await w(20000); q("#askN").click(); await w(1500); is(s() - a0 < 5, "the server clock waits for the question"); const a = s(); await go(); await w(60000); q("#hmGo").click(); await w(2000); is(s() - a < 8, "the server clock stands still");
        const old = all(6); delete old.mailflow; return set({ stage: 4, finished: true, done: old, exams: Object.fromEntries(G.stages.map((s, i) => [i, 90])) });
      }
      is(/You reached the top/.test(q("#page").textContent) && q("#hmGo").textContent === "See your career" && /1 new job/.test(q("#page").textContent), "after the last exam"); await tab("jobs"); is(q('#page section [data-job="mailflow"]') && /New jobs/.test(q("#page").textContent), "a job that was added later is pointed out"); await go(); q("#hmGo").click(); is(q(".cert") && !home(), "the career page opens"); q("#replay").click(); await w(60); is(at() === "jobs" && q('details[data-s="0"]').open, "and replay opens the first stage");
    },
    career: async () => { // a new player, start to finish, then every job again for the other random sets
      q("#wlGo").click();
      for (let n = 0; title() && n < 80; n++) {
        const t = title(), j = byTitle[t];
        if (j) must(q("#brGo"), "lesson before " + t);
        if (j && j.kind === "portal" && !q("#brEx")) throw new Error("a settings job without the example: " + t);
        if (q("#brEx") && !log.some(x => /skip: ok/.test(x))) { q("#brEx").click(); await w(50); must(q("#coSkip"), "Skip the example in " + t).click(); await w(60); if (!q("#brGo") || q(".coach") || j.id in save().done) throw new Error("Skip the example doesn't open the job itself: " + t); log.push(t + ", example skip: ok"); }
        if (q("#brEx")) { await example(); if (j.id in save().done || save().miss?.[j.id]) throw new Error("an example counts: " + t); log.push(t + ", example: ok"); }
        else if (q("#brWarm")) { q("#brWarm").click(); await guided(); must(q("#wmGo"), "the end of the warm-up of " + t).click(); if (j.id in save().done) throw new Error("a warm-up gives a score: " + t); log.push(t + ", warm-up: ok"); } else begin();
        await (j ? PLAY[j.kind](j) : quiz()); log.push(`${t}: ${expect(t, 95)}`); await w(50);
        must(q("#rsNext"), "next button after " + t).click(); await w(5);
      }
      if (!save().finished || !(save().exams[G.stages.length - 1] >= 70) || !/Full administrator/.test(q("#rank").textContent) || localStorage.getItem("escalation-tip-moved") !== "1") throw new Error("the career did not finish");
      await go(); q("#dailyGo").click(); await PLAY.shift(); log.push("Daily shift: " + expect("Daily shift", 95));
      await pickJob(0, "[data-job]"); await w(3000); // leaving right after a shift must not bring its result back
      if (over()) throw new Error("the shift result came back over another job");
      await go("progress"); q("#readyGo").click(); q("#lab-parts").click(); q("#lab-parts-2").click(); if (qa("#cvL li").length) throw new Error("two of three tasks already give a CV line"); q("#lab-parts").click(); q("#lab-parts-2").click();
      qa("[data-lab]").forEach((x, k, all) => q(`#${all[k].id}`).click());
      if (qa("#cvL li").length < 30 || !/good base/.test(q("#ws").textContent) || Object.values(save().labs).some(v => v <= 0)) throw new Error("the checklist does not add up");
      q("[data-lab]").click(); if (save().labs.build >= 0) throw new Error("unticking was not saved");
      log.push("Real-world checklist: ok");
    },
    again: async () => { // every job a few more times, for the other random sets
      if (!sessionStorage.again) { sessionStorage.again = 1; localStorage.setItem(KEY, JSON.stringify({ ...save(), v: 1, stage: 4, finished: true, done: Object.fromEntries(jobs.map(j => [j.id, 70])) })); location.reload(); return "reload"; }
      for (const j of jobs.filter((x, k) => k % 4 === +window.PART)) { for (let n = 0; n < 12; n++) { await pickJob(G.stages.findIndex(s => s.jobs.includes(j)), `[data-job="${j.id}"]`); begin(); await PLAY[j.kind](j); expect(j.title + " again", 95); } log.push(j.title + ": 12 times"); }
    },
    // What went wrong: remembered, first on Home, and practised without a score, for every kind of job and every exam.
    wrong: async () => {
      const is = (x, what) => { if (!x) throw new Error("what went wrong: " + what); }, bad = id => (save().miss[id] || { k: [] }).k, two = j => j.kind === "ad" ? ["admin", "unlock"] : j.kind === "m365" ? ["snoop", "mailbox"] : [0, (j.items || j.cases || j.stories || j.pool || (j.scen && j.scen.flat()) || (j.groups && j.groups.flat()) || (j.kind === "shift" ? G.shiftTickets : G.dispatch.tickets)).length - 1];
      const todo = [...jobs.filter(j => j.kind !== "build").map(j => [j.id, j, two(j)]), ...G.stages.map((x, i) => ["exam" + i, null, [0, x.exam.length - 1]])].filter((x, k) => k % 2 === +window.PART);
      if (!sessionStorage.wrong) {
        sessionStorage.wrong = 1; localStorage.setItem(KEY, JSON.stringify({ v: 1, gen: 0, stage: 4, finished: true, done: Object.fromEntries(jobs.map(j => [j.id, 70])), exams: { 0: 80, 1: 80, 2: 80, 3: 80, 4: 80, 5: 80 }, xp: 1, stats: { tickets: 0, sla: 0 }, daily: {}, labs: {}, cur: null, miss: Object.fromEntries(todo.map(([id, , k], n) => [id, { t: n + 1, k, v: 2 }])) })); location.reload(); return "reload";
      }
      is(home() && q("#hmRedo") && qa("#page [data-redo]").length === 3, "it's the first thing on Home after a restart");
      for (const [id, j] of todo.reverse()) {
        await go(); is(q("#page [data-redo]").dataset.redo === id, "the newest is on top: " + id); q("#hmRedo").click(); await w(20); is(/^Practice: /.test(title()) && !q("#brGo"), "it starts right away: " + id);
        await (j ? PLAY[j.kind](j) : quiz()); await w(20);
        if (j && j.stories) { is(bad(id).length === 1, "one whole talk at a time"); q("#rdNext").click(); await w(20); await PLAY.story(j); }
        is(/All done right/.test(q("#ws").textContent), `done right: ${id}, left ${bad(id)}, ${q("#ws").textContent.slice(0, 200)}`); is(!bad(id).length && !q(".res .big") && (!j || save().done[id] === 70), "gone from the list, without a score: " + id); log.push(id + ": practised");
      }
      await go(); is(!q("#hmRedo") && q("#hmGo"), "Home is normal again");
      if (+window.PART) return;
      // for real: one wrong answer in a round, and the same question is in the next one
      const start = async () => { await pickJob(0, '[data-job="parts"]'); begin(); await w(20); }, P = jobs.find(j => j.id === "parts"), it = () => P.items.find(x => x.q === q(".q").textContent);
      await start(); const first = it(); for (let n = 0; q(".q") && !over(); n++) { const x = it(); qa(".opt").find(o => (o.textContent === x.a[0]) === n > 0).click(); q("#qn").click(); await w(5); }
      is(bad("parts").length === 1 && q("#rsRedo") && /Play again starts a new round that begins with what you missed/.test(q("#ws").textContent), "the result says what happens with it");
      q("#rsRetry").click(); await w(20); is(it() === first && /went wrong last time/.test(q("#ws").textContent), "Play again starts with it");
      await pickJob(1, '[data-job="triage"]'); begin(); await w(20); await go(); is(q("#hmGo").textContent === "Continue" && (!q("#hmRedo") || (q("#hmGo").compareDocumentPosition(q("#hmRedo")) & 4)), "a paused job goes first");
      await tab("jobs"); q('#page [data-redo="parts"]').click(); await yes(); is(title() === "Practice: Know your parts" && /of 1$/.test(q(".qhead span").textContent), "only that question"); qa(".opt").find(o => o.textContent !== first.a[0]).click(); q("#qn").click(); is(/1 still to do again/.test(q("#ws").textContent), "wrong again: it stays"); log.push("a real mistake comes back");
    },
    monkey: async () => { // random clicks and typing everywhere: wrong answers must not break anything either
      localStorage.setItem(KEY, JSON.stringify({ ...save(), v: 1, stage: 4, finished: true }));
      if (!sessionStorage.again) { sessionStorage.again = 1; location.reload(); return "reload"; }
      const cmds = ["ls", "cat", "cat nope", "cd ..", "grep x", "find", "head", "wc", "check", "ping", "nslookup", "tracert", "netsh", "arp -a", "route", "curl", "systemctl", "systemctl restart x", "kill 1", "journalctl", "sed -i s/a/b/ x", "openssl", "certbot", "hint", "help", "submit x", "ls -la | grep x > y", "cat < nope", "sudo -i", "exit", "nano x", "sudo nano /etc/hosts", "rm -r *", "sort | uniq -c", "echo $(ls) \"", "sudo ufw enable", "sudo reboot", "find / -name *", "cd / && ls -R", "Get-Service", "Get-ADUser -Filter *", "Get-ADUser x", "Get-Service | Stop-Service", "Search-ADAccount -LockedOut -WhatIf | Unlock-ADAccount", "x | y", "Where-Object {", "Get-ChildItem D:\\\\Shares -Recurse | Remove-Item", "Import-Csv x", "ForEach-Object", "answer x", "Get-WinEvent"];
      for (const s of G.stages.keys()) for (const what of [...G.stages[s].jobs.map(j => `[data-job="${j.id}"]`), "#dailyGo"]) {
        if (q("#ask").open) q("#askN").click(); // a player has to answer first too
        if (what[0] === "#") { await go(); q(what).click(); await yes(); } else await pickJob(s, what);
        if (!title() || q("#ask").open) throw new Error("did not open: " + what);
        if (q("#brGo")) begin();
        for (let n = 0; n < 250; n++) {
          if (at() !== "work") break; // the All jobs button after a result
          if (q("#scT") && !q("#scT").readOnly && n % 7 === 0) q("#scT").value = ["", "{", "foreach ($x in 1..5) { $x", "while ($true) { $a += 1 }", "$a = 'x'; while ($true) { $a += $a }", "dir", "Get-ChildItem D:\\ -Recurse", "while ($true) { 1..50000 }", "while ($true) { 'x' * 1000000 }", "$null = 5", "'" + "a".repeat(40) + "!' -match '^(a+)+$'", ":a while ($true) { break a }", "function f { f }; f", "Get-ADUser -Filter * | Remove-Item", "throw 'x'", "1/0", "Invoke-Command -ComputerName NOPE { hostname }"][n / 7 % 10];
          if (q("#tIn")) send(cmds[Math.floor(Math.random() * cmds.length)]);
          const b = qa("#ws button:not([disabled])").filter(b => !b.closest("[inert]") || b.id === "shPause"); if (b.length) b[Math.floor(Math.random() * b.length)].click();
          await w(n % 5 ? 5 : 900);
        }
        log.push(what + " ok");
      }
    },
    // What you need stays on screen, and nothing is lost without a question. Once at phone size, once on a laptop.
    phone: async () => {
      const is = (x, what) => { if (!x) throw new Error(what); log.push(what + ": ok"); }, all = i => Object.fromEntries(G.stages.slice(0, i).flatMap(s => s.jobs).map((j, k) => [j.id, 70 + k]));
      if (!sessionStorage.again) { sessionStorage.again = 1; localStorage.setItem(KEY, JSON.stringify({ v: 1, gen: 0, stage: 2, done: all(3), exams: { 0: 90, 1: 80 }, xp: 1, stats: { tickets: 0, sla: 0 }, daily: {}, labs: {}, finished: false, cur: null })); location.reload(); return "reload"; }
      const tabs = q("#tabs").getBoundingClientRect(), phone = tabs.top > innerHeight / 2, foot = () => innerHeight, seen = e => { const r = must(e, "element to see").getBoundingClientRect(); return r.top >= -1 && r.top < foot() && r.bottom <= foot() + 1; };
      const stage = id => G.stages.findIndex(s => s.jobs.some(j => j.id === id)), open = async (id, lose) => { await pickJob(stage(id), `[data-job="${id}"]`, lose); if (!q("#ask").open && q("#brGo")) begin(); };
      is(phone === (window.MODE === "phone"), "the window has the right size");
      const map = i => q(`.st[data-st="${i}"]`).dispatchEvent(new MouseEvent("click", { bubbles: true }));
      q("#tipOk").click(); const tall = document.documentElement.scrollHeight; if (tall > Math.max(850, innerHeight)) throw new Error("Home is taller than a phone: " + tall); // a Pixel 9a shows about 850 is(document.documentElement.scrollWidth <= innerWidth, "nothing sticks out");
      map(4); await w(60); is(at() === "jobs" && q('details[data-s="4"]').open && /Locked\. Pass the .+ exam first/.test(q('details[data-s="4"]').textContent), "the map opens a stage in Jobs");
      scrollTo(0, 1e6); const lastRow = qa("#page summary").pop().getBoundingClientRect(); is(lastRow.bottom <= (phone ? tabs.top : innerHeight), "the tabs don't cover the last row");
      // the first job: every message and question is in view
      await open("build"); await w(30); const fits = (x, what) => { if (!seen(x)) throw new Error(what + " is out of sight"); };
      q('.part[data-id="power"]').click(); fits(q(".blog p"), "why it's the wrong part");
      for (const done = new Set(); done.size < G.buildParts.length;) { const p = G.buildParts.find(x => !done.has(x.id) && x.needs.every(n => done.has(n))); q(`.part[data-id="${p.id}"]`).click(); await hands(fits); if (p.id !== "power") fits(q(".blog p"), "the message about " + p.label); done.add(p.id); }
      fits(q(".benchfig"), "the picture of the fault"); fits(q(".choice h3.q"), "the fault question"); if (!seen(qa(".choice .opt").pop()) && q(".benchfig").getBoundingClientRect().top > 2) throw new Error("its last answer is out of sight, and there was room"); fits(q(".choice .opt"), "its first answer"); log.push("every message in the first job in view: ok");
      // repairs: every answer is in view, also of the lowest button on screen
      await open("bench"); await w(30); const bench = title(), job = q(".cs");
      await go(); map(1); await w(60); is(at() === "jobs" && !q("#ask").open, "looking at another stage"); q("#page .jb").click(); is(title() === bench && q(".cs") === job, "leaves the job alone"); await w(60);
      for (let m = 0; m < 3; m++) {
        for (let n = qa(".act[data-c]").length; n--;) { const a = q(`.act[data-c="${n}"]`); scrollBy(0, a.getBoundingClientRect().bottom - foot() + 2); a.click(); if (!seen(q(`.ans[data-k="c${n}"]`)) || q(`.act[data-c="${n}"]`).nextElementSibling !== q(`.ans[data-k="c${n}"]`)) throw new Error("answer out of sight, machine " + m); }
        fix(document, G.stages.flatMap(s => s.jobs).find(j => j.id === "bench").cases.find(c => c.title === q(".cs .note b").textContent)); if (!seen(q("#cn"))) throw new Error("next button out of sight"); if (m < 2) { q("#cn").click(); if (!seen(q(".cs .note b"))) throw new Error("new machine starts out of sight"); }
      }
      log.push("answers, next button and new machine in view: ok");
      // leaving
      await open("parts", false); is(q("#ask").open && at() === "jobs", "asks before a job is lost"); q("#askY").click(); is(q("#ask").open, "a double tap is not an answer"); q("#askN").click(); q("#page .jb").click(); is(title() === bench && q("#cn"), "staying keeps the job"); await w(60);
      await open("parts"); await w(30); is(title() && title() !== bench, "leaving opens the other job"); await open("bench", false); is(!q("#ask").open && title() === bench, "no question when nothing was done yet"); await w(60);
      // a failed quiz and exam
      const wrong = async () => { if (q("#exGo")) { await w(750); q("#exGo").click(); await w(20); } while (!over()) { const t = q("h3.q").textContent, o = qa(".opt"); (o.find(b => b.textContent !== QS.find(x => x.q === t && x.a.every(a => o.some(b => b.textContent === a))).a[0])).click(); if (!seen(q("#qn"))) throw new Error("Next is out of sight"); q("#qn").click(); await w(5); } };
      await open("parts"); await w(60); await wrong(); is(qa(".rev li").length === 8 && seen(q("#rsLesson")), "a failed quiz shows what to look at again"); q("#rsLesson").click(); is(q("#brGo") && qa(".lesson dt").length > 2, "and opens the lesson");
      await pickJob(2, "[data-exam]"); await w(60); await wrong(); const low = qa("#ws [data-job]").map(b => b.dataset.job); is(low.length >= 1 && low.length <= 4 && low.every(id => G.stages.slice(0, 3).some(s => s.jobs.some(j => j.id === id))) && /questions you missed come from there/.test(q("#ws").textContent), "a failed exam points to the lessons of the missed questions");
      // empty work
      await open("ad"); await w(60); q("#rqSub").click(); is(q("#ask").open && !over(), "asks before unfinished work is handed in"); q("#askN").click();
      for (const id of ["ad", "m365"]) { // the request, the last action and the details of the user you tap are all in view
        await open(id); await w(60); const rq = q(".rq"), clear = e => seen(e) && (!phone || e.getBoundingClientRect().top >= rq.getBoundingClientRect().bottom - 1), users = () => qa(id === "ad" ? ".ubtn" : "[data-u]");
        for (let n = 0; n < users().length; n++) { users()[n].click(); if (!seen(q(".rqt")) || !clear(q(".addet h3"))) throw new Error("user details out of sight in " + id); }
        const last = qa(".addet button").pop(); last.scrollIntoView({ block: "center" }); if (!seen(q(".rqt")) || !seen(q(".rqs"))) throw new Error("the request scrolls away in " + id);
        q("#rqDec").click(); q("#rqDec").click(); if (!q(".rqn .declined")) { is(/^Not right/.test(q(".rqs").textContent), "a double tap counts as one: " + id); await w(450); q("#rqDec").click(); q("#rqDec").click(); } is(qa(".rqn .declined").length === 1 && q('.rqn [aria-pressed="true"]').textContent === "2" && seen(users()[0]), "a double tap declines one request, and the next one starts at the users: " + id);
        await w(450); q('[data-rq="0"]').click(); q("#rqOpen").click(); is(!q(".rqn .declined") && q("#rqDone"), "a request can be reopened: " + id);
        for (let n = 0; n < 12 && q("#rqDec"); n++) { await w(450); q("#rqDec").click(); } q("#rqOpen").click(); is(qa(".rqn .declined").length === 6, "a double tap on the last one doesn't reopen it: " + id);
        document.documentElement.dataset.theme = "dark"; const c = getComputedStyle(q("#rqOpen")), lum = s => s.match(/\d+/g).slice(0, 3).reduce((a, x) => a + +x, 0); is(Math.abs(lum(c.color) - lum(c.backgroundColor)) > 400, "its buttons can be read in the dark: " + id); delete document.documentElement.dataset.theme;
      }
      await open("ad"); await w(60); q("#rqSub").click(); await yes(); is(over() && qa(".rev li").length === 6 && /of 6 requests/.test(q(".res").parentNode.textContent), "every request is explained");
      // live shift: the desk comes into view, a new ticket doesn't move it
      await open("shift"); await w(50); scrollTo(0, 0); qa(".qt")[1].click(); is(seen(q(".pill[data-p=P4]")), "a tapped ticket shows its desk"); q(".pill[data-p=P2]").click(); const a = q(".act[data-c]"); a.scrollIntoView({ block: "center" }); const y = a.getBoundingClientRect().top; for (let n = 0; n < 60 && qa(".qt").length < 3; n++) await w(1000); is(qa(".qt").length === 3 && Math.abs(a.getBoundingClientRect().top - y) < 2, "a new ticket doesn't move the desk");
      const t = q("#shClock").textContent; await open("parts", false); await w(5000); is(q("#shClock").textContent === t, "the clock waits for the question"); await yes(); await w(60);
      await go("progress"); is(document.documentElement.scrollWidth <= innerWidth && q(".stats"), "the progress screen");
      q("#readyGo").click(); is(qa("details.labs[open]").length === 1 && qa("details.labs").length === 6, "one stage of the checklist is open");
      const L = [...GAME.lessons.parts.know, ...GAME.lessons.parts.also || []].join(" ").toLowerCase(); for (const x of ["without power", "before windows", "hazardous", "hdmi", "80 plus", "wrist strap", "pcie", "raid 1", "eps", "mini-itx", "so-dimm", "notch", "coin cell", "slows itself", "head cleaning", "upside down", "windows + p", "digitizer", "oled", "802.11ax", "usb-c", "modular", "rj45", "moving parts"]) is(L.includes(x), "the lesson teaches: " + x);
      await open("parts"); await w(60); const missed = []; for (let n = 0; n < 8; n++) { missed.push(q(".q").textContent); const it = GAME.stages[0].jobs.find(j => j.id === "parts").items.find(i => i.q === q(".q").textContent); qa(".opt").find(o => o.textContent !== it.a[0]).click(); q("#qn").click(); }
      q("#rsRetry").click(); const back = []; for (let n = 0; n < 8; n++) { back.push(q(".q").textContent); q(".opt").click(); q("#qn").click(); } is(back.every(x => missed.includes(x)), "missed questions come back first");
    },
    laptop: () => MODES.phone(),
    // Web pages: other good repairs pass, wrong ones don't, and what the player types can't do anything outside its frame. Typing survives a reload.
    web: async () => {
      if (!sessionStorage.on) { sessionStorage.on = 1; localStorage.setItem(KEY, JSON.stringify({ v: 1, gen: 0, stage: 2, done: Object.fromEntries(G.stages.slice(0, 2).flatMap(x => x.jobs).map(j => [j.id, 90])), exams: { 0: 90, 1: 90, 2: 40 }, xp: 1, stats: { tickets: 0, sla: 0 }, daily: {}, labs: {}, finished: false, cur: null })); location.reload(); return "reload"; }
      await tab("jobs"); if (!q('[data-exam="2"]:not([disabled])')) throw new Error("an exam somebody already tried is closed again"); await go();
      const W = CODE.web.flat(), T = n => W.find(t => t.title === n), R = (n, ...p) => { let s = T(n).start; for (let i = 0; i < p.length; i += 2) { if (!s.includes(p[i])) throw new Error("not in the page: " + p[i]); s = s.replace(p[i], () => p[i + 1]); } return s; };
      if (sessionStorage.again) { await openJob0("web"); const e = await toEditor(); if (e.value !== sessionStorage.again) throw new Error("typing is gone after a reload"); log.push("typing survives a reload: ok"); return; }
      const one = "Your first change", big = "The heading doesn't stop", row = "A row in the table", pic = "The picture and the colours are gone", link = "A link that goes nowhere", warn = "The warning nobody sees", form = "A form that's hard to use";
      const good = [[one, R(one, "there's coffee.</p>", "there's tea.</p>\n<p>See you there</p>")], [one, R(one, "there's coffee.</p>", "there is TEA!</p><p>See you there.</p>")], [pic, R(pic, "css/styles.css", "./css/style.css", "img/team.jpg", "/img/Team.jpg")], [warn, R(warn, "background-color #b00020", "background-color: #b00020", "warnning", "warning", "padding: 12px;\n}", "padding: 12px;\n}\n@media (max-width: 900px) { h1 { color: red; } }")], [big, R(big, "<h1>Canteen\n<p>", "<h1>\n Canteen </h1><p>")], [big, R(big, "<h1>Canteen\n<p>", "<h1>Canteen</h1>\n<p>", "</li>", "", "</li>", "")], [row, R(row, "</table>", "<tr><td>Saturday<td>10:00 to 14:00\n</table>")], [row, R(row, "</table>", "<TR><TD>Saturday</TD><TD>10.00 - 14.00</TD></TR></table>")],
        [pic, R(pic, "css/styles.css", "css/style.css", "img/team.jpg", "img/Team.jpg", 'alt="Four colleagues"', 'alt="Our team"')], [link, R(link, 'src="logo.png"', "alt='The logo of Contoso' src='logo.png'", '"intranet/leav"', '"https://intranet.contoso.com/leave/" target="_blank"')],
        [warn, R(warn, "background-color #b00020", "background: rgb(176,0,32)", "warnning", "warning big", "color: white", "color:#FFF")], [warn, R(warn, "background-color #b00020;", "background-color: #b00020;", ".warning", ".warnning")], [form, R(form, 'id="email"', 'id="mail"', '"text"', '"email"')], [form, '<form><label>E-mail <input name="email" type="email"></label><button>Sign up</button></form><h1>Newsletter</h1>']];
      const wrong = [[one, R(one, "coffee", "tea")], [one, R(one, "there's coffee.</p>", "there's tea.<p>See you there")], [one, R(one, "</p>", "</p><p>See you there<p>")], [one, R(one, "coffee.", "tea. See you there")], [one, R(one, "</p>", "</p><p>See you there</p>")], [big, R(big, "<h1>Canteen", "<h1></h1>Canteen")], [big, R(big, "<h1>Canteen", "Canteen")], [big, R(big, "<h1>Canteen\n", "<h1>Canteen</h1>\n", "<p>Tell us about allergies.</p>", "")], [row, R(row, "</table>", "</table><p>Saturday 10:00 to 14:00</p>")], [row, R(row, "</table>", "<tr><td>Saturday 10:00 to 14:00</td></tr></table>")], [row, R(row, "Weekdays", "Saturday", "8:00 to 17:00", "10:00 to 14:00")],
        [pic, R(pic, "css/styles.css", "css/style.css", "img/team.jpg", "img/team.JPG")], [link, R(link, 'src="logo.png"', 'src="logo.png" alt=""', "intranet/leav", "https://intranet.contoso.com/leave")], [link, R(link, 'src="logo.png"', 'src="logo.png" alt="Contoso"', "intranet/leav", "intranet.contoso.com/leave")],
        [warn, R(warn, "background-color #b00020", "background-color: #b00020")], [warn, R(warn, "background-color #b00020", "background-color: #b00020", ".warning", "p")], [warn, R(warn, "background-color #b00020", "background-color: #b00020", "warnning", "warning", "white", "yellow")], [warn, R(warn, "background-color #b00020", "background-color: #b00020", "warnning", "warning", "padding: 12px", "display: none")], [form, R(form, '"text"', '"email"')], [form, R(form, 'for="mail"', 'for="email"')]];
      for (const t of W) if (t.type === "edit") { const m = await CODE.look(t, t.good); if (m) throw new Error(`${t.title}: the good page is refused: ${m}`); if (!await CODE.look(t, t.start)) throw new Error(t.title + ": right from the start"); if (!CODE.html(t.start) && !t.files && !/form|row in|first/.test(t.title)) throw new Error("no line for the fault in " + t.title); }
      for (const [n, s] of good) { const m = await CODE.look(T(n), s); if (m) throw new Error(`a good page is refused (${n}): ${m}\n${s}`); } for (const [n, s] of wrong) if (!await CODE.look(T(n), s)) throw new Error(`a wrong page is accepted (${n})\n${s}`);
      log.push(`${good.length} other good pages pass, ${wrong.length} wrong pages don't: ok`);
      window.HURT = 0; const evil = '<script>top.HURT=1</script><img src=x onerror="top.HURT=1"><svg onload="top.HURT=1"></svg><a href="javascript:top.HURT=1" id=a>x</a><iframe srcdoc="<script>top.HURT=1</script>"></iframe><meta http-equiv="refresh" content="0;url=https://example.com"><base href="https://example.com"><form action="https://example.com"><button id=b>go</button></form><style>@import url(https://example.com/x.css)</style><div><template shadowrootmode="open"><a href="https://example.com/y">z</a></template></div>';
      await openJob0("web"); const ta = await toEditor(); ta.value = evil; ta.dispatchEvent(new Event("input")); await w(900); const d = q(".cdfr").contentDocument; d.querySelector("#a").click(); d.querySelector("#b").click(); await w(300); if (window.HURT || !q(".cdfr").contentDocument || q(".cdfr").contentDocument.querySelector("script,iframe,base,template,[href],[onerror],[action]") || [...q(".cdfr").contentDocument.querySelectorAll("*")].some(x => x.shadowRoot) || performance.getEntriesByType("resource").some(r => /example/.test(r.name))) throw new Error("a page can do something outside its frame"); log.push("a page can't do anything outside its frame: ok");
      ta.value = T(big).start + "<!-- mine -->"; const mine = {}; for (const t of W) if (t.type === "edit") mine["web/" + t.title] = ta.value; localStorage.setItem("escalation-drafts", JSON.stringify(mine)); sessionStorage.again = ta.value; location.reload(); return "reload";
    },
    // The first job in 3D and as a drawing: the same choices, the same score, and switching loses nothing.
    view: async () => {
      const is = (x, what) => { if (!x) throw new Error(what); log.push(what + ": ok"); }, until = async (f, what) => { for (let n = 0; !f(); n++) { if (n > 400) throw new Error("waited too long for: " + what); await w(50); } };
      const now = () => q(".vsw .sel").dataset.view, to = async v => { q(`[data-view="${v}"]`).click(); await until(() => now() === v, v); }, dead = () => over() ? +q(".res .big").textContent : null, scores = [];
      for (const v of ["3d", "2d"]) {
        await pickJob(0, '[data-job="build"]'); await w(50); begin(); if (v === "3d") { q('[data-view="2d"]').click(); await w(5000); is(now() === "2d", "choosing the drawing while 3D loads is respected"); } await w(50); await to(v); is(!!q(".benchfig canvas") === (v === "3d") && !!q(".benchfig svg") === (v === "2d"), v + " is on screen, and only that");
        q('.part[data-id="gpu"]').click(); is(qa(".blog .bad").length === 1, "a part that can't go in yet says why");
        for (const p of ["cpu", "ram"]) q(`.part[data-id="${p}"]`).disabled || (q(`.part[data-id="${p}"]`).click(), q("#bdPut") && q("#bdPut").click(), is(p === "ram" || /doesn't drop in/.test(q(".blog .bad").textContent), "the CPU doesn't go in the wrong way"), p === "cpu" && (is(/Gold corner of the CPU/.test(q(".choice .turnnow").textContent), "the position is there in words"), await hands(), is(document.activeElement.matches(".tray"), "the keyboard is back at the tray")));
        // the memory is in your hand: one slot chosen, then the other view
        qa(".pin").find(p => /^Slot 2/.test(p.getAttribute("aria-label"))).click(); await to(v === "3d" ? "2d" : "3d");
        is(qa(".pin").length === 4 && qa(".pin[disabled]").length === 1 && qa(".part.in").length === 1, "switching keeps the slot and the parts"); await to(v); await hands();
        const done = new Set(["cpu", "ram"]);
        while (done.size < G.buildParts.length) { const p = G.buildParts.find(x => !done.has(x.id) && x.needs.every(n => done.has(n))); q(`.part[data-id="${p.id}"]`).click(); await hands(); done.add(p.id); await w(300); }
        is(now() === v && !q(".pin"), "built in " + v); await w(3000); await quiz(); scores.push(dead()); is(!q(".benchfig"), "nothing is left behind");
      }
      is(scores[0] === 88 && scores[1] === 88, "two mistakes give the same score in both: " + scores);
    },
    reset: async () => { // that save arrives while a job is already open behind the main screen
      q("#hmGo").click(); const t = title(); q("#brGo").click(); q("#back").click(); await w(1000);
      await tab("progress"); const none = q("#page").textContent.includes(`0 of ${jobs.length + G.stages.length} steps`); await tab("home"); if (!none || q("#page .note b").textContent !== t || !/halfway/.test(q("#page .note").textContent)) throw new Error("the open job got mixed up: " + q("#page .note").textContent);
      q("#hmGo").click(); if (home() || title() !== t) throw new Error("can't go back to the open job"); log.push("the open job survives a save from elsewhere");
    },
    // The welcome page, a second device, the cloud and what it says. No score may get lost on the way.
    sync: async () => {
      const is = (x, what) => { if (!x) throw new Error(what); log.push(what + ": ok"); }, st = () => q("#cloud").dataset.st, until = async (f, what) => { for (let n = 0; !f(); n++) { if (n > 200) throw new Error("waited too long for: " + what); await w(50); } };
      const s = o => ({ v: 1, gen: 0, stage: 0, done: {}, exams: {}, xp: 0, stats: { tickets: 0, sla: 0 }, daily: {}, labs: {}, finished: false, cur: null, ...o }), C = "ABCDEFGHJK23", srv = o => localStorage.setItem("srv-" + C, JSON.stringify({ state: s(o) })), srvNow = () => JSON.parse(localStorage.getItem("srv-" + (localStorage.getItem("escalation-sync-code") || C))).state;
      const step = +(sessionStorage.step || 0); sessionStorage.step = step + 1; log.push(...JSON.parse(sessionStorage.log || "[]")); addEventListener("pagehide", () => { sessionStorage.log = JSON.stringify(log); });
      const again = async (o, tips = 1) => { localStorage.clear(); if (o) localStorage.setItem(KEY, JSON.stringify(s(o))); if (tips) for (const k of ["moved", "offer"]) localStorage.setItem("escalation-tip-" + k, "1"); }, reload = () => { location.reload(); return "reload"; };
      const type = async c => { q("#syCode").value = c; q("#syCode").dispatchEvent(new Event("input")); q("#syGo").click(); await until(() => !q("#syGo") || q("#syGo").textContent === "Connect", "an answer about the code"); };
      if (step === 0) { // a second device: the code before the first job. This one was reset once, the other never
        is(at() === "welcome" && q("#wlCode"), "the welcome page asks for another device"); srv({ stage: 2, done: { build: 90, parts: 80 }, exams: { 0: 88, 1: 77 }, xp: 500 });
        q("#wlCode").click(); await w(60); is(at() === "sync" && document.activeElement.id === "syCode", "you can type the code right away"); history.back(); await w(60); is(at() === "welcome", "back returns to the welcome page"); q("#wlCode").click();
        await type("ABC"); is(/12 letters/.test(q("#syErr").textContent) && document.activeElement.id === "syCode" && q("#syCode").value === "ABC", "a wrong code can be corrected"); await type("ABCDEFGHJK99"); is(/No save found/.test(q("#syErr").textContent), "an unknown code"); window.NET = false; await type(C); is(/No connection/.test(q("#syErr").textContent), "no connection"); window.NET = true;
        await type("abcd-efgh jk23"); is(/stage 3, 2 jobs and 2 exams/.test(q("#page").textContent) && save().done.build === 90, "the progress is here"); q("#syCont").click(); await w(60); is(home() && !q("#tipOk") && !q("#ofGo") && history.state.d === 0, "Continue goes to Home"); await until(() => st() === "ok", "synced");
        await again({ gen: 2 }); srv({ stage: 2, done: { build: 90 }, exams: { 0: 88, 1: 77 }, xp: 500 }); return reload();
      }
      if (step === 1) { // reset here, never reset there: the higher counter used to win and wipe the other one
        is(home() && !q("#wlGo"), "no welcome page after a reset"); q("#cloud").click(); q("#syHave").click(); await type(C); await until(() => st() === "ok", "synced"); is(save().done.build === 90 && srvNow().done.build === 90, "an empty device doesn't wipe the other save");
        // the same with a job on the other device that isn't in the cloud yet: it may not see our counter as a reset
        await again({ gen: 1, done: { build: 61 }, xp: 61, cur: { t: "job", id: "bench" } }); srv({ done: { parts: 80 }, xp: 80 }); return reload();
      }
      if (step === 2) {
        q("#cloud").click(); q("#syHave").click(); await type(C); q("#syBoth").click(); await until(() => st() === "ok", "synced"); is(save().cur.id === "bench", "the job you were at stays"); const cloud = localStorage.getItem("srv-" + C);
        await again({ done: { parts: 80, triage: 88 }, xp: 168 }); localStorage.setItem("srv-" + C, cloud); localStorage.setItem("escalation-sync-code", C); return reload();
      }
      if (step === 3) {
        await until(() => st() === "ok", "synced"); for (const x of [save(), srvNow()]) if (x.done.triage !== 88 || x.done.build !== 61 || x.done.parts !== 80) throw new Error("the other device lost a job: " + JSON.stringify(x)); log.push("a device that was reset once doesn't wipe a job the other didn't sync yet: ok");
        for (const [b, t] of [[["GET", 500], /answered 500/], [["GET", 200], /can't read/], [["PUT", 503], /answered 503/]]) { window.BAD = b; localStorage.setItem("srv-" + C, JSON.stringify({ state: s({ done: { parts: 5 }, xp: 5 }) })); if (at() !== "sync") q("#cloud").click(); q("#syNow").click(); await until(() => st() === "err", "an error"); is(t.test(q("#page").textContent) && save().done.triage === 88, "a server that fails: " + b); window.BAD = null; q("#syNow").click(); await until(() => st() === "ok", "synced"); }
        localStorage.setItem("srv-" + C, JSON.stringify({ state: s({ done: { parts: "x", build: 99 } }) })); q("#syNow").click(); await w(200); is(save().done.parts === 80 && save().done.build === 99, "a damaged score doesn't count");
        // turned off, or another code, while a slow answer is on its way
        localStorage.slow = 1500; localStorage.setItem("srv-" + C, JSON.stringify({ state: s({ done: { bench: 77 }, xp: 77 }) })); q("#syNow").click(); await w(100); q("#syOff").click(); await yes(); is(document.activeElement.id === "syOn", "the keyboard goes to Turn on"); q("#syOn").click(); is(q(".sycode") && document.activeElement.id === "syCopy", "turning on works while an old request runs"); await w(9000); is(st() === "ok" && localStorage.getItem("escalation-sync-code") !== C && !save().done.bench && !srvNow().done.bench, "an answer for the old code doesn't count");
        q("#syOff").click(); await yes(); q("#syHave").click(); q("#syCode").value = C; q("#syGo").click(); await w(100); q("#syX").click(); q("#syOn").click(); const mine = localStorage.getItem("escalation-sync-code"); await w(9000); is(localStorage.getItem("escalation-sync-code") === mine && !q("#syBoth"), "Cancel stops looking up a code");
        await again({ cur: { t: "job", id: "build" } }, 0); return reload();
      }
      if (step === 4) { is(home(), "no welcome page when the first job was opened before"); await again(null); localStorage.setItem("escalation-sync-code", C); return reload(); }
      if (step === 5) { is(home(), "no welcome page with a sync code"); await again({ gen: 3, done: { build: 61, bench: 75 }, xp: 136, cur: { t: "job", id: "parts" } }); srv({ stage: 1, done: { build: 90, parts: 70 }, exams: { 0: 88 }, xp: 500 }); return reload();
      }
      if (step === 6) { // both have progress
        q("#cloud").click(); q("#syHave").click(); await type(C); is(q("#syBoth") && /stage 1, 2 jobs/.test(q("#page").textContent) && /stage 2, 2 jobs/.test(q("#page").textContent) && save().done.build === 61 && !localStorage.getItem("escalation-sync-code"), "asks before anything changes"); q("#syX").click(); is(q("#syHave") && save().done.build === 61, "cancel changes nothing");
        q("#syHave").click(); await type(C); q("#syBoth").click(); await until(() => st() === "ok", "synced"); for (const x of [save(), srvNow()]) if (x.done.build !== 90 || x.done.bench !== 75 || x.done.parts !== 70 || x.exams[0] !== 88 || x.stage !== 1) throw new Error("lost a score: " + JSON.stringify(x)); log.push("the best of both, here and in the cloud: ok");
        q("#syOff").click(); await yes(); is(!localStorage.getItem("escalation-sync-code") && st() === "off" && save().done.build === 90, "turning off keeps the progress");
        for (const bad of [["GET", 500], ["PUT", 503]]) { // chose to keep both, and the first try fails while the other device is reset
          srv({ done: { gear: 77 }, xp: 77 }); q("#syHave").click(); await type(C); const now = { ...srvNow(), gen: 9, done: {}, exams: {}, xp: 0 }; window.BAD = bad; q("#syBoth").click(); localStorage.setItem("srv-" + C, JSON.stringify({ state: now })); await until(() => st() === "err", "an error");
          is(localStorage.getItem("escalation-sync-keep") === C, "remembers to keep both"); window.BAD = null; q("#syNow").click(); await until(() => st() === "ok", "synced"); for (const x of [save(), srvNow()]) if (x.done.gear !== 77 || x.done.build !== 90) throw new Error("keep both lost a job after " + bad + ": " + JSON.stringify(x)); is(!localStorage.getItem("escalation-sync-keep"), "and only once"); q("#syOff").click(); await yes();
        }
        srv({ done: { parts: 65 }, xp: 65 }); q("#syHave").click(); await type(C); q("#syTheirs").click(); is(q("#ask").open && /lose/.test(q("#ask").textContent), "replacing asks once more"); await yes(); await until(() => st() === "ok", "synced"); is(!save().done.build && save().done.parts === 65 && srvNow().done.parts === 65 && save().cur.id === "parts", "only the other save");
        await again({ done: { build: 70 }, xp: 70 }, 0); localStorage.setItem("escalation-tip-moved", "1"); return reload();
      }
      if (step === 7) { // turning it on, and what the cloud shows
        is(st() === "off" && /off/.test(q("#cloud").getAttribute("aria-label")) && q("#ofGo"), "sync is offered after the first job"); q("#ofNo").click(); is(!q("#ofGo"), "once"); q("#cloud").click(); q("#syOn").click(); await until(() => st() === "ok", "synced"); is(srvNow().done.build === 70 && q(".sycode"), "turned on"); await w(1200); is(document.activeElement.id === "syCopy", "the keyboard stays where it was");
        localStorage.slow = 3000; q("#syNow").click(); await w(300); is(st() === "ok", "a short sync doesn't flicker"); await w(1500); is(st() === "busy", "a long one shows"); await until(() => st() === "ok", "done"); localStorage.slow = 20; window.NET = false; q("#syNow").click(); await until(() => st() === "err", "failed"); is(/safe on this PC/.test(q("#page").textContent), "a failure says your progress is safe"); q("#back").click(); await w(60); is(st() === "err" && /didn't work/.test(q("#cloud").title), "and shows on every tab"); window.NET = true; dispatchEvent(new Event("online")); await until(() => st() === "ok", "synced again");
        const c = localStorage.getItem("escalation-sync-code"); await tab("home"); q("#hmGo").click(); q("#brGo").click(); const now = q(".eng").firstElementChild; localStorage.setItem("srv-" + c, JSON.stringify({ state: s({ done: { build: 99 }, xp: 99 }) })); dispatchEvent(new Event("online")); await w(200); is(save().done.build === 99 && q(".eng").firstElementChild === now, "a sync during a job leaves the job alone");
        return;
      }
    },
    wait: async () => { // Claude, a browser that never saw the game: the save is only in the account
      if (at() !== "wait" || q("#wlGo")) throw new Error("the welcome page shows before the account is checked"); await w(1000);
      if (!home() || !q("#page").textContent.includes(`Pass ${G.stages[0].jobs.length - 1} more jobs`)) throw new Error("the account save did not come in"); log.push("someone who plays elsewhere doesn't get the welcome page");
    },
    account: async () => {
      await w(1000); const s = save(), c = window.CLOUD;
      for (const [n, x] of [["browser", s], ["account", c]]) if (x.done.parts !== 90 || x.done.bench !== 80 || x.daily["2026-12-20"] !== 88) throw new Error(`${n} save lost scores: ${JSON.stringify(x.done)} ${JSON.stringify(x.daily)}`);
      log.push("both saves hold every best score");
      for (const x of [s, c]) if (["parts", "gear", "bench"].map(id => x.miss[id].k.join()).join("/") !== "/1/1") throw new Error("the last round of what went wrong doesn't count: " + JSON.stringify(x.miss)); log.push("what went wrong: the last round counts");
    }
  };
  let bad = "";
  try { await w(50); if (await MODES[window.MODE]() === "reload") return; } catch (e) { bad = `${e.message} (on "${at()}", "${q("#ttl").textContent}")`; }
  const pre = document.createElement("pre"); pre.id = "bot";
  pre.textContent = (bad || errs.length ? "FAIL\n" : "PASS\n") + log.join("\n") + (bad ? "\nSTOPPED: " + bad : "") + (errs.length ? "\nERRORS:\n" + [...new Set(errs)].join("\n") : "");
  document.body.append(pre);
});
}
