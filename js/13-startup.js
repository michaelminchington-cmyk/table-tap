/* Table Tap — Startup
   Runs once everything above is defined: invite handling, rejoin after refresh, dashboard account.
   Part 13 of 13. index.html loads js/01 … js/13 in this order; they share one global scope, so keep the order.
   Declared here: let ttRestoreBusy, function ttRestoreRoomSession, function ttInitialiseDashboardAccount
*/
/* ===== end of file header; everything below is the original code, unchanged ===== */

/* Keep open search boxes (and what the player is typing) alive when another player's action redraws the table.
   renderPlayers() and renderCards() rebuild their areas from scratch, which used to wipe any search box that was open.
   These wrappers lift the open boxes out before the redraw and put them back (with the typing and cursor) afterwards. */
(function(){
 const typing=()=>{const a=document.activeElement;return a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)?{el:a,start:a.selectionStart,end:a.selectionEnd}:null};
 const refocus=f=>{if(!f||!f.el.isConnected)return;try{f.el.focus({preventScroll:true});if(f.start!=null)f.el.setSelectionRange(f.start,f.end)}catch(e){}};
 const drawPlayers=renderPlayers,drawCards=renderCards;
 renderPlayers=function(){
  const grid=$('playerGrid');if(!grid)return drawPlayers.apply(this,arguments);
  let focus=typing();
  const layers=[...grid.querySelectorAll('.card-manual-search-layer')].map(node=>({node,feedId:node.parentElement&&node.parentElement.id}));
  let cmd=null;
  if(focus&&focus.el.classList.contains('commander-name-field')&&grid.contains(focus.el)){
   const frame=focus.el.closest('.player');
   if(frame){const list=focus.el.getAttribute('list');cmd={seat:frame.dataset.player,index:[...frame.querySelectorAll('.commander-name-field')].indexOf(focus.el),value:focus.el.value,start:focus.start,end:focus.end,options:list&&document.getElementById(list)?document.getElementById(list).innerHTML:''}}
  }
  if(cmd)focus.el.removeAttribute('onblur'); /* the old box is about to be replaced; stop it saving half-typed text as the commander */
  layers.forEach(l=>l.node.remove());
  const result=drawPlayers.apply(this,arguments);
  layers.forEach(l=>{const feed=l.feedId&&document.getElementById(l.feedId);if(feed)feed.appendChild(l.node)});
  if(cmd){
   const frame=grid.querySelector('.player[data-player="'+cmd.seat+'"]');const field=frame&&frame.querySelectorAll('.commander-name-field')[cmd.index];
   if(field){field.value=cmd.value;const list=field.getAttribute('list'),dl=list&&document.getElementById(list);if(dl)dl.innerHTML=cmd.options;focus={el:field,start:cmd.start,end:cmd.end}}
  }
  refocus(focus);
  return result;
 };
 renderCards=function(){
  const root=$('battleCards');if(!root)return drawCards.apply(this,arguments);
  const focus=typing();
  const open=[...root.querySelectorAll('.battle-owner')].map(s=>({owner:s.dataset.owner,box:s.querySelector('.battle-add-dropdown')})).filter(x=>x.box&&!x.box.classList.contains('hidden'));
  open.forEach(x=>x.box.remove());
  const result=drawCards.apply(this,arguments);
  open.forEach(x=>{const section=[...root.querySelectorAll('.battle-owner')].find(s=>s.dataset.owner===x.owner),fresh=section&&section.querySelector('.battle-add-dropdown');if(fresh)fresh.replaceWith(x.box)});
  refocus(focus);
  return result;
 };
})();








ttHandleLeagueInvite();
ttHandleTableInvite();
let ttRestoreBusy=false;
async function ttRestoreRoomSession(){
 if(ttRestoreBusy||ttRoomId||new URLSearchParams(location.search).get('join'))return;
 let saved={};try{saved=JSON.parse(localStorage.getItem('tableTapRoomSession')||'{}')}catch{}
 if(!saved||!saved.code)return;
 ttRestoreBusy=true;
 try{await ttEnsureLeagueAuth();await ttJoinRoom(saved.code,saved.name);if(saved.host){ttIsRoomCreator=true;$('endRoom').hidden=false;localStorage.setItem('tableTapRoomSession',JSON.stringify({code:saved.code,name:saved.name,host:true}))}}
 catch(error){console.warn('Could not rejoin previous table:',error);localStorage.removeItem('tableTapRoomSession');ttRoomId=null;page('home')}
 finally{ttRestoreBusy=false}
}
function ttInitialiseDashboardAccount(){ttEnsureLeagueAuth().then(()=>ttRestoreRoomSession()).catch(error=>{console.warn('Could not initialise account status:',error)});}
ttInitialiseDashboardAccount();
window.addEventListener('pageshow',()=>ttInitialiseDashboardAccount());

/* Scale battlefield counters to the screen: full size at 1920x1080 and above, proportionally smaller below that (never under 55%).
   Only the on-screen size changes; counter positions are stored as a share of the video, so they stay in the same place for every player. */
function ttUpdateTokenScale(){
 const s=Math.max(.55,Math.min(1,innerWidth/1920,innerHeight/1080));
 document.documentElement.style.setProperty('--tt-token-scale',s.toFixed(3));
}
ttUpdateTokenScale();
window.addEventListener('resize',ttUpdateTokenScale);
