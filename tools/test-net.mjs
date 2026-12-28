// The network builder without a browser: every assignment can be solved, every step of the solution is needed, and messages stop where they would in real life.
//   node tools/test-net.mjs
globalThis.window = globalThis;
await import(new URL("../web/netbuild.js", import.meta.url));
let bad = 0; const no = m => { bad++; console.log("WRONG " + m); };
for (const [kind, list] of [["basic", NB.basic], ["adv", NB.adv]]) list.forEach((make, k) => {
  for (let round = 0; round < 60; round++) { // the addresses and faults are different each time
    const t = make(), run = skip => { const n = NB.fresh(t); try { t.solve.forEach((s, x) => x !== skip && NB.apply(n, s)); } catch (e) { return "stuck: " + e.message; } return NB.judge(n, t); };
    const start = NB.judge(NB.fresh(t), t);
    if (!start) return no(`${t.title}: solved without doing anything`); const m = run(-1); if (m) return no(`${t.title}: the solution fails: ${m}`);
    for (let x = 0; x < t.solve.length; x++) if (!run(x)) return no(`${t.title}: also passes without ${JSON.stringify(t.solve[x])}`);
    if (!t.hints.length || !t.why) return no(t.title + ": no hints or no why");
  }
});
// Small networks with a known outcome
const net = (kit, ops) => { const n = NB.fresh({ kit }); kit.forEach(([, x]) => NB.apply(n, ["put", x])); ops.forEach(o => NB.apply(n, o)); return n; };
const expect = (what, n, a, b, ok, re) => { const r = NB.test(n, a, b), t = r.steps.join(" | "); if (r.ok !== ok || (re && !re.test(t))) no(`${what}: ${r.ok} ${t}`); };
const two = (a, b) => net([["pc", "A"], ["pc", "B"], ["switch", "S"]], [["cable", "A", "S"], ["cable", "B", "S"], ["set", "A", a], ["set", "B", b]]);
expect("same network", two({ ip: "10.0.0.1" }, { ip: "10.0.0.2" }), "A", "B", true);
expect("other network", two({ ip: "10.0.0.1" }, { ip: "10.0.1.2" }), "A", "B", false, /no gateway/);
expect("same address", two({ ip: "10.0.0.1" }, { ip: "10.0.0.1" }), "A", "B", false, /Two devices use/);
expect("one-sided mask", two({ ip: "10.0.0.1", mask: "8" }, { ip: "10.0.1.2", mask: "24" }), "A", "B", false, /answer has to come back/);
expect("no address", two({ ip: "10.0.0.300" }, { ip: "10.0.0.2" }), "A", "B", false, /isn't an address/);
expect("name of the network", two({ ip: "10.0.0.0" }, { ip: "10.0.0.2" }), "A", "B", false, /name of the network/);
expect("broadcast", two({ ip: "10.0.0.63", mask: "26" }, { ip: "10.0.0.2", mask: "26" }), "A", "B", false, /everybody at once/);
expect("no DHCP", two({ dhcp: true }, { ip: "10.0.0.2" }), "A", "B", false, /169\.254/);
const vl = (a, b, r) => net([["pc", "A"], ["pc", "B"], ["switch", "S"], ["switch", "T"]], [["cable", "A", "S"], ["cable", "S", "T"], ["cable", "B", "T"], ["set", "A", { ip: "10.0.0.1" }], ["set", "B", { ip: "10.0.0.2" }], ["set", "S", { "vlan:A": a, "vlan:T": r }], ["set", "T", { "vlan:B": b, "vlan:S": r }]]);
expect("VLAN over a trunk", vl("10", "10", "trunk"), "A", "B", true); expect("other VLAN", vl("10", "20", "trunk"), "A", "B", false); expect("no trunk, VLAN 1 in between", vl("10", "10", "1"), "A", "B", false); expect("VLAN 1 over a trunk", vl("1", "1", "trunk"), "A", "B", true);
{ const n = net([["pc", "A"], ["pc", "B"], ["switch", "S"], ["switch", "T"], ["switch", "U"]], [["cable", "S", "T"], ["cable", "T", "U"], ["cable", "U", "S"], ["cable", "A", "S"], ["cable", "B", "U"], ["set", "A", { ip: "10.0.0.1" }], ["set", "B", { ip: "10.0.0.2" }]]); expect("a ring of switches", n, "A", "B", true); }
{ const n = net([["pc", "A"], ["pc", "B"], ["router", "R"], ["router", "Q"]], [["cable", "R", "Q"], ["cable", "A", "R"], ["cable", "B", "Q"], ["set", "R", { "p1.ip": "10.0.0.1", "p2.ip": "10.1.0.1", "r1.net": "10.2.0.0", "r1.via": "10.0.0.2" }], ["set", "Q", { "p1.ip": "10.0.0.2", "p2.ip": "10.3.0.1", "r1.net": "10.2.0.0", "r1.via": "10.0.0.1" }], ["set", "A", { ip: "10.1.0.5", gw: "10.1.0.1" }], ["set", "B", { ip: "10.3.0.5", gw: "10.3.0.1" }]]);
  expect("no route", n, "A", "B", false, /don't know the way/); NB.apply(n, ["set", "B", { ip: "10.2.0.5", gw: "10.2.0.1" }]); expect("circles", n, "A", "B", false, /circles/); }
for (const [a, b, re] of [["Internet", "S", /goes into a router/], ["A", "A", /two devices/], ["A", "S", /already/], ["B", "A", /no free port/]]) { const n = net([["net", "Internet"], ["pc", "A"], ["pc", "B"], ["switch", "S"]], [["cable", "A", "S"]]); if (!re.test(NB.cable(n, a, b))) no(`cable ${a} to ${b}`); }
// Solutions that work, but not the way the assignment asks; and a public DNS server, that everybody may use
const redo = (list, k, change) => { const t = list[k](), n = NB.fresh(t); change(t.solve).forEach(o => NB.apply(n, o)); return NB.judge(n, t); };
const swap = (o, a, b) => JSON.parse(JSON.stringify(o).split(a).join("\u0001").split(b).join(a).split("\u0001").join(b));
if (!redo(NB.basic, 0, s => [...s.filter(o => o[0] !== "cable"), ["cable", "Ada", "Ben"]])) no("Two desks passes without the switch");
if (!redo(NB.basic, 2, s => s.map(o => o[1] === "Cas" && o[0] === "cable" ? ["cable", "Cas", "Switch 0"] : o))) no("Two floors passes on one switch");
if (!redo(NB.basic, 2, s => JSON.parse(JSON.stringify(s).replace(/\.1"/g, '.254"')))) no("Two floors passes with the router on .254");
if (!redo(NB.basic, 4, s => s.map(o => o[1] === "Server" && o[0] === "set" ? ["set", "Server", { ...o[2], "n1.ip": o[2].gw, "n2.name": "x", "n2.ip": o[2].ip }] : o))) no("the name may point to the router");
if (!redo(NB.adv, 1, s => swap(s, '"10.0.0.1"', '"10.0.0.2"'))) no("Two branches passes with the line the other way round");
for (const dns of ["8.8.8.8", "1.1.1.1"]) { const m = redo(NB.basic, 1, s => [...s, ["set", "Router", { "p1.dns": dns }]]); if (m) no(`${dns} is a real DNS server: ${m}`); }
// A fix left out, alone or together with others, never passes (a player once skipped two that hid each other)
for (const [kind, list] of [["basic", NB.basic], ["adv", NB.adv]]) list.forEach(make => { for (let round = 0; round < 30; round++) { const t = make(); if (t.solve.length > 6) return;
  for (let m = 1; m < 2 ** t.solve.length - 1; m++) { const n = NB.fresh(t); try { t.solve.forEach((s, x) => !(m >> x & 1) && NB.apply(n, s)); } catch { continue; } if (!NB.judge(n, t)) return no(`${t.title}: passes without ${JSON.stringify(t.solve.filter((s, x) => m >> x & 1))}`); } } });
{ const t = NB.basic[5](), n = NB.fresh({ kit: t.kit }), N = t.brief.match(/192\.168\.\d+/)[0]; t.kit.forEach(([, x]) => NB.apply(n, ["put", x])); [["cable", "Router", "Switch"], ["cable", "Ada", "Switch"], ["set", "Router", { "p1.ip": N + ".1" }], ["set", "Ada", { ip: N + ".11", gw: N + ".1" }], ["set", "Printer", { ip: N + ".1" }]].forEach(o => NB.apply(n, o));
  expect("printer unplugged with the router's address", n, "Ada", "Printer", false, new RegExp(`Two devices use ${N}\\.1: Router and Printer`)); }
{ const t = NB.basic[5](), n = NB.fresh({ kit: t.kit }), N = t.brief.match(/192\.168\.\d+/)[0]; t.kit.forEach(([, x]) => NB.apply(n, ["put", x])); [["cable", "Router", "Switch"], ["cable", "Ada", "Switch"], ["cable", "Printer", "Switch"], ["set", "Router", { "p1.ip": N + ".1", "p1.dhcp": true, "p1.from": N + ".100", "p1.to": N + ".199" }], ["set", "Ada", { dhcp: true }], ["set", "Printer", { ip: N + ".150", gw: N + ".1" }]].forEach(o => NB.apply(n, o));
  expect("typed address inside the DHCP range", n, "Ada", "Printer", false, /inside the DHCP range of Router/); }
expect("no address, typed", two({}, { ip: "10.0.0.2" }), "B", "A", false, /type one under Address/);
{ const t = NB.basic[1](), n = NB.fresh(t); t.solve.filter(o => o[1] !== "Ada" || o[0] !== "set").forEach(o => NB.apply(n, o)); if (!/Tick "Get an address automatically" on Ada's PC/.test(NB.judge(n, t))) no("no address, automatic: " + NB.judge(n, t)); }
// The Network lab: every command of its Commands list answers in every fault, also after the fix
{ const src = (await import("node:fs")).readFileSync(new URL("../web/game.js", import.meta.url), "utf8"), part = src.slice(src.indexOf("/* Windows network lab */"), src.indexOf("/* sysadmin servers */"));
  const { WIN, WIN_HELP } = new Function(part + "; return { WIN, WIN_HELP };")();
  await import(new URL("../web/data.js", import.meta.url)); const find = x => Array.isArray(x) ? x.map(find).find(Boolean) : x && typeof x === "object" ? (x.id === "netlab" && x.scen ? x : Object.values(x).map(find).find(Boolean)) : null, lab = find(GAME.stages);
  const cmds = [...WIN_HELP.split("\n").filter(l => /^[a-z]/.test(l) && !/^also:/i.test(l)).map(l => l.split(/\s{2,}/)[0].trim()), "netsh", "check"];
  if (cmds.length < 15) no("WIN_HELP: only " + cmds.length + " commands found");
  const say = (c, sc, raw) => { const argv = raw.match(/"[^"]*"|\S+/g).map(x => x.replace(/"/g, "")); return WIN[sc.id](c, argv[0].toLowerCase(), argv.slice(1), raw); };
  for (const sc of lab.scen) { const all = { st: JSON.parse(JSON.stringify(sc.state)), notes: [], pen: 0, fails: 0 };
    for (const raw of [...cmds, ...cmds]) for (const c of [{ st: JSON.parse(JSON.stringify(sc.state)), notes: [], pen: 0, fails: 0 }, all]) { const r = say(c, sc, raw); // fresh, and all in a row
      if (r === undefined || /not recognized|undefined|NaN/.test(r)) no(`Network lab, ${sc.title}: ${raw} gives ${r}`); else if (/^tracert/.test(raw) && !/Tracing route|Unable to resolve/.test(r)) no(`Network lab, ${sc.title}: tracert gives ${r.slice(0, 60)}`); } }
  const dhcp = lab.scen.find(x => x.id === "dhcp"), c = { st: JSON.parse(JSON.stringify(dhcp.state)), notes: [], pen: 0, fails: 0 }, gw = src.match(/cmd: "ping (\d+\.\d+\.\d+\.\d+)"/)[1];
  if (!say(c, dhcp, "ipconfig /renew").includes("Default Gateway . . . . . . . . . : " + gw)) no("the example pings " + gw + ", which isn't the gateway Maria's PC gets"); }
console.log(bad ? `${bad} problems` : "All network checks passed"); process.exitCode = bad ? 1 : 0;
