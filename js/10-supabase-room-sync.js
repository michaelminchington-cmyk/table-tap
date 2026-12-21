/* Table Tap — Supabase connection and room sync
   Supabase client, heartbeat, room events, roster, create/join table, rooms closing.
   Part 10 of 13. index.html loads js/01 … js/13 in this order; they share one global scope, so keep the order.
   Declared here: const TT_SUPABASE_URL, const TT_SUPABASE_KEY, let ttSupabase, let ttRoomId, let ttChannel, let ttApplying, let ttSyncTimer, let ttUserId, let ttHeartbeatTimer, let ttPollingTimer, let ttLastEventId, let ttPollingBusy, let ttIsRoomCreator, let ttConnectPromise, let ttAuthListenerRegistered, let ttSeatCount, let ttSupabaseLoader, function ttLoadSupabaseClient, function ttConnect, function ttTouchRoom, function ttStartRoomHeartbeat, function ttStopRoomHeartbeat, function ttHandleRoomClosed, function ttPollRoomEvents, function ttStartRoomPolling, function renderSpectatorRoster, function ttApplyRoster, function ttAcceptOpenSeat, function ttSnapshot, const ttSeenLifeEffects, function ttPublish, function ttApply, function ttSubscribe, function ttCreateRoom, function ttGenerateRoomCode, function ttHandleCreateTable, function ttJoinRoom, let ttPendingInviteCode, function ttBeginJoinFlow, function ttShowJoinNameStep
*/
/* ===== end of file header; everything below is the original code, unchanged ===== */


/* Table Tap shared-room sync */
const TT_SUPABASE_URL='https://qsynaycoohhsgithytnx.supabase.co';
const TT_SUPABASE_KEY='sb_publishable_LQucZxpTbuyuzZjmjyTxuA_6HL8wLK-';
let ttSupabase=null,ttRoomId=null,ttChannel=null,ttApplying=false,ttSyncTimer=null,ttUserId=null,ttHeartbeatTimer=null,ttPollingTimer=null,ttLastEventId=0,ttPollingBusy=false,ttIsRoomCreator=false,ttConnectPromise=null;
let ttAuthListenerRegistered=false;
let ttSeatCount=4;
let ttSupabaseLoader=null;
async function ttLoadSupabaseClient(){
 if(window.supabase?.createClient)return window.supabase;
 if(ttSupabaseLoader)return ttSupabaseLoader;
 ttSupabaseLoader=(async()=>{
  const sources=[
   'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
   'https://unpkg.com/@supabase/supabase-js@2'
  ];
  const failures=[];
  for(const src of sources){
   try{
    await new Promise((resolve,reject)=>{
     const script=document.createElement('script');
     script.src=src;script.async=true;script.crossOrigin='anonymous';
     script.onload=()=>window.supabase?.createClient?resolve():reject(new Error('Library loaded but createClient was not exposed'));
     script.onerror=()=>reject(new Error('Could not download '+new URL(src).hostname));
     document.head.appendChild(script);
    });
    if(window.supabase?.createClient)return window.supabase;
   }catch(error){failures.push(error.message||String(error))}
  }
  throw new Error('Could not load the Supabase library from either CDN. Check your connection or browser content blockers, then refresh. '+failures.join(' | '));
 })();
 try{return await ttSupabaseLoader}catch(error){ttSupabaseLoader=null;throw error}
}
/* Session storage: "Keep me signed in" (default) uses localStorage so the login survives closing the browser.
   Unticked, the login lives in sessionStorage and ends when the browser is closed. */
const TT_KEEP_KEY='ttKeepSignedIn';
let ttCurrentUser=null;
function ttIsGuest(){return !ttCurrentUser||!!ttCurrentUser.is_anonymous}
function ttKeepSignedInOn(){try{return localStorage.getItem(TT_KEEP_KEY)!=='0'}catch(e){return true}}
try{if(!ttKeepSignedInOn()&&!sessionStorage.getItem('ttSessionAlive'))localStorage.removeItem(TT_KEEP_KEY)}catch(e){}
const ttAuthStorage={
 getItem(k){try{return localStorage.getItem(k)??sessionStorage.getItem(k)}catch(e){return null}},
 setItem(k,v){try{if(ttKeepSignedInOn()){localStorage.setItem(k,v);sessionStorage.removeItem(k)}else{sessionStorage.setItem(k,v);localStorage.removeItem(k)}}catch(e){}},
 removeItem(k){try{localStorage.removeItem(k)}catch(e){}try{sessionStorage.removeItem(k)}catch(e){}}
};
async function ttConnect(){
 // The dashboard initialiser runs on both normal load and pageshow. Share one
 // in-flight connection so concurrent calls cannot race anonymous sign-ins or token refreshes.
 if(ttConnectPromise)return ttConnectPromise;
 ttConnectPromise=(async()=>{
  const supabaseLibrary=await ttLoadSupabaseClient();
  if(!ttSupabase)ttSupabase=supabaseLibrary.createClient(TT_SUPABASE_URL,TT_SUPABASE_KEY,{
   auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:ttAuthStorage}
  });
  if(!ttAuthListenerRegistered){
   ttAuthListenerRegistered=true;
   ttSupabase.auth.onAuthStateChange((event,session)=>{
    ttCurrentUser=session?.user||null;
    if(session?.user)ttUserId=session.user.id;
    // Never call Supabase from inside this callback; hand off to the next tick.
    setTimeout(()=>{if(typeof ttOnAuthEvent==='function')ttOnAuthEvent(event,session)},0);
   });
  }
  try{
   const {data,error}=await ttSupabase.auth.getSession();if(error)throw error;
   if(!data.session){const signed=await ttSupabase.auth.signInAnonymously();if(signed.error)throw signed.error;}
   const {data:userData,error:userError}=await ttSupabase.auth.getUser();if(userError)throw userError;
   if(!userData?.user)throw new Error('Supabase did not return a guest session. Please refresh and try again.');
   ttUserId=userData.user.id;ttCurrentUser=userData.user;
   ttUpdateDashboardAccountUI(userData.user);
   return ttSupabase;
  }catch(e){ttUserId=null;throw e}
 })();
 try{return await ttConnectPromise}
 finally{ttConnectPromise=null}
}
async function ttTouchRoom(roomId=ttRoomId){
 if(!ttSupabase||!roomId||!ttUserId)return;
 const {error}=await ttSupabase.rpc('touch_table_tap_room',{target_room:roomId});
 if(error){console.warn('Table Tap room heartbeat failed:',error.message||error);if(/not a member/i.test(error.message||''))ttHandleRoomClosed({message:'This table has closed'})}
}
function ttStartRoomHeartbeat(roomId){
 if(ttHeartbeatTimer)clearInterval(ttHeartbeatTimer);
 ttTouchRoom(roomId);
 ttHeartbeatTimer=setInterval(()=>ttTouchRoom(roomId),30000);
}
function ttStopRoomHeartbeat(){if(ttHeartbeatTimer){clearInterval(ttHeartbeatTimer);ttHeartbeatTimer=null}if(ttPollingTimer){clearInterval(ttPollingTimer);ttPollingTimer=null}}
function ttHandleRoomClosed(payload){
 if(!ttRoomId)return;
 ttStopRoomHeartbeat();if(ttChannel&&ttSupabase){ttSupabase.removeChannel(ttChannel);ttChannel=null}
 Object.values(ttPeers).forEach(peer=>{try{peer.close()}catch(e){}});ttPeers={};ttRemoteStreams={};ttPendingIce={};ttHelloSeen=new Set();ttClearSpectatorAudio();document.body.classList.remove('tt-spectator');ttResetTableContents();
 if(localStream){localStream.getTracks().forEach(track=>track.stop());localStream=null}
 localStorage.removeItem('tableTapRoomSession');ttRoomId=null;ttIsSpectator=false;ttIsRoomCreator=false;$('endRoom').hidden=true;ttSpectators=[];players=[];page('home');toast(payload?.message||'The room has been closed by its creator');
}
async function ttPollRoomEvents(roomId){
 if(!ttSupabase||!roomId||ttPollingBusy)return;ttPollingBusy=true;
 try{
  const {data,error}=await ttSupabase.from('room_events').select('id,event_type,payload,actor_id').eq('room_id',roomId).gt('id',ttLastEventId).order('id',{ascending:true}).limit(50);
  if(error)throw error;
  for(const event of data||[]){
   ttLastEventId=Math.max(ttLastEventId,Number(event.id)||0);
   if(event.event_type==='game.snapshot')ttApply(event.payload);
   else if(event.event_type==='game.roster')ttApplyRoster(event.payload);
   else if(event.event_type==='game.room_closed')ttHandleRoomClosed(event.payload);
   else if(event.event_type==='game.kick')ttHandleKick(event.payload,event.actor_id);
   else if(event.event_type==='rtc.signal')ttHandleRtc(event.payload);
  }
 }catch(e){console.warn('Table Tap backup room sync:',e.message||e)}
 finally{ttPollingBusy=false}
}
function ttStartRoomPolling(roomId){
 if(ttPollingTimer)clearInterval(ttPollingTimer);
 toast('Live sync is reconnecting — using backup sync for now');
 ttPollingTimer=setInterval(()=>ttPollRoomEvents(roomId),2500);
 ttPollRoomEvents(roomId);
}
function renderSpectatorRoster(){
 const panel=$('spectatorPanel'),names=$('spectatorNames'),count=$('spectatorCount');if(!panel||!names||!count)return;
 count.textContent=String(ttSpectators.length);panel.classList.toggle('hidden',!ttSpectators.length);
 names.innerHTML=ttSpectators.map(p=>'<div class="spectator-name">'+esc(p.name||'Spectator')+(p.ownerId===ttUserId?' <span class="pill">YOU</span>':'')+(ttIsRoomCreator&&p.ownerId&&p.ownerId!==ttUserId?' <button type="button" class="spectator-kick" data-kick="'+esc(p.ownerId)+'" data-name="'+esc(p.name||'Spectator')+'">Kick</button>':'')+'</div>').join('');
 const prompt=$('spectatorJoinPrompt');if(prompt)prompt.classList.add('hidden');
}
function ttApplyRoster(roster){
 if(!roster||!Array.isArray(roster.seats))return;
 if(typeof roster.createdBy==='string'){ttIsRoomCreator=roster.createdBy===ttUserId;ttRoomCreatorId=roster.createdBy}
 if(typeof ttHostEnforceKicks==='function')ttHostEnforceKicks(roster);
 $('endRoom').hidden=!ttIsRoomCreator;
 const oldActiveOwner=players[active]?.ownerId;
 ttSeatCount=Math.max(2,Math.min(6,Number(roster.seatCount)||ttSeatCount||4));
 const current=new Map(players.filter(p=>p&&p.ownerId).map(p=>[p.ownerId,p]));
 const seats=roster.seats.slice().sort((a,b)=>a.seatIndex-b.seatIndex);
 players=Array.from({length:ttSeatCount},(_,i)=>{
  const seat=seats.find(x=>Number(x.seatIndex)===i);
  if(!seat)return {emptySeat:true,name:'Open seat',seatIndex:i,life:40,poison:0,feedTokens:[],commander:{}};
  const prior=current.get(seat.ownerId);
  return {...(prior||{id:crypto.randomUUID(),life:40,poison:0,commander:{},commanders:['',''],feedTokens:[]}),ownerId:seat.ownerId,name:seat.name||prior?.name||'Player',seatIndex:i,feed:seat.ownerId===ttUserId?'local':'remote',emptySeat:false};
 });
 ttSpectators=Array.isArray(roster.spectators)?roster.spectators:[];
 ttIsSpectator=ttSpectators.some(x=>x.ownerId===ttUserId)&&!seats.some(x=>x.ownerId===ttUserId);
 ttOpenSeatAvailable=seats.length<ttSeatCount;
 if(oldActiveOwner){const idx=players.findIndex(p=>p.ownerId===oldActiveOwner);if(idx>=0)active=idx}
 active=Math.min(active,Math.max(0,players.length-1));
 $('liveTableContent')?.classList.toggle('spectator-mode',ttIsSpectator);document.body.classList.toggle('tt-spectator',ttIsSpectator);
 renderPlayers();renderCards();renderTurn();renderSpectatorRoster();ttRequestPeerVideos();
}
/* Spectators cannot move into an open seat from inside the table: to play they leave and rejoin from an invite. */
/* Spectator lock-down: a spectator can only leave the table and change the view (grid / big picture / focus, and picking who to show).
   Anything else inside the table screen is switched off here, so it cannot be used even by accident. */
const TT_SPECTATOR_ALLOWED='#leaveRoom,[data-layout],.big-picture-player-button,#spectatorPanel';
['click','dblclick','mousedown','pointerdown','contextmenu','dragstart','keydown','input','change','paste','drop'].forEach(type=>document.addEventListener(type,e=>{
 if(!ttIsSpectator||!ttRoomId)return;
 const t=e.target;if(!(t instanceof Element)||!t.closest('#room,#tableSidebar'))return;
 if(type==='keydown'&&e.key==='Tab')return;
 if(t.closest(TT_SPECTATOR_ALLOWED))return;
 e.stopImmediatePropagation();e.preventDefault();
},true));
async function ttAcceptOpenSeat(){
 return;
 const button=$('spectatorJoinButton');if(button){button.disabled=true;button.textContent='Requesting seat…'}
 try{
  let saved={};try{saved=JSON.parse(localStorage.getItem('tableTapRoomSession')||'{}')}catch{}
  const name=saved.name||ttSpectators.find(x=>x.ownerId===ttUserId)?.name||'Guest';
  const {data,error}=await ttSupabase.rpc('claim_table_tap_room_seat',{room_code:code,requested_name:name});
  if(error)throw error;
  if(data?.roster)ttApplyRoster(data.roster);
  if(data?.is_spectator){toast('That seat has just been taken. You are still watching as a spectator.')}
  else{toast('You have joined the table in seat '+(Number(data.seat_index)+1))}
 }catch(e){toast('Could not join the open seat: '+(e.message||e))}
 finally{if(button){button.disabled=false;button.textContent='Ask to join table'}}
}
/* Battlefield cards are stored with all of Scryfall's image links, which made every sync message several times bigger than needed and
   eventually pushed it over the database's 32 KB limit (new cards and "?" markers then stopped syncing). Only the small thumbnail is used on screen
   (the hover preview looks the card up by name), so only that is sent. */
function ttSlimCard(c,withText=true){
 if(!c||typeof c!=='object')return c;
 const {image_uris,card_faces,text,...rest}=c;
 const small=image_uris?.small||card_faces?.[0]?.image_uris?.small||image_uris?.normal||card_faces?.[0]?.image_uris?.normal||'';
 const slim={...rest,image_uris:small?{small}:null};
 if(withText)slim.text=String(text||'').slice(0,240);
 return slim;
}
function ttSnapshotSize(snap){try{return new TextEncoder().encode(JSON.stringify(snap)).length}catch(e){return 0}}
function ttSnapshot(){
 const snap=ttBuildSnapshot();
 /* Safety net: if the table is still close to the database's 96 KB limit, drop card rules text (only used for display) before sending. */
 if(ttSnapshotSize(snap)>90000)snap.cards=(cards||[]).map(c=>ttSlimCard(c,false));
 return snap;
}
function ttSlimPlayer(p){
 if(p&&p.commander&&p.commanderSlots&&p.commanderSlots[0]&&JSON.stringify(p.commander)===JSON.stringify(p.commanderSlots[0])){const {commander,...rest}=p;return rest}
 return p;
}
function ttBuildSnapshot(){return {tableName,dealSignedNotices:dealSignedNotices.slice(-30),seatCount:ttSeatCount||4,players:players.filter(p=>p&&p.ownerId).map(p=>ttSlimPlayer({...p,seatIndex:players.indexOf(p),id:p.id||crypto.randomUUID(),feed:'remote'})),spectators:ttSpectators,active,cards:(cards||[]).map(c=>ttSlimCard(c)),contracts:typeof contracts!=='undefined'?contracts:[],phase,layout};}
const ttSeenLifeEffects=new Set();
async function ttPublish(){
 if(!ttRoomId||ttApplying||!ttSupabase||ttIsSpectator)return;
 clearTimeout(ttSyncTimer);
 ttSyncTimer=setTimeout(async()=>{
  try{await ttSupabase.rpc('append_table_tap_event',{target_room:ttRoomId,event_key:crypto.randomUUID(),kind:'game.snapshot',event_payload:ttSnapshot()})}
  catch(e){console.error('Table Tap sync:',e);toast('Could not sync game change: '+(e.message||'connection error'))}
 },70);
}
function ttApply(payload,replayEffects=true){
 if(!payload||!Array.isArray(payload.players))return;
 const roomPlayers=payload.players.filter(p=>p&&p.ownerId);
 ttSeatCount=Math.max(2,Math.min(6,Number(payload.seatCount)||4));
 const currentByOwner=new Map(players.filter(p=>p&&p.ownerId).map(p=>[p.ownerId,p]));
 let needsMergePublish=false,freshEffects=[],dealSignedPlayersToShow=[];
 ttApplying=true;
 try{
  players=Array.from({length:ttSeatCount},(_,i)=>{
   const source=roomPlayers.find(x=>(Number.isInteger(x.seatIndex)?x.seatIndex:roomPlayers.indexOf(x))===i);
   if(!source)return {emptySeat:true,name:'Open seat',seatIndex:i,life:40,poison:0,feedTokens:[],commander:{}};
   const incoming={...source,seatIndex:i,id:source.id||crypto.randomUUID(),feed:source.ownerId===ttUserId?'local':'remote'};
   if(!incoming.commander&&incoming.commanderSlots&&incoming.commanderSlots[0])incoming.commander=incoming.commanderSlots[0];
   const current=currentByOwner.get(source.ownerId);
   if(current){
    if((current.lifeUpdatedAt||0)>(incoming.lifeUpdatedAt||0)){incoming.life=current.life;incoming.lifeEffect=current.lifeEffect;incoming.lifeUpdatedAt=current.lifeUpdatedAt;needsMergePublish=true}
    if((current.rollUpdatedAt||0)>(incoming.rollUpdatedAt||0)){incoming.rollResults=current.rollResults;incoming.rollToken=current.rollToken;incoming.rollUpdatedAt=current.rollUpdatedAt;needsMergePublish=true}
    if((current.zoomUpdatedAt||0)>(incoming.zoomUpdatedAt||0)){incoming.feedZoom=current.feedZoom;incoming.zoomUpdatedAt=current.zoomUpdatedAt;needsMergePublish=true}
    if((current.feedTransformUpdatedAt||0)>(incoming.feedTransformUpdatedAt||0)){incoming.feedFlipX=!!current.feedFlipX;incoming.feedFlipY=!!current.feedFlipY;incoming.feedTransformUpdatedAt=current.feedTransformUpdatedAt;needsMergePublish=true}
    if((current.commanderUpdatedAt||0)>(incoming.commanderUpdatedAt||0)){['commanders','commanderSlots','commander','commanderIdentity','commanderClass','commanderUpdatedAt'].forEach(k=>incoming[k]=current[k]);needsMergePublish=true}
   }
   return incoming;
  });
  if(!replayEffects)players.forEach(p=>{if(p.lifeEffect?.id)ttSeenLifeEffects.add(p.lifeEffect.id)});
  freshEffects=replayEffects?players.filter(p=>p.lifeEffect?.id&&!ttSeenLifeEffects.has(p.lifeEffect.id)).map(p=>({playerId:p.id,delta:p.lifeEffect.delta,showDelta:!!p.lifeEffect.showDelta,id:p.lifeEffect.id})):[];
  freshEffects.forEach(e=>ttSeenLifeEffects.add(e.id));
  active=Math.min(payload.active||0,Math.max(0,players.filter(p=>p.ownerId).length-1));
  if(Array.isArray(payload.dealSignedNotices)){dealSignedNotices=payload.dealSignedNotices;payload.dealSignedNotices.forEach(notice=>{if(notice?.id&&!seenDealSignedNoticeIds.has(notice.id)){if(replayEffects){const seat=players.findIndex(p=>p.ownerId===notice.playerOwnerId);if(seat>=0)dealSignedPlayersToShow.push(seat)}seenDealSignedNoticeIds.add(notice.id)}})}
  if(Array.isArray(payload.cards))cards=payload.cards;
  if(Array.isArray(payload.contracts)&&typeof contracts!=='undefined')contracts=payload.contracts;
  if(payload.phase)phase=payload.phase;
  if(payload.tableName){tableName=payload.tableName;const tn=$('sidebarTableName');if(tn)tn.textContent=tableName}
  if(payload.seatCount)ttSeatCount=Math.max(2,Math.min(6,Number(payload.seatCount)||4));
  renderPlayers();renderTurn();
  if(typeof renderCards==='function')renderCards();
  if(typeof renderContracts==='function')renderContracts();
 }finally{ttApplying=false}
 dealSignedPlayersToShow.forEach((seat,i)=>setTimeout(()=>showDealModal(seat),i*350));
 freshEffects.forEach(e=>playLifeAnimation(e.playerId,e.delta,e.showDelta));
 if(needsMergePublish)ttPublish();
}
async function ttSubscribe(roomId){
 if(ttChannel){await ttSupabase.removeChannel(ttChannel);ttChannel=null}
 ttStopRoomHeartbeat();ttRoomId=roomId;ttStartRoomHeartbeat(roomId);ttLastEventId=0;
 const {data,error}=await ttSupabase.from('room_events').select('id,event_type,payload,actor_id').eq('room_id',roomId).eq('event_type','game.snapshot').order('id',{ascending:false}).limit(1);
 if(error){console.warn('Initial room snapshot read failed; using backup sync:',error.message||error);ttStartRoomPolling(roomId)}
 else if(data?.[0]){ttLastEventId=Number(data[0].id)||0;ttApply(data[0].payload,false)}
 await new Promise(resolve=>{
  let settled=false;
  const finish=()=>{if(settled)return;settled=true;clearTimeout(timer);resolve()};
  const fallback=()=>{if(ttChannel){ttSupabase.removeChannel(ttChannel);ttChannel=null}ttStartRoomPolling(roomId);finish()};
  const timer=setTimeout(fallback,10000);
  ttChannel=ttSupabase.channel('table-tap-room-'+roomId)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'room_events',filter:'room_id=eq.'+roomId},evt=>{
    ttLastEventId=Math.max(ttLastEventId,Number(evt.new?.id)||0);
    if(evt.new?.event_type==='game.snapshot')ttApply(evt.new.payload);else if(evt.new?.event_type==='game.roster')ttApplyRoster(evt.new.payload);else if(evt.new?.event_type==='game.room_closed')ttHandleRoomClosed(evt.new.payload);else if(evt.new?.event_type==='game.kick')ttHandleKick(evt.new.payload,evt.new.actor_id);else if(evt.new?.event_type==='rtc.signal')ttHandleRtc(evt.new.payload);
   })
   .subscribe(status=>{
    if(status==='SUBSCRIBED'){if(ttPollingTimer){clearInterval(ttPollingTimer);ttPollingTimer=null}toast('Live multiplayer connected');ttSendRtc('*',{type:'hello'});if(localStream)ttSendRtc('*',{type:'camera-ready'});finish()}
    else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status))fallback();
   });
 });
 const {data:rosterData,error:rosterError}=await ttSupabase.rpc('get_table_tap_room_roster',{target_room:roomId});if(!rosterError&&rosterData)ttApplyRoster(rosterData);
}
/* A new or finished table must start clean: forget the battlefield reference cards, contracts and deal notices of any earlier table. */
function ttResetTableContents(){cards=[];contracts=[];dealSignedNotices=[];seenDealSignedNoticeIds=new Set();active=0;bigPicturePlayerIndex=null;if(typeof renderCards==='function')renderCards()}
async function ttCreateRoom(roomCode,hostName,seatCount=4,roomName='Untitled table'){
 setRoomLayout('grid');ttResetTableContents();
 const signedUser=ttSupabase?((await ttSupabase.auth.getUser()).data?.user):null;
 hostName=(hostName||signedUser?.user_metadata?.username||'Player 1').trim();
 const sb=await ttConnect();ttIsRoomCreator=true;$('endRoom').hidden=false;ttSeatCount=Math.max(2,Math.min(6,Number(seatCount)||4));tableName=(roomName||'').trim()||'Untitled table';
 $('sidebarTableName').textContent=tableName;$('sidebarTableCode').textContent=roomCode;$('tableSidebar').classList.remove('hidden');
 const {data:roomId,error}=await sb.rpc('create_table_tap_room_with_seats',{room_code:roomCode,requested_seats:ttSeatCount,host_display_name:hostName});if(error)throw error;
 code=roomCode;$('sidebarTableCode').textContent=code;makePlayers([hostName]);players[0].feed='local';players[0].ownerId=ttUserId;players[0].seatIndex=0;
 players=[players[0],...Array.from({length:ttSeatCount-1},(_,i)=>({emptySeat:true,name:'Open seat',seatIndex:i+1,life:40,poison:0,feedTokens:[],commander:{}}))];
 ttSpectators=[];ttIsSpectator=false;document.body.classList.remove('tt-spectator');localStorage.setItem('tableTapRoomSession',JSON.stringify({code:roomCode,name:hostName,host:true}));
 await ttSubscribe(roomId);
 const {error:publishError}=await sb.rpc('append_table_tap_event',{target_room:roomId,event_key:crypto.randomUUID(),kind:'game.snapshot',event_payload:ttSnapshot()});if(publishError)throw publishError;
 renderPlayers();renderTurn();renderContractOptions();renderContracts();page('room');
}
function ttGenerateRoomCode(){
 const bytes=new Uint32Array(1);crypto.getRandomValues(bytes);
 return 'MT-'+String(bytes[0]%1000000).padStart(6,'0');
}
async function ttHandleCreateTable(button){
 if(button?.disabled)return;
 const name=($('tableNameInput')?.value||'').trim()||'Untitled table';
 const host=($('hostName')?.value||'').trim()||'Player 1';
 const seats=Number($('tablePlayerCount')?.value)||4;
 if(button){button.disabled=true;button.dataset.originalText=button.textContent;button.textContent='Creating table…'}
 try{
  await ttEnsureLeagueAuth();
  const roomCode=ttGenerateRoomCode();
  await ttCreateRoom(roomCode,host,seats,name);
  toast('Table created · Invite code '+roomCode);
 }catch(error){
  console.error('Create table failed:',error);
  toast('Could not create table: '+(error?.message||String(error)));
 }finally{
  if(button){button.disabled=false;button.textContent=button.dataset.originalText||'Create table';delete button.dataset.originalText}
 }
}
$('createRoom').addEventListener('click',()=>ttHandleCreateTable($('createRoom')));
$('emptyCreateTable').addEventListener('click',()=>{
 page('home');
 $('tableNameInput').focus();
 $('tableNameInput').scrollIntoView({behavior:'smooth',block:'center'});
});
$('emptyJoinTable').addEventListener('click',()=>{
 page('home');
 $('joinCode').focus();
 $('joinCode').scrollIntoView({behavior:'smooth',block:'center'});
});
async function ttJoinRoom(roomCode,displayName,asSpectator=false){
 if(typeof ttKickBlocked==='function'&&ttKickBlocked(roomCode))throw new Error('The host removed you from this table');
 setRoomLayout('grid');ttResetTableContents();
 ttIsRoomCreator=false;$('endRoom').hidden=true;const sb=await ttConnect();const joiningName=(displayName||'Guest').trim()||'Guest';
 const {data:claim,error}=await sb.rpc('claim_table_tap_room_seat',{room_code:roomCode,requested_name:joiningName,as_spectator:!!asSpectator});if(error)throw error;
 code=roomCode;$('sidebarTableCode').textContent=code;players=[];ttSpectators=[];ttIsSpectator=!!claim.is_spectator;document.body.classList.toggle('tt-spectator',ttIsSpectator);
 await ttSubscribe(claim.room_id);if(claim.roster)ttApplyRoster(claim.roster);
 localStorage.setItem('tableTapRoomSession',JSON.stringify({code:roomCode,name:joiningName,spectator:!!claim.is_spectator}));
 renderPlayers();renderTurn();renderContractOptions();renderContracts();renderSpectatorRoster();page('room');
toast(claim.is_spectator?(asSpectator?'You are watching as a spectator':'Table is full — you joined as a spectator'):'Joined table in seat '+(Number(claim.seat_index)+1));
}
let ttPendingInviteCode=null;
function ttBeginJoinFlow(roomCode){ttPendingInviteCode=roomCode.toUpperCase();$('joinCode').value=ttPendingInviteCode;$('joinChoiceModal').classList.remove('hidden');$('joinChoiceActions').classList.remove('hidden');$('joinNameStep').classList.add('hidden');$('joinChoiceIntro').textContent='Choose whether to sign in or continue with a guest name.';ttEnsureLeagueAuth().then(async()=>{const {data}=await ttSupabase.auth.getUser();const signed=!!data?.user&&!data.user.is_anonymous;$('joinChoiceSignIn').classList.toggle('hidden',signed);$('joinChoiceGuest').textContent=signed?'Continue to table':'Continue as guest';}).catch(e=>toast(e.message||'Could not check sign-in status'))}
function ttShowJoinNameStep(afterSignIn=false){$('joinChoiceActions').classList.add('hidden');$('joinNameStep').classList.remove('hidden');$('joinChoiceIntro').textContent=afterSignIn?'You are signed in. Choose the name other players will see at the table.':'Enter the player name you want displayed during the game.';ttEnsureLeagueAuth().then(async()=>{const {data}=await ttSupabase.auth.getUser();const username=data?.user?.user_metadata?.username||data?.user?.email?.split('@')[0]||'';if(!$('joinDisplayName').value)$('joinDisplayName').value=username;$('joinDisplayName').focus()}).catch(()=>$('joinDisplayName').focus())}
$('joinChoiceSignIn').onclick=()=>ttOpenAccountModal('signin');$('joinChoiceGuest').onclick=()=>ttShowJoinNameStep(false);$('joinChoiceClose').onclick=()=>{$('joinChoiceModal').classList.add('hidden');ttPendingInviteCode=null};$('joinChoiceModal').addEventListener('click',e=>{if(e.target===$('joinChoiceModal')){$('joinChoiceModal').classList.add('hidden');ttPendingInviteCode=null}});$('joinConfirmName').onclick=async()=>{const name=$('joinDisplayName').value.trim();if(!name){toast('Enter a player name');$('joinDisplayName').focus();return}const room=ttPendingInviteCode;if(!room)return;const button=$('joinConfirmName');button.disabled=true;button.textContent='Joining…';try{const spectate=document.querySelector('input[name="joinRole"]:checked')?.value==='spectator';await ttJoinRoom(room,name,spectate);$('joinChoiceModal').classList.add('hidden');ttPendingInviteCode=null}catch(e){toast('Could not join table: '+(e.message||e))}finally{button.disabled=false;button.textContent='Join table'}};