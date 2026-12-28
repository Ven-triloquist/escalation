// Do the explanations in web/words.js still belong to something in the game, and are they short and complete?
//   node tools/test-words.mjs
import { readFileSync } from "node:fs";
globalThis.window = globalThis;
const files = ["data", "ps", "scripts", "admin", "lessons", "guide", "linux", "linuxjobs", "netbuild", "trace", "extra", "cmd", "cmdjobs", "firststeps", "code", "more"], read = f => readFileSync(new URL(`../web/${f}.js`, import.meta.url), "utf8");
for (const f of [...files, "words"]) await import(new URL(`../web/${f}.js`, import.meta.url));
const G = GAME, jobs = G.stages.flatMap(s => s.jobs), game = read("game");
let bad = 0; const no = m => { bad++; console.log("WRONG " + m); };
const all = files.map(read).join("\n").replace(/\\[nt]/g, " ") + game; // the source: much of the text on screen is made by functions
const occurs = w => new RegExp(`(?<![\\w-])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?(?![\\w-])`).test(all); // the same rule as wordsIn in game.js
const long = (k, v) => { if (!v || v.length > 110) no(`${k}: ${v ? v.length + " characters, 110 is the most" : "empty"}`); if (/\u2014/.test(v)) no(`${k}: has an em dash`); };
// a code or an abbreviation: two capitals together, a path, a setting like p=none, or digits with letters or signs
const code = s => /[A-Z]{2}|\\|\w=\w|\/\d|\d\.\d+\.|[A-Za-z]\d|\d[A-Za-z]/.test(s);

for (const [id, m] of Object.entries(G.means)) {
  const j = jobs.find(x => x.id === id); if (!j) { no(`means.${id}: no such job`); continue; }
  const fields = j.kind === "portal" ? j.items.flatMap(i => i.panes.flatMap(p => Object.values(p[2]))) : [];
  const known = new Set([...fields.flatMap(([l, o]) => ["label:" + l, ...o]), ...(j.cases || (id === "shift" ? G.shiftTickets : [])).flatMap(c => c.checks.map(k => k.t)), ...(id === "ad" ? [...G.adSetup.ous, ...Object.values(G.adSetup.groups).flat()] : [])]);
  for (const [k, v] of Object.entries(m)) { long(`means.${id} "${k}"`, v); if (!known.has(k) && !(/^(ad|m365)$/.test(id) && game.includes(k))) no(`means.${id} "${k}": not in that job`); }
  for (const [l, o] of fields) if (o.some(x => m[x])) for (const x of o) if (!m[x] && code(x)) no(`means.${id} "${x}": not explained, but another choice of "${l}" is`);
}
for (const [k, v] of Object.entries(G.words)) { long(`words "${k}"`, v); for (const w of k.split("|")) if (!occurs(w)) no(`words "${w}": nowhere in the game`); }
{ // the matcher of game.js: "switch" the verb isn't the network box
  const i = game.indexOf("const wordsIn"), wordsIn = new Function("G", "let wordList;" + game.slice(i, game.indexOf("const textOf", i)) + "return wordsIn;")(G), sw = t => wordsIn(t).some(w => /switch|share/i.test(w[0]));
  for (const [t, want] of [["switch to the old server", false], ["switch off the web portal", false], ["the portal switches this off", false], ["Sales and Finance share one switch", true], ["Plug it into the switch.", true], ["Open the Finance share", true]]) if (sw(t) !== want) no(`words: "${t}" ${want ? "should" : "shouldn't"} explain switch or share`);
}
console.log(bad ? bad + " wrong" : `${Object.values(G.means).reduce((n, m) => n + Object.keys(m).length, 0)} choices in ${Object.keys(G.means).length} jobs and ${Object.keys(G.words).length} words explained.`);
process.exit(bad ? 1 : 0);
