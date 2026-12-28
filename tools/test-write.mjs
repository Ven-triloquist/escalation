// Write it down: every model note passes its own check, a heap of key words or a note that says the opposite does not.
import fs from "node:fs"; import vm from "node:vm";
const web = new URL("../web/", import.meta.url), read = f => fs.readFileSync(new URL(f, web), "utf8");
const ctx = { window: { GAME: {} } }; vm.createContext(ctx); vm.runInContext(read("data.js"), ctx);
const src = read("game.js"), take = re => { const m = src.match(re); if (!m) throw new Error("not found in game.js: " + re); return m[0].replace(/^const /gm, "var "); };
vm.runInContext([/const LINK = [^\n]*/, /const NEG = [^\n]*/, /const saysIt = [^\n]*/, /const sentences = [^\n]*/].map(take).join("\n"), ctx);
const { sentences, saysIt } = ctx, items = ctx.window.GAME.stages.flatMap(s => s.jobs).filter(j => j.kind === "write").flatMap(j => j.items);
let bad = 0; const no = m => { bad++; console.log("WRONG " + m); };
for (const it of items) {
  if (!sentences(it.model)) no(`${it.title}: the model note isn't seen as sentences`);
  for (const [what, re] of it.need) if (!saysIt(it.model, re, it.model)) no(`${it.title}: the model note misses "${what}"`);
}
const tom = items.find(it => /^Hi Tom, websites/.test(it.model));
const score = t => tom.need.filter(n => saysIt(t, n[1], tom.model)).length;
if (score("Hi Tom, the websites didn't open because an old app changed a setting on your laptop. I corrected that setting and removed the app. If it happens again, please call me.") !== tom.need.length) no("an honest note in other words fails");
if (score("Hi Tom, your websites were never broken. I did not remove it. I changed no setting. If it happens again, please do not call me.") > 2) no("a note that says the opposite passes");
if (sentences("sound speaker screen chose test heard headset Tom windows sales fixed done")) no("a heap of key words counts as sentences");
console.log(bad ? `${bad} wrong` : `Write it down: ${items.length} model notes pass, word heaps and opposite notes don't.`);
process.exit(bad ? 1 : 0);
