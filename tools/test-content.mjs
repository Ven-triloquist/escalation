// Checks the content without a browser: every scripting task must fail as given and pass with its own good answer.
globalThis.window = globalThis;
for (const f of ["data", "ps", "scripts", "admin", "lessons", "guide", "linux", "linuxjobs", "netbuild", "trace", "extra", "cmd", "cmdjobs", "firststeps", "code", "more"]) await import(new URL(`../web/${f}.js`, import.meta.url));
let bad = 0; const no = m => { bad++; console.log("WRONG " + m); };
for (const [job, list] of Object.entries(GAME.scripts)) for (const t of list) {
  const g = GAME.tryScript(t, t.good), s = GAME.tryScript(t, t.start);
  if (g) no(`${job} / ${t.title}: the good answer fails: ${g}`);
  if (!s) no(`${job} / ${t.title}: passes without doing anything`); else if (process.argv.includes("-v")) console.log(`${t.title}: ${s}`);
}
const task = k => Object.values(GAME.scripts).flat().find(t => t.title.startsWith(k));
(await import(new URL("./script-answers.mjs", import.meta.url))).default(task, (k, c) => { const m = GAME.tryScript(task(k), c); if (m) no(`${k}: a right answer is refused: ${m}\n${c}`); }, (k, c) => { if (!GAME.tryScript(task(k), c)) no(`${k}: a wrong answer passes:\n${c}`); });
// The admin portal: unchanged settings fail, the fix passes, and no part of the fix can be left out.
for (const j of GAME.stages.flatMap(s => s.jobs).filter(j => j.kind === "portal")) for (const t of j.items) {
  const name = `${j.id} / ${t.title}`, F = Object.assign({}, ...t.panes.map(p => p[2])), ok = s => !(t.bad && t.bad(s)) && !t.check(s), good = { ...t.s, ...t.fix };
  for (const k of new Set([...Object.keys(F), ...Object.keys(t.s), ...Object.keys(t.fix)])) if (!F[k] || !F[k][1].includes(t.s[k]) || !F[k][1].includes(good[k])) no(`${name}: setting ${k} doesn't match its options`);
  if (ok(t.s)) no(`${name}: solved without doing anything`);
  if (!ok(good)) no(`${name}: the fix fails: ${(t.bad && t.bad(good)) || t.check(good)}`);
  if (!t.loose) for (const k in t.fix) if (ok({ ...good, [k]: t.s[k] })) no(`${name}: also passes without changing ${k}`);
  let all = [{}]; for (const k in F) all = all.flatMap(s => F[k][1].map(v => ({ ...s, [k]: v })));
  for (const s of all) for (const [l, run] of t.tests) if (typeof run(s) !== "string" || /undefined|NaN|\[object/.test(run(s))) { no(`${name}: test "${l}" gives ${run(s)}`); break; }
  const w = all.filter(ok); if (process.argv.includes("-v")) console.log(`${name}: ${w.length} of ${all.length} accepted${w.slice(0, 8).map(s => "\n    " + Object.keys(F).filter(k => s[k] !== good[k]).map(k => k + "=" + s[k]).join(", ")).join("")}`);
}
for (const j of GAME.stages.flatMap(s => s.jobs).filter(j => j.kind === "quiz")) { if (j.items.length < (j.ask || 0)) no("too few questions: " + j.id); for (const q of j.items) if (q.a.length !== 4 || new Set(q.a).size !== 4 || !q.why) no(`question in ${j.id}: ${q.q}`); if (new Set(j.items.map(q => q.q)).size !== j.items.length) no("double question in " + j.id); }
// A player who always takes the longest answer must not get far.
const longest = q => q.a.slice(1).every(x => x.length < q.a[0].length);
for (const [n, l] of [...GAME.stages.flatMap(s => s.jobs).filter(j => j.kind === "quiz").map(j => [j.id, j.items]), ...GAME.stages.map(s => ["the exam of " + s.name, s.exam])]) {
  if (l.filter(longest).length > l.length / 2) no("the right answer is too often the longest in " + n);
  for (const q of l) if (q.a.slice(1).every(x => x.length * 1.4 + 6 < q.a[0].length)) no(`the right answer stands out in ${n}: ${q.q}`);
}
// The attacks: every question has a line that proves it, nothing is left empty, and there are right and wrong decisions with a reason.
for (let n = 0; n < 200; n++) for (const f of TRACE.cases) { const c = f(), r = c.src.flatMap(s => s[1]); for (const a of c.ask) if (!r.some(x => x.k === a.key) || !a.hint || !a.why) no(`${c.title}: no proof for ${a.key}`); if (/undefined|NaN/.test(JSON.stringify(c)) || r.some(x => isNaN(x.t)) || c.act.filter(x => x[1]).length < 3 || !c.act.some(x => !x[1]) || c.act.some(x => !x[1] && !x[2])) { no("attack case: " + c.title); break; } }
if (new Set(GAME.stages.flatMap(s => s.jobs).map(j => j.id)).size !== GAME.stages.flatMap(s => s.jobs).length) no("double job id");
for (const s of GAME.stages) { for (const q of s.exam) if (q.a.length !== 4 || new Set(q.a).size !== 4 || !q.why) no("exam question: " + q.q); if (new Set(s.exam.map(q => q.q)).size !== s.exam.length) no("double question in " + s.name); }
for (const j of GAME.stages.flatMap(s => s.jobs)) {
  const L = GAME.lessons[j.id]; if (!L) { no("no lesson for " + j.id); continue; }
  if ((L.also || []).some(x => x.length !== 2 || !x[1])) no("empty line in the lesson " + j.id);
  if (L.know.length < 3 || !L.steps.length || !L.lab || !L.more || L.more.length !== 2 || L.more.some(m => !m)) no("incomplete lesson " + j.id);
  if (j.kind === "trouble") for (const c of j.cases) if (c.fixes.filter(f => f.ok).length !== 1) no("case needs one right fix: " + c.title);
  if (j.stories) for (const n of j.stories.flat()) if (n.c.filter(c => c.p === Math.max(...n.c.map(x => x.p))).length !== 1) no("story step needs one best answer: " + n.s);
}
// Teach first, then ask: every exam question has its explanation in a lesson of that stage or an earlier one.
{ const { COVER } = await import(new URL("./exam-cover.mjs", import.meta.url)); let told = "";
  GAME.stages.forEach((s, i) => { told += s.jobs.map(j => { const l = GAME.lessons[j.id]; return JSON.stringify([l.know, l.also, l.steps]).replace(/\\"/g, '"'); }).join("\n"); if (COVER[i].length !== s.exam.length) no(`exam-cover.mjs: ${s.name} has ${s.exam.length} questions, not ${COVER[i].length}`); s.exam.forEach((q, k) => { if (!new RegExp(COVER[i][k] ?? "$^").test(told)) no(`no lesson explains: ${q.q}`); }); }); }
// Patterns that would run forever must stop quickly, and ordinary ones must keep working.
const A = "a".repeat(40) + "!", quick = (code, want) => { const t = performance.now(), r = PSH.run(code, {}), ms = performance.now() - t; if (ms > 3000 || (r.missing && !/#/.test(code)) || !want.test(r.text)) no(`pattern: ${ms.toFixed()} ms, ${r.text.slice(0, 80)}\n${code.slice(0, 120)}`); };
for (const c of [`("a" * 40 + "b") -match '(?<=x(a+)+)b'`, `("a" * 40 + "b") -clike "${"*a".repeat(12)}*c" # stars`, `while ($true) { $x = "192.168.1.1" -match '^(\\d{1,3}\\.){3}\\d{1,3}$' }`, `"no digits are allowed in this display name 5" -match '^(\\D+)+$'`, `"jan.de.vries.van.der.berg.at.contoso.com.x@y" -match '^([^@]+\\.?)+$'`, `"CN Jan Jansen OU Sales OU Staff DC contoso DC local=" -match '^([^=]+ ?)*$'`, `"ERROR 2026-12-26 10:00:00 FS01.contoso.local Service-Control-Manager/7036 ${"a".repeat(55)}!" -match '^ERROR \\S+ \\S+ \\S+ \\S+/7036 (\\w+\\s?)+$'`, `("a" * 300000) -match "a+b"`, `"${"a".repeat(34)}b" -match "^${"(a|a)".repeat(34)}$"`, `foreach ($i in 1..200) { ("a" * 600 + $i) -match "a*a*b" }`, `"${A}" -match "^(a+)+$"`, `"${A}" -match "^(a|aa)+$"`, `"${A}" -match "^(a|a)*$"`, `"x ${A}" -replace "(a*)*b", ""`, `"${A}" -split "(a+)+b"`, `[regex]::Matches("${A}", "(a+)+b")`, `"${"a".repeat(3000)}" -match "a*a*a*a*a*a*b"`, `"${"a".repeat(3000)}" -like "*a*a*a*a*a*b" # stars`, `try { "${A}" -match "^(a+)+$" } catch { "caught" }`, `while ($true) { try { "${A}" -match "^(a+)+$" } catch { } }`, `switch -Regex ("${A}") { "^(a+)+$" { 1 } }`, `function f { param([ValidatePattern("^(a+)+$")]$x) 1 }; f "${A}"`]) quick(c, /# stars/.test(c) ? /too many stars/ : /too many ways|ran for too long/);
quick('"jan.de.vries@mail.contoso.com" -match "^(\\w+\\.)*\\w+@(\\w+\\.)+\\w+$"', /^True$/); quick('"192.168.10.254" -match "^(\\d{1,3}\\.){3}\\d{1,3}$"', /^True$/); quick('"one  two   three" -replace "(\\s)+", " "', /^one two three$/); quick(`("${"line one of the log, ok. ".repeat(4000)}" -split "(, |\\. )+").Count`, /^\d+$/); quick('"CN=Jan,OU=Sales,OU=Staff,DC=contoso,DC=local" -replace "^(CN=[^,]+),(OU=[^,]+),.*$", "$2"', /^/); quick('"The backup of the finance department share has stopped because the disk is full" -match "^(\\w+\\s?)+$"', /^True$/); for (const c of [`"abc" -match '(?>a+)bc'`, `"x" -match '[a-z-[aeiou]]'`]) if (!PSH.run(c, {}).missing) no("should be a free check: " + c); if (PSH.run("'SRV-12' -match 'SRV-[0-9]+'", {}).missing) no("SRV-[0-9]+ is an ordinary pattern");
quick("'a1b22' -split '(\\d+)'", /22/);
{ const w = { users: [{ Name: "Old One", SamAccountName: "old", days: 200 }, { Name: "New One", SamAccountName: "new", days: 3 }] }, r = t => PSH.run(`Search-ADAccount -AccountInactive -TimeSpan ${t} | Select-Object -ExpandProperty SamAccountName`, w).text; if (!/Old One/.test(PSH.run("Get-ADUser -Filter * | ft Name, Enabled", w).text)) no("ft with columns"); for (const t of ["90.00:00:00", '"90"', "(New-TimeSpan -Days 90)"]) if (!/old/.test(r(t)) || /new/.test(r(t))) no(`TimeSpan ${t}: ${r(t)}`); if (!/isn't 90 days/.test(r("90"))) no("a bare 90 is not 90 days"); }
console.log(bad ? `${bad} problems` : "All content checks passed"); process.exitCode = bad ? 1 : 0;
