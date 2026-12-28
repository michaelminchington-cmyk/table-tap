// Oddsoup: creatures. A creature is whatever it has been eating.
// Youngsters take one flavour, adults combine two (10 x 10 species), elders build.
const FL = {
 leaf:{c:['#6fbf4a','#3f8a34','#c4ec8a'],young:'Sproutlet',noun:'Grumbletortle',adj:'Ferny',make:'seed',hall:'wood',civ:'the Slow Parliament',does:'plants seeds as it wanders'},
 stone:{c:['#a79db0','#6f667c','#dcd5e2'],young:'Gritlet',noun:'Boulderkin',adj:'Pebbled',make:'clay',hall:'rock',civ:'the Quarry Choir',does:'leaves neat little lumps of clay'},
 fire:{c:['#ff7a30','#c23a18','#ffd15a'],young:'Emberling',noun:'Cindernewt',adj:'Smouldering',make:'fire',hall:'obsidian',civ:'the Warm Society',does:'paddles in lava and hiccups flames'},
 water:{c:['#48b4e8','#2272b8','#c0f0ff'],young:'Droplet',noun:'Puddlefin',adj:'Dripping',make:'water',hall:'coral',civ:'the Tidal Commune',does:'swims, and dribbles water'},
 sweet:{c:['#ffc23a','#8a4b20','#fff0a8'],young:'Syruplet',noun:'Bumblebear',adj:'Sugared',make:'honey',hall:'brick',civ:'the Honey Guild',does:'flies about making honey'},
 meat:{c:['#d65a63','#8f2f42','#ffc2b8'],young:'Nipper',noun:'Gnashling',adj:'Fanged',make:'bone',hall:'fossil',civ:'the Bone Orchestra',does:'hunts anything younger than itself'},
 star:{c:['#c77bf5','#7a3ac0','#ffc8fb'],young:'Twinklet',noun:'Hoverwump',adj:'Starlit',make:'stardust',hall:'crystal',civ:'the Embassy',does:'floats, blinks across space, sheds stardust'},
 volt:{c:['#ffe63d','#2f9fd8','#ffffff'],young:'Fizzlet',noun:'Zapwhisk',adj:'Crackling',make:'spark',hall:'metal',civ:'the Bright Assembly',does:'throws sparks when excited'},
 toxic:{c:['#a4d42c','#5d7f18','#ecff9a'],young:'Burplet',noun:'Gurgletoad',adj:'Bilious',make:'slime',hall:'concrete',civ:'the Swamp Bureau',does:'bathes in acid and leaks slime'},
 dream:{c:['#f08ac8','#6a5ad0','#fff2fa'],young:'Nodlet',noun:'Shroomancer',adj:'Dreaming',make:'spore',hall:'glowcap',civ:'the Sleepwalkers\' Library',does:'scatters spores and naps on its feet'},
};
// # body, d dark, l light, p eye. Facing right.
const BODY = {
 blip:['.###.','#l#p#','#####'],
 young:['..##..','.#l###','.###p#','######','.#..#.'],
 leaf:['..ddd....','.dlddd.##','ddddldd#p','#########','.#.#.#.#.'],
 stone:['..####..','..#p#p..','.######.','#.#l##.#','#.####.#','..#..#..'],
 fire:['.......##.','d.....##p#','dd#######.','.d#l#l##..','..#.#..#.#'],
 water:['d..####..','dd##l##p#','.d#######','dd#lll##.','d..###...'],
 sweet:['..ll.ll..','...lll...','.d#d#d##.','d#d#d##p#','.d#d#d##.','..#..#...'],
 meat:['......#.#','d.....###','.d####p##','..######l','..##l##..','..#.#.#..'],
 star:['...###...','..#l###..','.##p#p##.','ddddddddd','.#.#.#.#.','..#...#..'],
 volt:['.d.....d.','..d...d..','..#####..','..#p#p#..','...#l#...','.dd.#.dd.','d...#...d'],
 toxic:['.##..##.','.#p##p#.','########','#llllll#','.######.','##.##.##'],
 dream:['..#####..','.##l##l#.','#########','..lllll..','..lplpl..','..lllll..','..d...d..'],
 rebooto:['.......####','.......#p##','.......###l','d.....###..','dd..#####..','.d######.#.','..######...','...##.##...','...d..d....'],
 golem:['..####..','..p##p..','..####..','########','#.####.#','#.#ll#.#','..#..#..','.##..##.'],
 snail:['..###...p','.#lll#..#','.#l#l#.##','.#lll####','..#######'],
 zorp:['..p...p..','..d...d..','..#####..','.##p#p##.','.#######.','..##l##..','.d.d.d.d.'],
 calf:['......d.d','d.....###','.#l####p#','.##l##.ll','.#####...','.#.#.#...'],
 boo:['..###..','.#####.','.#p#p#.','.#####.','.##l##.','.#####.','.#.#.#.'],
};
const HAT = { leaf:['..a..','a.a.a','.aaa.'],stone:['.....','a.a.a','aaaaa'],fire:['..a..','.aa..','.aaa.'],water:['.a...','.aa..','.aaa.'],sweet:['a...a','.a.a.','.....'],
 meat:['a...a','aa.aa','.....'],star:['.aaa.','.....','.....'],volt:['..aa.','.aa..','..a..'],toxic:['.a.a.','.....','a.a.a'],dream:['..a..','.aaa.','aaaaa'] };
const SPECIAL = {
 blip:{name:'Blip',fl:'leaf',c:['#6fe0bd','#2f9a80','#d9fff2'],desc:'The very first somebody. It will become whatever you feed it.',how:'Ooze needs company: algae, plankton or oxygen.'},
 zorp:{name:'Zorp',fl:'star',c:['#66e08a','#d23bd6','#f0ffb0'],fly:1,desc:'Alien life. It is taking notes about you, and they are mostly flattering.',how:'Let xeno-ooze breathe, or give it something small and alive.'},
 calf:{name:'Mooncalf',fl:'sweet',c:['#f4f0dc','#5a6a9a','#ffb6c8'],desc:'Moos at a frequency only the tide can hear.',how:'Leave moon cheese on the lawn.'},
 rebooto:{name:'Rebootosaurus',fl:'meat',c:['#5fae6a','#2f6e4a','#f4e6b0'],desc:'Sixty-six million years late and absolutely furious about it.',how:'Fossils are only sleeping. Shock one.'},
 golem:{name:'Dream golem',fl:'stone',c:['#c98258','#8a4f35','#b9a4ff'],desc:'Clay that dreamed it was a person, and then would not wake up.',how:'Clay needs something to dream about.'},
 snail:{name:'Clockwork snail',fl:'volt',c:['#d9a441','#7a5222','#fff0b0'],desc:'Never in a hurry. Always exactly on time.',how:'Wind up some metal with time itself.'},
 boo:{name:'Boo',fl:'dream',c:['#eef4ff','#aebfe0','#5a6a9a'],fly:1,desc:'It is not haunting you. It just likes the view.',how:'Some creatures refuse to leave after a fiery end.'},
};
const FKEYS = FLAVOURS;
const speciesKey = c => c.sp || (c.stage === 1 ? 'y-' + c.p : (c.stage === 3 ? 'e-' + c.p : 'a-' + c.p + '-' + c.s));
function speciesInfo(k) {
  if (SPECIAL[k]) return SPECIAL[k];
  const [t, p, s] = k.split('-'), f = FL[p];
  if (t === 'y') return {name:f.young, desc:'A youngster. What it eats next decides what it grows into.', how:'Feed a Blip mostly ' + p + ' food.'};
  if (t === 'e') return {name:'Elder ' + f.noun, desc:'Founder of ' + f.civ + '. Builds, and whispers recipes.', how:'Keep a ' + f.noun + ' very well fed, or let it catch an idea.'};
  const name = p === s ? 'Utterly ' + f.adj + ' ' + f.noun : FL[s].adj + ' ' + f.noun;
  return {name, desc:'It ' + f.does + '.' + (p === s ? ' Single-minded, and proud of it.' : ' From its ' + s + ' side it ' + FL[s].does.replace(' about', '') + ', now and then.'), how:p === s ? 'A diet of almost nothing but ' + p + ' food.' : 'Mostly ' + p + ' food, with ' + s + ' food second.'};
}
const ALLSPECIES = ['blip', ...FKEYS.map(f => 'y-' + f), ...FKEYS.flatMap(a => FKEYS.map(b => 'a-' + a + '-' + b)), ...FKEYS.map(f => 'e-' + f), 'zorp','calf','rebooto','golem','snail','boo'];
const spriteCache = {};
// Returns rows of colours; app.js turns them into canvases.
function spritePixels(k, frame) {
  let body, c, acc, hat, crown = false;
  if (SPECIAL[k]) { body = BODY[k]; c = SPECIAL[k].c; }
  else { const [t, p, s] = k.split('-'); c = FL[p].c; body = t === 'y' ? BODY.young : BODY[p]; if (t === 'a') { hat = HAT[s]; acc = FL[s].c[0] === c[0] ? FL[s].c[2] : FL[s].c[0]; } crown = t === 'e'; }
  const w = Math.max(...body.map(r => r.length)), top = hat ? 3 : crown ? 3 : 0, h = body.length + top;
  const g = Array.from({length:h}, () => Array(w).fill(null)), map = {'#':c[0], d:c[1], l:c[2], p:'#1b1020'};
  body.forEach((r, y) => { if (frame && y === body.length - 1 && k !== 'blip') r = '.' + r.slice(0, -1); [...r].forEach((ch, x) => { if (map[ch]) g[y + top][x] = map[ch]; }); });
  const put = (rows, col, x0) => { // sit the ornament on whatever is highest under it
    let rise = h; for (let x = x0; x < x0 + 5; x++) for (let y = 0; y < h; y++) if (g[y][x]) { rise = Math.min(rise, y); break; }
    rows.forEach((r, y) => [...r].forEach((ch, x) => { const yy = rise - 3 + y; if (ch === 'a' && yy >= 0 && g[yy] && x + x0 < w) g[yy][x + x0] = col; }));
  };
  const x0 = Math.max(0, Math.floor((w - 5) / 2));
  if (hat) put(hat, acc, x0);
  if (crown) put(['.....','a.a.a','aaaaa'], '#ffd23a', x0);
  return g;
}
