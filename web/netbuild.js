// Build a network: put devices down, connect them, give them addresses, and see for every message where it goes.
//   net = { dev: [{ name, type, at, c: { field: value } }], cables: [{ a, ap, b, bp }] }     types: pc printer server switch router net
//   fields: hosts ip mask gw dns dhcp, router p1.ip p1.mask p1.dhcp p1.from p1.to p1.dns p1.only (and p1.10.ip ... for VLAN 10), r1.net r1.mask r1.via, switch vlan.3, server n1.name n1.ip
// The first half works without a browser (tools/test-net.mjs), the second half is the screen.
window.NB = (() => {
"use strict";
const num = t => { const m = /^\s*(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*$/.exec(t || ""); if (!m || m.slice(1).some(x => +x > 255)) return null; return m.slice(1).reduce((a, x) => a * 256 + +x, 0); };
const txt = n => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join("."), size = mask => 2 ** (32 - mask), first = (ip, mask) => Math.floor(ip / size(mask)) * size(mask), same = (a, b, mask) => first(a, mask) === first(b, mask);
const MASKS = [8, 16, 24, 25, 26, 27, 28, 29, 30], maskText = m => txt(2 ** 32 - size(m)), WAN = { ip: num("203.0.113.2"), mask: 30 }, ISP = { ip: num("203.0.113.1"), mask: 30 }, DNS = num("203.0.113.53"), WEB = { "www.contoso.com": num("198.51.100.20") }, OPEN = ["8.8.8.8", "8.8.4.4", "1.1.1.1", "1.0.0.1", "9.9.9.9"].map(num), PUB = [DNS, ISP.ip, ...OPEN, ...Object.values(WEB)]; // OPEN: DNS servers that everybody may use
const isHost = d => d.type === "pc" || d.type === "printer" || d.type === "server", get = (net, n) => net.dev.find(d => d.name === n), ends = (net, d) => net.cables.flatMap(k => k.a === d.name ? [{ port: k.ap, to: k.b, tp: k.bp, k }] : k.b === d.name ? [{ port: k.bp, to: k.a, tp: k.ap, k }] : []);
const PORTS = { pc: 1, printer: 1, server: 1, net: 1, switch: 8, router: 3 };
// Which port gets the cable: the line of the provider goes in the internet port, everything else in the next free one.
const freePort = (net, d, other) => { const used = ends(net, d).map(e => e.port); if (d.type === "router" && other.type === "net") return used.includes("wan") ? null : "wan"; for (let p = 1; p <= PORTS[d.type]; p++) if (!used.includes(String(p))) return String(p); return null; };
function cable(net, a, b) { // "" or why it doesn't fit
  const x = get(net, a), y = get(net, b); if (a === b) return "A cable needs two devices."; if (x.at === null || y.at === null) return "Put both devices on the plan first.";
  if (net.cables.some(k => (k.a === a && k.b === b) || (k.a === b && k.b === a))) return `${a} and ${b} are already connected.`;
  if ((x.type === "net" && y.type !== "router") || (y.type === "net" && x.type !== "router")) return "The line of the provider goes into a router. Never connect it to anything else.";
  const p = freePort(net, x, y), q = freePort(net, y, x); if (!p) return `${a} has no free port.`; if (!q) return `${b} has no free port.`;
  net.cables.push({ a, ap: p, b, bp: q }); return "";
}
const VL = ["10", "20", "30"];
// Every address a device has: hosts one, routers one per port and per VLAN.
const faces = d => {
  if (isHost(d)) return [{ d, port: "1", vlan: 0, key: "" }];
  if (d.type === "net") return [{ d, port: "1", vlan: 0, ...ISP }];
  if (d.type !== "router") return [];
  return [{ d, port: "wan", vlan: 0, ...WAN, wan: true }, ...["1", "2", "3"].flatMap(p => ["", ...VL].map(v => { const key = "p" + p + (v && "." + v), c = d.c; return { d, port: p, vlan: +v, key, ip: num(c[key + ".ip"]), mask: +(c[key + ".mask"] || 24), raw: c[key + ".ip"], dhcp: !!c[key + ".dhcp"], from: num(c[key + ".from"]), to: num(c[key + ".to"]), dns: c[key + ".dns"], only: !!c[key + ".only"] }; }))].filter(f => f.ip !== null || f.raw);
};
// Who hears a message that leaves this port? Follows cables and switches, VLAN by VLAN.
function hear(net, d, port, vlan) {
  const seen = new Set(), out = [], go = (x, p, tag) => { for (const e of ends(net, x)) if (e.port === p) arrive(get(net, e.to), e.tp, tag); };
  const arrive = (x, p, tag) => {
    const k = x.name + ":" + p + ":" + tag; if (seen.has(k)) return; seen.add(k);
    if (x.type !== "switch") { if (!(x === d && p === port)) out.push({ d: x, port: p, vlan: tag }); return; }
    const mode = q => x.c["vlan." + q] || "1", m = mode(p); if (m !== "trunk" && tag) return; const v = m === "trunk" ? tag || 1 : +m;
    for (const e of ends(net, x)) { if (e.port === p) continue; const n = mode(e.port); if (n === "trunk") go(x, e.port, v === 1 ? 0 : v); else if (+n === v) go(x, e.port, 0); }
  };
  go(d, port, vlan); return out;
}
// The addresses as they really are, after DHCP did its work.
function work(net) {
  const F = net.dev.flatMap(faces), near = f => hear(net, f.d, f.port, f.vlan).map(h => F.find(g => g.d === h.d && g.port === h.port && g.vlan === h.vlan)).filter(Boolean), given = new Map();
  for (const f of F) if (isHost(f.d)) {
    const c = f.d.c; Object.assign(f, { ip: num(c.ip), raw: c.ip, mask: +(c.mask || 24), gw: num(c.gw), gwRaw: c.gw, dns: c.dns });
    if (!c.dhcp) { if (f.ip === null && !f.raw) f.no = (net.auto || []).includes(f.d.name) ? `${f.d.name} has no address. Tick "Get an address automatically" on ${f.d.name}'s PC.` : `${f.d.name} has no address. Tap ${f.d.name} and type one under Address.`; continue; }
    const r = near(f).find(g => g.dhcp && g.ip !== null); Object.assign(f, { ip: null, raw: "", gw: null, gwRaw: "", dns: "", auto: true });
    if (!ends(net, f.d).length) f.no = `${f.d.name} has no cable.`; else if (!r) f.no = `${f.d.name} asks for an address, and nobody answers: there is no DHCP on this network. Windows then invents an address that starts with 169.254.`;
    else if (r.from === null || r.to === null || !same(r.from, r.ip, r.mask) || !same(r.to, r.ip, r.mask) || r.to < r.from) f.no = `The DHCP range on ${r.d.name} isn't right: it must lie inside the network of that port.`;
    else { const k = given.get(r) || 0; given.set(r, k + 1); if (r.from + k > r.to) f.no = `The DHCP range on ${r.d.name} is used up.`; else Object.assign(f, { ip: r.from + k, mask: r.mask, gw: r.ip, gwRaw: txt(r.ip), dns: r.dns || txt(r.ip) }); }
  }
  return { net, F, near, of: n => F.find(f => f.d.name === n && f.ip !== null) || F.find(f => f.d.name === n) };
}
const no = (steps, t) => ({ ok: false, steps: [...steps, t] });
const wrong = f => f.ip === null ? f.no || (f.raw ? `${f.d.name}: "${f.raw}" isn't an address.` : `${f.d.name} has no address.`) : f.wan || f.d.type === "net" ? "" : f.ip === first(f.ip, f.mask) ? `${f.d.name}: ${txt(f.ip)} is the name of the network itself, not an address for a device.` : f.ip === first(f.ip, f.mask) + size(f.mask) - 1 ? `${f.d.name}: ${txt(f.ip)} is the address for everybody at once (broadcast), not for one device.` : "";
// Follow one message from a device to an address. reply: the answer to an earlier message, a firewall lets that through.
function travel(W, d, dst, reply) {
  const steps = []; let at = d, came = null;
  const next = (f, ip, who) => { // hand over to ip on this network
    const l = W.near(f).filter(g => g.ip === ip); if (l.length > 1 || (l.length && f.ip === ip)) return { t: `Two devices use ${txt(ip)}. One moment it works, the next it doesn't.` };
    if (!l.length) return { t: `${who} calls for ${txt(ip)} on its own network${f.vlan ? ` (VLAN ${f.vlan})` : ""}, and nobody answers. Is the cable there, is the address right${W.net.dev.some(x => x.type === "switch" && Object.keys(x.c).length) ? ", is it the same VLAN" : ""}?` }; return { f: l[0] };
  };
  for (let hop = 0; hop < 12; hop++) {
    if (isHost(at)) {
      const f = W.F.find(x => x.d === at), w = wrong(f); if (w) return no(steps, w);
      if (W.near(f).some(g => g.ip === f.ip)) return no(steps, `Two devices use ${txt(f.ip)}. One moment it works, the next it doesn't.`);
      if (f.ip === dst) return { ok: true, steps };
      if (same(f.ip, dst, f.mask)) { steps.push(`${at.name} (${txt(f.ip)}/${f.mask}): ${txt(dst)} is on my own network, so I send it straight there.`); const n = next(f, dst, at.name); if (!n.f) return no(steps, n.t); at = n.f.d; came = n.f; if (isHost(at) || at.type === "router") return done(); continue; }
      if (f.gw === null) return no(steps, f.gwRaw ? `${at.name}: the gateway "${f.gwRaw}" isn't an address.` : `${at.name} (${txt(f.ip)}/${f.mask}): ${txt(dst)} is on another network, and I have no gateway to send it to.`);
      if (!same(f.ip, f.gw, f.mask)) return no(steps, `${at.name}: the gateway ${txt(f.gw)} isn't on my own network (${txt(first(f.ip, f.mask))}/${f.mask}), so I can't reach it.`);
      steps.push(`${at.name} (${txt(f.ip)}/${f.mask}): ${txt(dst)} is on another network, so it goes to my gateway ${txt(f.gw)}.`);
      const n = next(f, f.gw, at.name); if (!n.f) return no(steps, n.t); if (n.f.d.type !== "router") return no(steps, `${n.f.d.name} has the address of the gateway, but it isn't a router. It throws the message away.`); at = n.f.d; came = n.f; continue;
    }
    if (at.type === "net") return PUB.includes(dst) ? { ok: true, steps, net: true } : no(steps, `The provider: I don't know ${txt(dst)}. Private addresses stop here.`);
    const R = W.F.filter(f => f.d === at && f.ip !== null && ends(W.net, at).some(e => e.port === f.port)), bad = W.F.filter(f => f.d === at && !f.wan).map(wrong).find(Boolean); if (bad) return no(steps, bad);
    if (W.F.some(f => f.d === at && f.ip === dst)) return done();
    let out = R.filter(f => same(f.ip, dst, f.mask)).sort((a, b) => b.mask - a.mask)[0], via = dst;
    if (!out) {
      const rt = [1, 2, 3].map(k => ({ net: num(at.c[`r${k}.net`]), mask: +(at.c[`r${k}.mask`] || 24), via: num(at.c[`r${k}.via`]) })).filter(r => r.net !== null && r.via !== null && (r.mask === 0 || same(r.net, dst, r.mask))).sort((a, b) => b.mask - a.mask)[0];
      if (rt) { via = rt.via; out = R.find(f => same(f.ip, via, f.mask)); if (!out) return no(steps, `${at.name}: my route for ${txt(dst)} goes to ${txt(via)}, but that isn't on any of my networks.`); steps.push(`${at.name}: my list of routes says ${txt(dst)} goes to ${txt(via)}.`); }
      else if (out = R.find(f => f.wan)) { via = ISP.ip; steps.push(`${at.name}: I don't know ${txt(dst)}, so it goes out to the internet.`); }
      else return no(steps, `${at.name}: I don't know the way to ${txt(dst)}. None of my ports is on that network, and there is no route for it.`);
    } else steps.push(`${at.name}: ${txt(dst)} is on my port ${out.port}${out.vlan ? `, VLAN ${out.vlan}` : ""} (${txt(first(out.ip, out.mask))}/${out.mask}).`);
    if (came && came.only && !out.wan && !reply) return no(steps, `${at.name}: this network may only go to the internet. Blocked.`);
    const n = next(out, via, at.name); if (!n.f) return no(steps, n.t); const from = at; at = n.f.d; came = n.f; if (at.type === "net") steps.router = from; if (at.type !== "router" && at.type !== "net") return done(); if (n.f.ip === dst && at.type === "router") return done();
  }
  return no(steps, "The message goes round in circles between the routers until it's thrown away.");
  function done() { return { ok: true, steps, end: at }; }
}
function ping(W, d, dst) { // there and back
  const r = travel(W, d, dst); if (!r.ok) return r;
  const me = W.F.find(f => f.d === d && f.ip !== null), back = travel(W, r.net ? r.steps.router || d : r.end || d, me.ip, true);
  if (!back.ok) return no([...r.steps, `It arrives at ${txt(dst)}. Now the answer has to come back.`], back.steps[back.steps.length - 1]);
  return { ok: true, steps: [...r.steps, `${txt(dst)} answers.`] };
}
function name(W, d, n) { // ask DNS: { ip } or { steps }
  const me = W.F.find(f => f.d === d), w = wrong(me); if (w) return no([], w); if (!me.dns) return no([], `${d.name} has no DNS server, so it can't look up ${n}.`);
  const s = num(me.dns); if (s === null) return no([], `${d.name}: the DNS server "${me.dns}" isn't an address.`);
  const p = ping(W, d, s); if (!p.ok) return no([`${d.name} asks the DNS server ${txt(s)}: what's the address of ${n}?`, ...p.steps.slice(0, -1)], p.steps[p.steps.length - 1]);
  const own = W.F.find(f => f.ip === s && f.d.type !== "net" && !f.wan), say = `${d.name} asks the DNS server ${txt(s)}: what's the address of ${n}?`;
  if (own && own.d.type === "server") for (const k of [1, 2]) if ((own.d.c[`n${k}.name`] || "").trim().toLowerCase() === n) { const a = num(own.d.c[`n${k}.ip`]); return a === null ? no([say], `${own.d.name} knows the name ${n}, but not a good address for it.`) : { ok: true, ip: a, steps: [say, `${own.d.name}: ${n} is ${txt(a)}.`] }; }
  if (own && own.d.type !== "server" && own.d.type !== "router") return no([say], `${own.d.name} isn't a DNS server.`);
  if (own && !travel(W, own.d, DNS).ok) return no([say], `${own.d.name} doesn't know it, and can't ask on the internet.`);
  if (!own && s !== DNS && !OPEN.includes(s)) return no([say], `There is no DNS server at ${txt(s)}.`);
  return WEB[n] ? { ok: true, ip: WEB[n], steps: [say, `The answer: ${txt(WEB[n])}.`] } : no([say], `The answer: ${n} doesn't exist.${own && own.d.type === "server" ? ` It isn't in the list of ${own.d.name}.` : " A DNS server on the internet doesn't know names inside your company."}`);
}
// Two devices with one address: wrong, also when one of them has no cable right now.
const twin = (W, f) => { const pub = g => g.wan || g.d.type === "net", o = f && f.ip !== null && !pub(f) && W.F.find(g => g.d !== f.d && g.ip === f.ip && !pub(g)); return o ? `Two devices use ${txt(f.ip)}: ${o.d.name} and ${f.d.name}.` : ""; };
// One test: a device or a name as the goal.
function test(net, from, to) {
  const W = work(net), d = get(net, from); if (!d) return no([], `${from} isn't there yet.`); if (d.at == null) return no([], `${from} isn't on the plan yet.`);
  const tw = twin(W, W.F.find(f => f.d === d)); if (tw) return no([], tw);
  if (/\./.test(to)) { const n = name(W, d, to); if (!n.ok) return n; const p = ping(W, d, n.ip); return { ok: p.ok, steps: [...n.steps, ...p.steps] }; }
  const t = W.of(to); if (!t || t.d.at == null) return no([], `${to} isn't on the plan yet.`); const w = wrong(t) || twin(W, t); return w ? no([], w) : ping(W, d, t.ip);
}
const goalText = g => `${g.from} ${g.no ? "can't reach" : /\./.test(g.to) ? "opens" : "reaches"} ${g.to}`;
const judge = (net, it) => { for (const g of it.goals) { const r = test(net, g.from, g.to); if (r.ok === !!g.no) return g.no ? `${g.from} can reach ${g.to}, and that must not be possible.` : `${goalText(g)}: not yet. ${r.steps[r.steps.length - 1]}`; } const W = work(net); return W.F.map(f => twin(W, f)).find(Boolean) || (it.rule ? it.rule(net, W) : ""); };
// net.auto: the devices that should get an address by themselves.
const fresh = it => { const net = { dev: it.kit.map(([type, n]) => ({ name: n, type, at: null, c: {} })), cables: [], auto: [...(it.start || []), ...(it.solve || [])].filter(o => o[0] === "set" && o[2].dhcp).map(o => o[1]) }; (it.start || []).forEach(o => apply(net, o)); return net; };
// Steps as data: ["put", name], ["cable", a, b], ["cut", a, b], ["set", name, { field: value }]. "vlan:Ada" means the port of the switch where Ada is.
const ROWS = { net: 0, router: 0, switch: 1, server: 2, pc: 2, printer: 3 };
const spot = (net, d) => { const used = net.dev.map(x => x.at); for (let k = 0; k < 16; k++) { const c = (ROWS[d.type] * 4 + k) % 16; if (!used.includes(c)) return c; } return null; };
const field = (net, d, f) => f.startsWith("vlan:") ? "vlan." + (ends(net, d).find(e => e.to === f.slice(5)) || {}).port : f;
function apply(net, [k, a, b]) { if (k === "put") { const d = get(net, a); d.at = spot(net, d); } else if (k === "cable") { const m = cable(net, a, b); if (m) throw new Error(m); } else if (k === "cut") net.cables = net.cables.filter(c => !((c.a === a && c.b === b) || (c.a === b && c.b === a))); else { const d = get(net, a); for (const [f, v] of Object.entries(b)) d.c[field(net, d, f)] = v; } }

/* ---------- the assignments. Addresses are different every time ---------- */
const rnd = n => Math.floor(Math.random() * n), pickN = (a, n) => { a = [...a]; const o = []; while (o.length < n && a.length) o.push(a.splice(rnd(a.length), 1)[0]); return o; };
const put = l => l.map(n => ["put", n]), wire = (hub, l) => l.map(n => ["cable", n, hub]), inNet = (f, net, mask) => f && f.ip !== null && same(f.ip, num(net), mask);
const linked = (net, a, b) => net.cables.some(k => (k.a === a && k.b === b) || (k.a === b && k.b === a)), owns = (W, n, ip) => W.F.some(f => f.d.name === n && f.ip === num(ip));
const outside = (W, n) => { const f = W.of(n); return f.auto ? `${n} still gets its address by chance (DHCP). It needs a fixed one.` : W.F.some(r => r.dhcp && r.from !== null && r.to !== null && f.ip >= r.from && f.ip <= r.to) ? `${n} has a fixed address inside the DHCP range. One day a laptop gets the same address.` : ""; };
const basic = [
  () => { const n = 10 + rnd(200), N = `192.168.${n}`; return { title: "Two desks, one switch", brief: `Ada and Ben share files, without internet. Connect both PCs to the switch and give them an address in the network ${N}.0/24. That means: ${N}. and then a number from 1 to 254, different for each.`,
    kit: [["pc", "Ada"], ["pc", "Ben"], ["switch", "Switch"]], goals: [{ from: "Ada", to: "Ben" }, { from: "Ben", to: "Ada" }], rule: (net, W) => ["Ada", "Ben"].map(x => !inNet(W.of(x), N + ".0", 24) ? `${x} isn't in the network ${N}.0/24.` : W.of(x).mask !== 24 ? `${x} needs the mask 255.255.255.0 (/24).` : linked(net, x, "Switch") ? "" : `${x} isn't connected to the switch.`).find(Boolean) || "",
    solve: [...put(["Ada", "Ben", "Switch"]), ...wire("Switch", ["Ada", "Ben"]), ["set", "Ada", { ip: N + ".10" }], ["set", "Ben", { ip: N + ".11" }]],
    hints: ["Put all three on the plan. Tap Cable, then Ada, then the switch. Do the same for Ben.", `Tap Ada and fill in the address ${N}.10. Ben gets ${N}.11. The mask 255.255.255.0 is right for both.`], why: "Same network, different number: then two devices can talk without a router." }; },
  () => { const n = 10 + rnd(200), N = `192.168.${n}`; return { title: "A small office online", brief: `Two PCs must get on the internet. The router has the address ${N}.1 and hands out addresses to the PCs by itself (DHCP), so nobody has to type anything on a PC. Let it hand out ${N}.100 to ${N}.199. Leave DNS server empty: then the router does it. On each PC, tick "Get an address automatically".`,
    kit: [["net", "Internet"], ["router", "Router"], ["switch", "Switch"], ["pc", "Ada"], ["pc", "Ben"]], goals: [{ from: "Ada", to: "www.contoso.com" }, { from: "Ben", to: "www.contoso.com" }], rule: (net, W) => ["Ada", "Ben"].map(x => W.of(x).auto ? "" : `${x} has a typed address. It must come from DHCP.`).find(Boolean) || (W.F.some(f => f.d.type === "router" && f.ip === num(N + ".1")) ? "" : `The router doesn't have the address ${N}.1.`),
    solve: [...put(["Internet", "Router", "Switch", "Ada", "Ben"]), ["cable", "Internet", "Router"], ["cable", "Router", "Switch"], ...wire("Switch", ["Ada", "Ben"]), ["set", "Router", { "p1.ip": N + ".1", "p1.dhcp": true, "p1.from": N + ".100", "p1.to": N + ".199" }], ["set", "Ada", { dhcp: true }], ["set", "Ben", { dhcp: true }]],
    hints: ["The line of the provider goes into the router, the router into the switch, and both PCs into the switch.", `Tap the router. Port 1 gets ${N}.1. Turn DHCP on, from ${N}.100 to ${N}.199.`, "Set both PCs to automatic (DHCP). They then get an address, the gateway and DNS from the router."], why: "At home your box from the provider is a router, a switch and a DHCP server in one. Here you see the parts." }; },
  () => { const n = 1 + rnd(90), A = `10.${n}.1`, B = `10.${n}.2`; return { title: "Two floors, two networks", brief: `Each floor gets its own network. Ground floor (Ada): ${A}.0/24. First floor (Cas): ${B}.0/24. Each floor has its own switch and its own port on the router, and the router has .1 on both. Type the addresses yourself. Ada and Cas must reach each other.`,
    kit: [["router", "Router"], ["switch", "Switch 0"], ["switch", "Switch 1"], ["pc", "Ada"], ["pc", "Cas"]], goals: [{ from: "Ada", to: "Cas" }, { from: "Cas", to: "Ada" }], rule: (net, W) => !inNet(W.of("Ada"), A + ".0", 24) ? `Ada isn't in ${A}.0/24.` : !inNet(W.of("Cas"), B + ".0", 24) ? `Cas isn't in ${B}.0/24.` : W.of("Ada").mask !== 24 || W.of("Cas").mask !== 24 ? "Both networks are /24. Look at the masks." : !owns(W, "Router", A + ".1") || !owns(W, "Router", B + ".1") ? "The router must have .1 on both networks." : W.F.some(f => f.d.type === "router" && f.ip !== null && !f.wan && f.mask !== 24) ? "The ports of the router are /24 as well." : linked(net, "Switch 0", "Switch 1") ? "The two switches are connected to each other, so both floors are one network after all. Take that cable away." : ["Switch 0", "Switch 1"].some(s => !linked(net, s, "Router") || linked(net, s, "Ada") === linked(net, s, "Cas")) ? "Each floor needs its own switch, with its own cable to the router." : "",
    solve: [...put(["Router", "Switch 0", "Switch 1", "Ada", "Cas"]), ["cable", "Router", "Switch 0"], ["cable", "Router", "Switch 1"], ["cable", "Ada", "Switch 0"], ["cable", "Cas", "Switch 1"], ["set", "Router", { "p1.ip": A + ".1", "p2.ip": B + ".1" }], ["set", "Ada", { ip: A + ".10", gw: A + ".1" }], ["set", "Cas", { ip: B + ".10", gw: B + ".1" }]],
    hints: ["Two networks only meet in a router. Give each switch its own port on the router.", `Port 1 of the router gets ${A}.1, port 2 gets ${B}.1. Look on the plan which port goes to which switch.`, `Ada needs a gateway: ${A}.1. For Cas it's ${B}.1. Without a gateway, a PC can't leave its own network.`], why: "A PC sends everything for another network to its gateway. The router knows both sides and passes it on." }; },
  () => { const n = 10 + rnd(200), N = `192.168.${n}`; return { title: "The printer that disappears", brief: `Printing works one day and not the next. The printer has a fixed address, but the router hands out that same address to a PC. Give the printer a fixed address in ${N}.0/24 that the router never hands out.`,
    kit: [["net", "Internet"], ["router", "Router"], ["switch", "Switch"], ["pc", "Ada"], ["pc", "Ben"], ["printer", "Printer"]], start: [...put(["Internet", "Router", "Switch", "Ada", "Ben", "Printer"]), ["cable", "Internet", "Router"], ["cable", "Router", "Switch"], ...wire("Switch", ["Ada", "Ben", "Printer"]), ["set", "Router", { "p1.ip": N + ".1", "p1.dhcp": true, "p1.from": N + ".50", "p1.to": N + ".150" }], ["set", "Ada", { dhcp: true }], ["set", "Ben", { dhcp: true }], ["set", "Printer", { ip: N + ".51", gw: N + ".1" }]],
    goals: [{ from: "Ada", to: "Printer" }, { from: "Ben", to: "Printer" }, { from: "Ada", to: "www.contoso.com" }], rule: (net, W) => outside(W, "Printer") || (W.of("Ada").auto && W.of("Ben").auto ? "" : "Leave the PCs on automatic."),
    solve: [["set", "Printer", { ip: N + ".20" }]], hints: [`Tap the router. Which addresses does it hand out? From ${N}.50 to ${N}.150.`, `Give the printer something outside that range, such as ${N}.20.`], why: "Printers, servers and switches get a fixed address outside the DHCP range, or a reservation in DHCP. And you write it down." }; },
  () => { const n = 10 + rnd(200), N = `192.168.${n}`; return { title: "The server by its name", brief: `People must open the server as files.contoso.local, not as a number. The server is the DNS server of the office. Give it the fixed address ${N}.5, put the name in its list, and let the router tell every PC to ask the server. The internet must keep working.`, names: true,
    kit: [["net", "Internet"], ["router", "Router"], ["switch", "Switch"], ["server", "Server"], ["pc", "Ada"], ["pc", "Ben"]], start: [...put(["Internet", "Router", "Switch", "Ada", "Ben"]), ["cable", "Internet", "Router"], ["cable", "Router", "Switch"], ...wire("Switch", ["Ada", "Ben"]), ["set", "Router", { "p1.ip": N + ".1", "p1.dhcp": true, "p1.from": N + ".100", "p1.to": N + ".199" }], ["set", "Ada", { dhcp: true }], ["set", "Ben", { dhcp: true }]],
    goals: [{ from: "Ada", to: "files.contoso.local" }, { from: "Ben", to: "files.contoso.local" }, { from: "Ada", to: "www.contoso.com" }], rule: (net, W) => W.of("Server").ip !== num(N + ".5") || W.of("Server").auto ? `The server doesn't have the fixed address ${N}.5.` : name(W, get(net, "Ada"), "files.contoso.local").ip !== num(N + ".5") ? "The name points to another device." : W.of("Ada").auto && W.of("Ben").auto ? "" : "Leave the PCs on automatic.",
    solve: [["put", "Server"], ["cable", "Server", "Switch"], ["set", "Server", { ip: N + ".5", gw: N + ".1", "n1.name": "files.contoso.local", "n1.ip": N + ".5" }], ["set", "Router", { "p1.dns": N + ".5" }]],
    hints: [`Place the server, connect it, and give it ${N}.5 with gateway ${N}.1.`, `In the server, under DNS names: files.contoso.local with the address ${N}.5.`, `In the router, at DHCP: DNS server ${N}.5. The server asks the internet for names it doesn't know, so it needs a gateway.`], why: "DNS is the phone book. Inside a company your own server knows the names, and it asks the internet for the rest." }; },
  () => { // repair: a working office with three faults
    const n = 10 + rnd(200), N = `192.168.${n}`, X = `192.168.${n + 1}`, ok = [...put(["Internet", "Router", "Switch", "Ada", "Ben", "Cas", "Printer"]), ["cable", "Internet", "Router"], ["cable", "Router", "Switch"], ...wire("Switch", ["Ada", "Ben", "Cas", "Printer"]), ["set", "Router", { "p1.ip": N + ".1", "p1.dhcp": true, "p1.from": N + ".100", "p1.to": N + ".199" }], ["set", "Ada", { ip: N + ".11", gw: N + ".1", dns: N + ".1" }], ["set", "Ben", { ip: N + ".12", gw: N + ".1", dns: N + ".1" }], ["set", "Cas", { dhcp: true }], ["set", "Printer", { ip: N + ".20", gw: N + ".1" }]];
    const f = pickN([[["set", "Ada", { gw: N + ".254" }], ["set", "Ada", { gw: N + ".1" }]], [["set", "Ben", { ip: X + ".12" }], ["set", "Ben", { ip: N + ".12" }]], [["cut", "Printer", "Switch"], ["cable", "Printer", "Switch"]], [["set", "Ada", { dns: N + ".53" }], ["set", "Ada", { dns: N + ".1" }]], [["set", "Printer", { ip: N + ".1" }], ["set", "Printer", { ip: N + ".20" }]], [["set", "Router", { "p1.dhcp": false }], ["set", "Router", { "p1.dhcp": true }]], [["cut", "Router", "Switch"], ["cable", "Router", "Switch"]]], 3);
    return { title: "Three faults in one office", brief: `This office worked yesterday. Someone "improved" three things. The network is ${N}.0/24, the router is ${N}.1 and also the DNS server. Ada and Ben have typed addresses, Cas gets one by itself. The printer has a fixed address outside ${N}.100 to ${N}.199. Find the faults with the tests.`,
      kit: [["net", "Internet"], ["router", "Router"], ["switch", "Switch"], ["pc", "Ada"], ["pc", "Ben"], ["pc", "Cas"], ["printer", "Printer"]], start: [...ok, ...f.map(x => x[0])], goals: [...["Ada", "Ben", "Cas"].map(x => ({ from: x, to: "www.contoso.com" })), { from: "Ada", to: "Printer" }, { from: "Ben", to: "Printer" }, { from: "Cas", to: "Printer" }], rule: (net, W) => outside(W, "Printer") || (W.F.some(r => r.d.type === "router" && r.ip === num(N + ".1")) ? "" : `The router must stay ${N}.1.`), solve: f.map(x => x[1]),
      hints: ["Run every test and read the last line: it says where the message stops.", "Then tap each device: is there a cable, is the address in the right network, is the gateway right, is the DNS server right, is DHCP on?"], why: "Test, read where it stops, repair one thing, test again. That's faster than starting over." }; }
];
const adv = [
  () => { const n = 1 + rnd(90), S = `10.${n}.10`, F = `10.${n}.20`; return { title: "Two departments on one switch", vlan: true, brief: `Sales and Finance share one switch, but each needs its own network. Sales (Ada): VLAN 10, ${S}.0/24. Finance (Fay): VLAN 20, ${F}.0/24. One cable goes to the router and carries both VLANs (trunk). The router has .1 in both and hands out .100 to .199 in both (DHCP). Everyone must get online.`,
    kit: [["net", "Internet"], ["router", "Router"], ["switch", "Switch"], ["pc", "Ada"], ["pc", "Fay"]], goals: [{ from: "Ada", to: "www.contoso.com" }, { from: "Fay", to: "www.contoso.com" }], rule: (net, W) => !inNet(W.of("Ada"), S + ".0", 24) ? `Ada isn't in ${S}.0/24.` : !inNet(W.of("Fay"), F + ".0", 24) ? `Fay isn't in ${F}.0/24.` : ends(net, get(net, "Router")).length > 2 ? "One cable between the router and the switch is enough." : get(net, "Switch").c[field(net, get(net, "Switch"), "vlan:Ada")] !== "10" || get(net, "Switch").c[field(net, get(net, "Switch"), "vlan:Fay")] !== "20" ? "Ada belongs in VLAN 10, Fay in VLAN 20." : W.of("Ada").auto && W.of("Fay").auto ? "" : "The PCs must get their address by themselves.",
    solve: [...put(["Internet", "Router", "Switch", "Ada", "Fay"]), ["cable", "Internet", "Router"], ["cable", "Router", "Switch"], ...wire("Switch", ["Ada", "Fay"]), ["set", "Switch", { "vlan:Router": "trunk" }], ["set", "Switch", { "vlan:Ada": "10" }], ["set", "Switch", { "vlan:Fay": "20" }], ["set", "Router", { "p1.10.ip": S + ".1", "p1.10.dhcp": true, "p1.10.from": S + ".100", "p1.10.to": S + ".199" }], ["set", "Router", { "p1.20.ip": F + ".1", "p1.20.dhcp": true, "p1.20.from": F + ".100", "p1.20.to": F + ".199" }], ["set", "Ada", { dhcp: true }], ["set", "Fay", { dhcp: true }]],
    hints: ["Connect everything first. In the switch, the port to the router becomes a trunk, Ada's port VLAN 10 and Fay's port VLAN 20.", `In the router: port 1, VLAN 10 gets ${S}.1 and port 1, VLAN 20 gets ${F}.1. Turn DHCP on in both, with a range in the same network.`, "Set both PCs to automatic."], why: "A VLAN makes two switches out of one. The trunk carries both over one cable, with a label on every message." }; },
  () => { const n = 1 + rnd(90), A = `192.168.${n}`, B = `192.168.${n + 100}`; return { title: "Two branches, one line", routes: true, brief: `Paramaribo (Ada) has ${A}.0/24, Nickerie (Bo) has ${B}.0/24. Each branch has a router with .1 on its own network. A line connects the routers: ${"10.0.0.1"} on Router P and 10.0.0.2 on Router N, mask /30. Everything is connected. Give the routers their addresses and tell each one where the other network is.`,
    kit: [["router", "Router P"], ["router", "Router N"], ["pc", "Ada"], ["pc", "Bo"]], start: [...put(["Router P", "Router N", "Ada", "Bo"]), ["cable", "Router P", "Router N"], ["cable", "Ada", "Router P"], ["cable", "Bo", "Router N"], ["set", "Ada", { ip: A + ".10", gw: A + ".1" }], ["set", "Bo", { ip: B + ".10", gw: B + ".1" }]],
    goals: [{ from: "Ada", to: "Bo" }, { from: "Bo", to: "Ada" }], rule: (net, W) => ["Router P", "Router N"].some(r => W.F.filter(f => f.d.name === r && f.ip !== null && !f.wan).some(f => same(f.ip, num("10.0.0.1"), 30) && f.mask !== 30)) ? "The line between the routers is a /30: only two addresses." : !owns(W, "Router P", "10.0.0.1") || !owns(W, "Router N", "10.0.0.2") ? "On the line, Router P is 10.0.0.1 and Router N is 10.0.0.2." : "",
    solve: [["set", "Router P", { "p1.ip": "10.0.0.1", "p1.mask": "30" }], ["set", "Router P", { "p2.ip": A + ".1" }], ["set", "Router N", { "p1.ip": "10.0.0.2", "p1.mask": "30" }], ["set", "Router N", { "p2.ip": B + ".1" }], ["set", "Router P", { "r1.net": B + ".0", "r1.via": "10.0.0.2" }], ["set", "Router N", { "r1.net": A + ".0", "r1.via": "10.0.0.1" }]],
    hints: ["On both routers, port 1 is the line and port 2 goes to the PC. Router P: port 1 is 10.0.0.1/30, port 2 is " + A + ".1.", `Router P needs a route: network ${B}.0, mask 255.255.255.0, via 10.0.0.2.`, `Router N needs the way back: network ${A}.0, via 10.0.0.1. Without that, the question arrives but the answer gets lost.`], why: "A router only knows the networks it's connected to. All others you tell it, and always in both directions." }; },
  () => { const n = 1 + rnd(90), S = `10.${n}.10`, G = `10.${n}.30`; return { title: "Wi-Fi for guests", vlan: true, only: true, brief: `Guests may use the internet, but must never reach the server. The staff network works: VLAN 10, ${S}.0/24. Add the guest network: VLAN 30, ${G}.0/24, router .1, DHCP hands out ${G}.100 to ${G}.199. The PC Guest is already connected to the switch.`,
    kit: [["net", "Internet"], ["router", "Router"], ["switch", "Switch"], ["pc", "Ada"], ["server", "Server"], ["pc", "Guest"]], start: [...put(["Internet", "Router", "Switch", "Ada", "Server", "Guest"]), ["cable", "Internet", "Router"], ["cable", "Router", "Switch"], ...wire("Switch", ["Ada", "Server", "Guest"]), ["set", "Switch", { "vlan:Router": "trunk", "vlan:Ada": "10", "vlan:Server": "10", "vlan:Guest": "10" }], ["set", "Router", { "p1.10.ip": S + ".1", "p1.10.dhcp": true, "p1.10.from": S + ".100", "p1.10.to": S + ".199" }], ["set", "Server", { ip: S + ".5", gw: S + ".1" }], ["set", "Ada", { dhcp: true }], ["set", "Guest", { dhcp: true }]],
    goals: [{ from: "Guest", to: "www.contoso.com" }, { from: "Guest", to: "Server", no: true }, { from: "Ada", to: "Server" }, { from: "Ada", to: "www.contoso.com" }], rule: (net, W) => inNet(W.of("Guest"), G + ".0", 24) ? "" : `The guest isn't in ${G}.0/24.`,
    solve: [["set", "Switch", { "vlan:Guest": "30" }], ["set", "Router", { "p1.30.ip": G + ".1", "p1.30.dhcp": true, "p1.30.from": G + ".100", "p1.30.to": G + ".199" }], ["set", "Router", { "p1.30.only": true }]],
    hints: ["In the switch, move the port of Guest to VLAN 30.", `In the router: port 1, VLAN 30 gets ${G}.1, with DHCP from ${G}.100 to ${G}.199.`, "Another VLAN alone isn't enough, because the router connects them. Turn on \"Internet only\" for VLAN 30."], why: "A VLAN separates, and a router ties together again. So you need a rule that says who may go where. And always test what must not work." }; },
  () => { const n = 1 + rnd(200), N = `172.16.${n}`; return { title: "One network cut into four", brief: `You get one network, ${N}.0/24, and have to cut it into four equal parts (/26, 64 addresses each). Reception (Ria) gets the first part, the workshop (Wes) gets the third. The router has the first address of each part that a device can have. Type all addresses yourself.`,
    kit: [["router", "Router"], ["pc", "Ria"], ["pc", "Wes"]], start: [...put(["Router", "Ria", "Wes"]), ["cable", "Router", "Ria"], ["cable", "Router", "Wes"]], goals: [{ from: "Ria", to: "Wes" }, { from: "Wes", to: "Ria" }],
    rule: (net, W) => { for (const [x, a] of [["Ria", 0], ["Wes", 128]]) { const f = W.of(x); if (f.mask !== 26) return `${x} doesn't have the mask of a /26.`; if (first(f.ip, 26) !== num(`${N}.${a}`)) return `${x} isn't in the ${a ? "third" : "first"} part.`; if (f.gw !== num(`${N}.${a + 1}`)) return `The router must have the first address of the part of ${x}.`; } return W.F.some(f => f.d.type === "router" && f.ip !== null && !f.wan && f.mask !== 26) ? "The ports of the router also need the mask of a /26." : ""; },
    solve: [["set", "Router", { "p1.ip": N + ".1", "p1.mask": "26" }], ["set", "Router", { "p2.ip": N + ".129", "p2.mask": "26" }], ["set", "Ria", { ip: N + ".10", mask: "26", gw: N + ".1" }], ["set", "Wes", { ip: N + ".140", mask: "26", gw: N + ".129" }]],
    hints: ["Parts of 64: they start at 0, 64, 128 and 192. The third part runs from 128 to 191.", `A /26 has the mask 255.255.255.192. The router gets ${N}.1 on port 1 and ${N}.129 on port 2.`, `Ria: for example ${N}.10 with gateway ${N}.1. Wes: for example ${N}.140 with gateway ${N}.129.`], why: "Every step from /24 to /25 to /26 halves the network. The first number of a part is its name, the last one is for everybody at once." }; },
  () => { // repair: a company with two branches and VLANs, two faults
    const n = 1 + rnd(90), S = `10.${n}.10`, F = `10.${n}.20`, B = `10.${n}.50`, ok = [...put(["Internet", "Router H", "Router B", "Switch", "Ada", "Fay", "Bo"]), ["cable", "Internet", "Router H"], ["cable", "Router H", "Switch"], ["cable", "Router H", "Router B"], ["cable", "Router B", "Bo"], ...wire("Switch", ["Ada", "Fay"]), ["set", "Switch", { "vlan:Router H": "trunk", "vlan:Ada": "10", "vlan:Fay": "20" }], ["set", "Router H", { "p1.10.ip": S + ".1", "p1.10.dhcp": true, "p1.10.from": S + ".100", "p1.10.to": S + ".199", "p1.20.ip": F + ".1", "p1.20.dhcp": true, "p1.20.from": F + ".100", "p1.20.to": F + ".199", "p2.ip": "10.0.0.1", "p2.mask": "30", "r1.net": B + ".0", "r1.via": "10.0.0.2" }], ["set", "Router B", { "p1.ip": "10.0.0.2", "p1.mask": "30", "p2.ip": B + ".1", "r1.net": "0.0.0.0", "r1.mask": "0", "r1.via": "10.0.0.1" }], ["set", "Ada", { dhcp: true }], ["set", "Fay", { dhcp: true }], ["set", "Bo", { ip: B + ".10", gw: B + ".1", dns: "10.0.0.1" }]];
    const f = pickN([[["set", "Router H", { "r1.net": "" }], ["set", "Router H", { "r1.net": B + ".0" }]], [["set", "Switch", { "vlan:Fay": "30" }], ["set", "Switch", { "vlan:Fay": "20" }]], [["set", "Switch", { "vlan:Router H": "10" }], ["set", "Switch", { "vlan:Router H": "trunk" }]], [["set", "Router B", { "r1.via": "10.0.0.9" }], ["set", "Router B", { "r1.via": "10.0.0.1" }]], [["set", "Router H", { "p1.20.from": S + ".100", "p1.20.to": S + ".199" }], ["set", "Router H", { "p1.20.from": F + ".100", "p1.20.to": F + ".199" }]], [["set", "Bo", { mask: "8" }], ["set", "Bo", { mask: "24" }]]], 2);
    return { title: "Two faults in a bigger network", vlan: true, routes: true, brief: `The head office has VLAN 10 (${S}.0/24, Ada) and VLAN 20 (${F}.0/24, Fay). The branch has ${B}.0/24 (Bo), and gets to the internet through the head office. The line between the routers is 10.0.0.0/30, with .1 at the head office. Two settings are wrong.`,
      kit: [["net", "Internet"], ["router", "Router H"], ["router", "Router B"], ["switch", "Switch"], ["pc", "Ada"], ["pc", "Fay"], ["pc", "Bo"]], start: [...ok, ...f.map(x => x[0])], goals: [...["Ada", "Fay", "Bo"].map(x => ({ from: x, to: "www.contoso.com" })), { from: "Bo", to: "Ada" }, { from: "Bo", to: "Fay" }, { from: "Ada", to: "Fay" }], rule: (net, W) => !inNet(W.of("Ada"), S + ".0", 24) ? `Ada isn't in ${S}.0/24.` : !inNet(W.of("Fay"), F + ".0", 24) ? `Fay isn't in ${F}.0/24.` : "", solve: f.map(x => x[1]),
      hints: ["Run every test first. If only one person has trouble, look at that person's port and address. If a whole branch has trouble, look at the routes.", "Compare every setting with the description: VLAN per port, the trunk to the router, the DHCP range per VLAN, the routes on both routers, and the mask of Bo."], why: "You work from the drawing: what should it be, and what is it? Whoever has no drawing first makes one." }; }
];
return { num, txt, faces, ends, get, cable, field, work, test, judge, fresh, apply, spot, goalText, maskText, isHost, MASKS, VL, basic, adv };
})();

/* ---------- the screen. Uses the helpers of game.js ---------- */
const NB_NAMES = { pc: "PC", printer: "Printer", server: "Server", switch: "Switch", router: "Router", net: "Line of the provider" };
const NB_ICON = { pc: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8"/>', printer: '<path d="M7 8V3h10v5M7 17H4V8h16v9h-3"/><path d="M7 14h10v7H7z"/>', server: '<rect x="5" y="3" width="14" height="7" rx="1"/><rect x="5" y="14" width="14" height="7" rx="1"/><path d="M8 6.5h2M8 17.5h2"/>', switch: '<rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 12h1M10 12h1M14 12h1M18 12h1"/>', router: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10M10 9l2-2 2 2M10 15l2 2 2-2"/>', net: '<path d="M7 18a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1.2A4.6 4.6 0 0 1 17 18z"/>' };
window.netbuild = (el, items, done, { $, $$, esc, clamp, see, each, PASS, mark }) => {
  let i = 0; const scores = [];
  const show = () => {
    const t = items[i](), net = NB.fresh(t); let drawn = "", trayDrawn = null, sel = null, mode = "look", from = null, fails = 0, hints = 0, over = false;
    el.innerHTML = `<div class="qhead"><span>${esc(t.title)}</span><span>${i + 1} of ${items.length}</span></div><div class="meter"><i style="width:${i / items.length * 100}%"></i></div>
      <div class="note brief"><p>${esc(t.brief)}</p></div>
      <div class="ad"><div class="card"><h3>The plan</h3><div class="ctl nbtray" role="group" aria-label="Devices to place"></div>
        <div class="ctl" role="group" aria-label="What a tap does"><button class="sw" data-m="look">Look</button><button class="sw" data-m="cable">Cable</button><button class="sw" data-m="move">Move</button></div>
        <p class="muted nbsay" role="status"></p><div class="nbmap"></div></div>
      <div><div class="card nbset"></div><div class="card nbtest"><h3>Test it</h3><p class="muted">These must be true at the end. Testing is free.</p><div class="ctl">${t.goals.map((g, x) => `<button class="sw" data-g="${x}">${esc(NB.goalText(g))}</button>`).join("")}</div><div class="slog polog" role="log" aria-label="Test results" tabindex="0"></div></div></div></div>
      <div class="row"><button class="btn" id="nbGo">Hand in</button><button class="btn ghost" id="nbHint">Hint (−15)</button></div><div class="fbx" role="status"></div>`;
    const map = $(".nbmap", el), set = $(".nbset", el), box = $(".fbx", el), log = $(".polog", el), say = x => { $(".nbsay", el).textContent = x; };
    const guide = () => say(net.dev.some(d => d.at === null) ? "Tap a device above to put it on the plan." : mode === "cable" ? (from ? `${from} is the first end. Now tap the other one.` : "Tap two devices to connect them.") : mode === "move" ? (from ? `Now tap a free place for ${from}.` : "Tap the device you want to move.") : "Tap a device to see its settings and cables.");
    const draw = () => {
      const W = NB.work(net), xy = k => [k % 4 * 25 + 12.5, Math.floor(k / 4) * 25 + 12.5], tray = net.dev.filter(d => d.at === null);
      $(".nbtray", el).hidden = !tray.length;
      const trayHtml = tray.map(d => `<button class="btn ghost" data-put="${esc(d.name)}">+ ${esc(d.name)}${d.type === "pc" ? "'s PC" : ""}</button>`).join(""); if (trayHtml !== trayDrawn) { trayDrawn = trayHtml; $(".nbtray", el).innerHTML = trayHtml; }
      $$("[data-m]", el).forEach(b => { b.classList.toggle("sel", b.dataset.m === mode); b.setAttribute("aria-pressed", b.dataset.m === mode); });
      const html = `<svg aria-hidden="true">${net.cables.map(k => { const A = NB.get(net, k.a), B = NB.get(net, k.b), [x1, y1] = xy(A.at), [x2, y2] = xy(B.at), lab = (d, p, x, y, u, v) => d.type === "router" && Math.max(Math.abs(u - x), Math.abs(v - y)) > 30 /* no room between neighbours */ ? `<text x="${x + (u - x) * .42}%" y="${y + (v - y) * .42}%" dx="6">${p}</text>` : ""; return `<line x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%"/>` + lab(A, k.ap, x1, y1, x2, y2) + lab(B, k.bp, x2, y2, x1, y1); }).join("")}</svg>` +
        Array.from({ length: 16 }, (x, c) => { const d = net.dev.find(e => e.at === c); if (!d) return mode === "move" && from ? `<button class="nbcell" data-c="${c}" aria-label="Free place, row ${Math.floor(c / 4) + 1}, column ${c % 4 + 1}"></button>` : `<span class="nbcell"></span>`; const f = NB.isHost(d) ? W.F.find(e => e.d === d) : null, to = NB.ends(net, d).map(e => e.to);
          return `<button class="nbcell on${d.name === sel && mode === "look" || d.name === from ? " pick" : ""}" data-d="${esc(d.name)}" aria-label="${esc(d.name)}, ${NB_NAMES[d.type]}${f ? `, ${f.ip === null ? "no address" : NB.txt(f.ip)}` : ""}${to.length ? `, connected to ${esc(to.join(", "))}` : ", no cable"}"><svg viewBox="0 0 24 24" aria-hidden="true">${NB_ICON[d.type]}</svg><b>${esc(d.name)}</b>${f ? `<small>${f.ip === null ? "no address" : NB.txt(f.ip).replace(/^(\d+\.\d+\.)/, "$1<wbr>")}</small>` : ""}</button>`; }).join("");
      $$("[data-put]", el).forEach(b => b.onclick = () => { const d = NB.get(net, b.dataset.put); d.at = NB.spot(net, d); sel = d.name; draw(); panel(); guide(); ($("[data-put]", el) || $(`[data-d="${d.name}"]`, map)).focus({ preventScroll: true }); });
      if (html !== drawn) { drawn = html; map.innerHTML = html; } // a new map under the finger would swallow the tap
      $$("[data-c]", map).forEach(b => b.onclick = () => { NB.get(net, from).at = +b.dataset.c; const n = from; from = null; draw(); guide(); $(`[data-d="${n}"]`, map).focus({ preventScroll: true }); });
      $$("[data-d]", map).forEach(b => b.onclick = () => tap(b.dataset.d));
      if (over) $$("button", map).forEach(b => { b.disabled = true; });
    };
    const tap = n => {
      let msg = "";
      if (mode === "look") sel = n;
      else if (mode === "move") from = from === n ? null : n;
      else if (!from) from = n; else if (from === n) from = null; else { msg = NB.cable(net, from, n) || `Connected ${from} and ${n}.`; from = null; sel = n; }
      draw(); if (mode !== "move") panel(); guide(); if (msg) say(msg); $(`[data-d="${n}"]`, map).focus({ preventScroll: true });
      if (mode === "look" && matchMedia("(max-width:760px)").matches) see(set);
    };
    /* ---------- the settings of one device ---------- */
    const panel = () => {
      const d = sel && NB.get(net, sel); set.hidden = !d; if (!d) return; const c = d.c, id = f => "nb-" + f.replace(/\W/g, "-");
      const text = (f, l, ph = "") => `<div class="nbf"><label for="${id(f)}">${l}</label><input type="text" inputmode="${/name/.test(f) ? "text" : "decimal"}" id="${id(f)}" data-f="${f}" value="${esc(c[f] || "")}" placeholder="${ph}" autocomplete="off" autocapitalize="off" spellcheck="false"></div>`;
      const mask = (f, zero) => `<div class="nbf"><label for="${id(f)}">Mask</label><select id="${id(f)}" data-f="${f}">${[...(zero ? [0] : []), ...NB.MASKS].map(m => `<option value="${m}" ${String(c[f] || 24) === String(m) ? "selected" : ""}>${m ? NB.maskText(m) : "0.0.0.0"} (/${m})</option>`).join("")}</select></div>`;
      const tick = (f, l) => `<label class="nbk"><input type="checkbox" data-f="${f}" id="${id(f)}" ${c[f] ? "checked" : ""}> ${l}</label>`, W = NB.work(net);
      // A closed line shows what's set, so you can compare ports without opening them.
      const val = k => k[0] === "r" ? (c[k + ".net"] ? `${c[k + ".net"]} /${c[k + ".mask"] || 24}, to ${c[k + ".via"] || "nobody"}` : "empty") : c[k + ".ip"] ? `${c[k + ".ip"]} /${c[k + ".mask"] || 24}${c[k + ".dhcp"] ? ", DHCP on" : ""}${c[k + ".only"] ? ", internet only" : ""}` : "no address";
      const fold = (k, name, open, body) => `<details class="nbd" data-p="${k}" ${open || openP.has(k) ? "open" : ""}><summary>${name}<span class="nbv">${esc(val(k))}</span></summary>${body}</details>`;
      const port = (p, v) => { const k = "p" + p + (v ? "." + v : ""), e = NB.ends(net, d).find(x => x.port === p); if (v && !c[k + ".ip"] && !(e && NB.get(net, e.to).type === "switch")) return ""; return fold(k, `Port ${p}${v ? `, VLAN ${v}` : ` <small class="muted">${e ? "to " + esc(e.to) : "free"}</small>`}`, e && !t.vlan && !t.routes, `${text(k + ".ip", "Address")}${mask(k + ".mask")}${tick(k + ".dhcp", "Hand out addresses (DHCP)")}${c[k + ".dhcp"] ? text(k + ".from", "First address") + text(k + ".to", "Last address") + text(k + ".dns", "DNS server", "empty: this router") + `<p class="muted">The router gives each device that asks the next free address from First to Last, and itself as the gateway. DNS server: who the devices ask for names. Empty means the router.</p>` : ""}${t.only ? tick(k + ".only", "Internet only: no other network") : ""}`); };
      let h = "";
      if (NB.isHost(d)) { const f = W.F.find(x => x.d === d); h = tick("dhcp", "Get an address automatically (DHCP)") + (c.dhcp ? `<p class="muted">${f.ip === null ? esc(f.no) : `Got ${NB.txt(f.ip)}/${f.mask}, gateway ${NB.txt(f.gw)}, DNS ${esc(f.dns)}`}</p>` : text("ip", "Address") + mask("mask") + text("gw", "Gateway") + text("dns", "DNS server")) + (d.type === "server" && t.names ? `<h4>DNS names</h4>${[1, 2].map(k => text(`n${k}.name`, "Name") + text(`n${k}.ip`, "Address of that name")).join("")}` : ""); }
      else if (d.type === "switch") { const e = NB.ends(net, d); h = t.vlan ? (e.length ? e.map(x => `<div class="nbf"><label for="${id("vlan." + x.port)}">Port ${x.port}, to ${esc(x.to)}</label><select id="${id("vlan." + x.port)}" data-f="vlan.${x.port}">${["1", ...NB.VL, "trunk"].map(v => `<option value="${v}" ${(c["vlan." + x.port] || "1") === v ? "selected" : ""}>${v === "trunk" ? "Trunk: all VLANs" : "VLAN " + v}</option>`).join("")}</select></div>`).join("") : `<p class="muted">Connect something first. Then you can set the VLAN of each port.</p>`) : `<p class="muted">This switch passes on everything between its ports. It needs no settings.</p>`; }
      else if (d.type === "router") h = (NB.ends(net, d).some(x => x.port === "wan") || (net.dev.some(x => x.type === "net") && net.dev.filter(x => x.type === "router").length === 1) ? `<p class="muted">The internet port gets its address from the provider.</p>` : "") + ["1", "2", "3"].flatMap(p => [port(p), ...(t.vlan ? NB.VL.map(v => port(p, v)) : [])]).join("") + (t.routes ? `<h4>Routes to other networks</h4>${[1, 2].map(k => fold("r" + k, "Route " + k, false, text(`r${k}.net`, "Network") + mask(`r${k}.mask`, true) + text(`r${k}.via`, "Send it to (address of the other router)"))).join("")}` : "");
      else h = `<p class="muted">The line to the internet. It goes into the router.</p>`;
      const e = NB.ends(net, d);
      set.innerHTML = `<h3>${esc(d.name)}${d.name === NB_NAMES[d.type] ? "" : ` <small class="muted">${NB_NAMES[d.type]}</small>`}</h3>${h}<h4>Cables</h4>${e.length ? `<ul class="nbc">${e.map((x, k) => `<li><span>${d.type === "router" || d.type === "switch" ? `Port ${x.port === "wan" ? "internet" : x.port}: ` : ""}${esc(x.to)}</span><button class="mini" data-cut="${k}" aria-label="Remove the cable to ${esc(x.to)}">Remove</button></li>`).join("")}</ul>` : `<p class="muted">No cable yet.</p>`}`;
      $$("details", set).forEach(x => { x.ontoggle = () => openP[x.open ? "add" : "delete"](x.dataset.p); });
      $$("[data-f]", set).forEach(x => { const put = () => { c[x.dataset.f] = x.type === "checkbox" ? x.checked : x.value.trim(); const f = x.closest(".nbd"); if (f) $(".nbv", f).textContent = val(f.dataset.p); }; x.oninput = () => { put(); if (x.type === "text") draw(); }; x.onchange = () => { put(); draw(); if (x.type === "checkbox") { const f = x.id; panel(); $("#" + f, set).focus({ preventScroll: true }); } }; });
      $$("[data-cut]", set).forEach(b => b.onclick = () => { const k = e[+b.dataset.cut].k; net.cables = net.cables.filter(x => x !== k); draw(); panel(); say("Cable removed."); const h3 = $("h3", set); h3.tabIndex = -1; h3.focus({ preventScroll: true }); });
      if (over) $$("input,select,button", set).forEach(x => { x.disabled = true; });
    };
    const openP = new Set();
    $$("[data-m]", el).forEach(b => b.onclick = () => { mode = b.dataset.m; from = null; draw(); guide(); });
    $$("[data-g]", el).forEach(b => b.onclick = () => { const g = t.goals[+b.dataset.g], r = NB.test(net, g.from, g.to), good = r.ok !== !!g.no, x = document.createElement("div"); log.innerHTML = ""; x.innerHTML = `<b>${esc(NB.goalText(g))}: ${good ? "yes" : "no"}</b>\n${esc(r.steps.join("\n"))}`; b.classList.toggle("nbok", good); log.appendChild(x); log.scrollTop = x.offsetTop - log.offsetTop; see(log); });
    $("#nbHint", el).onclick = () => { if (hints >= t.hints.length) return; box.insertAdjacentHTML("beforeend", `<div class="fb"><strong>Hint ${hints + 1}.</strong> ${esc(t.hints[hints])}</div>`); if (++hints === t.hints.length) $("#nbHint", el).disabled = true; see(box.lastChild); };
    $("#nbGo", el).onclick = () => {
      const m = NB.judge(net, t); $$(".fb.bad", box).forEach(x => x.remove());
      if (m) { fails++; box.insertAdjacentHTML("beforeend", `<div class="fb bad"><strong>Not yet (−10).</strong> ${esc(m)}</div>`); see(box.lastChild); return; }
      const sc = clamp(100 - 10 * fails - 15 * hints); scores.push(sc); mark(i, sc >= PASS); over = true; draw(); panel(); $$("[data-g],[data-m],#nbGo,#nbHint", el).forEach(b => { b.disabled = true; });
      box.innerHTML = `<div class="fb good"><strong>Solved. Score ${sc}.</strong> ${esc(t.why)}<div class="row"><button class="btn" id="nbN">${i + 1 < items.length ? "Next" : "Finish"}</button></div></div>`;
      $("#nbN", el).focus(); $("#nbN", el).onclick = () => { i++; if (i < items.length) { show(); el.scrollIntoView({ block: "start" }); const h = $(".qhead", el); h.tabIndex = -1; h.focus({ preventScroll: true }); } else done(scores.reduce((a, b) => a + b, 0) / scores.length, `${each(items.map((x, k) => ({ title: names[k] })), scores)}. Handing in too early and hints cost points. Testing is free.`); };
    };
    names[i] = t.title; draw(); panel(); guide();
  };
  const names = []; show();
};
