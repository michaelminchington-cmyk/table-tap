/* Table Tap — host can kick a player (or spectator)
   No database change: the host sends a 'game.kick' event through the normal room event channel.
   - Every browser only believes the event if it came from the table's host.
   - The kicked player's browser leaves the table and refuses to rejoin that table code for 2 hours.
   - If a kicked player gets back in some other way, the host's browser notices them in the roster and kicks them again.
   Loaded after js/10; shares the global scope.
*/
let ttRoomCreatorId=null;
const ttKickedIds=new Map(); /* ownerId -> {name,last} — only kept in the host's browser */
const TT_KICK_BLOCK_MS=2*60*60*1000;
function ttKickBlocked(roomCode){try{const k=JSON.parse(localStorage.getItem('tableTapKicked')||'{}');return (k[String(roomCode||'').toUpperCase()]||0)>Date.now()}catch(e){return false}}
function ttRememberKicked(roomCode){try{const k=JSON.parse(localStorage.getItem('tableTapKicked')||'{}');const now=Date.now();Object.keys(k).forEach(c=>{if(k[c]<=now)delete k[c]});k[String(roomCode||'').toUpperCase()]=now+TT_KICK_BLOCK_MS;localStorage.setItem('tableTapKicked',JSON.stringify(k))}catch(e){}}
async function ttSendKick(ownerId,name){
 if(!ttSupabase||!ttRoomId)return false;
 const {error}=await ttSupabase.rpc('append_table_tap_event',{target_room:ttRoomId,event_key:crypto.randomUUID(),kind:'game.kick',event_payload:{userId:ownerId,name:name||'',message:'The host removed you from this table'}});
 if(error){toast('Could not remove player: '+(error.message||error));return false}
 return true;
}
async function ttKickPlayer(ownerId,name){
 if(!ttIsRoomCreator||!ownerId||ownerId===ttUserId)return;
 ttKickedIds.set(ownerId,{name:name||'',last:Date.now()});
 if(await ttSendKick(ownerId,name))toast((name||'Player')+' was removed from the table');
}
function ttHandleKick(payload,actorId){
 if(!payload||!payload.userId)return;
 if(!actorId||!ttRoomCreatorId||actorId!==ttRoomCreatorId)return; /* only the host can kick */
 if(payload.userId===ttUserId&&!ttIsRoomCreator){ttBeKicked(payload.message);return}
 if(!ttIsRoomCreator)toast((payload.name||'A player')+' was removed by the host');
}
async function ttBeKicked(message){
 ttRememberKicked(code);
 const btn=$('leaveRoom');
 try{if(btn&&btn.onclick)await btn.onclick()}catch(e){}
 toast(message||'The host removed you from this table');
}
function ttHostEnforceKicks(roster){
 if(!ttIsRoomCreator||!ttKickedIds.size||!roster)return;
 const present=new Set([...(roster.seats||[]),...(roster.spectators||[])].map(x=>x&&x.ownerId).filter(Boolean));
 const now=Date.now();
 ttKickedIds.forEach((v,id)=>{if(present.has(id)&&now-v.last>6000){v.last=now;ttSendKick(id,v.name)}});
}
/* two-step "Kick" buttons: first tap arms (turns red, asks again), second tap kicks */
function ttArmKickButton(btn,name,doKick){
 if(btn.dataset.armed==='1'){clearTimeout(btn._t);btn.dataset.armed='';doKick();return}
 const label=btn.textContent;btn.dataset.armed='1';btn.classList.add('armed');btn.textContent='Tap again to kick '+(name||'player');
 btn._t=setTimeout(()=>{btn.dataset.armed='';btn.classList.remove('armed');btn.textContent=label},4000);
}
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('.spectator-kick');if(!b)return;
 e.stopPropagation();
 ttArmKickButton(b,b.dataset.name,()=>ttKickPlayer(b.dataset.kick,b.dataset.name));
});
