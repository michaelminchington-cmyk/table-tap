/* Table Tap — Accounts
   Sign up, sign in (with "keep me signed in"), forgot/reset password, account settings, sign out, delete account.
   Part 9b of 13. Loaded straight after js/09-leagues-accounts.js; shares the same global scope.
   Guests (anonymous sessions) can host and join tables but cannot use leagues. They are deleted automatically after 24 hours.
   Declared here: function ttOpenAccountModal, function ttCloseAccountModal, function ttUpdateDashboardAccountUI, function ttOnAuthEvent, function ttApplyLeagueGate, function ttSetKeepSignedIn
*/
const TT_USERNAME_RE=/^[A-Za-z0-9_]{3,24}$/;
const TT_EMAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TT_URL_AUTH=(()=>{try{const q=new URLSearchParams((location.hash||'').replace(/^#/,''));return{type:q.get('type'),error:q.get('error_description')||q.get('error_code')||''}}catch(e){return{type:null,error:''}}})();
let ttAuthUiReady=false,ttUrlAuthHandled=false;
const ACC_PANELS=['accSignIn','accSignUp','accForgot','accReset','accNotice','accSettings'];

/* ---------- small helpers ---------- */
function accRedirect(){return window.location.origin+window.location.pathname}
function accMsg(text,kind){const el=$('accMessage');if(!el)return;el.textContent=text||'';el.classList.toggle('hidden',!text);el.classList.toggle('acc-error',kind==='error')}
function accShow(panel,title,intro){ACC_PANELS.forEach(id=>$(id).classList.toggle('hidden',id!==panel));$('accountModalTitle').textContent=title||'';$('accountModalIntro').textContent=intro||'';accMsg('')}
function accPasswordProblem(p){if(p.length<8)return 'Use a password with at least 8 characters.';if(!/[A-Za-z]/.test(p)||!/[0-9]/.test(p))return 'Your password needs at least one letter and one number.';return null}
function accFriendlyError(e){
 const raw=(e&&e.message)||String(e||''),m=raw.toLowerCase();
 if(m.includes('invalid login'))return 'Incorrect email or password.';
 if(m.includes('email not confirmed'))return 'Please confirm your email address first. Check your inbox for the verification link.';
 if(m.includes('already registered')||m.includes('already been registered'))return 'An account with this email already exists. Try signing in instead.';
 if(m.includes('rate limit')||m.includes('too many')||(e&&e.status===429))return 'Too many attempts. Please wait a few minutes and try again.';
 if(m.includes('database error saving new user')||m.includes('username already taken'))return 'That username is already taken. Please choose another.';
 if(m.includes('same password')||m.includes('different from the old'))return 'Your new password must be different from your current one.';
 if(m.includes('failed to fetch')||m.includes('network'))return 'Could not reach Table Tap. Check your connection and try again.';
 return raw||'Something went wrong. Please try again.';
}
async function accBusy(button,busyText,fn){
 const label=button.textContent;button.disabled=true;button.textContent=busyText;
 try{return await fn()}finally{button.disabled=false;button.textContent=label}
}
async function accCurrentUser(){await ttEnsureLeagueAuth();const {data}=await ttSupabase.auth.getUser();return data?.user||null}
async function accReauth(password){
 const user=await accCurrentUser();
 if(!user||user.is_anonymous||!user.email)throw new Error('Please sign in first.');
 if(!password)throw new Error('Enter your current password.');
 const {error}=await ttSupabase.auth.signInWithPassword({email:user.email,password});
 if(error)throw new Error(/invalid login/i.test(error.message)?'Your current password is incorrect.':error.message);
 return user;
}

/* ---------- keep me signed in ---------- */
function ttSetKeepSignedIn(keep){
 try{
  if(keep)localStorage.removeItem(TT_KEEP_KEY);
  else{localStorage.setItem(TT_KEEP_KEY,'0');sessionStorage.setItem('ttSessionAlive','1')}
 }catch(e){}
}

/* ---------- dashboard state, driven only by the real session ---------- */
function ttUpdateDashboardAccountUI(user){
 ttAuthUiReady=true;
 const permanent=!!user&&!user.is_anonymous;
 const username=permanent?(user.user_metadata?.username||user.email?.split('@')[0]||'Player'):'';
 const usernameEl=$('dashboardSignedInUsername');
 if(usernameEl){usernameEl.textContent=username;usernameEl.classList.toggle('hidden',!permanent)}
 const host=$('hostName');
 if(host){
  if(permanent&&(!host.value.trim()||host.value==='Player 1'||host.dataset.autoUsername==='true')){host.value=username;host.dataset.autoUsername='true'}
  else if(!permanent&&host.dataset.autoUsername==='true'){host.value='Player 1';delete host.dataset.autoUsername}
 }
 $('dashboardSignIn')?.classList.toggle('hidden',permanent);
 $('dashboardCreateAccount')?.classList.toggle('hidden',permanent);
 $('dashboardAccountSettings')?.classList.toggle('hidden',!permanent);
 $('dashboardSignOut')?.classList.toggle('hidden',!permanent);
}
setTimeout(()=>{if(!ttAuthUiReady)ttUpdateDashboardAccountUI(null)},4000);

function ttApplyLeagueGate(locked){$('leagueHome')?.classList.toggle('guest-locked',!!locked)}
function accResetLeagueViews(){
 ['leagueChoices','leagueSetup','leagueDetail'].forEach(id=>$(id)?.classList.add('hidden'));
 $('leagueHome')?.classList.remove('hidden');
 if(typeof ttOpenLeagueId!=='undefined')ttOpenLeagueId=null;
}

/* ---------- modal ---------- */
function ttCloseAccountModal(){$('accountModal')?.classList.add('hidden')}
function ttOpenAccountModal(mode){
 const modal=$('accountModal');if(!modal)return;
 modal.classList.remove('hidden');
 if(mode==='create'){accShow('accSignUp','Create your account','Choose a username, then confirm your email address.');setTimeout(()=>$('accSignUpUsername').focus(),50)}
 else if(mode==='forgot'){accShow('accForgot','Reset your password','Enter your email address and we will send you a link to choose a new password.');$('accForgotEmail').value=$('accLoginEmail').value;setTimeout(()=>$('accForgotEmail').focus(),50)}
 else if(mode==='reset'){accShow('accReset','Choose a new password','Pick a new password for your Table Tap account.');setTimeout(()=>$('accResetPassword').focus(),50)}
 else if(mode==='settings'){
  accShow('accSettings','Account settings','');
  accCurrentUser().then(user=>{
   if(!user||user.is_anonymous){ttOpenAccountModal('signin');return}
   const name=user.user_metadata?.username||'';
   $('accSettingsWho').textContent=name||'Your account';$('accSettingsEmail').textContent=user.email||'';
   $('accSetUsername').value=name;$('accSetUsername').dispatchEvent(new Event('input'));
   ['accCurPassword','accNewPassword','accNewConfirm','accNewEmail','accEmailPassword','accDeletePassword'].forEach(id=>$(id).value='');
  }).catch(e=>accMsg(accFriendlyError(e),'error'));
 }
 else{accShow('accSignIn','Sign in','Welcome back. Sign in to see your leagues and username.');$('accResend').classList.add('hidden');$('accKeepSignedIn').checked=true;setTimeout(()=>$('accLoginEmail').focus(),50)}
}
function accNotice(title,text,buttonLabel,then){
 accShow('accNotice',title,'');accMsg(text);
 const b=$('accNoticeButton');b.textContent=buttonLabel;b.onclick=then;
}

$('dashboardSignIn')?.addEventListener('click',()=>ttOpenAccountModal('signin'));
$('dashboardCreateAccount')?.addEventListener('click',()=>ttOpenAccountModal('create'));
$('dashboardAccountSettings')?.addEventListener('click',()=>ttOpenAccountModal('settings'));
$('leagueGateSignIn')?.addEventListener('click',()=>ttOpenAccountModal('signin'));
$('leagueGateSignUp')?.addEventListener('click',()=>ttOpenAccountModal('create'));
$('accountModalClose')?.addEventListener('click',ttCloseAccountModal);
$('accountModal')?.addEventListener('click',e=>{if(e.target===$('accountModal'))ttCloseAccountModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')ttCloseAccountModal()});
$('accGoSignUp').onclick=()=>ttOpenAccountModal('create');
$('accGoSignIn').onclick=()=>ttOpenAccountModal('signin');
$('accGoForgot').onclick=()=>ttOpenAccountModal('forgot');
$('accForgotBack').onclick=()=>ttOpenAccountModal('signin');

/* ---------- live username check ---------- */
function accWatchUsername(input,hint,getOwn){
 const base=hint.textContent;let timer;
 input.addEventListener('input',()=>{
  clearTimeout(timer);hint.classList.remove('acc-good','acc-bad');
  const v=input.value.trim();
  if(!v){hint.textContent=base;return}
  if(!TT_USERNAME_RE.test(v)){hint.textContent='3–24 letters, numbers or underscores only.';hint.classList.add('acc-bad');return}
  if(getOwn&&getOwn().toLowerCase()===v.toLowerCase()){hint.textContent='This is your current username.';return}
  hint.textContent='Checking…';
  timer=setTimeout(async()=>{
   try{
    await ttEnsureLeagueAuth();
    const {data,error}=await ttSupabase.rpc('tt_username_available',{p_username:v});
    if(input.value.trim()!==v)return;if(error)throw error;
    hint.textContent=data?'✓ '+v+' is available':'✗ '+v+' is already taken';hint.classList.add(data?'acc-good':'acc-bad');
   }catch(e){hint.textContent=base}
  },400);
 });
}
accWatchUsername($('accSignUpUsername'),$('accUsernameHint'));
accWatchUsername($('accSetUsername'),$('accSetUsernameHint'),()=>ttCurrentUser?.user_metadata?.username||'');

/* ---------- sign up ---------- */
$('accSignUp').addEventListener('submit',async e=>{
 e.preventDefault();
 const username=$('accSignUpUsername').value.trim(),email=$('accSignUpEmail').value.trim(),pw=$('accSignUpPassword').value,pw2=$('accSignUpConfirm').value;
 if(!TT_USERNAME_RE.test(username))return accMsg('Username must be 3–24 characters: letters, numbers or underscores.','error');
 if(!TT_EMAIL_RE.test(email))return accMsg('Enter a valid email address.','error');
 const problem=accPasswordProblem(pw);if(problem)return accMsg(problem,'error');
 if(pw!==pw2)return accMsg('The two passwords do not match.','error');
 await accBusy($('accSignUpButton'),'Creating account…',async()=>{
  try{
   await ttEnsureLeagueAuth();
   const {data:free,error:freeError}=await ttSupabase.rpc('tt_username_available',{p_username:username});
   if(freeError)throw freeError;
   if(!free)return accMsg('That username is already taken. Please choose another.','error');
   const {data,error}=await ttSupabase.auth.signUp({email,password:pw,options:{data:{username},emailRedirectTo:accRedirect()}});
   if(error)throw error;
   if(data.user&&Array.isArray(data.user.identities)&&data.user.identities.length===0)return accMsg('An account with this email already exists. Try signing in instead.','error');
   if(data.session){ttCloseAccountModal();toast('Account created');return}
   $('accLoginEmail').value=email;
   accNotice('Check your email','We have sent a verification link to '+email+'. Click it to confirm your address, then sign in. If it does not arrive within a few minutes, check your spam folder.','Go to sign in',()=>ttOpenAccountModal('signin'));
   $('accSignUpPassword').value='';$('accSignUpConfirm').value='';
  }catch(err){accMsg(accFriendlyError(err),'error')}
 });
});

/* ---------- sign in ---------- */
$('accSignIn').addEventListener('submit',async e=>{
 e.preventDefault();
 const email=$('accLoginEmail').value.trim(),password=$('accLoginPassword').value,keep=$('accKeepSignedIn').checked;
 if(!TT_EMAIL_RE.test(email)||!password)return accMsg('Enter your email address and password.','error');
 $('accResend').classList.add('hidden');
 await accBusy($('accSignInButton'),'Signing in…',async()=>{
  const wasKeeping=!(()=>{try{return localStorage.getItem(TT_KEEP_KEY)==='0'}catch(e){return false}})();
  try{
   await ttEnsureLeagueAuth();
   ttSetKeepSignedIn(keep);
   const {data,error}=await ttSupabase.auth.signInWithPassword({email,password});
   if(error){ttSetKeepSignedIn(wasKeeping);if(/not confirmed/i.test(error.message))$('accResend').classList.remove('hidden');throw error}
   ttUserId=data.user.id;ttCurrentUser=data.user;ttUpdateDashboardAccountUI(data.user);
   $('accLoginPassword').value='';ttCloseAccountModal();toast('Signed in');
   loadLeagues(true);
   if(typeof ttPendingInviteCode!=='undefined'&&ttPendingInviteCode)ttShowJoinNameStep(true);
   ttProcessPendingLeagueInvite();
  }catch(err){accMsg(accFriendlyError(err),'error')}
 });
});
$('accResend').onclick=async()=>{
 const email=$('accLoginEmail').value.trim();if(!TT_EMAIL_RE.test(email))return accMsg('Enter your email address first.','error');
 await accBusy($('accResend'),'Sending…',async()=>{
  try{await ttEnsureLeagueAuth();const {error}=await ttSupabase.auth.resend({type:'signup',email,options:{emailRedirectTo:accRedirect()}});if(error)throw error;accMsg('Verification email sent to '+email+'.')}
  catch(err){accMsg(accFriendlyError(err),'error')}
 });
};

/* ---------- forgot / reset password ---------- */
$('accForgot').addEventListener('submit',async e=>{
 e.preventDefault();
 const email=$('accForgotEmail').value.trim();if(!TT_EMAIL_RE.test(email))return accMsg('Enter a valid email address.','error');
 await accBusy($('accForgotButton'),'Sending…',async()=>{
  try{
   await ttEnsureLeagueAuth();
   const {error}=await ttSupabase.auth.resetPasswordForEmail(email,{redirectTo:accRedirect()});if(error)throw error;
   accNotice('Check your email','If an account exists for '+email+', we have sent a link to choose a new password.','Back to sign in',()=>ttOpenAccountModal('signin'));
  }catch(err){accMsg(accFriendlyError(err),'error')}
 });
});
$('accReset').addEventListener('submit',async e=>{
 e.preventDefault();
 const pw=$('accResetPassword').value,pw2=$('accResetConfirm').value;
 const problem=accPasswordProblem(pw);if(problem)return accMsg(problem,'error');
 if(pw!==pw2)return accMsg('The two passwords do not match.','error');
 await accBusy($('accResetButton'),'Saving…',async()=>{
  try{
   const {error}=await ttSupabase.auth.updateUser({password:pw});if(error)throw error;
   $('accResetPassword').value='';$('accResetConfirm').value='';
   ttCloseAccountModal();toast('Password updated. You are signed in.');
   const user=await accCurrentUser();ttCurrentUser=user;ttUpdateDashboardAccountUI(user);loadLeagues(true);
  }catch(err){accMsg(accFriendlyError(err),'error')}
 });
});

/* ---------- account settings ---------- */
$('accUsernameForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const username=$('accSetUsername').value.trim();
 if(!TT_USERNAME_RE.test(username))return accMsg('Username must be 3–24 characters: letters, numbers or underscores.','error');
 await accBusy($('accSetUsernameButton'),'Saving…',async()=>{
  try{
   await ttEnsureLeagueAuth();
   const {error}=await ttSupabase.rpc('tt_set_username',{p_username:username});if(error)throw error;
   const user=await accCurrentUser();ttCurrentUser=user;ttUpdateDashboardAccountUI(user);
   $('accSettingsWho').textContent=username;accMsg('Username updated.');
  }catch(err){accMsg(accFriendlyError(err),'error')}
 });
});
$('accPasswordForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const cur=$('accCurPassword').value,pw=$('accNewPassword').value,pw2=$('accNewConfirm').value;
 const problem=accPasswordProblem(pw);if(problem)return accMsg(problem,'error');
 if(pw!==pw2)return accMsg('The two new passwords do not match.','error');
 await accBusy($('accPasswordButton'),'Saving…',async()=>{
  try{
   await accReauth(cur);
   const {error}=await ttSupabase.auth.updateUser({password:pw});if(error)throw error;
   ['accCurPassword','accNewPassword','accNewConfirm'].forEach(id=>$(id).value='');accMsg('Password changed.');
  }catch(err){accMsg(accFriendlyError(err),'error')}
 });
});
$('accEmailForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const email=$('accNewEmail').value.trim();
 if(!TT_EMAIL_RE.test(email))return accMsg('Enter a valid email address.','error');
 await accBusy($('accEmailButton'),'Saving…',async()=>{
  try{
   await accReauth($('accEmailPassword').value);
   const {error}=await ttSupabase.auth.updateUser({email},{emailRedirectTo:accRedirect()});if(error)throw error;
   $('accNewEmail').value='';$('accEmailPassword').value='';
   accMsg('We have sent a confirmation link to '+email+'. Your email will change once you click it. You may also need to confirm from your current address.');
  }catch(err){accMsg(accFriendlyError(err),'error')}
 });
});
async function accBecomeGuest(){
 ttSetKeepSignedIn(true);ttCurrentUser=null;ttUserId=null;
 await ttConnect();
 ttUpdateDashboardAccountUI(ttCurrentUser);ttApplyLeagueGate(true);accResetLeagueViews();
 if(typeof ttLeaguesCache!=='undefined'){ttLeaguesCache=[];ttRenderLeagueLists()}
}
async function accSignOutNow(){
 if(typeof ttRoomId!=='undefined'&&ttRoomId&&!confirm('You are at a table. Signing out will take you out of it. Continue?'))return false;
 await ttEnsureLeagueAuth();
 const {error}=await ttSupabase.auth.signOut();if(error)throw error;
 await accBecomeGuest();return true;
}
$('accSignOut').onclick=async()=>{await accBusy($('accSignOut'),'Signing out…',async()=>{try{if(await accSignOutNow()){ttCloseAccountModal();toast('Signed out')}}catch(err){accMsg(accFriendlyError(err),'error')}})};
$('dashboardSignOut')?.addEventListener('click',async()=>{const b=$('dashboardSignOut');b.disabled=true;try{if(await accSignOutNow())toast('Signed out')}catch(err){toast(accFriendlyError(err))}finally{b.disabled=false}});
$('accDeleteForm').addEventListener('submit',async e=>{
 e.preventDefault();
 await accBusy($('accDeleteButton'),'Deleting…',async()=>{
  try{
   await accReauth($('accDeletePassword').value);
   if(!confirm('Permanently delete your account and all leagues you own? This cannot be undone.'))return;
   const {error}=await ttSupabase.rpc('tt_delete_my_account');if(error)throw error;
   try{await ttSupabase.auth.signOut({scope:'local'})}catch(e2){}
   await accBecomeGuest();ttCloseAccountModal();toast('Your account has been deleted');
  }catch(err){accMsg(accFriendlyError(err),'error')}
 });
});

/* ---------- reacting to the real session ---------- */
function ttOnAuthEvent(event,session){
 const user=session?.user||null;
 ttUpdateDashboardAccountUI(user);
 if(event==='PASSWORD_RECOVERY'){ttOpenAccountModal('reset');return}
 if(user&&!user.is_anonymous){
  if(event==='SIGNED_IN'){
   if(!ttUrlAuthHandled&&TT_URL_AUTH.type==='signup'){ttUrlAuthHandled=true;toast('Email confirmed. You are signed in.')}
   if(!ttUrlAuthHandled&&TT_URL_AUTH.type==='email_change'){ttUrlAuthHandled=true;toast('Email address updated.')}
   loadLeagues(true);
   ttProcessPendingLeagueInvite();
  }
 }
}
if(TT_URL_AUTH.error){
 setTimeout(()=>{
  const expired=/expired|invalid/i.test(TT_URL_AUTH.error);
  ttOpenAccountModal(expired?'forgot':'signin');
  accMsg(expired?'That link is invalid or has expired. Enter your email to get a new one, or sign in if you have already confirmed.':TT_URL_AUTH.error.replace(/\+/g,' '),'error');
 },700);
}
