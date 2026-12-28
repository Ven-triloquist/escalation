// Types every guided task from beginning to end: each hint does its own step, one at a time, and nothing else does it for free.
//   node tools/test-guide.mjs
globalThis.window = globalThis; window.GAME = {};
for (const f of ["ps", "guide", "linux", "linuxjobs", "cmd", "cmdjobs", "firststeps"]) await import(new URL(`../web/${f}.js`, import.meta.url));
let bad = 0, n = 0; const no = m => { bad++; console.log("WRONG " + m); };
const open = sc => sc.mode === "ps" ? { sc, st: { ...sc.state(), easy: true }, at: 0, ps: PSH.session(), run(l) { const r = PSH.run(l, this.st, this.ps).log, t = k => r.filter(x => (x.c === "err") === k).map(x => x.t).join("\n"); return [...r, ...GUIDE(this, l, t(false), t(true))]; } } : (sc.pc ? CMD : LX).open(sc);
const type = (b, l, s) => { if (s && /Tap Run as administrator/.test(s[0])) b.elevate(); const r = b.run(l), k = b.at; if (b.edit) { try { b.save(b.edit, "x\n"); } catch (e) { /* the same */ } if (b.at !== k) no(`${b.sc.title}: ${l} counts with the wrong text in the file`); } if (b.edit) try { b.save(b.edit, (S => S[Math.min(b.at, S.length - 1)][1].fill)(b.sc.steps) ?? b.edit.text); } catch (e) { /* not allowed here */ } return r.map(x => x.t).join("\n"); };
const all = [...["cmdfirst", "cmdnet", "cmdpc"].flatMap(k => GAME[k].flat()), ...GAME.psfirst.flat(), ...Object.values(GAME.warm).flat()].filter(f => f("pw").steps);
for (const f of all) {
  const sc = f("pw"), S = sc.steps, b = open(sc), way = S.map(s => s[2].split("    ")[0]); n += S.length;
  if (!sc.check(b)) no(sc.title + ": ready without doing anything");
  S.forEach((s, k) => {
    if (b.at !== k) return; for (const x of [s[0], s[2], s[3]]) if (!x || /undefined/.test(x)) no(`${sc.title}, step ${k + 1}: a text is missing`);
    if (/—/.test(s.join(""))) no(`${sc.title}, step ${k + 1}: long dash`);
    const c = open(sc); way.slice(0, k).forEach(l => type(c, l, S[way.indexOf(l)])); if (k && way[k] !== way[k - 1]) { type(c, way[k - 1]); if (c.at !== k) { no(`${sc.title}, step ${k + 1} is done by repeating step ${k}: ${way[k - 1]}`); return; } }
    const t = type(b, way[k], s); if (b.at !== k + 1) no(`${sc.title}, step ${k + 1}: "${way[k]}" doesn't do it\n${t}`);
  });
  if (b.at === S.length && sc.check(b)) no(sc.title + ": still not ready"); if (sc.pc && b.pen) no(`${sc.title}: costs points: ${b.notes}`);
}
// Whatever a beginner removes, before or during a step: the command of the hint always brings them further, after four tries at most.
const WRECK = { ps: ["Get-ChildItem C:\\ -Recurse | Remove-Item -Recurse", "$s = 1; $disks = 1; $limit = 1; $omar = 1; $sku = 1; $licence = 1; $action = 1; $trigger = 1", "Start-Service Spooler", "Get-ADUser -Filter * | Unlock-ADAccount", "Get-ADUser -Filter * | Remove-ADUser -Confirm:$false"], pc: ["cd C:\\Users\\kim", "rd /s /q C:\\Users\\kim\\Documents", "del /f /q C:\\Users\\kim\\Documents\\*", "attrib -r C:\\Users\\kim\\Documents\\contract.txt", "D:", "net user ada /delete", "taskkill /f /im notepad.exe", "shutdown /r", "del C:\\Users\\kim\\hello.bat", "cd C:\\Users\\kim\\Documents\\Trip"], sh: ["rm -r *", "cd /", "sudo rm -r /srv/*", "sudo userdel sam", "sudo systemctl stop nginx", "chmod 000 *", "name=; n=", "cd logs"] }; let tried = 0;
for (const f of all) { const sc0 = f("pw"), S = sc0.steps, W = WRECK[sc0.mode === "ps" ? "ps" : sc0.pc ? "pc" : "sh"];
  for (const w of [...W, W.join("\n")]) for (const from of S.keys()) { const b = open(f("pw")), go = k => { for (let t = 0; t < 4 && b.at === k; t++) type(b, GUIDE.cmd(S[k]), S[k]); return b.at > k; };
    let k = 0; for (; k < from && b.at < S.length; k = b.at) if (!go(k)) break; if (b.at < S.length) { if (sc0.pc) b.elevate(); w.split("\n").forEach(l => b.at < S.length && b.run(l)); } tried++;
    while (b.at < S.length) { const k = b.at; if (!go(k)) { no(`${sc0.title}: stuck at step ${k + 1} after ${JSON.stringify(w)} at step ${from + 1}\n${type(b, GUIDE.cmd(S[k]), S[k])}`); break; } } } }
// Another capital: it counts, or the game says to look at the capitals. It never says that this was right.
const caps = [l => l[0].toUpperCase() + l.slice(1), l => l.toUpperCase(), l => l.toLowerCase()];
for (const f of all) { const S = f("pw").steps; for (let k = 0; k < S.length; k++) for (const h of caps) { const b = open(f("pw")); for (let n = 0; n < k; n++) type(b, GUIDE.cmd(S[n]), S[n]); const l = h(GUIDE.cmd(S[k])); if (l === GUIDE.cmd(S[k])) continue; const t = b.run(l).map(x => x.t).join("\n"); if (b.at === k && !b.edit && /right command, but something/.test(t)) no(`${f("pw").title} ${k + 1}: ${l}: ${t}`); } }
// A step that adds to the last line shows the whole line, and says so when you type only the new part.
let adds = 0; for (const f of all) { const S = f("pw").steps; S.forEach((s, k) => { const [t, c, x, y] = GUIDE.cut(S, k); if (/\b(add|behind)\b/i.test(t) && !c && !s[1].fill) no("no command shown: " + t); if (c && c !== GUIDE.cmd(s)) no("not the whole line: " + t); if (!y) return; adds++;
  const b = open(f("pw")); for (let n = 0; n < k; n++) type(b, GUIDE.cmd(S[n]), S[n]); if (!/only the new part/.test(type(b, c.slice(x, y), s)) || b.at !== k) no("only the new part: " + c.slice(x, y)); }); } if (adds < 12) no("only " + adds + " steps that add");
if (bad) { console.log(bad + " wrong"); process.exit(1); } console.log(`Guided tasks: ${all.length} tasks with ${n} steps, all can be done one by one. ${tried} times something was removed or changed, and nobody got stuck.`);
