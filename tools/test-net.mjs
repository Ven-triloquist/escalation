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
console.log(bad ? `${bad} problems` : "All network checks passed"); process.exitCode = bad ? 1 : 0;
