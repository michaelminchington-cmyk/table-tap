/* Table Tap — Manual card search from a feed
   Clicking a feed opens the Scryfall search dropdown and adds the card to the player Battlefield Reference.
   Part 12 of 13. index.html loads js/01 … js/13 in this order; they share one global scope, so keep the order.
   Declared here: function showCardSearchDropdown, function searchCameraCardNames, function addCameraSearchCard, function requestCardScan
*/
/* ===== end of file header; everything below is the original code, unchanged ===== */





























function showCardSearchDropdown(i,point){
 const feed=$('feed'+i);if(!feed||!players[i])return;
 document.querySelectorAll('.card-manual-search-layer').forEach(el=>el.remove());
 hidePreview();
 const layer=document.createElement('div');layer.className='card-manual-search-layer';
 const left=Math.max(8,Math.min(feed.clientWidth-310,point.x+14));
 const top=Math.max(8,Math.min(feed.clientHeight-205,point.y+14));
 layer.style.cssText='position:absolute;z-index:35;left:'+left+'px;top:'+top+'px;width:min(290px,calc(100% - 16px));max-height:205px;overflow:visible;padding:10px;background:#091321f5;border:1px solid #7188a8;border-radius:10px;box-shadow:0 8px 26px #000b;color:#eef5ff;pointer-events:auto';
 layer.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px"><strong style="font-size:12px">Search for a card</strong><button type="button" class="card-manual-search-close" aria-label="Close" style="padding:2px 7px">×</button></div><input class="card-manual-search-input" type="search" autocomplete="off" placeholder="Search Magic cards…" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #536984;border-radius:6px;background:#101d2d;color:#fff;font-size:12px"><div class="card-manual-search-results" style="max-height:145px;overflow:auto;margin-top:6px"></div>';
 layer._point=point;
 feed.appendChild(layer);
 const input=layer.querySelector('.card-manual-search-input'),results=layer.querySelector('.card-manual-search-results');
 let timer;
 input.oninput=()=>{
  clearTimeout(timer);const q=input.value.trim();
  if(q.length<2){results.innerHTML=q?'<div class="muted small">Type at least 2 characters…</div>':'';return}
  results.innerHTML='<div class="muted small">Searching Scryfall…</div>';
  timer=setTimeout(()=>searchCameraCardNames(q,results),220);
 };
 results.onclick=e=>{
  const option=e.target.closest('[data-manual-card-name]');
  if(option)addCameraSearchCard(i,option.dataset.manualCardName,layer);
 };
 results.onpointerover=e=>{
  const option=e.target.closest('[data-manual-card-name]');
  if(option&&results.contains(option))showPreviewByName(option.dataset.manualCardName,e);
 };
 results.onpointerout=e=>{
  const option=e.target.closest('[data-manual-card-name]');
  if(option&&(!e.relatedTarget||!option.contains(e.relatedTarget)))hidePreview();
 };
 layer.querySelector('.card-manual-search-close').onclick=()=>{layer.remove();hidePreview()};
 input.focus();
}
async function searchCameraCardNames(query,results){
 try{
  const d=await scryfallFetch('https://api.scryfall.com/cards/autocomplete?q='+encodeURIComponent(query));
  if(!results.isConnected)return;
  results.innerHTML=(d.data||[]).slice(0,10).map(name=>'<button type="button" data-manual-card-name="'+esc(name)+'" style="display:block;width:100%;text-align:left;padding:7px 8px;border:0;border-bottom:1px solid #26384d;background:transparent;color:#eef5ff;font-size:11px;cursor:pointer">'+esc(name)+'</button>').join('')||'<div class="muted small">No matching cards found.</div>';
 }catch(error){if(results.isConnected)results.innerHTML='<div class="muted small">Search failed. Try again.</div>'}
}
async function addCameraSearchCard(i,name,layer){
 if(!players[i])return;
 const results=layer.querySelector('.card-manual-search-results');
 results.innerHTML='<div class="muted small">Adding card…</div>';
 try{
  const d=await scryfallFetch('https://api.scryfall.com/cards/named?exact='+encodeURIComponent(name));
  if(/\\bland\\b/i.test(d.type_line||'')){
   results.innerHTML='<div class="muted small">Lands are not shown in Battlefield Reference.</div>';return;
  }
  const owner=players[i].name;
  cards.push({id:'manual-'+crypto.randomUUID(),name:d.name,type:d.type_line||'Card',
   text:d.oracle_text||d.card_faces?.map(face=>face.oracle_text||'').join(' // ')||'',
   owner,counters:{},image_uris:d.image_uris||null,card_faces:d.card_faces||null,manual:true});
  addCardMarker(i,layer._point,d);
  renderCards();renderPlayers();ttPublish();layer.remove();hidePreview();
  toast(d.name+' added to '+owner+'’s Battlefield Reference');
 }catch(error){results.innerHTML='<div class="muted small">Could not add that card. Try another search.</div>'}
}




function requestCardScan(e,i){
 // Clicking a feed opens Scryfall search for the player who owns that feed.
 if(e.target.closest('button,.feed-token,.card-marker,.card-manual-search-layer'))return;
 const feed=$('feed'+i);if(!feed||!players[i]||players[i].emptySeat)return;
 const rect=feed.getBoundingClientRect();
 const point={x:e.clientX-rect.left,y:e.clientY-rect.top};
 if(typeof ttOpenTapMenu==='function')ttOpenTapMenu(e,i,point);else showCardSearchDropdown(i,point);
}

/* "?" marker left on the feed where the player clicked; hover shows the card, drag to move, × or drag off the feed removes it */
function addCardMarker(i,point,d){
 const p=players[i],feed=$('feed'+i);if(!p||!feed||!point)return;
 const box=ttFeedImageRect(feed,i),minX=Math.min(.5,29/Math.max(1,box.width)),minY=Math.min(.5,29/Math.max(1,box.height));
 p.feedTokens=p.feedTokens||[];
 p.feedTokens.forEach(t=>t.selected=false);
 p.feedTokens.push({type:'card',name:d.name,image:d.image_uris?.normal||d.card_faces?.[0]?.image_uris?.normal||'',space:'video',
  x:Math.max(minX,Math.min(1-minX,(point.x-box.left)/Math.max(1,box.width))),
  y:Math.max(minY,Math.min(1-minY,(point.y-box.top)/Math.max(1,box.height)))});
}
function showCardMarkerPreview(e,i,j){const t=players[i]?.feedTokens?.[j];if(!t||t.type!=='card'||feedGesture)return;showPreviewByName(t.name,e,t.image||'')}
function removeCardMarker(i,j){const t=players[i]?.feedTokens?.[j];if(!t||t.type!=='card')return;players[i].feedTokens.splice(j,1);hidePreview();renderPlayers();ttPublish();toast('Card marker removed')}
