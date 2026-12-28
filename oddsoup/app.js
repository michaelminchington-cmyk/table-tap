// Oddsoup: drawing, touch, journal, sound and saving.
{
const $ = id => document.getElementById(id), KEY = 'oddsoup1';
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
const homeZoom = () => Math.sqrt(view.w * view.h / 22000), minZoom = () => Math.min(view.w / World.W, view.h / World.H);
function fit() { const r = $('stage').getBoundingClientRect(); view.w = r.width || 1; view.h = r.height || 1; Object.assign(cam, want); place(false); }
// When the whole world is narrower than the screen, a dimmed reflection of it fills the sides ("wings", in cells).
let wing = 0, wings = 0;
function frame() { Object.assign(cv.style, {left:view.l - wings * cam.z + 'px', top:view.t + 'px', width:(World.W + 2 * wings) * cam.z + 'px', height:World.H * cam.z + 'px'}); }
function place(chosen = true) {
  const {W, H} = World; cam.z = Math.max(minZoom(), Math.min(homeZoom() * 5, cam.z || homeZoom()));
  const hw = view.w / cam.z / 2, hh = view.h / cam.z / 2;
  cam.x = hw * 2 >= W ? W / 2 : Math.max(hw, Math.min(W - hw, cam.x)); cam.y = hh * 2 >= H ? H / 2 : Math.max(hh, Math.min(H - hh, cam.y));
  if (chosen) Object.assign(want, cam);
  view.l = view.w / 2 - cam.x * cam.z; view.t = view.h / 2 - cam.y * cam.z;
  wing = Math.min(W, Math.max(0, Math.ceil(view.l / cam.z))); frame();
  $('z-in').disabled = cam.z >= homeZoom() * 4.99; $('z-out').disabled = cam.z <= minZoom() * 1.001;
}
// Zoom to z while the world cell (wx, wy) stays under the stage point (sx, sy).
function zoomTo(z, sx, sy, wx, wy) { cam.z = Math.max(minZoom(), Math.min(homeZoom() * 5, z)); cam.x = wx - (sx - view.w / 2) / cam.z; cam.y = wy - (sy - view.h / 2) / cam.z; place(); }
const zoomBy = (k, sx = view.w / 2, sy = view.h / 2) => zoomTo(cam.z * k, sx, sy, (sx - view.l) / cam.z, (sy - view.t) / cam.z);
function home() { cam.z = homeZoom(); cam.x = World.W * .5; cam.y = World.H * .72; place(); }
function blur(b) { for (let p = 0; p < 2; p++) { for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) { const i = y * LW + x; tmp[i] = (b[i] * 2 + b[x ? i - 1 : i] + b[x < LW - 1 ? i + 1 : i]) / 4; } for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) { const i = y * LW + x; b[i] = (tmp[i] * 2 + tmp[y ? i - LW : i] + tmp[y < LH - 1 ? i + LW : i]) / 4; } } }
const sprites = {};
function sprite(k, frame, flip) { const id = k + frame + flip; if (sprites[id]) return sprites[id]; const g = spritePixels(k, frame), c = document.createElement('canvas'); c.height = g.length; c.width = g[0].length; const x = c.getContext('2d'); g.forEach((r, y) => r.forEach((col, i) => { if (col) { x.fillStyle = col; x.fillRect(flip ? r.length - 1 - i : i, y, 1, 1); } })); return sprites[id] = c; }
function draw() {
  const {W, H, T, S, tick} = World, d = img.data, day = (clock / 14400 + .06) % 1;
  let k = 0; while (SKY[k + 1][0] < day) k++; const [t0, a0, b0] = SKY[k], [t1, a1, b1] = SKY[k + 1], f = (day - t0) / (t1 - t0);
  for (let b = 0; b < BANDS; b++) for (let c = 0; c < 3; c++) { const top = a0[c] + (a1[c] - a0[c]) * f, bot = b0[c] + (b1[c] - b0[c]) * f; bandRGB[b * 3 + c] = top + (bot - top) * b / (BANDS - 1); }
  const dark = day < .46 || day > .97 ? 0 : day < .64 ? (day - .46) / .18 : day < .88 ? 1 : (.97 - day) / .09, amb = 1 - dark * .42;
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
  octx.putImageData(img, 0, 0, vx0, vy0, vx1 - vx0, vy1 - vy0); if (wing !== wings || cv.width !== W + 2 * wing) { wings = wing; cv.width = W + 2 * wings; frame(); }
  cx.setTransform(1, 0, 0, 1, wings, 0); cx.drawImage(off, 0, 0);
  for (const c of World.crit) { const key = speciesKey(c), s = sprite(key, speed && (c.age >> 3) & 1, c.dir < 0), x = c.x - (s.width >> 1), y = c.y - s.height + 1 - (World.flies(c) && (c.age >> 4) & 1);
    cx.globalAlpha = c.sp === 'boo' ? .7 : 1; if (c.hurt && c.hurt & 2) cx.globalAlpha = .4; cx.drawImage(s, x, y); cx.globalAlpha = 1;
    if (c === watched) { cx.fillStyle = '#e5316b'; cx.fillRect(c.x - 1, y - 4, 3, 1); cx.fillRect(c.x, y - 3, 1, 1); } }
  if (wings) { const g = wings; for (const [sx, axis] of [[0, g], [W - g, g + W]]) { cx.setTransform(-1, 0, 0, 1, 2 * axis, 0); cx.drawImage(cv, g + sx, 0, g, H, g + sx, 0, g, H); }
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = 'rgba(45,22,38,.45)'; cx.fillRect(0, 0, g, H); cx.fillRect(g + W, 0, g, H); }
}
// Small still pictures for buttons and the journal.
function swatch(t, w = 13, h = 8, hidden) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), e = EL[t]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { x.fillStyle = hidden ? ((i + j) & 1 ? '#cdbc98' : '#d8c8a4') : e.cols[(i * 7 + j * 13 + (i * j) % 5) % e.cols.length]; x.fillRect(i, j, 1, 1); } return c; }
function portrait(k, hidden) { const s = sprite(k, 0, false), n = Math.max(s.width, s.height) + 2, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.drawImage(s, (n - s.width) >> 1, (n - s.height) >> 1); if (hidden) { x.globalCompositeOperation = 'source-in'; x.fillStyle = '#cdbc98'; x.fillRect(0, 0, n, n); } return c; }
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// ---------- sound ----------
let ac; const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
function note(n, len = .5, type = 'triangle', vol = .07, when = 0) { if (!sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {}); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when; o.type = type; o.frequency.value = 220 * 2 ** (n / 12); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); } catch {} }

// ---------- messages ----------
const queue = []; let busy = 0;
function say(m) { if (queue.length < 6 || m.pic) queue.push(m); if (!busy) next(); }
function next() { const m = queue.shift(), t = $('toast'); if (!m) { t.hidden = true; busy = 0; return; }
  t.replaceChildren(...(m.pic ? [m.pic] : []), el('div', {}, ...(m.tag ? [el('small', {textContent:m.tag})] : []), ...(m.title ? [el('b', {textContent:m.title})] : []), el('span', {textContent:m.text}))); t.hidden = true; void t.offsetWidth; t.hidden = false;
  busy = setTimeout(next, m.long || (queue.length > 2 ? 1500 : 3400)); }
const total = () => $('count').textContent = World.found.reduce((a, b) => a + b, 0) + World.species.size;
World.ev.found = t => { if (!ready) return; total(); palette(); say({pic:swatch(t, 8, 8), tag:'New substance', title:EL[t].name, text:EL[t].desc}); [0, 2, 4].forEach((n, i) => note(SCALE[n + t % 4], .5, 'triangle', .07, i * .09)); };
World.ev.species = k => { if (!ready) return; total(); const s = speciesInfo(k); say({pic:portrait(k), tag:'New creature', title:s.name, text:s.desc}); [0, 3, 5, 7].forEach((n, i) => note(SCALE[n], .6, 'square', .03, i * .11)); };
World.ev.note = text => { if (ready) say({text}); };
World.ev.boom = () => note(-24, .5, 'sawtooth', .1);
World.ev.sing = x => note(12 + SCALE[(x * 9.9) | 0], 1.6, 'sine', .06);

// ---------- hints ----------
let lastHint = null;
function hint() {
  const f = World.found, opts = [];
  for (const r of RECIPES) { if (!f[r.a] || !f[r.b]) continue; for (const o of [r.c, r.d]) { if (typeof o === 'string' ? !World.species.has(o.slice(1)) : o > 0 && !f[o]) opts.push({key:o, riddle:typeof o === 'string' ? SPECIAL[o.slice(1)].how : EL[o].riddle, plain:`Try ${EL[r.a].name.toLowerCase()} with ${EL[r.b].name.toLowerCase()}.`}); } }
  for (const [k, from] of Object.entries(NATURAL)) if (from.length && !f[ID[k]] && from.every(q => f[ID[q]])) opts.push({key:ID[k], riddle:EL[ID[k]].riddle, plain:EL[ID[k]].riddle});
  if (!opts.length) return World.crit.length ? {text:'Nothing obvious left to mix. Feed your creatures something they have never tried.'} : {text:'Nothing obvious left to mix. The creatures page in the journal still has gaps.'};
  return {opts};
}
$('b-hint').onclick = () => {
  let h = hint(); if (h.opts) { const again = lastHint && h.opts.find(o => o.key === lastHint); if (again) { lastHint = null; h = {text:again.plain}; }
    else { const mud = h.opts.find(o => o.key === ID.mud), life = h.opts.find(o => o.key === ID.ooze || o.key === '*blip'), o = mud || (life && Math.random() < .6 ? life : h.opts[Math.random() * h.opts.length | 0]); lastHint = o.key; h = {text:o.riddle + (o.riddle === o.plain ? '' : ' Tap Hint again for the plain answer.')}; } }
  clearTimeout(busy); queue.length = 0; busy = 1; queue.push({title:'A hint', text:h.text, long:5200}); next();
};
World.ev.whisper = c => { const h = hint(); if (!ready) return; const o = h.opts && h.opts[Math.random() * h.opts.length | 0]; if (o) say({pic:portrait(speciesKey(c)), title:speciesInfo(speciesKey(c)).name + ' whispers', text:o.plain, long:4500}); };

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
  $('speedicon').setAttribute('d', speed === 0 ? 'M2 1h3v10H2zM7 1h3v10H7z' : speed === 1 ? 'M3 1h2v1h2v1h2v1h1v4H9v1H7v1H5v1H3z' : 'M0 1h2v2h2v2h2V1h2v2h2v2h2v2h-2v2H8v2H6V7H4v2H2v2H0z'); if (tool !== 'look') closeCard(); }
const undo = []; const keep = () => { undo.push(World.snap()); if (undo.length > 10) undo.shift(); };
for (const k of ['look', 'erase']) $('t-' + k).onclick = () => { tool = tool === k ? 'pour' : k; tools(); mark(); };
$('t-size').onclick = () => { size = {1:3, 3:6, 6:10, 10:16, 16:1}[size]; tools(); };
$('t-shake').onclick = () => { keep(); World.shake(); note(-12, .2, 'sawtooth', .04); };
$('t-undo').onclick = () => { const s = undo.pop(); if (!s) return say({text:'Nothing to undo.'}); if (s.w) { World.load(s.w); setup(); home(); } else World.restore(s); closeCard(); };
$('t-speed').onclick = () => { speed = {1:3, 3:0, 0:1}[speed]; tools(); };

// ---------- looking ----------
let watched = null;
function closeCard() { watched = null; $('card').hidden = true; }
function look(x, y) {
  let best = 9, who = null; for (const c of World.crit) { const d = Math.hypot(c.x - x, c.y - 3 - y); if (d < best) { best = d; who = c; } }
  watched = who; if (who) return cardFor(who); const t = x >= 0 && y >= 0 && x < World.W && y < World.H && World.T[y * World.W + x]; if (!t) return closeCard(); show(swatch(t, 8, 8), EL[t].name, EL[t].desc + (EL[t].opt.food ? ` Counts as ${EL[t].opt.food} food.` : ''));
}
function show(pic, name, text, extra) { $('card').replaceChildren(el('div', {className:'top'}, pic, el('div', {}, el('b', {textContent:name}), el('p', {textContent:text})), el('button', {className:'x', textContent:'Close', onclick:closeCard})), ...(extra ? [extra] : [])); $('card').hidden = false; }
const bars = eat => { const list = Object.entries(eat).sort((a, b) => b[1] - a[1]).slice(0, 4), max = Math.max(1, ...list.map(e => e[1])); return el('div', {className:'diet'}, ...list.map(([k, v]) => { const i = el('i'); i.style.cssText = `width:${v / max * 100}%;background:${FL[k].c[0]};box-shadow:inset 0 0 0 2px ${FL[k].c[1]}`; return el('div', {}, k, i); })); };
function cardFor(c) { const k = speciesKey(c), s = speciesInfo(k), mood = c.en < 30 ? 'Starving.' : c.en < 65 ? 'Peckish.' : 'Well fed.';
  const grow = c.sp && c.sp !== 'blip' ? 'One of a kind, so it will not evolve.' : c.stage === 0 ? `${Math.max(0, 8 - c.n)} more bites until it grows.` : c.stage === 1 ? `${Math.max(0, 26 - c.n)} more bites until adulthood.` : c.stage === 2 ? `${Math.max(0, 90 - c.n)} more bites until it becomes an elder.` : 'Fully grown, and rather wise.';
  show(portrait(k), s.name, `${s.desc} ${mood} ${grow}`, Object.keys(c.eat).length ? bars(c.eat) : null); }
setInterval(() => { if (watched) World.crit.includes(watched) ? cardFor(watched) : closeCard(); }, 700);

// ---------- touch ----------
// One finger pours. Two fingers pinch and move the view, and take back whatever the first one just spilled.
const pts = new Map(), stage = $('stage'); let pinch = null, busyHands = false, began = 0;
const spot = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const cell = p => [Math.floor((p[0] - view.l) / cam.z), Math.floor((p[1] - view.t) / cam.z)];
const grip = () => { const [a, b] = [...pts.values()].map(s => s.at); return {x:(a[0] + b[0]) / 2, y:(a[1] + b[1]) / 2, d:Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1]))}; };
function startPinch() { const g = grip(); pinch = {d:g.d, z:cam.z, wx:(g.x - view.l) / cam.z, wy:(g.y - view.t) / cam.z}; }
stage.onpointerdown = e => {
  if (e.target.closest('#card, #zoom') || pts.size >= 2) return; e.preventDefault(); if (document.body.classList.contains('open') && getComputedStyle($('drawer')).position === 'fixed') return drawer(false); const at = spot(e); try { stage.setPointerCapture(e.pointerId); } catch {}
  const pan = tool === 'look' || e.button > 0; pts.set(e.pointerId, {at, from:at, q:cell(at), pan, moved:false});
  if (pts.size === 2) { const first = [...pts.values()][0]; if (!busyHands && !first.pan && performance.now() - began < 350) { const s = undo.pop(); if (s) World.restore(s); } busyHands = true; startPinch(); return; }
  busyHands = pan; if (!pan) { keep(); began = performance.now(); dab(); }
};
stage.onpointermove = e => {
  const s = pts.get(e.pointerId); if (!s) return; const was = s.at; s.at = spot(e);
  if (pinch) { const g = grip(); zoomTo(pinch.z * g.d / pinch.d, g.x, g.y, pinch.wx, pinch.wy); return; }
  if (s.pan) { if (!s.moved && Math.hypot(s.at[0] - s.from[0], s.at[1] - s.from[1]) < 8) { s.at = was; return; } s.moved = true; cam.x -= (s.at[0] - was[0]) / cam.z; cam.y -= (s.at[1] - was[1]) / cam.z; place(); return; }
  if (!busyHands) { const q = cell(s.at); stroke(s.q, q); s.q = q; }
};
function lift(e) { const s = pts.get(e.pointerId); if (!s) return; pts.delete(e.pointerId);
  if (pinch) { pinch = null; for (const o of pts.values()) { o.pan = tool === 'look'; o.moved = true; } } // the finger left behind must not start pouring
  else if (tool === 'look' && s.pan && !s.moved && e.type === 'pointerup' && e.button === 0) look(...cell(s.at));
  if (!pts.size) busyHands = false; }
stage.onpointerup = stage.onpointercancel = lift; stage.oncontextmenu = e => e.preventDefault();
stage.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1))) * (e.ctrlKey ? .01 : .004)), ...spot(e)); }, {passive:false});
$('z-in').onclick = () => zoomBy(1.5); $('z-out').onclick = () => zoomBy(1 / 1.5);
const put = (x, y) => World.paint(x, y, size - (size > 1 ? 1 : 0), tool === 'erase' ? 0 : sel);
function stroke(a, b) { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1, size * .7))); for (let i = 1; i <= n; i++) put(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n)); }
function dab() { if (busyHands) return; for (const s of pts.values()) put(...s.q); }

// ---------- journal ----------
let tab = 'sub', pick = null;
function journal() {
  $('j-sub').setAttribute('aria-pressed', tab === 'sub'); $('j-cre').setAttribute('aria-pressed', tab === 'cre');
  const box = $('jbody'), top = box.scrollTop, out = [], f = World.found;
  const tile = (known, pic, name, key) => { const b = el('button', {className:known ? '' : 'no', onclick() { pick = key; journal(); }}, pic, el('span', {textContent:known ? name : 'Unknown'})); b.setAttribute('aria-pressed', pick === key); return b; };
  if (tab === 'sub') {
    const t = ID[pick] || sel, e = EL[t], d = el('div', {className:'detail'}); pick = e.key;
    if (f[t]) { const made = RECIPES.filter(r => World.seen.has(r.i) && (r.c === t || r.d === t)), does = RECIPES.filter(r => World.seen.has(r.i) && (r.a === t || r.b === t)); const out1 = o => typeof o === 'string' ? speciesInfo(o.slice(1)).name : o > 0 ? EL[o].name : null; const eq = r => `${EL[r.a].name} + ${EL[r.b].name} → ${[...new Set([out1(r.c), out1(r.d)].filter(Boolean))].join(', ') || 'nothing'}`;
      const lines = [...new Set([...made, ...does].map(eq))];
      d.append(swatch(t, 9, 9), el('div', {}, el('b', {className:'n', textContent:e.name}), el('p', {textContent:e.desc + (e.opt.food ? ` Counts as ${e.opt.food} food.` : '')}), ...lines.slice(0, 5).map(l => el('p', {textContent:l})), ...(lines.length > 5 ? [el('p', {textContent:`and ${lines.length - 5} more reactions seen`})] : []))); }
    else d.append(swatch(t, 9, 9, true), el('div', {}, el('b', {className:'n', textContent:'Not found yet'}), el('p', {textContent:e.riddle})));
    out.push(d);
    for (const [g, n] of Object.entries(NAMES)) { const list = EL.filter(e => e.group === g); out.push(el('h3', {textContent:`${n}: ${list.filter(e => f[e.id]).length} of ${list.length}`}), el('div', {className:'grid'}, ...list.map(e => tile(f[e.id], swatch(e.id, 13, 8, !f[e.id]), e.name, e.key)))); }
  } else {
    if (!ALLSPECIES.includes(pick)) pick = [...World.species].pop() || 'blip'; const has = World.species.has(pick), s = speciesInfo(pick);
    out.push(el('div', {className:'detail'}, portrait(pick, !has), el('div', {}, el('b', {className:'n', textContent:has ? s.name : 'Not met yet'}), el('p', {textContent:has ? s.desc : s.how}), ...(has ? [el('p', {textContent:s.how})] : []))));
    out.push(el('h3', {textContent:'What feeds what'}), el('div', {className:'food'}, ...FLAVOURS.map(k => { const i = el('i'); i.style.background = FL[k].c[0]; const l = EL.filter(e => e.opt.food === k), kn = l.filter(e => f[e.id]).map(e => e.name); return el('div', {}, i, el('b', {textContent:k}), el('span', {textContent:kn.length ? kn.join(', ') + (kn.length < l.length ? `, and ${l.length - kn.length} not found` : '') : 'nothing found yet'})); })));
    const sect = (n, list) => out.push(el('h3', {textContent:`${n}: ${list.filter(k => World.species.has(k)).length} of ${list.length}`}), el('div', {className:'grid cr'}, ...list.map(k => tile(World.species.has(k), portrait(k, !World.species.has(k)), speciesInfo(k).name, k))));
    sect('Beginnings', ALLSPECIES.filter(k => k === 'blip' || k[0] === 'y' && k[1] === '-')); sect('One of a kind', Object.keys(SPECIAL).filter(k => k !== 'blip')); sect('Elders', ALLSPECIES.filter(k => k.startsWith('e-')));
    for (const a of FLAVOURS) sect(FL[a].noun + 's', ALLSPECIES.filter(k => k.startsWith(`a-${a}-`)));
  }
  box.replaceChildren(...out); box.scrollTop = top;
}
$('b-journal').onclick = () => { pick = null; journal(); $('jbody').scrollTop = 0; $('journal').showModal(); };
$('j-sub').onclick = () => { tab = 'sub'; pick = null; journal(); $('jbody').scrollTop = 0; }; $('j-cre').onclick = () => { tab = 'cre'; pick = null; journal(); $('jbody').scrollTop = 0; };
$('b-menu').onclick = () => $('menu').showModal();
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.onclick = e => { if (e.target === d) d.close(); });
$('lands').onclick = e => { const k = e.target.dataset.land; if (!k) return; undo.push({w:World.save()}); fresh(k); closeCard(); $('menu').close(); palette(); };
const settings = () => { $('m-sound').textContent = sound ? 'Sound on' : 'Sound off'; $('m-sound').setAttribute('aria-pressed', sound); $('m-all').setAttribute('aria-pressed', unlocked); };
$('m-sound').onclick = () => { sound = !sound; settings(); note(12); }; $('m-all').onclick = () => { unlocked = !unlocked; settings(); palette(); };

// Full screen helps most on a phone turned sideways. iPhones do not offer it, so the button hides there.
$('m-full').hidden = !document.fullscreenEnabled;
$('m-full').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); $('menu').close(); } catch { $('m-full').hidden = true; } };
document.addEventListener('fullscreenchange', () => $('m-full').setAttribute('aria-pressed', !!document.fullscreenElement));

// ---------- world, saving, main loop ----------
// The world is 2.2 screens wide and 1.5 tall at the starting zoom.
function dims() { const r = $('stage').getBoundingClientRect(), ar = Math.max(.5, Math.min(1.7, r.width / r.height || .66)), h = Math.sqrt(22000 / ar); return [Math.round(h * ar * 2.2), Math.round(h * 1.5)]; }
function fresh(kind) { World.init(...dims()); World.landscape(kind); setup(); home(); }
const state = () => ({world:World.save(), found:EL.filter(e => e.id && World.found[e.id]).map(e => e.key), seen:RECIPES.filter(r => World.seen.has(r.i)).map(r => EL[r.a].key + '+' + EL[r.b].key), species:[...World.species], unlocked, sound, size, sel:EL[sel].key, recent:recent.map(t => EL[t].key), clock, cam:{...cam}});
function save() { if (ready) try { localStorage.setItem(KEY, JSON.stringify(state())); } catch {} }
function start(d) {
  if (!d || !d.world) try { d = JSON.parse(localStorage.getItem(KEY)); } catch { d = null; }
  STARTERS.forEach(t => World.found[t] = 1); let ok = false;
  if (d && d.world) try { World.load(d.world); const grown = World.W * World.H < 45000; if (grown) World.expand(...dims()); d.found.forEach(k => { if (ID[k]) World.found[ID[k]] = 1; }); const names = new Set(d.seen); RECIPES.forEach(r => { if (names.has(EL[r.a].key + '+' + EL[r.b].key)) World.seen.add(r.i); }); d.species.forEach(k => ALLSPECIES.includes(k) && World.species.add(k)); unlocked = !!d.unlocked; sound = d.sound !== false; size = [1, 3, 6, 10, 16].includes(d.size) ? d.size : 3; sel = ID[d.sel] || ID.water; if (Array.isArray(d.recent) && d.recent.length === 4 && d.recent.every(k => ID[k])) recent = d.recent.map(k => ID[k]); if (!recent.includes(sel)) recent = [sel, ...recent.slice(0, 3)]; clock = d.clock || 0; setup(); home(); if (!grown && d.cam && [d.cam.x, d.cam.y, d.cam.z].every(Number.isFinite)) { Object.assign(cam, d.cam); place(); } ok = true; } catch (e) { console.warn('Could not load the saved world', e); }
  if (!ok) fresh('valley');
  ready = true; palette(); tools(); settings(); total(); new ResizeObserver(fit).observe($('stage'));
  if (!ok) say({title:'Start with mud', text:'Pour water on the soil. Then put a spark in the mud, and see who wakes up.', long:7000});
  setInterval(save, 8000); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => document.hidden && save()); window.claude?.hot?.snapshot(state);
  let last = performance.now(), acc = 0;
  requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); acc = Math.min(50, acc + now - last); last = now; let any = false;
    while (acc >= 16.5) { acc -= 16.5; any = true; dab(); const t = performance.now(); for (let n = 0; n < speed; n++) { if (n && performance.now() - t > 11) break; World.step(); } if (speed) clock += speed; }
    if (any && !$('journal').open) draw(); });
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
