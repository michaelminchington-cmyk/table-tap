/* Table Tap — video quality, camera settings menu
   Part 11b of 13. Loaded straight after js/11-video-webrtc.js; shares the same global scope.
   Declared here: TT_QUALITY_TIERS, ttQualityOut, ttQualityIn, ttApplyVideoQuality, ttUpdateQualityHints, ttHandleQualityHint,
                  ttQualityNoteTrouble, ttToggleCogMenu, ttCloseCogMenu, ttRefreshCogMenu

   What this does, in plain English
   - Every player sends their camera to every other player. On a slow connection that is too much, so the picture is
     made smaller ("quality") when needed. Four levels: High (1080p), Balanced (720p), Data saver (480p) and a tiny
     Thumbnail (360p) that is only used for feeds you are not looking at.
   - "Auto" (the default) starts sensibly for the size of the table, watches for lost data on each connection, steps the
     quality down when the connection struggles, and slowly steps back up when it has been healthy for a while.
   - The same setting exists on every player's panel. On your own panel it limits what you SEND. On someone else's panel it
     limits what you RECEIVE from them (your browser asks their browser to send you a smaller picture).
   - In Big Picture and Focus view, the feeds you are not looking at are automatically requested as small thumbnails.
*/

const TT_QUALITY_TIERS=[
  {id:'high',     label:'High · 1080p',      height:1080,kbps:3000,fps:30,pref:'maintain-resolution'},
  {id:'balanced', label:'Balanced · 720p',   height:720, kbps:1500,fps:30,pref:'maintain-resolution'},
  {id:'saver',    label:'Data saver · 480p', height:480, kbps:700, fps:24,pref:'balanced'},
  {id:'thumb',    label:'Thumbnail · 360p',  height:360, kbps:350, fps:15,pref:'balanced'}
];
const TT_QUALITY_TOTAL_KBPS=8000;                       // most we will try to send, split across everyone who watches us
const TT_QUALITY_CHOICES=['auto','high','balanced','saver'];

let ttQualityOut='auto';                                  // what I send: auto | high | balanced | saver (remembered on this device)
try{const saved=localStorage.getItem('tableTapQualityOut');if(TT_QUALITY_CHOICES.includes(saved))ttQualityOut=saved}catch(e){}
const ttQualityIn={};                                     // what I ask each player to send ME, by their id (this visit only)
const ttPeerHint={};                                      // what each player has asked ME to send THEM: none | balanced | saver | thumb
let ttAutoOutTier=null;                                   // auto mode: current tier index for what I send (0 high … 2 saver)
const ttAutoInTier={};                                    // auto mode: current tier index I want from each player
const ttQ={outBad:0,outGood:0,outChanged:0,inBad:{},inGood:{},inChanged:{}};

function ttQualityTierIndex(id){return Math.max(0,TT_QUALITY_TIERS.findIndex(t=>t.id===id))}
function ttPeerCount(){return Math.max(1,Object.keys(ttPeers).length)}

/* The tier I am sending at right now (before any request from the receiving player lowers it further). */
function ttOutBaseTier(){
  if(ttQualityOut!=='auto')return ttQualityTierIndex(ttQualityOut);
  if(ttAutoOutTier===null)ttAutoOutTier=ttPeerCount()<=2?0:1;   // big tables start lower; small tables start high
  return ttAutoOutTier;
}
function ttHintTierIndex(want){return want==='balanced'?1:want==='saver'?2:want==='thumb'?3:0}

/* Applies the right quality to every connection I send on. Safe to call as often as you like: it only touches a connection when something changed. */
async function ttApplyVideoQuality(){
  const base=ttOutBaseTier(),peers=ttPeerCount();
  for(const [id,pc] of Object.entries(ttPeers)){
    const tierIndex=Math.max(base,ttHintTierIndex(ttPeerHint[id]));
    const tier=TT_QUALITY_TIERS[tierIndex];
    for(const sender of pc.getSenders()){
      if(!sender.track||sender.track.kind!=='video')continue;
      try{
        const trackHeight=(sender.track.getSettings&&sender.track.getSettings().height)||1080;
        const scale=Math.max(1,trackHeight/tier.height);
        const kbps=Math.max(250,Math.min(tier.kbps,Math.round(TT_QUALITY_TOTAL_KBPS/peers)));
        const key=[tierIndex,scale.toFixed(2),kbps].join('|');
        if(sender._ttQ===key)continue;
        const p=sender.getParameters();
        if(!p.encodings||!p.encodings.length)p.encodings=[{}];
        p.encodings[0].maxBitrate=kbps*1000;
        p.encodings[0].scaleResolutionDownBy=scale;
        p.encodings[0].maxFramerate=tier.fps;
        p.degradationPreference=tier.pref;
        await sender.setParameters(p);
        sender._ttQ=key;
      }catch(e){console.warn('Could not set video quality:',e&&e.message||e)}
    }
  }
}

/* What I want each other player to send me, as a request they can read. */
function ttDesiredHint(id){
  const pref=ttQualityIn[id]||'auto';
  const index=players.findIndex(p=>p&&p.ownerId===id);
  let featured=true;
  if(layout!=='grid'){
    const focused=layout==='focus'?active:(Number.isInteger(bigPicturePlayerIndex)&&players[bigPicturePlayerIndex]&&!players[bigPicturePlayerIndex].emptySeat?bigPicturePlayerIndex:active);
    featured=index===focused;
  }
  if(pref==='high')return 'none';
  if(pref==='balanced')return 'balanced';
  if(pref==='saver')return 'saver';
  if(!featured)return 'thumb';                            // Auto, and I am not looking at this feed
  const t=ttAutoInTier[id]||0;return t===1?'balanced':t>=2?'saver':'none';
}
/* Tells each player what I would like from them, but only when it has changed. */
function ttUpdateQualityHints(){
  if(!ttRoomId||!ttUserId)return;
  players.forEach(p=>{
    if(!p||!p.ownerId||p.ownerId===ttUserId)return;
    const id=p.ownerId,pc=ttPeers[id];if(!pc)return;
    const want=ttDesiredHint(id);
    if(pc._ttHintSent===want)return;
    pc._ttHintSent=want;
    ttSendRtc(id,{type:'quality-hint',want});
  });
}
/* Another player asked me to send them a smaller picture (or lifted that request). */
function ttHandleQualityHint(from,want){
  ttPeerHint[from]=['balanced','saver','thumb'].includes(want)?want:'none';
  ttApplyVideoQuality();
}

/* Called when a connection keeps failing: lower my own quality one step (at most once a minute) since a heavy stream is a common cause. */
function ttQualityNoteTrouble(){
  if(ttQualityOut!=='auto')return;
  if(Date.now()-ttQ.outChanged<60000)return;
  const base=ttOutBaseTier();
  if(base<2){ttAutoOutTier=base+1;ttQ.outChanged=Date.now();ttQ.outBad=0;ttQ.outGood=0;ttApplyVideoQuality()}
}

/* ---- Auto mode: every 4 seconds, look at how each connection is doing ---- */
async function ttQualityMonitor(){
  if(!ttRoomId||!ttUserId)return;
  let outBad=false,outAllGood=true,anyOut=false;
  for(const [id,pc] of Object.entries(ttPeers)){
    if(pc.connectionState!=='connected')continue;
    let stats;try{stats=await pc.getStats()}catch(e){continue}
    let reason='none',fractionLost=0,rtt=0,inLost=0,inRecv=0,hasIn=false,hasOut=false;
    stats.forEach(r=>{
      if(r.type==='outbound-rtp'&&r.kind==='video'){hasOut=true;reason=r.qualityLimitationReason||'none'}
      else if(r.type==='remote-inbound-rtp'&&r.kind==='video'){fractionLost=Math.max(fractionLost,r.fractionLost||0);rtt=Math.max(rtt,r.roundTripTime||0)}
      else if(r.type==='inbound-rtp'&&r.kind==='video'){hasIn=true;inLost=r.packetsLost||0;inRecv=r.packetsReceived||0}
    });
    if(hasOut){
      anyOut=true;
      if(fractionLost>0.05||reason==='bandwidth'||rtt>0.5)outBad=true;
      if(!(fractionLost<0.01&&reason==='none'&&rtt<0.25))outAllGood=false;
    }
    if(hasIn&&(ttQualityIn[id]||'auto')==='auto'){
      const prev=pc._ttInPrev||{lost:inLost,recv:inRecv};
      const dLost=Math.max(0,inLost-prev.lost),dRecv=Math.max(0,inRecv-prev.recv);
      pc._ttInPrev={lost:inLost,recv:inRecv};
      const loss=dLost+dRecv>20?dLost/(dLost+dRecv):0;
      const tier=ttAutoInTier[id]||0;
      if(loss>0.05){ttQ.inBad[id]=(ttQ.inBad[id]||0)+1;ttQ.inGood[id]=0}
      else if(loss<0.01){ttQ.inGood[id]=(ttQ.inGood[id]||0)+1;ttQ.inBad[id]=0}
      if((ttQ.inBad[id]||0)>=2&&tier<2){ttAutoInTier[id]=tier+1;ttQ.inBad[id]=0;ttQ.inChanged[id]=Date.now()}
      else if((ttQ.inGood[id]||0)>=12&&tier>0&&Date.now()-(ttQ.inChanged[id]||0)>90000){ttAutoInTier[id]=tier-1;ttQ.inGood[id]=0;ttQ.inChanged[id]=Date.now()}
    }
  }
  if(ttQualityOut==='auto'&&anyOut){
    const base=ttOutBaseTier();
    if(outBad){ttQ.outBad++;ttQ.outGood=0}else if(outAllGood){ttQ.outGood++;ttQ.outBad=0}
    if(ttQ.outBad>=2&&base<2){ttAutoOutTier=base+1;ttQ.outBad=0;ttQ.outChanged=Date.now();ttApplyVideoQuality()}
    else if(ttQ.outGood>=12&&base>0&&Date.now()-ttQ.outChanged>90000){ttAutoOutTier=base-1;ttQ.outGood=0;ttQ.outChanged=Date.now();ttApplyVideoQuality()}
  }
  ttUpdateQualityHints();
}
setInterval(ttQualityMonitor,4000);

/* ---- The cog menu: one floating panel shared by every player panel, so it never gets clipped or redrawn away ---- */
let ttCogIndex=null;
function ttCogQualityOptions(selected){
  const names={auto:'Auto',high:'High · 1080p',balanced:'Balanced · 720p',saver:'Data saver · 480p'};
  return TT_QUALITY_CHOICES.map(c=>'<option value="'+c+'"'+(c===selected?' selected':'')+'>'+names[c]+'</option>').join('');
}
/* Front / back camera (phones). The choice is remembered on this device. */
function ttCameraFacing(){try{return localStorage.getItem('tableTapCameraFacing')==='environment'?'environment':'user'}catch(e){return 'user'}}
function ttCanChooseCamera(){return !!(window.matchMedia&&matchMedia('(pointer:coarse)').matches)&&!!navigator.mediaDevices?.getUserMedia}
async function ttSetCameraFacing(mode){
  mode=mode==='environment'?'environment':'user';
  try{localStorage.setItem('tableTapCameraFacing',mode)}catch(e){}
  if(!localStream)return;
  const old=localStream.getVideoTracks()[0];
  const base={width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}};
  let fresh=null;
  try{fresh=await navigator.mediaDevices.getUserMedia({video:{...base,facingMode:{exact:mode}},audio:false})}
  catch(e){
    try{if(old)old.stop();fresh=await navigator.mediaDevices.getUserMedia({video:{...base,facingMode:{ideal:mode}},audio:false})}
    catch(e2){toast('Could not switch camera'+(e2&&e2.name==='NotReadableError'?' (another app may be using it)':''));return}
  }
  const track=fresh.getVideoTracks()[0];if(!track)return;
  try{track.contentHint='detail'}catch(e){}
  if(old){try{localStream.removeTrack(old)}catch(e){}try{old.stop()}catch(e){}}
  localStream.addTrack(track);
  await Promise.all(Object.values(ttPeers).map(async pc=>{for(const sd of pc.getSenders()){if(sd.track&&sd.track.kind==='video'||(!sd.track&&sd._ttWasVideo)){try{await sd.replaceTrack(track);sd._ttQ=null}catch(e){}}}}));
  ttAttachMedia();ttApplyVideoQuality();ttRefreshCogMenu();
  toast(mode==='environment'?'Using the back camera':'Using the front camera');
}
function ttRenderCogMenu(){
  let menu=document.getElementById('ttCogMenu');
  const p=ttCogIndex===null?null:players[ttCogIndex];
  if(!p||p.emptySeat){if(menu)menu.classList.add('hidden');return}
  if(!menu){
    menu=document.createElement('div');menu.id='ttCogMenu';menu.className='tt-cog-menu hidden';menu.setAttribute('role','dialog');
    menu.addEventListener('pointerdown',e=>e.stopPropagation());
    menu.addEventListener('click',e=>e.stopPropagation());
    document.body.appendChild(menu);
  }
  const i=ttCogIndex,mine=p.ownerId===ttUserId;
  const selected=mine?ttQualityOut:(ttQualityIn[p.ownerId]||'auto');
  const zoom=p.feedZoom||feedZoomLevels[i]||1;
  const note=mine?'What you send to the table. Auto (recommended) lowers it when your connection struggles.':'What you receive from '+esc(p.name||'this player')+'. Auto (recommended) lowers it for you if your connection struggles.';
  menu.setAttribute('aria-label','Camera settings for '+(p.name||'player'));
  menu.innerHTML=
    '<div class="tt-cog-title">Camera settings · '+esc(p.name||'Player')+'</div>'
   +'<label class="tt-cog-row"><span class="tt-cog-label">Camera quality</span><select id="ttCogQuality" aria-label="Camera quality">'+ttCogQualityOptions(selected)+'</select></label>'
   +'<div class="tt-cog-note">'+note+'</div>'
   +(mine&&localStream&&ttCanChooseCamera()?'<label class="tt-cog-row"><span class="tt-cog-label">Camera</span><select id="ttCogFacing" aria-label="Front or back camera"><option value="user"'+(ttCameraFacing()==='user'?' selected':'')+'>Front camera</option><option value="environment"'+(ttCameraFacing()==='environment'?' selected':'')+'>Back camera</option></select></label>':'')
   +'<div class="tt-cog-row"><span class="tt-cog-label">Flip camera</span><span class="tt-cog-flips"><button type="button" class="tt-cog-flip'+(p.feedFlipX?' active':'')+'" data-axis="x" aria-pressed="'+!!p.feedFlipX+'" title="Flip left to right">↔ Left/right</button><button type="button" class="tt-cog-flip'+(p.feedFlipY?' active':'')+'" data-axis="y" aria-pressed="'+!!p.feedFlipY+'" title="Flip top to bottom">↕ Up/down</button></span></div>'
   +'<label class="tt-cog-row"><span class="tt-cog-label">Zoom</span><span class="tt-cog-zoom"><input id="ttCogZoom" type="range" min="1" max="2.5" step="0.1" value="'+zoom+'" aria-label="Video feed zoom"><output id="ttCogZoomValue">'+Number(zoom).toFixed(1)+'×</output></span></label>'
   +'<button type="button" class="tt-cog-refresh" id="ttCogRefresh">↻ Refresh feed</button>'
   +(!mine&&ttIsRoomCreator&&p.ownerId?'<button type="button" class="tt-cog-kick" id="ttCogKick">Kick player</button>':'');
  const sel=menu.querySelector('#ttCogQuality');
  sel.onchange=()=>{
    const v=TT_QUALITY_CHOICES.includes(sel.value)?sel.value:'auto';
    if(mine){ttQualityOut=v;try{localStorage.setItem('tableTapQualityOut',v)}catch(e){}ttQ.outBad=0;ttQ.outGood=0;ttApplyVideoQuality();toast('Camera quality: '+sel.options[sel.selectedIndex].text)}
    else{ttQualityIn[p.ownerId]=v;if(v==='auto'){delete ttAutoInTier[p.ownerId]}ttUpdateQualityHints();toast('Quality from '+(p.name||'player')+': '+sel.options[sel.selectedIndex].text)}
  };
  const facing=menu.querySelector('#ttCogFacing');if(facing)facing.onchange=()=>ttSetCameraFacing(facing.value);
  menu.querySelectorAll('.tt-cog-flip').forEach(b=>b.onclick=()=>{toggleFeedFlip(i,b.dataset.axis);ttRenderCogMenu()});
  const z=menu.querySelector('#ttCogZoom'),zv=menu.querySelector('#ttCogZoomValue');
  z.oninput=()=>{setFeedZoom(i,z.value);zv.textContent=Number(z.value).toFixed(1)+'×'};
  const kick=menu.querySelector('#ttCogKick');if(kick)kick.onclick=()=>ttArmKickButton(kick,p.name,()=>{ttKickPlayer(p.ownerId,p.name);ttCloseCogMenu()});
  menu.querySelector('#ttCogRefresh').onclick=()=>{ttReconnectVideo(i);ttCloseCogMenu()};
  menu.classList.remove('hidden');
  ttPositionCogMenu();
}
function ttPositionCogMenu(){
  const menu=document.getElementById('ttCogMenu');if(!menu||menu.classList.contains('hidden')||ttCogIndex===null)return;
  const btn=document.querySelector('.feed-cog-button[data-cog="'+ttCogIndex+'"]');
  if(!btn){ttCloseCogMenu();return}
  const r=btn.getBoundingClientRect(),w=menu.offsetWidth||280,h=menu.offsetHeight||240;
  let left=Math.min(Math.max(8,r.right-w),window.innerWidth-w-8);
  let top=r.top-h-8;if(top<8)top=Math.min(r.bottom+8,window.innerHeight-h-8);
  menu.style.left=left+'px';menu.style.top=top+'px';
  document.querySelectorAll('.feed-cog-button').forEach(b=>{const on=Number(b.dataset.cog)===ttCogIndex;b.classList.toggle('active',on);b.setAttribute('aria-expanded',String(on))});
}
function ttToggleCogMenu(i,event){
  if(event){event.stopPropagation();event.preventDefault()}
  if(ttCogIndex===i){ttCloseCogMenu();return}
  ttCogIndex=i;ttRenderCogMenu();
}
function ttCloseCogMenu(){
  ttCogIndex=null;
  const menu=document.getElementById('ttCogMenu');if(menu)menu.classList.add('hidden');
  document.querySelectorAll('.feed-cog-button').forEach(b=>{b.classList.remove('active');b.setAttribute('aria-expanded','false')});
}
/* Called after the player panels are redrawn: keep the open menu attached to its cog. */
function ttRefreshCogMenu(){if(ttCogIndex!==null)ttRenderCogMenu()}
document.addEventListener('pointerdown',e=>{if(ttCogIndex!==null&&!e.target.closest('.feed-cog-button,#ttCogMenu'))ttCloseCogMenu()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ttCogIndex!==null)ttCloseCogMenu()});
window.addEventListener('resize',()=>ttPositionCogMenu());
