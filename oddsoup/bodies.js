// Oddsoup: solid things that fall. A body is a drawn or broken-off shape that keeps its pixels while it drops,
// tips, stacks, floats and gets knocked about. Its cells always live in the world grid too (B says whose they are),
// so heat, water and reactions treat them like any others. sim.js owns the grid; no DOM in here.
const makeBodies = ev => {
  const KIND = EL.map(e => e.kind), G = .05, TOP = 2.4, TURN = Math.PI / 2;
  const RHO = EL.map(e => ({wood:.6, ice:.9, spiral:.6, metal:5, rock:2.8, obsidian:2.4, diamond:3.4, glass:2.4, mirror:2.6, crystal:2.5, sun:4, nano:2, void:6}[e.key] || (e.group === 'life' || e.key === 'whisper' ? .4 : 2.4)));
  const LIQ = EL.map(e => e.kind !== 'L' ? 0 : ({lava:2.6, mercury:9, oil:.8, brine:1.1, honey:1.4}[e.key] || 1));
  const SOFT = EL.map(e => e.kind === 'S' && (e.group === 'life' && e.key !== 'wood' || e.key === 'whisper' || e.key === 'spiral')); // plants root themselves instead of rolling about
  let T, S, A, M, B, W, H, all = new Map(), nextId = 1, stroke = null, seen, now = 0;
  function reset(t, s, a, m, w, h) { T = t; S = s; A = a; M = m; W = w; H = h; B = new Uint16Array(w * h); seen = new Uint32Array(w * h); all.clear(); stroke = null; mark = 0; }
  let mark = 0;
  const loose = i => T[i] === 0 || 'LGFE'.includes(KIND[T[i]]);
  const solid = i => { const k = KIND[T[i]]; return T[i] !== 0 && (k === 'S' || (k === 'P' && (i + W >= W * H || !loose(i + W)))); }; // grains in mid-air get brushed aside

  const crust = i => T[i] === ID.obsidian && A[i] === 7; // still sinking, see SPECIALS.obsidian in sim.js

  // ---------- shapes ----------
  function weigh(b) { let m = 0, x = 0, y = 0, I = 0; const {w, h, t} = b; for (let i = 0; i < t.length; i++) if (t[i]) { const r = RHO[t[i]]; m += r; x += r * (i % w); y += r * (i / w | 0); } b.m = m; b.cx = x / m; b.cy = y / m;
    for (let i = 0; i < t.length; i++) if (t[i]) I += RHO[t[i]] * ((i % w - b.cx) ** 2 + ((i / w | 0) - b.cy) ** 2 + .17); b.I = I; b.r = Math.hypot(w, h) / 2; b.slip = t.some(v => v === ID.ice) ? .06 : .55; return b; }
  function make(cells, from) {
    let x0 = W, x1 = 0, y0 = H, y1 = 0; for (const i of cells) { const x = i % W, y = i / W | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, b = {w, h, t:new Uint8Array(w * h), s:new Uint8Array(w * h), a:new Uint8Array(w * h), ang:0, vx:0, vy:0, om:0, ...from};
    do nextId = nextId % 65000 + 1; while (all.has(nextId)); b.id = nextId; const gi = [], li = [];
    for (const i of cells) { const l = ((i / W | 0) - y0) * w + i % W - x0; b.t[l] = T[i]; b.s[l] = S[i]; b.a[l] = A[i]; B[i] = b.id; gi.push(i); li.push(l); }
    weigh(b); b.x = x0 + b.cx; b.y = y0 + b.cy; b.gi = gi; b.li = li; all.set(b.id, b); wake(b); return b;
  }
  function wake(b) { b.awake = true; b.still = 0; b.ax = b.x; b.ay = b.y; b.aa = b.ang; }
  // Where the shape would sit at a pose; null if something solid is in the way.
  function raster(b, x, y, ang, force) {
    const c = Math.cos(ang), s = Math.sin(ang), {w, h, t, cx, cy} = b, gi = [], li = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [u, v] of [[-cx, -cy], [w - 1 - cx, -cy], [-cx, h - 1 - cy], [w - 1 - cx, h - 1 - cy]]) { const p = x + u * c - v * s, q = y + u * s + v * c; x0 = Math.min(x0, p); x1 = Math.max(x1, p); y0 = Math.min(y0, q); y1 = Math.max(y1, q); }
    for (let gy = Math.floor(y0 - .5); gy <= Math.ceil(y1 + .5); gy++) for (let gx = Math.floor(x0 - .5); gx <= Math.ceil(x1 + .5); gx++) {
      const u = gx - x, v = gy - y, lx = Math.floor(cx + u * c + v * s + .5 + 1e-6), ly = Math.floor(cy - u * s + v * c + .5 + 1e-6); if (lx < 0 || ly < 0 || lx >= w || ly >= h) continue; const l = ly * w + lx; if (!t[l]) continue;
      if (gx < 0 || gx >= W || gy >= H) { if (force) continue; return null; } if (gy < 0) continue; const i = gy * W + gx; if (!force && solid(i)) return null; gi.push(i); li.push(l); }
    return {gi, li};
  }
  function lift(b) { for (const i of b.gi) if (B[i] === b.id) { B[i] = 0; T[i] = 0; A[i] = 0; } }
  function stamp(b, old) {
    const out = [], {gi, li} = b, mk = now & 255; for (let k = 0; k < gi.length; k++) { const i = gi[k], l = li[k]; if (T[i]) out.push(i, T[i], S[i], A[i]); T[i] = b.t[l]; S[i] = b.s[l]; A[i] = b.a[l]; B[i] = b.id; }
    // whatever was there (water, smoke, a stray grain) moves into the space just left behind, or up and over
    let v = 0; for (let k = 0; k < out.length; k += 4) { let to = -1; while (v < old.length && to < 0) { if (T[old[v]] === 0) to = old[v]; v++; } if (to < 0) for (let i = out[k] - W, n = 0; i >= 0 && n < 90; i -= W, n++) if (T[i] === 0) { to = i; break; } if (to >= 0) { T[to] = out[k + 1]; S[to] = out[k + 2]; A[to] = out[k + 3]; M[to] = mk; } }
  }
  // Read back what the world did to the cells: burnt, melted, erased, turned to something else.
  function sync(b) { let lost = false, turned = false; for (let k = 0; k < b.gi.length; k++) { const i = b.gi[k], l = b.li[k]; if (B[i] !== b.id) { b.t[l] = 0; lost = true; } else { if (b.t[l] !== T[i]) { b.t[l] = T[i]; turned = true; } b.s[l] = S[i]; b.a[l] = A[i]; } } b.dirty = false; return lost ? 2 : turned ? 1 : 0; }
  function split(b) {
    lift(b); all.delete(b.id); const {w, h, t} = b, on = new Uint8Array(w * h), done = new Uint8Array(w * h), c = Math.cos(b.ang), s = Math.sin(b.ang); for (const l of b.li) on[l] = 1;
    for (let q = 0; q < t.length; q++) { if (!t[q] || done[q]) continue; const list = [q]; done[q] = 1; let shown = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
      for (let n = 0; n < list.length; n++) { const l = list[n], x = l % w, y = l / w | 0; shown += on[l]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (let e = -1; e <= 1; e++) for (let d = -1; d <= 1; d++) { const a = x + d, f = y + e, j = f * w + a; if (a >= 0 && f >= 0 && a < w && f < h && t[j] && !done[j]) { done[j] = 1; list.push(j); } } }
      if (!shown) continue; const nw = x1 - x0 + 1, nh = y1 - y0 + 1, p = {w:nw, h:nh, t:new Uint8Array(nw * nh), s:new Uint8Array(nw * nh), a:new Uint8Array(nw * nh), ang:b.ang, om:b.om};
      for (const l of list) { const j = ((l / w | 0) - y0) * nw + l % w - x0; p.t[j] = t[l]; p.s[j] = b.s[l]; p.a[j] = b.a[l]; }
      weigh(p); const dx = p.cx + x0 - b.cx, dy = p.cy + y0 - b.cy, rx = dx * c - dy * s, ry = dx * s + dy * c; p.x = b.x + rx; p.y = b.y + ry; p.vx = b.vx - b.om * ry; p.vy = b.vy + b.om * rx;
      do nextId = nextId % 65000 + 1; while (all.has(nextId)); p.id = nextId; Object.assign(p, raster(p, p.x, p.y, p.ang, true)); if (!p.gi.length) continue; const keep = p.gi.map((i, k) => T[i] && KIND[T[i]] === 'S' ? -1 : k).filter(k => k >= 0); p.gi = keep.map(k => p.gi[k]); p.li = keep.map(k => p.li[k]); all.set(p.id, p); stamp(p, []); wake(p); }
  }

  // ---------- motion ----------
  // The slope of whatever is being touched: a straight line fitted through the surface a few cells either side.
  function normal(j, dx, dy) {
    const x = j % W, y = j / W | 0, hard = (a, b) => a < 0 || a >= W || b >= H || (b >= 0 && solid(b * W + a)); let n = 0, st = 0, ss = 0, tt = 0, ts = 0;
    for (let t = -3; t <= 3; t++) { const a = x + t * Math.abs(dy), b = y + t * Math.abs(dx); if (hard(a - 3 * dx, b - 3 * dy)) continue; for (let q = -2; q <= 2; q++) if (hard(a + q * dx, b + q * dy)) { n++; st += t; ss += q; tt += t * t; ts += t * q; break; } }
    const den = n * tt - st * st, k = n > 2 && den ? (n * ts - st * ss) / den : 0, l = Math.hypot(1, k); return [(-dx + k * Math.abs(dy)) / l, (-dy + k * Math.abs(dx)) / l];
  }
  function contacts(b) {
    const c = []; for (const i of b.gi) { const x = i % W, y = i / W | 0;
      if (y === H - 1) c.push([x, y, 0, 1, -1]); else if (solid(i + W)) c.push([x, y, 0, 1, i + W]);
      if (x === 0) c.push([x, y, -1, 0, -1]); else if (solid(i - 1)) c.push([x, y, -1, 0, i - 1]); if (x === W - 1) c.push([x, y, 1, 0, -1]); else if (solid(i + 1)) c.push([x, y, 1, 0, i + 1]); if (y && solid(i - W)) c.push([x, y, 0, -1, i - W]); }
    if (c.length > 10) { const pick = new Set(); for (const f of [q => q[0], q => -q[0], q => q[1], q => -q[1]]) { let k = 0; for (let n = 1; n < c.length; n++) if (f(c[n]) < f(c[k])) k = n; pick.add(k); } for (let n = 0; n < 6; n++) pick.add((n + .5) * c.length / 6 | 0); return [...pick].map(k => c[k]); }
    return c;
  }
  function solve(b) {
    const cs = contacts(b); if (!cs.length) return; let hard = 0;
    for (const c of cs) { [c[5], c[6]] = c[4] < 0 ? [-c[2], -c[3]] : normal(c[4], c[2], c[3]); c[7] = c[0] + c[2] * .5 - b.x; c[8] = c[1] + c[3] * .5 - b.y; const vn = (b.vx - b.om * c[8]) * c[5] + (b.vy + b.om * c[7]) * c[6]; hard = Math.min(hard, vn); c[10] = vn < -.6 ? -.15 * vn : 0; c[11] = c[12] = 0;
      const o = c[4] >= 0 && B[c[4]] ? all.get(B[c[4]]) : null; c[9] = o && o !== b && (o.awake || (vn < -.35 && o.m < b.m * 8)) ? o : null; if (c[9] && !o.awake) wake(o); }
    if (hard < -.8 && b.m > 12) ev.thud(Math.min(1, -hard / 2.4) * Math.min(1, b.m / 400), b.x / W);
    for (let it = 0; it < 10; it++) for (const c of cs) { const [, , , , , nx, ny, rx, ry, o, e] = c, qx = o ? b.x + rx - o.x : 0, qy = o ? b.y + ry - o.y : 0;
      const vel = () => [b.vx - b.om * ry - (o ? o.vx - o.om * qy : 0), b.vy + b.om * rx - (o ? o.vy + o.om * qx : 0)];
      const push = (ux, uy, j) => { b.vx += ux * j / b.m; b.vy += uy * j / b.m; b.om += (rx * uy - ry * ux) * j / b.I; if (o) { o.vx -= ux * j / o.m; o.vy -= uy * j / o.m; o.om -= (qx * uy - qy * ux) * j / o.I; } };
      const mass = (ux, uy) => 1 / b.m + (rx * uy - ry * ux) ** 2 / b.I + (o ? 1 / o.m + (qx * uy - qy * ux) ** 2 / o.I : 0);
      // impulses add up over the passes, so a flat landing shares itself evenly instead of starting a spin
      let v = vel(); const was = c[11]; c[11] = Math.max(0, was + (e - v[0] * nx - v[1] * ny) / mass(nx, ny)); push(nx, ny, c[11] - was);
      v = vel(); const tx = -ny, ty = nx, wf = c[12], cap = b.slip * c[11]; c[12] = Math.max(-cap, Math.min(cap, wf - (v[0] * tx + v[1] * ty) / mass(tx, ty))); push(tx, ty, c[12] - wf); }
  }
  function float(b) {
    const lo = new Map(), hi = new Map(); for (const i of b.gi) { const y = i / W | 0, x = i % W; if (!(lo.get(y) <= x)) lo.set(y, x); if (!(hi.get(y) >= x)) hi.set(y, x); }
    // Mostly water underneath means it is in water, whatever lava is still clinging to its sides.
    let hot = 0, cool = 0; for (const i of b.gi) if (i + W < W * H) { const v = LIQ[T[i + W]]; if (v > 1.5) hot++; else if (v) cool++; } const most = cool > hot ? 1.4 : 99;
    const rho = new Map(); let wetRows = 0; for (const [y, x] of lo) { const l = x > 0 ? LIQ[T[y * W + x - 1]] : 0, r = hi.get(y) < W - 1 ? LIQ[T[y * W + hi.get(y) + 1]] : 0, v = Math.min(most, Math.max(l, r)); if (v) { rho.set(y, v); wetRows++; } }
    if (!wetRows) return 0; let n = 0, thick = 1; for (const i of b.gi) { const v = rho.get(i / W | 0); if (!v) continue; n++; thick = Math.max(thick, v); const f = G * v; b.vy -= f / b.m; b.om -= (i % W - b.x) * f / b.I; }
    const k = n / b.gi.length * .05 * Math.sqrt(thick); b.vx *= 1 - k; b.vy *= 1 - k; b.om *= 1 - k * 1.5; return n / b.gi.length;
  }
  function go(b, dx, dy, da) { const p = raster(b, b.x + dx, b.y + dy, b.ang + da); if (!p) return false; b.x += dx; b.y += dy; b.ang += da; b.gi = p.gi; b.li = p.li; return true; }
  function move(b) {
    const old = b.gi; lift(b); b.vy += G; b.wet = float(b); const sp = Math.hypot(b.vx, b.vy); if (sp > TOP) { b.vx *= TOP / sp; b.vy *= TOP / sp; } b.om = Math.max(-.12, Math.min(.12, b.om * .995));
    if (b.li.length < 6) b.om = 0;
    const n = Math.min(4, Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) + Math.abs(b.om) * b.r)));
    for (let q = 0; q < n; q++) { solve(b); if (b.li.length < 6) b.om = 0; const dx = b.vx / n, dy = b.vy / n, da = b.om / n, turning = Math.abs(da) * b.r > .004;
      if (go(b, dx, dy, da)) continue; const up = !turning ? 0 : go(b, dx, dy - .5, da) ? .5 : go(b, dx, dy - 1, da) ? 1 : 0;
      if (up) { const e = b.vx ** 2 + b.vy ** 2 + b.I / b.m * b.om ** 2, k = Math.sqrt(Math.max(.75, 1 - 2 * G * up / (e + 1e-6))); b.vx *= k; b.vy *= k; b.om *= k; continue; } // climbing over a corner costs speed
      if (turning && (go(b, dx + .6, dy, da) || go(b, dx - .6, dy, da))) continue;
      if (go(b, dx, dy, 0) || go(b, 0, dy, 0) || go(b, dx, 0, 0) || go(b, dx, -1, 0)) { b.om *= .7; continue; } b.vx *= .5; b.vy *= .5; b.om *= .5; }
    if (Math.abs(b.x - b.ax) + Math.abs(b.y - b.ay) > .8 || Math.abs(b.ang - b.aa) * b.r > .9) { b.ax = b.x; b.ay = b.y; b.aa = b.ang; b.still = 0; } else b.still++;
    if (b.still > 45) { const flat = Math.round(b.ang / TURN) * TURN, d = flat - b.ang; if (d && Math.abs(d) < .13) for (const up of [0, -.5, .5, -1]) if (go(b, 0, up, d)) { b.ang = flat; break; } }
    if (old !== b.gi || b.gi.length) stamp(b, old); if (b.still > 45) rest(b);
  }
  const under = b => { let n = 0, l = W, r = -1; for (const i of b.gi) { const j = i + W; if (j >= W * H || (B[j] !== b.id && solid(j))) { n++; const x = i % W; l = Math.min(l, x); r = Math.max(r, x); } } return {n, l, r}; };
  function rest(b) { b.awake = false; b.vx = b.vy = b.om = 0; b.sup = under(b); b.nap = !b.wet ? 0 : b.sup.n ? 40 : 6; if (b.sup.n && b.t.every(t => !t || SOFT[t])) { for (const i of b.gi) if (B[i] === b.id) B[i] = 0; all.delete(b.id); } }
  function check(b) { // has the ground gone, or the tide come in?
    if (b.nap && --b.nap === 0) return wake(b); const u = under(b), s = b.sup; if ((!b.wet || s.n) && (u.n < s.n * .6 || u.l > s.l + 2 || u.r < s.r - 2 || !u.n)) return wake(b);
    if (!b.wet && b.m / b.li.length < 1.2) for (let k = 0; k < 6; k++) { const i = b.gi[Math.random() * b.gi.length | 0], x = i % W; if ((x > 0 && LIQ[T[i - 1]] >= 1) || (x < W - 1 && LIQ[T[i + 1]] >= 1)) return wake(b); }
  }

  // ---------- what counts as one thing ----------
  function flood(i, ok, eight) { const list = [i]; seen[i] = mark; for (let n = 0; n < list.length; n++) { const p = list[n], x = p % W, y = p / W | 0; for (let e = -1; e <= 1; e++) for (let d = -1; d <= 1; d++) { if (!(d || e) || (!eight && d && e)) continue; const a = x + d, f = y + e; if (a < 0 || f < 0 || a >= W || f >= H) continue; const j = f * W + a; if (seen[j] !== mark && ok(j)) { seen[j] = mark; list.push(j); } } } return list; }
  // While a finger is down the drawing hangs in the air. Lifting it lets go. Touching something solid glues the two together.
  const hold = () => { stroke = new Set(); };
  function release() {
    const mine = stroke; stroke = null; if (!mine) return; mark++;
    for (const i of mine) { if (seen[i] === mark || KIND[T[i]] !== 'S' || B[i]) continue; const soft = SOFT[T[i]]; let fixed = false; const ids = new Set();
      const list = flood(i, j => { if (KIND[T[j]] !== 'S') return false; if (soft) return SOFT[T[j]] && !B[j]; if (mine.has(j) && !B[j]) return !SOFT[T[j]]; if (SOFT[T[j]] && !B[j] || crust(j)) return false; if (B[j]) { ids.add(B[j]); return true; } fixed = true; return false; }, false);
      if (soft && list.some(j => j + W >= W * H || (solid(j + W) && seen[j + W] !== mark))) continue; if (fixed || list.length > 14000) continue;
      for (const id of ids) { const o = all.get(id); if (o) { for (const j of o.gi) if (B[j] === id && seen[j] !== mark) { seen[j] = mark; list.push(j); } all.delete(id); } } make(list); }
  }
  // Anything solid that nothing holds up any more comes loose: a felled tree, an undermined arch, ice on a pond.
  function scan() {
    mark++; for (let i = 0; i < W * H; i++) { if (KIND[T[i]] !== 'S' || !T[i] || B[i] || seen[i] === mark || crust(i)) continue;
      const list = flood(i, j => T[j] && KIND[T[j]] === 'S' && !B[j] && !crust(j), true); if (list.length > 14000) continue; let held = false, on = 0;
      for (const j of list) { if (j + W >= W * H) { held = true; break; } const k = j + W; if (B[k]) on = B[k]; else if (KIND[T[k]] === 'P') { held = true; break; } if (!on) for (const n of [j - 1, j + 1, j - W]) if (n >= 0 && B[n]) on = B[n]; }
      if (held || (list.length < 3 && T[i] === ID.leaf)) continue;
      if (on) { const o = all.get(on); if (o) { all.delete(on); const b = make([...o.gi.filter(j => B[j] === on), ...list], {vx:o.vx, vy:o.vy, om:o.om}); if (o.awake) continue; b.awake = false; b.wet = o.wet; b.sup = under(b); b.nap = o.nap; } } else if (all.size < 400) make(list); }
  }
  function step(tick) {
    now = tick; if (tick % 24 === 0 && !stroke) scan();
    for (const b of [...all.values()]) { if (!all.has(b.id)) continue; if (b.awake || b.dirty) { const s = sync(b); if (s === 2) { split(b); continue; } if (s) { const {cx, cy} = b; weigh(b); const dx = b.cx - cx, dy = b.cy - cy; b.x += dx * Math.cos(b.ang) - dy * Math.sin(b.ang); b.y += dx * Math.sin(b.ang) + dy * Math.cos(b.ang); } }
      if (b.awake) move(b); else if ((tick + b.id) % 10 === 0) check(b); }
  }
  // A cell was changed by something other than us.
  function touched(i, t) { const b = all.get(B[i]); if (KIND[t] !== 'S' || !t) B[i] = 0; if (b) b.dirty = true; }
  function blast(x, y, r) { for (const b of all.values()) { const d = Math.hypot(b.x - x, b.y - y); if (d > r + b.r + 4) continue; wake(b); const f = 260 / (b.m + 60) / (1 + d / (r + 4)); b.vx += (b.x - x) / (d + 1) * f; b.vy += (b.y - y) / (d + 1) * f - f * .5; b.om += (Math.random() - .5) * .06; } }
  function shake() { for (const b of all.values()) { wake(b); b.vy -= .9 + Math.random() * .6; b.vx += Math.random() * 1.2 - .6; b.om += Math.random() * .08 - .04; } }
  function regroup(b2) { B.set(b2); all.clear(); stroke = null; const by = new Map(); for (let i = 0; i < B.length; i++) if (B[i]) { if (!T[i] || KIND[T[i]] !== 'S') { B[i] = 0; continue; } (by.get(B[i]) || by.set(B[i], []).get(B[i])).push(i); } for (const l of by.values()) make(l); }
  const free = i => { B[i] = 0; };
  return {reset, free, step, hold, release, scan, touched, blast, shake, regroup, drawn:i => stroke && stroke.add(i), get all(){return all}, get B(){return B}, get holding(){return !!stroke}};
};
