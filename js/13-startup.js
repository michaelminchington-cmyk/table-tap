/* Table Tap — Startup
   Runs once everything above is defined: invite handling, rejoin after refresh, dashboard account.
   Part 13 of 13. index.html loads js/01 … js/13 in this order; they share one global scope, so keep the order.
   Declared here: let ttRestoreBusy, function ttRestoreRoomSession, function ttInitialiseDashboardAccount
*/
/* ===== end of file header; everything below is the original code, unchanged ===== */








ttHandleLeagueInvite();
ttHandleTableInvite();
ttRestoreDashboardAccountUI();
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
function ttInitialiseDashboardAccount(){ttEnsureLeagueAuth().then(()=>ttRestoreRoomSession()).then(()=>ttRefreshLeagueAccount()).catch(error=>{console.warn('Could not initialise account status:',error)});}
ttInitialiseDashboardAccount();
window.addEventListener('pageshow',()=>ttInitialiseDashboardAccount());
