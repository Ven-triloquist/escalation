// Can you pass without reading? A guesser who always takes the longest (or the shortest) answer may not do better than chance.
//   node tools/test-guess.mjs [-v]      -v: every question whose right answer stands out by itself
globalThis.window = globalThis;
for (const f of ["data", "ps", "scripts", "admin", "lessons", "guide", "linux", "linuxjobs", "netbuild", "trace", "extra", "cmd", "cmdjobs", "firststeps", "code", "more"]) await import(new URL(`../web/${f}.js`, import.meta.url));
const G = GAME, sets = []; // [name, [[question, right, ...wrong], ...]]
const byPoints = x => [x.s, ...[...x.c].sort((a, b) => b.p - a.p).map(c => c.t)], fix = c => [c.title, c.fixes.find(f => f.ok).t, ...c.fixes.filter(f => !f.ok).map(f => f.t)];
for (const s of G.stages) {
  sets.push(["exam " + s.name, s.exam.map(q => [q.q, ...q.a])]);
  for (const j of s.jobs) {
    if (j.stories) sets.push([j.id, j.stories.flat().map(byPoints)]);
    if (j.cases) sets.push([j.id, j.cases.map(fix)]);
    if (Array.isArray(j.items) && j.items[0].c) sets.push([j.id, j.items.map(byPoints)]);
    if (Array.isArray(j.items) && j.items[0].a) sets.push([j.id, j.items.map(q => [q.q, ...q.a])]);
  }
}
sets.push(["shift, the fix", G.shiftTickets.map(fix)], ["shift, the note", G.shiftTickets.map(k => [k.title, ...k.notes])]);
let bad = 0; const no = m => { bad++; console.log("WRONG " + m); };
for (const [name, l] of sets) {
  const chance = l.reduce((n, q) => n + 1 / (q.length - 1), 0) / l.length, share = f => l.filter(f).length / l.length;
  const long = share(([, a, ...b]) => b.every(x => x.length < a.length)), short = share(([, a, ...b]) => b.every(x => x.length > a.length));
  const pc = x => Math.round(100 * x) + "%";
  for (const [w, x] of [["longest", long], ["shortest", short]]) if (x > chance + .15) no(`${name}: the right answer is the ${w} in ${pc(x)}, by chance it would be ${pc(chance)}`);
  for (const [q, a, ...b] of l) { // one that stands out by itself
    const n = b.map(x => x.length), out = a.length > 12 && (a.length > 1.35 * Math.max(...n) || a.length < .6 * Math.min(...n));
    if (out) { bad++; if (process.argv.includes("-v")) console.log(`  ${name}: ${q.slice(0, 70)} => ${a.length} against ${n}`); }
  }
}
console.log(bad ? bad + " answers or sets give themselves away" : `Nobody passes by guessing on length: ${sets.reduce((n, s) => n + s[1].length, 0)} questions in ${sets.length} sets.`);
process.exit(bad ? 1 : 0);
