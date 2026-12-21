/* Table Tap — tap menu (Add card / Add counter) and phone support
   Loaded after js/12 and before js/13. Shares the global scope with the other files.
   - Clicking or tapping a camera feed opens a small menu: Add card, Add counter.
   - Add counter opens a counter picker beside the tap; choosing one puts it where the player tapped.
   - Phone helpers: menu button, Big Picture by default, tap a ? marker to see the card, tap a counter to show its + / − buttons.
*/
let ttTapCtx=null;
function ttIsPhone(){return !!(window.matchMedia&&matchMedia('(max-width:760px)').matches)||!!(window.matchMedia&&matchMedia('(max-height:500px) and (orientation:landscape) and (pointer:coarse)').matches)}
function ttCloseTapMenus(){document.querySelectorAll('#ttTapMenu,#ttCounterPicker').forEach(el=>el.remove());ttTapCtx=null}
function ttPlaceFloating(el,x,y){
 el.style.left='0px';el.style.top='0px';
 const r=el.getBoundingClientRect(),vw=document.documentElement.clientWidth||innerWidth,vh=innerHeight,m=8;
 let left=x+12,top=y+12;
 if(left+r.width>vw-m)left=x-r.width-12;
 if(left<m)left=Math.max(m,Math.min(vw-r.width-m,x-r.width/2));
 if(top+r.height>vh-m)top=vh-r.height-m;
 if(top<m)top=m;
 el.style.left=Math.round(left)+'px';el.style.top=Math.round(top)+'px';
}
function ttOpenTapMenu(e,i,point){
 if(typeof ttIsSpectator!=='undefined'&&ttIsSpectator)return;
 ttCloseTapMenus();
 const x=e.clientX,y=e.clientY;
 ttTapCtx={i,x,y,point};
 const menu=document.createElement('div');menu.id='ttTapMenu';menu.className='tt-tap-menu';menu.setAttribute('role','menu');
 menu.innerHTML='<button type="button" role="menuitem" data-act="card">Add card</button><button type="button" role="menuitem" data-act="counter"><span aria-hidden="true">＋</span> Add counter</button>';
 document.body.appendChild(menu);ttPlaceFloating(menu,x,y);
 menu.addEventListener('click',ev=>{
  const b=ev.target.closest('button[data-act]');if(!b)return;ev.stopPropagation();
  const ctx=ttTapCtx;if(!ctx)return;
  if(b.dataset.act==='card'){ttCloseTapMenus();showCardSearchDropdown(ctx.i,ctx.point)}
  else ttOpenCounterPicker(ctx);
 });
}
function ttOpenCounterPicker(ctx){
 document.querySelectorAll('#ttTapMenu,#ttCounterPicker').forEach(el=>el.remove());
 const box=document.createElement('div');box.id='ttCounterPicker';box.className='tt-counter-picker';box.setAttribute('role','dialog');box.setAttribute('aria-label','Choose a counter');
 box.innerHTML='<div class="tt-counter-picker-head"><strong>Add a counter</strong><button type="button" class="tt-picker-close" aria-label="Close">×</button></div><div class="tt-counter-picker-grid">'+counters.map(([name,icon,label])=>'<button type="button" class="tt-counter-tile" data-counter="'+esc(name)+'" title="'+esc(label)+'"><span class="tt-counter-tile-art">'+counterImageMarkup(name,1,name==='Number')+'</span><span class="tt-counter-tile-name">'+esc(label)+'</span></button>').join('')+'</div>';
 document.body.appendChild(box);ttPlaceFloating(box,ctx.x,ctx.y);
 box.addEventListener('click',ev=>{
  ev.stopPropagation();
  if(ev.target.closest('.tt-picker-close')){ttCloseTapMenus();return}
  const t=ev.target.closest('.tt-counter-tile');if(!t)return;
  const k=t.dataset.counter;ttCloseTapMenus();ttPlaceCounterAt(ctx.i,k,ctx.x,ctx.y);
 });
}
document.addEventListener('pointerdown',e=>{if(!ttTapCtx)return;if(e.target.closest('#ttTapMenu,#ttCounterPicker'))return;ttCloseTapMenus()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')ttCloseTapMenus()});
window.addEventListener('resize',ttCloseTapMenus);

/* ---- touch: tap a counter to show its buttons, tap a ? marker to see the card ---- */
document.addEventListener('click',e=>{
 if(Date.now()-ttLastTouchAt>1500)return;
 if(ttTouchDown&&Math.abs(e.clientX-ttTouchDown.x)+Math.abs(e.clientY-ttTouchDown.y)>12)return;
 const n=e.target.closest&&e.target.closest('.feed-token,.card-marker');if(!n||e.target.closest('button'))return;
 const feed=n.closest('.feed'),i=feed?Number(String(feed.id).replace('feed','')):NaN,j=Number(n.dataset.tokenIndex);
 if(Number.isInteger(i)&&Number.isInteger(j))ttTouchTapToken(i,j);
},true);
function ttTouchTapToken(i,j){
 const feed=$('feed'+i),node=feed&&feed.querySelector('[data-token-index="'+j+'"]'),t=players[i]?.feedTokens?.[j];
 if(!node||!t)return;
 if(t.type==='card'){ttShowCardOverlay(t.name,t.image||'');return}
 const on=!node.classList.contains('controls-visible');
 document.querySelectorAll('.feed-token.controls-visible').forEach(x=>x.classList.remove('controls-visible'));
 if(on)node.classList.add('controls-visible');
}
function ttShowCardOverlay(name,image){
 if(!name)return;
 document.body.classList.add('tt-card-overlay');
 showPreviewByName(name,null,image||'');
 const close=()=>{document.body.classList.remove('tt-card-overlay');hidePreview()};
 setTimeout(()=>{const once=ev=>{document.removeEventListener('pointerdown',once,true);close()};document.addEventListener('pointerdown',once,true)},0);
}
let ttLastTouchAt=0;
let ttTouchDown=null;
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){ttLastTouchAt=Date.now();ttTouchDown={x:e.clientX,y:e.clientY}}},true);
/* A touch makes the browser fake mouse moves; without this the fake "mouse leave" right after a tap hides the counter buttons / card preview again. */
document.addEventListener('mouseleave',e=>{if(Date.now()-ttLastTouchAt<900&&e.target&&e.target.closest&&e.target.closest('.feed-token,.card-marker'))e.stopImmediatePropagation()},true);
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!e.target.closest('.feed-token'))document.querySelectorAll('.feed-token.controls-visible').forEach(x=>x.classList.remove('controls-visible'))},true);

/* ---- phone menu button: collapses the nav and table tools so the video comes first ---- */
(function(){
 const side=document.querySelector('.sidebar');if(!side||document.getElementById('ttMobileMenuBtn'))return;
 const btn=document.createElement('button');btn.type='button';btn.id='ttMobileMenuBtn';btn.className='tt-mobile-menu-btn';btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls','tableSidebar');
 btn.innerHTML='<span aria-hidden="true">☰</span> Menu';
 const brand=side.querySelector('.brand');(brand||side.firstChild).after(btn);
 const set=on=>{document.body.classList.toggle('tt-menu-open',on);btn.setAttribute('aria-expanded',on?'true':'false')};
 btn.onclick=()=>set(!document.body.classList.contains('tt-menu-open'));
 side.addEventListener('click',e=>{
  if(!document.body.classList.contains('tt-menu-open'))return;
  const b=e.target.closest('.nav button,[data-layout],#copyCode,#copyTableCode,#leaveRoom,#endRoom,.dice-actions button');
  if(b)setTimeout(()=>set(false),0);
 });
 window.ttCloseMobileMenu=()=>set(false);
})();

/* ---- phones start in Big Picture (one large feed + small buttons for the others) ---- */
let ttMobileLayoutRoom=null;
(function(){
 const orig=renderPlayers;
 renderPlayers=function(){
  if(typeof ttRoomId!=='undefined'&&ttRoomId&&ttMobileLayoutRoom!==ttRoomId){
   ttMobileLayoutRoom=ttRoomId;
   if(ttIsPhone()&&layout==='grid'&&typeof setRoomLayout==='function')setRoomLayout('big-picture');
  }
  if(!ttRoomId)ttMobileLayoutRoom=null;
  return orig.apply(this,arguments);
 };
})();

/* Phone Big Picture: tap a player's name in the strips under the main panel to bring their video up */
document.addEventListener('click',e=>{
 const n=e.target.closest&&e.target.closest('.player.bp-compact .player-display-name');if(!n)return;
 const panel=n.closest('.player'),i=Number(panel.dataset.player??panel.dataset.seat);
 if(Number.isInteger(i)&&typeof focusBigPicturePlayer==='function')focusBigPicturePlayer(i);
});
