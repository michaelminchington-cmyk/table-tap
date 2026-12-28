// Oddsoup: the one creature, and the small life around it. No DOM in here.
// A game goes: the player plays -> something stirs -> an egg -> four changes, each shaped by diet -> a final form that remakes the world.
const Life = (() => {
  const R = Math.random, ri = n => (R() * n) | 0, I = ID, pick = a => a[ri(a.length)];
  const KIND = EL.map(e => e.kind), FOOD = EL.map(e => e.opt.food || null), HOT = EL.map(e => !!e.opt.hot);
  const ev = {egg(){}, hatch(){}, cocoon(){}, change(){}, small(){}, note(){}, wish(){}, treat(){}, job(){}, twitch(){}, ready(){}, passed(){}};
  const NEED = [0, 30, 85, 165, 280, Infinity], SIZE = [8, 8, 11, 14, 17, 21, 21];
  const fresh = () => ({t:0, used:{}, pours:0, news:0, push:0, lx:null, ly:null, beast:null, small:[], met:[], rest:false, family:[]});
  const ELDER = 18000; // five minutes in its final form before it can lay the next egg
  let g = fresh(), ghost = null;
  const at = (x, y) => x < 0 || y < 0 || x >= World.W || y >= World.H ? -1 : World.T[y * World.W + x];
  const SCENERY = new Set(['grass','flower','leaf','kelp','vine','whisper','sprout','wood','cactus','mushroom','glowcap','spiral','coral'].map(k => I[k]));
  const pass = t => t === 0 || (t > 0 && ('LGEF'.includes(KIND[t]) || SCENERY.has(t)));
  const wet = t => t > 0 && (KIND[t] === 'L' || KIND[t] === 'F') && !HOT[t];
  const top = (o, skip) => Object.entries(o).filter(e => e[0] !== skip && e[1] > 0).sort((a, b) => b[1] - a[1]);
  const has = (b, f) => flavoursOf(b).includes(f);

  // ---------- before it hatches ----------
  function pour(t, x, y) { if (!t) return; const k = EL[t].key; g.used[k] = (g.used[k] || 0) + 1; g.pours++; g.lx = x; g.ly = y; if (FOOD[t]) g.offer = {t, until:g.t + 1500}; }
  // Food the player has just put down is more tempting than whatever grows wild.
  const offered = t => g.offer && g.offer.t === t && g.t < g.offer.until;
  function discovered(t) { const e = EL[t]; if (e.group === 'basic') return; g.news++; g.used[e.key] = (g.used[e.key] || 0) + 30; }
  function scores() { const o = {}; for (const [k, n] of Object.entries(g.used)) { const f = I[k] && affinity(I[k]); if (f) o[f] = (o[f] || 0) + Math.sqrt(n) * (EL[I[k]].group === 'basic' ? 1 : 1.4); } return o; }
  function stirring() { return Math.min(1, .3 * Math.min(1, g.pours / 1100) + .25 * Math.min(1, Object.keys(g.used).length / 6) + .4 * Math.min(1, g.news / 5) + Math.min(.6, g.t / 30000) + g.push); }
  const because = (f, from) => Object.entries(from).filter(([k]) => I[k] && (affinity(I[k]) === f || FOOD[I[k]] === f)).sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => e[0]);
  function lay(special, quiet) {
    const s = top(scores()), body = special || (s[0] ? s[0][0] : 'water'), skin = special ? (s[0] ? s[0][0] : SPECIAL[special].fl) : s[1] ? s[1][0] : body;
    let x = Math.max(8, Math.min(World.W - 9, g.lx ?? World.W >> 1)), y = Math.max(12, Math.min(World.H - 2, g.ly ?? World.H >> 1));
    while (y > 12 && !pass(at(x, y))) y--;
    g.beast = egg(body, skin, x, y, [{slot:'body', f:body, why:special ? [] : because(body, g.used)}, {slot:'skin', f:skin, why:because(skin, g.used)}]);
    if (!quiet) ev.egg(g.beast);
  }
  function egg(body, skin, x, y, story) { let name; do name = inventName(); while (g.family.some(o => o.name === name));
    return {name, gen:g.family.length + 1, born:g.t, old:0, body, skin, limbs:null, head:null, back:null, power:null, stage:0, growth:0, total:{}, recent:{}, ate:{}, x, y, vy:0, dir:1, age:0, since:0, chg:600, hide:0, next:null, en:90, full:0, hurt:0, hits:0, asleep:false, tx:-1, ty:-1, tt:0, wish:null, wishAt:900, jobs:0, story};
  }
  // Recipes that make life call this. Before the hatching they shape it; afterwards they make something small.
  function birth(kind, x, y) {
    if (!g.beast) { g.lx = x; g.ly = y; if (kind === 'blip') { g.push += .12; ev.twitch(); } else lay(kind); return; }
    small(kind === 'blip' ? 'tadpole' : kind, x, y);
  }

  // ---------- old age and the next generation ----------
  // A final form ages but never dies by itself. Once old enough it waits for the player to say goodbye, then lays one egg.
  const ready = b => b.stage === 5 && (b.old || 0) >= ELDER;
  const record = b => ({gen:b.gen || 1, name:b.name, title:fullTitle(b), species:speciesName(b), look:look(b), story:b.story, born:b.born ?? Math.max(0, g.t - b.age), died:g.t, jobs:b.jobs});
  // The child is born as what its parent became, marked with what its parent was born as. Rare bodies stay in the family.
  function heir(p) { const base = baseFlavour(p.body), rare = !!SPECIAL[p.body], body = rare ? p.body : p.power, skin = [rare ? p.power : base, p.skin, p.head, p.limbs, p.back].find(f => f && f !== (rare ? base : body)) || p.power; return {body, skin}; }
  function passOn() {
    const p = g.beast; if (!p || !ready(p)) return null; const {body, skin} = heir(p), s = size(p); g.family.push(record(p)); ghost = {look:look(p), x:p.x, y:p.y, dir:p.dir, t:360};
    const x = Math.max(8, Math.min(World.W - 9, p.x + (p.x > World.W / 2 ? -1 : 1) * (s + 2))), gy = ground(p.x);
    for (let q = 0; q < 9; q++) for (let a = -3; a <= 3; a++) { if (q > 6 && Math.abs(a) > 10 - q) continue; const i = (gy - 1 - q) * World.W + p.x + a; if (gy - 1 - q > 2 && p.x + a >= 0 && p.x + a < World.W && pass(World.T[i])) World.set(i, I.concrete); } // a headstone
    for (const d of [-5, 5]) { const y = ground(p.x + d) - 1; if (at(p.x + d, y) === 0) World.set(y * World.W + p.x + d, I.flower); }
    let y = Math.max(12, Math.round(p.y)); while (y > 12 && !pass(at(x, y))) y--;
    const rare = SPECIAL[p.body]; g.beast = egg(body, skin, x, y, [{slot:'body', f:body, why:[], kin:rare ? 'It runs in the family.' : `${p.name} grew into this.`}, {slot:'skin', f:skin, why:[], kin:`Handed down from ${p.name}.`}]); g.rest = false;
    ev.passed(p, g.beast); return g.beast;
  }

  // ---------- the one creature ----------
  function size(b) { const p = b.stage >= 5 || !b.stage ? 0 : Math.min(1, (b.growth - NEED[b.stage - 1]) / (NEED[b.stage] - NEED[b.stage - 1])); return Math.round(SIZE[b.stage] + (SIZE[b.stage + 1] - SIZE[b.stage]) * .6 * p); }
  const progress = b => b.stage >= 5 ? Math.min(1, (b.old || 0) / ELDER) : b.stage < 1 ? 1 - b.chg / 600 : Math.max(0, Math.min(1, (b.growth - NEED[b.stage - 1]) / (NEED[b.stage] - NEED[b.stage - 1])));
  const look = b => ({body:b.body, skin:b.skin, limbs:b.limbs, head:b.head, back:b.back, power:b.power, stage:b.stage, size:size(b), tint:b.stage && b.stage < 5 && b.growth - NEED[b.stage - 1] > 8 ? (top(b.recent)[0] || [null])[0] : b.power, ...(b.stage === 5 && b.old > ELDER * .2 ? {grey:Math.min(4, Math.floor(b.old / ELDER * 4 + .2))} : {})});
  const shape = b => b.stage === 0 ? 'egg' : b.chg > 0 || b.hide > 0 ? 'cocoon' : 'body';
  const mode = b => b.limbs ? PARTS.limbs[b.limbs][2] : b.body === 'star' || b.body === 'zorp' ? 'float' : b.body === 'water' ? 'swim' : 'walk';
  function gain(b, f, n) { b.recent[f] = (b.recent[f] || 0) + n; b.total[f] = (b.total[f] || 0) + n; }
  function feed(b, key, f, n = 1) { gain(b, f, n); b.ate[key] = (b.ate[key] || 0) + n; b.growth += n; b.en = Math.min(100, b.en + 7); b.asleep = false; if (b.wish === key) { b.growth += 3; gain(b, f, 2); b.wish = null; b.wishAt = b.age + 1200 + ri(1200); ev.treat(b, key); } }
  function emerge(b) {
    b.stage++; b.since = b.age; const slot = SLOTS[b.stage];
    if (!slot) return ev.hatch(b);
    const f = b.next || baseFlavour(b.body); b[slot] = f; b.story.push({slot, f, why:because(f, b.ate)}); b.next = null; b.recent = {}; b.ate = {}; b.en = 100; ev.change(b, slot, f);
  }
  function fallTo(b) { if (pass(at(b.x, b.y + 1)) && b.y < World.H - 1 && !wet(at(b.x, b.y))) b.y++; else if (!pass(at(b.x, b.y)) && b.y > 8) b.y--; }
  function beastStep(b) {
    b.age++; if (b.hurt) b.hurt--; const s = size(b);
    if (b.chg > 0) { fallTo(b); if (--b.chg === 0) emerge(b); return; }
    if (b.hide > 0) { fallTo(b); if (--b.hide === 0) { b.en = Math.max(b.en, 30); b.hits = 0; } return; }
    if (b.stage < 5 && b.growth >= NEED[b.stage] && b.age - b.since > 1500) { b.next = (top(b.recent)[0] || [baseFlavour(b.body)])[0]; b.chg = 420; b.tx = -1; ev.cocoon(b); return; }
    if (b.stage < 5) { b.en = Math.max(0, b.en - .006); if (b.en <= 0 && !b.asleep) { b.asleep = true; ev.note(b.name + ' has fallen asleep hungry. Food nearby will wake it.'); } }
    const fire = has(b, 'fire'), tox = has(b, 'toxic'), reach = 3 + Math.round(s * .4);
    // what is touching it, and what is worth eating
    for (let n = 0; n < 7; n++) { const a = b.x + ri(reach * 2 + 1) - reach, c = b.y - ri(Math.round(s * .9)) + 2, t = at(a, c); if (t <= 0) continue;
      if (Math.abs(a - b.x) < s * .35 && ((HOT[t] && !fire) || (t === I.acid && !tox) || t === I.void)) { b.hurt = 14; b.hits++; b.dir = a > b.x ? -1 : 1; b.tx = -1; if (b.hits > 45 && b.stage < 5) { b.hide = 500; b.growth = Math.max(NEED[b.stage - 1], b.growth - 3); ev.note(b.name + ' has curled up in its shell to recover.'); return; } continue; }
      if (FOOD[t] && b.stage < 5 && b.age >= b.full && (offered(t) || !g.offer || g.t > g.offer.until || R() < .06)) { const key = EL[t].key; World.set(c * World.W + a, 0); b.full = b.age + 105; b.tx = -1; feed(b, key, FOOD[t], key === 'idea' ? 8 : offered(t) ? 1.5 : 1); } }
    if (b.age % 90 === 0 && b.hits) b.hits = Math.max(0, b.hits - 6);
    // surroundings leave a mark too, more slowly than food does
    if (b.stage < 5 && b.age % 60 === 0) { const here = at(b.x, b.y - 1); if (here === I.water || here === I.brine) gain(b, 'water', .25); if (here === I.acid || here === I.slime || here === I.mud) gain(b, 'toxic', .25);
      for (let n = 0; n < 8; n++) { const t = at(b.x + ri(31) - 15, b.y - ri(24) + 6); if (t > 0 && EL[t].group !== 'basic' && affinity(t)) gain(b, affinity(t), .015); else if (HOT[t]) gain(b, 'fire', .04); } }
    if (b.age % 40 === 0 && b.stage < 5 && b.age >= b.full) for (let n = g.small.length - 1; n >= 0; n--) { const o = g.small[n]; if (Math.abs(o.x - b.x) < reach + 1 && o.y <= b.y + 2 && o.y > b.y - s - 2 && R() < (has(b, 'meat') ? .8 : .12)) { g.small.splice(n, 1); b.full = b.age + 105; feed(b, 'small life', 'meat', 1); break; } }
    if (b.stage > 0 && b.stage < 5 && !b.wish && b.age > b.wishAt) { const known = EL.filter(e => e.opt.food && World.found[e.id]); if (known.length) { b.wish = pick(known).key; ev.wish(b); } }
    if (b.asleep) { if (b.age % 60 === 0 && seek(b, 20)) { b.en = 12; b.asleep = false; } fallTo(b); return; }
    if (b.stage < 5 && b.age % 30 === 0 && b.tx < 0) seek(b, 44);
    if (b.tx >= 0 && --b.tt < 0) b.tx = -1;
    if (b.stage === 5) { b.old = (b.old || 0) + 1; if (b.old === ELDER) ev.ready(b); work(b); }
    if (!(b.old > ELDER * .7 && b.age % 3 === 0)) travel(b, s); // old legs
    b.x = Math.max(3, Math.min(World.W - 4, Math.round(b.x))); b.y = Math.max(6, Math.min(World.H - 1, b.y));
    if (b.stage >= 4 && R() < .0006) { const f = pick(flavoursOf(b)), x = Math.max(0, Math.min(World.W - 1, b.x - b.dir * Math.round(s * .7))), y = Math.round(b.y) - 2; if (at(x, y) === 0) World.set(y * World.W + x, I[FL[f].make]); }
  }
  function seek(b, r) { let best = 1e9; for (let n = 0; n < 110; n++) { const a = b.x + ri(r * 2 + 1) - r, c = b.y + ri(r + 20) - r, t = at(a, c); if (t > 0 && FOOD[t]) { const d = (Math.abs(a - b.x) + Math.abs(c - b.y) * 1.6) * (offered(t) ? .2 : EL[t].key === b.wish ? .3 : 1); if (d < best) { best = d; b.tx = a; b.ty = c; } } }
    if (best < 1e9) { b.tt = 420; return true; } if (R() < .1) { b.tx = Math.max(8, Math.min(World.W - 9, b.x + ri(161) - 80)); b.ty = b.y - 4; b.tt = 700; } return false; }
  function travel(b, s) {
    const m = mode(b), goal = b.tx >= 0, y = Math.round(b.y), swimming = wet(at(b.x, y - 2)), T = b.age;
    if (goal && Math.abs(b.tx - b.x) > 1) b.dir = Math.sign(b.tx - b.x);
    b.moving = goal || m === 'fly' || m === 'float' || (T >> 7) % 3 > 0;
    if (m === 'fly' || m === 'float' || (m === 'swim' && swimming)) {
      const pace = m === 'fly' ? 3 : m === 'swim' ? 3 : 5; if (T % pace) return;
      if (!goal && R() < .01) b.dir *= -1; const nx = b.x + (goal && Math.abs(b.tx - b.x) <= 1 ? 0 : b.dir), free = (x, yy) => m === 'swim' ? wet(at(x, yy - 1)) : pass(at(x, yy));
      if (free(nx, y)) b.x = nx; else if (free(nx, y - 1)) { b.x = nx; b.y--; } else if (!goal) b.dir *= -1; else b.y--;
      let clear = 0; while (clear < 26 && pass(at(b.x, y + 1 + clear)) && !wet(at(b.x, y + 1 + clear))) clear++;
      const want = goal ? Math.sign(b.ty + Math.round(s * .3) - b.y) : m === 'swim' ? (R() < .3 ? ri(3) - 1 : 0) : clear < 8 ? -1 : clear > 22 ? 1 : R() < .3 ? ri(3) - 1 : 0;
      if (want && (want < 0 ? b.y > 14 && (m !== 'swim' || wet(at(b.x, y - 4))) : free(b.x, y + 1))) b.y = Math.round(b.y) + want; return;
    }
    const under = [-1, 0, 1].every(d => pass(at(b.x + d, y + 1))), liquid = wet(at(b.x, y - Math.round(s * .3)));
    if (!pass(at(b.x, y))) b.y = y - 1;
    else if (b.vy < 0) { const n = b.y + b.vy; if (pass(at(b.x, Math.round(n - s * .6)))) b.y = n; else b.vy = 0; b.vy += .09; }
    else if (liquid) { if (T % 3 === 0) b.y = y - 1; }
    else if (under && y < World.H - 1 && !(wet(at(b.x, y + 1)) && wet(at(b.x, y - 1)))) b.y = y + 1; else { b.y = y; if (m === 'hop' && b.moving && R() < .05) b.vy = -1.25; }
    const pace = {walk:7, run:3, hop:3, climb:5, swim:9}[m]; if (!b.moving || T % pace || (goal && Math.abs(b.tx - b.x) <= 1)) return; if (m === 'hop' && b.vy >= 0 && !under) { /* keep drifting while falling */ }
    if (!goal && R() < .012) b.dir *= -1; const nx = b.x + b.dir; if (nx < 5 || nx > World.W - 6) { b.dir *= -1; b.tx = -1; return; }
    const step = m === 'climb' ? 16 : 4 + (s >> 2), yy = Math.round(b.y); let h = 0; while (h <= step && !pass(at(nx, yy - h))) h++; const ahead = at(nx + b.dir * 2, yy + 1);
    if (h > step || (HOT[ahead] && !has(b, 'fire')) || (ahead === I.acid && !has(b, 'toxic'))) { b.dir *= -1; b.tx = -1; } else { b.x = nx; b.y = yy - h; }
  }

  // ---------- the final form has the player's powers ----------
  const ground = x => { let y = 6; while (y < World.H - 1) { const t = at(x, y); if (t && !'GE'.includes(KIND[t]) && !SCENERY.has(t)) break; y++; } return y; };
  const P = (k, x, y, r, n) => ({t:k ? I[k] : 0, x:Math.round(x), y:Math.round(y), r, n});
  const cells = (k, list) => ({t:I[k], cells:list});
  const ring = (n, f) => Array.from({length:n}, (_, i) => f(i));
  const JOBS = {
    garden:['is planting a garden', (x, y) => [P('soil', x, y - 5, 4, 26), P('water', x, y - 12, 2, 10), ...ring(4, i => P('seed', x - 9 + i * 6, y - 9, 0, 6))]],
    grove:['is growing mushrooms', (x, y) => [cells('wood', ring(14, i => [x - 7 + i, y - 1])), P('mud', x, y - 6, 3, 10), P('mushroom', x - 4, y - 3, 0, 2), P(R() < .4 ? 'glowcap' : 'mushroom', x + 4, y - 3, 0, 2)]],
    arch:['is building an arch', (x, y, b) => { const k = {volt:'metal', fire:'obsidian', star:'crystal', sweet:'brick', dream:'glass', meat:'fossil'}[b.power] || 'brick', l = []; for (let q = 0; q < 14; q++) for (const d of [-9, -8, 8, 9]) l.push([x + d, y - q]); for (let a = 0; a <= 3.15; a += .06) for (const r of [9, 8]) l.push([x + Math.round(Math.cos(a) * r), y - 14 - Math.round(Math.sin(a) * r * .8)]); return [cells(k, l)]; }],
    statue:['is making a statue of itself', (x, y, b) => { const px = beastPixels({...look(b), power:null, size:15}, 0), l = [], k = {fire:'obsidian', sweet:'brick', star:'mirror', volt:'metal', meat:'fossil'}[b.power] || 'concrete'; for (let q = 0; q < 3; q++) for (let a = -9; a <= 9; a++) l.push([x + a, y - q]); for (let r = px.rows.length - 1; r >= 0; r--) px.rows[r].forEach((c, i) => { if (c) l.push([x + i - px.fx, y - 3 - px.fy + r]); }); return [cells(k, l)]; }],
    crystal:['is growing crystals', (x, y) => [cells('crystal', ring(5, i => ring(5 + (i * 7 % 6), q => [x - 8 + i * 4 + (q * (i - 2) >> 2), y - q])).flat())]],
    volcano:['is building a volcano', (x, y) => { const l = []; for (let q = 0; q < 13; q++) for (let a = -(15 - q); a <= 15 - q; a++) if (Math.abs(a) > 1 || q < 2) l.push([x + a, y - q]); return [cells('rock', l), P('lava', x, y - 15, 1, 40)]; }],
    pond:['is digging a pond', (x, y) => [...ring(7, i => P(null, x - 9 + i * 3, y + 2, 3, 2)), cells('sand', ring(23, i => [x - 11 + i, y + 6])), P('water', x, y - 2, 6, 26)]],
    reef:['is planting a reef', (x, y) => { for (let n = 0; n < 60; n++) { const a = 8 + ri(World.W - 16), c = ground(a); if (at(a, c) === I.brine || at(a, c) === I.water) { let d = c; while (wet(at(a, d + 1)) && d < World.H - 2) d++; return [cells('coral', ring(4, i => [a + i * 2, d])), ...(at(a, c) === I.water ? [P('salt', a, c - 4, 2, 14)] : []), P('plankton', a, d - 3, 2, 8)]; } } return JOBS.pond[1](x, y); }],
    storm:['is gathering a storm', x => [P('cloud', x - 10, 16, 5, 14), P('storm', x + 4, 14, 6, 16)]],
    lightning:['is throwing lightning', (x, y) => ring(3, i => P('spark', x - 8 + i * 8, y - 16, 2, 16))],
    feast:['is laying out a feast', (x, y) => [P(pick(['jelly', 'honey', 'mooncheese']), x - 6, y - 8, 2, 12), P('zapfruit', x + 2, y - 9, 2, 6), P(pick(['pepper', 'jelly', 'snow']), x + 8, y - 8, 2, 8)]],
    party:['is throwing confetti', (x, y) => [P('confetti', x, y - 30, 6, 30), P('rainbow', x, 20, 6, 12)]],
    rainbow:['is painting a rainbow', x => ring(5, i => P('rainbow', x - 20 + i * 10, 26 - Math.round(Math.sin(i * .78) * 14), 3, 8))],
    shower:['is calling down stardust', x => ring(5, i => P('stardust', x - 24 + i * 12, 12, 4, 10))],
    aurora:['is hanging an aurora', x => ring(4, i => P('aurora', x - 24 + i * 16, 14 + (i & 1) * 5, 4, 10))],
    bones:['is raising a monument of bone', (x, y) => [cells('fossil', ring(16, i => [x - 6, y - i]).concat(ring(16, i => [x + 6, y - i])).concat(ring(17, i => [x - 8 + i, y - 16]))), P('bone', x, y - 6, 2, 12)]],
    swamp:['is brewing a swamp', (x, y) => [P('mud', x, y - 4, 5, 24), P('algae', x + 3, y - 7, 2, 12), P('slime', x - 5, y - 7, 2, 10)]],
    whisper:['is sowing something from elsewhere', (x, y) => [P('soil', x, y - 4, 3, 14), P('xeno', x, y - 9, 2, 12)]],
    tidy:['is tidying up', () => { const mess = ['ash', 'slime', 'rust', 'smoke', 'bone', 'ink'].map(k => I[k]); for (let n = 0; n < 900; n++) { const a = ri(World.W), c = ri(World.H); if (mess.includes(at(a, c))) return [P(null, a, c, 5, 3)]; } return null; }],
    experiment:['is trying an experiment', (x, y) => { const RISKY = ['void', 'gunpowder', 'unwater', 'plasma', 'grump'], ok = t => World.found[t] && !RISKY.includes(EL[t].key), all = RECIPES.filter(r => ok(r.a) && ok(r.b) && ![r.c, r.d].some(o => o > 0 && RISKY.includes(EL[o].key))), isNew = all.filter(r => [r.c, r.d].some(o => typeof o === 'string' ? !g.met.includes(o.slice(1)) : o > 0 && !World.found[o])), r = pick(isNew.length && R() < .75 ? isNew : all); return r ? [P(EL[r.a].key, x, y - 5, 2, 22), P(EL[r.b].key, x, y - 9, 2, 22)] : null; }],
  };
  const LIKES = {leaf:['garden', 'garden', 'grove'], stone:['arch', 'statue', 'crystal'], fire:['volcano', 'lightning', 'arch'], water:['pond', 'reef', 'storm'], sweet:['feast', 'party', 'garden'], meat:['bones', 'statue', 'feast'], star:['shower', 'aurora', 'whisper', 'experiment'], volt:['lightning', 'storm', 'arch'], toxic:['swamp', 'experiment'], dream:['grove', 'rainbow', 'statue', 'experiment']};
  function work(b) {
    if (g.rest) { b.job = null; b.hand = null; return; }
    if (!b.job) { if (b.age < (b.idle || 0)) { b.hand = null; return; }
      const roll = R(), f = roll < .55 ? b.power : pick(flavoursOf(b)), kind = roll > .92 ? 'tidy' : roll > .8 ? 'experiment' : pick(LIKES[f]), x = Math.max(28, Math.min(World.W - 29, b.x + ri(121) - 60)), steps = JOBS[kind][1](x, ground(x), b);
      if (!steps) { b.idle = b.age + 60; return; } b.job = {kind, steps, n:0}; b.hand = b.hand || {x:b.x, y:b.y - size(b)}; b.jobs++; b.tx = Math.max(8, Math.min(World.W - 9, x - 14 * Math.sign(x - b.x || 1))); b.ty = ground(b.tx) - 4; b.tt = 900; ev.job(b, JOBS[kind][0]); }
    const j = b.job, s = j.steps[0]; if (!s) { b.job = null; b.idle = b.age + 500 + ri(700); return; }
    const h = b.hand, c = s.cells ? s.cells[j.n] : [s.x, s.y]; if (!c) { j.steps.shift(); j.n = 0; return; }
    h.t = s.t; const dx = c[0] - h.x, dy = c[1] - h.y, d = Math.hypot(dx, dy), v = Math.min(d, 1.6 + d * .06); if (d > 0) { h.x += dx / d * v; h.y += dy / d * v; } h.on = d < 2.5; if (!h.on) return;
    if (s.cells) { for (let q = 0; q < 2 && j.n < s.cells.length; q++) { const [a, y] = s.cells[j.n++]; if (a < 0 || y < 0 || a >= World.W || y >= World.H) continue; const t = at(a, y); if (t === 0 || 'LGEFP'.includes(KIND[t]) || SCENERY.has(t)) World.set(y * World.W + a, s.t, 1); } }
    else if (b.age % 2 === 0) { World.paint(s.x, s.y, s.r, s.t); if (++j.n >= s.n) { j.steps.shift(); j.n = 0; } }
  }

  // ---------- small life: arrives where the habitat suits, never evolves ----------
  const HOME = {}; for (const [k, d] of Object.entries(SMALL)) for (const n of d.near || []) (HOME[I[n]] = HOME[I[n]] || []).push(k);
  function small(k, x, y) { if (g.small.filter(o => o.k === k).length >= SMALL[k].max || g.small.length > 46) return null; const o = {k, x, y, hx:x, hy:y, dir:R() < .5 ? -1 : 1, age:0, life:5000 + ri(6000), seed:ri(12)}; g.small.push(o); if (!g.met.includes(k)) { g.met.push(k); ev.small(k); } return o; }
  const near = (x, y, r, ids) => { let n = 0; for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++) if (ids.includes(at(a, b))) n++; return n; };
  function arrive() {
    const x = 2 + ri(World.W - 4), y = 2 + ri(World.H - 4), list = HOME[at(x, y)]; if (!list) return; const k = pick(list), d = SMALL[k];
    if (near(x, y, 4, d.near.map(n => I[n])) < d.need || (d.by && !near(x, y, 7, [I[d.by]])) || (d.also && !near(x, y, 7, d.also.map(n => I[n])))) return;
    const inWater = ['fish', 'drift'].includes(d.move);
    for (let n = 0; n < 14; n++) { const a = x + ri(9) - 4, b = d.move === 'skate' ? y - n : y + ri(9) - 5, t = at(a, b); if (inWater ? wet(t) : d.move === 'burrow' ? t === I.soil || t === I.mud : d.move === 'skate' ? t === 0 && wet(at(a, b + 1)) : t === 0) return small(k, a, b); }
  }
  function smallStep(o) {
    const d = SMALL[o.k], m = d.move, y = o.y, x = o.x, here = at(x, y); if (++o.age > o.life || (HOT[here] && !d.hot) || here === I.acid || here === I.void) return false;
    const go = (a, b, ok) => { if (a < 1 || b < 3 || a >= World.W - 1 || b >= World.H || !ok(at(a, b))) return false; o.x = a; o.y = b; return true; }, air = t => t === 0 || (t > 0 && KIND[t] === 'G') || SCENERY.has(t);
    if (m === 'fish' || m === 'drift') { if (!wet(here)) { o.dry = (o.dry || 0) + 1; if (o.age % 2 === 0) go(x, y + 1, pass); return o.dry < 240; } o.dry = 0; if (o.age % (m === 'fish' ? 5 : 14)) return true; if (R() < .02) o.dir *= -1; if (!go(x + o.dir, y + (R() < .25 ? ri(3) - 1 : 0), wet)) { o.dir *= -1; if (R() < .4) go(x, y + ri(3) - 1, wet); } }
    else if (m === 'skate') { if (at(x, y + 1) === 0) go(x, y + 1, air); else if (wet(here)) go(x, y - 1, pass); else if (o.age % 40 < 4 && !go(x + o.dir, y, t => t === 0)) o.dir *= -1; else if (R() < .003) o.dir *= -1; if (!wet(at(o.x, o.y + 1)) && o.age % 60 === 0 && R() < .2) return false; }
    else if (m === 'fly') { if (o.age % 4) return true; const a = x + (R() < .5 ? o.dir : ri(3) - 1), b = y + ri(3) - 1 + (Math.abs(y - o.hy) > 9 ? Math.sign(o.hy - y) : 0); if (Math.abs(x - o.hx) > 14) o.dir = Math.sign(o.hx - x); if (!go(a, b, air)) o.dir *= -1; if (R() < .002) { o.hx = Math.max(6, Math.min(World.W - 7, o.hx + ri(31) - 15)); } }
    else if (m === 'bird') { if (o.sit > 0) { o.sit--; if (air(at(x, y + 1)) && !SCENERY.has(at(x, y + 1))) o.sit = 0; return true; } if (o.age % 2) return true; if (!go(x + o.dir, y + (R() < .35 ? Math.sign(Math.round(o.hy - 12 + Math.sin(o.age / 90 + o.seed) * 14) - y) : 0), air)) { if (!go(x, y - 1, air)) o.dir *= -1; else if (R() < .1) o.dir *= -1; } if (SCENERY.has(at(o.x, o.y + 1)) && R() < .04) o.sit = 200 + ri(400); if (R() < .003) o.dir *= -1; }
    else if (m === 'burrow') { const dirt = t => t === I.soil || t === I.mud; if (o.age % 16 === 0) { if (!go(x + o.dir, y + (R() < .3 ? ri(3) - 1 : 0), dirt)) { o.dir *= -1; if (!dirt(here)) go(x, y + 1, pass); } } }
    else { if (!pass(here)) o.y--; else if (pass(at(x, y + 1)) && !wet(here)) { if (o.up > 0) { o.up--; go(x + o.dir, y - 1, pass); } else o.y = Math.min(World.H - 1, y + 1); } else { if (wet(here) && o.age % 3 === 0) o.y--; if (m === 'hop' && R() < .015) { o.up = 5; go(x, y - 1, pass); } else if (m === 'walk' && o.age % (o.k === 'snail' ? 22 : 9) === 0) { if (R() < .03) o.dir *= -1; if (!go(x + o.dir, y, pass) && !go(x + o.dir, y - 1, pass) && !go(x + o.dir, y - 2, pass)) o.dir *= -1; } } }
    return true;
  }

  function step() {
    if (ghost && --ghost.t <= 0) ghost = null;
    g.t++; if (!g.beast) { if (g.t > 2400 && g.t % 30 === 0 && stirring() >= 1) lay(); } else beastStep(g.beast);
    if (g.t % 12 === 0) for (let n = 0; n < 4; n++) arrive();
    for (let n = g.small.length - 1; n >= 0; n--) if (!smallStep(g.small[n])) g.small.splice(n, 1);
  }
  World.ev.tick = step; World.ev.birth = birth; World.ev.learned = discovered;
  World.ev.blast = (x, y, r) => { const b = g.beast; if (b && Math.hypot(b.x - x, b.y - y) < r + 4) { b.hurt = 30; b.hits += 12; b.vy = -1; } g.small = g.small.filter(o => Math.hypot(o.x - x, o.y - y) > r); };
  World.ev.erase = (x, y, r) => { g.small = g.small.filter(o => Math.hypot(o.x - x, o.y - y) > r); };
  World.ev.shaken = () => { if (g.beast) { g.beast.vy = -1; g.beast.hurt = 10; } };
  const save = () => JSON.parse(JSON.stringify(g));
  function load(d) { ghost = null; g = {...fresh(), ...(d || {})}; g.small = (g.small || []).filter(o => SMALL[o.k] && Number.isFinite(o.x) && Number.isFinite(o.y)); const b = g.beast; if (b && !(PLAN[b.body] && FL[b.skin] && Number.isFinite(b.x) && Number.isFinite(b.y))) g.beast = null; if (g.beast) { g.beast.job = null; g.beast.hand = null; } }
  // Worlds from before there was one creature: the most grown of the old crowd becomes the one.
  function adopt(old, dx, dy) {
    const c = (old || []).filter(c => c && (c.p || c.sp && SPECIAL[c.sp])).sort((a, b) => (b.stage - a.stage) || (b.n - a.n))[0]; if (!c) return null;
    const body = c.sp && SPECIAL[c.sp] ? c.sp : c.p, skin = c.s && FL[c.s] ? c.s : baseFlavour(body), stage = Math.min(2, Math.max(1, c.stage || 1)); lay(SPECIAL[body] ? body : null, true);
    Object.assign(g.beast, {body, skin, x:Math.round(c.x + dx), y:Math.round(c.y + dy), stage, chg:0, growth:NEED[stage - 1] + 1, limbs:stage > 1 ? baseFlavour(body) : null}); g.beast.story = [{slot:'body', f:body, why:[]}, {slot:'skin', f:skin, why:[]}]; if (stage > 1) g.beast.story.push({slot:'limbs', f:g.beast.limbs, why:[]}); return g.beast;
  }
  return {ev, step, passOn, ready, record, ELDER, get ghost(){return ghost}, pour, stirring, scores, lay, feed, small, size, progress, look, shape, mode, save, load, adopt, top, has, JOBS, NEED, get g(){return g}, get beast(){return g.beast}};
})();
