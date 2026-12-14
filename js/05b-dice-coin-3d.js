/* Table Tap — 3D dice and coin
   Draws the d6, d20 and coin as real 3D objects (plain CSS 3D, no libraries) on top of a player's video feed.
   The RESULT is always decided first, by rollFor()/flipFor() in js/05, using the browser's secure random numbers.
   This file only plays an animation that lands on that already-decided result.
   Everyone at the table sees the same tumble, because the random-looking spin is seeded from the roll itself.
   Part 5b of 13. Loaded straight after js/05-feed-gestures-dice.js; it shares the same global scope.
   Declared here: TT_ROLL_SHOW_MS, ttRandInt, ttRollHtml
*/

const TT_ROLL_MS=1700;          // how long the throw/tumble takes
const TT_ROLL_SHOW_MS=6500;     // how long the result stays on the feed before fading
const TT_D6=64, TT_D20_EDGE=58, TT_COIN_R=46, TT_COIN_T=9, TT_COIN_SLATS=28;

/* Fair random whole number from 0 to n-1 using the browser's secure random source (no modulo bias). */
function ttRandInt(n){
  const buf=new Uint32Array(1),limit=Math.floor(4294967296/n)*n;
  do{crypto.getRandomValues(buf)}while(buf[0]>=limit);
  return buf[0]%n;
}

/* ---- tiny vector helpers ---- */
const ttSub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const ttDot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const ttCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const ttLen=a=>Math.sqrt(ttDot(a,a));
const ttNorm=a=>{const l=ttLen(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
const ttF=x=>(Math.abs(x)<1e-9?0:x).toFixed(5);

/* A face is described by its outward direction n and which way is "up" on it. This gives the face's three axes. */
function ttBasis(n,upHint){
  const d=ttNorm([-upHint[0],-upHint[1],-upHint[2]]);   // "down" on the face
  const r=ttNorm(ttCross(d,n));                         // "right" on the face
  return{r,d,n};
}
/* Moves a flat element out onto a face of the solid. */
function ttFaceMatrix(b,dist){
  return 'matrix3d('+[b.r[0],b.r[1],b.r[2],0,b.d[0],b.d[1],b.d[2],0,b.n[0],b.n[1],b.n[2],0,b.n[0]*dist,b.n[1]*dist,b.n[2]*dist,1].map(ttF).join(',')+')';
}
/* Turns the whole solid so that this face points at the viewer, the right way up. */
function ttFaceToFront(b){
  return 'matrix3d('+[b.r[0],b.d[0],b.n[0],0,b.r[1],b.d[1],b.n[1],0,b.r[2],b.d[2],b.n[2],0,0,0,0,1].map(ttF).join(',')+')';
}

/* Same seed in gives the same "random" numbers out, so every player sees the same tumble for the same roll. */
function ttHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function ttRng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function ttRandomSpin(rng){
  const axis=ttNorm([rng()-.5,rng()-.5,rng()-.5]);
  return 'rotate3d('+axis.map(ttF).join(',')+','+Math.round(140+rng()*190)+'deg)';
}

/* ---- d6: a cube with gold pips ---- */
const TT_PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
let ttD6Cache=null;
function ttD6(){
  if(ttD6Cache)return ttD6Cache;
  // opposite faces add up to 7, like a real die
  const defs=[[1,[0,0,1],[0,-1,0]],[6,[0,0,-1],[0,-1,0]],[3,[1,0,0],[0,-1,0]],[4,[-1,0,0],[0,-1,0]],[2,[0,-1,0],[0,0,-1]],[5,[0,1,0],[0,0,1]]];
  const s=TT_D6;
  ttD6Cache={faces:{},html:''};
  defs.forEach(([v,n,up])=>{
    const b=ttBasis(n,up);
    ttD6Cache.faces[v]=b;
    let cells='';for(let c=0;c<9;c++)cells+='<u'+(TT_PIPS[v].includes(c)?' class="on"':'')+'></u>';
    ttD6Cache.html+='<i class="tt-f6" data-face="'+v+'" style="width:'+s+'px;height:'+s+'px;margin:'+(-s/2)+'px 0 0 '+(-s/2)+'px;transform:'+ttFaceMatrix(b,s/2)+'">'+cells+'</i>';
  });
  return ttD6Cache;
}

/* ---- d20: a real icosahedron, built from its 12 corner points ---- */
let ttD20Cache=null;
function ttD20(){
  if(ttD20Cache)return ttD20Cache;
  const p=(1+Math.sqrt(5))/2;
  const V=[[0,1,p],[0,1,-p],[0,-1,p],[0,-1,-p],[1,p,0],[1,-p,0],[-1,p,0],[-1,-p,0],[p,0,1],[p,0,-1],[-p,0,1],[-p,0,-1]];
  const near=(a,b)=>Math.abs(ttLen(ttSub(a,b))-2)<.01;   // neighbouring corners are exactly 2 apart
  const tris=[];
  for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++)if(near(V[i],V[j])&&near(V[j],V[k])&&near(V[i],V[k]))tris.push([V[i],V[j],V[k]]);
  const unit=TT_D20_EDGE/2,a=TT_D20_EDGE,h=a*Math.sqrt(3)/2;
  const faces=tris.map(t=>{
    const g=[(t[0][0]+t[1][0]+t[2][0])/3,(t[0][1]+t[1][1]+t[2][1])/3,(t[0][2]+t[1][2]+t[2][2])/3];
    const n=ttNorm(g);
    return{n,dist:ttLen(g)*unit,basis:ttBasis(n,ttNorm(ttSub(t[0],g))),value:0};
  });
  // opposite faces add up to 21, like a real d20
  const small=[1,6,3,8,5,10,7,2,9,4];let pair=0;
  faces.forEach((f,i)=>{
    if(f.value)return;
    const j=faces.findIndex((o,x)=>x!==i&&!o.value&&ttDot(o.n,f.n)<-.99);
    f.value=small[pair];faces[j].value=21-small[pair];pair++;
  });
  const light=ttNorm([-.45,-.6,.66]),byValue={};
  let html='';
  faces.forEach(f=>{
    byValue[f.value]=f.basis;
    const t=.5+.5*ttDot(f.n,light);
    const mix=(x,y)=>Math.round(x+(y-x)*t);
    const col='rgb('+mix(22,86)+','+mix(66,176)+','+mix(92,186)+')';
    html+='<i class="tt-f20" data-face="'+f.value+'" style="width:'+(a+2)+'px;height:'+(h+2)+'px;margin:'+(-(h+2)/2)+'px 0 0 '+(-(a+2)/2)+'px;background:'+col+';transform:'+ttFaceMatrix(f.basis,f.dist)+' translateY('+(-h/6).toFixed(2)+'px)"><b'+(f.value===6||f.value===9?' data-u':'')+'>'+f.value+'</b></i>';
  });
  ttD20Cache={faces:byValue,html};
  return ttD20Cache;
}

/* ---- coin: a disc with a ridged edge, gold H on one side and gold T on the other ---- */
let ttCoinHtml='';
function ttCoin(){
  if(ttCoinHtml)return ttCoinHtml;
  const R=TT_COIN_R,T=TT_COIN_T,N=TT_COIN_SLATS,w=2*R*Math.tan(Math.PI/N)+1;
  let edge='';
  for(let i=0;i<N;i++)edge+='<i class="tt-edge'+(i%2?' alt':'')+'" style="width:'+w.toFixed(2)+'px;height:'+T+'px;margin:'+(-T/2)+'px 0 0 '+(-w/2).toFixed(2)+'px;transform:rotateZ('+(i*360/N).toFixed(2)+'deg) translateY('+(-R+.5)+'px) rotateX(90deg)"></i>';
  ttCoinHtml=edge
    +'<i class="tt-coin-face" style="width:'+2*R+'px;height:'+2*R+'px;margin:'+-R+'px 0 0 '+-R+'px;transform:translateZ('+T/2+'px)"><b>H</b><small>HEADS</small></i>'
    +'<i class="tt-coin-face" style="width:'+2*R+'px;height:'+2*R+'px;margin:'+-R+'px 0 0 '+-R+'px;transform:rotateX(180deg) translateZ('+T/2+'px)"><b>T</b><small>TAILS</small></i>';
  return ttCoinHtml;
}

/* ---- remembers when each roll was first drawn, so a redraw part-way through carries on instead of restarting ---- */
const ttRollStarts={};
function ttRollElapsed(key){
  const now=performance.now();
  if(!(key in ttRollStarts)){
    const keys=Object.keys(ttRollStarts);
    if(keys.length>40)delete ttRollStarts[keys[0]];
    ttRollStarts[key]=now;
  }
  return Math.min(now-ttRollStarts[key],TT_ROLL_SHOW_MS+500);
}

/* Returns the markup for one roll result on one player's feed. Called from renderPlayers(). */
function ttRollHtml(p,r){
  const key=p.id+':'+(p.rollUpdatedAt||0)+':'+r.shape+':'+r.text;
  const rng=ttRng(ttHash(key));
  const late=-Math.round(ttRollElapsed(key))+'ms';
  const hold=-Math.round(ttRollElapsed(key))+'ms';
  let inner,label,vars='';
  if(r.shape==='coin'){
    const heads=r.text==='H';
    const spins=3+Math.floor(rng()*3);                       // 3 to 5 full turns, plus a half turn if it lands on tails
    vars='--spin:'+(spins*360+(heads?0:180))+'deg;';
    inner='<div class="tt-tilt"><div class="tt-coin tt-flip" style="'+vars+'animation-delay:'+late+'">'+ttCoin()+'</div></div>';
    label=heads?'Heads':'Tails';
  }else{
    const six=r.shape==='d6',v=Math.max(1,Math.min(six?6:20,parseInt(r.text,10)||1));
    const solid=six?ttD6():ttD20();
    const tilt=six?'rotateX(-24deg) rotateY(-26deg) ':'rotateX(-12deg) rotateY(14deg) ';
    vars='--s0:'+ttRandomSpin(rng)+';--s1:'+ttRandomSpin(rng)+';--s2:'+ttRandomSpin(rng)+';--s3:'+ttRandomSpin(rng)+';--f:'+tilt+ttFaceToFront(solid.faces[v])+';';
    inner='<div class="tt-tilt"><div class="tt-die tt-tumble" style="'+vars+'animation-delay:'+late+'">'+solid.html+'</div></div>';
    label='Rolled '+v;
  }
  return '<div class="tt-hold" style="animation-delay:'+hold+'"><div class="tt-roll3d '+r.shape+'"><div class="tt-shadow" style="animation-delay:'+late+'"></div><div class="tt-toss'+(r.shape==='coin'?' coin-toss':'')+'" style="animation-delay:'+late+'">'+inner+'</div></div><div class="tt-roll-label" style="animation-delay:'+hold+'">'+label+'</div></div>';
}
