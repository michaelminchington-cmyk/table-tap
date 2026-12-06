/* Table Tap — Leagues and accounts
   Custom leagues, league games and history, dashboard account modal, sign-in, invites to leagues/tables.
   Part 9 of 13. index.html loads js/01 … js/13 in this order; they share one global scope, so keep the order.
   Declared here: let ttLeaguesCache, let ttLeagueEditingId, let ttLeaguePlayerDraft, function ttLeagueEsc, function ttRenderCustomLeaguePlayers, function ttResetCustomLeagueForm, function ttReadCustomLeagueForm, let ttAccountModalMode, const TT_DASHBOARD_ACCOUNT_KEY, function ttUpdateDashboardAccountUI, function ttRestoreDashboardAccountUI, function ttRefreshLeagueAccount, function ttOpenAccountModal, function ttCloseAccountModal, function ttEnsureLeagueAuth, function loadLeagues, function ttRenderLeagueLists, let ttGameResultDraft, let ttGameCommanderTimers, function ttLoadLeagueGames, function ttOpenLeagueGameForm, function ttRenderLeagueGameForm, function ttSearchLeagueCommander, function ttSaveLeagueGame, function ttOpenLeague, function ttEditLeague, function ttHandleTableInvite, function ttHandleLeagueInvite
*/
/* ===== end of file header; everything below is the original code, unchanged ===== */


let ttLeaguesCache=[];
let ttLeagueEditingId=null;
let ttLeaguePlayerDraft=[''];
function ttLeagueEsc(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function ttRenderCustomLeaguePlayers(){
 const host=$('customLeaguePlayers');if(!host)return;
 host.innerHTML=ttLeaguePlayerDraft.map((name,i)=>'<div class="custom-league-player-row"><span class="custom-player-number">'+(i+1)+'</span><input class="field custom-league-player-input" data-player-index="'+i+'" maxlength="60" value="'+ttLeagueEsc(name)+'" placeholder="Player '+(i+1)+' name" aria-label="Player '+(i+1)+' name">'+(ttLeaguePlayerDraft.length>1?'<button type="button" class="custom-remove-player" data-remove-player="'+i+'" aria-label="Remove player '+(i+1)+'">✕</button>':'')+'</div>').join('');
 host.querySelectorAll('.custom-league-player-input').forEach(input=>input.addEventListener('input',()=>{ttLeaguePlayerDraft[Number(input.dataset.playerIndex)]=input.value}));
 host.querySelectorAll('[data-remove-player]').forEach(button=>button.addEventListener('click',()=>{ttLeaguePlayerDraft.splice(Number(button.dataset.removePlayer),1);ttRenderCustomLeaguePlayers()}));
}
const TT_MM_RULES=['Every player in a game gets a −5 point penalty for taking part. This keeps things fair for players who miss a game.','For each opponent you outlast, you get 10 points.','The winner gets 10 points for each opponent they outlasted, plus a 5 point bonus.','You may not use the same commander in two games in a row. Table Tap cannot enforce this, so it relies on the players keeping to it.'];
function ttMagicMondaysRulesHtml(){return '<ul class="mm-rules">'+TT_MM_RULES.map(r=>'<li>'+ttLeagueEsc(r)+'</li>').join('')+'</ul>'}
function ttLeaguePoints(league,points,position,count){if(league&&league.league_type==='magic_mondays')return 10*(count-position)+(position===1?5:0)-5;return Number(points[position-1]??0)}
function ttFormatPoints(n){return (n<0?'−':'+')+Math.abs(n)}
let ttLeagueFormType='custom';
function ttSetLeagueFormMode(type){
 ttLeagueFormType=type;const mm=type==='magic_mondays';
 $('customLeagueEyebrow').textContent=mm?'Fixed rules · Magic Mondays':'Build your own rules';
 $('customLeagueHeading').textContent=mm?'Magic Mondays league':'Custom league creator';
 $('customLeagueIntro').textContent=mm?'Magic Mondays uses fixed scoring rules. You can rename the league, then choose how many players take part and enter each player\'s name (including your own).':'Set up your league, add every player\'s name (including your own), and choose the points awarded for each finishing position.';
 ['customLeaguePointsSection','customNotesLabel','customNotes'].forEach(id=>$(id).classList.toggle('hidden',mm));
 $('mmRulesBlock').classList.toggle('hidden',!mm);$('mmRulesBlock').innerHTML=mm?'<h3>Magic Mondays rules</h3>'+ttMagicMondaysRulesHtml():'';
 if(mm&&!ttLeagueEditingId)$('customLeagueName').value='Magic Mondays';$('customLeagueName').readOnly=false;
 $('saveCustomLeague').textContent=ttLeagueEditingId?'Save league changes':(mm?'Create Magic Mondays league':'Create custom league');
}
function ttResetCustomLeagueForm(){
 ttLeagueEditingId=null;ttLeaguePlayerDraft=[''];ttRenderCustomLeaguePlayers();
 $('customLeagueName').value='';$('customNotes').value='';
 document.querySelectorAll('.custom-placement-points').forEach((input,i)=>input.value=5-i);
 $('saveCustomLeague').textContent='Create custom league';$('customSaved').textContent='Your league will be saved to your Table Tap account and shared with invited viewers.';
 $('customLeagueInvite').classList.add('hidden');$('customLeagueInvite').innerHTML='';
 ttSetLeagueFormMode('custom');
}
function ttReadCustomLeagueForm(){
 const players=ttLeaguePlayerDraft.map(x=>String(x||'').trim());
 if(!$('customLeagueName').value.trim())throw new Error('Please enter a league name.');
 if(!players.length||players.some(x=>!x))throw new Error('Please enter a name for every player. The creator must enter their own name too.');
 if(new Set(players.map(x=>x.toLocaleLowerCase())).size!==players.length)throw new Error('Each player must have a different name.');
 const points=Array.from(document.querySelectorAll('.custom-placement-points')).sort((a,b)=>Number(a.dataset.place)-Number(b.dataset.place)).map(x=>Number(x.value));
 if(points.length!==6||points.some(x=>!Number.isInteger(x)||x<0))throw new Error('Enter a whole-number score of zero or more for every placement.');
 return {name:$('customLeagueName').value.trim(),players,points,notes:$('customNotes').value.trim()};
}

let ttAccountModalMode='create';
// Persist the dashboard's last confirmed permanent-account state independently
// of the timing of Supabase's asynchronous session restoration on page load.
const TT_DASHBOARD_ACCOUNT_KEY='tableTapDashboardAccountV2';
function ttUpdateDashboardAccountUI(user,options={}){
 if(options.clearSaved){
  try{localStorage.removeItem(TT_DASHBOARD_ACCOUNT_KEY)}catch(e){console.warn('Could not clear saved dashboard account state',e)}
 }
 let saved=null;
 try{saved=JSON.parse(localStorage.getItem(TT_DASHBOARD_ACCOUNT_KEY)||'null')}catch(e){console.warn('Could not read saved dashboard account state',e)}
 const confirmedPermanent=!!user&&!user.is_anonymous;
 if(confirmedPermanent){
  const username=user.user_metadata?.username||user.email?.split("@")[0]||"Player";
  saved={username};
  try{localStorage.setItem(TT_DASHBOARD_ACCOUNT_KEY,JSON.stringify(saved))}catch(e){console.warn('Could not save dashboard account state',e)}
 }
 // Null/anonymous sessions during startup must not erase a previously
 // confirmed account. Only the explicit Sign Out action clears this marker.
 const showAccount=confirmedPermanent||!!saved?.username;
 const username=confirmedPermanent?(user.user_metadata?.username||user.email?.split("@")[0]||"Player"):(saved?.username||"");
 const usernameEl=$("dashboardSignedInUsername");
 if(usernameEl){usernameEl.textContent=username;usernameEl.classList.toggle("hidden",!showAccount)}
 const host=$("hostName");
 if(showAccount&&host&&(!host.value.trim()||host.value==="Player 1"||host.dataset.autoUsername==="true")){
  host.value=username;host.dataset.autoUsername="true";
 }
 $('dashboardSignIn')?.classList.toggle('hidden',showAccount);
 $('dashboardCreateAccount')?.classList.toggle('hidden',showAccount);
 $('dashboardAccountSettings')?.classList.toggle('hidden',!showAccount);
 $('dashboardSignOut')?.classList.toggle('hidden',!showAccount);
}
function ttRestoreDashboardAccountUI(){
 ttUpdateDashboardAccountUI(null);
}
window.addEventListener('storage',event=>{
 if(event.key===TT_DASHBOARD_ACCOUNT_KEY){
  if(event.newValue){try{const saved=JSON.parse(event.newValue);ttUpdateDashboardAccountUI({user_metadata:{username:saved?.username||'Player'},is_anonymous:false})}catch(e){ttUpdateDashboardAccountUI(null,{clearSaved:true})}}
  else ttUpdateDashboardAccountUI(null,{clearSaved:true});
 }
});
function ttRefreshLeagueAccount(){
 const title=$('leagueAccountTitle'),status=$('leagueAccountStatus'),upgrade=$('leagueAccountUpgrade'),login=$('leagueAccountLogin'),settings=$('leagueAccountSettings'),msg=$('leagueAccountMessage');
 if(!title||!ttSupabase)return;
 const user=ttSupabase.auth.getUser().then(({data})=>{
  const current=data?.user;if(!current)return;
  ttUpdateDashboardAccountUI(current);
  if(current.is_anonymous){
   title.textContent='Guest account';status.textContent='This browser currently holds your guest identity.';
   upgrade.classList.remove('hidden');login.classList.remove('hidden');settings.classList.add('hidden');
   $('leagueAccountPasswordSetup').classList.add('hidden');
   $('leagueAccountUsername').disabled=false;
   msg.textContent='Add a username and email to secure this existing account. Your current leagues and results will remain attached to it.';
  }else{
   const username=current.user_metadata?.username||'';
   title.textContent=username?'Signed in as '+username:(current.email||'Registered account');
   status.textContent='Your account is secured and can be used on other devices.';
   login.classList.add('hidden');upgrade.classList.add('hidden');
   settings.classList.toggle('hidden',ttAccountModalMode!=='settings');
   $('leagueAccountUsernameSetting').value=username;
   const pending=localStorage.getItem('ttAccountUpgradePending');
   if(pending&&current.email&&pending.toLowerCase()===current.email.toLowerCase()){
    upgrade.classList.remove('hidden');settings.classList.add('hidden');
    $('leagueAccountEmail').value=current.email;$('leagueAccountEmail').disabled=true;
    $('leagueAccountUsername').value=localStorage.getItem('ttAccountUpgradeUsernamePending')||username;
    $('leagueAccountUsername').disabled=true;
    $('leagueAccountSendVerification').classList.add('hidden');$('leagueAccountPasswordSetup').classList.remove('hidden');
    msg.textContent='Email verified. Create a password to finish securing your account.';
   }else{
    msg.textContent='You are signed in. Your leagues and results are linked to this account.';
   }
  }
 }).catch(e=>console.warn('Account status check failed',e));
 return user;
}
function ttOpenAccountModal(mode){
 const modal=$('accountModal');if(!modal)return;
 ttAccountModalMode=mode;
 modal.classList.remove('hidden');
 $('leagueAccountUpgrade').classList.toggle('hidden',mode!=='create');
 $('leagueAccountLogin').classList.toggle('hidden',mode!=='signin');
 $('leagueAccountSettings').classList.toggle('hidden',mode!=='settings');
 $('accountModalTitle').textContent=mode==='create'?'Create your account':mode==='settings'?'Account Settings':'Sign in to Table Tap';
 $('accountModalIntro').textContent=mode==='create'?'Secure your account so your leagues and results are available across devices.':mode==='settings'?'Manage the username shown to other Table Tap players.':'Sign in to access your leagues and results on this device.';
 $('accountModalSwitchSignIn').classList.toggle('hidden',mode!=='create');
 $('accountModalSwitchSignIn').textContent='Sign in';
 ttEnsureLeagueAuth().then(()=>ttRefreshLeagueAccount()).then(()=>{
  if(mode==='signin')$('leagueAccountLogin').classList.remove('hidden');
  else if(mode==='create'&&$('leagueAccountUpgrade').classList.contains('hidden'))$('leagueAccountUpgrade').classList.remove('hidden');
  else if(mode==='settings')$('leagueAccountSettings').classList.remove('hidden');
 }).catch(e=>toast(e.message||'Could not load account status'));
}
function ttCloseAccountModal(){$('accountModal')?.classList.add('hidden')}
$('dashboardSignIn')?.addEventListener('click',()=>ttOpenAccountModal('signin'));
$('dashboardCreateAccount')?.addEventListener('click',()=>ttOpenAccountModal('create'));
$('dashboardAccountSettings')?.addEventListener('click',()=>ttOpenAccountModal('settings'));
$('dashboardSignOut')?.addEventListener('click',async()=>{
 const button=$('dashboardSignOut');button.disabled=true;
 try{
  await ttEnsureLeagueAuth();
  const {error}=await ttSupabase.auth.signOut();if(error)throw error;
  ttUpdateDashboardAccountUI(null,{clearSaved:true});
  ttUserId=null;
  await ttConnect();
  await loadLeagues();
  ttRefreshLeagueAccount();ttCloseAccountModal();
  toast('Signed out');
 }catch(e){toast(e.message||'Could not sign out')}
 finally{button.disabled=false}
});
$('accountModalClose')?.addEventListener('click',ttCloseAccountModal);
$('accountModalSwitchSignIn')?.addEventListener('click',()=>ttOpenAccountModal('signin'));
$('accountModal')?.addEventListener('click',e=>{if(e.target===$('accountModal'))ttCloseAccountModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')ttCloseAccountModal()});
$('leagueAccountSendVerification')?.addEventListener('click',async()=>{
 const email=$('leagueAccountEmail').value.trim(),username=$('leagueAccountUsername').value.trim(),button=$('leagueAccountSendVerification');
 if(!/^[a-zA-Z0-9_]{3,24}$/.test(username)){toast('Username must be 3–24 characters and use only letters, numbers or underscores');$('leagueAccountUsername').focus();return}
 if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){toast('Enter a valid email address');return}
 button.disabled=true;button.textContent='Sending…';
 try{
  await ttEnsureLeagueAuth();
  const {data,error}=await ttSupabase.auth.updateUser({email,data:{username}},{emailRedirectTo:window.location.origin+window.location.pathname});
  if(error)throw error;
  localStorage.setItem('ttAccountUpgradePending',email);
  localStorage.setItem('ttAccountUpgradeUsernamePending',username);
  $('leagueAccountMessage').textContent='Verification email sent to '+email+'. Open the message and confirm the address, then return to Table Tap and set your password.';
  toast('Verification email sent');
 }catch(e){$('leagueAccountMessage').textContent=e.message||'Could not send verification email';toast(e.message||'Could not send verification email')}
 finally{button.disabled=false;button.textContent='Send verification email'}
});
$('leagueAccountSetPassword')?.addEventListener('click',async()=>{
 const a=$('leagueAccountNewPassword').value,b=$('leagueAccountConfirmPassword').value,button=$('leagueAccountSetPassword');
 if(a.length<8){toast('Use a password with at least 8 characters');return}
 if(a!==b){toast('The passwords do not match');return}
 button.disabled=true;button.textContent='Saving…';
 try{
  const username=localStorage.getItem('ttAccountUpgradeUsernamePending')||'';
  const attributes={password:a};if(username)attributes.data={username};
  const {data,error}=await ttSupabase.auth.updateUser(attributes);if(error)throw error;
  $('leagueAccountMessage').textContent='Password saved. Your account is now secured and can be used on other devices.';
  $('leagueAccountNewPassword').value='';$('leagueAccountConfirmPassword').value='';
  localStorage.removeItem('ttAccountUpgradePending');localStorage.removeItem('ttAccountUpgradeUsernamePending');
  $('leagueAccountPasswordSetup').classList.add('hidden');$('leagueAccountEmail').disabled=false;$('leagueAccountUsername').disabled=false;$('leagueAccountSendVerification').classList.remove('hidden');
  await ttRefreshLeagueAccount();ttCloseAccountModal();toast('Account secured');ttProcessPendingLeagueInvite();
 }catch(e){toast(e.message||'Could not save password')}
 finally{button.disabled=false;button.textContent='Save password'}
});
$('leagueAccountSaveUsername')?.addEventListener('click',async()=>{
 const username=$('leagueAccountUsernameSetting').value.trim(),button=$('leagueAccountSaveUsername');
 if(!/^[a-zA-Z0-9_]{3,24}$/.test(username)){toast('Username must be 3–24 characters and use only letters, numbers or underscores');return}
 button.disabled=true;button.textContent='Saving…';
 try{
  await ttEnsureLeagueAuth();
  const {data,error}=await ttSupabase.auth.updateUser({data:{username}});if(error)throw error;
  await ttRefreshLeagueAccount();toast('Username updated');
 }catch(e){toast(e.message||'Could not update username')}
 finally{button.disabled=false;button.textContent='Save username'}
});
$('leagueAccountSignIn')?.addEventListener('click',async()=>{
 const email=$('leagueLoginEmail').value.trim(),password=$('leagueLoginPassword').value,button=$('leagueAccountSignIn');
 if(!email||!password){toast('Enter your email and password');return}
 button.disabled=true;button.textContent='Signing in…';
 try{
  await ttEnsureLeagueAuth();
  const {data,error}=await ttSupabase.auth.signInWithPassword({email,password});if(error)throw error;
  ttUserId=data.user.id;ttUpdateDashboardAccountUI(data.user);$('leagueLoginPassword').value='';
  await loadLeagues();ttRefreshLeagueAccount();$('leagueAccountMessage').textContent='Signed in successfully. Your leagues have been loaded.';
  ttCloseAccountModal();toast('Signed in successfully');if(ttPendingInviteCode){ttShowJoinNameStep(true)}ttProcessPendingLeagueInvite();
 }catch(e){toast(e.message||'Could not sign in')}
 finally{button.disabled=false;button.textContent='Sign in'}
});
$('leagueAccountResetPassword')?.addEventListener('click',async()=>{
 const email=$('leagueLoginEmail').value.trim();if(!email){toast('Enter your email address first');return}
 try{const {error}=await ttSupabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});if(error)throw error;toast('Password reset email sent')}
 catch(e){toast(e.message||'Could not send password reset email')}
});
async function ttEnsureLeagueAuth(){await ttConnect();if(!ttSupabase||!ttUserId)throw new Error('Could not connect to your Table Tap account.')}
async function loadLeagues(silent){
 try{
  await ttEnsureLeagueAuth();if(!silent)ttRefreshLeagueAccount();
  const {data,error}=await ttSupabase.from('table_tap_leagues').select('id,name,league_type,placement_points,notes,owner_id,created_at,status,ended_at,table_tap_league_players(id,display_name,sort_order)').order('created_at',{ascending:false});
  if(error)throw error;
  ttLeaguesCache=data||[];ttRenderLeagueLists();
 }catch(error){console.warn('Could not load leagues:',error);if(!silent)$('currentLeaguesEmpty').textContent='Could not load leagues. '+(error.message||'Please try again.')}
}
function ttRenderLeagueLists(){
 const current=$('currentLeaguesList'),currentEmpty=$('currentLeaguesEmpty'),past=$('pastLeaguesList'),pastEmpty=$('pastLeaguesEmpty');
 if(!current||!currentEmpty||!past||!pastEmpty)return;
 const render=(league,isPast)=>'<button type="button" class="panel league-list-card" data-open-league="'+league.id+'"><span><strong>'+ttLeagueEsc(league.name)+'</strong><small>'+((league.table_tap_league_players||[]).length)+' players · '+(league.owner_id===ttUserId?'Creator · full access':'Invited viewer · read only')+(isPast?' · Archived '+(league.ended_at?new Date(league.ended_at).toLocaleDateString():''):'')+'</small></span><span class="league-open-arrow">View →</span></button>';
 const activeLeagues=ttLeaguesCache.filter(league=>league.status!=='ended'),pastLeagues=ttLeaguesCache.filter(league=>league.status==='ended');
 current.innerHTML=activeLeagues.map(league=>render(league,false)).join('');
 past.innerHTML=pastLeagues.map(league=>render(league,true)).join('');
 currentEmpty.classList.toggle('hidden',activeLeagues.length>0);
 pastEmpty.classList.toggle('hidden',pastLeagues.length>0);
 document.querySelectorAll('[data-open-league]').forEach(button=>button.addEventListener('click',()=>ttOpenLeague(button.dataset.openLeague)));
}

let ttGameResultDraft=null;
let ttOpenLeagueId=null,ttLeagueSig='',ttGamesSig='',ttLeaguePollBusy=false;
function ttLeagueSignature(league){return JSON.stringify([league.name,league.status,league.ended_at,league.league_type,(league.table_tap_league_players||[]).map(p=>p.display_name).sort()])}
function ttGamesSignature(games){return (games||[]).map(g=>g.id+':'+(g.table_tap_league_game_players||[]).length).sort().join(',')}
let ttGameCommanderTimers={};
async function ttLoadLeagueGames(league,players,points,owner){
 const host=$('leagueResultsArea');if(!host)return;
 host.innerHTML='<p class="muted small">Loading league results…</p>';
 try{
  const {data,error}=await ttSupabase.from('table_tap_league_games').select('id,played_at,table_tap_league_game_players(id,player_name,finish_position,commander_1,commander_2)').eq('league_id',league.id).order('played_at',{ascending:false});
  if(error)throw error;
  const mm=league.league_type==='magic_mondays',games=data||[],totals={};
  ttGamesSig=ttGamesSignature(games);
  players.forEach(p=>totals[p.display_name]={name:p.display_name,games:0,points:0,wins:0,finishTotal:0});
  games.forEach(g=>(g.table_tap_league_game_players||[]).forEach(p=>{
   const key=Object.keys(totals).find(n=>n.toLowerCase()===p.player_name.toLowerCase());
   if(!key)return;
   const t=totals[key];t.games++;t.finishTotal+=Number(p.finish_position);t.points+=ttLeaguePoints(league,points,p.finish_position,(g.table_tap_league_game_players||[]).length);if(p.finish_position===1)t.wins++;
  }));
  const standings=Object.values(totals).map(p=>({...p,winRate:p.games?(p.wins/p.games)*100:0,avgPlace:p.games?p.finishTotal/p.games:null}))
   .sort((a,b)=>mm?((a.games?0:1)-(b.games?0:1)||b.points-a.points||(a.avgPlace??Infinity)-(b.avgPlace??Infinity)||b.wins-a.wins||a.name.localeCompare(b.name)):((a.avgPlace??Infinity)-(b.avgPlace??Infinity)||b.wins-a.wins||b.winRate-a.winRate||b.points-a.points||a.name.localeCompare(b.name)));
  let lastAverage=null,lastRank=0;
  standings.forEach((p,i)=>{if(p.avgPlace===null){p.rank='—';return}const key=mm?p.points:p.avgPlace;if(lastAverage===null||Math.abs(key-lastAverage)>0.000001)lastRank=i+1;p.rank=lastRank;lastAverage=key});
  host.innerHTML='<div class="league-results-heading"><div><h3>League player rankings</h3><p class="muted small">'+(mm?'Ranked by total points under the Magic Mondays scoring. Average finish, wins and win rate are shown for reference; tied points share a rank.':'Ranked by average finishing position across all games played. A lower average finish is better; tied averages share a rank.')+'</p></div></div>'+
   '<div class="league-standings-wrap"><table class="league-standings"><thead><tr><th>Player</th><th>Points</th><th>Rank</th><th>Wins</th><th>Win rate</th><th>Games played</th><th>Avg. place</th></tr></thead><tbody>'+standings.map(p=>'<tr><td>'+ttLeagueEsc(p.name)+'</td><td><strong>'+p.points+'</strong></td><td><strong>'+p.rank+'</strong></td><td>'+p.wins+'</td><td>'+p.winRate.toFixed(1)+'%</td><td>'+p.games+'</td><td>'+(p.avgPlace===null?'—':p.avgPlace.toFixed(2))+'</td></tr>').join('')+'</tbody></table></div>'+
   '<div id="addLeagueGameForm" class="section hidden"></div><details class="league-history-disclosure"><summary><span>Game History</span><span class="league-history-count">'+games.length+' '+(games.length===1?'game':'games')+'</span></summary><div class="league-history-content">'+(games.length?games.map((g,i)=>{
    const rows=(g.table_tap_league_game_players||[]).slice().sort((a,b)=>a.finish_position-b.finish_position);
    return '<details class="league-game-card"><summary class="league-game-title"><strong>Game '+(games.length-i)+'</strong><span class="muted small">'+new Date(g.played_at).toLocaleString()+'</span></summary><div class="league-game-players">'+rows.map(p=>'<div class="league-game-player"><span class="league-game-place">'+p.finish_position+(p.finish_position===1?'st':p.finish_position===2?'nd':p.finish_position===3?'rd':'th')+'</span><div class="league-game-player-copy"><strong>'+ttLeagueEsc(p.player_name)+'</strong><small>'+(p.commander_1||p.commander_2?'Commanders: '+[p.commander_1,p.commander_2].filter(Boolean).map(ttLeagueEsc).join(' · '):'No commanders recorded')+'</small></div><span class="league-game-points">'+ttFormatPoints(ttLeaguePoints(league,points,p.finish_position,rows.length))+' pts</span></div>').join('')+'</div></details>';
   }).join(''):'<p class="panel muted small">No game results recorded yet. Add the first game to start building the standings.</p>')+'</div></details>';
 }catch(error){host.innerHTML='<div class="note">Could not load league results: '+ttLeagueEsc(error.message||'Please try again')+'</div>'}
}
function ttOpenLeagueGameForm(league,players,points){
 ttGameResultDraft={league,players,points,selected:[]};ttRenderLeagueGameForm();
}
function ttRenderLeagueGameForm(){
 const draft=ttGameResultDraft,host=$('addLeagueGameForm');if(!draft||!host)return;
 const selected=new Set(draft.selected.map(p=>p.name));
 host.classList.remove('hidden');
 host.innerHTML='<div class="league-game-form panel"><div class="league-results-heading"><div><h3>Add Game Result</h3><p class="muted small">Select everyone who took part in this game.</p></div><button type="button" class="ghost" id="cancelLeagueGame">Cancel</button></div><div class="league-participant-picker">'+draft.players.map(p=>'<button type="button" class="league-participant-choice '+(selected.has(p.display_name)?'selected':'')+'" data-league-player="'+ttLeagueEsc(p.display_name)+'">'+ttLeagueEsc(p.display_name)+'</button>').join('')+'</div><div class="section"><h3>Participants and finishing positions</h3><div id="leagueGameParticipantRows">'+(draft.selected.length?draft.selected.map((p,i)=>'<div class="league-game-entry" data-game-entry="'+i+'"><div class="league-game-entry-head"><strong>'+ttLeagueEsc(p.name)+'</strong><span class="muted small">Position</span><select class="field league-position-select" data-position-index="'+i+'">'+draft.selected.map((_,j)=>'<option value="'+(j+1)+'" '+(p.position===j+1?'selected':'')+'>'+(j+1)+(j===0?'st':j===1?'nd':j===2?'rd':'th')+'</option>').join('')+'</select></div><div class="league-commander-grid">'+[1,2].map(slot=>'<div class="league-commander-field"><label class="label">Commander '+slot+' <span class="muted">(optional)</span></label><div class="league-commander-search"><input class="field league-commander-input" data-commander-index="'+i+'" data-commander-slot="'+slot+'" value="'+ttLeagueEsc(p['commander'+slot]||'')+'" placeholder="Search for a commander" autocomplete="off"><div class="league-commander-suggestions hidden" data-suggestion-index="'+i+'" data-suggestion-slot="'+slot+'"></div></div></div>').join('')+'</div></div>').join(''):'<p class="muted small">Select players above to add them here.</p>')+'</div></div><div class="actions" style="justify-content:flex-end;margin-top:14px"><button type="button" class="primary" id="saveLeagueGame" '+(draft.selected.length<2?'disabled':'')+'>Save Game Result</button></div></div>';
 $('cancelLeagueGame').onclick=()=>{ttGameResultDraft=null;host.classList.add('hidden');host.innerHTML=''};
 host.querySelectorAll('[data-league-player]').forEach(button=>button.onclick=()=>{
  const name=button.dataset.leaguePlayer,index=draft.selected.findIndex(p=>p.name===name);
  if(index>=0)draft.selected.splice(index,1);else draft.selected.push({name,position:draft.selected.length+1,commander1:'',commander2:''});
  draft.selected.forEach((p,i)=>p.position=i+1);ttRenderLeagueGameForm();
 });
 host.querySelectorAll('[data-position-index]').forEach(select=>select.onchange=()=>{
  const i=Number(select.dataset.positionIndex),target=Number(select.value),current=draft.selected[i].position;
  const other=draft.selected.findIndex((p,j)=>j!==i&&p.position===target);
  if(other>=0)draft.selected[other].position=current;
  draft.selected[i].position=target;ttRenderLeagueGameForm();
 });
 host.querySelectorAll('[data-commander-input]').forEach(()=>{});
 host.querySelectorAll('.league-commander-input').forEach(input=>{
  input.addEventListener('input',()=>ttSearchLeagueCommander(input));
  input.addEventListener('keydown',e=>{if(e.key==='Escape')input.parentElement.querySelector('.league-commander-suggestions')?.classList.add('hidden')});
  input.addEventListener('mouseenter',()=>{if(input.value.trim())showPreviewByName(input.value.trim(),null)});
  input.addEventListener('mouseleave',hidePreview);
 });
 host.querySelectorAll('#saveLeagueGame').forEach(button=>button.onclick=ttSaveLeagueGame);
}
async function ttSearchLeagueCommander(input){
 const draft=ttGameResultDraft;if(!draft)return;
 const i=Number(input.dataset.commanderIndex),slot=Number(input.dataset.commanderSlot),key=i+'_'+slot;
 clearTimeout(ttGameCommanderTimers[key]);
 const query=input.value.trim(),box=input.parentElement.querySelector('.league-commander-suggestions');
 if(query.length<2){box.classList.add('hidden');box.innerHTML='';draft.selected[i]['commander'+slot]=query;return}
 draft.selected[i]['commander'+slot]=query;
 ttGameCommanderTimers[key]=setTimeout(async()=>{
  try{
   const data=await scryfallFetch('https://api.scryfall.com/cards/autocomplete?q='+encodeURIComponent(query));
   if(!input.isConnected||input.value.trim()!==query)return;
   const names=(data.data||[]).slice(0,8);
   box.innerHTML=names.map(name=>'<button type="button" class="league-commander-option" data-card-name="'+ttLeagueEsc(name)+'">'+ttLeagueEsc(name)+'</button>').join('')||'<div class="muted small">No matching commanders found.</div>';
   box.classList.remove('hidden');
   box.querySelectorAll('[data-card-name]').forEach(option=>{
    option.addEventListener('mouseenter',e=>showPreviewByName(option.dataset.cardName,e));
    option.addEventListener('mouseleave',hidePreview);
    option.onclick=()=>{input.value=option.dataset.cardName;draft.selected[i]['commander'+slot]=option.dataset.cardName;box.classList.add('hidden');box.innerHTML='';};
   });
  }catch(error){if(box.isConnected){box.innerHTML='<div class="muted small">Commander search unavailable.</div>';box.classList.remove('hidden')}}
 },280);
}
async function ttSaveLeagueGame(){
 const draft=ttGameResultDraft;if(!draft)return;
 const count=draft.selected.length;
 if(count<2){toast('Select at least two players');return}
 const positions=draft.selected.map(p=>Number(p.position));
 if(new Set(positions).size!==count||positions.some(p=>p<1||p>count)){toast('Give every participant a unique finishing position');return}
 const button=$('saveLeagueGame');button.disabled=true;button.textContent='Saving…';
 try{
  await ttEnsureLeagueAuth();
  const participants=draft.selected.map(p=>({player_name:p.name,finish_position:Number(p.position),commander_1:p.commander1||'',commander_2:p.commander2||''}));
  const {error}=await ttSupabase.rpc('record_table_tap_league_game',{p_league_id:draft.league.id,p_participants:participants});
  if(error)throw error;
  const league=draft.league,players=draft.players,points=draft.points;ttGameResultDraft=null;
  await ttLoadLeagueGames(league,players,points,true);toast('Game result saved');
 }catch(error){toast(error.message||'Could not save game result');button.disabled=false;button.textContent='Save Game Result'}
}
function ttOpenLeague(leagueId){
 const league=ttLeaguesCache.find(x=>x.id===leagueId);if(!league)return;
 const owner=league.owner_id===ttUserId,players=(league.table_tap_league_players||[]).sort((a,b)=>a.sort_order-b.sort_order);
 const points=Array.isArray(league.placement_points)?league.placement_points:[5,4,3,2,1,0];
 $('leagueDetail').classList.remove('hidden');ttOpenLeagueId=league.id;ttLeagueSig=ttLeagueSignature(league);
 const ended=league.status==='ended';
 const pointsBlock=league.league_type==='magic_mondays'?'<div><h3>Scoring rules</h3>'+ttMagicMondaysRulesHtml()+'</div>':'<div><h3>Points per placement</h3><div class="league-viewer-points">'+points.map((v,i)=>'<div><span>'+(i+1)+(i===0?'st':i===1?'nd':i===2?'rd':'th')+'</span><strong>'+ttLeagueEsc(v)+'</strong></div>').join('')+'</div></div>';
 $('leagueDetail').innerHTML='<div class="panel league-detail-panel"><div class="top"><div><div class="eyebrow">'+(ended?'Archived league':owner?'League creator':'Invited viewer · read only')+'</div><h2>'+ttLeagueEsc(league.name)+'</h2>'+(ended?'<div class="muted small">Archived '+(league.ended_at?new Date(league.ended_at).toLocaleString():'')+'</div>':'')+'</div><button type="button" id="closeLeagueDetail">✕ Close</button></div><div class="league-detail-grid"><div><h3>Players</h3><ul class="league-viewer-player-list">'+players.slice().sort((a,b)=>a.display_name.localeCompare(b.display_name,undefined,{sensitivity:'base'})).map(p=>'<li>'+ttLeagueEsc(p.display_name)+'</li>').join('')+'</ul></div>'+pointsBlock+'</div>'+(league.notes?'<div class="section"><h3>Additional notes</h3><p class="muted">'+ttLeagueEsc(league.notes)+'</p></div>':'')+(owner&&!ended?'<div class="league-owner-actions"><button type="button" class="league-add-game-glow" id="openAddLeagueGame">＋ Add Game Result</button><button type="button" class="primary" id="editLeagueDetails">Edit league</button><button type="button" id="createLeagueInvite">Invite players to view this league</button><button type="button" class="danger" id="endLeague">Archive league</button></div><div id="leagueInviteResult" class="section hidden"></div>':ended?'<div class="section note">This league is archived. Results and game history are available below.</div>'+(owner?'<div class="league-owner-actions"><button type="button" class="primary" id="unarchiveLeague">Un-archive league</button><button type="button" class="danger" id="deleteLeague">Delete league permanently</button></div>':''):'<div class="section note">You have view-only access. Only the league creator can edit this league or its settings.</div>')+'<div id="leagueResultsArea" class="section"></div></div>';
 $('closeLeagueDetail').onclick=()=>{$('leagueDetail').classList.add('hidden');$('leagueDetail').innerHTML='';ttOpenLeagueId=null};
 if(owner&&!ended){
  $('editLeagueDetails').onclick=()=>ttEditLeague(league);
  $('endLeague').onclick=async()=>{
   if(!confirm('Archive "'+league.name+'"? It will move to Archived Leagues and can no longer accept new game results or edits unless you un-archive it.'))return;
   const button=$('endLeague');button.disabled=true;button.textContent='Archiving…';
   try{
    const {error}=await ttSupabase.rpc('end_table_tap_league',{p_league_id:league.id});if(error)throw error;
    await loadLeagues();ttOpenLeague(league.id);toast('League archived');
   }catch(error){toast(error.message||'Could not archive league');button.disabled=false;button.textContent='Archive league'}
  };
  $('openAddLeagueGame').onclick=()=>ttOpenLeagueGameForm(league,players,points);
  $('createLeagueInvite').onclick=async()=>{const button=$('createLeagueInvite');button.disabled=true;button.textContent='Generating…';try{const {data,error}=await ttSupabase.rpc('create_table_tap_league_invite',{p_league_id:league.id});if(error)throw error;const url=new URL(window.location.href);url.searchParams.set('leagueInvite',data);const link=url.toString();$('leagueInviteResult').classList.remove('hidden');$('leagueInviteResult').innerHTML='<h3>League invite link</h3><p class="muted small">Anyone with this link can join as a viewer. They cannot edit the league.</p><div class="league-invite-link-row"><input class="field" id="leagueInviteUrl" readonly value="'+ttLeagueEsc(link)+'"><button type="button" class="primary" id="copyLeagueInvite">Copy link</button></div>';$('copyLeagueInvite').onclick=async()=>{try{await navigator.clipboard.writeText(link);toast('Invite link copied')}catch(e){$('leagueInviteUrl').select();document.execCommand('copy');toast('Invite link copied')}};}catch(error){toast(error.message||'Could not create invite link')}finally{button.disabled=false;button.textContent='Invite players to view this league'}};
 }
 if(owner&&ended){
  $('unarchiveLeague').onclick=async()=>{
   const button=$('unarchiveLeague');button.disabled=true;button.textContent='Un-archiving…';
   try{const {error}=await ttSupabase.rpc('unarchive_table_tap_league',{p_league_id:league.id});if(error)throw error;await loadLeagues();ttOpenLeague(league.id);toast('League moved back to Current Leagues')}
   catch(error){toast(error.message||'Could not un-archive league');button.disabled=false;button.textContent='Un-archive league'}
  };
  $('deleteLeague').onclick=async()=>{
   if(!confirm('Permanently delete "'+league.name+'"?\n\nThis erases the league, its players and every game result. It cannot be undone.\n\nAre you sure you want to permanently delete this league?'))return;
   const button=$('deleteLeague');button.disabled=true;button.textContent='Deleting…';
   try{const {error}=await ttSupabase.rpc('delete_table_tap_league',{p_league_id:league.id});if(error)throw error;await loadLeagues();$('leagueDetail').classList.add('hidden');$('leagueDetail').innerHTML='';toast('League permanently deleted')}
   catch(error){toast(error.message||'Could not delete league');button.disabled=false;button.textContent='Delete league permanently'}
  };
 }
 ttLoadLeagueGames(league,players,points,owner);
}
function ttEditLeague(league){
 ttLeagueEditingId=league.id;ttLeaguePlayerDraft=(league.table_tap_league_players||[]).sort((a,b)=>a.sort_order-b.sort_order).map(p=>p.display_name);if(!ttLeaguePlayerDraft.length)ttLeaguePlayerDraft=[''];
 $('customLeagueName').value=league.name;$('customNotes').value=league.notes||'';
 const points=Array.isArray(league.placement_points)?league.placement_points:[5,4,3,2,1,0];
 document.querySelectorAll('.custom-placement-points').forEach((input,i)=>input.value=points[i]??0);
 ttRenderCustomLeaguePlayers();$('saveCustomLeague').textContent='Save league changes';$('customSaved').textContent='Editing '+league.name+'. Invited players remain view-only.';
 $('customLeagueInvite').classList.add('hidden');$('leagueDetail').classList.add('hidden');
 $('leagueHome').classList.add('hidden');$('leagueChoices').classList.add('hidden');$('leagueSetup').classList.remove('hidden');$('leagueSetupTitle').textContent=league.league_type==='magic_mondays'?'Edit Magic Mondays':'Edit Custom League';ttSetLeagueFormMode(league.league_type==='magic_mondays'?'magic_mondays':'custom');$('customLeague').classList.remove('hidden');$('presetLeague').classList.add('hidden');
}
function ttHandleTableInvite(){
 const params=new URLSearchParams(window.location.search),roomCode=params.get('join');
 if(!roomCode)return;
 params.delete('join');
 const cleaned=window.location.pathname+(params.toString()?'?'+params.toString():'')+window.location.hash;
 window.history.replaceState({},'',cleaned);
 ttBeginJoinFlow(roomCode);
}
const TT_PENDING_LEAGUE_INVITE_KEY='ttPendingLeagueInvite';
let ttPendingLeagueToken=null,ttLeagueInviteBusy=false;
function ttGetPendingLeagueToken(){if(ttPendingLeagueToken)return ttPendingLeagueToken;try{return localStorage.getItem(TT_PENDING_LEAGUE_INVITE_KEY)}catch(e){return null}}
function ttClearPendingLeagueInvite(){ttPendingLeagueToken=null;try{localStorage.removeItem(TT_PENDING_LEAGUE_INVITE_KEY)}catch(e){}$('leagueInviteModal').classList.add('hidden')}
async function ttHandleLeagueInvite(){
 const params=new URLSearchParams(window.location.search),token=params.get('leagueInvite');
 if(token){
  ttPendingLeagueToken=token;try{localStorage.setItem(TT_PENDING_LEAGUE_INVITE_KEY,token)}catch(e){}
  params.delete('leagueInvite');window.history.replaceState({},'',window.location.pathname+(params.toString()?'?'+params.toString():'')+window.location.hash);
 }
 await ttProcessPendingLeagueInvite();
}
async function ttProcessPendingLeagueInvite(){
 const token=ttGetPendingLeagueToken();if(!token||ttLeagueInviteBusy)return;
 ttLeagueInviteBusy=true;
 try{
  await ttEnsureLeagueAuth();
  const {data:userData}=await ttSupabase.auth.getUser();const permanent=!!userData?.user&&!userData.user.is_anonymous;
  const {data:info,error}=await ttSupabase.rpc('get_table_tap_league_invite_info',{p_invite_token:token});
  if(error)throw error;
  if(info.already_member){ttClearPendingLeagueInvite();await loadLeagues();page('tournament');ttOpenLeague(info.id);toast('This league is already in your leagues');return}
  page('home');
  const modal=$('leagueInviteModal'),actions=$('leagueInviteActions'),intro=$('leagueInviteIntro');
  $('leagueInviteTitle').textContent='You have been invited to view “'+info.name+'”';
  actions.replaceChildren();
  const addButton=(label,cls,handler)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(cls)b.className=cls;b.onclick=handler;actions.appendChild(b);return b};
  if(!permanent){
   intro.textContent='Leagues can only be saved to an account. Sign in or create an account to add this league to your Current Leagues. You will be able to view the player rankings and game history, but only the league host can make changes.';
   addButton('Sign in','',()=>{modal.classList.add('hidden');ttOpenAccountModal('signin')});
   addButton('Create account','primary',()=>{modal.classList.add('hidden');ttOpenAccountModal('create')});
   addButton('Not now','ghost',ttClearPendingLeagueInvite);
  }else{
   intro.textContent='Would you like to add this league to your Current Leagues? You will be able to view the player rankings and game history, but only the league host can make changes. It updates automatically when the host adds a game.';
   addButton('Yes, add this league','primary',async function(){
    this.disabled=true;this.textContent='Adding…';
    try{
     const {data:leagueId,error:joinError}=await ttSupabase.rpc('join_table_tap_league',{p_invite_token:token});if(joinError)throw joinError;
     ttClearPendingLeagueInvite();await loadLeagues();page('tournament');ttOpenLeague(leagueId);toast('League added to your Current Leagues');
    }catch(e){toast(e.message||'Could not add this league');this.disabled=false;this.textContent='Yes, add this league'}
   });
   addButton('No thanks','ghost',ttClearPendingLeagueInvite);
  }
  modal.classList.remove('hidden');
 }catch(error){ttClearPendingLeagueInvite();toast(error.message||'This league invite could not be used')}
 finally{ttLeagueInviteBusy=false}
}
$('leagueInviteClose')?.addEventListener('click',ttClearPendingLeagueInvite);
setInterval(async()=>{
 if(document.hidden||ttLeaguePollBusy||!ttSupabase||!ttUserId)return;
 const tab=$('tournament'),home=$('leagueHome');if(!tab||tab.classList.contains('hidden')||!home||home.classList.contains('hidden'))return;
 ttLeaguePollBusy=true;
 try{
  await loadLeagues(true);
  const id=ttOpenLeagueId,detail=$('leagueDetail');if(!id||detail.classList.contains('hidden'))return;
  const league=ttLeaguesCache.find(x=>x.id===id);
  if(!league){detail.classList.add('hidden');detail.innerHTML='';ttOpenLeagueId=null;return}
  if(ttGameResultDraft)return;
  const {data}=await ttSupabase.from('table_tap_league_games').select('id,table_tap_league_game_players(id)').eq('league_id',id);
  if(ttLeagueSignature(league)!==ttLeagueSig||ttGamesSignature(data)!==ttGamesSig)ttOpenLeague(id);
 }catch(e){}finally{ttLeaguePollBusy=false}
},10000);
$('startNewLeague').onclick=()=>{$('leagueHome').classList.add('hidden');$('leagueChoices').classList.remove('hidden');$('leagueSetup').classList.add('hidden');$('leagueDetail').classList.add('hidden')};
$('backToLeagues').onclick=()=>{$('leagueChoices').classList.add('hidden');$('leagueHome').classList.remove('hidden');$('leagueSetup').classList.add('hidden');$('leagueDetail').classList.add('hidden');loadLeagues()};
$('backToLeagueChoices').onclick=()=>{$('leagueSetup').classList.add('hidden');$('leagueChoices').classList.remove('hidden')};
$('chooseMagicMondays').onclick=()=>{ttResetCustomLeagueForm();ttSetLeagueFormMode('magic_mondays');$('leagueChoices').classList.add('hidden');$('leagueSetup').classList.remove('hidden');$('leagueSetupTitle').textContent='Magic Mondays';$('customLeague').classList.remove('hidden');$('presetLeague').classList.add('hidden')};
$('chooseCustomLeague').onclick=()=>{ttResetCustomLeagueForm();$('leagueChoices').classList.add('hidden');$('leagueSetup').classList.remove('hidden');$('leagueSetupTitle').textContent='Custom League';$('customLeague').classList.remove('hidden');$('presetLeague').classList.add('hidden')};
$('addCustomLeaguePlayer').onclick=()=>{if(ttLeaguePlayerDraft.length>=100){toast('A league can have up to 100 players');return}ttLeaguePlayerDraft.push('');ttRenderCustomLeaguePlayers();$('customLeaguePlayers').lastElementChild?.querySelector('input')?.focus()};
$('saveCustomLeague').onclick=async()=>{
 const button=$('saveCustomLeague');button.disabled=true;
 try{
  await ttEnsureLeagueAuth();const obj=ttReadCustomLeagueForm();
  let leagueId=ttLeagueEditingId;
  if(leagueId){const {error}=await ttSupabase.rpc('update_table_tap_custom_league',{p_league_id:leagueId,p_name:obj.name,p_players:obj.players,p_points:obj.points,p_notes:obj.notes});if(error)throw error}
  else{const mmNew=ttLeagueFormType==='magic_mondays';const {data,error}=mmNew?await ttSupabase.rpc('create_table_tap_magic_mondays_league',{p_players:obj.players,p_name:obj.name}):await ttSupabase.rpc('create_table_tap_custom_league',{p_name:obj.name,p_players:obj.players,p_points:obj.points,p_notes:obj.notes});if(error)throw error;leagueId=data}
  $('customSaved').textContent=ttLeagueEditingId?'League changes saved. Invited players can view the updated data.':'League created and saved to your Table Tap account.';
  $('customLeagueInvite').classList.remove('hidden');$('customLeagueInvite').innerHTML='<p class="muted small">Your league has been saved. Create an invite link to give other players read-only access.</p><button type="button" id="createInitialLeagueInvite" class="primary">Invite players to view this league</button><div id="initialLeagueInviteResult"></div>';
  $('createInitialLeagueInvite').onclick=async()=>{const {data,error}=await ttSupabase.rpc('create_table_tap_league_invite',{p_league_id:leagueId});if(error){toast(error.message||'Could not create invite link');return}const url=new URL(window.location.href);url.searchParams.set('leagueInvite',data);const link=url.toString();$('initialLeagueInviteResult').innerHTML='<div class="league-invite-link-row"><input class="field" id="initialLeagueInviteUrl" readonly value="'+ttLeagueEsc(link)+'"><button type="button" class="primary" id="copyInitialLeagueInvite">Copy link</button></div>';$('copyInitialLeagueInvite').onclick=async()=>{try{await navigator.clipboard.writeText(link);toast('Invite link copied')}catch(e){$('initialLeagueInviteUrl').select();document.execCommand('copy');toast('Invite link copied')}}};
  const wasEditing=!!ttLeagueEditingId;await loadLeagues();ttLeagueEditingId=null;
  $('leagueSetup').classList.add('hidden');$('leagueChoices').classList.add('hidden');$('leagueHome').classList.remove('hidden');
  toast(wasEditing?'League changes saved':(ttLeagueFormType==='magic_mondays'?'Magic Mondays league created':'Custom league created'));
  const saved=ttLeaguesCache.find(x=>x.id===leagueId);if(saved)ttOpenLeague(saved);
 }catch(error){toast(error.message||'Could not save league');$('customSaved').textContent=error.message||'Could not save league.'}
 finally{button.disabled=false}
};
$('resetCustom').onclick=()=>ttResetCustomLeagueForm();
ttRenderCustomLeaguePlayers();