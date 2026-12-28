// Oddsoup: every substance and every reaction. Add to these tables to grow the game.
// Kinds: P powder, L liquid, G gas, S solid, F floats in liquid, E energy.
// [key, name, group, kind, density, colours, options, description, riddle]
// options: hot, flam (chance to catch fire), burn (what it burns into), decay [into, chance],
//          food (flavour), glow, shim (animated colours), a (opacity), visc (0..1, higher is thicker)
const FLAVOURS = ['leaf','stone','fire','water','sweet','meat','star','volt','toxic','dream'];
const RAW = [
['water','Water','basic','L',10,'#2f8fd6 #3a9be0 #2a84cb',{a:.82},'Wet, patient, gets everywhere.',''],
['sand','Sand','basic','P',20,'#ecc872 #e3bb60 #f4d688 #d9ae55',{},'Rock that gave up being one thing.',''],
['soil','Soil','basic','P',19,'#7a4a2c #6b3f25 #875433 #5f371f',{},'Full of promise and worms, though the worms are theoretical.',''],
['rock','Rock','basic','S',99,'#8c8797 #7d7888 #98939f #726d7c',{},'Stays exactly where gravity puts it.',''],
['lava','Lava','basic','L',30,'#ff5a1f #ff7a29 #ffa63d #f23d14',{hot:1,glow:[255,110,30],shim:1,visc:.75},'The planet, but runny.',''],
['ice','Ice','basic','S',99,'#c5efff #aee4fa #e2f8ff',{},'Water holding its breath.',''],
['salt','Salt','basic','P',18,'#fbf7f2 #ece6e2 #ffffff',{food:'stone'},'Improves soup. Ruins slugs.',''],
['metal','Metal','basic','S',99,'#a9b4bd #98a4ae #b9c4cb',{},'Carries sparks from one end to the other.',''],
['spark','Spark','basic','E',1,'#fff7a8 #ffffff #ffe95a',{glow:[255,240,140],shim:1,decay:['_',.028]},'A small argument in the air. Wakes things up.',''],
['stardust','Stardust','basic','P',12,'#e8d9ff #ff9fe0 #8ff0ff #ffffff',{glow:[60,40,75],shim:1,food:'star'},'Fell off something enormous. Not from around here.',''],

['mud','Mud','earth','L',17,'#5a3a22 #4e311c #65442a',{visc:.85},'Soil that has met water and will never be the same.','Give the earth a drink.'],
['clay','Clay','earth','P',19,'#c07a54 #b36f4b #cb8762',{food:'stone'},'Mud with ambitions.','Dry out some mud, or make it gritty.'],
['brick','Brick','earth','S',99,'#b5472f #a33d28 #c45339 #d8c3ae',{},'Clay that has been through something.','Clay must face the fire.'],
['obsidian','Obsidian','earth','S',99,'#2b2338 #1f1929 #3c3150',{},'Volcanic glass, dark as a secret.','What does lava become when it is quenched?'],
['glass','Glass','earth','S',99,'#d3f2ea #bfe8df #e8fbf6',{a:.55},'Sand that saw the light.','Beaches do not enjoy volcanoes.'],
['mirror','Mirror','earth','S',99,'#eef4f8 #cfdbe4 #ffffff #b5c6d3',{shim:1},'It is looking at you looking at it.','Back some glass with the silver that flows.'],
['ash','Ash','earth','P',11,'#a39c9a #8f8886 #b5aeab',{},'What is left once fire loses interest.','Burn something that grew.'],
['coal','Coal','earth','P',18,'#29262b #1d1a1f #36323a',{flam:.004,burn:'ash',food:'fire'},'A tree with a very long memory.','Burn wood, and check what stays behind.'],
['diamond','Diamond','earth','S',99,'#ffffff #bff4ff #8fdcff #e9fcff',{glow:[20,35,40],shim:1},'Coal that handled the pressure.','Coal, terrible heat, great patience.'],
['rust','Rust','earth','P',18,'#a8512a #93441f #bd6336',{food:'toxic'},'Metal, slowly changing its mind.','Leave metal out in the wet.'],
['crystal','Crystal','earth','S',99,'#ff8fc4 #ffb0d7 #e86fae #ffd2ea',{glow:[35,10,25]},'Grows when nobody is looking.','Salty water seeping over volcanic glass.'],
['gold','Gold','earth','P',34,'#ffd23a #f2b71d #ffe676',{glow:[25,18,0],shim:1,food:'stone'},'Heavy, shiny, useless. Everyone wants some.','Alchemists tried mercury. They lacked stardust.'],
['cement','Cement','earth','P',18,'#c9c4b8 #bab4a7 #d6d2c7',{},'Just add water.','Knead ash into clay.'],
['concrete','Concrete','earth','S',99,'#a7a59f #9b9993 #b1afaa',{},'The most popular rock ever invented.','Cement is thirsty.'],
['gunpowder','Gunpowder','earth','P',17,'#4b4749 #3a3638 #6a6467',{},'Do not. Well, go on then.','Season your coal, then keep it from flames.'],
['bone','Bone','earth','P',16,'#f3ead3 #e6dabd #fff8e6',{food:'meat'},'Somebody was using this.','What a creature leaves behind, or meat in acid.'],
['fossil','Fossil','earth','S',99,'#b7a27f #8d7a5c #e6d7b4 #a28d69',{},'A bone that waited. It could use a jolt.','Bury the dead in clay, mud or rock.'],
['snow','Snow','earth','P',5,'#ffffff #eef6ff #dfeeff',{food:'water'},'Cloud, folded very small.','Chill a cloud.'],

['brine','Brine','liquid','L',11,'#3aa7b0 #47b4bb #3099a3',{a:.85},'A sea in a hurry.','Season the water.'],
['oil','Oil','liquid','L',8,'#3a2a3e #2c1f30 #4c3651',{flam:.25,burn:'smoke'},'Ancient pond scum with a temper.','Cook algae the way the planet does.'],
['acid','Acid','liquid','L',12,'#b7f02c #a3df1c #cbff52',{glow:[25,40,0],shim:1},'Has never met a rock it respected.','Bubble a sour gas through water.'],
['mercury','Quicksilver','liquid','L',40,'#d5dbe2 #aeb8c4 #f2f6fa',{shim:1},'A metal that refuses to sit still.','Metal loses its nerve in acid.'],
['tea','Tea','liquid','L',10,'#b8692a #a95d22 #c77a38',{a:.88,food:'dream'},'Civilisation begins here.','Leaves, politely steamed.'],
['honey','Honey','liquid','L',15,'#f7a81c #ffbd3d #e8960c',{visc:.93,food:'sweet'},'Flowers, the director\'s cut.','Coax a flower with warm steam.'],
['elixir','Sweet elixir','liquid','L',11,'#ff6f91 #ff8fab #ffb3c6',{glow:[40,10,18],shim:1,food:'sweet'},'Small pleasures, in bulk.','How do you take your tea?'],
['soup','Soup','liquid','L',11,'#e0702f #d2601f #f08a45 #f4c45c',{food:'meat',visc:.3},'Nobody knows what is in it. Second helpings, please.','Meat or kelp, gently steamed.'],
['slime','Slime','liquid','L',14,'#7bd13b #69bf2b #93e354',{visc:.88,food:'toxic'},'Pond life that chose violence.','Algae and acid are bad influences on each other.'],
['ooze','Primordial ooze','liquid','L',13,'#4fc4a0 #3db18e #6bdab7',{visc:.8,glow:[5,25,18],shim:1},'It is almost thinking. Give it water, air or company.','Mud, struck by lightning.'],
['xeno','Xeno-ooze','liquid','L',13,'#d23bd6 #b52bc4 #f062e8',{visc:.8,glow:[45,5,45],shim:1,food:'star'},'Hums in a key we do not have.','Let ooze look up at the stars, and let the stars fall in.'],
['ink','Ink','liquid','L',11,'#1c1f4a #14173a #282c60',{},'Unwritten stories, bulk quantity.','Dissolve coal in something rude.'],

['steam','Steam','air','G',1,'#e6eff2 #d5e2e7',{a:.5,decay:['water',.0012]},'Water with somewhere to be.','Introduce water to something hot.'],
['cloud','Cloud','air','G',2,'#ffffff #eaf1f6 #dbe6ee',{a:.85},'Rains when it feels like it.','Let steam climb as high as it can.'],
['storm','Storm cloud','air','G',2,'#5f6379 #50546a #71768c',{a:.92},'Makes its own sparks. Handy near mud.','Give a cloud something dirty to brood about.'],
['smoke','Smoke','air','G',1,'#6b6468 #7b7378 #5b5458',{a:.55,decay:['_',.008]},'Fire\'s shadow.','Where there is fire...'],
['fire','Fire','air','E',1,'#ffb02e #ff7a1a #ffe066 #ff4b12',{hot:1,glow:[255,130,40],shim:1},'Always hungry, never full.','Lava near anything that burns.'],
['oxygen','Oxygen','air','G',1,'#bfe9ff #d6f2ff',{a:.55,flam:.5,decay:['_',.0006]},'Plants breathe it out. Fire breathes it in.','Anything green sighs it out by day. So does brine, when shocked.'],
['grump','Grumpgas','air','G',3,'#c8dc6a #b9cf55',{a:.55,decay:['_',.0008]},'Chlorine, in a mood.','Electrocute the sea.'],
['plasma','Plasma','air','E',1,'#ff9cf5 #a7f3ff #ffffff #c08bff',{hot:1,glow:[210,130,255],shim:1,decay:['_',.045]},'The fourth state of matter, and the rudest.','Spark the very air that burns best.'],
['rainbow','Rainbow','air','G',1,'#ff5d5d #ffb13d #fff06a #6be07b #5bb8ff #b98cff',{a:.75,glow:[25,25,25],shim:1,decay:['_',.0012]},'Legend says there is gold wherever it touches metal.','Shine a cloud through crystal, or steam through diamond.'],
['aurora','Aurora','air','G',1,'#5dffb0 #6fe8ff #b58bff #3df0c0',{a:.6,glow:[35,95,75],shim:1,decay:['_',.0004]},'The sky, showing off.','A storm that swallowed stardust.'],
['idea','Idea','air','G',1,'#fff27a #ffffff #ffe23d',{glow:[190,170,60],shim:1,decay:['_',.0009],food:'dream'},'Bright and slippery. A creature that catches one grows up in a hurry.','A dream needs a spark.'],

['algae','Algae','life','F',9,'#3f9b4b #4fae58 #338a41',{food:'leaf'},'The first thing to look at the sun and think: lunch.','Ooze goes swimming.'],
['plankton','Plankton','life','F',10,'#ffd0b0 #ff9f8a #8af0dc',{glow:[8,22,20],shim:1,food:'water'},'Tiny drifters. Everybody\'s favourite snack.','Ooze goes swimming, in the sea.'],
['moss','Moss','life','S',99,'#6fa03a #5f8f2e #82b34a',{flam:.03,burn:'ash',food:'leaf'},'Very slow carpet.','Algae crawls onto land. Or ooze meets rock.'],
['grass','Grass','life','S',99,'#57b03c #45992e #6cc64d',{flam:.08,burn:'ash',food:'leaf'},'Moss, standing up.','Moss finds good soil.'],
['flower','Flower','life','S',99,'#ff5f8f #ffcf3f #ffffff #9a7bff',{flam:.06,burn:'ash',food:'sweet'},'Shouting, in colour.','Wait by the grass, or under a tree.'],
['seed','Seed','life','P',12,'#d8b06a #c49a52 #8a6030',{flam:.03,burn:'ash',food:'leaf'},'A tree, compressed. Try it on different ground.','Flowers drop them. Grass does too.'],
['sprout','Sprout','life','S',99,'#8ee04f #a8f069',{flam:.03,burn:'ash'},'Has plans.','Put a seed in soil.'],
['wood','Wood','life','S',99,'#8a5a34 #7a4e2c #976540',{flam:.015,burn:'coal'},'Tree, the load-bearing part.','Let a sprout grow up.'],
['leaf','Leaves','life','S',99,'#3f9e3a #56b548 #2f8a30 #74c95a',{flam:.06,burn:'ash',food:'leaf'},'Tree, the show-off part.','Let a sprout grow all the way up.'],
['vine','Vine','life','S',99,'#2f7d3c #3d9148',{flam:.06,burn:'ash',food:'leaf'},'Climbs down, for a change.','Old leaves by the water let themselves go.'],
['cactus','Cactus','life','S',99,'#3c8f5a #4aa569 #cfe8a8',{flam:.005,burn:'ash',food:'water'},'A tree with boundaries. Juicy inside.','Plant a seed at the beach.'],
['kelp','Kelp','life','S',99,'#5f7a24 #738f30 #4f691b',{food:'water'},'A forest that waves back.','Plant a seed in the sea.'],
['coral','Coral','life','S',99,'#ff7d6b #ff9f7a #ffc2a8 #f2608f',{food:'water'},'A city built by snacks.','Plankton settles down on sand or rock.'],
['mushroom','Mushroom','life','S',99,'#d9483b #f2efe2 #c23a30 #e8ddc8',{flam:.03,burn:'ash',food:'dream'},'Neither plant nor animal, and smug about it.','Damp wood. Mud or moss will do it.'],
['spore','Spores','life','G',1,'#e6cfa0 #d3b783',{a:.7,flam:.1,decay:['_',.003]},'Mushroom gossip.','Wait near a mushroom.'],
['glowcap','Glowcap','life','S',99,'#5ff5e0 #35d6c8 #b8fff4 #3a6fd0',{glow:[50,180,165],food:'dream'},'A mushroom that remembers being a star.','Sprinkle starlight on a mushroom.'],
['pepper','Fire pepper','life','P',12,'#ff3b1f #e82a12 #ff6a2f #4f9b2f',{glow:[30,6,0],food:'fire'},'Eat one and you may start breathing flames.','A seed raised in the ashes.'],
['zapfruit','Zapfruit','life','P',12,'#ffe93d #fff9a0 #3dc7ff',{glow:[50,48,15],shim:1,food:'volt'},'Tastes like licking a battery. Creatures love it anyway.','Shock a flower.'],
['meat','Mystery meat','life','P',14,'#d8586a #c4465a #f0a0a6',{food:'meat'},'Do not ask.','Cook the ooze before it wakes.'],

['jelly','Jelly','odd','P',13,'#ff7fa8 #ff9dbe #ffb9d0',{a:.8,food:'sweet'},'Wobbles with quiet confidence.','Thin the honey.'],
['mooncheese','Moon cheese','odd','P',14,'#f8f0a0 #ece07e #fff9c4 #d8c95e',{glow:[25,24,10],food:'star'},'So they were right all along. Serve on grass.','Jelly, aged under falling stars.'],
['confetti','Confetti','odd','P',3,'#ff4f79 #ffd23f #3dd6c6 #6c8cff #ffffff',{flam:.05,burn:'ash'},'Nobody knows what we are celebrating.','Gunpowder, disarmed by flowers.'],
['dreamdust','Dream dust','odd','P',6,'#b9a4ff #ffd0f5 #8fb8ff #e7dcff',{glow:[45,35,75],shim:1,food:'dream'},'Shake well before sleeping.','A mushroom gazes into a crystal.'],
['sing','Singing crystal','odd','S',99,'#7ff0ff #ff8af0 #ffffff #a78bff',{glow:[60,50,85],shim:1},'Turn the sound on and wait.','Teach a crystal an alien tune.'],
['eyeglass','Watching glass','odd','S',99,'#ffffff #f4f4f4 #2a1c2e #35c4a8 #ffffff',{shim:1},'It blinks when you do not.','Pour something alien on a window.'],
['nano','Nanomoss','odd','S',99,'#2e5f56 #3ef0a0 #264e48 #1f403c',{glow:[8,40,25],shim:1,food:'volt'},'Writes tiny circuits into whatever it eats.','Alien ooze finds metal delicious.'],
['whisper','Whispergrass','odd','S',99,'#8b4fd9 #a86bf0 #6a37b5 #ff9ff0',{glow:[25,8,40],food:'star'},'Rustles when there is no wind.','Alien ooze seeps into the soil.'],
['spiral','Spiral wood','odd','S',99,'#4a2f8a #ff7fd0 #5d3da6',{glow:[20,6,28],food:'star'},'It grew in a direction we cannot point at.','Plant a seed in stardust.'],
['void','Void','odd','S',99,'#0a0512 #160a26 #05020a',{shim:1},'An absence with an appetite. It gets full, eventually.','Hit volcanic glass with the fourth state.'],
['unwater','Unwater','odd','G',4,'#ff8a3d #ff9f5a #ffb87d',{a:.85,shim:1},'Falls up. Keep away from ordinary water.','Pour water into nothing.'],
['timesand','Time sand','odd','P',21,'#5ff0c0 #ecc872 #3dc9a0 #fff3b8',{glow:[20,45,32],shim:1},'Whatever it touches gets older, quickly.','Let the void nibble a beach.'],
['sun','Tiny sun','odd','S',99,'#fff3a0 #ffd94a #ffffff #ffb52e',{hot:1,glow:[255,215,120],shim:1},'Handle with tongs. Plants adore it.','Gold, taken to extremes with plasma.'],
];
const N = RAW.length + 1, EL = [{key:'_',name:'Nothing',kind:'',den:0,opt:{},cols:['#000']}], ID = {_:0};
for (const r of RAW) { ID[r[0]] = EL.length; EL.push({id:EL.length,key:r[0],name:r[1],group:r[2],kind:r[3],den:r[4],cols:r[5].split(' '),opt:r[6],desc:r[7],riddle:r[8]}); }
const STARTERS = EL.filter(e => e.group === 'basic').map(e => e.id);

// "a+b=c+d chance": a turns into c, b into d. "=" keeps it, "_" is nothing, "*x" is born.
const RECIPES = `
water+lava=steam+obsidian .5|water+soil=_+mud .05|water+salt=brine+_ .12|water+fire=steam+_ .5|water+plasma=steam+_ .3|water+sun=steam+= .05
ice+lava=water+rock .3|ice+fire=water+_ .4|ice+salt=brine+_ .05|ice+plasma=water+_ .5|ice+sun=water+= .1|ice+steam=water+water .05
snow+lava=water+= .5|snow+fire=water+_ .5|snow+water=water+= .02|snow+sun=water+= .1|snow+soil=water+= .0008
sand+lava=glass+= .05|sand+spark=glass+_ .4|sand+plasma=glass+_ .4
soil+lava=ash+= .003|ash+soil=soil+= .01
mud+lava=clay+= .12|mud+fire=clay+= .15|mud+sun=clay+= .02|mud+sand=clay+_ .015|clay+water=mud+= .0008
clay+lava=brick+= .12|clay+fire=brick+= .15|clay+plasma=brick+_ .3
mud+spark=ooze+_ .5|timesand+mud==+ooze .01
ooze+water=algae+= .01|ooze+brine=plankton+= .02|ooze+rock=moss+= .008|ooze+fire=meat+_ .4|ooze+lava=meat+= .15|ooze+stardust=xeno+_ .25
ooze+algae=*blip+_ .05|ooze+oxygen=*blip+_ .06|ooze+plankton=*blip+_ .02
algae+soil=moss+= .01|algae+mud=moss+= .012|algae+rock=moss+= .001|algae+lava=oil+= .15|plankton+lava=oil+= .15|algae+acid=slime+slime .12|algae+brine=plankton+= .0006
moss+soil=grass+= .012|moss+mud=grass+= .02|moss+acid=slime+_ .1|grass+acid=slime+_ .1|leaf+acid=slime+_ .1
brine+spark=grump+oxygen .35|grump+water=acid+= .04|brine+lava=steam+salt .4|brine+fire=steam+_ .3|brine+obsidian=crystal+= .004
metal+water=rust+= .0006|metal+brine=rust+= .003|metal+steam=rust+= .0006|metal+acid=mercury+_ .04
rock+acid=sand+_ .012|clay+acid=mud+_ .02|soil+acid=mud+_ .01|brick+acid=sand+_ .01|concrete+acid=sand+_ .01|meat+acid=bone+_ .25|coal+acid=ink+_ .12|acid+ice=water+water .02
mercury+stardust=gold+_ .15|glass+mercury=mirror+_ .1|rainbow+metal==+gold .04
cloud+ice=snow+= .06|cloud+snow=snow+= .01|cloud+ash=storm+_ .12|cloud+smoke=storm+_ .06|cloud+coal=storm+= .03|cloud+crystal=rainbow+= .05|steam+diamond=rainbow+= .12|steam+crystal=rainbow+= .006|storm+stardust=aurora+_ .15|cloud+stardust=aurora+_ .01
coal+lava=diamond+rock .004|coal+plasma=diamond+_ .3|timesand+coal==+diamond .01|coal+salt=gunpowder+_ .1
gunpowder+flower=confetti+confetti .15|gunpowder+water=mud+_ .004
ash+clay=cement+_ .06|cement+water=concrete+_ .12|cement+brine=concrete+_ .1
seed+soil=sprout+= .02|seed+mud=sprout+= .05|seed+sand=cactus+= .02|seed+ash=pepper+_ .06|seed+brine=kelp+= .05|seed+stardust=spiral+_ .08
flower+spark=zapfruit+_ .5|flower+steam=honey+_ .06|leaf+steam=tea+_ .06|tea+honey=elixir+_ .06|honey+water=jelly+_ .03|honey+brine=jelly+_ .03
wood+mud=mushroom+= .004|wood+moss=mushroom+= .004|spore+wood=mushroom+= .06|spore+mud=mushroom+= .03|spore+moss=mushroom+= .03|spore+soil=mushroom+= .006
leaf+water=vine+= .003|leaf+brine=vine+= .002
mushroom+crystal=dreamdust+= .04|mushroom+stardust=glowcap+_ .15|jelly+stardust=mooncheese+_ .12|dreamdust+spark=idea+_ .4
meat+steam=soup+_ .12|kelp+steam=soup+_ .08|meat+water=soup+= .0006
bone+rock=fossil+= .003|bone+mud=fossil+_ .015|bone+clay=fossil+_ .02|timesand+bone==+fossil .03
plankton+sand=coral+= .012|plankton+rock=coral+= .006
crystal+xeno=sing+_ .12|xeno+glass=_+eyeglass .06|xeno+metal=nano+= .03|xeno+soil=_+whisper .02|xeno+mud=_+whisper .01
xeno+oxygen=*zorp+_ .08|xeno+algae=*zorp+_ .03|xeno+plankton=*zorp+_ .03
mooncheese+grass=*calf+_ .03|fossil+spark=*rebooto+_ .4|clay+dreamdust=*golem+_ .1|metal+timesand=*snail+_ .03
oxygen+spark=plasma+plasma .5|plasma+obsidian=_+void .08|plasma+gold=_+sun .15
sand+void=timesand+= .06|water+void=unwater+= .06|unwater+water=plasma+plasma .3
timesand+rock==+sand .01|timesand+wood==+coal .02|timesand+leaf==+ash .02|timesand+seed==+sprout .05|timesand+ice==+water .03|timesand+sprout==+wood .01
`.trim().split(/[|\n]/).map(s => {
  const [, a, b, c, d, p] = s.match(/^(\w+)\+(\w+)=(=|\*?\w+)\+(=|\*?\w+) ([\d.]+)$/) || (() => { throw Error('bad recipe ' + s); })();
  for (const k of [a, b, c, d]) if (k !== '=' && k[0] !== '*' && !(k in ID)) throw Error('unknown ' + k + ' in ' + s);
  return {a:ID[a], b:ID[b], c:c === '=' ? -1 : c[0] === '*' ? c : ID[c], d:d === '=' ? -1 : ID[d], p:+p};
});
RECIPES.forEach((r, i) => r.i = i);
const REACT = new Array(N * N);
for (const r of RECIPES) { REACT[r.a * N + r.b] = {r, x:r.c, y:r.d}; REACT[r.b * N + r.a] = {r, x:r.d, y:r.c}; }
// Things that happen by waiting or burning rather than by touching: used for hints and the journal.
const NATURAL = {cloud:['steam'],smoke:['fire'],fire:['lava'],ash:['fire','moss'],oxygen:['algae'],flower:['grass'],seed:['grass'],wood:['sprout'],leaf:['sprout'],spore:['mushroom'],coal:['wood','fire'],bone:[]};
