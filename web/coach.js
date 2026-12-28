/* Help on the spot, for people who see a screen for the first time:
   - COACH.jobs: a guided example before a job with a new kind of screen. It points at what to tap, one step at a time. No clock, no score.
   - aids(): what costs points, and the words on the screen with their meaning (words.js).
   Uses the helpers of game.js when it runs. */
let demo = false; // a guided example is on screen: fixed tasks, nothing is remembered
const COACH = { jobs: {} };

/* One step: { t: what to do, at: what to tap (selector or function), fill: what goes in that field, cmd: a command to type }. Only text: a button "Next". */
COACH.run = (el, steps, end) => {
  const bar = document.createElement("div"); bar.className = "coach"; el.after(bar);
  let i = 0, aim = null, timer = 0;
  const find = s => typeof s === "function" ? s(el) : $(s, el), over = () => { clearInterval(timer); bar.remove(); };
  const point = () => { const s = steps[i], x = s.at ? find(s.at) : s.cmd ? $("#tIn", el) : null; if (x === aim && (!x || x.isConnected)) return; if (aim) aim.classList.remove("aim"); aim = x; if (x) { x.classList.add("aim"); x.scrollIntoView({ block: "center" }); } };
  const show = () => {
    const s = steps[i];
    bar.innerHTML = `<p role="status"><strong>Step ${i + 1} of ${steps.length}.</strong> ${esc(s.t)}${s.cmd ? ` <code>${esc(s.cmd)}</code>` : ""}</p>${s.fill != null || s.cmd ? '<button class="mini" id="coFill">Type it for me</button>' : s.at ? "" : '<button class="btn" id="coNext">Next</button>'}`;
    if (s.look) { const x = find(s.look); if (x) x.scrollIntoView({ block: "center" }); }
    const f = $("#coFill", bar), n = $("#coNext", bar); if (n) n.onclick = next;
    if (f) f.onclick = () => { point(); if (!aim) return; aim.value = s.cmd || s.fill; if (s.cmd) return $("#tForm", el).requestSubmit(); for (const e of ["input", "change"]) aim.dispatchEvent(new Event(e, { bubbles: true })); };
    point();
  };
  const next = () => { if (aim) aim.classList.remove("aim"); aim = null; i++; if (i < steps.length) show(); else { over(); end(); } };
  const no = e => { e.preventDefault(); e.stopImmediatePropagation(); bar.classList.remove("again"); void bar.offsetWidth; bar.classList.add("again"); };
  el.addEventListener("click", e => {
    if (!bar.isConnected || !e.target.closest("button,input,select,textarea,label,a,summary")) return;
    const s = steps[i]; if (!aim || !aim.contains(e.target)) return no(e);
    if (s.fill == null && !s.cmd) setTimeout(next, 0);
  }, true);
  el.addEventListener("input", e => { const s = steps[i]; if (bar.isConnected && s.fill != null && e.target === aim && aim.value.trim().toLowerCase() === String(s.fill).toLowerCase()) setTimeout(next, 0); }, true);
  el.addEventListener("submit", e => { const s = steps[i]; if (!bar.isConnected) return; if (!s.cmd || $("#tIn", el).value.trim().toLowerCase() !== s.cmd.toLowerCase()) return no(e); setTimeout(next, 0); }, true);
  timer = setInterval(() => { if (!bar.isConnected) return clearInterval(timer); point(); }, 200); // a screen that draws itself again keeps its pointer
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
  triage: j => ({ play: el => classify(el, { ...j, ask: 1, items: [{ text: "My mouse is broken. I have a spare one, but can I get a new one this week?", p: "P4", r: "Fix at L1", why: "One person, who can go on working with the spare mouse. No hurry, and you can hand out a mouse yourself." }] }, () => {}),
    steps: [{ t: "Read the ticket. Ask yourself two things: how many people can't work, and how much hurry is there?", look: ".note" }, { t: "One person, with a spare mouse. That can wait, so tap P4.", at: '[data-v="P4"]' }, { t: "Who can solve this? You can hand out a mouse yourself.", at: '[data-v="Fix at L1"]' }, { t: "Submit. You get points for the priority and for the right place.", at: "#clSub" }, { t: "Below stands why. Read it, also when you were right.", look: ".fbx" }] }),
  write: j => { const model = "Tom had no sound in his headset. Cause: Windows used the speakers of the screen. Chose the headset. Tom heard the test sound."; return { play: el => writeJob(el, [{ kind: "Ticket note", title: "Close this ticket", facts: ["Tom, Sales. No sound in his headset.", "Windows used the speakers of the screen.", "You chose the headset.", "Tom heard the test sound."], need: [["What the user reported", "sound"], ["The cause", "speaker|screen"], ["What you did", "chose|chosen|set"], ["How you know it works", "test|heard"]], model }], () => {}),
    steps: [{ t: "These are the facts. A colleague must understand your note without calling you.", look: ".note" }, { t: "The list says what has to be in it. In this example you can let it be typed for you.", at: "#wrT", fill: model }, { t: "Check it. The game looks for each point of the list.", at: "#wrGo" }, { t: "Every point is found. In the job you write it yourself, in your own words.", look: ".fbx" }] }; },
  shift: j => ({ play: el => shift(el, () => {}),
    steps: [{ t: "This is the queue: tickets that wait for you. In this example the clock stands still. Tap the ticket.", at: ".qt" }, { t: "First the priority. One person is held up, so P3. Each priority has its own time to close.", at: '[data-p="P3"]' }, { t: "Now find the cause. Every check takes a little time from the clock.", at: '[data-c="0"]' }, { t: "The sound goes to the screen. Look at the setting.", at: '[data-c="1"]' }, { t: "You know the cause, so fix it.", at: '[data-f="0"]' }, { t: "Last, choose the note that tells a colleague what it was, what you did and how you know it works.", at: '.desk [data-n="0"]' }, { t: "Closed. In the job six tickets come in one after another. Take the highest priority first, and use Pause when you need it.", look: ".desk" }] }),
  dispatch: j => {
    const D = G.dispatch, s = D.skills.hw ? "hw" : Object.keys(D.skills)[0], top = D.techs.findIndex(t => t.sk[s] === 3), low = D.techs.findIndex((t, i) => t.sk[s] <= 2 && i !== top), n = i => D.techs[i].n;
    COACH.board = [{ t: "The scanners at the front desk stopped, and visitors are waiting", p: "P2", s }, { t: "Clean the spare keyboards this week", p: "P4", s, train: true }];
    return { play: el => dispatch(el, 2, () => {}), steps: [{ t: `This ticket has a priority and asks for one skill: ${D.skills[s]}. The dots show how good everybody is at it.`, look: ".note" }, { t: `P1 and P2 go to the strongest person who has room. That's ${n(top)}: three dots and no open tickets.`, at: `[data-t="${top}"]` }, { t: "The game says how good your choice was.", look: ".fb" }, { t: `This one has no hurry: good for training. Give it to someone who is still learning, such as ${n(low)}.`, at: `[data-t="${low}"]` }] };
  },
  ad: j => ({ play: el => adGame(el, () => {}), kinds: ["unlock", "unverified", "leaver"],
    steps: [{ t: "Here is a request. The numbers show how many there are. Read it.", look: ".rqt" }, { t: "Find the person in the list and tap the name.", at: named(".ubtn") }, { t: "Below you see the account. It's locked, so unlock it.", at: "#aUnlock" }, { t: "The work is done, so say so. The game checks it right away.", at: "#rqDone" }, { t: "The next one. The caller can't prove who they are. You don't help with that, however much hurry there is.", look: ".rqt" }, { t: "So tap Decline.", at: "#rqDec" }, { t: "Somebody left. The account must be blocked and moved to the folder Leavers. First the name.", at: named(".ubtn") }, { t: "Disable blocks the account. The mail stays.", at: "#aToggle" }, { t: "Choose the folder Leavers.", at: "#aOu", fill: "Leavers" }, { t: "And move the account.", at: "#aMove" }, { t: "Done.", at: "#rqDone" }, { t: "Everything has an answer. Submit your work.", at: "#rqSub" }] }),
  m365: j => ({ play: el => m365(el, () => {}), kinds: ["licence", "mfaoff"],
    steps: [{ t: "A ticket, as in Directory admin. This is the same work, but in the cloud. Read it.", look: ".rqt" }, { t: "Tap the name of the person.", at: named("[data-u]") }, { t: "Below stands everything about this account. No licence, so no Word and no mail. A licence needs a country first.", at: '[data-a="loc"]' }, { t: "Now the licence.", at: '[data-a="lic"]' }, { t: "Done. The game checks it right away.", at: "#rqDone" }, { t: "This one asks to switch off a protection. MFA is the second check when you sign in.", look: ".rqt" }, { t: "That makes the account easy to break into. Tap Decline.", at: "#rqDec" }, { t: "Submit your work.", at: "#rqSub" }] }),
  netbuild: j => {
    const t = NB.basic[0](), say = { put: x => `Put ${x[1]} on the plan.` }, steps = [{ t: "Read what the network must do. The part after the last dot is the number of a device.", look: ".note" }]; let mode = "look";
    const to = m => { if (mode !== m) { mode = m; steps.push({ t: m === "cable" ? "Now the cables. Tap Cable." : "Tap Look, to see the settings of a device.", at: `[data-m="${m}"]` }); } }, tap = (n, t) => steps.push({ t, at: `.nbmap [data-d="${n}"]` });
    for (const [k, a, b] of t.solve) if (k === "put") steps.push({ t: say.put([k, a]), at: `[data-put="${a}"]` }); else if (k === "cable") { to("cable"); tap(a, `A cable has two ends. First tap ${a}.`); tap(b, `Then tap ${b}.`); } else { to("look"); tap(a, `Tap ${a}, to give that PC an address.`); steps.push({ t: `Fill in ${b.ip}. Each device gets its own number.`, at: '.nbset [data-f="ip"]', fill: b.ip }); }
    steps.push({ t: "Test it. Testing is free.", at: '[data-g="0"]' }, { t: "They can reach each other. Hand in.", at: "#nbGo" }, { t: "Solved. In the job you do the same without help, and later with more devices.", look: ".fbx" });
    return { play: el => netbuild(el, [() => t], () => {}, UI), steps };
  },
  netlab: j => ({ play: el => shell(el, { ...j, scen: [j.scen.find(s => s.id === "dhcp")], ask: 1 }, () => {}),
    steps: [{ t: "Read the ticket. Then look at the address of the PC. Type:", cmd: "ipconfig" }, { t: "An address with 169.254 means: the PC asked for an address and got no answer. Ask again:", cmd: "ipconfig /renew" }, { t: "Now it has a real address. Can it reach another computer?", cmd: "ping 192.168.10.1" }, { t: "It answers. Say that you're done:", cmd: "check" }, { t: "Solved. Commands shows every command with an example. A hint costs points, Commands doesn't.", look: ".nx" }] }),
  trace: j => {
    const c = TRACE.cases[0](), steps = [{ t: "Something went wrong, and you find out what. Read what is known.", look: ".note" }];
    for (const a of c.ask.slice(0, 2)) { const s = c.src.findIndex(x => x[1].some(r => r.k === a.key)), r = c.src[s][1].find(x => x.k === a.key); steps.push({ t: `The question: ${a.q} You look for one line that shows it. Every button is a log, a list of what happened. Open ${c.src[s][0]}.`, at: `.trl [data-s="${s}"]` }, { t: `${a.hint} This is the line. Tap it.`, at: el => $$(".trow", el).find(b => b.textContent.includes(r.x)) }, { t: "This line answers the question.", at: "#trGo" }); }
    steps.push({ t: "Like this you go from question to question. At the end you choose what to do about it. A wrong line costs points, so read first.", look: ".trf" });
    return { play: el => traceGame(el, [() => c], () => {}, UI), steps };
  }
});

function openExample(j) {
  page({ t: "job", id: j.id }); demo = true;
  const el = frame("An example. Do what the bar below says. No clock, and nothing counts."), ex = COACH.jobs[j.id](j); demo = ex.kinds || true;
  ex.play(el);
  COACH.run(el, ex.steps, () => { stop(); touched = false; demo = false; ready(el, j, "Now you know how this screen works", "The job works the same, but you choose yourself."); });
}

/* ---------- what costs points, said before you start ---------- */
const COST = {
  classify: j => j.fields.some(f => f.near) ? "One step beside the right priority still gives half the points." : "",
  trouble: () => "Find the cause first: a wrong fix costs 25 points, a fix without knowing the cause 30. Every minute over the target time costs 4.",
  shift: () => "Per ticket: priority 20 points, the fix 50, closed in time 20, a good note 10. A wrong fix costs 15, a skipped check 25. One minute of work is four seconds on the clock.",
  shell: j => `A hint costs ${j.mode === "srv" ? 12 : 15} points, ${j.mode === "linux" ? "a wrong answer 5" : "asking for a check too early 10"}.${j.mode === "srv" ? " Being over the target time costs a few." : ""} Steps on the screen are free.`,
  ad: () => "Right the first time: full points. After \"not right yet\": half. Deleting an account costs 15, giving Domain Admins 25.",
  m365: () => "Right the first time: full points. After \"not right yet\": half. Erasing the wrong device costs 20, an exception in the sign-in rules 20.",
  portal: () => "Testing is free. Handing in when it isn't right costs 10 points, a hint 15, a setting that does damage 20.",
  netbuild: () => "Testing is free. Handing in when it isn't right costs 10 points, a hint 15.",
  trace: () => "A wrong line costs 8 points, a hint 10, a wrong decision 20, a forgotten one 15.",
  write: () => "Every point of the list counts the same. A word to avoid costs 15.",
  build: () => "A wrong try costs 6 points, so think before you tap.",
  script: () => "Run is free. A check that fails costs 10 points, a hint 15.",
  dispatch: () => "P1 and P2: the strongest person who has room. Good for training: someone who is still learning. Everybody's open tickets count too."
};

/* ---------- the words on this screen ---------- */
let wordList = null;
const wordsIn = text => {
  wordList = wordList || Object.entries(G.words || {}).map(([k, v]) => [k.split("|")[0], v, new RegExp(`(?<![\\w-])(?:${k.split("|").map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})s?(?![\\w-])`)]);
  return wordList.filter(w => w[2].test(text));
};
function aids(el, j) {
  const cost = COST[j.kind] ? COST[j.kind](j) : ""; if (cost && !demo) el.insertAdjacentHTML("beforebegin", `<p class="muted cost">${esc(cost)}</p>`);
  if (j.kind === "quiz") return; // there the words are the question
  const box = document.createElement("details"); box.className = "lesson words"; box.hidden = true; box.innerHTML = "<summary></summary><dl></dl>"; el.before(box);
  let was = "", t = 0;
  const look = () => { t = 0; if (!el.isConnected) return see1.disconnect(); const l = $(".q", el) ? [] : wordsIn(el.innerText || el.textContent), now = l.map(x => x[0]).join(", "); if (now === was) return; was = now; box.hidden = !l.length; box.firstChild.textContent = "Words on this screen: " + now; box.lastChild.innerHTML = l.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join(""); };
  const see1 = new MutationObserver(() => { t = t || setTimeout(look, 60); }); see1.observe(el, { childList: true, subtree: true }); look();
}
