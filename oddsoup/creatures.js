// Oddsoup: what creatures are made of. The main creature is assembled from parts, one per life stage,
// each chosen from ten flavours. Small life (insects, fish, birds) is a fixed cast that never evolves.
const FL = {
 leaf:{c:['#6fbf4a','#3f8a34','#c4ec8a'],young:'Sproutlet',noun:'Grumbletortle',adj:'Ferny',make:'seed',title:'Gardener of Everything'},
 stone:{c:['#a79db0','#6f667c','#dcd5e2'],young:'Gritlet',noun:'Boulderkin',adj:'Pebbled',make:'clay',title:'the Mountainwright'},
 fire:{c:['#ff7a30','#c23a18','#ffd15a'],young:'Emberling',noun:'Cindernewt',adj:'Smouldering',make:'ash',title:'Keeper of the Furnace'},
 water:{c:['#48b4e8','#2272b8','#c0f0ff'],young:'Droplet',noun:'Puddlefin',adj:'Dripping',make:'water',title:'Bringer of Tides'},
 sweet:{c:['#ffc23a','#a8641e','#fff0a8'],young:'Syruplet',noun:'Bumblebear',adj:'Sugared',make:'honey',title:'Host of the Long Party'},
 meat:{c:['#d65a63','#8f2f42','#ffc2b8'],young:'Nipper',noun:'Gnashling',adj:'Bristly',make:'bone',title:'Ruler of the Chase'},
 star:{c:['#b678f0','#6d38b8','#ffc8fb'],young:'Twinklet',noun:'Hoverwump',adj:'Starlit',make:'stardust',title:'Herder of Stars'},
 volt:{c:['#ffe63d','#2f8fc8','#ffffff'],young:'Fizzlet',noun:'Zapwhisk',adj:'Crackling',make:'spark',title:'the Stormwright'},
 toxic:{c:['#a4d42c','#5d7f18','#ecff9a'],young:'Burplet',noun:'Gurgletoad',adj:'Bilious',make:'slime',title:'Brewer of Swamps'},
 dream:{c:['#f08ac8','#6a5ad0','#fff2fa'],young:'Nodlet',noun:'Shroomancer',adj:'Dreaming',make:'spore',title:'Dreamer of Worlds'},
};
// What each substance says about the player who pours it. Edible ones fall back to their food flavour.
const AFFINITY = {water:'water',sand:'sweet',soil:'leaf',rock:'stone',lava:'fire',ice:'dream',salt:'meat',metal:'volt',spark:'volt',stardust:'star',mud:'toxic',clay:'stone',brick:'fire',obsidian:'fire',glass:'dream',mirror:'dream',ash:'fire',diamond:'star',crystal:'star',cement:'stone',concrete:'stone',gunpowder:'fire',fossil:'meat',brine:'water',oil:'toxic',acid:'toxic',mercury:'volt',ink:'dream',steam:'water',cloud:'water',storm:'volt',smoke:'toxic',fire:'fire',oxygen:'leaf',grump:'toxic',plasma:'volt',rainbow:'dream',aurora:'star',wood:'leaf',sprout:'leaf',spore:'dream',ooze:'meat',confetti:'sweet',sing:'dream',eyeglass:'dream',void:'star',unwater:'water',timesand:'dream',sun:'fire'};
const affinity = t => AFFINITY[EL[t].key] || EL[t].opt.food || null;

const STAGES = ['Egg', 'Hatchling', 'Juvenile', 'Adolescent', 'Adult', 'Final form'];
const SLOTS = [null, null, 'limbs', 'head', 'back', 'power']; // the part gained on reaching each stage
const SLOTNAME = {body:'Born as', skin:'Markings', limbs:'Limbs', head:'Head', back:'Back', power:'Power'};
const PARTS = {
 limbs:{
  leaf:['Root legs','Four sturdy roots. Slow, and impossible to tip over.','walk'], stone:['Pillar legs','Leaves footprints in bedrock.','walk'], fire:['Ember claws','Strolls through lava as if it were a puddle.','walk'],
  water:['Paddles','Clumsy ashore, glorious in the water.','swim'], sweet:['Buzzing wings','Far too small for the job. They work anyway.','fly'], meat:['Runner legs','Dinner has never been so nervous.','run'],
  star:['No legs at all','Gravity has been informed.','float'], volt:['Spring legs','Goes everywhere by leaps.','hop'], toxic:['Tentacles','Climbs nearly anything, apologises to nothing.','climb'], dream:['Drifting tendrils','Moves the way thoughts do.','float']},
 head:{
  leaf:['Living antlers','They come into leaf when it is happy.','Antlered'], stone:['Curled horns','Good for thinking, better for headbutts.','Horned'], fire:['Flame mane','Warm to stand near. Not too near.','Flame-maned'],
  water:['Fin crest','Rises when it hears waves.','Crested'], sweet:['Feelers','Can smell a flower through a mountain.','Feelered'], meat:['Fangs and ears','Hears everything. Forgives nothing.','Fanged'],
  star:['Halo and third eye','The third eye looks at next week.','Haloed'], volt:['Lightning rod','Picks up storms and foreign radio.','Charged'], toxic:['Bulb stalks','They blink separately.','Bulb-eyed'], dream:['Mushroom cap','Thoughts grow under it, in the dark.','Capped']},
 back:{
  leaf:['Garden back','Small things already live there.','carrying a garden'], stone:['Crystal plates','They hum when the ground moves.','plated in crystal'], fire:['Burning tail','A torch that wags.','with a burning tail'],
  water:['Ribbon tail','Swims even when it is standing still.','with a ribbon tail'], sweet:['Honeycomb hump','Always has a snack about its person.','with a honeycomb hump'], meat:['Spiked tail','A very firm full stop.','with a spiked tail'],
  star:['Nebula wings','There are stars in there. Actual ones.','with nebula wings'], volt:['Coil tail','Wags at fifty hertz.','with a coiled tail'], toxic:['Bubbling sacs','Best not to ask what is brewing.','with bubbling sacs'], dream:['Moth wings','The eyes on them are asleep.','with moth wings']},
 power:{
  leaf:['Green thumb','Plants gardens wherever it goes.'], stone:['World builder','Raises arches, crystals and statues.'], fire:['Fire giver','Builds volcanoes, for fun.'], water:['Tide caller','Digs ponds, plants reefs, calls the rain.'], sweet:['Feast maker','Lays out dinner for everyone.'],
  meat:['Wild hunt','Leaves monuments of bone.'], star:['Star caller','Makes it rain stardust, and experiments.'], volt:['Storm maker','Throws lightning at anything muddy.'], toxic:['Swamp brewer','Mixes things that should not be mixed.'], dream:['World dreamer','Whatever it dreams tends to happen.']},
};
// Rare beginnings. Making one of these before anything has hatched starts a different kind of creature.
const SPECIAL = {
 zorp:{name:'Zorp',fl:'star',c:['#66e08a','#7a2f9a','#f0ffb0'],desc:'Alien life. It is taking notes about you, and they are mostly flattering.'},
 calf:{name:'Mooncalf',fl:'sweet',c:['#f4f0dc','#5a6a9a','#ffb6c8'],desc:'Moos at a frequency only the tide can hear.'},
 rebooto:{name:'Rebootosaurus',fl:'meat',c:['#5fae6a','#2f6e4a','#f4e6b0'],desc:'Sixty-six million years late and furious about it.'},
 golem:{name:'Dream golem',fl:'stone',c:['#c98258','#8a4f35','#e8c0a0'],desc:'Clay that dreamed it was a person, and would not wake up.'},
 snail:{name:'Clockwork snail',fl:'volt',c:['#d9a441','#7a5222','#fff0b0'],desc:'Never in a hurry. Always exactly on time.'},
};
const baseFlavour = body => SPECIAL[body] ? SPECIAL[body].fl : body;
const bodyColours = body => (SPECIAL[body] || FL[body]).c;
const flavoursOf = b => [baseFlavour(b.body), b.skin, b.limbs, b.head, b.back, b.power].filter(Boolean);
function speciesName(b) {
  if (b.stage === 0) return 'A warm egg';
  const sp = SPECIAL[b.body], base = sp ? sp.name : b.stage === 1 ? FL[b.body].young : FL[b.body].noun;
  return [b.head ? PARTS.head[b.head][2] : '', FL[b.skin].adj.toLowerCase(), base].filter(Boolean).join(' ').replace(/^./, c => c.toUpperCase());
}
const fullTitle = b => b.stage === 5 ? `${b.name}, ${FL[b.power].title}` : b.name;
function inventName() { const p = a => a[Math.random() * a.length | 0]; return p(['Mo','Bi','Zu','Pip','Og','Wub','Lu','Tam','Fen','Qui','Dob','Nim','Hu','Bram','Sno','Vee']) + p(['bo','ble','ka','rry','min','dle','zo','lo','wick','pin','sy','mp','ggle','tu','nk','la']); }

// ---------- drawing the main creature ----------
const PLAN = {
 leaf:{rx:.5,ry:.34,hx:.58,hy:-.04,hr:.2,shell:1}, stone:{rx:.42,ry:.4,hx:.32,hy:-.42,hr:.26,n:4}, fire:{rx:.58,ry:.21,hx:.62,hy:-.18,hr:.21,tail:1}, water:{rx:.52,ry:.29,hx:.42,hy:-.06,hr:.26,tail:2},
 sweet:{rx:.42,ry:.4,hx:.36,hy:-.3,hr:.28}, meat:{rx:.46,ry:.25,hx:.52,hy:-.34,hr:.22,snout:1,tail:1}, star:{rx:.44,ry:.35,hx:.12,hy:-.06,hr:.28,eyes:1}, volt:{rx:.24,ry:.42,hx:.12,hy:-.56,hr:.25},
 toxic:{rx:.52,ry:.32,hx:.24,hy:-.3,hr:.31,n:2.6,wide:1}, dream:{rx:.3,ry:.36,hx:.06,hy:-.48,hr:.34},
 rebooto:{rx:.42,ry:.3,hx:.56,hy:-.68,hr:.24,neck:1,snout:1,tail:1}, golem:{rx:.4,ry:.42,hx:.1,hy:-.6,hr:.25,n:5}, snail:{rx:.56,ry:.17,hx:.62,hy:-.36,hr:.17,neck:1,coil:1}, zorp:{rx:.28,ry:.3,hx:.08,hy:-.52,hr:.36,eyes:3}, calf:{rx:.5,ry:.32,hx:.54,hy:-.32,hr:.24,snout:1},
};
const rgb = h => [1, 3, 5].map(n => parseInt(h.slice(n, n + 2), 16)), hexOf = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const blend = (a, b, k) => { const p = rgb(a), q = rgb(b); return hexOf(p.map((v, i) => v + (q[i] - v) * k)); };
// look: {body, skin, limbs, head, back, power, stage, size, tint}. frame 0..3. Returns {rows, fx, fy}: rows of colours and where the feet are.
function beastPixels(look, frame = 0, shape = 'body', blink = false) {
  const s = look.size, W = Math.ceil(s * 3.2) + 8, H = Math.ceil(s * 2.9) + 10, g = new Array(W * H).fill(null), soft = new Set(), ox = W >> 1, gy = H - 4;
  const put = (x, y, c, loose) => { x = Math.round(x); y = Math.round(y); if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return; const i = y * W + x; if (loose && g[i]) return; g[i] = c; if (loose) soft.add(i); else soft.delete(i); };
  const ell = (cx, cy, rx, ry, pal, n = 2, pat) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const u = (x - cx) / Math.max(.6, rx), v = (y - cy) / Math.max(.6, ry); if (Math.abs(u) ** n + Math.abs(v) ** n > 1.04) continue;
    const lit = -v * .8 - u * .35 + ((x + y) & 1 ? .09 : -.09); let c = lit > .52 ? pal[2] : lit < -.42 ? pal[1] : pal[0]; const p = pat && pat(u, v, x, y); if (p) c = lit < -.42 ? blend(p, '#000000', .3) : p; put(x, y, c); } };
  const line = (x0, y0, x1, y1, w, c, loose) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5)); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n, r = (typeof w === 'number' ? w : w[0] + (w[1] - w[0]) * k / n) / 2; for (let b = -Math.ceil(r); b <= r; b++) for (let a = -Math.ceil(r); a <= r; a++) if (a * a + b * b <= r * r + .3) put(x + a, y + b, c, loose); } };
  const poly = (pts, c) => { const ys = pts.map(p => p[1]); for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) { const xs = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if ((p[1] <= y) !== (q[1] <= y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }); xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x <= xs[k + 1]; x++) put(x, y, typeof c === 'function' ? c(x, y) : c); } };
  const big = s >= 11, sw = [0, 1, 0, -1][frame], fl = [0, .5, 1, .5][frame];
  let pal = [...bodyColours(look.body)]; if (look.tint) pal = pal.map((c, i) => blend(c, FL[look.tint].c[i], .22));
  const old = look.grey || 0; let A = look.skin === look.body ? [pal[2], pal[1], pal[2]] : FL[look.skin].c;
  if (old) { pal = pal.map(c => blend(c, '#d9d5e0', old * .13)); A = A.map(c => blend(c, '#e8e5ee', old * .13)); }
  const pattern = {leaf:(u, v, x, y) => Math.sin(x * 1.1) + Math.cos(y * 1.3 + x * .4) > 1.05, stone:(u, v, x, y) => (x * 7 + y * 13) % 11 === 0, fire:(u, v) => v > .15 && Math.abs(u) < .75 && v > .35 + Math.sin(u * 14) * .18, water:(u, v) => Math.abs(v - .1 - Math.sin(u * 5) * .22) < .15, sweet:(u, v, x) => ((x + 40) % Math.max(4, Math.round(s * .34))) < Math.max(2, s * .15), meat:(u, v) => v < -.25 && Math.abs(u) < .6, star:(u, v, x, y) => (x * 5 + y * 3) % 13 === 0 || (x * 5 + y * 3 + 5) % 17 === 0, volt:(u, v) => Math.abs(((u * 2.4 + 9) % 1) * 1.2 - .6 - v * .8) < .17, toxic:(u, v, x, y) => Math.hypot(((x + 60) % 6) - 2.5, ((y + (x / 6 | 0) * 2 + 60) % 6) - 2.5) < 1.7, dream:(u, v) => Math.abs(Math.hypot(u, v) * 3 % 1 - .5) < .17}[look.skin];
  const skin = (u, v, x, y) => pattern(u, v, x, y) ? A[0] : null;

  if (shape !== 'body') { // an egg, or the cocoon between stages
    const egg = shape === 'egg', r = egg ? s * .42 : s * .5, w = [0, .5, 0, -.5][frame], cy = gy - r * 1.2;
    ell(ox + w, cy, r, r * 1.25, egg ? [blend(pal[2], '#ffffff', .35), pal[0], '#ffffff'] : pal, 2, egg ? skin : (u, v, x, y) => (y + (x >> 1)) % 4 === 0 ? A[2] : null);
    if (!egg) for (let k = 0; k < 3; k++) line(ox - r, cy + (k - 1) * r * .7, ox + r, cy + (k - .6) * r * .7, 1, pal[1]);
  } else {
    const P = PLAN[look.body], mode = look.limbs ? PARTS.limbs[look.limbs][2] : '', hover = mode === 'float' || mode === 'fly', rx = P.rx * s, ry = P.ry * s, L = (look.limbs ? (hover ? .3 : {run:.42, hop:.34, swim:.12, climb:.2}[mode] || .27) : .1) * s;
    const bx = ox - s * .06, by = gy - L - ry - (hover ? fl * 1.2 : frame === 2 ? .6 : 0), hx = bx + P.hx * s, hy = by + P.hy * s, hr = P.hr * s, n = P.n || 2, tx = bx - rx * .85, bt = by - ry;
    // ---- behind the body
    const bk = look.back, B = bk && FL[bk].c;
    if (!bk || bk === 'leaf' || bk === 'stone' || bk === 'sweet' || bk === 'toxic' || bk === 'star' || bk === 'dream') { if (P.tail === 1) line(tx, by, tx - s * .34, by - s * .1 + sw, [Math.max(1.5, s * .16), 1], pal[0]); if (P.tail === 2) poly([[tx + 2, by], [tx - s * .3, by - s * .24 + sw], [tx - s * .2, by], [tx - s * .3, by + s * .24 + sw]], pal[1]); }
    if (bk === 'fire') { line(tx, by, tx - s * .42, by - s * .28, [s * .16, s * .09], pal[0]); for (let k = 0; k < 5; k++) { const a = tx - s * .44 + (k - 2) * s * .05; line(a, by - s * .28, a - s * .05 + sw * (k & 1 ? 1 : -1), by - s * (.42 + (k % 3) * .1 + fl * .06), [s * .1, 1], B[k % 3 === 0 ? 1 : k % 3 === 1 ? 0 : 2]); } }
    if (bk === 'water') { let px = tx, py = by; for (let k = 1; k <= 9; k++) { const qx = tx - s * .085 * k, qy = by - Math.sin(k * .75 + frame * 1.57) * s * .09 - k * .25; line(px, py, qx, qy, [s * (.24 - k * .012), s * .13], B[k & 1]); if (k > 5) line(qx, qy - s * .1, qx, qy + s * .1, 1, B[2]); px = qx; py = qy; } }
    if (bk === 'meat') { line(tx, by, tx - s * .3, by - s * .02 + sw, [s * .18, s * .12], pal[0]); line(tx - s * .3, by + sw, tx - s * .52, by - s * .2 + sw, [s * .12, s * .1], pal[0]); const ex = tx - s * .54, ey = by - s * .22 + sw; ell(ex, ey, s * .09, s * .09, B); for (const [a, b] of [[-1, 0], [0, -1], [-.7, -.7], [-.7, .7]]) line(ex, ey, ex + a * s * .19, ey + b * s * .19, 1, '#fff6e0'); }
    if (bk === 'volt') { for (let k = 0; k < 14; k++) { const q = k / 13; put(tx - q * s * .5, by - q * s * .16 + Math.sin(k * 1.7 + frame) * s * .1, B[k & 1 ? 0 : 1]); put(tx - q * s * .5, by - q * s * .16 + Math.sin(k * 1.7 + frame) * s * .1 + 1, B[1]); } const ex = tx - s * .56, ey = by - s * .18; line(ex, ey - s * .14, ex - s * .08, ey, 1.6, B[0]); line(ex - s * .08, ey, ex + s * .02, ey, 1.6, B[0]); line(ex + s * .02, ey, ex - s * .06, ey + s * .16, 1.6, B[0]); }
    if (bk === 'star' || bk === 'dream') { const up = s * (.5 + fl * .22), moth = bk === 'dream'; const wing = (dx, dim) => { const cx = bx - s * .1 + dx; const f = (x, y) => { const z = (x * 7 + y * 11) % 19; return z === 0 ? '#ffffff' : dim ? B[1] : z % 5 === 0 ? B[2] : (x + y) & 3 ? B[0] : blend(B[0], B[1], .5); }; poly([[cx, bt + ry * .5], [cx - s * .5, bt - up], [cx - s * .78, bt - up * .55], [cx - s * .62, bt + s * .08], [cx - s * .3, bt + ry * .7]], f); if (moth) { ell(cx - s * .48, bt - up * .42, s * .11, s * .11, ['#fff2b0', B[1], '#ffffff']); ell(cx - s * .48, bt - up * .42, s * .04, s * .04, ['#2a1430', '#2a1430', '#2a1430']); poly([[cx - s * .2, bt + ry * .6], [cx - s * .62, bt + s * .16], [cx - s * .5, bt + s * .42], [cx - s * .26, bt + ry]], f); } }; wing(s * .26, true); wing(0, false); }
    // ---- limbs
    const lm = look.limbs, C = lm && FL[lm].c, base = by + ry * .7, leg = (x, ph, far) => { const col = far ? pal[1] : pal[0], st = [0, 1, 0, -1][(frame + ph) & 3] * s * .08, lift = (frame + ph) % 4 === 1 ? s * .05 : 0, fx = x + st, fy = gy - lift;
      if (lm === 'leaf') { line(x, base, fx, fy - 1, [s * .15, s * .1], far ? C[1] : pal[1]); line(fx - s * .1, fy, fx + s * .12, fy, 1, C[far ? 1 : 0]); }
      else if (lm === 'stone') { line(x, base, fx, fy - s * .05, s * .21, far ? C[1] : C[0]); line(fx - s * .1, fy, fx + s * .12, fy, 1.4, C[1]); }
      else if (lm === 'fire') { line(x, base, x + s * .09, (base + fy) / 2, s * .12, col); line(x + s * .09, (base + fy) / 2, fx, fy, s * .1, C[far ? 1 : 0]); for (const d of [0, 1.4, 2.8]) put(fx + d + 1, fy, C[2]); }
      else if (lm === 'meat') { line(x, base - ry * .3, x - s * .07, (base + fy) / 2, [s * .16, s * .09], col); line(x - s * .07, (base + fy) / 2, fx + st, fy, s * .08, col); line(fx + st, fy, fx + st + s * .09, fy, 1, C[1]); }
      else if (lm === 'volt') { const m = (base + fy) / 2; line(x, base, x + s * .1, m - s * .05, 1.6, C[1]); line(x + s * .1, m - s * .05, x - s * .07, m + s * .06, 1.6, C[0]); line(x - s * .07, m + s * .06, fx, fy, 1.6, C[1]); line(fx, fy, fx + s * .12, fy, 1.4, C[0]); } };
    if (!lm) { for (const d of [-.5, .45]) ell(bx + rx * d + (sw * (d < 0 ? 1 : -1)) * .5, gy - .5, Math.max(1, s * .1), Math.max(1, s * .07), [pal[1], pal[1], pal[0]]); }
    else if (['leaf', 'fire', 'meat'].includes(lm)) { leg(bx - rx * .42, 1, true); leg(bx + rx * .72, 3, true); }
    else if (lm === 'stone' || lm === 'volt') leg(bx + rx * .55, 2, true);
    else if (lm === 'toxic') for (let k = 0; k < 6; k++) { const x0 = bx + rx * (-.8 + k * .32); let px = x0, py = base; for (let q = 1; q <= 4; q++) { const nx = x0 + (k - 2.5) * q * s * .018 + Math.sin(q * 1.3 + k + frame * 1.57) * s * .05, ny = base + (gy - base) * q / 4; line(px, py, nx, ny, [s * .12, s * .08], C[k & 1]); px = nx; py = ny; } put(px, py - 1, C[2]); }
    else if (lm === 'dream') for (let k = 0; k < 6; k++) { const x0 = bx + rx * (-.75 + k * .3), len = s * (.3 + (k % 3) * .09); for (let q = 0; q < len; q++) if (q < len * .6 || q & 1) put(x0 + Math.sin(q * .6 + k * 2 + frame * 1.57) * 1.3, base + q, C[k % 3], q > len * .5); }
    if (P.neck) line(bx + rx * .7, by - ry * .3, hx - hr * .3, hy + hr * .3, [ry * .9, hr * 1.1], pal[0]);
    // ---- body
    ell(bx, by, rx, ry, pal, n, skin);
    if (P.shell) { ell(bx - s * .05, by - ry * .25, rx * .92, ry * .85, [blend(pal[1], '#5a3a22', .35), blend(pal[1], '#20140c', .45), pal[0]], 2, (u, v, x, y) => v > .82 ? pal[2] : ((x + (y >> 1)) % 5 === 0 || y % 4 === 0) ? blend(pal[1], '#20140c', .3) : pattern(u, v, x, y) ? A[0] : null); }
    if (P.coil) { const r = s * .36, cx = bx - s * .12, cy = by - r * .8; ell(cx, cy, r, r, pal, 2, skin); for (let a = 0; a < 15; a += .22) put(cx + Math.cos(a) * r * a / 16, cy + Math.sin(a) * r * a / 16, pal[1]); }
    const belly = s >= 9 && !P.shell && !P.coil; if (belly) for (let x = -rx * .5; x <= rx * .6; x++) if (Math.abs(x) % 2 < 1.2) put(bx + x, by + ry * .72, pal[2]);
    // ---- on the back
    if (bk === 'leaf') for (let k = 0; k < 6; k++) { const x = bx - rx * .8 + k * rx * .3, top = by - ry * Math.sqrt(Math.max(.05, 1 - ((x - bx) / rx) ** 2)), h = s * (.14 + (k * 7 % 5) * .045); line(x, top + 1, x + (sw * .4), top - h, 1, B[1]); put(x - 1, top - h * .5, B[0]); put(x + 1, top - h * .7, B[2]); if (k % 2) { const f = ['#ff5f8f', '#ffcf3f', '#ffffff'][k >> 1]; for (const [a, b] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) put(x + a, top - h + b, f); put(x, top - h, '#fff2a0'); } else ell(x, top - h, s * .07, s * .06, B); }
    if (bk === 'stone') for (let k = 0; k < 5; k++) { const x = bx - rx * .8 + k * rx * .36, top = by - ry * Math.sqrt(Math.max(.05, 1 - ((x - bx) / rx) ** 2)) + 1, h = s * [.16, .28, .36, .26, .15][k], w = s * .1; poly([[x - w, top], [x + w * .2, top - h], [x + w, top]], (a) => a < x ? '#ffd0e8' : '#c86aa8'); }
    if (bk === 'sweet') { const cx = bx - rx * .25, cy = by - ry * .8, r = s * .3; ell(cx, cy, r, r * .85, B, 2, (u, v, x, y) => ((x + (y / 2 | 0) * 2 + 60) % 4 === 0 || (y + 60) % 3 === 0) ? B[1] : null); line(cx + r * .6, cy + r * .3, cx + r * .6, cy + r * .3 + s * (.12 + fl * .08), 1.5, '#ffb01f'); }
    if (bk === 'toxic') for (let k = 0; k < 4; k++) { const x = bx - rx * .75 + k * rx * .42, top = by - ry * Math.sqrt(Math.max(.05, 1 - ((x - bx) / rx) ** 2)), r = s * [.1, .15, .12, .09][k] * (1 + (k + frame & 1) * .15); ell(x, top - r * .4, r, r, [B[2], B[0], '#ffffff']); if (big) put(x + sw, top - r * 2.2 - fl * 2, B[2], true); }
    // ---- near limbs
    if (['leaf', 'fire', 'meat'].includes(lm)) { leg(bx - rx * .68, 3, false); leg(bx + rx * .45, 1, false); }
    else if (lm === 'stone' || lm === 'volt') leg(bx - rx * .45, 0, false);
    else if (lm === 'water') { poly([[bx - rx * .1, by + ry * .3], [bx - rx * .55 + sw * 2, gy], [bx + rx * .2 + sw * 2, gy]], (x) => x % 3 ? C[0] : C[1]); poly([[bx + rx * .5, by + ry * .4], [bx + rx * .3 - sw * 2, gy], [bx + rx * .85 - sw * 2, gy]], (x) => x % 3 ? C[0] : C[1]); }
    else if (lm === 'sweet') { const u = [-.42, -.2, .06, -.2][frame] * s; for (const d of [.14, -.12]) poly([[bx + s * d, bt + 2], [bx + s * (d - .3), bt + u], [bx + s * (d - .12), bt + u - s * .1], [bx + s * (d + .1), bt + 1]], (x, y) => (x + y) % 3 ? '#f4fbff' : '#bfe4f4'); for (const d of [-.3, .1, .4]) line(bx + rx * d, base, bx + rx * d - 1, base + s * .13, 1, pal[1]); }
    else if (lm === 'star') { for (let a = 0; a < 6.28; a += .12) { const x = bx + Math.cos(a) * rx * 1.4, y = by + ry * .55 + Math.sin(a) * ry * .42; if (Math.sin(a) > -.15) put(x, y, a % .72 < .3 ? C[2] : C[0]); else put(x, y, C[1], true); } for (let k = 0; k < 3; k++) put(bx + (k - 1) * rx * .5, by + ry + 2 + ((frame + k) & 3), C[2], true); }
    // ---- head
    const hd = look.head, D = hd && FL[hd].c;
    if (hd === 'leaf') for (const d of [-1, 1]) { const x0 = hx + d * hr * .4, y0 = hy - hr * .7, x1 = x0 + d * s * .15, y1 = y0 - s * .24; line(x0, y0, x1, y1, 1.4, '#8a5a34'); line(x1, y1, x1 + d * s * .05, y1 - s * .15, 1, '#8a5a34'); line((x0 + x1) / 2, (y0 + y1) / 2, x0 + d * s * .22, y0 - s * .1, 1, '#8a5a34'); for (const [a, b] of [[x1 + d * s * .05, y1 - s * .17], [x1, y1], [x0 + d * s * .23, y0 - s * .12]]) ell(a, b, s * .06, s * .06, D); }
    if (hd === 'fire') for (let k = 0; k < 8; k++) { const a = -2.9 + k * .34; line(hx + Math.cos(a) * hr * .8, hy + Math.sin(a) * hr * .8, hx + Math.cos(a) * hr * (1.6 + ((k + frame) % 3) * .22), hy + Math.sin(a) * hr * (1.6 + ((k + frame) % 3) * .22), [s * .11, 1], D[(k + frame) % 3]); }
    if (hd === 'water') poly([[hx + hr * .2, hy - hr * .7], [hx - hr * .2, hy - hr * 2.1 + fl], [hx - hr * 1.5, hy - hr * 1.3 + fl], [hx - hr * .9, hy + hr * .2]], (x, y) => (x + y) % 3 ? D[0] : D[1]);
    if (hd === 'meat') for (const d of [-.7, .25]) poly([[hx + hr * (d - .3), hy - hr * .5], [hx + hr * (d - .1), hy - hr * 1.7], [hx + hr * (d + .45), hy - hr * .6]], d < 0 ? pal[1] : D[0]);
    ell(hx, hy, hr * (P.wide ? 1.15 : 1), hr * .95, pal, n > 3 ? 4 : 2, look.stage > 2 ? (u, v, x, y) => v < -.3 && pattern(u, v, x, y) ? A[0] : null : null);
    if (P.snout) ell(hx + hr * .75, hy + hr * .3, hr * .6, hr * .42, [pal[2], pal[0], pal[2]]);
    if (hd === 'stone') for (const d of [-1, 1]) { let px = hx + d * hr * .5, py = hy - hr * .7; for (let k = 1; k <= 7; k++) { const a = -1.4 + k * .5, qx = hx + d * (hr * .7 + Math.sin(a + 1.4) * hr * .55), qy = hy - hr * (.75 + Math.cos(a) * .62 - .25); line(px, py, qx, qy, [s * .11 * (1 - k * .06), 1.4], k & 1 ? '#e8dcc0' : '#b8a684'); px = qx; py = qy; } }
    if (hd === 'sweet') for (const d of [-.3, .5]) { const x1 = hx + hr * (d * 2.2) + sw * .5, y1 = hy - hr * 2; line(hx + hr * d, hy - hr * .8, x1, y1, 1, pal[1]); ell(x1, y1, s * .06, s * .06, D); }
    if (hd === 'star') { for (let a = 0; a < 6.28; a += .16) put(hx + Math.cos(a) * hr * 1.1, hy - hr * 1.65 + Math.sin(a) * hr * .32 - fl * .6, a > 3.14 ? '#ffe9a0' : '#ffd23a', true); }
    if (hd === 'volt') { line(hx, hy - hr * .8, hx, hy - hr * 2, 1.3, '#a9b4bd'); ell(hx, hy - hr * 2.1, s * .06, s * .06, ['#ffe63d', '#ffb02e', '#ffffff']); for (const [a, b] of [[1.5, -1], [-1.5, -1], [2, 1], [-2, 1]]) if ((frame + (a > 0)) & 1) put(hx + a * s * .07, hy - hr * 2.1 + b * s * .06, '#fff9a0', true); }
    if (hd === 'dream') { const cy = hy - hr * .75; for (let y = -Math.ceil(hr * 1.25); y <= 0; y++) for (let x = -Math.ceil(hr * 1.7); x <= hr * 1.7; x++) { const u = x / (hr * 1.7), v = y / (hr * 1.25); if (u * u + v * v < 1) put(hx + x, cy + y, Math.hypot(((x + 60) % 6) - 2, ((y + 60) % 5) - 2) < 1.4 ? '#fff6ee' : v < -.5 ? D[0] : y > -1.5 ? D[1] : blend(D[0], D[1], .25)); } }
    // ---- face
    const ink = '#1b1020', er = Math.max(1, s * .075), eye = (x, y, r) => { if (blink) return line(x - r, y, x + r, y, 1, ink); if (r < 1.2) { put(x, y, ink); put(x, y - 1, '#ffffff'); return; } ell(x, y, r, r * 1.15, ['#ffffff', '#ffffff', '#ffffff']); ell(x + r * .3, y + r * .1, r * .55, r * .7, [ink, ink, ink]); };
    const top = P.wide ? -.75 : -.12;
    if (hd === 'toxic') for (const d of [-.45, .55]) { const x1 = hx + hr * d * 1.7, y1 = hy - hr * (1.8 + (d > 0 ? fl * .15 : 0)); line(hx + hr * d, hy - hr * .6, x1, y1, 1.5, pal[1]); ell(x1, y1, er * 1.5, er * 1.5, D); eye(x1 + .3, y1, er); }
    else if (P.eyes === 1) eye(hx + hr * .25, hy, er * 2); else if (P.eyes === 3) { eye(hx - hr * .4, hy, er * 1.1); eye(hx + hr * .15, hy - hr * .3, er * 1.1); eye(hx + hr * .65, hy, er * 1.1); }
    else { eye(hx + hr * .55, hy + hr * top, er); eye(hx - hr * (P.wide ? .5 : .1), hy + hr * top, er); }
    if (hd === 'star') eye(hx + hr * .2, hy - hr * .65, er * .9);
    if (big) { const mx = hx + hr * (P.snout ? .7 : .2), my = hy + hr * .5; line(mx, my, mx + hr * .55, my - .6, 1, hd === 'meat' ? '#4a1020' : ink); if (hd === 'meat') { put(mx + 1, my + 1, '#ffffff'); put(mx + hr * .5, my + 1, '#ffffff'); put(mx + 1, my + 2, '#ffffff'); } }
    if (old > 2) for (let k = -1; k <= 2; k++) line(hx + hr * (.1 + k * .22), hy + hr * .75, hx + hr * (.1 + k * .16), hy + hr * (1.25 + (k === 0 || k === 1 ? .55 : 0) + old * .06), 1, k & 1 ? '#ffffff' : '#dedae6'); // a beard, earned
    // ---- final form: crown and orbiting motes
    if (look.power) { const Q = FL[look.power].c, cy = hy - hr * (hd === 'dream' ? 2.15 : hd && hd !== 'meat' ? 1.35 : 1.05); for (let k = -2; k <= 2; k++) { line(hx + k * hr * .32, cy, hx + k * hr * .4, cy - s * (k & 1 ? .07 : .15), 1, '#ffd23a'); } line(hx - hr * .65, cy, hx + hr * .65, cy, 1.4, '#ffb81f'); put(hx, cy, Q[0]);
      for (let k = 0; k < 7; k++) { const a = k * .9 + frame * .22, x = bx + Math.cos(a) * s * 1.02, y = by - s * .15 + Math.sin(a) * s * .72; put(x, y, Q[0], true); if (k & 1) { put(x + 1, y, Q[2], true); put(x, y + 1, Q[2], true); } } }
  }
  const edge = blend(pal[1], '#140a18', .62), out = g.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!g[i]) for (const j of [i - 1, i + 1, i - W, i + W]) if (g[j] && !soft.has(j)) { out[i] = edge; break; } }
  let x0 = W, x1 = 0, y0 = H, y1 = 0; out.forEach((c, i) => { if (c) { const x = i % W, y = i / W | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  return {rows:Array.from({length:y1 - y0 + 1}, (_, y) => out.slice((y + y0) * W + x0, (y + y0) * W + x1 + 1)), fx:ox - x0, fy:gy - y0};
}

// ---------- small life ----------
// near: substances it lives by; need: how many of them within four cells; move: fish, fly, bird, walk, burrow, drift.
const SMALL = {
 skater:{name:'Pond skater',near:['water'],need:12,move:'skate',max:4,px:['a.a','.b.','a.a'],c:{a:'#3a2a3e',b:'#6b5a4a'},desc:'Walks on water and does not see the fuss.',how:'Any quiet water.'},
 minnow:{name:'Minnow',near:['algae'],need:2,move:'fish',max:8,px:['a.bb','.bbk','a.bb'],c:{a:'#7ab8d8',b:'#c8e4f0',k:'#1b1020'},alt:['#ffb03a','#ff7f6a','#c8e4f0'],desc:'Small, silver, and late for something.',how:'Water with algae in it.'},
 tadpole:{name:'Tadpole',near:['mud','moss'],need:6,wet:1,move:'fish',max:4,px:['..bb','aabk','..bb'],c:{a:'#3f5a34',b:'#5f7a44',k:'#ffffff'},desc:'Has plans to be a frog. No date set.',how:'Muddy or mossy water. Ooze that arrives too late to be the one.'},
 reeffish:{name:'Reef fish',near:['coral','kelp'],need:3,move:'fish',max:8,px:['a.bbb.','aabcbk','a.bbb.'],c:{a:'#ffcf3f',b:'#ff7a3a',c:'#ffffff',k:'#1b1020'},alt:['#ff7a3a','#4a8af0','#f05fae'],desc:'Dressed for a party nobody else heard about.',how:'Coral or kelp.'},
 jelly:{name:'Drifting bell',near:['plankton'],need:3,move:'drift',max:5,px:['.aaa.','aabaa','c.c.c','.c.c.'],c:{a:'#ffb8e0',b:'#ffffff',c:'#c88af0'},desc:'No brain, no bones, no worries.',how:'Plankton in the sea.'},
 butterfly:{name:'Butterfly',near:['flower'],need:1,move:'fly',max:6,px:['a.a','aba','a.a'],px2:['...','.b.','a.a'],c:{a:'#ff8a3a',b:'#2a1a2e'},alt:['#ff8a3a','#5bb8ff','#ffe06a','#ff7fb8'],desc:'A flower that got away.',how:'Flowers.'},
 bee:{name:'Bee',near:['flower','honey'],need:2,move:'fly',max:5,px:['.w.','yky'],px2:['w..','yky'],c:{w:'#ffffff',y:'#ffcf2e',k:'#2a1a12'},desc:'Extremely busy.',how:'Flowers, or honey.'},
 beetle:{name:'Beetle',near:['grass','moss','wood'],need:5,move:'walk',max:6,px:['.bb.','bcbk','a..a'],c:{a:'#1b1020',b:'#2f6e8a',c:'#6fd0c8',k:'#1b1020'},alt:['#2f6e8a','#a83a5a','#4a8a3a'],desc:'Polished daily.',how:'Grass, moss or wood.'},
 worm:{name:'Worm',near:['soil','mud'],need:30,move:'burrow',max:5,px:['aabaa'],px2:['.aba.'],c:{a:'#f0a0a0',b:'#d87a80'},desc:'No longer theoretical.',how:'Plenty of soil near something green.',also:['grass','moss','leaf']},
 sparrow:{name:'Sparrow',near:['leaf'],need:8,move:'bird',max:6,px:['a...','.bbk','.cb.'],px2:['.a..','abbk','.c..'],c:{a:'#6b4a34',b:'#9a6b48',c:'#f0dcc0',k:'#1b1020'},alt:['#9a6b48','#5a86c8','#d05a4a'],desc:'Has opinions about worms.',how:'Leafy trees.'},
 gull:{name:'Gull',near:['brine'],need:40,move:'bird',max:3,px:['a...a.','.aba..','..bbo.'],px2:['......','aabaa.','..bbo.'],c:{a:'#b8c4d0',b:'#ffffff',o:'#ff9a2e'},desc:'Will take your lunch and your dignity.',how:'A proper stretch of sea.'},
 firefly:{name:'Firefly',near:['leaf','glowcap','mushroom'],need:6,move:'fly',max:8,px:['a'],px2:['b'],c:{a:'#f4ff8a',b:'#7a8a3a'},glow:1,desc:'A very small lighthouse.',how:'Leaves or mushrooms.'},
 frog:{name:'Frog',near:['mud','moss'],need:6,by:'water',move:'hop',max:3,px:['.k.','aab','a.a'],c:{a:'#5fae3a',b:'#8ad05a',k:'#1b1020'},desc:'Mostly mouth.',how:'Mud or moss beside water.'},
 snowmoth:{name:'Snow moth',near:['snow','ice'],need:6,move:'fly',max:4,px:['a.a','aba'],px2:['...','aba'],c:{a:'#ffffff',b:'#9ab8d8'},desc:'Melts if you stare.',how:'Snow or ice.'},
 lavaskip:{name:'Lava skipper',near:['lava'],need:25,move:'fly',hot:1,max:3,px:['aba','.a.'],px2:['.b.','aaa'],c:{a:'#3a1a1a',b:'#ffcf3a'},glow:1,desc:'Thinks everywhere else is freezing.',how:'Open lava.'},
 mote:{name:'Hum',near:['whisper','spiral','xeno'],need:3,move:'fly',max:5,px:['.a.','aba','.a.'],px2:['...','.b.','...'],c:{a:'#d23bd6',b:'#ffffff'},glow:1,desc:'We are fairly sure it is alive.',how:'Alien plants.'},
 crab:{name:'Hermit crab',near:['sand'],need:25,by:'brine',move:'walk',max:3,px:['.bb..','bcbkk','a.a.a'],c:{a:'#ff8a5a',b:'#c89a6a',c:'#fff0d0',k:'#ff8a5a'},desc:'House-proud.',how:'Sand beside the sea.'},
 zorp:{name:'Zorplet',move:'fly',max:2,px:['a...a','.bbb.','bkbkb','.b.b.'],c:{a:'#d23bd6',b:'#66e08a',k:'#1b1020'},desc:'A junior surveyor from elsewhere.',how:'Xeno-ooze and something alive, once your creature has hatched.'},
 calf:{name:'Pocket mooncalf',move:'walk',max:2,px:['.....aa','abbbbak','bbabb.p','.b..b..'],c:{a:'#5a6a9a',b:'#f4f0dc',k:'#1b1020',p:'#ffb6c8'},desc:'Eats cheese. Is, arguably, cheese.',how:'Moon cheese on the lawn, once your creature has hatched.'},
 rebooto:{name:'Pocket dinosaur',move:'walk',max:2,px:['....bbk','....bb.','a.bbb..','.abbb..','..b.b..'],c:{a:'#2f6e4a',b:'#5fae6a',k:'#1b1020'},desc:'All of the fury, a fraction of the size.',how:'Shock a fossil, once your creature has hatched.'},
 golem:{name:'Clay person',move:'walk',max:2,px:['.bbb','.kbk','bbbb','.b.b'],c:{b:'#c98258',k:'#fff0e0'},desc:'Waves at everyone.',how:'Clay and dream dust, once your creature has hatched.'},
 snail:{name:'Wind-up snail',move:'walk',max:2,px:['.aa..k','abba.b','aabbbb'],c:{a:'#7a5222',b:'#d9a441',k:'#7a5222'},desc:'Tick. Tick. Tick.',how:'Metal and time sand, once your creature has hatched.'},
};
function smallPixels(k, frame, seed = 0) { const d = SMALL[k], rows = frame && d.px2 || d.px, w = Math.max(...rows.map(r => r.length)), main = d.c.b ? 'b' : 'a', c = {...d.c}; if (d.alt) c[k === 'butterfly' ? 'a' : main] = d.alt[seed % d.alt.length]; return rows.map(r => Array.from({length:w}, (_, x) => c[r[x]] || null)); }
