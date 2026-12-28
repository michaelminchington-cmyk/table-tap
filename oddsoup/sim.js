// Oddsoup: the falling-substance simulation and creature behaviour. No DOM in here.
const World = (() => {
  let W = 0, H = 0, T, S, A, M, tick = 0;
  const found = new Uint8Array(N), seen = new Set();
  const ev = {found(){}, learned(){}, boom(){}, sing(){}, tick(){}, birth(){}, blast(){}, erase(){}, shaken(){}, thud(){}}; // life.js and app.js listen here
  const R = Math.random, ri = n => (R() * n) | 0;
  const KIND = EL.map(e => e.kind), DEN = EL.map(e => e.den), OPT = EL.map(e => e.opt);
  const DEC = EL.map(e => e.opt.decay ? [ID[e.opt.decay[0]], e.opt.decay[1]] : null);
  const FLAM = EL.map(e => e.opt.flam || 0), HOT = EL.map(e => !!e.opt.hot), FOOD = EL.map(e => e.opt.food || null);
  const fluid = t => t === 0 || KIND[t] === 'L' || KIND[t] === 'G' || KIND[t] === 'E';
  const I = ID;

  const solids = makeBodies(ev);
  function init(w, h) { W = w; H = h; const n = w * h; T = new Uint8Array(n); S = new Uint8Array(n); A = new Uint8Array(n); M = new Uint8Array(n); for (let i = 0; i < n; i++) S[i] = ri(256); solids.reset(T, S, A, M, w, h); }
  function learn(t) { if (t && !found[t]) { found[t] = 1; ev.learned(t); ev.found(t); } }
  function set(i, t, aux = 0) { if (solids.B[i]) solids.touched(i, t); T[i] = t; A[i] = aux; S[i] = ri(256); M[i] = tick & 255; if (t && !found[t]) learn(t); }
  function swap(i, j) { let v = T[i]; T[i] = T[j]; T[j] = v; v = S[i]; S[i] = S[j]; S[j] = v; v = A[i]; A[i] = A[j]; A[j] = v; M[j] = M[i] = tick & 255; }
  const nb = (i, x, y) => { const d = ri(4); return d === 0 ? (x > 0 ? i - 1 : -1) : d === 1 ? (x < W - 1 ? i + 1 : -1) : d === 2 ? (y > 0 ? i - W : -1) : (y < H - 1 ? i + W : -1); };
  const sinks = (t, j) => { const u = T[j]; return u === 0 || ((KIND[u] === 'L' || KIND[u] === 'G' || KIND[u] === 'F' || KIND[u] === 'E') && DEN[u] < DEN[t] && u !== t); };
  const count = (x, y, r, t) => { let c = 0; for (let b = Math.max(0, y - r); b <= Math.min(H - 1, y + r); b++) for (let a = Math.max(0, x - r); a <= Math.min(W - 1, x + r); a++) if (T[b * W + a] === t) c++; return c; };

  function boom(cx, cy, r) {
    ev.boom(cx, cy);
    for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy); if (d > r * (.7 + R() * .3)) continue;
      const i = y * W + x, t = T[i]; if (t === I.obsidian || t === I.diamond || t === I.void) continue;
      if (t === I.gunpowder) { if (d > 1) { set(i, I.fire); continue; } }
      set(i, R() < .35 ? I.fire : R() < .3 ? I.smoke : 0);
    }
    solids.blast(cx, cy, r); ev.blast(cx, cy, r);
  }
  function ignite(j) { const t = T[j]; if (t === I.gunpowder) { boom(j % W, (j / W) | 0, 5 + ri(3)); return; }
    const b = OPT[t].burn; if (b === 'coal') set(j, R() < .45 ? I.coal : I.fire); else if (b && R() < .3) set(j, ID[b]); else set(j, I.fire); }

  // Things that grow, leak or appetite: one small rule each.
  const SPECIALS = {
    spark(i, x, y) { const j = nb(i, x, y); if (j >= 0) { const t = T[j];
        if (t === I.gunpowder || (FLAM[t] && t !== I.oxygen && R() < FLAM[t])) { ignite(j); return true; }
        if (t === I.metal || t === I.mercury || t === I.gold) { let p = j, d = [1, -1, W, -W][ri(4)]; for (let k = 0; k < 60; k++) { const q = p + d; if (q < 0 || q >= W * H || (Math.abs(d) === 1 && ((q / W) | 0) !== ((p / W) | 0))) break; if (T[q] === t) { p = q; if (R() < .15) d = [1, -1, W, -W][ri(4)]; continue; } if (T[q] !== T[i] && fluid(T[q])) { swap(i, q); return true; } d = [1, -1, W, -W][ri(4)]; } } }
      const dx = ri(3) - 1, q = i + W + dx; if (y < H - 1 && x + dx >= 0 && x + dx < W && (T[q] === 0 || KIND[T[q]] === 'G' || T[q] === I.water)) swap(i, q); return false; },
    // Fresh from the lava (7) it is loose rubble: it sinks through water a piece at a time and sets once it lands. On lava it stays as a crust.
    obsidian(i, x, y) { if (A[i] !== 7) return; if (y >= H - 1) { A[i] = 0; return; } const u = T[i + W];
      if (u === 0 || (u !== I.lava && 'LGFE'.includes(KIND[u]))) { if (R() < .7) swap(i, i + W); return true; }
      if (u === I.lava) return; const d = R() < .5 ? -1 : 1, open = j => T[j] === 0 || (T[j] !== I.lava && 'LGFE'.includes(KIND[T[j]]));
      if (x + d >= 0 && x + d < W && open(i + d) && open(i + W + d)) { if (R() < .5) swap(i, i + W + d); return true; }
      if (!(u === I.obsidian && A[i + W] === 7) && R() < .03) A[i] = 0; },
    fire(i, x, y) { for (let k = 0; k < 2; k++) { const j = nb(i, x, y); if (j >= 0) { const t = T[j]; if (t === I.gunpowder || (FLAM[t] && R() < FLAM[t])) { ignite(j); if (R() < .5) A[i] = 0; } } }
      if (++A[i] > 14 && R() < .14) { set(i, R() < .3 ? I.smoke : 0); return true; }
      const dx = ri(3) - 1; if (y > 0 && x + dx >= 0 && x + dx < W && T[i - W + dx] === 0 && R() < .4) swap(i, i - W + dx); return false; },
    lava(i, x, y) { const j = nb(i, x, y); if (j >= 0) { const t = T[j]; if (t === I.gunpowder || (FLAM[t] && R() < FLAM[t])) ignite(j); else if (t === 0 && R() < .0002) set(j, I.fire); } },
    plasma(i, x, y) { const j = nb(i, x, y); if (j >= 0) { const t = T[j]; if (t === I.gunpowder || (FLAM[t] && R() < FLAM[t] * 2)) ignite(j); else if (t === 0 || KIND[t] === 'G') swap(i, j); } },
    sun(i, x, y) { const j = nb(i, x, y); if (j >= 0 && (T[j] === I.gunpowder || (FLAM[T[j]] && R() < FLAM[T[j]] * .2))) ignite(j); if (R() < .004) { const a = x + ri(41) - 20, b = y + ri(41) - 20; if (a >= 0 && b >= 0 && a < W && b < H) grow(b * W + a, a, b, true); } },
    steam(i, x, y) { if (y < H * .16 && R() < .02) set(i, I.cloud); },
    cloud(i, x, y) { if (R() < .0009 && y < H - 1 && T[i + W] === 0) { set(i + W, I.water); if (R() < .8) set(i, 0); } },
    storm(i, x, y) { if (y < H - 1 && T[i + W] === 0) { if (R() < .0008) set(i + W, I.spark); else if (R() < .001) { set(i + W, I.water); if (R() < .6) set(i, 0); } } },
    void(i, x, y) { const j = nb(i, x, y); if (j >= 0 && T[j] && T[j] !== I.void && T[j] !== I.sand && T[j] !== I.water && T[j] !== I.timesand && T[j] !== I.unwater && T[j] !== I.obsidian && R() < .03) { set(j, 0); if (R() < .08) set(i, 0); } },
    sing(i, x) { if (R() < .0005) ev.sing(x / W); },
    timesand(i) { if (R() < .0002) set(i, I.sand); },
    grump(i, x, y) { const j = nb(i, x, y); if (j >= 0 && (T[j] === I.grass || T[j] === I.leaf || T[j] === I.moss) && R() < .02) set(j, I.ash); },
  };
  // By day every plant gives off oxygen, into the air or as bubbles in water. app.js sets sun from the time of day.
  let sun = 1; const BREATH = EL.map(e => ({leaf:2e-4, grass:2.5e-4, moss:2.5e-4, flower:2.5e-4, vine:2.5e-4, cactus:2.5e-4, sprout:2.5e-4, whisper:2.5e-4, spiral:1.5e-4, kelp:4e-4})[e.key] || 0);
  function breathe(i, x, y) { const j = nb(i, x, y); if (j >= 0 && (T[j] === 0 || T[j] === I.water || T[j] === I.brine) && count(x, y, 4, I.oxygen) < 3) set(j, I.oxygen); }
  // Growth is slow by design. The tiny sun calls this too, to hurry things along.
  function grow(i, x, y, boost) {
    const t = T[i], k = boost ? 60 : 1, up = y > 0 ? i - W : -1; if (BREATH[t] && R() < BREATH[t] * (boost ? 20 : sun)) breathe(i, x, y);
    switch (EL[t].key) {
      case 'algae': { const j = nb(i, x, y); if (j < 0) return; if (T[j] === I.water && R() < .004 * k && count(x, y, 2, t) < 9) set(j, t); else if (T[j] === I.water && R() < .0008) set(j, I.oxygen); else if (T[j] === 0 && y > 0 && R() < .0004) set(j, I.oxygen); break; }
      case 'plankton': { const j = nb(i, x, y); if (j >= 0 && T[j] === I.brine && R() < .002 * k && count(x, y, 3, t) < 8) set(j, t); break; }
      case 'moss': { if (R() < .004 * k) { const a = x + ri(3) - 1, b = y + ri(3) - 1, j = b * W + a; if (a >= 0 && b >= 0 && a < W && b < H - 1 && T[j] === 0) { const g = T[j + W]; if (g === I.rock || g === I.soil || g === I.brick || g === I.concrete || g === I.wood || g === I.obsidian) set(j, t); } } break; }
      case 'grass': case 'whisper': { if (R() > .005 * k) return; let h = 0; while (y + h < H && T[i + h * W] === t) h++;
        if (up >= 0 && T[up] === 0 && h < 2 + (S[i] & 1) + (x * 7 % 3)) { set(up, t); }
        else if (t === I.grass && up >= 0 && T[up] === 0 && R() < .07 * (boost ? .3 : 1) && !count(x, y, 5, I.flower)) set(up, I.flower);
        else if (t === I.grass && up >= 0 && T[up] === 0 && R() < .008) set(up, I.seed);
        const s = x + (R() < .5 ? -1 : 1); if (s >= 0 && s < W) for (let b = Math.max(1, y - 2); b < Math.min(H - 1, y + 4); b++) { const j = b * W + s, g = T[j + W]; if (T[j] === 0 && (g === I.soil || g === I.mud)) { set(j, t); break; } } break; }
      case 'flower': { if (y < H - 1 && T[i + W] === 0) { set(i, I.seed); return; } if (R() < .0012 * k) { const j = nb(i, x, y); if (j >= 0 && T[j] === 0) set(j, I.seed); } if (R() < .0004) set(i, 0); break; }
      case 'sprout': { if (!A[i]) A[i] = 12 + ri(16); if (R() > .06 * (boost ? 6 : 1)) return; const left = A[i] - 1, r = R(), dx = r < .16 ? -1 : r < .32 ? 1 : 0, j = up >= 0 && x + dx >= 0 && x + dx < W ? up + dx : -1;
        const open = j >= 0 && (T[j] === 0 || KIND[T[j]] === 'G' || KIND[T[j]] === 'L' || T[j] === I.leaf || T[j] === I.grass);
        if (left < 2 || !open) { set(i, I.wood); const q = 3 + ri(3); for (let b = -q; b <= q * .6; b++) for (let a = -q - 1; a <= q + 1; a++) if (a * a + b * b * 1.4 < q * q * (.7 + R() * .5)) { const xx = x + a, yy = y + b; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const n = yy * W + xx; if (T[n] === 0 || KIND[T[n]] === 'G') set(n, R() < .025 ? I.flower : I.leaf); } return; }
        set(i, I.wood); set(j, I.sprout, left); if (left < 14 && R() < .16) { const s = x + (R() < .5 ? -1 : 1); if (s >= 0 && s < W && T[y * W + s] === 0) set(y * W + s, I.sprout, 2 + ri(4)); } break; }
      case 'leaf': if (R() < .00002 * k && y < H - 1 && T[i + W] === 0) set(i + W, I.seed); break;
      case 'vine': if (y < H - 1 && T[i + W] === 0 && R() < .006 * k && count(x, y, 2, t) < 6) set(i + W, t); break;
      case 'cactus': { if (!A[i]) A[i] = 5 + ri(6); if (A[i] > 1 && R() < .02 * k) { if (up >= 0 && T[up] === 0) { set(up, t, A[i] - 1); if (A[i] === 5) for (const d of [-2, 2]) if (x + d >= 0 && x + d < W && T[i + d] === 0 && T[i + d / 2] === 0) { set(i + d / 2, t, 1); set(i + d, t, 1); if (T[i + d - W] === 0) set(i + d - W, t, 1); } } A[i] = 1; } break; }
      case 'spiral': { if (!A[i]) A[i] = 26 + ri(14); if (A[i] > 1 && R() < .05 * k) { const n = A[i], an = n * .55, dx = Math.round(Math.cos(an)), dy = Math.round(Math.sin(an) * .8 - .5), a = x + dx, b = y + dy, j = b * W + a; if (a >= 0 && b >= 0 && a < W && b < H && (dx || dy)) { if (T[j] === 0 || KIND[T[j]] === 'G') { set(j, t, n - 1); A[i] = 1; } else if (T[j] === t && A[j] <= 1) { A[j] = n - 1; A[i] = 1; } else A[i] = n - 1; } else A[i] = n - 1; } break; }
      case 'kelp': { if (!A[i]) A[i] = 14 + ri(14); if (A[i] > 1 && R() < .02 * k && up >= 0) { const j = up + (x > 0 && x < W - 1 ? ri(3) - 1 : 0); if (KIND[T[j]] === 'L') { set(j, t, A[i] - 1); A[i] = 1; } } break; }
      case 'coral': case 'crystal': { const liq = I.brine; if (R() < (t === I.coral ? .003 : .0012) * k) { const a = x + ri(3) - 1, b = y - ri(2), j = b * W + a; if (a >= 0 && a < W && b >= 0 && T[j] === liq && count(a, b, 1, t) < 3) set(j, t); } break; }
      case 'mushroom': case 'glowcap': { if (!A[i]) { A[i] = 1; const h = 1 + ri(3); let j = i, ok = 0; for (let n = 0; n < h; n++) { if (j - W >= 0 && T[j - W] === 0) { j -= W; set(j, t, 1); S[j] = 1; ok = 1; } else break; } if (ok) { const cx = j % W; for (let d = -2; d <= 2; d++) if (cx + d >= 0 && cx + d < W && T[j + d] === 0) { set(j + d, t, 1); S[j + d] = 0; } if (j - W >= 0) for (let d = -1; d <= 1; d++) if (cx + d >= 0 && cx + d < W && T[j - W + d] === 0) { set(j - W + d, t, 1); S[j - W + d] = 2; } } }
        if (t === I.mushroom && R() < .0006 * (boost ? 10 : 1) && up >= 0 && T[up] === 0) set(up, I.spore); break; }
      case 'nano': { if (!A[i]) A[i] = 4 + ri(5); if (A[i] > 1 && R() < .01 * k) { const j = nb(i, x, y); if (j >= 0 && (T[j] === I.metal || T[j] === I.rock || T[j] === I.rust || T[j] === I.concrete)) set(j, t, T[j] === I.metal ? A[i] : A[i] - 1); } break; }
    }
  }
  const SPEC = EL.map(e => SPECIALS[e.key] || null);
  const GROWS = EL.map(e => ['algae','plankton','moss','grass','whisper','flower','sprout','leaf','vine','cactus','spiral','kelp','coral','crystal','mushroom','glowcap','nano'].includes(e.key));

  function step() {
    tick++; const mk = tick & 255;
    for (let y = H - 1; y >= 0; y--) { const flip = R() < .5;
      for (let q = 0; q < W; q++) { const x = flip ? W - 1 - q : q, i = y * W + x, t = T[i];
        if (t === 0 || M[i] === mk) continue;
        const j = nb(i, x, y);
        if (j >= 0 && T[j]) { const rx = REACT[t * N + T[j]]; if (rx && R() < rx.r.p) { react(i, j, rx); continue; } }
        const dc = DEC[t]; if (dc && R() < dc[1]) { set(i, dc[0]); continue; }
        if (SPEC[t] && SPEC[t](i, x, y)) continue; if (T[i] !== t || M[i] === mk) continue;
        if (GROWS[t] && !solids.B[i]) { grow(i, x, y, false); if (T[i] !== t) continue; }
        move(i, x, y, t);
      } }
    solids.step(tick); ev.tick();
  }
  function react(i, j, rx) {
    if (!seen.has(rx.r.i)) seen.add(rx.r.i);
    const {x, y} = rx; let born = null, at = i;
    if (typeof x === 'string') { born = x; set(i, 0); } else if (x >= 0) set(i, x, x === I.obsidian ? 7 : 0);
    if (typeof y === 'string') { born = y; at = j; set(j, 0); } else if (y >= 0) set(j, y, y === I.obsidian ? 7 : 0);
    if (born) ev.birth(born.slice(1), at % W, (at / W) | 0);
  }
  function move(i, x, y, t) {
    const k = KIND[t], dir = R() < .5 ? -1 : 1;
    if (k === 'P') { if (y >= H - 1) return; if (DEN[t] < 7 && R() < .55) return;
      const b = i + W; if (sinks(t, b)) { if (T[b] === 0 || R() < .5) swap(i, b); return; }
      if (R() < .75) for (const d of [dir, -dir]) if (x + d >= 0 && x + d < W && sinks(t, b + d) && fluid(T[i + d])) { swap(i, b + d); return; } }
    else if (k === 'L') { const v = OPT[t].visc || 0; if (v && R() < v * .8) return;
      if (y < H - 1) { const b = i + W; if (sinks(t, b)) { swap(i, b); return; } for (const d of [dir, -dir]) if (x + d >= 0 && x + d < W && sinks(t, b + d) && (T[i + d] === 0 || KIND[T[i + d]] !== 'S')) { swap(i, b + d); return; } }
      const reach = v > .5 ? 1 : 4; let to = -1; for (let n = 1; n <= reach; n++) { const a = x + dir * n; if (a < 0 || a >= W || !(T[i + dir * n] === 0 || (KIND[T[i + dir * n]] === 'G'))) break; to = i + dir * n; if (y < H - 1 && T[to + W] === 0) break; } if (to >= 0) swap(i, to); }
    else if (k === 'G') { if (t === I.spore) { if (R() < .3) { const dx = ri(3) - 1, dy = R() < .7 ? 1 : -1, a = x + dx, b = y + dy; if (a >= 0 && a < W && b >= 0 && b < H && T[b * W + a] === 0) swap(i, b * W + a); } return; }
      if (R() < .45) return; const dx = ri(3) - 1, ups = y > 0 && x + dx >= 0 && x + dx < W;
      if (ups) { const j = i - W + dx, u = T[j]; if (u === 0 || (KIND[u] === 'L') || (KIND[u] === 'G' && DEN[u] > DEN[t])) { swap(i, j); return; } }
      if (R() < (DEN[t] === 2 ? .12 : .6) && x + dir >= 0 && x + dir < W && T[i + dir] === 0) swap(i, i + dir); }
    else if (k === 'F') { if (y > 0 && KIND[T[i - W]] === 'L' && t !== I.plankton && R() < .3) { swap(i, i - W); return; }
      if (y < H - 1 && (T[i + W] === 0 || KIND[T[i + W]] === 'G')) { swap(i, i + W); return; }
      if (R() < .06) { const j = nb(i, x, y); if (j >= 0 && KIND[T[j]] === 'L') swap(i, j); } }
  }

  // ---------- painting and landscapes ----------
  function paint(cx, cy, r, t, dense) {
    const k = KIND[t], p = t === 0 || k === 'S' || dense ? 1 : t === I.spark ? .12 : k === 'P' || k === 'L' ? .3 : .15;
    for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r + .6 || (p < 1 && R() > p)) continue; const i = y * W + x, u = T[i];
      if (t === 0) { set(i, 0); continue; } if (u === t) continue;
      if (u === 0 || KIND[u] === 'G' || KIND[u] === 'E' || (k === 'S' && KIND[u] === 'L')) { set(i, t); if (k === 'S') solids.drawn(i); } }
    if (t === 0) ev.erase(cx, cy, r);
  }
  function shake() { for (let n = 0; n < W * H * .6; n++) { const i = ri(W * H), j = i - W * (1 + ri(6)) + ri(9) - 4; if (j < 0) continue; if ('PLF'.includes(KIND[T[i]] || '-') && (T[j] === 0 || 'PLF'.includes(KIND[T[j]] || '-'))) swap(i, j); } solids.shake(); ev.shaken(); }
  function landscape(kind) {
    const fill = (f) => { for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { const k = f(x / W, y / H, x, y); if (k) { T[y * W + x] = ID[k]; } } };
    const wob = (u, s) => Math.sin(u * 7 + s) * .022 + Math.sin(u * 17 + s * 2) * .01 + Math.sin(u * 41 + s) * .004;
    const inE = (u, v, cx, cy, rx, ry) => ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 < 1;
    if (kind === 'valley') fill((u, v) => { const lake = u > .36 && u < .96, g = Math.min(lake ? .725 : 1, .72 + wob(u, 1) - .1 * Math.exp(-((u - .08) ** 2) / .02)), wx = .66, rock = g + .11 + wob(u, 4);
      if (inE(u, v, wx, .7, .2, .1) && v > .745) return 'water'; if (inE(u, v, wx, .7, .27, .135) && v > .722) return 'sand';
      if (inE(u, v, .25, .93, .13, .035)) return 'lava'; if (inE(u, v, .25, .93, .17, .06)) return 'rock';
      if (inE(u, v, .82, .92, .07, .02)) return 'salt'; if (v > rock) return 'rock'; if (v > g) return 'soil'; });
    if (kind === 'volcano') fill((u, v) => { const d = Math.abs(u - .5), cone = .38 + d * 1.15 + wob(u, 3) * .6; if (d < .045 + Math.max(0, .5 - v) * .15 && v > .43) return 'lava'; if (inE(u, v, .5, .88, .3, .08)) return 'lava'; if (v > Math.min(cone, .86)) return v < .6 && d < .05 ? 0 : 'rock'; if (v > .8) return d > .3 ? 'soil' : 'sand'; });
    if (kind === 'ocean') fill((u, v) => { const bed = .86 + wob(u, 5) - .22 * Math.exp(-((u - .8) ** 2) / .012); if (v > bed + .05) return 'rock'; if (v > bed) return 'sand'; if (v > .52) return 'brine'; });
    if (kind === 'moon') fill((u, v) => { const g = .78 + wob(u, 2) - .03 * Math.abs(Math.sin(u * 11)); if (v > g + .02) return inE(u, v, .3, .92, .1, .03) ? 'ice' : inE(u, v, .72, .9, .1, .025) ? 'metal' : 'rock'; if (v > g) return 'stardust'; });
    if (kind === 'ocean') learn(I.brine);
  }

  // ---------- saving ----------
  const pack = (a, pad) => { let out = '', i = 0; const n = a.length; while (i < n) { const t = a[i]; let c = 1; while (i + c < n && a[i + c] === t && c < 9999) c++; out += t.toString(36).padStart(pad, '0') + c.toString(36) + ' '; i += c; } return out; };
  function save() {
    return {v:1, rubble:1, w:W, h:H, keys:EL.map(e => e.key).join(' '), cells:pack(T, 2), bodies:solids.all.size ? pack(solids.B, 4) : ''}; }
  function load(d) { const map = d.keys.split(' ').map(k => ID[k] ?? 0); init(d.w, d.h); let i = 0; for (const s of d.cells.split(' ')) { if (!s) continue; const t = map[parseInt(s.slice(0, 2), 36)], c = parseInt(s.slice(2), 36); T.fill(t, i, i + c); i += c; } for (i = 0; i < T.length; i++) if (T[i] === I.mushroom || T[i] === I.glowcap || GROWS[T[i]] && T[i] !== I.sprout) A[i] = 1;
    if (d.bodies) { const b = new Uint16Array(W * H); i = 0; for (const s of d.bodies.split(' ')) if (s) { const c = parseInt(s.slice(4), 36); b.fill(parseInt(s.slice(0, 4), 36), i, i + c); i += c; } solids.regroup(b); }
    // worlds saved before obsidian could sink: let any that is stranded on water go
    if (!d.rubble) for (i = W * (H - 1) - 1; i >= 0; i--) if (T[i] === I.obsidian && (T[i + W] === I.water || T[i + W] === I.brine || (T[i + W] === I.obsidian && A[i + W] === 7))) set(i, I.obsidian, 7), solids.free(i); }
  // Grow a smaller world: the old one stays whole, with its land mirrored outwards and new sky above.
  function expand(w, h) {
    const o = {T, S, A, W, H}; w = Math.max(w, W); h = Math.max(h, H); if (w === W && h === H) return [0, 0];
    init(w, h); const ox = (w - o.W) >> 1, oy = h - o.H, p = o.W * 2;
    for (let x = 0; x < w; x++) { let m = (((x - ox) % p) + p) % p; if (m >= o.W) m = p - 1 - m; for (let y = 0; y < o.H; y++) { const a = y * o.W + m, b = (y + oy) * w + x; T[b] = o.T[a]; S[b] = o.S[a]; A[b] = o.A[a]; } }
    return [ox, oy];
  }
  const snap = () => ({T:T.slice(), S:S.slice(), A:A.slice(), B:solids.B.slice()});
  const restore = s => { T.set(s.T); S.set(s.S); A.set(s.A); solids.regroup(s.B); };
  return {init, step, hold:solids.hold, release:solids.release, solids, paint, shake, landscape, save, load, expand, snap, restore, learn, set, boom, found, seen, ev, get W(){return W}, get H(){return H}, get T(){return T}, get S(){return S}, get tick(){return tick}, get sun(){return sun}, set sun(v){sun = v}};
})();
