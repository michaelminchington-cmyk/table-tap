// Oddsoup: the falling-substance simulation and creature behaviour. No DOM in here.
const World = (() => {
  let W = 0, H = 0, T, S, A, M, tick = 0, crit = [], nextId = 1;
  const found = new Uint8Array(N), seen = new Set(), species = new Set();
  const ev = {found(){}, species(){}, note(){}, boom(){}, sing(){}, whisper(){}};
  const R = Math.random, ri = n => (R() * n) | 0;
  const KIND = EL.map(e => e.kind), DEN = EL.map(e => e.den), OPT = EL.map(e => e.opt);
  const DEC = EL.map(e => e.opt.decay ? [ID[e.opt.decay[0]], e.opt.decay[1]] : null);
  const FLAM = EL.map(e => e.opt.flam || 0), HOT = EL.map(e => !!e.opt.hot), FOOD = EL.map(e => e.opt.food || null);
  const fluid = t => t === 0 || KIND[t] === 'L' || KIND[t] === 'G' || KIND[t] === 'E';
  const I = ID, MAXC = 60;

  function init(w, h) { W = w; H = h; const n = w * h; T = new Uint8Array(n); S = new Uint8Array(n); A = new Uint8Array(n); M = new Uint8Array(n); for (let i = 0; i < n; i++) S[i] = ri(256); crit = []; }
  function learn(t) { if (t && !found[t]) { found[t] = 1; ev.found(t); } }
  function set(i, t, aux = 0) { T[i] = t; A[i] = aux; S[i] = ri(256); M[i] = tick & 255; if (t && !found[t]) learn(t); }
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
    for (const c of crit) if (Math.hypot(c.x - cx, c.y - cy) < r) c.en -= 40;
  }
  function ignite(j) { const t = T[j]; if (t === I.gunpowder) { boom(j % W, (j / W) | 0, 5 + ri(3)); return; }
    const b = OPT[t].burn; if (b === 'coal') set(j, R() < .45 ? I.coal : I.fire); else if (b && R() < .3) set(j, ID[b]); else set(j, I.fire); }

  // Things that grow, leak or appetite: one small rule each.
  const SPECIALS = {
    spark(i, x, y) { const j = nb(i, x, y); if (j >= 0) { const t = T[j];
        if (t === I.gunpowder || (FLAM[t] && t !== I.oxygen && R() < FLAM[t])) { ignite(j); return true; }
        if (t === I.metal || t === I.mercury || t === I.gold) { let p = j, d = [1, -1, W, -W][ri(4)]; for (let k = 0; k < 60; k++) { const q = p + d; if (q < 0 || q >= W * H || (Math.abs(d) === 1 && ((q / W) | 0) !== ((p / W) | 0))) break; if (T[q] === t) { p = q; if (R() < .15) d = [1, -1, W, -W][ri(4)]; continue; } if (T[q] !== T[i] && fluid(T[q])) { swap(i, q); return true; } d = [1, -1, W, -W][ri(4)]; } } }
      const dx = ri(3) - 1, q = i + W + dx; if (y < H - 1 && x + dx >= 0 && x + dx < W && (T[q] === 0 || KIND[T[q]] === 'G' || T[q] === I.water)) swap(i, q); return false; },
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
  // Growth is slow by design. The tiny sun calls this too, to hurry things along.
  function grow(i, x, y, boost) {
    const t = T[i], k = boost ? 60 : 1, up = y > 0 ? i - W : -1;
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
        if (GROWS[t]) { grow(i, x, y, false); if (T[i] !== t) continue; }
        move(i, x, y, t);
      } }
    for (let n = crit.length - 1; n >= 0; n--) if (!live(crit[n])) crit.splice(n, 1);
  }
  function react(i, j, rx) {
    if (!seen.has(rx.r.i)) seen.add(rx.r.i);
    const {x, y} = rx; let born = null, at = i;
    if (typeof x === 'string') { born = x; set(i, 0); } else if (x >= 0) set(i, x);
    if (typeof y === 'string') { born = y; at = j; set(j, 0); } else if (y >= 0) set(j, y);
    if (born) birth(born.slice(1), at % W, (at / W) | 0);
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

  // ---------- creatures ----------
  const flv = c => c.sp && c.sp !== 'blip' ? SPECIAL[c.sp].fl : c.p;
  const flies = c => c.sp ? !!SPECIAL[c.sp].fly : c.stage >= 1 && (c.p === 'star' || c.p === 'sweet');
  function meet(c) { const k = speciesKey(c); if (!species.has(k)) { species.add(k); ev.species(k, c); } }
  function birth(sp, x, y, parent) {
    if (crit.length >= MAXC) return null;
    const c = {id:nextId++, x, y, dir:R() < .5 ? -1 : 1, en:90, eat:{}, n:0, stage:0, p:null, s:null, sp, age:0, tx:-1, ty:-1, cd:300, hurt:0};
    if (parent && !parent.sp) { c.sp = null; c.stage = 1; c.p = parent.p; c.eat[parent.p] = 4; c.n = 10; }
    crit.push(c); meet(c); return c;
  }
  function eatFlavour(c, f, n = 1) {
    c.eat[f] = (c.eat[f] || 0) + n; c.n += n; c.en = Math.max(c.en, Math.min(135, c.en + 9 * n));
    if (c.sp && c.sp !== 'blip') return;
    const top = Object.entries(c.eat).sort((a, b) => b[1] - a[1]);
    if (c.stage === 0 && c.n >= 8) { c.sp = null; c.stage = 1; c.p = top[0][0]; meet(c); }
    else if (c.stage === 1 && c.n >= 26) { c.stage = 2; c.p = top[0][0]; c.s = top[1] && top[1][1] >= c.n * .15 ? top[1][0] : c.p; meet(c); }
    else if (c.stage === 2 && c.n >= 90) { c.stage = 3; meet(c); build(c); }
  }
  function build(c) {
    const art = ['...#...','..###..','.#####.','#######','.#...#.','.#...#.','.#...#.'], m = ID[FL[c.p].hall], x0 = Math.max(0, Math.min(W - 7, (c.x | 0) - 3)); let base = c.y | 0;
    while (base < H - 1 && fluid(T[(base + 1) * W + Math.min(W - 1, x0 + 3)])) base++;
    art.forEach((r, ry) => [...r].forEach((ch, rx) => { const yy = base - 6 + ry, i = yy * W + x0 + rx; if (ch === '#' && yy >= 0 && fluid(T[i])) set(i, m, 1); }));
    if (base - 5 >= 0) { const i = (base - 2) * W + x0 + 3; if (T[i] === 0) set(i, m === I.glowcap ? I.dreamdust : I.glowcap, 1); }
    ev.note('An elder has founded ' + FL[c.p].civ + '.');
  }
  function die(c, burnt) {
    const i = (c.y | 0) * W + (c.x | 0);
    for (const o of [0, 1, -1, -W]) { const j = i + o; if (j >= 0 && j < W * H && T[j] === 0 && R() < .7) set(j, I.bone); }
    if (burnt && c.sp !== 'boo' && R() < .35) birth('boo', c.x | 0, Math.max(0, (c.y | 0) - 3));
    return false;
  }
  const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? -1 : T[y * W + x];
  const pass = t => t === 0 || (t > 0 && (KIND[t] === 'L' || KIND[t] === 'G' || KIND[t] === 'E' || KIND[t] === 'F' || t === I.grass || t === I.flower || t === I.leaf || t === I.kelp || t === I.vine || t === I.whisper || t === I.sprout));
  function live(c) {
    c.age++; c.cd--; const f = flv(c), ghost = c.sp === 'boo'; if (!ghost) c.en -= .008; if (c.hurt > 0) c.hurt--;
    if (c.en <= 0) return die(c, c.burnt);
    if (ghost && c.age > 9000) return false;
    let x = c.x | 0, y = c.y | 0;
    // hazards and lunch, sampled around the body
    for (let n = 0; n < 3; n++) { const a = x + ri(7) - 3, b = y - ri(5) + 1, t = at(a, b); if (t <= 0) continue;
      if (!ghost) {
        if ((HOT[t] && f !== 'fire') || (t === I.acid && f !== 'toxic') || t === I.void || (t === I.grump && f !== 'toxic')) { if (Math.abs(a - x) < 3) { c.en -= t === I.lava || t === I.void ? 6 : 2.5; c.burnt = HOT[t]; c.hurt = 12; c.dir = a > x ? -1 : 1; c.tx = -1; } continue; }
      }
      if (FOOD[t] && c.age >= (c.full || 0)) { const i = b * W + a; c.full = c.age + (c.en > 125 ? 45 : 18); if (t === I.elixir) c.cd = Math.min(c.cd, 0), c.en = 140; set(i, 0); if (t === I.idea && !ghost && (!c.sp || c.sp === 'blip')) { ev.note('Somebody has had an idea.'); if (c.stage < 2) { c.eat.dream = (c.eat.dream || 0) + 6; c.n = 25; if (c.stage === 0) eatFlavour(c, 'dream'); c.n = 26; eatFlavour(c, 'dream'); } c.n = 90; eatFlavour(c, 'dream'); } else eatFlavour(c, FOOD[t]); c.tx = -1; }
    }
    if (f === 'meat' && c.age % 40 === 0 && c.en < 95) for (const o of crit) if (o !== c && o.sp !== 'boo' && (o.stage < c.stage || c.sp) && flv(o) !== 'meat' && Math.abs(o.x - x) < 5 && Math.abs(o.y - y) < 6) { o.en = -1; o.burnt = false; eatFlavour(c, 'meat', 3); break; }
    // look for dinner
    if (c.age % 24 === 0 && c.tx < 0) { let best = 1e9; for (let n = 0; n < 70; n++) { const a = x + ri(49) - 24, b = y + ri(31) - 18, t = at(a, b); if (t > 0 && FOOD[t]) { const d = Math.abs(a - x) + Math.abs(b - y) * 1.5; if (d < best) { best = d; c.tx = a; c.ty = b; } } } if (c.tx >= 0) c.tt = 160; }
    if (c.tx >= 0 && --c.tt < 0) c.tx = -1;
    // get about
    const pace = c.sp === 'snail' || f === 'leaf' ? 7 : f === 'meat' ? 3 : 5, below = at(x, y + 1), wet = KIND[at(x, y)] === 'L';
    if (flies(c)) { if (c.age % 4 === 0) { const gx = c.tx >= 0 ? Math.sign(c.tx - x) : c.dir, gy = c.tx >= 0 ? Math.sign(c.ty - y) : (R() < .5 ? 0 : (y > H * .75 || !pass(below) ? -1 : y < H * .2 ? 1 : ri(3) - 1));
        if (R() < .7) { if (ghost ? x + gx >= 0 && x + gx < W : pass(at(x + gx, y))) c.x = x + gx; else { c.dir *= -1; c.tx = -1; } } x = c.x | 0; if (ghost ? y + gy > 6 && y + gy < H : pass(at(x, y + gy))) c.y = y + gy; if (gx) c.dir = gx; }
      if (f === 'star' && !c.sp && R() < .0006) { const a = 4 + ri(W - 8), b = 8 + ri(H - 12); if (at(a, b) === 0) { c.x = a; c.y = b; c.tx = -1; } } }
    else {
      if (!pass(at(x, y))) { if (y > 0) c.y--; }
      else if (wet && (f !== 'water' || c.tx < 0)) { if (c.age % 4 === 0) { if (KIND[at(x, y - 1)] === 'L') c.y--; } }
      else if (wet) { if (c.age % 4 === 0) { const g = Math.sign(c.ty - y); if (pass(at(x, y + g))) c.y += g; } }
      else if (y < H - 1 && pass(below) && KIND[below] !== 'L') c.y++;
      else if (y < H - 1 && KIND[below] === 'L' && f === 'water') c.y++;
      if (c.age % pace === 0 && R() < .8) { if (c.tx >= 0 && c.tx !== x) c.dir = Math.sign(c.tx - x); else if (R() < .012) c.dir *= -1; const nx = x + c.dir; y = c.y | 0;
        if (nx < 2 || nx >= W - 2) { c.dir *= -1; c.tx = -1; } else { let h = 0; while (h <= 4 && !pass(at(nx, y - h))) h++; const ahead = at(nx, y + 1); if (h > 4 || (HOT[ahead] && f !== 'fire') || (ahead === I.acid && f !== 'toxic')) { c.dir *= -1; c.tx = -1; } else { c.x = nx; c.y = y - h; } } }
    }
    x = c.x = Math.max(0, Math.min(W - 1, c.x | 0)); y = c.y = Math.max(0, Math.min(H - 1, c.y | 0));
    // leave a mark
    if ((c.stage >= 1 || c.sp !== 'blip') && c.en > 55 && f) { const s = c.s && R() < .3 ? c.s : f; if (R() < .0011) { const j = y * W + Math.max(0, Math.min(W - 1, x - c.dir * 3)); if (T[j] === 0) set(j, ID[FL[s].make]); } }
    if (c.stage === 3 && R() < .00025) ev.whisper(c);
    if (crit.length < 36 && c.cd <= 0 && c.en > 118 && !ghost && (c.stage >= 2 || c.en > 139 || (c.sp && c.sp !== 'blip'))) { const kid = birth(c.sp || 'blip', x, y, c); c.cd = 1500 + ri(1200); if (kid) c.en -= 45; }
    return true;
  }

  // ---------- painting and landscapes ----------
  function paint(cx, cy, r, t, dense) {
    const k = KIND[t], p = t === 0 || k === 'S' || dense ? 1 : t === I.spark ? .12 : k === 'P' || k === 'L' ? .3 : .15;
    for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r + .6 || (p < 1 && R() > p)) continue; const i = y * W + x, u = T[i];
      if (t === 0) { set(i, 0); continue; } if (u === t) continue;
      if (u === 0 || KIND[u] === 'G' || KIND[u] === 'E' || (k === 'S' && KIND[u] === 'L')) set(i, t); }
    if (t === 0) for (let n = crit.length - 1; n >= 0; n--) if (Math.hypot(crit[n].x - cx, crit[n].y - 2 - cy) <= r) crit.splice(n, 1);
  }
  function shake() { for (let n = 0; n < W * H * .6; n++) { const i = ri(W * H), j = i - W * (1 + ri(6)) + ri(9) - 4; if (j < 0) continue; if ('PLF'.includes(KIND[T[i]] || '-') && (T[j] === 0 || 'PLF'.includes(KIND[T[j]] || '-'))) swap(i, j); } for (const c of crit) c.y = Math.max(5, c.y - 6); }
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
  function save() { let out = '', i = 0; const n = W * H; while (i < n) { const t = T[i]; let c = 1; while (i + c < n && T[i + c] === t && c < 9999) c++; out += t.toString(36).padStart(2, '0') + c.toString(36) + ' '; i += c; }
    return {v:1, w:W, h:H, keys:EL.map(e => e.key).join(' '), cells:out, crit:crit.map(c => ({...c}))}; }
  function load(d) { const map = d.keys.split(' ').map(k => ID[k] ?? 0); init(d.w, d.h); let i = 0; for (const s of d.cells.split(' ')) { if (!s) continue; const t = map[parseInt(s.slice(0, 2), 36)], c = parseInt(s.slice(2), 36); T.fill(t, i, i + c); i += c; } for (i = 0; i < T.length; i++) if (T[i] === I.mushroom || T[i] === I.glowcap || GROWS[T[i]] && T[i] !== I.sprout) A[i] = 1;
    crit = (d.crit || []).filter(c => c && Number.isFinite(c.x) && Number.isFinite(c.y) && (!c.sp || SPECIAL[c.sp])); nextId = 1 + Math.max(0, ...crit.map(c => c.id || 0)); }
  // Grow a smaller world: the old one stays whole, with its land mirrored outwards and new sky above.
  function expand(w, h) {
    const o = {T, S, A, W, H, crit}; w = Math.max(w, W); h = Math.max(h, H); if (w === W && h === H) return;
    init(w, h); const ox = (w - o.W) >> 1, oy = h - o.H, p = o.W * 2;
    for (let x = 0; x < w; x++) { let m = (((x - ox) % p) + p) % p; if (m >= o.W) m = p - 1 - m; for (let y = 0; y < o.H; y++) { const a = y * o.W + m, b = (y + oy) * w + x; T[b] = o.T[a]; S[b] = o.S[a]; A[b] = o.A[a]; } }
    crit = o.crit; for (const c of crit) { c.x += ox; c.y += oy; c.tx = -1; }
  }
  const snap = () => ({T:T.slice(), S:S.slice(), A:A.slice(), crit:JSON.stringify(crit)});
  const restore = s => { T.set(s.T); S.set(s.S); A.set(s.A); crit = JSON.parse(s.crit); };
  return {init, step, paint, shake, landscape, save, load, expand, snap, restore, birth, eatFlavour, learn, set, boom, found, seen, species, ev, flies, get W(){return W}, get H(){return H}, get T(){return T}, get S(){return S}, get tick(){return tick}, get crit(){return crit}};
})();
