// Write it down: every model note passes its own check, a heap of key words or a note that says the opposite does not.
import fs from "node:fs"; import vm from "node:vm";
const web = new URL("../web/", import.meta.url), read = f => fs.readFileSync(new URL(f, web), "utf8");
const ctx = { window: { GAME: {} } }; vm.createContext(ctx); vm.runInContext(read("data.js"), ctx);
const src = read("game.js"), take = re => { const m = src.match(re); if (!m) throw new Error("not found in game.js: " + re); return m[0].replace(/^const /gm, "var "); };
vm.runInContext([/const LINK = [^\n]*/, /const NEG = [^\n]*/, /const saysIt = [^\n]*/, /const sentences = [^\n]*/].map(take).join("\n"), ctx);
const { sentences, saysIt } = ctx, items = ctx.window.GAME.stages.flatMap(s => s.jobs).filter(j => j.kind === "write").flatMap(j => j.items);
let bad = 0; const no = m => { bad++; console.log("WRONG " + m); };
// Honest notes in a beginner's own words, more than one per task: all of them must pass.
const HONEST = {
  "Close this ticket": ["Outlook asked Sara for her password again and again. An old password was saved in Windows and Outlook did not clear it by itself. I took the old one out of Credential Manager. She tested it for ten minutes.", "Sara got a password prompt in Outlook all the time. An old saved password in Credential Manager caused it. I deleted it and she signed in once. I checked for ten minutes and it didn't ask again.", "Outlook kept asking for the password. The cause was a stored credential from before. I removed that entry. Sara worked for a while without a new prompt, so it works."],
  "Escalate this ticket to the network team": ["Eight laptops on floor 2 lost the network at 09:10. All have an address that starts with 169.254. It is not the cables or the wall sockets. The first floor works. Orders are waiting. The team lead knows.", "Since 9:10 eight users on the second floor have no IP address, so DHCP doesn't answer them. I checked the cables and the first floor is fine. Sales can't work."],
  "Explain the fix without jargon": ["Hi Tom, the internet was broken on your laptop because an old program changed a setting. I put the setting back and removed the program. If it happens again, call me.", "Hi Tom, websites didn't open because an app sent your laptop to the wrong place. I fixed that and uninstalled the app. Let me know if it comes back."],
  "Announce an outage": ["Email doesn't work for the whole company since 10:20. You can't send or receive anything. We don't know the cause yet, but we're not waiting: the team is on it. Teams and the phones have no problem. Please don't call the helpdesk about this. The next update is at 11:00.", "Email is not working for the whole company since 10:20. Teams chat and phone still work. We do not know the cause yet, but the team is working on it. You get the next update at 11:00.", "Outlook is down for everyone. Please use Teams or the phone for urgent things. We are working on it. Next update at eleven."],
  "Write a short article for the next technician": ["Users say the printer is offline. The printer moved and got a new address, so the PCs still use the old IP. Open the printer properties, go to Ports and type in the new address. Print a test page to check it.", "Symptom: it won't print. Cause: the old address is still in the port. Steps: in the printer settings, add a port with the new IP. Check: a test page comes out."],
  "Tell a user it takes longer": ["Hi Anna, the repair of your screen takes longer: the part comes on Thursday. You can borrow a spare laptop today. I will call you when it is ready.", "Hi Anna, your display is not fixed yet because the part is late. It should be done Thursday. Take a loan laptop for now. I'll let you know on Thursday at noon."],
  "Say no, and offer something better": ["Hi Joris, I can't give you admin rights, because that is a security rule. I can install the PDF tool for you. Please leave your laptop on at 16:00.", "Hi Joris, admin rights are not possible: the policy protects all laptops. I will put the tool on your laptop myself today at 4 pm, so keep it switched on."],
};
for (const it of items) {
  if (!sentences(it.model)) no(`${it.title}: the model note isn't seen as sentences`);
  for (const [what, re] of it.need) if (!saysIt(it.model, re, what)) no(`${it.title}: the model note misses "${what}"`);
  const h = HONEST[it.title]; if (!h) no(`${it.title}: no honest notes in this test`);
  for (const t of h || []) { if (!sentences(t)) no(`${it.title}: an honest note isn't seen as sentences: ${t}`); for (const [what, re] of it.need) if (!saysIt(t, re, what)) no(`${it.title}: an honest note misses "${what}": ${t}`); }
}
const tom = items.find(it => /^Hi Tom, websites/.test(it.model)), did = tom.need.find(n => /what you did/i.test(n[0]));
if (saysIt("Hi Tom, your websites were never broken. I did not remove it. I changed no setting. If it happens again, please do not call me.", did[1], did[0])) no('"I did not remove it" counts as what you did');
const ret = tom.need.find(n => /if it returns/i.test(n[0])); if (saysIt("If it happens again, please do not call me.", ret[1], ret[0])) no('"do not call me" counts as what to do if it returns');
if (!saysIt("If it happens again, don't hesitate to call me.", ret[1], ret[0])) no('"don\'t hesitate to call me" is missed');
const lisa = items.find(it => /^Hi Lisa/.test(it.model)), flip = "Hi Lisa, the new screen part is not delayed and won't come on Thursday. There is no loan laptop for you today. I will not call you on Thursday.";
for (const n of lisa.need.filter(n => /can do now|hears from you/i.test(n[0]))) if (saysIt(flip, n[1], n[0])) no(`a turned-around note to Lisa counts for "${n[0]}"`);
if (sentences("sound speaker screen chose test heard headset Tom windows sales fixed done")) no("a heap of key words counts as sentences");
console.log(bad ? `${bad} wrong` : `Write it down: ${items.length} model notes and ${Object.values(HONEST).flat().length} honest notes pass, a word heap and "I did not do it" don't.`);
process.exit(bad ? 1 : 0);
