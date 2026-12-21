/* Table Tap — Room buttons, shortcuts, layout
   Demo room, join/leave/end buttons, Space and arrow-key shortcuts, layout buttons, cameraFor().
   Part 6 of 13. index.html loads js/01 … js/13 in this order; they share one global scope, so keep the order.
   Declared here: function ttInviteUrl, function copySeatInvite, function setRoomLayout, function cameraFor
*/
/* ===== end of file header; everything below is the original code, unchanged ===== */

$('demoRoom').onclick=()=>{code='MT-4821';$('sidebarTableCode').textContent=code;makePlayers(['Mike','Chloe','Matt','Taylor']);
const demoCommanders=[
{name:'Ghalta, Primal Hunger',identity:'G',commanderClass:'commander-green'},
{name:'Nelly Borca, Impulsive Accuser',identity:'RW',commanderClass:'commander-multicolor'},
{name:'Etali, Primal Conqueror',identity:'R',commanderClass:'commander-red'},
{name:'Nethroi, Apex of Death',identity:'WBG',commanderClass:'commander-multicolor'}
];
players.forEach((p,i)=>{p.commanders=[demoCommanders[i].name,''];p.commanderSlots=[{...demoCommanders[i],image:'',text:''},null];p.commander=p.commanderSlots[0];p.commanderIdentity=demoCommanders[i].identity;p.commanderClass=demoCommanders[i].commanderClass});
renderPlayers();cards=[];renderCards();renderContractOptions();renderContracts();page('room');
demoCommanders.forEach(async(c,i)=>{try{let d=await scryfallFetch('https://api.scryfall.com/cards/named?exact='+encodeURIComponent(c.name));players[i].commanderSlots[0]={name:d.name,image:d.image_uris?.art_crop||d.image_uris?.normal||d.card_faces?.[0]?.image_uris?.art_crop||'',identity:(d.color_identity||[]).join(''),text:d.oracle_text||'',type:d.type_line||''};updateCommanderIdentity(i);renderPlayers()}catch(e){}});};
/* Dashboard "Join a table": accepts a room code (MT-123456, any case, or just the digits) or a pasted invite link, then opens the same join steps an invite link uses (sign in or guest, name, play or watch). */
function ttParseRoomCode(raw){
 let v=String(raw||'').trim();if(!v)return '';
 try{const u=new URL(v);const j=u.searchParams.get('join');if(j)v=j}catch(e){}
 v=v.toUpperCase().replace(/\s+/g,'');
 if(/^\d{4,}$/.test(v))v='MT-'+v;
 return /^MT-\d{4,}$/.test(v)?v:'';
}
$('joinRoom').onclick=()=>{
 const raw=$('joinCode').value.trim();if(!raw){toast('Enter a room code first');$('joinCode').focus();return}
 const roomCode=ttParseRoomCode(raw);if(!roomCode){toast('That does not look like a room code. It should look like MT-123456');$('joinCode').focus();return}
 const name=($('joinName').value||'').trim();
 ttBeginJoinFlow(roomCode);
 if(name)$('joinDisplayName').value=name;
};
function ttInviteUrl(roomCode){return window.location.origin+'/?join='+encodeURIComponent(roomCode)}
async function copySeatInvite(){
 const roomCode=String(code||$('sidebarTableCode')?.textContent||'').trim();
 if(!roomCode){toast('No table invite code is available');return}
 const url=ttInviteUrl(roomCode);
 try{
  if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);toast('Invite link copied — send it to your player')}
  else{const field=document.createElement('textarea');field.value=url;field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();const copied=document.execCommand('copy');field.remove();if(!copied)throw new Error('Clipboard access unavailable');toast('Invite link copied — send it to your player')}
 }catch(error){console.warn('Invite link clipboard failed:',error);toast('Copy failed. Invite link: '+url)}
}
$('copyCode').onclick=copySeatInvite;
/* Copies just the table code (e.g. MT-482113) so it can be pasted into the dashboard's Join a table box. */
async function copyTableCode(){
 const roomCode=String(code||$('sidebarTableCode')?.textContent||'').trim();
 if(!roomCode){toast('No table code is available');return}
 try{
  if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(roomCode)}
  else{const field=document.createElement('textarea');field.value=roomCode;field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();const copied=document.execCommand('copy');field.remove();if(!copied)throw new Error('Clipboard access unavailable')}
  toast('Table code copied: '+roomCode);
 }catch(error){console.warn('Table code clipboard failed:',error);toast('Copy failed. Table code: '+roomCode)}
}
$('copyTableCode').onclick=copyTableCode;

$('leaveRoom').onclick=async()=>{try{if(ttRoomId&&ttSupabase)await ttSupabase.rpc('leave_table_tap_room',{target_room:ttRoomId})}catch(e){toast('Could not leave table cleanly: '+(e.message||e))}ttStopRoomHeartbeat();localStorage.removeItem('tableTapRoomSession');if(ttChannel){ttSupabase.removeChannel(ttChannel);ttChannel=null}Object.values(ttPeers).forEach(peer=>{try{peer.close()}catch(e){}});ttPeers={};ttRemoteStreams={};ttPendingIce={};ttHelloSeen=new Set();if(typeof ttClearSpectatorAudio==='function')ttClearSpectatorAudio();document.body.classList.remove('tt-spectator');ttResetTableContents();ttRoomId=null;ttIsSpectator=false;ttIsRoomCreator=false;$('endRoom').hidden=true;ttSpectators=[];players=[];page('home')};
$('endRoom').onclick=async()=>{if(!ttIsRoomCreator||!ttRoomId||!ttSupabase)return;if(!confirm('End this session for everyone? All players and spectators will be returned to the dashboard.'))return;const button=$('endRoom');button.disabled=true;button.textContent='Ending session…';try{const {error}=await ttSupabase.rpc('end_table_tap_room',{target_room:ttRoomId});if(error)throw error;ttHandleRoomClosed({message:'You ended the session'});}catch(e){toast('Could not end session: '+(e.message||e));}finally{button.disabled=false;button.textContent='End current session'}};
document.addEventListener('keydown',e=>{if(e.code!=='Space'||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;const t=e.target;if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;if(!document.getElementById('room')?.classList.contains('hidden')){e.preventDefault();advanceTurn()}});
/* Arrow keys change the life total of the seat that belongs to THIS browser: Right = +1, Left = -1. */
document.addEventListener('keydown',e=>{if((e.key!=='ArrowRight'&&e.key!=='ArrowLeft')||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;const t=e.target;if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;if(document.getElementById('room')?.classList.contains('hidden')||ttIsSpectator)return;const i=ttLocalPlayerIndex();if(i<0||!players[i])return;e.preventDefault();changeLife(i,e.key==='ArrowRight'?1:-1)});


function setRoomLayout(mode){layout=mode==='big-picture'?'big-picture':mode==='focus'?'focus':'grid';document.querySelectorAll('[data-layout]').forEach(x=>{const selected=x.dataset.layout===layout;x.classList.toggle('selected',selected);x.setAttribute('aria-pressed',String(selected))})}
document.querySelectorAll('[data-layout]').forEach(b=>b.onclick=()=>{setRoomLayout(b.dataset.layout);renderPlayers();ttAttachMedia();requestAnimationFrame(()=>players.forEach((p,i)=>ttPositionFeedTokens(i)));toast(layout==='big-picture'?'Big Picture View selected':layout==='focus'?'Focus View selected: showing whoever\'s turn it is':'Grid view selected')});
/* Left panel pop-outs (counters, turn order, contracts) use fixed positioning so the scrolling left panel cannot clip them.
   Each one opens beside the left panel (clear of its scrollbar) when the pointer or keyboard focus reaches its button,
   and closes a moment after the pointer leaves, so crossing the scrollbar gap does not close it. */
function ttPlaceSidePopover(tool){
 const pop=tool&&tool.querySelector(':scope>.side-popover'),side=document.querySelector('.sidebar');if(!pop||!side||window.innerWidth<=560)return;
 const r=tool.getBoundingClientRect(),h=pop.offsetHeight,vh=window.innerHeight;
 pop.style.setProperty('left',Math.round(side.getBoundingClientRect().right)+'px','important');
 pop.style.setProperty('top',Math.round(Math.max(8,Math.min(r.top,vh-h-8)))+'px','important');
}
(function(){
 const side=document.querySelector('.sidebar');if(!side)return;
 const tools=[...side.querySelectorAll('.side-tool')].filter(t=>t.querySelector(':scope>.side-popover'));
 tools.forEach(tool=>{
  let timer;
  const open=()=>{clearTimeout(timer);tools.forEach(o=>{if(o!==tool)o.classList.remove('tt-open')});tool.classList.add('tt-open');ttPlaceSidePopover(tool)};
  const close=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(!tool.matches(':hover'))tool.classList.remove('tt-open')},400)};
  tool.addEventListener('pointerenter',open);tool.addEventListener('pointerleave',close);
  tool.addEventListener('focusin',open);tool.addEventListener('focusout',close);
 });
 side.addEventListener('scroll',()=>tools.forEach(t=>{if(t.classList.contains('tt-open'))ttPlaceSidePopover(t)}),{passive:true});
})();
async function cameraFor(i){try{if(i<0||!players[i]||players[i].ownerId!==ttUserId)throw new Error('Your camera can only be assigned to your own player seat.');if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera access requires HTTPS or localhost.');if(localStream)return;localStream=await navigator.mediaDevices.getUserMedia({video:(()=>{const phone=window.matchMedia&&matchMedia('(pointer:coarse)').matches&&Math.min(screen.width||innerWidth,innerWidth)<=900;return {facingMode:{ideal:(typeof ttCameraFacing==='function'?ttCameraFacing():'user')},width:{ideal:phone?1280:1920},height:{ideal:phone?720:1080},frameRate:{ideal:30,max:30}}})(),audio:true});localStream.getAudioTracks().forEach(t=>t.enabled=false);localStream.getVideoTracks().forEach(t=>{try{t.contentHint='detail'}catch(e){}});players[i].feed='local';ttMicEnabled=false;await Promise.all(Object.entries(ttPeers).map(async([id,pc])=>{await ttAddLocalTracks(pc);if(ttIsOfferer(id))await ttMakeOffer(id);else await ttSendRtc(id,{type:'renegotiate'})}));await ttSendRtc('*',{type:'camera-ready'});renderPlayers();ttAttachMedia();setTimeout(ttTuneSenders,1500);toast('Camera connected · microphone muted by default')}catch(e){toast(e.message||'Could not access camera')}}