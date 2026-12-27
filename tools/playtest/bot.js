// Runs inside a copy of the game (see run.mjs). It only clicks and types, like a player would.
{
const errs = [], log = [];
addEventListener("error", e => errs.push(`${e.message} @${(e.filename || "").split("/").pop()}:${e.lineno} ${(e.error && e.error.stack || "").split("\n").slice(1, 4).join(" <")}`));
addEventListener("unhandledrejection", e => errs.push("promise: " + (e.reason && e.reason.message)));
const KEY = "escalation-save-v1", save = () => JSON.parse(localStorage.getItem(KEY));
const w = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
const must = (x, what) => { if (!x) throw new Error("not found: " + what); return x; };
const btn = (sel, t) => must(qa(sel).find(b => b.textContent.trim() === t.trim()), `${sel} "${t}"`);
const over = () => !!q(".res .big");

if (window.MODE === "account" || window.MODE === "reset") { // the Claude artifact: another browser saved different progress to the account
  const s = o => ({ v: 1, gen: 0, stage: 0, done: {}, exams: {}, xp: 0, stats: { tickets: 0, sla: 0 }, finished: false, cur: null, ...o });
  localStorage.setItem(KEY, JSON.stringify(s({ done: { parts: 90 }, xp: 90 })));
  window.CLOUD = s({ done: { bench: 80 }, xp: 80, daily: { "2026-12-20": 88 } });
  if (window.MODE === "reset") window.CLOUD = s({ gen: 1, done: { [window.MODE]: 1 } }); // progress was reset in another browser
  window.claude = { use: async n => n === "user" ? { id: async () => "u1" } : { doc: () => ({ get: async () => (await w(400), { exists: true, data: () => ({ state: window.CLOUD }) }), set: async v => { window.CLOUD = v.state; } }) } };
}

addEventListener("load", async () => {
  const G = window.GAME, jobs = G.stages.flatMap(s => s.jobs), byTitle = Object.fromEntries(jobs.map(j => [j.title, j]));
  const QS = [...G.stages.flatMap(s => [...s.exam, ...s.jobs.filter(j => j.kind === "quiz").flatMap(j => j.items)]), ...G.buildAfter.flatMap(s => s.qs)];
  const quiz = async () => { while (!over()) { const t = must(q("h3.q"), "question").textContent, o = qa(".opt").map(b => b.textContent); btn(".opt", must(QS.find(x => x.q === t && x.a.every(a => o.includes(a))), "answer to " + t).a[0]).click(); q("#qn").click(); await w(5); } };
  const fix = (root, c) => { const f = c.fixes.find(f => f.ok); (f.needs || []).forEach(n => root.querySelector(`.act[data-c="${n}"]`).click()); root.querySelector(`.act[data-f="${c.fixes.indexOf(f)}"]`).click(); };
  const send = c => { must(q("#tIn"), "prompt").value = c; q("#tForm").requestSubmit(); return q("#tOut").lastChild.textContent; };
  const NET = { dhcp: "ipconfig /renew", dns: 'netsh interface ip set dns "Ethernet" static 10.0.0.53', mask: 'netsh interface ip set address "Ethernet" static 192.168.10.130 255.255.255.0 192.168.10.1', gw: 'netsh interface ip set address "Ethernet" static 192.168.20.45 255.255.255.0 192.168.20.1', proxy: "netsh winhttp reset proxy", dup: 'netsh interface ip set address "Ethernet" dhcp' };
  const SRV = {
    web01: ["truncate -s 0 /var/log/app/debug.log", "systemctl restart nginx"], web02: ["kill 4120", "systemctl start nginx"],
    app01: ["chown root:billing /etc/billing/config.yml", "chmod 640 /etc/billing/config.yml", "systemctl restart billing"], app02: ["systemctl restart worker", "systemctl start reports"],
    web03: ["certbot renew", "systemctl reload nginx", "systemctl enable --now certbot.timer"], web04: ["sed -i 's/sever_name/server_name/' /etc/nginx/sites-enabled/intranet", "nginx -t", "systemctl restart nginx"]
  };
  const PSL = {
    "Monday morning lockouts": ["Search-ADAccount -LockedOut | Unlock-ADAccount"],
    "Accounts nobody uses": ['Search-ADAccount -AccountInactive -TimeSpan 90 -UsersOnly | Where-Object SamAccountName -notlike "svc-*" | Disable-ADAccount'],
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
        if (j.mode === "linux") {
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
        const p = q(".note .tag").textContent, train = /good for training/.test(q(".note").textContent), hi = p === "P1" || p === "P2";
        const v = b => { const s = b.querySelectorAll(".pips.need i.f").length; return (hi ? (s === 3 ? 60 : s === 2 ? 30 : 0) : train ? (s <= 2 ? 70 : 45) : (s >= 2 ? 60 : 40)) + Math.max(0, 40 - 15 * b.querySelectorAll(".load i").length); };
        qa(".tech").sort((a, b) => v(b) - v(a))[0].click(); await w(5);
      }
    },
    story: async j => { while (!over()) { const n = must((j.stories || [j.items]).flat().find(x => x.s === q(".note p").textContent), "story step"); btn(".opt", n.c.reduce((a, b) => b.p > a.p ? b : a).t).click(); q("#stN").click(); await w(5); } },
    write: async j => { while (!over()) { q("#wrT").value = must(j.items.find(x => x.title === q(".note b").textContent), "writing task").model; q("#wrGo").click(); q("#wrN").click(); await w(5); } },
    portal: async j => {
      while (!over()) {
        const t = must(j.items.find(x => x.title === q(".qhead span").textContent), "assignment");
        for (const [k, v] of Object.entries(t.fix)) btn(`[data-k="${k}"]`, v).click();
        qa("[data-t]").forEach(b => b.click()); if (qa(".polog div").length !== t.tests.length) throw new Error("tests did not run: " + t.title);
        q("#poGo").click(); must(q("#poN"), "solved: " + t.title).click(); await w(5);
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
  // The map shows a stage, the list opens the job. On a phone that list is the bottom sheet. The game may ask first when a job is still open.
  const yes = async () => { if (q("#ask").open) { await w(450); q("#askY").click(); } };
  const pickJob = async (st, sel, lose = true) => {
    q(`.st[data-st="${st}"]`).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    must(q((q("#sheet").open ? "#sheet " : "#side ") + sel), sel).click();
    if (lose) await yes();
  };
  const begin = () => { const b = q("#brGo"); if (b) { if (qa(".lesson dt").length < 3) throw new Error("thin lesson"); b.click(); } };
  const expect = (what, min) => { const s = +q(".res .big").textContent; if (s < min) throw new Error(`${what}: scored ${s}, expected ${min} or more with the right answers`); return s; };

  const home = () => !q("#home").hidden && q("#ws").hidden, go = async () => { if (!home()) { q("#jbHome").click(); await w(20); } if (!home()) throw new Error("no main screen"); };
  const MODES = {
    home: async () => { // the main screen: start, back gesture, a job that stays open, a clock that stands still
      const is = (x, what) => { if (!x) throw new Error("main screen: " + what); log.push(what + ": ok"); };
      const set = async o => { localStorage.setItem(KEY, JSON.stringify({ v: 1, gen: 0, stage: 0, done: {}, exams: {}, xp: 0, stats: { tickets: 0, sla: 0 }, daily: {}, labs: {}, finished: false, cur: null, ...o })); location.reload(); return "reload"; };
      const step = +(sessionStorage.step || 0); sessionStorage.step = step + 1; log.push(...JSON.parse(sessionStorage.log || "[]")); addEventListener("pagehide", () => { sessionStorage.log = JSON.stringify(log); });
      const J = G.stages[0].jobs, all = i => Object.fromEntries(G.stages.slice(0, i).flatMap(s => s.jobs).map(j => [j.id, 95]));
      if (step === 0) {
        is(home() && /Your career starts here/.test(q("#home").textContent) && q("#hmGo").textContent === "Start", "a new player starts on the main screen");
        q("#hmGo").click(); is(!home() && q(".wsh h2").textContent === J[0].title, "Start opens the first job");
        q("#brGo").click(); const node = q(".eng").firstElementChild; history.back(); await w(60); is(home(), "back goes to the main screen");
        q("#hmGo").click(); is(!home() && q(".eng").firstElementChild === node, "the open job is still there");
        q("#jbHome").click(); await w(60); q("#jbOpen").click(); await w(20); history.back(); await w(60); is(home() && !q("#sheet").open, "back closes the job list on the main screen");
        q("#jbOpen").click(); await w(20); q(`#sheet [data-job="${J[1].id}"]`).click(); await w(60); is(!home() && !q("#sheet").open && q(".wsh h2").textContent === J[1].title, "a job picked from the list opens");
        q("#jbOpen").click(); await w(20); q(`#sheet [data-job="${J[2].id}"]`).click(); await w(60); is(!home() && q(".wsh h2").textContent === J[2].title, "a second job picked from the list opens");
        history.back(); await w(60); is(home(), "one step back from there is the main screen");
        return set({ done: { [J[0].id]: 70 }, xp: 70, cur: { t: "job", id: J[0].id } });
      }
      if (step === 1) {
        await w(60); is(history.state === null, "after a restart no old page is left to go back to");
        is(home() && q("#home .note b").textContent === J[1].title, "a passed job is not started again");
        is(q(`#home [data-job="${J[0].id}"]`) && /Pass \d+ more jobs/.test(q("#home").textContent), "goal and lowest score");
        q("#hmGo").click(); return set({ done: { [J[0].id]: 70, [J[2].id]: 41 }, xp: 111, cur: { t: "job", id: J[2].id } });
      }
      if (step === 2) { is(q("#home .note b").textContent === J[2].title && /best is 41, you need 60/.test(q("#home .note").textContent), "the job you left comes first, with its score"); return set({ stage: 0, done: all(1), cur: { t: "job", id: J[0].id } }); }
      if (step === 3) { is(/Only the/.test(q("#home").textContent) && /exam/.test(q("#home .note b").textContent), "the exam is next"); return set({ stage: 3, done: all(3), exams: { 0: 90, 1: 80, 2: 75 } }); }
      if (step === 4) {
        is(qa(".certs .got").length === 3 && !/New in earlier/.test(q("#home").textContent), "three certificates"); q("#dailyGo").click(); await w(3500); const t = q("#shClock").textContent; q("#jbHome").click(); await w(20000);
        is(home() && q("#shClock").textContent === t && t !== "Shift 0:00", "the shift clock stands still"); q("#hmGo").click(); await w(3500); is(q("#shClock").textContent !== t, "and runs again");
        q('.jb[data-job]:not([disabled])').click(); await go(); q("#reset").click(); await yes(); is(home() && !Object.keys(save().done).length && /starts here/.test(q("#home").textContent) && save().gen === 1, "reset ends on the main screen");
        return set({ stage: 3, done: { ...all(3) }, exams: { 0: 90, 1: 80, 2: 75 } });
      }
      if (step === 5) {
        const srv = G.stages.flatMap(s => s.jobs).find(j => j.kind === "shell" && j.mode === "srv"); await pickJob(G.stages.findIndex(s => s.jobs.includes(srv)), `[data-job="${srv.id}"]`); begin(); await w(3000);
        const s = () => { const [m, x] = q("#tTime").textContent.split(" ")[0].split(":"); return m * 60 + +x; }, a0 = s(); q("#tHelp").click(); await pickJob(0, `[data-job="${J[0].id}"]`, false); await w(20000); q("#askN").click(); await w(1500); is(s() - a0 < 5, "the server clock waits for the question"); const a = s(); await go(); await w(60000); q("#hmGo").click(); await w(2000); is(s() - a < 8, "the server clock stands still");
        const old = all(6); delete old.mailflow; return set({ stage: 4, finished: true, done: old, exams: Object.fromEntries(G.stages.map((s, i) => [i, 90])) });
      }
      is(/You reached the top/.test(q("#home").textContent) && q("#hmGo").textContent === "See your career", "after the last exam"); is(q('#home [data-job="mailflow"]') && /New in earlier stages/.test(q("#home").textContent), "a job that was added later is pointed out"); q("#hmGo").click(); is(q(".cert") && !home(), "the career page opens");
    },
    career: async () => { // a new player, start to finish, then every job again for the other random sets
      q("#hmGo").click();
      for (let n = 0; q(".wsh h2") && n < 80; n++) {
        const t = q(".wsh h2").textContent, j = byTitle[t];
        if (j) must(q("#brGo"), "lesson before " + t); begin();
        await (j ? PLAY[j.kind](j) : quiz()); log.push(`${t}: ${expect(t, 95)}`); await w(50);
        must(q("#rsNext"), "next button after " + t).click(); await w(5);
      }
      if (!save().finished || !(save().exams[G.stages.length - 1] >= 70) || !/Full administrator/.test(q("#rank").textContent)) throw new Error("the career did not finish");
      for (const j of jobs) for (let n = 0; n < 12; n++) {
        await pickJob(G.stages.findIndex(s => s.jobs.includes(j)), `[data-job="${j.id}"]`); await PLAY[j.kind](j); expect(j.title + " again", 95);
      }
      await go(); q("#dailyGo").click(); await PLAY.shift(); log.push("Daily shift: " + expect("Daily shift", 95));
      q(".jb[data-job]").click(); await w(3000); // leaving right after a shift must not bring its result back
      if (over()) throw new Error("the shift result came back over another job");
      await go(); q("#readyGo").click(); q("#lab-parts").click(); q("#lab-parts-2").click(); if (qa("#cvL li").length) throw new Error("two of three tasks already give a CV line"); q("#lab-parts").click(); q("#lab-parts-2").click();
      qa("[data-lab]").forEach((x, k, all) => q(`#${all[k].id}`).click());
      if (qa("#cvL li").length < 30 || !/good base/.test(q("#ws").textContent) || Object.values(save().labs).some(v => v <= 0)) throw new Error("the checklist does not add up");
      q("[data-lab]").click(); if (save().labs.build >= 0) throw new Error("unticking was not saved");
      log.push("Real-world checklist: ok");
    },
    monkey: async () => { // random clicks and typing everywhere: wrong answers must not break anything either
      localStorage.setItem(KEY, JSON.stringify({ ...save(), v: 1, stage: 4, finished: true }));
      if (!sessionStorage.again) { sessionStorage.again = 1; location.reload(); return "reload"; }
      const cmds = ["ls", "cat", "cat nope", "cd ..", "grep x", "find", "head", "wc", "check", "ping", "nslookup", "tracert", "netsh", "arp -a", "route", "curl", "systemctl", "systemctl restart x", "kill 1", "journalctl", "sed -i s/a/b/ x", "openssl", "certbot", "hint", "help", "submit x", "Get-Service", "Get-ADUser -Filter *", "Get-ADUser x", "Get-Service | Stop-Service", "Search-ADAccount -LockedOut -WhatIf | Unlock-ADAccount", "x | y", "Where-Object {", "Get-ChildItem D:\\\\Shares -Recurse | Remove-Item", "Import-Csv x", "ForEach-Object", "answer x", "Get-WinEvent"];
      for (const s of G.stages.keys()) for (const what of [...G.stages[s].jobs.map(j => `[data-job="${j.id}"]`), "#dailyGo"]) {
        if (what[0] === "#") { await go(); q(what).click(); await yes(); } else await pickJob(s, what);
        if (home() || q("#ask").open || q("#sheet").open) throw new Error("did not open: " + what);
        for (let n = 0; n < 250; n++) {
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
      const phone = q("#jobbar").offsetWidth > 0, foot = () => phone ? q("#jobbar").getBoundingClientRect().top : innerHeight, seen = e => { const r = must(e, "element to see").getBoundingClientRect(); return r.top >= 0 && r.top < foot() && r.bottom <= foot() + 1; };
      const title = () => q(".wsh h2") && q(".wsh h2").textContent, stage = id => G.stages.findIndex(s => s.jobs.some(j => j.id === id)), open = (id, lose) => pickJob(stage(id), `[data-job="${id}"]`, lose);
      is(phone === (window.MODE === "phone"), "the window has the right size");
      const map = i => q(`.st[data-st="${i}"]`).dispatchEvent(new MouseEvent("click", { bubbles: true })), list = () => phone ? q("#sheet") : q("#side");
      map(4); is(home() && /Locked\. Pass the .+ exam first/.test(list().textContent), "a locked stage says how to open it"); if (phone) q("#shX").click(); await w(60);
      // the first job: every message and question is in view
      await open("build"); await w(30); const fits = (x, what) => { if (!seen(x)) throw new Error(what + " is out of sight"); };
      q('.part[data-id="power"]').click(); fits(q(".blog p"), "why it's the wrong part");
      for (const done = new Set(); done.size < G.buildParts.length;) { const p = G.buildParts.find(x => !done.has(x.id) && x.needs.every(n => done.has(n))); q(`.part[data-id="${p.id}"]`).click(); await hands(fits); if (p.id !== "power") fits(q(".blog p"), "the message about " + p.label); done.add(p.id); }
      fits(q(".benchfig"), "the picture of the fault"); fits(q(".choice h3.q"), "the fault question"); if (!seen(qa(".choice .opt").pop()) && q(".benchfig").getBoundingClientRect().top > 2) throw new Error("its last answer is out of sight, and there was room"); fits(q(".choice .opt"), "its first answer"); log.push("every message in the first job in view: ok");
      // repairs: every answer is in view, also of the lowest button on screen
      await open("bench"); await w(30); const bench = title(), job = q(".cs");
      map(1); is(title() === bench && q(".cs") === job && !q("#ask").open, "looking at another stage leaves the job alone"); if (phone) q("#shX").click(); await w(60);
      for (let m = 0; m < 3; m++) {
        for (let n = qa(".act[data-c]").length; n--;) { const a = q(`.act[data-c="${n}"]`); scrollBy(0, a.getBoundingClientRect().bottom - foot() + 2); a.click(); if (!seen(q(`.ans[data-k="c${n}"]`)) || q(`.act[data-c="${n}"]`).nextElementSibling !== q(`.ans[data-k="c${n}"]`)) throw new Error("answer out of sight, machine " + m); }
        fix(document, G.stages.flatMap(s => s.jobs).find(j => j.id === "bench").cases.find(c => c.title === q(".cs .note b").textContent)); if (!seen(q("#cn"))) throw new Error("next button out of sight"); if (m < 2) { q("#cn").click(); if (!seen(q(".cs .note b"))) throw new Error("new machine starts out of sight"); }
      }
      log.push("answers, next button and new machine in view: ok");
      // leaving
      await open("parts", false); is(q("#ask").open && title() === bench, "asks before a job is lost"); q("#askY").click(); is(q("#ask").open, "a double tap is not an answer"); q("#askN").click(); is(title() === bench && q("#cn"), "staying keeps the job"); if (phone && q("#sheet").open) q("#shX").click(); await w(60);
      await open("parts"); await w(30); is(title() && title() !== bench, "leaving opens the other job"); await open("bench", false); is(!q("#ask").open && title() === bench, "no question when nothing was done yet"); await w(60);
      // a failed quiz and exam
      const wrong = async () => { while (!over()) { const t = q("h3.q").textContent, o = qa(".opt"); (o.find(b => b.textContent !== QS.find(x => x.q === t && x.a.every(a => o.some(b => b.textContent === a))).a[0])).click(); if (!seen(q("#qn"))) throw new Error("Next is out of sight"); q("#qn").click(); await w(5); } };
      await open("parts"); await w(60); await wrong(); is(qa(".rev li").length === 8 && seen(q("#rsLesson")), "a failed quiz shows what to look at again"); q("#rsLesson").click(); is(q("#brGo") && qa(".lesson dt").length > 2, "and opens the lesson");
      await pickJob(2, "[data-exam]"); await w(60); await wrong(); const low = qa("#ws [data-job]").map(b => b.dataset.job); is(low.length === 3 && low[0] === G.stages[2].jobs[0].id, "a failed exam points to the lowest scores");
      // empty work
      await open("ad"); await w(60); q("#rqSub").click(); is(q("#ask").open && !over(), "asks before unfinished work is handed in"); q("#askN").click();
      for (const id of ["ad", "m365"]) { // the request, the last action and the details of the user you tap are all in view
        await open(id); await w(60); const rq = q(".rq"), clear = e => seen(e) && (!phone || e.getBoundingClientRect().top >= rq.getBoundingClientRect().bottom - 1), users = () => qa(id === "ad" ? ".ubtn" : "[data-u]");
        for (let n = 0; n < users().length; n++) { users()[n].click(); if (!seen(q(".rqt")) || !clear(q(".addet h3"))) throw new Error("user details out of sight in " + id); }
        const last = qa(".addet button").pop(); last.scrollIntoView({ block: "center" }); if (!seen(q(".rqt")) || !seen(q(".rqs"))) throw new Error("the request scrolls away in " + id);
        q("#rqDec").click(); q("#rqDec").click(); is(qa(".rqn .declined").length === 1 && q('.rqn [aria-pressed="true"]').textContent === "2" && seen(users()[0]), "a double tap declines one request, and the next one starts at the users: " + id);
        await w(450); q('[data-rq="0"]').click(); q("#rqOpen").click(); is(!q(".rqn .declined") && q("#rqDone"), "a request can be reopened: " + id);
        for (let n = 0; n < 6; n++) { await w(450); q("#rqDec").click(); } q("#rqOpen").click(); is(qa(".rqn .declined").length === 6, "a double tap on the last one doesn't reopen it: " + id);
        document.documentElement.dataset.theme = "dark"; const c = getComputedStyle(q("#rqOpen")), lum = s => s.match(/\d+/g).slice(0, 3).reduce((a, x) => a + +x, 0); is(Math.abs(lum(c.color) - lum(c.backgroundColor)) > 400, "its buttons can be read in the dark: " + id); delete document.documentElement.dataset.theme;
      }
      await open("ad"); await w(60); q("#rqSub").click(); await yes(); is(over() && qa(".rev li").length === 6 && /of 6 requests/.test(q(".res").parentNode.textContent), "every request is explained");
      // live shift: the desk comes into view, a new ticket doesn't move it
      await open("shift"); await w(50); scrollTo(0, 0); qa(".qt")[1].click(); is(seen(q(".pill[data-p=P4]")), "a tapped ticket shows its desk"); q(".pill[data-p=P2]").click(); const a = q(".act[data-c]"); a.scrollIntoView({ block: "center" }); const y = a.getBoundingClientRect().top; for (let n = 0; n < 60 && qa(".qt").length < 3; n++) await w(1000); is(qa(".qt").length === 3 && Math.abs(a.getBoundingClientRect().top - y) < 2, "a new ticket doesn't move the desk");
      const t = q("#shClock").textContent; await open("parts", false); await w(5000); is(q("#shClock").textContent === t, "the clock waits for the question"); await yes(); await w(60);
      await go(); is([...q("#home").querySelectorAll("section")].length === 5 && q("#dailyGo") && q("#readyGo") && q("#reset").offsetWidth && !(phone && q("#side [data-job]").offsetWidth), "the main screen is short");
      q("#readyGo").click(); is(qa("details.labs[open]").length === 1 && qa("details.labs").length === 6, "one stage of the checklist is open");
      const L = GAME.lessons.parts.know.join(" ").toLowerCase(); for (const x of ["without power", "before windows", "hazardous", "hdmi", "80 plus", "wrist strap", "pcie", "raid 1", "eps", "mini-itx", "so-dimm", "notch", "coin cell", "slows itself", "head cleaning", "upside down", "windows + p", "digitizer", "oled", "802.11ax", "usb-c", "modular", "rj45", "moving parts"]) is(L.includes(x), "the lesson teaches: " + x);
      await open("parts"); await w(60); const missed = []; for (let n = 0; n < 8; n++) { missed.push(q(".q").textContent); const it = GAME.stages[0].jobs.find(j => j.id === "parts").items.find(i => i.q === q(".q").textContent); qa(".opt").find(o => o.textContent !== it.a[0]).click(); q("#qn").click(); }
      q("#rsRetry").click(); const back = []; for (let n = 0; n < 8; n++) { back.push(q(".q").textContent); q(".opt").click(); q("#qn").click(); } is(back.every(x => missed.includes(x)), "missed questions come back first");
    },
    laptop: () => MODES.phone(),
    // The first job in 3D and as a drawing: the same choices, the same score, and switching loses nothing.
    view: async () => {
      const is = (x, what) => { if (!x) throw new Error(what); log.push(what + ": ok"); }, until = async (f, what) => { for (let n = 0; !f(); n++) { if (n > 400) throw new Error("waited too long for: " + what); await w(50); } };
      const now = () => q(".vsw .sel").dataset.view, to = async v => { q(`[data-view="${v}"]`).click(); await until(() => now() === v, v); }, dead = () => over() ? +q(".res .big").textContent : null, scores = [];
      for (const v of ["3d", "2d"]) {
        await pickJob(0, '[data-job="build"]'); await w(50); begin(); if (v === "3d") { q('[data-view="2d"]').click(); await w(5000); is(now() === "2d", "choosing the drawing while 3D loads is respected"); } await w(50); await to(v); is(!!q(".benchfig canvas") === (v === "3d") && !!q(".benchfig svg") === (v === "2d"), v + " is on screen, and only that");
        q('.part[data-id="gpu"]').click(); is(qa(".blog .bad").length === 1, "a part that can't go in yet says why");
        for (const p of ["cpu", "ram"]) q(`.part[data-id="${p}"]`).disabled || (q(`.part[data-id="${p}"]`).click(), q("#bdPut") && q("#bdPut").click(), is(p === "ram" || /doesn't drop in/.test(q(".blog .bad").textContent), "the CPU doesn't go in the wrong way"), p === "cpu" && (is(/Gold corner of the CPU/.test(q(".choice .sr").textContent), "the position is there in words"), await hands(), is(document.activeElement.matches(".tray"), "the keyboard is back at the tray")));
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
      q("#hmGo").click(); const t = q(".wsh h2").textContent; q("#jbHome").click(); await w(1000);
      if (!/: 0 of 43 steps/.test(q("#home").textContent) || q("#home .note b").textContent !== t || !/halfway/.test(q("#home .note").textContent)) throw new Error("the open job got mixed up: " + q("#home .note").textContent);
      q("#hmGo").click(); if (home() || q(".wsh h2").textContent !== t) throw new Error("can't go back to the open job"); log.push("the open job survives a save from elsewhere");
    },
    account: async () => {
      await w(1000); const s = save(), c = window.CLOUD;
      for (const [n, x] of [["browser", s], ["account", c]]) if (x.done.parts !== 90 || x.done.bench !== 80 || x.daily["2026-12-20"] !== 88) throw new Error(`${n} save lost scores: ${JSON.stringify(x.done)} ${JSON.stringify(x.daily)}`);
      log.push("both saves hold every best score");
    }
  };
  let bad = "";
  try { await w(50); if (await MODES[window.MODE]() === "reload") return; } catch (e) { bad = `${e.message} (in "${(q(".wsh h2") || {}).textContent}")`; }
  const pre = document.createElement("pre"); pre.id = "bot";
  pre.textContent = (bad || errs.length ? "FAIL\n" : "PASS\n") + log.join("\n") + (bad ? "\nSTOPPED: " + bad : "") + (errs.length ? "\nERRORS:\n" + [...new Set(errs)].join("\n") : "");
  document.body.append(pre);
});
}
