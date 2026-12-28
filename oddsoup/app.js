// Oddsoup: drawing, touch, journal, sound and saving.
{
const $ = id => document.getElementById(id);
const cv = $('world'), cx = cv.getContext('2d'), cal = matchMedia('(prefers-reduced-motion:reduce)').matches;
const NAMES = {basic:'Basics', earth:'Earth', liquid:'Liquids', air:'Air', life:'Life', odd:'Odd'};
let sel = ID.water, tool = 'pour', group = 'basic', size = 3, speed = 1, unlocked = false, sound = true, ready = false, clock = 0;
const hex = h => [1, 3, 5].map(n => parseInt(h.length === 4 ? h[(n + 1) / 2].repeat(2) : h.slice(n, n + 2), 16));

// ---------- drawing ----------
const LUT = new Uint8Array(N * 8 * 3), ALPHA = new Float32Array(N), SHIM = new Uint8Array(N), GLOW = EL.map(e => e.opt.glow || null);
EL.forEach((e, t) => { ALPHA[t] = e.opt.a || 1; SHIM[t] = e.opt.shim ? 1 : 0; const c = e.cols.map(hex); for (let k = 0; k < 8; k++) LUT.set(c[k % c.length], (t * 8 + k) * 3); });
const SKY = [[0,'#6cc6e6','#fdeec0'],[.42,'#6cc6e6','#fdeec0'],[.54,'#e8627a','#ffc46b'],[.64,'#141a4a','#4b3f80'],[.88,'#0f1640','#3a3f7c'],[.96,'#f08aa0','#ffd9a0'],[1,'#6cc6e6','#fdeec0']].map(([t, a, b]) => [t, hex(a), hex(b)]);
const BAYER = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5], BANDS = 14;
let img, off, octx, band, star, LW, LH, lr, lg, lb, tmp, bandRGB = new Float32Array(BANDS * 3);
function setup() {
  const {W, H} = World; off = document.createElement('canvas'); off.width = cv.width = W; off.height = cv.height = H; octx = off.getContext('2d'); img = octx.createImageData(W, H);
  band = new Uint8Array(W * H); star = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { band[y * W + x] = Math.max(0, Math.min(BANDS - 1, Math.floor(y / H * (BANDS - 1) + BAYER[(y & 3) * 4 + (x & 3)] / 16))); star[y * W + x] = y < H * .7 && Math.random() < .006 ? 1 + Math.random() * 200 : 0; }
  LW = Math.ceil(W / 4); LH = Math.ceil(H / 4); [lr, lg, lb, tmp] = [0, 0, 0, 0].map(() => new Float32Array(LW * LH)); fit();
}
// The camera: x, y is the world cell in the middle of the stage, z is screen pixels per cell.
// want is where the player last put it, so turning the phone and back returns to the same view.
const cam = {x:0, y:0, z:0}, want = {x:0, y:0, z:0}, view = {w:1, h:1, l:0, t:0};
// The world always covers the stage, so there is never an edge to see past.
const homeZoom = () => Math.sqrt(view.w * view.h / 22000), minZoom = () => Math.max(view.w / World.W, view.h / World.H);
function fit() { const r = $('stage').getBoundingClientRect(); view.w = r.width || 1; view.h = r.height || 1; Object.assign(cam, want); place(false); }
function frame() { Object.assign(cv.style, {left:view.l + 'px', top:view.t + 'px', width:World.W * cam.z + 'px', height:World.H * cam.z + 'px'}); }
function place(chosen = true) {
  const {W, H} = World; cam.z = Math.max(minZoom(), Math.min(homeZoom() * 5, cam.z || homeZoom()));
  const hw = view.w / cam.z / 2, hh = view.h / cam.z / 2;
  cam.x = hw * 2 >= W ? W / 2 : Math.max(hw, Math.min(W - hw, cam.x)); cam.y = hh * 2 >= H ? H / 2 : Math.max(hh, Math.min(H - hh, cam.y));
  if (chosen) Object.assign(want, cam);
  view.l = view.w / 2 - cam.x * cam.z; view.t = view.h / 2 - cam.y * cam.z;
  frame();
  $('z-in').disabled = cam.z >= homeZoom() * 4.99; $('z-out').disabled = cam.z <= minZoom() * 1.001;
}
// Zoom to z while the world cell (wx, wy) stays under the stage point (sx, sy).
function zoomTo(z, sx, sy, wx, wy) { cam.z = Math.max(minZoom(), Math.min(homeZoom() * 5, z)); cam.x = wx - (sx - view.w / 2) / cam.z; cam.y = wy - (sy - view.h / 2) / cam.z; place(); }
const zoomBy = (k, sx = view.w / 2, sy = view.h / 2) => zoomTo(cam.z * k, sx, sy, (sx - view.l) / cam.z, (sy - view.t) / cam.z);
function home() { cam.z = homeZoom(); cam.x = World.W * .5; cam.y = World.H * .72; place(); }
function blur(b) { for (let p = 0; p < 2; p++) { for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) { const i = y * LW + x; tmp[i] = (b[i] * 2 + b[x ? i - 1 : i] + b[x < LW - 1 ? i + 1 : i]) / 4; } for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) { const i = y * LW + x; b[i] = (tmp[i] * 2 + tmp[y ? i - LW : i] + tmp[y < LH - 1 ? i + LW : i]) / 4; } } }
// Finished sprites are kept by description; the creature changes slowly, so few are ever needed at once.
const sprites = new Map();
function toCanvas(rows, flip) { const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; const x = c.getContext('2d'); rows.forEach((r, y) => r.forEach((col, i) => { if (col) { x.fillStyle = col; x.fillRect(flip ? r.length - 1 - i : i, y, 1, 1); } })); return c; }
function cached(id, make) { let v = sprites.get(id); if (!v) { if (sprites.size > 400) sprites.clear(); sprites.set(id, v = make()); } return v; }
const beastSprite = (l, frame, sh, flip, blink) => cached(JSON.stringify([l, frame, sh, flip, blink]), () => { const p = beastPixels(l, frame, sh, blink), c = toCanvas(p.rows, flip); return {c, fx:flip ? c.width - 1 - p.fx : p.fx, fy:p.fy}; });
const smallSprite = (k, frame, seed, flip) => cached(k + frame + seed + flip, () => toCanvas(smallPixels(k, frame, seed), flip));
function drawLife() {
  for (const o of Life.g.small) { const c = smallSprite(o.k, speed && !o.sit ? (o.age >> 3) & 1 : 0, o.seed, o.dir < 0); cx.drawImage(c, o.x - (c.width >> 1), o.y - c.height + 1); }
  const gh = Life.ghost; if (gh) { const p = beastSprite(gh.look, 0, 'body', gh.dir < 0, true); cx.globalAlpha = Math.min(1, gh.t / 260) * .8; cx.drawImage(p.c, gh.x - p.fx, Math.round(gh.y - p.fy - (360 - gh.t) * .12)); cx.globalAlpha = 1; }
  const b = Life.beast; if (!b) return; const sh = Life.shape(b), l = Life.look(b), frame = !speed ? 0 : sh !== 'body' ? (b.chg < 200 ? b.age >> 2 : b.age >> 4) & 3 : b.asleep || !b.moving ? (b.age >> 5) & 1 ? 0 : 2 : (b.age >> (Life.mode(b) === 'run' ? 2 : 3)) & 3;
  const p = beastSprite(l, frame, sh, b.dir < 0, b.asleep || b.age % 190 < 7), x = Math.round(b.x), y = Math.round(b.y); if (b.hurt && b.hurt & 2) cx.globalAlpha = .5; cx.drawImage(p.c, x - p.fx, y - p.fy); cx.globalAlpha = 1;
  const head = y - p.fy - 2;
  if (b.asleep) { cx.fillStyle = '#ffffff'; const q = (b.age >> 5) % 3; for (let n = 0; n <= q; n++) { const a = x + 4 + n * 4, c = head - n * 4; cx.fillRect(a, c, 3, 1); cx.fillRect(a + 1, c + 1, 1, 1); cx.fillRect(a, c + 2, 3, 1); } }
  else if (b.wish && ID[b.wish] && sh === 'body') { const a = x + (b.dir < 0 ? -12 : 4), c = head - 9; cx.fillStyle = '#ffffff'; cx.fillRect(a + 1, c, 7, 9); cx.fillRect(a, c + 1, 9, 7); cx.fillRect(x, head, 2, 2); cx.drawImage(swatchFor(ID[b.wish]), a + 2, c + 2); }
  const h = b.hand; if (h) { const a = Math.round(h.x), c = Math.round(h.y), col = h.t ? EL[h.t].cols[0] : '#ffffff', q = FL[b.power].c; const n = 9; for (let k = 1; k < n; k++) if ((k + (b.age >> 2)) % 3 === 0) { cx.fillStyle = q[0]; cx.fillRect(Math.round(x + (a - x) * k / n), Math.round(head + 4 + (c - head - 4) * k / n), 1, 1); }
    cx.fillStyle = q[2]; cx.fillRect(a - 3, c - 3, 7, 1); cx.fillRect(a - 3, c + 3, 7, 1); cx.fillRect(a - 3, c - 3, 1, 7); cx.fillRect(a + 3, c - 3, 1, 7); cx.fillStyle = col; cx.fillRect(a - 1, c - 1, 3, 3); }
}
const swatchFor = t => cached('w' + t, () => swatch(t, 5, 5));
function draw() {
  const {W, H, T, S, tick} = World, d = img.data, day = (clock / 14400 + .06) % 1;
  let k = 0; while (SKY[k + 1][0] < day) k++; const [t0, a0, b0] = SKY[k], [t1, a1, b1] = SKY[k + 1], f = (day - t0) / (t1 - t0);
  for (let b = 0; b < BANDS; b++) for (let c = 0; c < 3; c++) { const top = a0[c] + (a1[c] - a0[c]) * f, bot = b0[c] + (b1[c] - b0[c]) * f; bandRGB[b * 3 + c] = top + (bot - top) * b / (BANDS - 1); }
  const dark = day < .46 || day > .97 ? 0 : day < .64 ? (day - .46) / .18 : day < .88 ? 1 : (.97 - day) / .09, amb = 1 - dark * .42; World.sun = 1 - dark;
  lr.fill(0); lg.fill(0); lb.fill(0);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const g = GLOW[T[i]]; if (g) { const l = (y >> 2) * LW + (x >> 2); lr[l] += g[0]; lg[l] += g[1]; lb[l] += g[2]; } }
  blur(lr); blur(lg); blur(lb);
  const lk = .035 + dark * .045, sh = cal ? 0 : tick >> 3;
  // only the part on screen needs painting
  const vx0 = Math.max(0, Math.floor(-view.l / cam.z)), vy0 = Math.max(0, Math.floor(-view.t / cam.z)), vx1 = Math.min(W, Math.ceil((view.w - view.l) / cam.z)), vy1 = Math.min(H, Math.ceil((view.h - view.t) / cam.z));
  for (let y = vy0; y < vy1; y++) for (let x = vx0, i = y * W + x, p = i * 4; x < vx1; x++, i++, p += 4) {
    const t = T[i], b = band[i] * 3; let r, g, q;
    if (t === 0) { r = bandRGB[b]; g = bandRGB[b + 1]; q = bandRGB[b + 2]; if (star[i] && dark > .4) { const s = (cal || (star[i] + (tick >> 4)) % 23) ? 150 * dark : 30; r += s; g += s; q += s; } }
    else { const n = (t * 8 + ((S[i] + (SHIM[t] ? sh * (1 + (S[i] >> 5)) : 0)) & 7)) * 3, al = ALPHA[t], m = GLOW[t] && GLOW[t][0] + GLOW[t][1] > 100 ? 1 : amb;
      r = LUT[n] * m; g = LUT[n + 1] * m; q = LUT[n + 2] * m;
      if (al < 1) { r = r * al + bandRGB[b] * (1 - al); g = g * al + bandRGB[b + 1] * (1 - al); q = q * al + bandRGB[b + 2] * (1 - al); }
      else if (y && T[i - W] === 0) { r += 14; g += 14; q += 12; } }
    // smooth the quarter-size light map back up
    const X = (x - 1.5) / 4, Y = (y - 1.5) / 4, xa = X < 0 ? 0 : X | 0, ya = Y < 0 ? 0 : Y | 0, u = X < 0 ? 0 : X - xa, v = Y < 0 ? 0 : Y - ya, n0 = ya * LW + xa, n1 = xa < LW - 1 ? n0 + 1 : n0, dn = ya < LH - 1 ? LW : 0, m0 = n0 + dn, m1 = n1 + dn, wa = (1 - u) * (1 - v), wb = u * (1 - v), wc = (1 - u) * v, wd = u * v;
    const gr = lr[n0] * wa + lr[n1] * wb + lr[m0] * wc + lr[m1] * wd, gg = lg[n0] * wa + lg[n1] * wb + lg[m0] * wc + lg[m1] * wd, gb = lb[n0] * wa + lb[n1] * wb + lb[m0] * wc + lb[m1] * wd;
    const e = Math.min(1, 95 / (Math.max(gr, gg, gb) * lk + 1e-6)) * lk;
    d[p] = r + gr * e; d[p + 1] = g + gg * e; d[p + 2] = q + gb * e; d[p + 3] = 255;
  }
  octx.putImageData(img, 0, 0, vx0, vy0, vx1 - vx0, vy1 - vy0);
  cx.drawImage(off, 0, 0);
  drawLife();
}
// Small still pictures for buttons and the journal.
function swatch(t, w = 13, h = 8, hidden) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), e = EL[t]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { x.fillStyle = hidden ? ((i + j) & 1 ? '#cdbc98' : '#d8c8a4') : e.cols[(i * 7 + j * 13 + (i * j) % 5) % e.cols.length]; x.fillRect(i, j, 1, 1); } return c; }
function framed(src, n, hidden) { n = n || Math.max(src.width, src.height) + 2; const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.drawImage(src, (n - src.width) >> 1, (n - src.height) >> 1); if (hidden) { x.globalCompositeOperation = 'source-in'; x.fillStyle = '#cdbc98'; x.fillRect(0, 0, n, n); } return c; }
const portrait = (l, sh = 'body') => framed(beastSprite(l, 0, sh, false, false).c);
const smallPic = (k, hidden) => framed(smallSprite(k, 0, 0, false), 9, hidden);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// ---------- sound ----------
let ac; const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
function note(n, len = .5, type = 'triangle', vol = .07, when = 0) { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; if (!sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {}); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when; o.type = type; o.frequency.value = 220 * 2 ** (n / 12); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); } catch {} }

// ---------- messages ----------
const queue = []; let busy = 0;
function say(m) { if (queue.length < 6 || m.pic) queue.push(m); if (!busy) next(); }
function next() { const m = queue.shift(), t = $('toast'); if (!m) { t.hidden = true; busy = 0; return; }
  t.replaceChildren(...(m.pic ? [m.pic] : []), el('div', {}, ...(m.tag ? [el('small', {textContent:m.tag})] : []), ...(m.title ? [el('b', {textContent:m.title})] : []), el('span', {textContent:m.text}))); t.hidden = true; void t.offsetWidth; t.hidden = false;
  busy = setTimeout(next, m.long || (queue.length > 2 ? 1500 : 3400)); }
const total = () => $('count').textContent = World.found.reduce((a, b) => a + b, 0) + Life.g.met.length;
World.ev.found = t => { if (!ready) return; total(); palette(); say({pic:swatch(t, 8, 8), tag:'New substance', title:EL[t].name, text:EL[t].desc}); [0, 2, 4].forEach((n, i) => note(SCALE[n + t % 4], .5, 'triangle', .07, i * .09)); };
const chord = (ns, type, vol) => ns.forEach((n, i) => note(SCALE[n], .6, type, vol, i * .11)), me = b => portrait(Life.look(b), Life.shape(b)), word = k => ID[k] ? EL[ID[k]].name.toLowerCase() : k, list = a => a.map(word).join(' and ');
Life.ev.twitch = () => ready && say({text:'The ooze twitched. Something is paying attention.'});
Life.ev.egg = b => { if (!ready) return; const w = b.story[0].why; say({pic:me(b), tag:'Something is here', title:'An egg', text:w.length ? `All that ${list(w)} has added up to somebody.` : 'What you made has added up to somebody very unusual.', long:5000}); chord([0, 2, 4, 6], 'sine', .07); find(); save(); };
Life.ev.hatch = b => { if (!ready) return; say({pic:me(b), tag:'It has hatched', title:b.name, text:speciesName(b) + '. There is only ever one at a time. What you feed it decides what it becomes.', long:6000}); chord([0, 3, 5, 7, 8], 'square', .03); save(); };
Life.ev.cocoon = b => { if (!ready) return; say({pic:me(b), title:b.name + ' has spun a cocoon', text:`So much ${b.next} food. Something is changing in there.`}); note(5, 1, 'sine', .06); };
Life.ev.ready = b => { if (!ready) return; say({pic:me(b), tag:'A long life', title:b.name + ' has grown old', text:'It is ready to lay an egg and say goodbye. Tap it when you are ready too. There is no hurry.', long:7000}); chord([7, 5, 3, 0], 'sine', .06); save(); };
Life.ev.passed = (p, c) => { if (!ready) return; closeCard(); clearTimeout(busy); queue.length = 0; busy = 1; queue.push({pic:portrait(Life.g.family[Life.g.family.length - 1].look), title:'Goodbye, ' + p.name, text:'It is in the family tree now, with a stone where it stood.', long:5000}); next(); say({pic:me(c), tag:'Generation ' + c.gen, title:'One warm egg', text:`${p.name} left something behind: a ${c.skin} streak, and ${SPECIAL[c.body] ? 'the family looks' : 'a ' + FL[c.body].noun.toLowerCase() + '’s bones'}.`, long:6000}); chord([9, 7, 5, 3, 5, 7], 'sine', .06); total(); find(); save(); Saves.push(); };
Life.ev.change = (b, slot, f) => { if (!ready) return; const p = PARTS[slot][f]; say({pic:me(b), tag:slot === 'power' ? 'Final form' : `${b.name} has changed`, title:slot === 'power' ? fullTitle(b) : p[0], text:slot === 'power' ? `${p[1]} It can now do anything you can.` : p[1], long:slot === 'power' ? 7000 : 4500}); chord(slot === 'power' ? [0, 2, 4, 5, 7, 9] : [0, 3, 5, 7], 'square', .035); if (slot === 'power') Saves.addHall({id:(b.gen || 1) > 1 ? game.id + '-' + b.gen : game.id, gen:b.gen || 1, name:b.name, title:fullTitle(b), species:speciesName(b), look:Life.look(b), story:b.story, game:game.title, when:Date.now()}); save(); };
Life.ev.small = k => { if (!ready) return; total(); say({pic:smallPic(k), tag:'Small life', title:SMALL[k].name, text:SMALL[k].desc}); chord([4, 6], 'triangle', .05); };
Life.ev.note = text => { if (ready) say({text}); };
Life.ev.wish = b => { if (ready) say({pic:me(b), text:`${b.name} is thinking about ${word(b.wish)}.`}); };
Life.ev.treat = (b, k) => { if (ready) { say({pic:me(b), text:`${b.name} got the ${word(k)} it was wishing for, and is delighted.`}); chord([5, 7, 9], 'triangle', .05); } };
Life.ev.job = (b, doing) => { if (ready && (b.jobs < 4 || b.jobs % 4 === 0)) say({pic:me(b), text:`${b.name} ${doing}.`}); };
World.ev.boom = () => note(-24, .5, 'sawtooth', .1);
let thudAt = 0; World.ev.thud = v => { const t = performance.now(); if (!ready || t - thudAt < 90) return; thudAt = t; note(-26, .16, 'triangle', .05 + .1 * v); };
World.ev.sing = x => note(12 + SCALE[(x * 9.9) | 0], 1.6, 'sine', .06);

// ---------- hints ----------
const small4 = k => k === 'blip' ? 'tadpole' : k, hatched = k => Life.beast ? Life.g.met.includes(small4(k)) : false;
const bornHow = k => Life.beast ? SMALL[small4(k)].how : k === 'blip' ? 'Ooze likes company, and company makes something stir.' : 'A rare beginning. This could hatch into a ' + SPECIAL[k].name.toLowerCase() + '.';
let lastHint = null;
function hint() {
  const f = World.found, opts = [];
  for (const r of RECIPES) { if (!f[r.a] || !f[r.b]) continue; for (const o of [r.c, r.d]) { if (typeof o === 'string' ? !hatched(o.slice(1)) : o > 0 && !f[o]) opts.push({key:o, riddle:typeof o === 'string' ? bornHow(o.slice(1)) : EL[o].riddle, plain:`Try ${EL[r.a].name.toLowerCase()} with ${EL[r.b].name.toLowerCase()}.`}); } }
  for (const [k, from] of Object.entries(NATURAL)) if (from.length && !f[ID[k]] && from.every(q => f[ID[q]])) opts.push({key:ID[k], riddle:EL[ID[k]].riddle, plain:EL[ID[k]].riddle});
  if (!opts.length) return {text:'Nothing obvious left to mix. ' + (Life.beast ? Life.beast.name + ' might still surprise you.' : 'Keep playing, and something will stir.')};
  return {opts};
}
$('b-hint').onclick = () => {
  let h = hint(); const b = Life.beast; if (b && b.stage < 5 && b.stage && Math.random() < .3) { const e = EL.filter(e => e.opt.food && World.found[e.id]); h = {text:`${b.name} eats ${e.length ? e.slice(0, 6).map(e => e.name.toLowerCase()).join(', ') : 'salt, stardust and plenty you have not made yet'}. Its favourite food since it last changed decides what grows next.`}; } else if (h.opts) { const again = lastHint && h.opts.find(o => o.key === lastHint); if (again) { lastHint = null; h = {text:again.plain}; }
    else { const mud = h.opts.find(o => o.key === ID.mud), life = h.opts.find(o => o.key === ID.ooze || o.key === '*blip'), o = mud || (life && Math.random() < .6 ? life : h.opts[Math.random() * h.opts.length | 0]); lastHint = o.key; h = {text:o.riddle + (o.riddle === o.plain ? '' : ' Tap Hint again for the plain answer.')}; } }
  clearTimeout(busy); queue.length = 0; busy = 1; queue.push({title:'A hint', text:h.text, long:5200}); next();
};

// ---------- palette and tools ----------
const can = t => unlocked || World.found[t];
function palette() {
  $('groups').replaceChildren(...Object.entries(NAMES).map(([k, n]) => { const b = el('button', {textContent:n, onclick() { group = k; palette(); $('palette').scrollLeft = 0; }}); b.setAttribute('aria-pressed', k === group); return b; }));
  const at = $('palette').scrollLeft, list = EL.filter(e => e.group === group && can(e.id));
  $('palette').replaceChildren(...(list.length ? list.map(e => { const b = el('button', {title:e.name, onclick() { choose(e.id); drawer(false); }}, swatch(e.id), el('span', {textContent:e.name})); b.dataset.t = e.id; return b; }) : [el('p', {className:'none', textContent:'Nothing here yet. Mix some basics and see what turns up.'})]));
  $('palette').scrollLeft = at; mark();
}
// Sideways, the last four substances stay on screen; everything else is in the drawer behind All.
let recent = ['water', 'soil', 'spark', 'lava'].map(k => ID[k]);
function choose(t) { sel = t; tool = 'pour'; if (!recent.includes(t)) recent = [t, ...recent.slice(0, 3)]; tools(); mark(); note(SCALE[t % 10], .15, 'triangle', .04); }
function drawer(open) { document.body.classList.toggle('open', open); $('b-all').setAttribute('aria-expanded', open); $('b-all').textContent = open ? 'Close' : 'All'; }
$('b-all').onclick = () => drawer(!document.body.classList.contains('open'));
$('b-hide').onclick = () => { const on = document.body.classList.toggle('bare'); $('b-hide').setAttribute('aria-pressed', on); $('b-hide').setAttribute('aria-label', on ? 'Show controls' : 'Hide controls'); drawer(false); };
function mark() { $('recent').replaceChildren(...recent.map(t => { const b = el('button', {title:EL[t].name, onclick() { choose(t); }}, swatch(t, 9, 7)); b.setAttribute('aria-label', EL[t].name); b.setAttribute('aria-pressed', tool === 'pour' && t === sel); return b; }));
  for (const b of $('palette').querySelectorAll('button')) b.setAttribute('aria-pressed', tool === 'pour' && +b.dataset.t === sel); }
function tools() { $('t-look').setAttribute('aria-pressed', tool === 'look'); $('t-erase').setAttribute('aria-pressed', tool === 'erase'); $('dot').style.setProperty('--d', ({1:4, 3:7, 6:10, 10:14, 16:18})[size] + 'px'); $('speedname').textContent = ['Paused', 'Playing', '', 'Fast'][speed];
  $('speedicon').setAttribute('d', speed === 0 ? 'M2 1h3v10H2zM7 1h3v10H7z' : speed === 1 ? 'M3 1h2v1h2v1h2v1h1v4H9v1H7v1H5v1H3z' : 'M0 1h2v2h2v2h2V1h2v2h2v2h2v2h-2v2H8v2H6V7H4v2H2v2H0z'); }
const undo = []; const keep = () => { undo.push(World.snap()); if (undo.length > 10) undo.shift(); };
for (const k of ['look', 'erase']) $('t-' + k).onclick = () => { tool = tool === k ? 'pour' : k; tools(); mark(); };
$('t-size').onclick = () => { size = {1:3, 3:6, 6:10, 10:16, 16:1}[size]; tools(); };
$('m-shake').onclick = () => { $('menu').close(); keep(); World.shake(); note(-12, .2, 'sawtooth', .04); };
$('t-undo').onclick = () => { const s = undo.pop(); if (!s) return say({text:'Nothing to undo.'}); World.restore(s); };
$('t-speed').onclick = () => { speed = {1:3, 3:0, 0:1}[speed]; tools(); };

// ---------- looking ----------
let watched = false, follow = false, bye = false, cardKey = '';
function closeCard() { watched = follow = bye = false; cardKey = ''; $('card').hidden = true; }
function look(x, y) {
  const b = Life.beast; if (b) { const s = Life.size(b); if (Math.abs(b.x - x) < s * .7 + 3 && y < b.y + 4 && y > b.y - s * 1.4 - 3) return watch(); }
  watched = false; cardKey = ''; let best = 5, who = null; for (const o of Life.g.small) { const d = Math.hypot(o.x - x, o.y - 1 - y); if (d < best) { best = d; who = o; } }
  if (who) return show(smallPic(who.k), SMALL[who.k].name, SMALL[who.k].desc);
  const t = x >= 0 && y >= 0 && x < World.W && y < World.H && World.T[y * World.W + x]; if (!t) return closeCard(); show(swatch(t, 8, 8), EL[t].name, EL[t].desc + (EL[t].opt.food ? ` Counts as ${EL[t].opt.food} food.` : ''));
}
function show(pic, name, text, ...extra) { $('card').replaceChildren(el('div', {className:'top'}, pic, el('div', {}, el('b', {textContent:name}), el('p', {textContent:text})), el('button', {className:'x', textContent:'Close', onclick:closeCard})), ...extra.filter(Boolean)); $('card').classList.toggle('up', watched); $('card').hidden = false; }
function bars(o, n = 4) { const l = Life.top(o).slice(0, n), max = Math.max(1, ...l.map(e => e[1])); return l.length ? el('div', {className:'diet'}, ...l.map(([k, v]) => { const i = el('i'); i.style.cssText = `width:${v / max * 100}%;background:${FL[k].c[0]};box-shadow:inset 0 0 0 2px ${FL[k].c[1]}`; return el('div', {}, k, i); })) : null; }
function status(b) {
  if (b.stage === 0) return 'Warm to the touch, and tapping back.'; if (b.chg > 0) return 'Changing. Give it a moment.'; if (b.hide > 0) return 'Curled up in its shell, recovering.';
  if (b.stage === 5) return (Life.g.rest ? 'Resting, because you asked it to.' : b.job ? `It ${Life.JOBS[b.job.kind][0]}.` : 'Admiring its work.') + ' ' + ageing(b);
  const lean = Life.top(b.recent)[0], slot = SLOTS[b.stage + 1]; return (b.asleep ? 'Asleep and hungry. Put food beside it. ' : b.en < 35 ? 'Very hungry. ' : '') + (b.wish ? `Wishing for ${word(b.wish)}. ` : '') + (lean ? `Next it will change its ${slot === 'power' ? 'whole self' : slot}: leaning towards ${PARTS[slot][lean[0]][0].toLowerCase()}.` : 'Its next meals decide what it grows next.');
}
function ageing(b) { const k = (b.old || 0) / Life.ELDER, left = Math.ceil((Life.ELDER - (b.old || 0)) / 3600); return k >= 1 ? 'It is very old, and ready to lay an egg whenever you are.' : `${k < .3 ? 'In its prime' : k < .7 ? 'Going grey' : 'Getting old'}: about ${left} more minute${left === 1 ? '' : 's'} until it can lay an egg.`; }
// Two taps, because there is no undoing it.
function farewell(b, again) { return Life.ready(b) ? el('button', {className:bye ? 'wide go' : 'wide', textContent:bye ? `Yes, goodbye ${b.name}` : 'Say goodbye and lay an egg', onclick() { if (!bye) { bye = true; return again(); } bye = false; const j = $('journal'); if (j.open) j.close(); Life.passOn(); }}) : null; }
function watch() { const b = Life.beast; if (!b) return; watched = follow = true; cardFor(b); }
function cardFor(b, force) { const key = JSON.stringify([b.name, Life.look(b), Life.shape(b), status(b), bye, Life.g.rest, b.stage < 5 && Life.top(b.recent).slice(0, 3)]); if (key === cardKey && !force && !$('card').hidden) return; cardKey = key; // redrawing under a finger would lose the tap
  const more = b.stage === 5 ? el('button', {id:'c-rest', className:'wide', textContent:Life.g.rest ? 'Let it use its powers' : 'Ask it to rest', onclick() { Life.g.rest = !Life.g.rest; cardFor(b); }}) : b.stage ? bars(b.recent, 3) : null; show(me(b), fullTitle(b), `${speciesName(b)}, ${STAGES[b.stage].toLowerCase()}. ${status(b)}`, more, farewell(b, () => cardFor(b))); }
function find() { const b = Life.beast; if (b) { cam.x = b.x; cam.y = b.y - 10; place(); } }
// The chip in the corner: how close the first creature is, then how close its next change is.
let whoKey = '';
function chip() {
  const b = Life.beast, p = b ? Life.progress(b) : Life.stirring(); $('whobar').style.width = Math.round(p * 100) + '%'; $('whoname').textContent = b ? b.name : p < .25 ? 'All quiet' : p < .7 ? 'Something stirs' : 'Nearly here';
  $('who').classList.toggle('ready', !!b && Life.ready(b)); $('who').setAttribute('aria-label', b ? `${b.name}, ${STAGES[b.stage]}. Show it.` : 'Nothing has hatched yet. How it works.');
  const l = b ? Life.look(b) : {body:(Life.top(Life.scores())[0] || ['water'])[0], skin:(Life.top(Life.scores())[1] || ['water'])[0], stage:0, size:8}, sh = b ? Life.shape(b) : 'egg', key = JSON.stringify([l, sh, !b]); if (key === whoKey) return; whoKey = key;
  const src = beastSprite(l, 0, sh, false, false).c, x = $('whopic').getContext('2d'), n = Math.max(src.width, src.height, 14); $('whopic').width = $('whopic').height = n; if (!b) x.globalAlpha = .35; x.drawImage(src, (n - src.width) >> 1, (n - src.height) >> 1);
}
$('who').onclick = () => { const b = Life.beast; if (b) { find(); return watch(); } const s = Life.scores(), p = Life.stirring();
  show(framed(beastSprite({body:'water', skin:'water', stage:0, size:8}, 0, 'egg', false, false).c), 'Nobody yet', `${Math.round(p * 100)}% of the way. Pour different things and make new ones: whatever you use most decides who hatches.`, bars(s, 3)); };
setInterval(() => { if (!ready || document.hidden) return; chip(); if (watched && Life.beast) cardFor(Life.beast); }, 700);

// ---------- touch ----------
// One finger pours. Two fingers pinch and move the view, and take back whatever the first one just spilled.
const pts = new Map(), stage = $('stage'); let pinch = null, busyHands = false, began = 0;
const spot = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const cell = p => [Math.floor((p[0] - view.l) / cam.z), Math.floor((p[1] - view.t) / cam.z)];
const grip = () => { const [a, b] = [...pts.values()].map(s => s.at); return {x:(a[0] + b[0]) / 2, y:(a[1] + b[1]) / 2, d:Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1]))}; };
function startPinch() { const g = grip(); pinch = {d:g.d, z:cam.z, wx:(g.x - view.l) / cam.z, wy:(g.y - view.t) / cam.z}; }
stage.onpointerdown = e => {
  if (e.target.closest('#card, #zoom, #who') || pts.size >= 2) return; e.preventDefault(); if (document.body.classList.contains('open') && getComputedStyle($('drawer')).position === 'fixed') return drawer(false); const at = spot(e); try { stage.setPointerCapture(e.pointerId); } catch {}
  const pan = tool === 'look' || e.button > 0; pts.set(e.pointerId, {at, from:at, q:cell(at), pan, moved:false});
  if (pts.size === 2) { const first = [...pts.values()][0]; if (!busyHands && !first.pan && performance.now() - began < 350) { const s = undo.pop(); if (s) World.restore(s); } World.release(); busyHands = true; follow = false; startPinch(); return; }
  busyHands = pan; if (!pan) { keep(); began = performance.now(); if (tool === 'pour' && EL[sel].kind === 'S') World.hold(); stage.classList.add('drawing'); dab(); }
};
stage.onpointermove = e => {
  const s = pts.get(e.pointerId); if (!s) return; const was = s.at; s.at = spot(e);
  if (pinch) { const g = grip(); zoomTo(pinch.z * g.d / pinch.d, g.x, g.y, pinch.wx, pinch.wy); return; }
  if (s.pan) { if (!s.moved && Math.hypot(s.at[0] - s.from[0], s.at[1] - s.from[1]) < 8) { s.at = was; return; } s.moved = true; follow = false; cam.x -= (s.at[0] - was[0]) / cam.z; cam.y -= (s.at[1] - was[1]) / cam.z; place(); return; }
  if (!busyHands) { const q = cell(s.at); stroke(s.q, q); s.q = q; }
};
function lift(e) { const s = pts.get(e.pointerId); if (!s) return; pts.delete(e.pointerId);
  if (pinch) { pinch = null; for (const o of pts.values()) { o.pan = tool === 'look'; o.moved = true; } } // the finger left behind must not start pouring
  else if (tool === 'look' && s.pan && !s.moved && e.type === 'pointerup' && e.button === 0) look(...cell(s.at));
  if (!pts.size) { busyHands = false; stage.classList.remove('drawing'); World.release(); } } // solid drawings hang until the finger lifts, then fall
stage.onpointerup = stage.onpointercancel = lift; stage.oncontextmenu = e => e.preventDefault();
stage.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1))) * (e.ctrlKey ? .01 : .004)), ...spot(e)); }, {passive:false});
$('z-in').onclick = () => zoomBy(1.5); $('z-out').onclick = () => zoomBy(1 / 1.5);
const put = (x, y) => { World.paint(x, y, size - (size > 1 ? 1 : 0), tool === 'erase' ? 0 : sel); };
function stroke(a, b) { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1, size * .7))); for (let i = 1; i <= n; i++) put(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n)); }
function dab() { if (busyHands) return; for (const s of pts.values()) { put(...s.q); if (speed && tool === 'pour') Life.pour(sel, ...s.q); } }

// ---------- journal ----------
const TABS = ['sub', 'one', 'small', 'hall']; let tab = 'sub', pick = null;
function journal() {
  for (const k of TABS) $('j-' + k).setAttribute('aria-pressed', tab === k);
  const box = $('jbody'), top = box.scrollTop, out = [], f = World.found;
  const tile = (known, pic, name, key) => { const b = el('button', {className:known ? '' : 'no', onclick() { pick = key; journal(); }}, pic, el('span', {textContent:known ? name : 'Unknown'})); b.setAttribute('aria-pressed', pick === key); return b; };
  if (tab === 'sub') {
    const t = ID[pick] || sel, e = EL[t], d = el('div', {className:'detail'}); pick = e.key;
    if (f[t]) { const made = RECIPES.filter(r => World.seen.has(r.i) && (r.c === t || r.d === t)), does = RECIPES.filter(r => World.seen.has(r.i) && (r.a === t || r.b === t)); const out1 = o => typeof o === 'string' ? (o === '*blip' ? 'something stirring' : SMALL[o.slice(1)].name.toLowerCase()) : o > 0 ? EL[o].name : null; const eq = r => `${EL[r.a].name} + ${EL[r.b].name} → ${[...new Set([out1(r.c), out1(r.d)].filter(Boolean))].join(', ') || 'nothing'}`;
      const lines = [...new Set([...made, ...does].map(eq))];
      d.append(swatch(t, 9, 9), el('div', {}, el('b', {className:'n', textContent:e.name}), el('p', {textContent:e.desc + (e.opt.food ? ` Counts as ${e.opt.food} food.` : '')}), ...lines.slice(0, 5).map(l => el('p', {textContent:l})), ...(lines.length > 5 ? [el('p', {textContent:`and ${lines.length - 5} more reactions seen`})] : []))); }
    else d.append(swatch(t, 9, 9, true), el('div', {}, el('b', {className:'n', textContent:'Not found yet'}), el('p', {textContent:e.riddle})));
    out.push(d);
    for (const [g, n] of Object.entries(NAMES)) { const list = EL.filter(e => e.group === g); out.push(el('h3', {textContent:`${n}: ${list.filter(e => f[e.id]).length} of ${list.length}`}), el('div', {className:'grid'}, ...list.map(e => tile(f[e.id], swatch(e.id, 13, 8, !f[e.id]), e.name, e.key)))); }
  } else if (tab === 'one') creaturePage(out);
  else if (tab === 'small') {
    const all = Object.keys(SMALL), met = Life.g.met; if (!all.includes(pick)) pick = met[met.length - 1] || 'minnow'; const has = met.includes(pick), s = SMALL[pick];
    out.push(el('div', {className:'detail'}, smallPic(pick, !has), el('div', {}, el('b', {className:'n', textContent:has ? s.name : 'Not met yet'}), ...(has ? [el('p', {textContent:s.desc})] : []), el('p', {textContent:(has ? 'Lives by: ' : 'Look for: ') + s.how}))));
    out.push(el('h3', {textContent:`Small life: ${met.length} of ${all.length}`}), el('p', {textContent:'These come and go with their habitat. They never evolve.'}), el('div', {className:'grid cr'}, ...all.map(k => tile(met.includes(k), smallPic(k, !met.includes(k)), SMALL[k].name, k))));
  } else familyPage(out);
  box.replaceChildren(...out); box.scrollTop = top;
}
function creaturePage(out) {
  const b = Life.beast, line = (n, t) => el('p', {}, el('strong', {textContent:n + ' '}), t);
  if (!b) { const s = Life.scores(); out.push(el('div', {className:'detail'}, framed(beastSprite({body:'water', skin:'water', stage:0, size:8}, 0, 'egg', false, false).c, 0, true), el('div', {}, el('b', {className:'n', textContent:'Nobody yet'}), el('p', {textContent:`${Math.round(Life.stirring() * 100)}% of the way to hatching. Pour a mixture of things, and make new ones.`}))), el('h3', {textContent:'What you have been using says'}), bars(s, 6) || el('p', {textContent:'Nothing so far.'}), el('p', {textContent:'The top one decides its body, the second its markings. A few rare mixtures hatch something else entirely.'})); return; }
  const input = el('input', {id:'c-name', value:b.name, maxLength:16, autocomplete:'off', oninput() { b.name = input.value.trim() || b.name; chip(); }, onchange() { input.value = b.name; save(); journal(); }});
  out.push(el('div', {className:'detail'}, me(b), el('div', {}, el('b', {className:'n', textContent:fullTitle(b)}), el('p', {textContent:`${speciesName(b)}. ${STAGES[b.stage]}.`}), el('p', {textContent:status(b)}))));
  out.push(el('h3', {textContent:'Name'}), el('label', {htmlFor:'c-name', textContent:'Call it whatever you like'}), input);
  out.push(el('h3', {textContent:'How it got here'}));
  const steps = ['body', 'skin', 'limbs', 'head', 'back', 'power'].map(slot => { const s = b.story.find(q => q.slot === slot), next = !s && SLOTS[b.stage + 1] === slot, i = el('i'); if (s) i.style.background = bodyColours(s.f)[0];
    const what = !s ? next ? 'Growing next' : 'Still to come' : slot === 'body' ? (SPECIAL[s.f] ? SPECIAL[s.f].name : FL[s.f].noun) : slot === 'skin' ? FL[s.f].adj : PARTS[slot][s.f][0], why = s ? (PARTS[slot] ? PARTS[slot][s.f][1] + ' ' : SPECIAL[s.f] ? SPECIAL[s.f].desc + ' ' : '') + (s.kin || (s.why.length ? `Because of all the ${list(s.why)}.` : '')) : '';
    return el('div', {className:s ? '' : 'later'}, i, el('div', {}, el('small', {textContent:SLOTNAME[slot]}), el('b', {textContent:what}), ...(why ? [el('span', {textContent:why})] : []))); });
  out.push(el('div', {className:'path'}, ...steps));
  const slot = SLOTS[b.stage + 1] || (b.stage === 0 ? 'limbs' : null);
  if (slot) { const lean = Life.top(b.recent); out.push(el('h3', {textContent:'What it could grow next'}), el('p', {textContent:'Whichever food it has had most of since its last change wins. Its surroundings count a little too.'}), el('div', {className:'food'}, ...FLAVOURS.map(k => { const i = el('i'); i.style.background = FL[k].c[0]; const l = EL.filter(e => e.opt.food === k), kn = l.filter(e => World.found[e.id]).map(e => e.name.toLowerCase()), first = lean[0] && lean[0][0] === k; return el('div', {className:first ? 'first' : ''}, i, el('b', {textContent:PARTS[slot][k][0]}), el('span', {textContent:`${k} food: ${kn.length ? kn.join(', ') : 'none found yet'}${kn.length && kn.length < l.length ? `, ${l.length - kn.length} more to find` : ''}${first ? '. Leading now.' : ''}`})); }))); }
  if (b.stage === 5) out.push(line('Its powers.', 'It pours, builds, erases and mixes on its own, and can discover things for you. '), el('button', {className:'wide', textContent:Life.g.rest ? 'Let it use its powers' : 'Ask it to rest', onclick() { Life.g.rest = !Life.g.rest; journal(); }}), el('h3', {textContent:'Growing old'}), el('p', {textContent:ageing(b) + ' Its young are born as what it became, with its own birth colours in their markings.'}), farewell(b, journal) || '');
}
// The family tree: the founder at the top, today at the bottom, and what each one handed down in between.
function familyPage(out) {
  const b = Life.beast, all = [...Life.g.family, ...(b ? [{...Life.record(b), died:null, sh:Life.shape(b)}] : [])], mins = t => Math.max(1, Math.round(t / 3600)), bodyName = l => SPECIAL[l.body] ? SPECIAL[l.body].name : FL[l.body].noun;
  if (!all.some(e => e.gen === pick)) pick = all.length ? all[all.length - 1].gen : null; const e = all.find(e => e.gen === pick), pic = e => portrait(e.look, e.sh || 'body');
  if (e) out.push(el('div', {className:'detail'}, pic(e), el('div', {}, el('b', {className:'n', textContent:e.title}), el('p', {textContent:`Generation ${e.gen}. ${e.species}.`}), el('p', {textContent:(e.died == null ? `Alive for ${mins(Life.g.t - e.born)} min so far` : `Lived ${mins(e.died - e.born)} min`) + (e.jobs ? `, and changed the world ${e.jobs} time${e.jobs === 1 ? '' : 's'}.` : '.')}), el('p', {textContent:e.story.filter(s => PARTS[s.slot]).map(s => PARTS[s.slot][s.f][0]).join(', ')}))));
  out.push(el('h3', {textContent:'This family'}));
  if (!all.length) out.push(el('p', {textContent:'Nobody has hatched yet. The first one will be the founder.'}));
  else { const kids = []; all.forEach((e, n) => { if (n) kids.push(el('p', {className:'passed', textContent:`Handed down: ${bodyName(e.look)} body, ${FL[e.look.skin].adj.toLowerCase()} markings`}));
      const t = el('button', {className:'kin', onclick() { pick = e.gen; journal(); }}, pic(e), el('span', {}, el('small', {textContent:n ? `Generation ${e.gen}` : 'Founder'}), el('b', {textContent:e.name}), el('span', {textContent:e.died == null ? (b.stage === 5 ? 'Here now' : `${STAGES[b.stage]}, here now`) : e.title.split(', ')[1] || e.species}))); t.setAttribute('aria-pressed', e.gen === pick); kids.push(t); });
    out.push(el('div', {className:'tree'}, ...kids), el('p', {textContent:b && Life.ready(b) ? 'The next egg is waiting on you.' : 'The next one begins when this one has reached its final form and grown old.'})); }
  const h = Saves.hall().filter(e => e.id !== game.id && !e.id.startsWith(game.id + '-')); if (!h.length) return;
  out.push(el('h3', {textContent:'From your other games'}), el('div', {className:'hall'}, ...h.slice().reverse().map(e => el('div', {}, portrait(e.look), el('b', {textContent:e.title}), el('span', {textContent:e.species}), el('span', {textContent:(e.story || []).filter(s => PARTS[s.slot] && PARTS[s.slot][s.f]).map(s => PARTS[s.slot][s.f][0]).join(', ')})))));
}
$('b-journal').onclick = () => { pick = null; bye = false; journal(); $('jbody').scrollTop = 0; $('journal').showModal(); };
for (const k of TABS) $('j-' + k).onclick = () => { tab = k; pick = null; bye = false; journal(); $('jbody').scrollTop = 0; };
$('b-menu').onclick = () => $('menu').showModal();
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.onclick = e => { if (e.target === d) d.close(); });

// ---------- new games and saved games ----------
let game = {id:null, title:'Game 1', land:'valley'}, land = 'valley';
const ago = t => { const m = (Date.now() - t) / 60000; return m < 1.5 ? 'just now' : m < 60 ? Math.round(m) + ' minutes ago' : m < 1440 ? Math.round(m / 60) + ' hours ago' : new Date(t).toLocaleDateString(); };
function games(isNew) {
  $('gtitle').textContent = isNew ? 'New game' : 'Saved games'; $('newgame').hidden = !isNew; $('savelist').hidden = !!isNew; $('g-status').hidden = !!isNew;
  if (isNew) $('g-title').value = nextTitle(); else { save(); saveList(); } $('menu').close(); if (!$('games').open) $('games').showModal();
}
const nextTitle = () => { let n = Saves.idx.list.length + 1; while (Saves.idx.list.some(m => m.title === 'Game ' + n)) n++; return 'Game ' + n; };
let doomed = null;
function saveList() {
  $('g-status').textContent = {account:'Saved on this device and in your Claude account, so your other devices can carry on.', device:'Saved on this device.', failed:'Saved on this device. The copy in your Claude account did not go through and will be tried again.'}[Saves.status];
  $('savelist').replaceChildren(...Saves.idx.list.slice().sort((a, b) => b.saved - a.saved).map(m => { const cur = m.id === game.id, pic = m.look ? portrait(m.look, m.shape) : framed(beastSprite({body:'water', skin:'water', stage:0, size:8}, 0, 'egg', false, false).c, 0, true);
    return el('div', {className:cur ? 'save cur' : 'save'}, pic, el('div', {}, el('b', {textContent:m.title}), el('span', {textContent:m.who || 'Nobody hatched yet'}), el('span', {textContent:`${m.found} substances, ${Math.max(1, Math.round((m.t || 0) / 3600))} min played, ${ago(m.saved)}`})),
      el('div', {className:'acts'}, cur ? el('em', {textContent:'Playing'}) : el('button', {className:'go', textContent:'Play', onclick() { open(m.id); }}), el('button', {textContent:doomed === m.id ? 'Really delete?' : 'Delete', onclick() { if (doomed !== m.id) { doomed = m.id; return saveList(); } doomed = null; const was = cur; Saves.remove(m.id); if (was) { const other = Saves.idx.list.slice().sort((a, b) => b.saved - a.saved)[0]; if (!other || !open(other.id, true)) begin(nextTitle(), 'valley'); } saveList(); }}))); }));
}
function open(id, stay) { if (Saves.idx.cur === game.id) save(); const d = Saves.read(id), m = Saves.idx.list.find(m => m.id === id); if (!d || !m) { say({text:'That save could not be opened.'}); return false; } try { resume(d, m); } catch (e) { console.warn(e); begin(nextTitle(), 'valley'); say({text:'That save could not be opened.'}); return false; } if (!stay) $('games').close(); return true; }
function reset() { undo.length = 0; queue.length = 0; clearTimeout(busy); busy = 0; $('toast').hidden = true; closeCard(); World.found.fill(0); World.seen.clear(); STARTERS.forEach(t => World.found[t] = 1); Life.load(null); whoKey = ''; lastHint = null; group = 'basic'; tool = 'pour'; }
function begin(title, kind) {
  ready = false; reset(); game = {id:Saves.newId(), title, land:kind}; Saves.idx.cur = game.id; unlocked = false; clock = 0; sel = ID.water; recent = ['water', 'soil', 'spark', 'lava'].map(k => ID[k]); fresh(kind); refresh(); save();
  say({title:'Play with the elements', text:'Pour water on soil, melt some sand, see what happens. Something is listening, and it will hatch from whatever you use.', long:7000});
}
function refresh() { ready = true; palette(); tools(); settings(); total(); chip(); }
$('m-new').onclick = () => games(true); $('m-saves').onclick = () => games(false);
$('lands').onclick = e => { const k = e.target.dataset.land; if (!k) return; land = k; for (const b of $('lands').children) b.setAttribute('aria-pressed', b === e.target); };
$('g-start').onclick = () => { save(); begin($('g-title').value.trim() || nextTitle(), land); $('games').close(); };
const settings = () => { $('m-sound').textContent = sound ? 'Sound on' : 'Sound off'; $('m-sound').setAttribute('aria-pressed', sound); $('m-all').setAttribute('aria-pressed', unlocked); };
$('m-sound').onclick = () => { sound = !sound; settings(); note(12); }; $('m-all').onclick = () => { unlocked = !unlocked; settings(); palette(); };

// Full screen helps most on a phone turned sideways. iPhones do not offer it, so the button hides there.
$('m-full').hidden = !document.fullscreenEnabled;
$('m-full').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); $('menu').close(); } catch { $('m-full').hidden = true; } };
document.addEventListener('fullscreenchange', () => $('m-full').setAttribute('aria-pressed', !!document.fullscreenElement));

// ---------- world, saving, main loop ----------
// About 2.2 screens wide and 1.5 tall at the starting zoom, and never so narrow that turning the phone leaves gaps.
function dims() { const r = $('stage').getBoundingClientRect(), ar = Math.max(.95, Math.min(1.6, r.width / r.height || .66)), h = Math.sqrt(22000 / ar); return [Math.round(h * ar * 2.2), Math.round(h * 1.5)]; }
function fresh(kind) { World.init(...dims()); World.landscape(kind); setup(); home(); }
const state = () => ({id:game.id, title:game.title, land:game.land, world:World.save(), life:Life.save(), found:EL.filter(e => e.id && World.found[e.id]).map(e => e.key), seen:RECIPES.filter(r => World.seen.has(r.i)).map(r => EL[r.a].key + '+' + EL[r.b].key), unlocked, size, sel:EL[sel].key, recent:recent.map(t => EL[t].key), clock, cam:{...cam}});
let warned = false;
function save() { if (!ready || !game.id) return; const b = Life.beast, d = state(); Saves.idx.sound = sound;
  const ok = Saves.write({id:game.id, title:game.title, land:game.land, t:Life.g.t, found:d.found.length, who:b ? `${b.name}, ${STAGES[b.stage].toLowerCase()}${b.gen > 1 ? `, generation ${b.gen}` : ''}` : '', look:b ? Life.look(b) : null, shape:b ? Life.shape(b) : null}, d);
  if (!ok && !warned) { warned = true; say({title:'This device would not save', text:'Storage is full or switched off. Deleting an old saved game may help.', long:7000}); } }
function resume(d, meta) {
  ready = false; reset(); World.load(d.world); let shift = [0, 0]; const grown = World.W * World.H < 45000; if (grown) shift = World.expand(...dims());
  (d.found || []).forEach(k => { if (ID[k]) World.found[ID[k]] = 1; }); const names = new Set(d.seen); RECIPES.forEach(r => { if (names.has(EL[r.a].key + '+' + EL[r.b].key)) World.seen.add(r.i); }); if (d.life) Life.load(d.life);
  game = {id:meta.id, title:meta.title, land:meta.land || d.land}; Saves.idx.cur = game.id; unlocked = !!d.unlocked; size = [1, 3, 6, 10, 16].includes(d.size) ? d.size : 3; sel = ID[d.sel] || ID.water; clock = d.clock || 0;
  if (Array.isArray(d.recent) && d.recent.length === 4 && d.recent.every(k => ID[k])) recent = d.recent.map(k => ID[k]); if (!recent.includes(sel)) recent = [sel, ...recent.slice(0, 3)];
  setup(); home(); if (!grown && d.cam && [d.cam.x, d.cam.y, d.cam.z].every(Number.isFinite)) { Object.assign(cam, d.cam); place(); } refresh(); return shift;
}
function start(hot) {
  sound = Saves.idx.sound !== false; let ok = false; const attempt = f => { if (!ok) try { ok = f() !== false; } catch (e) { console.warn('Could not load that save', e); ok = false; } };
  if (hot && hot.id && hot.world) attempt(() => { resume(hot, hot); });
  const l = Saves.idx.list.slice().sort((a, b) => (b.id === Saves.idx.cur) - (a.id === Saves.idx.cur) || b.saved - a.saved); for (const m of l) attempt(() => { const d = Saves.read(m.id); if (!d) return false; resume(d, m); });
  const old = !ok && !l.length && !Object.keys(Saves.idx.gone).length && Saves.old(); // a world from before there were save files
  if (old && old.world) attempt(() => { const id = Saves.newId(), [dx, dy] = resume(old, {id, title:'My first world', land:'valley'}); if (old.sound === false) sound = false; settings(); const b = Life.adopt(old.world.crit, dx, dy); if (b) { say({pic:me(b), title:'Only one stayed', text:`Creatures now come one to a world. ${b.name} kept yours, and the rest wandered off.`, long:7000}); find(); } save(); });
  if (!ok) begin('Game 1', 'valley');
  new ResizeObserver(fit).observe($('stage'));
  setInterval(save, 8000); setInterval(Saves.push, 60000); const away = () => { save(); Saves.push(); }; addEventListener('pagehide', away); document.addEventListener('visibilitychange', () => document.hidden && away()); window.claude?.hot?.snapshot(state);
  Saves.connect(() => { if ($('games').open && !$('savelist').hidden) saveList(); });
  let last = performance.now(), acc = 0;
  requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); acc = Math.min(50, acc + now - last); last = now; let any = false;
    while (acc >= 16.5) { acc -= 16.5; any = true; if (document.querySelector('dialog[open]')) continue; dab(); const t = performance.now(); for (let n = 0; n < speed; n++) { if (n && performance.now() - t > 11) break; World.step(); } if (speed) clock += speed; }
    if (follow && Life.beast && !pts.size) { const b = Life.beast, dx = b.x - cam.x, dy = b.y - 6 + (innerWidth < innerHeight ? -($('card').offsetHeight + 10) / 2 / cam.z - 4 : 0) - cam.y; if (Math.abs(dx) + Math.abs(dy) > .3) { cam.x += dx * .06; cam.y += dy * .06; place(); } }
    if (any && !$('journal').open) draw(); });
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
