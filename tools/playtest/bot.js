// Runs inside a copy of the game (see run.mjs). It only clicks and types, like a player would.
{
const errs = [], log = [];
addEventListener("error", e => errs.push(`${e.message} @${(e.filename || "").split("/").pop()}:${e.lineno}`));
addEventListener("unhandledrejection", e => errs.push("promise: " + (e.reason && e.reason.message)));
const KEY = "escalation-save-v1", save = () => JSON.parse(localStorage.getItem(KEY));
const w = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
const must = (x, what) => { if (!x) throw new Error("not found: " + what); return x; };
const btn = (sel, t) => must(qa(sel).find(b => b.textContent.trim() === t.trim()), `${sel} "${t}"`);
const over = () => !!q(".res .big");

if (window.MODE === "account") { // the Claude artifact: another browser saved different progress to the account
  const s = o => ({ v: 1, gen: 0, stage: 0, done: {}, exams: {}, xp: 0, stats: { tickets: 0, sla: 0 }, finished: false, cur: null, ...o });
  localStorage.setItem(KEY, JSON.stringify(s({ done: { parts: 90 }, xp: 90 })));
  window.CLOUD = s({ done: { bench: 80 }, xp: 80, daily: { "2026-12-20": 88 } });
  window.claude = { use: async n => n === "user" ? { id: async () => "u1" } : { doc: () => ({ get: async () => ({ exists: true, data: () => ({ state: window.CLOUD }) }), set: async v => { window.CLOUD = v.state; } }) } };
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
  const LOOK = ["cat readme", "cat docs/welcome.txt", "cat .hidden_pass", "cat ./-", 'cat "spaces in this filename"', "grep -r password inhere", "tail -n 1 server.log", "grep millionth data.txt", "grep -r PASSWORD vault"];
  const DG = G.adSetup.deptGroup, sel = n => btn(".ubtn", n).click(), ck = id => must(q("#" + id), "#" + id).click();
  const addG = g => { q("#aGrp").value = g; ck("aAdd"); }, move = o => { q("#aOu").value = o; ck("aMove"); };

  const PLAY = {
    quiz,
    build: async () => {
      const done = new Set();
      while (done.size < G.buildParts.length) {
        const p = G.buildParts.find(x => !done.has(x.id) && x.needs.every(n => done.has(n)));
        q(`.part[data-id="${p.id}"]`).click(); if (p.choice) btn(".choice .opt", p.choice.a[0]).click(); done.add(p.id); await w(5);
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
        } else {
          if (j.mode === "win") send(NET[j.scen.find(s => s.brief === q(".brief").textContent).id]);
          else must(SRV[q(".tb span").textContent.split("@")[1]], "server solution").forEach(send);
          send("check");
        }
        must(q("#tNext"), "solved: " + q(".brief").textContent.slice(0, 60)).click(); await w(5);
      }
    },
    ad: async () => {
      qa(".adtasks li span").map(x => x.textContent).forEach((t, i) => {
        let m;
        if (m = t.match(/^(.+) is locked out/)) { sel(m[1]); ck("aUnlock"); }
        else if (m = t.match(/^(.+) forgot the password/)) { sel(m[1]); q("#aMust").checked = true; ck("aReset"); }
        else if (m = t.match(/^(.+) left today/)) { sel(m[1]); ck("aToggle"); move("Leavers"); }
        else if (m = t.match(/^(.+) in Finance needs/)) { sel(m[1]); addG("FIN-Share-RW"); }
        else if (/Domain Admins|^A caller/.test(t)) q(`[data-dec="${i}"]`).click();
        else if (m = t.match(/^New hire (\S+) (.+) starts in (\w+)/)) { ck("adNew"); q("#nuF").value = m[1]; q("#nuL").value = m[2]; q("#nuO").value = m[3]; qa(".nuG").find(x => x.value === DG[m[3]]).checked = true; ck("nuGo"); }
        else if (m = t.match(/^(.+) moves from (\w+) to (\w+)/)) { sel(m[1]); move(m[3]); addG(DG[m[3]]); q(`[data-rg="${DG[m[2]]}"]`).click(); }
        else if (m = t.match(/^(.+) rejoins (\w+)/)) { sel(m[1]); ck("aToggle"); move(m[2]); addG(DG[m[2]]); q("#aMust").checked = true; ck("aReset"); }
        else throw new Error("unknown request: " + t);
      });
      ck("adSub");
    },
    dispatch: async () => {
      while (!over()) {
        const p = q(".note .tag").textContent, train = /good for training/.test(q(".note").textContent), hi = p === "P1" || p === "P2";
        const v = b => { const s = b.querySelectorAll(".pips.need i.f").length; return (hi ? (s === 3 ? 60 : s === 2 ? 30 : 0) : train ? (s <= 2 ? 70 : 45) : (s >= 2 ? 60 : 40)) + Math.max(0, 40 - 15 * b.querySelectorAll(".load i").length); };
        qa(".tech").sort((a, b) => v(b) - v(a))[0].click(); await w(5);
      }
    },
    story: async j => { while (!over()) { const n = must(j.stories.flat().find(x => x.s === q(".note p").textContent), "story step"); btn(".opt", n.c.reduce((a, b) => b.p > a.p ? b : a).t).click(); q("#stN").click(); await w(5); } }
  };
  const expect = (what, min) => { const s = +q(".res .big").textContent; if (s < min) throw new Error(`${what}: scored ${s}, expected ${min} or more with the right answers`); return s; };

  const MODES = {
    career: async () => { // a new player, start to finish, then every job again for the other random sets
      for (let n = 0; q(".wsh h2") && n < 60; n++) {
        const t = q(".wsh h2").textContent, j = byTitle[t];
        await (j ? PLAY[j.kind](j) : quiz()); log.push(`${t}: ${expect(t, 95)}`); await w(50);
        must(q("#rsNext"), "next button after " + t).click(); await w(5);
      }
      if (!save().finished) throw new Error("the career did not finish");
      for (const j of jobs) for (let n = 0; n < 8; n++) {
        q(`.st[data-st="${G.stages.findIndex(s => s.jobs.includes(j))}"]`).dispatchEvent(new MouseEvent("click", { bubbles: true }));
        q(`.jb[data-job="${j.id}"]`).click(); await PLAY[j.kind](j); expect(j.title + " again", 95);
      }
      q("#dailyGo").click(); await PLAY.shift(); log.push("Daily shift: " + expect("Daily shift", 95));
      q(".jb[data-job]").click(); await w(3000); // leaving right after a shift must not bring its result back
      if (over()) throw new Error("the shift result came back over another job");
    },
    monkey: async () => { // random clicks and typing everywhere: wrong answers must not break anything either
      localStorage.setItem(KEY, JSON.stringify({ ...save(), v: 1, stage: 4, finished: true }));
      if (!sessionStorage.again) { sessionStorage.again = 1; location.reload(); return "reload"; }
      const cmds = ["ls", "cat", "cat nope", "cd ..", "grep x", "find", "head", "wc", "check", "ping", "nslookup", "tracert", "netsh", "arp -a", "route", "curl", "systemctl", "systemctl restart x", "kill 1", "journalctl", "sed -i s/a/b/ x", "openssl", "certbot", "hint", "help", "submit x"];
      for (const s of G.stages.keys()) for (const what of [...G.stages[s].jobs.map(j => `[data-job="${j.id}"]`), "#dailyGo"]) {
        q(`.st[data-st="${s}"]`).dispatchEvent(new MouseEvent("click", { bubbles: true })); q((what[0] === "#" ? "" : ".jb") + what).click();
        for (let n = 0; n < 250; n++) {
          if (q("#tIn")) send(cmds[Math.floor(Math.random() * cmds.length)]);
          const b = qa("#ws button:not([disabled])").filter(b => !b.closest("[inert]") || b.id === "shPause"); if (b.length) b[Math.floor(Math.random() * b.length)].click();
          await w(n % 5 ? 5 : 900);
        }
        log.push(what + " ok");
      }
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
