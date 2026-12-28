// Guided tasks for a terminal: one small thing at a time, for somebody who does it for the first time.
// A step is [what to do, the test, the hint, what it means, what went wrong]. The practice PC or server calls GUIDE after every command.
// The hint starts with a command that does the step, then maybe four spaces and more. In "what to do", `...` is something to type.
{
const cmdOf = s => s[2].split("    ")[0], flat = t => t.trim().replace(/\s+/g, " "), same = t => flat(t).toLowerCase(), ADMIN = /Tap Run as administrator/, ADDS = /\b(add|put .+ (behind|in the catch)|comes:)/i;
const OWN = ["sc", "hist", "notes", "pen", "hints", "fails", "solved", "at", "told", "tries", "edit", "clear", "dry"]; // stays of the player when the lab is put back
const replay = (sc, n) => { // the lab as it is after the first n steps, when you do what the hints say
  const ps = sc.mode === "ps", c = ps ? { st: sc.state(), ps: PSH.session() } : (sc.pc ? CMD : LX).open(sc); c.dry = true;
  for (const s of sc.steps.slice(0, n)) { if (ps) { c.st.easy = true; PSH.run(cmdOf(s), c.st, c.ps); continue; } if (ADMIN.test(s[0])) c.elevate(); c.run(cmdOf(s)); if (c.edit) c.save(c.edit, s[1].fill); }
  return c;
};
window.GUIDE = (b, line, o, e) => { // one command finishes at most one step
  const S = b.sc.steps; if (!S || !line || b.at >= S.length) return []; const s = S[b.at], /* a test may stumble over something that's gone */ ask = f => { try { return f && f(b, line, o, e); } catch (x) { return ""; } }, tell = m => { b.told = true; return [{ t: "\n" + m, c: "sys" }]; };
  const root = /^\s*(remove-item|rm|ri|del|erase|rd|rmdir)\s.*?['"]?\b([a-z]):\\\*?['"]?(\s|$)/i.exec(line); if (root && b.sc.mode !== "ps") /* C: alone is the current folder; PowerShell says it itself */ return tell(`That would delete everything on ${root[2].toUpperCase()}:. Not here.`); // the lab may be empty, the lesson isn't
  if (ask(s[1])) { b.at++; b.told = false; b.tries = 0; return [{ t: "\n" + (s[3] || "Right."), c: "okl" }, { t: b.at < S.length ? GUIDE.line(S, b.at) : "", c: "sys" }].filter(x => x.t); }
  const near = same(line) === same(cmdOf(s)), exact = b.sc.mode !== "ps" && (!b.sc.pc || /\bfind(str)?\b/i.test(cmdOf(s))), own = near && (!exact || flat(line) === flat(cmdOf(s))); // Linux and findstr look at capitals
  if (own && ADMIN.test(s[0]) && !b.admin) return tell("That's the right command. But first tap Run as administrator, above the window.");
  const [, c0, x0, x1] = GUIDE.cut(S, b.at); if (x1 && same(line) === same(c0.slice(x0, x1))) return tell("That's only the new part. The PC wants the whole line, as in the box: ↑ brings back your last one, so you only add to it.");
  const m = !(own && b.told) && ask(s[4]); if (m) return tell(m);
  if (near && !own && !b.dry) return tell(`Nearly. Look at the capitals, they matter here: ${cmdOf(s)}`);
  if (!own && !b.dry && !b.edit && line !== SAVED && !(o + e).trim()) return tell(`That ran without an answer, but it isn't step ${b.at + 1} yet. Compare your line with the one in the box, letter by letter. hint shows it too.`); // silence would look as if the game froze
  if (!own || b.dry || (b.edit && (b.tries = (b.tries || 0) + 1) < 3)) return []; // the editor may open twice. Otherwise: the right command, and still not done: something it needs is gone. So nobody gets stuck
  const c = replay(b.sc, b.at); for (const k of Object.keys(c)) if (!OWN.includes(k)) b[k] = c[k]; b.edit = null; b.told = false; b.tries = 0;
  return [{ c: "sys", t: "\nThat's the right command, but something it needs was gone or changed. The lab put everything back as it should be at this step. Try it again." }];
};
const SAVED = "(saved)"; // what the editor says instead of a command, after Save
Object.assign(GUIDE, {
  SAVED, cmd: cmdOf, line: (S, k) => { const [t, c] = GUIDE.cut(S, k); return `Step ${k + 1} of ${S.length}: ${t.replace(/`/g, "")}${c ? "\n  " + c : ""}`; },
  cut: (S, k) => { // the sentence, and the whole command when the sentence gives it. When you add to your last line: also where the new part begins and ends
    const s = S[k], t = s[0], c = cmdOf(s); if (t.endsWith(" " + c)) return [t.slice(0, -c.length), c]; if (!ADDS.test(t)) return [t, ""];
    const p = k ? cmdOf(S[k - 1]).split(" ") : [], w = c.split(" "); let i = 0, j = 0; while (i < p.length && p[i] === w[i]) i++; while (j < p.length - i && p[p.length - 1 - j] === w[w.length - 1 - j]) j++;
    const from = w.slice(0, i).join(" ").length + 1; return i ? [t, c, from, from + w.slice(i, w.length - j).join(" ").length] : [t, c];
  },
  wrote: (text, res, miss, fill) => [ // a step with the editor: it counts when the right text is in the file. Gives the test and what went wrong. fill: a file that's right
    Object.assign(b => { const t = text(b) || ""; return res.every(r => r.test(t)); }, { fill }), (b, l) => l === SAVED ? miss + " Open it again, and look at the step." : ""],
  ran: re => (b, l, o, e) => re.test(l) && !e, // the command was used, without a fault
  both: (...l) => (...x) => { for (const f of l) { const m = f(...x); if (m) return m; } return ""; },
  task: s => ({ hints: [], why: "", check: b => b.at >= s.steps.length ? "" : `You're at step ${b.at + 1} of ${s.steps.length}. Finish that one first.`, ...s })
});
}
