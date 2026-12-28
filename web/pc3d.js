"use strict";
// The PC of the first job in 3D. Loaded together with three.js, only when someone opens it. 1 unit = 1 cm; sizes and places follow a real ATX board.
// The case lies on its side, as on a real bench. x = from the back of the case to the front, y = up, z = from the top of the case to the bottom.
window.PC3D = (() => {
  const T = window.THREE, PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same details every time
  const tex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  // Collects shapes per material and merges them, so a detailed part is only a few draw calls.
  function kit() {
    const m = new Map(), one = V(1, 1, 1), k = {
      add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { if (geo.index) geo = geo.toNonIndexed(); geo.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), one)); if (!m.has(mat)) m.set(mat, []); m.get(mat).push(geo); return k; },
      box: (mat, w, h, d, x, y, z, ry = 0) => k.add(mat, new T.BoxGeometry(w, h, d), x, y, z, 0, ry),
      rbox: (mat, w, h, d, x, y, z, r = .1) => k.add(mat, new T.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), x, y, z),
      cyl: (mat, r, h, x, y, z, rx = 0, rz = 0, n = 24) => k.add(mat, new T.CylinderGeometry(r, r, h, n), x, y, z, rx, 0, rz),
      done(g = new T.Group()) { for (const [mat, l] of m) { const me = new T.Mesh(T.mergeGeometries(l), mat); me.castShadow = me.receiveShadow = true; g.add(me); } return g; }
    };
    return k;
  }
  const std = (color, roughness, metalness = 0, more) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more });

  const BW = 24.4, BH = 30.5, CPU = [9.2, 8.2], RAMX = [15.7, 16.7, 17.7, 18.7], RAMZ = 8.1, KEY = .75; // KEY: the notch sits beside the middle
  const HOLES = [[1, 1], [14.6, 1], [23.7, 1], [1, 16.3], [14.6, 16.15], [23.7, 16.3], [1, 29.6], [14.6, 29.6], [23.7, 29.6]];
  const EPS = [5, .95], ATX = [23.35, 10.9], CPUFAN = [12.4, 1.5], SYSFAN = [11.6, 29.5], USB3 = [23.3, 19.4], LEDS = { cpu: 19.7, dram: 20.75, vga: 21.75, boot: 22.75 };

  function boardMap() {
    const s = 44;
    return tex(Math.round(BW * s), Math.round(BH * s), (g, w, h) => {
      g.fillStyle = "#1b5140"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#2a6c56"; g.lineWidth = 2;
      const run = (x, y, dx, dy, n, gap) => { for (let i = 0; i < n; i++) { g.beginPath(); let a = (x + i * gap * (dy ? 1 : 0)) * s, b = (y + i * gap * (dx ? 1 : 0)) * s; g.moveTo(a, b); a += dx * s * .45; b += dy * s * .45; g.lineTo(a, b); a += (dx ? dx * .12 : .8) * s; b += (dy ? dy * .12 : .8) * s; g.lineTo(a, b); a += dx * s * .4; b += dy * s * .4; g.lineTo(a, b); g.stroke(); } };
      run(11.8, 6, 3.6, 0, 26, .16); run(7, 11, 0, 8, 22, .17); run(13, 17, 0, 6, 16, .16); run(16, 15.6, 0, 7, 20, .16); run(3.4, 14, 0, 9, 10, .18); run(16.6, 26.5, 6, 0, 14, .16); run(2, 24.6, 8, 0, 12, .17);
      for (let i = 0; i < 900; i++) { g.fillStyle = i % 3 ? "#3a7d66" : "#c9a650"; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1.6 + rnd() * 1.2, 0, 7); g.fill(); }
      for (let i = 0; i < 420; i++) { const x = rnd() * w, y = rnd() * h, r = rnd() > .5; g.fillStyle = "#c4c8c9"; g.fillRect(x, y, r ? 9 : 5, r ? 5 : 9); g.fillStyle = i % 2 ? "#4a3b2c" : "#17191c"; g.fillRect(x + (r ? 2 : 0), y + (r ? 0 : 2), 5, 5); }
      g.fillStyle = g.strokeStyle = "#f1f5f2"; g.textAlign = "center"; g.lineWidth = 3;
      const t = (x, y, txt, px = 24, rot = 0) => { g.save(); g.translate(x * s, y * s); g.rotate(rot); g.font = `700 ${px}px system-ui,sans-serif`; g.fillText(txt, 0, 0); g.restore(); };
      g.strokeRect((CPU[0] - 3.1) * s, (CPU[1] - 3.1) * s, 6.2 * s, 6.2 * s);
      ["A1", "A2", "B1", "B2"].forEach((n, i) => t(RAMX[i], 16.4, n, 24));
      t(EPS[0] + 2.6, 1.2, "CPU_PWR", 22); t(ATX[0] - 1.25, ATX[1], "ATX_PWR", 24, -PI / 2); t(CPUFAN[0], 2.75, "CPU_FAN", 22); t(SYSFAN[0], 28.6, "SYS_FAN", 22); t(USB3[0] - 1.1, USB3[1], "USB3", 22, -PI / 2);
      t(9, 19.35, "PCIEX16", 24); t(10.3, 16.0, "M.2", 24); t(5.6, 28.4, "ESCALATION B-1", 34);
      Object.entries(LEDS).forEach(([n, x]) => t(x, 2.35, n.toUpperCase(), 14));
      for (const [x, y] of HOLES) { g.fillStyle = "#d8b154"; g.beginPath(); g.arc(x * s, y * s, .42 * s, 0, 7); g.fill(); g.fillStyle = "#0b0d0f"; g.beginPath(); g.arc(x * s, y * s, .21 * s, 0, 7); g.fill(); }
    });
  }
  const pins = (nx, nz, bg, dot, round) => tex(nx * 32, nz * 32, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { g.fillStyle = dot; if (round) { g.beginPath(); g.arc(i * 32 + 16, j * 32 + 16, 9, 0, 7); g.fill(); } else { g.fillRect(i * 32 + 5, j * 32 + 5, 22, 22); g.fillStyle = "#b9964a"; g.fillRect(i * 32 + 12, j * 32 + 12, 8, 8); } } });
  const label = (w, h, bg, lines) => tex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.textAlign = "center"; for (const [t, x, y, px, col, wt] of lines) { g.fillStyle = col; g.font = `${wt || 700} ${px}px system-ui,sans-serif`; g.fillText(t, x, y); } });

  function materials() {
    return {
      black: std("#1c1f24", .55), dark: std("#30353d", .5, .2), grey: std("#878e99", .55), white: std("#e8e9e4", .55), blue: std("#2456c8", .5), pcb: std("#1b5140", .55, .05), pcbDark: std("#143b30", .6),
      sink: std("#5d6672", .42, .85), alu: std("#c5cbd3", .34, .95), steel: std("#a5acb6", .42, .9), gold: std("#e2b03c", .3, 1), copper: std("#c9794a", .35, .95), chip: std("#22252a", .42), paint: std("#8b96a6", .6, .15, { side: T.DoubleSide }), hole: std("#0c0e11", .9),
      paste: std("#fbfbf8", .3), wire: std("#24272d", .62), yellow: std("#e3b92d", .6), green: std("#4aa36c", .5), pink: std("#d8769a", .5), card: std("#b08a5c", .9), blade: std("#3b424d", .5, .05, { side: T.DoubleSide }), rubber: std("#15171a", .95)
    };
  }

  // A fan lying flat, blowing down. `spin` is the part that turns.
  function fan(M, size, thick, frame = M.black, square = true) {
    const g = new T.Group(), r = size / 2 - .3, s = new T.Shape(), h = size / 2, c = square ? .5 : 0;
    if (square) { s.moveTo(-h + c, -h).lineTo(h - c, -h).quadraticCurveTo(h, -h, h, -h + c).lineTo(h, h - c).quadraticCurveTo(h, h, h - c, h).lineTo(-h + c, h).quadraticCurveTo(-h, h, -h, h - c).lineTo(-h, -h + c).quadraticCurveTo(-h, -h, -h + c, -h); } else s.absarc(0, 0, h, 0, PI * 2);
    s.holes.push(new T.Path().absarc(0, 0, r, 0, PI * 2, true));
    const k = kit(); k.add(frame, new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 40 }), 0, thick / 2, 0, PI / 2);
    for (let i = 0; i < 4; i++) k.box(frame, r, .18, .35, Math.cos(i * PI / 2 + .5) * r / 2, -thick / 2 + .12, Math.sin(i * PI / 2 + .5) * r / 2, -i * PI / 2 - .5);
    k.done(g);
    const n = size > 10 ? 9 : 7, b = kit(), hub = size * .19;
    for (let i = 0; i < n; i++) {
      const bl = new T.Shape(), w = PI * 1.45 / n; bl.moveTo(hub * .9, 0); bl.quadraticCurveTo((hub + r) / 2, r * .12, (r - .12) * Math.cos(.14), (r - .12) * Math.sin(.14)); bl.absarc(0, 0, r - .12, .14, .14 + w, false); bl.quadraticCurveTo((hub + r) / 2 * Math.cos(w), (hub + r) / 2 * Math.sin(w) + r * .06, hub * .9 * Math.cos(w * .8), hub * .9 * Math.sin(w * .8));
      const geo = new T.ExtrudeGeometry(bl, { depth: .1, bevelEnabled: false, curveSegments: 8 }), p = geo.attributes.position; // twist: one edge high, one edge low
      for (let j = 0; j < p.count; j++) { const a = Math.atan2(p.getY(j), p.getX(j)); p.setZ(j, p.getZ(j) + (a / w - .5) * thick * .62); }
      geo.computeVertexNormals(); b.add(M.blade, geo, 0, 0, 0, PI / 2, 0, i * PI * 2 / n);
    }
    b.cyl(frame, hub, thick * .8, 0, 0, 0, 0, 0, 32); const spin = b.done(); 
    const st = new T.Mesh(new T.CircleGeometry(hub * .8, 32), std("#4a525e", .45, .3)); st.rotation.x = -PI / 2; st.position.y = thick * .4 + .01; spin.add(st);
    g.add(spin); g.userData.spin = spin; return g;
  }

  function makeBoard(M) {
    const g = new T.Group(), k = kit(), at = (x, z) => [x, z];
    k.box(M.pcbDark, BW, .16, BH, BW / 2, -.08, BH / 2);
    // socket with its contact field, the marked corner and the posts for the cooler
    const [cx, cz] = CPU;
    for (const [w, d, x, z] of [[5.4, .7, 0, -2.35], [5.4, .7, 0, 2.35], [.7, 4, -2.35, 0], [.7, 4, 2.35, 0]]) k.rbox(M.white, w, .5, d, cx + x, .25, cz + z, .08);
    k.box(M.hole, 4.1, .1, 4.1, cx, .06, cz);
    k.cyl(M.steel, .09, 4.6, cx + 2.95, .32, cz, PI / 2); k.cyl(M.steel, .09, .8, cx + 3.3, .32, cz + 2.3, 0, PI / 2);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { k.cyl(M.steel, .34, .9, cx + a * 3.75, .45, cz + b * 3.75, 0, 0, 6); k.cyl(M.hole, .16, .02, cx + a * 3.75, .905, cz + b * 3.75); }
    // memory slots: two walls, the key in the channel and a latch at each end
    for (const x of RAMX) { for (const s of [-1, 1]) k.box(M.black, .2, .75, 13.9, x + s * .23, .375, RAMZ); k.box(M.hole, .3, .2, 13.9, x, .1, RAMZ); k.box(M.yellow, .3, .8, .24, x, .4, RAMZ + KEY); for (const s of [-1, 1]) { k.rbox(M.white, .56, .95, .55, x, .47, RAMZ + s * 7.2, .1); k.rbox(M.white, .5, .3, .6, x, 1.0, RAMZ + s * 7.35, .1); } }
    // voltage regulators: heatsinks with fins, chokes and capacitors
    k.rbox(M.sink, 1.5, .5, 9.6, 3.9, .5, 8.3); for (let i = 0; i < 12; i++) k.box(M.sink, 1.5, 1.2, .34, 3.9, 1.2, 4 + i * .78);
    k.rbox(M.sink, 5.4, .5, 1.1, 8.6, .5, 2.9); for (let i = 0; i < 7; i++) k.box(M.sink, .34, 1.1, 1.1, 6.2 + i * .8, 1.1, 2.9);
    for (let i = 0; i < 8; i++) k.rbox(M.dark, .82, .7, .82, 5.35, .36, 4.6 + i * .98, .1);
    for (let i = 0; i < 5; i++) k.rbox(M.dark, .82, .7, .82, 7 + i * .98, .36, 4.15, .1);
    const cap = (x, z, r = .3, h = .85) => { k.cyl(M.black, r, h, x, h / 2, z, 0, 0, 16); k.cyl(M.alu, r * .86, .02, x, h + .01, z, 0, 0, 16); };
    for (let i = 0; i < 6; i++) cap(12.9 + (i % 2) * .75, 5.2 + i * 1.15); for (let i = 0; i < 4; i++) cap(6.6 + i * 1.3, 13); cap(20.6, 6); cap(20.6, 7); cap(20.6, 13); cap(2.6, 19); cap(2.6, 20.2); for (let i = 0; i < 5; i++) cap(2, 23.6 + i, .22, .6);
    // ports on the back, facing -x
    const usb = (z, col, h) => { k.box(M.steel, 2.6, h, 1.5, 1.0, h / 2, z); for (let i = 0; i < Math.round(h / 1.5); i++) { k.box(M.hole, .1, .55, 1.25, -.32, .75 + i * 1.5, z); k.box(col, .12, .2, 1.05, -.34, .68 + i * 1.5, z); } };
    usb(2.9, M.black, 3); usb(9.6, M.blue, 3); usb(11.3, M.blue, 3); k.box(M.steel, 1.9, .75, 1.65, .65, .4, 5.1); k.box(M.hole, .1, .45, 1.4, -.32, .42, 5.1); k.box(M.steel, 1.9, .75, 1.75, .65, 1.4, 5.1); k.box(M.hole, .1, .42, 1.45, -.32, 1.4, 5.1);
    k.box(M.steel, 2.4, 1.4, 1.7, .9, .7, 13.1); k.box(M.hole, .1, .9, 1.2, -.32, .75, 13.1); k.box(M.steel, 1.8, 2.8, 1.5, .6, 1.4, 7.4); k.box(M.hole, .1, 2.2, 1, -.31, 1.4, 7.4);
    [M.pink, M.green, M.blue].forEach((c, i) => { k.box(M.black, 1.6, 1.05, 1.05, .55, .55 + i * 1.08, 14.75); k.cyl(c, .34, .14, -.28, .55 + i * 1.08, 14.75, 0, PI / 2); k.cyl(M.hole, .17, .02, -.36, .55 + i * 1.08, 14.75, 0, PI / 2); });
    // M.2 slot, PCIe slots, chipset, battery, headers
    k.rbox(M.black, .75, .5, 2.3, 14.9, .25, 17.9, .06); k.cyl(M.gold, .28, .3, 6.55, .15, 17.9, 0, 0, 6);
    const pcie = (z, len, armor) => { const x = 5.3 + len / 2; for (const s of [-1, 1]) { k.box(M.black, len, 1.05, .22, x, .52, z + s * .26); if (armor) k.box(M.steel, len + .1, .9, .06, x, .5, z + s * .41); } k.box(M.hole, len, .3, .32, x, .15, z); k.box(M.black, .16, .95, .32, 6.7, .47, z); if (armor) k.rbox(M.white, .6, .9, .7, x + len / 2 + .35, .5, z, .1); };
    pcie(20.6, 8.9, true); pcie(24.2, 2.5); pcie(27, 8.9);
    k.rbox(M.sink, 4.8, .8, 4.8, 18.9, .45, 23.6, .15); for (let i = 0; i < 6; i++) k.box(M.sink, 4.4, .25, .3, 18.9, .95, 21.7 + i * .76);
    k.cyl(M.black, 1.15, .3, 18.2, .15, 19.2, 0, 0, 32); k.cyl(M.alu, 1, .32, 18.2, .2, 19.2, 0, 0, 40);
    k.rbox(M.black, 1.05, 1.15, 5.3, ATX[0], .57, ATX[1], .06); k.box(M.black, .2, .5, .7, ATX[0] - .6, .85, ATX[1]);
    k.rbox(M.black, 1.95, 1.15, 1.05, EPS[0], .57, EPS[1], .06); k.box(M.black, .6, .5, .2, EPS[0], .85, EPS[1] + .6);
    for (const [x, z] of [CPUFAN, SYSFAN]) { k.rbox(M.white, 1.05, .35, .6, x, .17, z, .04); k.box(M.white, .7, 1, .12, x, .5, z - .3); for (let i = 0; i < 4; i++) k.box(M.gold, .07, 1, .07, x - .39 + i * .26, .5, z + .02); }
    k.rbox(M.blue, .95, .9, 2.2, USB3[0], .45, USB3[1], .05); k.box(M.hole, .6, .05, 1.9, USB3[0], .9, USB3[1]);
    for (let i = 0; i < 4; i++) { k.rbox(M.black, 1.5, .55, 1, 23.5, .3, 22.3 + i * 1.2, .05); k.box(M.hole, .05, .3, .8, 24.27, .32, 22.3 + i * 1.2); }
    for (let i = 0; i < 9; i++) for (const s of [0, 1]) k.box(M.gold, .07, .7, .07, 18.6 + i * .26, .4, 29.3 + s * .26); k.box(M.black, 2.4, .2, .55, 19.65, .1, 29.43); for (let i = 0; i < 10; i++) for (const s of [0, 1]) k.box(M.gold, .07, .7, .07, 3.4 + i * .26, .4, 29.3 + s * .26); k.box(M.black, 2.6, .2, .55, 4.57, .1, 29.43);
    for (const [x, z, w, d] of [[13.5, 24.6, 1.3, 1.3], [21.4, 5, .9, 1.4], [11.4, 14.6, 1.6, .8], [2.9, 17.3, 1.1, 1.1], [13.6, 14.8, .8, .8], [21.2, 15.4, .9, .9]]) k.box(M.chip, w, .18, d, x, .09, z);
    k.done(g);
    const top = new T.Mesh(new T.PlaneGeometry(BW, BH), std("#ffffff", .5, .06, { map: boardMap() })); top.rotation.x = -PI / 2; top.position.set(BW / 2, .006, BH / 2); top.receiveShadow = true; g.add(top);
    const face = (map, w, d, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), std("#ffffff", .45, .15, { map })); m.rotation.x = -PI / 2; m.position.set(x, y, z); g.add(m); return m; };
    face(pins(34, 34, "#1d2126", "#d9ab3e", true), 3.95, 3.95, cx, .13, cz); face(pins(2, 12, "#1c1f24", "#07080a"), .92, 5.1, ATX[0], 1.156, ATX[1]); face(pins(4, 2, "#1c1f24", "#07080a"), 1.8, .92, EPS[0], 1.156, EPS[1]);
    face(label(128, 128, "#c9ced5", [["CR2032", 64, 60, 24, "#59616c"], ["+ 3V", 64, 88, 20, "#59616c"]]), 1.2, 1.2, 18.2, .365, 19.2);
    g.add(tri(M, cx - 2.42, .52, cz + 2.42, .42, "#e02d1f"));
    g.userData.led = {};
    for (const [n, x] of Object.entries(LEDS)) { const m = new T.Mesh(new T.BoxGeometry(.42, .16, .3), std("#dfe3e6", .4)); m.position.set(x, .08, 1.45); g.add(m); const gl = glow("#ff4a35", 2.6); gl.position.set(x, .3, 1.45); g.add(gl); g.userData.led[n] = [m, gl]; }
    return g;
  }
  // The marked corner on the CPU and on the socket
  function tri(M, x, y, z, s, color) { const sh = new T.Shape(); sh.moveTo(-s, -s).lineTo(s, -s).lineTo(-s, s).closePath(); const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: false }), std(color, .4, .1, { emissive: color, emissiveIntensity: .25 })); m.rotation.x = -PI / 2; m.position.set(x, y, z); return m; }
  function glow(color, size) { const t = tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, "#fff"); r.addColorStop(.25, color); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map: t, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.rotation.x = -PI / 2; m.visible = false; return m; }

  function makeCpu(M) {
    const k = kit(); k.rbox(M.pcb, 4, .14, 4, 0, .07, 0, .05); k.rbox(M.alu, 3.35, .26, 3.35, 0, .26, 0, .14); k.rbox(M.alu, 3.7, .1, 2.2, 0, .18, 0, .05); k.rbox(M.alu, 2.2, .1, 3.7, 0, .18, 0, .05);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(M.chip, .18, .08, .1, -.6 + i * .3 + 2.0 * 0, .17, s * 1.9);
    const g = k.done(), f = new T.Mesh(new T.PlaneGeometry(2.9, 2.9), std("#ffffff", .38, .7, { map: label(256, 256, "#c5cbd3", [["ESCALATION", 128, 96, 30, "#5b626c"], ["Core X8", 128, 138, 36, "#4b525c"], ["2026  MADE FOR LEARNING", 128, 176, 14, "#6b727c"]]) })); f.rotation.x = -PI / 2; f.position.y = .393; g.add(f); g.add(tri(M, -1.72, .15, 1.72, .27, "#ffc928")); return g;
  }
  function makeRam(M) { // standing in the slot: z along the slot, y up
    const s = new T.Shape(), L = 6.65; s.moveTo(-L, 0).lineTo(-KEY - .13, 0).lineTo(-KEY - .13, .42).lineTo(-KEY + .13, .42).lineTo(-KEY + .13, 0).lineTo(L, 0).lineTo(L, 3.1).lineTo(-L, 3.1).closePath();
    const k = kit(); k.add(M.pcb, new T.ExtrudeGeometry(s, { depth: .13, bevelEnabled: false }), -.065, 0, 0, 0, PI / 2);
    for (const sd of [-1, 1]) { for (let i = 0; i < 8; i++) k.box(M.chip, .12, 1.15, 1.05, sd * .125, 1.85, -5.4 + i * 1.35 + (i > 3 ? 1.35 : 0)); k.box(M.chip, .1, .5, .8, sd * .115, 1.9, 0); for (let i = 0; i < 62; i++) { const z = -6.4 + i * .21; if (Math.abs(z - KEY) > .24) k.box(M.gold, .02, .34, .13, sd * .073, .2, z); } }
    for (const s of [-1, 1]) k.box(M.yellow, .16, .5, .09, 0, .25, KEY + s * .17); k.box(M.yellow, .16, .09, .43, 0, .46, KEY); // the edge of the gap, easy to see
    const g = k.done(), st = new T.Mesh(new T.PlaneGeometry(4.2, 1), std("#ffffff", .5, 0, { map: label(420, 100, "#f2f4f6", [["16 GB  DDR5-6000", 210, 45, 36, "#1c2430"], ["1.1 V  XMP / EXPO", 210, 82, 24, "#4a5362", 500]]) })); st.rotation.y = PI / 2; st.position.set(.2, 1.9, -3.4); g.add(st); return g;
  }
  function makeCooler(M) {
    const g = new T.Group(), k = kit(); k.cyl(M.copper, 1.7, .5, 0, .25, 0, 0, 0, 40); k.cyl(M.alu, 1.5, 3.3, 0, 2, 0, 0, 0, 32);
    for (let i = 0; i < 44; i++) { const a = i * PI * 2 / 44; k.box(M.alu, 2.75, 2.9, .07, Math.cos(a) * 2.85, 2.05, Math.sin(a) * 2.85, -a); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { k.add(M.dark, new T.BoxGeometry(2.7, .28, .8), a * 3.1, .72, b * 3.1, 0, -a * b * PI / 4); k.cyl(M.dark, .5, .5, a * 3.75, .85, b * 3.75); k.cyl(M.steel, .3, 1.5, a * 3.75, 1.4, b * 3.75, 0, 0, 16); k.box(M.hole, .4, .05, .08, a * 3.75, 2.16, b * 3.75); }
    k.done(g); const f = fan(M, 9.2, 2.2, M.black, false); f.position.y = 4.7; g.add(f); g.userData.spin = f.userData.spin; return g;
  }
  function makeM2(M) { const k = kit(); k.box(M.pcbDark, 8, .1, 2.2, -4, .05, 0); k.box(M.chip, 1.5, .16, 1.5, -1.9, .17, 0); k.box(M.chip, 1.3, .16, 1.7, -4, .17, 0); k.box(M.chip, 1.3, .16, 1.7, -5.8, .17, 0); for (let i = 0; i < 16; i++) k.box(M.gold, .4, .02, .08, -.22, .11, -.95 + i * .126); const g = k.done(), s = new T.Mesh(new T.PlaneGeometry(4.8, 1.8), std("#ffffff", .5, 0, { map: label(480, 180, "#23364f", [["NVMe SSD", 240, 80, 56, "#ffffff"], ["1 TB  PCIe 4.0", 240, 138, 36, "#ffd84a", 600]]) })); s.rotation.x = -PI / 2; s.position.set(-4.5, .27, 0); g.add(s); return g; }
  function makeGpu(M) { // stands in the slot: x along the card, y up, the fans face +z
    const g = new T.Group(), k = kit(), L = 24.5; k.box(M.pcbDark, L - 1, 10, .16, L / 2 + .2, 6, 0); k.box(M.pcbDark, 8.6, 1.1, .14, 5.2 + 4.45 - .1, .75, 0); for (let i = 0; i < 38; i++) for (const s of [-1, 1]) k.box(M.gold, .12, .75, .02, 5.6 + i * .22, .6, s * .08);
    k.rbox(M.dark, L - .6, 10.4, .18, L / 2 + .3, 6.3, -.35, .08); for (let i = 0; i < 3; i++) k.rbox(M.black, 6, .25, .08, 5 + i * 7, 9.4, -.45, .03);
    for (let i = 0; i < 70; i++) k.box(M.alu, .06, 9.2, 2.2, 1.2 + i * .335, 6.2, 1.5); for (let i = 0; i < 3; i++) k.cyl(M.copper, .3, L - 2, L / 2 + .2, 3.2 + i * 2.9, 1.3, 0, PI / 2);
    const s = new T.Shape(), r = 4.35; s.moveTo(.6, .9).lineTo(L - 1.4, .9).lineTo(L, 2.4).lineTo(L, 10.2).lineTo(L - 1.4, 11.7).lineTo(1.6, 11.7).lineTo(.6, 10.8).closePath(); for (const x of [6.4, 17.6]) s.holes.push(new T.Path().absarc(x, 6.3, r, 0, PI * 2, true));
    k.add(M.dark, new T.ExtrudeGeometry(s, { depth: .9, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2, curveSegments: 40 }), 0, 0, 2.5); k.rbox(M.steel, 1.4, 9.8, .06, 12, 6.3, 3.56, .02);
    k.box(M.steel, .12, 11.6, 4.1, -.72, 6.4, 1.7); k.box(M.steel, .8, .12, 4.1, -.35, 11.9, 1.7); [[2.6, 1.6], [4.9, 1.6], [7.2, 1.6], [9.5, 1.45]].forEach(([y, h]) => { k.box(M.steel, .7, h, .75, -.75, y, 1.2); k.box(M.hole, .1, h - .35, .45, -1.08, y, 1.2); }); for (let i = 0; i < 7; i++) k.box(M.hole, .05, .45, 1.1, -.79, 2.2 + i * 1.3, 2.9);
    k.rbox(M.black, 2.05, 1.1, 1.05, 19, 11.9, .7, .06); k.done(g);
    const pf = new T.Mesh(new T.PlaneGeometry(1.85, .92), std("#fff", .5, .1, { map: pins(4, 2, "#1c1f24", "#07080a") })); pf.rotation.x = -PI / 2; pf.position.set(19, 12.46, .7); g.add(pf);
    g.userData.spins = []; for (const x of [6.4, 17.6]) { const f = fan(M, 8.7, 1.3, M.black, false); f.rotation.x = PI / 2; f.position.set(x, 6.3, 2.7); g.add(f); g.userData.spins.push(f.userData.spin); } return g;
  }
  function makePsu(M) { // origin: back corner
    const g = new T.Group(), k = kit(); k.rbox(M.dark, 14, 15, 8.6, 7, 7.5, 4.3, .15); for (const [w, y, z, n] of [[2.6, 3, 2.2, 0], [2.6, 3, 5.4, 0], [1.9, 7, 2.2, 0], [1.9, 7, 5.4, 0], [1.9, 11, 2.2, 0], [1.9, 11, 5.4, 0]]) { k.box(M.black, .3, w, 1.1, 14.1, y, z); k.box(M.hole, .05, w - .3, .8, 14.27, y, z); }
    k.box(M.black, .1, 2.8, 2, -.05, 3, 2.4); k.box(M.hole, .05, 1.8, 1.2, -.1, 3, 2.4); k.box(M.black, .15, 1.3, 1.9, -.08, 5.6, 2.4); for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) k.cyl(M.hole, .3, .04, -.02, 7.6 + j * 1.02 * .95, .9 + i * .85, 0, PI / 2, 6);
    k.done(g); const l = new T.Mesh(new T.PlaneGeometry(10.5, 6), std("#ffffff", .5, 0, { map: label(700, 400, "#ffd84a", [["POWER SUPPLY", 350, 110, 74, "#2f2500", 800], ["750 W   80 PLUS GOLD", 350, 200, 48, "#2f2500"], ["Never open: it can hold", 350, 290, 38, "#5b4a08", 600], ["a dangerous charge", 350, 338, 38, "#5b4a08", 600]]) })); l.rotation.x = -PI / 2; l.position.set(6.6, 15.02, 4.3); g.add(l);
    return g;
  }
  const CW = 43, CZ0 = -3.2, CZ1 = 44.6, CH = 18.5, FLOOR = -.9;
  function makeCase(M) {
    const g = new T.Group(), k = kit(), X0 = -.75, mid = (CZ0 + CZ1) / 2, dz = CZ1 - CZ0;
    k.box(M.paint, CW - X0, .12, dz, (CW + X0) / 2, FLOOR, mid);
    k.box(M.paint, CW - X0, CH, .14, (CW + X0) / 2, CH / 2 + FLOOR, CZ0); k.box(M.paint, CW - X0, CH, .14, (CW + X0) / 2, CH / 2 + FLOOR, CZ1);
    // back wall with openings for the ports, the fan, the cards and the power supply
    const w = new T.Shape(); w.moveTo(CZ0, FLOOR).lineTo(CZ1, FLOOR).lineTo(CZ1, CH + FLOOR).lineTo(CZ0, CH + FLOOR).closePath(); const cut = (a, b, c, d) => w.holes.push(new T.Path().moveTo(a, b).lineTo(a, d).lineTo(c, d).lineTo(c, b).closePath());
    cut(1.6, .1, 15.6, 4.4); cut(20.3, .5, 24, 12.3); cut(33.9, 0, 42.9, 14.9); w.holes.push(new T.Path().absarc(9, 11.2, 5.6, 0, PI * 2, true));
    k.add(M.paint, new T.ExtrudeGeometry(w, { depth: .14, bevelEnabled: false, curveSegments: 40 }), X0 - .12 + .14, 0, 0, 0, -PI / 2); for (const z of [25, 27.6, 30.2]) k.rbox(M.steel, .1, 11.6, 1.9, X0 - .1, 6.4, z, .04);
    const io = new T.Shape(); io.moveTo(1.5, 0).lineTo(15.7, 0).lineTo(15.7, 4.5).lineTo(1.5, 4.5).closePath(); for (const [z, w, h] of [[2.9, 1.6, 3.1], [5.1, 1.85, 1.9], [7.4, 1.6, 2.9], [9.6, 1.6, 3.1], [11.3, 1.6, 3.1], [13.1, 1.8, 1.5], [14.75, 1.1, 3.35]]) io.holes.push(new T.Path().moveTo(z - w / 2, .03).lineTo(z - w / 2, h).lineTo(z + w / 2, h).lineTo(z + w / 2, .03).closePath());
    k.add(M.steel, new T.ExtrudeGeometry(io, { depth: .06, bevelEnabled: false }), -.24, 0, 0, 0, -PI / 2); // the I/O shield
    k.box(M.dark, 1.6, CH, dz, CW + .8, CH / 2 + FLOOR, mid);
    for (const z of [2.5, 12, 21.5]) k.rbox(M.rubber, 2.2, .1, 5.4, 27.3, FLOOR + .08, z, .04); k.rbox(M.rubber, 5, .1, 1.6, 6, FLOOR + .08, -1.7, .04);
    k.box(M.rubber, 14, .3, 1, 7, -.65, 36); k.box(M.rubber, 14, .3, 1, 7, -.65, 41); for (const [x, z] of HOLES) k.cyl(M.hole, .2, .02, x, FLOOR + .07, z, 0, 0, 12);
    k.done(g); g.userData.spins = [];
    const rf = fan(M, 12, 2.5); rf.rotation.z = -PI / 2; rf.position.set(.75, 11.2, 9); g.add(rf); g.userData.spins.push(rf.userData.spin); for (const z of [8, 21, 34]) { const f = fan(M, 12, 2.5); f.rotation.z = PI / 2; f.position.set(CW - 1.5, 8.2, z); g.add(f); g.userData.spins.push(f.userData.spin); } return g;
  }
  // A flat bundle of separate wires along a path, with a plug at the end
  function bundle(M, pts, n, gap, axis) { const k = kit(); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * gap; k.add(M.wire, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p, j) => V(p[0] + axis[0] * o, p[1] + axis[1] * o + (j && j < pts.length - 1 ? (rnd() - .5) * .12 : 0), p[2] + axis[2] * o))), 40, gap * .44, 6)); } return k; }
  function plug(M, nx, nz, w, d, k = kit()) { k.rbox(M.black, w, 1.5, d, 0, .75, 0, .06); k.box(M.black, w > d ? .6 : .2, .9, w > d ? .2 : .6, w > d ? 0 : -w / 2 - .12, .75, w > d ? d / 2 + .12 : 0); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) k.box(M.dark, .3, .2, .3, (i - (nx - 1) / 2) * .42, -.05, (j - (nz - 1) / 2) * .42); return k; }

  function create(host, opt = {}) {
    const still = opt.still, r = new T.WebGLRenderer({ antialias: true, failIfMajorPerformanceCaveat: !opt.force, powerPreference: "low-power" }); // throws without (fast enough) 3D: the caller shows the drawing
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = T.PCFSoftShadowMap; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const cv = r.domElement; cv.setAttribute("aria-hidden", "true"); cv.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y"; host.append(cv);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1.3, 5, 400); scene.background = new T.Color("#34465a");
    const pm = new T.PMREMGenerator(r), env = pm.fromScene(new T.RoomEnvironment(), .04); scene.environment = env.texture; scene.environmentIntensity = .5; pm.dispose();
    const sun = new T.DirectionalLight("#fff4e2", 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 170 }); scene.add(sun, sun.target);
    const M = materials();
    const mat = new T.Mesh(new T.PlaneGeometry(500, 500), std("#ffffff", .85, 0, { map: tex(256, 256, (g, w) => { g.fillStyle = "#3c5067"; g.fillRect(0, 0, w, w); g.strokeStyle = "#48607a"; g.lineWidth = 2; g.strokeRect(0, 0, w, w); }) })); mat.material.map.wrapS = mat.material.map.wrapT = T.RepeatWrapping; mat.material.map.repeat.set(50, 50); mat.rotation.x = -PI / 2; mat.position.y = -1; mat.receiveShadow = true; scene.add(mat);

    const TABLE = V(-46, 3.2, 4), HOME = V(0, 0, 0), board = makeBoard(M); board.position.copy(TABLE); scene.add(board);
    const bx = kit(); bx.rbox(M.card, 27, 4, 33.5, TABLE.x + BW / 2, .95, TABLE.z + BH / 2, .15); scene.add(bx.done());
    const pcase = makeCase(M); scene.add(pcase);
    const P = {}, put = (id, o, parent, x, y, z) => { o.position.set(x, y, z); o.visible = false; parent.add(o); P[id] = { o, home: o.position.clone(), rot: o.rotation.clone() }; return o; };
    put("cpu", makeCpu(M), board, CPU[0], .17, CPU[1]);
    const pa = new T.Mesh(new T.SphereGeometry(.55, 24, 12), M.paste); pa.scale.set(1, .45, 1); put("paste", pa, board, CPU[0], .6, CPU[1]);
    put("cooler", makeCooler(M), board, CPU[0], .57, CPU[1]);
    [0, 1, 2, 3].forEach(i => put("ram" + (i + 1), makeRam(M), board, RAMX[i], .22, RAMZ));
    const m2 = put("m2", makeM2(M), board, 14.7, .32, 17.9); put("gpu", makeGpu(M), board, .05, .1, 20.6); P.board = { o: board, home: HOME.clone() };
    const so = kit(), sc = kit(); for (const [x, z] of HOLES) { so.cyl(M.gold, .46, .74, x, FLOOR + .42, z, 0, 0, 6); so.cyl(M.hole, .2, .02, x, FLOOR + .8, z, 0, 0, 12); sc.cyl(M.steel, .34, .16, x, .1, z, 0, 0, 16); sc.box(M.hole, .4, .03, .08, x, .185, z); } put("standoffs", so.done(), pcase, 0, 0, 0); put("screws", sc.done(), board, 0, 0, 0);
    put("psu", makePsu(M), pcase, -.6, -.5, 34.1);
    // cables: from the power supply to where they belong
    const cab = (id, pts, n, gap, axis, pw, pd, nx, nz) => { const k = bundle(M, pts, n, gap, axis), e = pts[pts.length - 1]; const o = k.done(new T.Group()), pl = plug(M, nx, nz, pw, pd).done(); pl.position.set(e[0], e[1] - 1.45, e[2]); o.add(pl); put(id, o, scene, 0, 0, 0); };
    cab("c24", [[13.6, 2.6, 36.3], [18, 2.6, 36.4], [25.4, 1, 33], [27.5, .2, 24], [27.3, 1.6, 14], [25.6, 4.6, ATX[1]], [ATX[0], 3.9, ATX[1]], [ATX[0], 2.4, ATX[1]]], 12, .4, [0, 0, 1], .98, 5.2, 2, 12);
    cab("c8", [[13.6, 7, 36.3], [19, 6, 36.2], [27, .6, 30], [29.4, -.3, 14], [27, -.2, 1], [18, -.2, -1.9], [8, 0, -2.1], [EPS[0], 2.4, -1.7], [EPS[0], 4, .1], [EPS[0], 2.5, EPS[1]]], 4, .42, [.75, 0, .65], 1.9, .98, 4, 2);
    cab("cg", [[13.6, 11, 36.3], [20, 11.5, 35.5], [26, 12.4, 30], [23.5, 15.6, 24], [19.05, 15.9, 21.6], [19.05, 13.8, 21.3]], 4, .42, [1, 0, 0], 2, 1, 4, 2);
    const fanCable = (id, to) => { const k = kit(); k.add(M.wire, new T.TubeGeometry(new T.CatmullRomCurve3([V(CPU[0] + 2.5, 4.6, CPU[1] - 3.6), V(CPU[0] + 3.4, 4.6, CPU[1] - 5), V(to[0] + .3, 3.2, to[1] + .5), V(to[0], 1.4, to[1])]), 30, .14, 8)); k.rbox(M.black, 1.1, .8, .55, to[0], .85, to[1], .05); put(id, k.done(), board, 0, 0, 0); }; fanCable("cfan", CPUFAN);
    const hd = kit(); hd.add(M.black, new T.TubeGeometry(new T.CatmullRomCurve3([V(-2.2, .45, 5.1), V(-6, .45, 5.1), V(-12, -.2, 7), V(-24, -.5, 10)]), 30, .32, 10)); hd.rbox(M.black, 2.2, .95, 1.9, -1.4, .42, 5.1, .15); put("video", hd.done(), scene, 0, 0, 0);
    // the plug in your hand: large, with its holes and its name
    const hand = (id, name) => { const o = plug(M, 4, 2, 2, 1), n = 4; for (let i = 0; i < n; i++) for (const s of [-1, 1]) o.cyl(M.wire, .19, 7, (i - 1.5) * .46, 5, s * .23, 0, 0, 8); const g = o.done(), f = new T.Mesh(new T.PlaneGeometry(1.8, .8), new T.MeshBasicMaterial({ map: label(180, 80, "#ffd84a", [[name, 90, 58, 50, "#2f2500", 800]]) })); f.position.set(0, .8, .74); g.add(f); g.rotation.set(-.75, .1, 0); g.scale.setScalar(2.7); put(id, g, scene, 34, 9, 17); g.rotation.set(-1, 0, 0); };
    hand("cpuplug", "CPU"); hand("gpuplug", "PCIe");

    /* ---------- camera: goes to the work by itself; a sideways swipe looks around ---------- */
    let goal = TABLE, lk = 0, tn = 0; // goal: where the board is, or is on its way to
    const B = (x, y, z, rad, az = 0, el = 58) => () => ({ p: V(x, y, z).add(goal), rad, az, el }), W = (x, y, z, rad, az = 0, el = 58) => () => ({ p: V(x, y, z), rad, az, el });
    const VIEW = { board: B(12.2, 0, 14.6, 19, -8, 60), cpu: B(CPU[0], 1, CPU[1], 6.6, -14, 52), cooler: B(CPU[0], 2.5, CPU[1], 9.5, -16, 46), ram: B(16.4, 1, 9, 6.6, 0, 58), notch: B(18.2, 1.5, 8.85, 3.6, 78, 24), m2: B(10.6, 0, 17.2, 7.4, 0, 56), fan: B(12.6, 1, 14.8, 17.5, 0, 80), case: W(18.5, 2, 17.5, 29, 8, 60), standoffs: W(12.3, 0, 15.3, 18, 4, 66), psu: W(9, 6, 31, 18, 14, 68), gpu: W(13, 6, 17, 16, 10, 56), cables: W(17.5, 5, 14, 18.5, 0, 74), led: B(20.4, 0, 2.4, 5.4, 0, 60), back: W(-1, 5, 14, 15, -78, 20), all: W(19, 4, 19, 31, 20, 50) };
    let cur = "board", view = VIEW.board(), dAz = 0, spinning = false, dead = false, raf = 0, idle = 0, last = 0, W0 = 0, H0 = 0; const tw = [], tags = [], slow = [];
    const aim = () => { const a = (view.az + dAz) * PI / 180, e = view.el * PI / 180, f = Math.tan(cam.fov * PI / 360), d = view.rad / (f * Math.min(1, cam.aspect / 1.15)); cam.position.set(view.p.x + d * Math.cos(e) * Math.sin(a), view.p.y + d * Math.sin(e), view.p.z + d * Math.cos(e) * Math.cos(a)); cam.lookAt(view.p); cam.updateMatrixWorld(); sun.target.position.copy(view.p); sun.position.set(view.p.x - 28, view.p.y + 78, view.p.z + 26); };
    const place2 = () => { for (const t of tags) { const p = t.at().project(cam); t.el.style.left = Math.max(t.pad, Math.min(100 - t.pad, (p.x + 1) * 50)) + "%"; t.el.style.top = Math.max(9, Math.min(91, (1 - p.y) * 50)) + "%"; } };
    const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h || (w === W0 && h === H0)) return; W0 = w; H0 = h; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    const spins = [P.cooler.o.userData.spin, ...P.gpu.o.userData.spins, ...pcase.userData.spins];
    const frame = now => { raf = 0; if (dead) return; const dt = Math.min(200, now - last || 16); r.shadowMap.needsUpdate = tw.length > 0 || !spinning; /* turning fans alone don't need new shadows */ if (last && now - last < 2000) slow.push(now - last); last = now; for (let i = tw.length - 1; i >= 0; i--) { const t = tw[i]; t.t += dt; const k = Math.min(1, t.t / t.ms); t.f(k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2); if (k === 1) { tw.splice(i, 1); t.ok(); } } if (spinning) spins.forEach((s, i) => s.rotation.y -= dt * (.014 + i * .001)); size(); aim(); place2(); r.render(scene, cam); if (slow.length === 40) { const a = slow.slice().sort((x, y) => x - y)[20]; if (a > 90 && opt.onSlow) opt.onSlow(a); } clearTimeout(idle); if (tw.length) kick(); else if (spinning && onScreen) idle = setTimeout(kick, 25); else last = 0; /* turning fans: about 30 pictures a second is enough */ };
    const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
    const tween = (ms, f) => new Promise(ok => { if (still || !ms) { f(1); kick(); return ok(); } tw.push({ t: 0, ms, f, ok }); kick(); });
    let onScreen = true; const io = new IntersectionObserver(e => { onScreen = e[0].isIntersecting; if (onScreen) kick(); }); io.observe(host);
    const ro = new ResizeObserver(kick); ro.observe(host);
    let hx = null; cv.addEventListener("pointerdown", e => { hx = e.clientX; }); const mv = e => { if (hx === null) return; dAz = Math.max(-70, Math.min(70, dAz - (e.clientX - hx) * .35)); hx = e.clientX; if (opt.onLook) opt.onLook(true); kick(); }, up = () => { hx = null; }; cv.addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); if (!dead && opt.onSlow) opt.onSlow(0); });
    const look = (name, ms = 700) => { cur = name; if (opt.onLook) opt.onLook(false); const id = ++lk, a = { ...view, p: view.p.clone() }, b = VIEW[name](), d0 = dAz; return tween(ms, k => { if (id !== lk) return; view = { p: a.p.clone().lerp(b.p, k), rad: a.rad + (b.rad - a.rad) * k, az: a.az + (b.az - a.az) * k, el: a.el + (b.el - a.el) * k }; dAz = d0 * (1 - k); }); };
    const at = { slot: i => () => V(RAMX[i], 1.2, RAMZ - 5 + i * 3.1).add(board.position), cpufan: () => V(CPUFAN[0], 1.2, CPUFAN[1]).add(board.position), sysfan: () => V(SYSFAN[0], 1.2, SYSFAN[1]).add(board.position), usb3: () => V(USB3[0], 1, USB3[1]).add(board.position), atx: () => V(ATX[0], 1.4, ATX[1]).add(board.position), eps: () => V(EPS[0], 1.4, EPS[1]).add(board.position), gpu: () => V(19, 12.6, 21.3), dram: () => V(LEDS.dram, .4, 1.4).add(board.position) };
    const HOVER = { cpu: 3.2, paste: 1.6, cooler: 5, m2: 2.4, gpu: 7, psu: 9, standoffs: 4 };
    const moveTo = (o, to, ms) => { const a = o.position.clone(); return tween(ms, k => o.position.lerpVectors(a, to, k)); };
    return {
      look, reset: () => look(cur), turned: () => Math.abs(dAz) > 3,
      // the part comes into view above its place, turned `q` quarter turns
      async hover(ids, name, q = 0) { ids = [].concat(ids); for (const id of ids) { const p = P[id]; p.o.visible = true; if (id !== "board") p.o.position.copy(p.home).y += HOVER[id.replace(/\d/, "")] ?? 1.7; p.o.rotation.y = -q * PI / 2; } await look(name); },
      turn: (ids, q) => { ids = [].concat(ids); const a = P[ids[0]].o.rotation.y, id = ++tn; return tween(260, k => id === tn && ids.forEach(id => { P[id].o.rotation.y = a + (-q * PI / 2 - a) * k; })); },
      async refuse(ids) { ids = [].concat(ids); const y = ids.map(id => P[id].home.y + (HOVER[id.replace(/\d/, "")] ?? 1.7)); await tween(420, k => ids.forEach((id, i) => { P[id].o.position.y = y[i] - Math.sin(k * PI) * 1.4; P[id].o.position.x = P[id].home.x + Math.sin(k * PI * 6) * .12; })); },
      async drop(ids, ms = 600) { ids = [].concat(ids); tn++; await Promise.all(ids.map(id => { const p = P[id]; p.o.visible = true; p.o.rotation.y = 0; return moveTo(p.o, p.home, ms); })); },
      show: (id, on = true) => { P[id].o.visible = on; kick(); }, hold: (id, on = true) => { P[id].o.visible = on; kick(); },
      async mount(ms = 1300) { goal = HOME; P.screws.o.visible = ms === 0; if (!ms) { board.position.copy(HOME); return look("case", 0); } const mine = look("case", 900).then(() => lk), a = board.position.clone(), n = lk; await tween(ms, k => { board.position.lerpVectors(a, HOME, k); board.position.y += Math.sin(k * PI) * 19; }); P.screws.o.visible = true; kick(); await mine; if (lk === n) await look("standoffs"); },
      led: (n, on = true) => { const [m, g] = board.userData.led[n]; m.material.color.set(on ? "#ff5a45" : "#dfe3e6"); m.material.emissive.set(on ? "#ff2a12" : "#000"); m.material.emissiveIntensity = 1.6; g.visible = on; kick(); },
      power: () => { spinning = !still; kick(); },
      // `el` follows a place in the picture
      pin: (el, where, pad = 7) => { tags.push({ el, at: typeof where === "string" ? (where.startsWith("slot") ? at.slot(+where[4] - 1) : at[where]) : where, pad }); kick(); }, unpin: () => { tags.length = 0; },
      above: id => () => P[id].o.getWorldPosition(V(0, 0, 0)), info: () => r.info.render, ms: () => slow.slice(),
      dispose() { dead = true; cancelAnimationFrame(raf); clearTimeout(idle); io.disconnect(); ro.disconnect(); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); env.dispose(); r.dispose(); r.forceContextLoss(); cv.remove(); }
    };
  }
  return { create };
})();
