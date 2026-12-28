// node oddsoup/test.cjs [rules|r0|r1|r2|r3|life|time|eco]  (no argument runs everything; the parts are independent, so run them side by side) : every substance is reachable, every recipe fires, creatures evolve as designed.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = ['elements', 'creatures', 'sim'].map(f => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8')).join('\n');
vm.runInThisContext(src + '\nObject.assign(globalThis,{World,EL,ID,RECIPES,STARTERS,NATURAL,SPECIAL,ALLSPECIES,spritePixels,speciesInfo,speciesKey,FLAVOURS,N});');
const part = process.argv[2], want = p => !part || part === p;
let bad = 0; const fail = m => { bad++; console.log('FAIL', m); };
if (want('rules')) {
// 1. reachability
const have = new Set(STARTERS), born = new Set(); let grew = true;
while (grew) { grew = false; const add = k => { if (typeof k === 'string') born.add(k.slice(1)); else if (k > 0 && !have.has(k)) { have.add(k); grew = true; } };
  for (const r of RECIPES) if (have.has(r.a) && have.has(r.b)) { add(r.c); add(r.d); }
  for (const [k, from] of Object.entries(NATURAL)) if (from.every(f => have.has(ID[f]))) add(ID[k]); }
EL.slice(1).forEach(e => have.has(e.id) || fail('unreachable ' + e.key));
Object.keys(SPECIAL).forEach(k => k === 'boo' || born.has(k) || fail('no birth recipe ' + k));
const foods = new Set(EL.map(e => e.opt.food)); FLAVOURS.forEach(f => foods.has(f) || fail('no food for ' + f));
}
// 2. every recipe fires in a sealed box
for (const r of RECIPES) { if (!want('r' + r.i % 4)) continue; let ok = false;
  for (let tries = 0; tries < 12 && !ok; tries++) { World.init(20, 20); World.seen.clear();
    for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) { const edge = x === 5 || y === 5 || x === 14 || y === 14; World.set(y * 20 + x, edge ? ID.diamond : (x + y) & 1 ? r.a : r.b); }
    for (let t = 0; t < 4000 && !ok; t++) { World.step(); ok = World.seen.has(r.i); } }
  if (!ok) fail('never fires: ' + EL[r.a].key + '+' + EL[r.b].key); }
// 3. evolution
if (want('rules')) {
for (const a of FLAVOURS) for (const b of FLAVOURS) { World.init(30, 30); const c = World.birth('blip', 10, 10); for (let i = 0; i < 17; i++) World.eatFlavour(c, a); for (let i = 0; i < 9; i++) World.eatFlavour(c, b); if (speciesKey(c) !== `a-${a}-${b}`) fail('evolved wrongly ' + a + b + ' ' + speciesKey(c)); }
for (const k of ALLSPECIES) { assert(speciesInfo(k).name); assert(spritePixels(k, 0).length && spritePixels(k, 1).length); }
}
// 4. landscapes hold still, natural story works, saves round-trip
if (want('life')) {
World.init(150, 220); World.landscape('valley'); World.found.fill(0); STARTERS.forEach(i => World.found[i] = 1);
for (let i = 0; i < 3000; i++) World.step();
console.log('valley untouched for 50s makes:', EL.filter(e => e.id && World.found[e.id] && !STARTERS.includes(e.id)).map(e => e.key).join(' ') || 'nothing');
for (let i = 0; i < 500; i++) { if (i < 60) World.paint(40, 120, 5, ID.water); if (i > 200 && i < 300) World.paint(40, 145, 5, ID.spark); if (i > 300 && i < 340) World.paint(40, 120, 4, ID.water); World.step(); }
const t0 = Date.now(); let ms = 0;
for (let m = 1; m <= 5; m++) { for (let i = 0; i < 3600; i++) World.step(); const cnt = {}; World.T.forEach(t => cnt[EL[t].key] = (cnt[EL[t].key] || 0) + 1);
  console.log(`+${m}min creatures ${World.crit.map(c => speciesInfo(speciesKey(c)).name).join(', ')}\n   ${Object.entries(cnt).map(e => e.join(':')).join(' ')}`); }
console.log('ms per tick', ((Date.now() - t0) / 18000).toFixed(3));
{ const keep = World.save(), w0 = World.W, h0 = World.H, old = World.T.slice(); World.expand(330, 330); assert.strictEqual(World.W * World.H, 330 * 330); const ox = (330 - w0) >> 1; for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) assert.strictEqual(World.T[(y + 330 - h0) * 330 + x + ox], old[y * w0 + x]); World.load(keep); }
const s = World.save(), before = World.T.slice(); World.load(JSON.parse(JSON.stringify(s))); assert.deepStrictEqual(World.T, before); console.log('save bytes', JSON.stringify(s).length);
}
// 5. a fed blip really grows up in the world
if (want('time')) for (const [food, fl] of [['algae','leaf'],['pepper','fire'],['zapfruit','volt'],['snow','water'],['honey','sweet']]) { World.init(80, 80); for (let y = 60; y < 80; y++) for (let x = 0; x < 80; x++) World.set(y * 80 + x, ID.rock);
  for (let k = 0; k < 3; k++) World.birth('blip', 20 + 20 * k, 58); const got = new Set(); World.ev.species = k => got.add(k); for (let i = 0; i < 5400; i++) { if (i % 90 === 0) World.paint(10 + Math.random() * 60 | 0, 50, 2, ID[food]); World.step(); }
  console.log(food, [...got].map(k => speciesInfo(k).name).join(', ')); if (![...got].some(k => k.startsWith('a-' + fl))) fail('no adult from ' + food); }
// 6. left alone with a meadow, creatures last a while and never swamp the world; burning one never removes a bystander
if (want('eco')) { World.init(120, 180); World.landscape('valley'); for (let x = 8; x < 60; x += 9) World.paint(x, 100, 2, ID.seed, true); for (let i = 0; i < 1800; i++) World.step();
  for (let k = 0; k < 5; k++) World.birth('blip', 15 + 9 * k, 100); const seenK = new Set(); World.ev.species = k => seenK.add(k); const pop = [];
  for (let i = 0; i < 21600; i++) { World.step(); if (i % 3600 === 3599) pop.push(World.crit.length); }
  console.log('population by minute', pop.join(' '), '| species', seenK.size, '| filled', (World.T.filter(Boolean).length / World.T.length).toFixed(2)); if (!pop[1]) fail('everyone starved within two minutes'); if (Math.max(...pop) > 60) fail('overpopulated');
  for (let n = 0; n < 40; n++) { World.init(30, 30); const a = World.birth('blip', 5, 20), b = World.birth('blip', 22, 20); a.en = -1; a.burnt = true; World.step(); if (!World.crit.includes(b) || World.crit.includes(a)) fail('wrong creature removed'); } }
console.log(`${part || 'all'}: ${EL.length - 1} substances, ${RECIPES.length} reactions, ${ALLSPECIES.length} creatures, ${bad} failures`); process.exit(bad ? 1 : 0);
