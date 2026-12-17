/* Table Tap — Video (WebRTC) and feeds
   TT_RTC_CONFIG, peer connections, offers/answers, camera and microphone toggles, feed zoom/flip.
   Part 11 of 13. index.html loads js/01 … js/13 in this order; they share one global scope, so keep the order.
   Declared here: const TT_RTC_CONFIG, function ttRequestPeerVideos, function ttPlayerForOwner, function ttSendRtc, function toggleFeedFlip, function setFeedZoom, function ttAttachMedia, function ttAddLocalTracks, const ttSignalChains, function ttQueueSignal, function ttPeer, function ttRestartPeer, function ttMakeOffer, function ttMakeOfferNow, function ttHandleRtc, function ttHandleRtcNow, function toggleCamera, function toggleMic
*/
/* ===== end of file header; everything below is the original code, unchanged ===== */

/* Who starts the video connection between two people? Between two players it is whoever has the lower id (as before).
   A spectator always starts it, because a spectator only watches: it asks every player to send their video and sound. */
function ttIsOfferer(id){if(ttIsSpectator)return true;if(ttSpectators.some(x=>x&&x.ownerId===id))return false;return String(ttUserId)<String(id)}
const TT_RTC_CONFIG={iceServers:[{urls:'stun:stun.l.google.com:19302'}]};
/* Video quality: always full HD (1080p). Each player shares about 9 Mbps of upload between the other players
   (4 players = 3 others = 3 Mbps each, 2 players = 4 Mbps). These are caps; the browser still adapts down on slow connections. */
/* Video quality (High / Balanced / Data saver / Auto) is handled in js/11b-video-quality.js. */
async function ttTuneSenders(){return ttApplyVideoQuality()}
function ttRequestPeerVideos(){
 if(!ttRoomId||!ttUserId)return;
 const peerIds=players.filter(p=>p&&p.ownerId&&p.ownerId!==ttUserId).map(p=>p.ownerId);
 peerIds.forEach(id=>{
  // Create a peer connection immediately so incoming video can be negotiated
  // even when this player has not enabled their own camera.
  ttPeer(id);
  ttSendRtc(id,{type:'hello'});
  if(ttIsOfferer(id)&&!(ttIsSpectator&&ttPeers[id]?.connectionState==='connected'))ttMakeOffer(id).catch(e=>console.warn('Initial peer negotiation failed',id,e));
  [900,2200,4500].forEach(delay=>setTimeout(()=>{
   if(!ttRoomId||!players.some(p=>p?.ownerId===id))return;
   ttSendRtc(id,{type:'hello'});
   if(localStream)ttSendRtc(id,{type:'camera-ready'});
   if(ttIsOfferer(id)&&(!ttPeers[id]?.remoteDescription||ttPeers[id]?.connectionState==='failed'))ttMakeOffer(id).catch(e=>console.warn('Peer negotiation retry failed',id,e));
  },delay));
 });
 if(localStream)ttSendRtc('*',{type:'camera-ready'});
 setTimeout(ttTuneSenders,1500);
}
function ttPlayerForOwner(id){return players.findIndex(p=>p.ownerId===id)}
function ttSendRtc(to,signal){if(!ttSupabase||!ttRoomId||!ttUserId)return Promise.resolve(false);return ttSupabase.rpc('append_table_tap_event',{target_room:ttRoomId,event_key:crypto.randomUUID(),kind:'rtc.signal',event_payload:{from:ttUserId,to:to,signal:signal}}).then(({error})=>{if(error){console.error('RTC signalling write failed',signal?.type,error);toast('Video signalling failed: '+error.message);return false}return true}).catch(error=>{console.error('RTC signalling request failed',signal?.type,error);toast('Video signalling failed: '+(error.message||error));return false})}
function toggleFeedFlip(i,axis){const p=players[i];if(!p)return;if(axis==='x')p.feedFlipX=!p.feedFlipX;else if(axis==='y')p.feedFlipY=!p.feedFlipY;p.feedTransformUpdatedAt=Date.now();const video=document.querySelector('#feed'+i+' video.feed-video');if(video){video.style.setProperty('--feed-flip-x',p.feedFlipX?-1:1);video.style.setProperty('--feed-flip-y',p.feedFlipY?-1:1)}const panel=document.querySelector('[data-player="'+i+'"]');if(panel){panel.querySelectorAll('.feed-flip-button').forEach(b=>{const enabled=b.dataset.axis==='x'?!!p.feedFlipX:!!p.feedFlipY;b.classList.toggle('active',enabled);b.setAttribute('aria-pressed',String(enabled))})}ttPublish();toast((axis==='x'?'Horizontal':'Vertical')+' camera flip '+((axis==='x'?p.feedFlipX:p.feedFlipY)?'enabled':'disabled'))}
function setFeedZoom(i,value){const zoom=Math.max(1,Math.min(2.5,Number(value)||1));feedZoomLevels[i]=zoom;const p=players[i];if(p){p.feedZoom=zoom;p.zoomUpdatedAt=Date.now()}const video=document.querySelector('#feed'+i+' video.feed-video');if(video)video.style.setProperty('--feed-zoom',zoom);const label=document.querySelector('[data-player="'+i+'"] .feed-zoom-value');if(label)label.textContent=zoom.toFixed(1)+'×';ttPublish()}
function ttAttachMedia(){players.forEach((p,i)=>{const feed=document.getElementById('feed'+i),video=feed&&feed.querySelector('.feed-video'),stream=p.ownerId===ttUserId?localStream:ttRemoteStreams[p.ownerId];if(video&&stream){video.muted=true;video.playsInline=true;const applyNativeRatio=()=>{if(video.videoWidth&&video.videoHeight){feed.style.aspectRatio=video.videoWidth+'/'+video.videoHeight;feed.dataset.nativeRatio=video.videoWidth+'/'+video.videoHeight}};video.onloadedmetadata=()=>{applyNativeRatio();ttPositionFeedTokens(i)};if(video.srcObject!==stream){video.srcObject=stream}if(video.readyState>=1)applyNativeRatio();video.style.setProperty('--feed-zoom',p.feedZoom||feedZoomLevels[i]||1);video.style.setProperty('--feed-flip-x',p.feedFlipX?-1:1);video.style.setProperty('--feed-flip-y',p.feedFlipY?-1:1);if(video.paused)video.play().catch(err=>console.warn('Video playback blocked',err))}else if(feed){feed.style.aspectRatio='16 / 9';delete feed.dataset.nativeRatio}});ttPlaySpectatorAudio();ttUpdateQualityHints();ttRefreshCogMenu()}
/* Spectators hear the table: the video boxes are always muted, so each player's sound plays through a hidden audio element instead. */
function ttPlaySpectatorAudio(){
 if(!ttIsSpectator)return;
 let box=document.getElementById('ttSpectatorAudio');if(!box){box=document.createElement('div');box.id='ttSpectatorAudio';box.style.display='none';document.body.appendChild(box)}
 const wanted=new Set();
 players.forEach(p=>{if(!p||!p.ownerId)return;const st=ttRemoteStreams[p.ownerId];if(!st||!st.getAudioTracks().length)return;wanted.add(p.ownerId);let a=Array.from(box.children).find(x=>x.dataset.owner===p.ownerId);if(!a){a=document.createElement('audio');a.dataset.owner=p.ownerId;a.autoplay=true;box.appendChild(a)}if(a.srcObject!==st)a.srcObject=st;if(a.paused)a.play().catch(()=>{})});
 Array.from(box.children).forEach(a=>{if(!wanted.has(a.dataset.owner)){a.srcObject=null;a.remove()}});
}
function ttClearSpectatorAudio(){const b=document.getElementById('ttSpectatorAudio');if(b)b.remove()}
window.addEventListener('resize',()=>players.forEach((p,i)=>ttPositionFeedTokens(i)));
async function ttAddLocalTracks(pc){if(!localStream)return;for(const track of localStream.getTracks()){if(pc.getSenders().some(sender=>sender.track===track))continue;const transceiver=pc.getTransceivers().find(t=>t.receiver.track.kind===track.kind&&!t.sender.track);if(transceiver){await transceiver.sender.replaceTrack(track);if(transceiver.direction==='recvonly'||transceiver.direction==='inactive')transceiver.direction='sendrecv'}else if(pc._ttOfferer||pc.remoteDescription){pc.addTrack(track,localStream)}}}
const ttSignalChains={};function ttQueueSignal(id,fn){const prev=ttSignalChains[id]||Promise.resolve();const next=prev.catch(()=>{}).then(fn);ttSignalChains[id]=next;return next}
function ttPeer(id){if(ttPeers[id])return ttPeers[id];const pc=new RTCPeerConnection(TT_RTC_CONFIG);ttPeers[id]=pc;ttPendingIce[id]=[];pc._ttCreated=Date.now();pc._ttOfferer=ttIsOfferer(id);if(pc._ttOfferer){const dir=ttIsSpectator?'recvonly':'sendrecv';pc.addTransceiver('video',{direction:dir});pc.addTransceiver('audio',{direction:dir})}ttAddLocalTracks(pc);pc.onicecandidate=e=>{if(e.candidate)ttSendRtc(id,{type:'ice',candidate:e.candidate})};pc.ontrack=e=>{const t=e.track;const attach=()=>{if(ttPeers[id]!==pc)return;let st=ttRemoteStreams[id];if(e.streams&&e.streams[0])st=e.streams[0];else{st=st||new MediaStream();if(!st.getTracks().includes(t))st.addTrack(t)}ttRemoteStreams[id]=st;if(ttPlayerForOwner(id)>=0){renderPlayers();ttAttachMedia()}};if(t.muted)t.addEventListener('unmute',attach,{once:true});else attach()};pc.onconnectionstatechange=()=>{const state=pc.connectionState;if(state==='connected'){clearTimeout(ttPeerRetryTimers[id]);delete ttPeerRetryTimers[id];ttTuneSenders()}else if(state==='disconnected'){clearTimeout(ttPeerRetryTimers[id]);ttPeerRetryTimers[id]=setTimeout(()=>{if(ttPeers[id]===pc&&pc.connectionState==='disconnected')ttRestartPeer(id)},5000)}else if(state==='failed'){ttRestartPeer(id)}else if(state==='closed'){delete ttPeers[id];delete ttRemoteStreams[id]}};return pc}
function ttRestartPeer(id){clearTimeout(ttPeerRetryTimers[id]);delete ttPeerRetryTimers[id];const old=ttPeers[id];if(old){old.onconnectionstatechange=null;try{old.close()}catch(e){}}delete ttPeers[id];delete ttRemoteStreams[id];delete ttPendingIce[id];if(ttPlayerForOwner(id)>=0)renderPlayers();if(ttIsOfferer(id))ttMakeOffer(id).catch(e=>console.warn('Camera reconnect failed',e));else ttSendRtc(id,{type:'camera-ready'})}
/* Throw away our connection to one player and start a clean one (both sides do this, so the two ends always start together). */
function ttFreshPeer(id){clearTimeout(ttPeerRetryTimers[id]);delete ttPeerRetryTimers[id];const old=ttPeers[id];if(old){old.onconnectionstatechange=null;try{old.close()}catch(e){}}delete ttPeers[id];delete ttRemoteStreams[id];delete ttPendingIce[id];const pc=ttPeer(id);if(ttPlayerForOwner(id)>=0)renderPlayers();return pc}
function ttResetPeerConnection(id,attempt=0){
 if(!ttRoomId||!ttUserId||ttPlayerForOwner(id)<0)return;
 const pc=ttFreshPeer(id);ttSendRtc(id,{type:'reset'});
 /* if our request was lost, the other player never answers: ask again (twice at most) */
 if(attempt<2)setTimeout(()=>{if(ttPeers[id]===pc&&!pc.remoteDescription&&pc.signalingState==='stable')ttResetPeerConnection(id,attempt+1)},5000);
}
/* The refresh button: on your own panel it reconnects your video to everybody, on someone else's panel it reconnects just that player. */
function ttReconnectVideo(i){
 const p=players[i];if(!p||p.emptySeat||!ttRoomId||ttIsSpectator){toast('Join an online table first');return}
 if(p.ownerId===ttUserId){const others=players.filter(x=>x&&x.ownerId&&x.ownerId!==ttUserId);others.forEach((x,n)=>setTimeout(()=>ttResetPeerConnection(x.ownerId),n*200));toast('Reconnecting your video to everyone…')}
 else{ttResetPeerConnection(p.ownerId);toast('Reconnecting '+(p.name||'player')+'’s video…')}
 setTimeout(ttTuneSenders,3000);
}
/* Safety net: every 5 seconds, if a connection to another player has not come up after 15 seconds, the player with the lower id restarts it
   (up to 4 times), so a stuck video recovers by itself without anyone pressing anything. */
const ttAutoResets={};
function ttHealthCheck(){
 if(!ttRoomId||!ttUserId)return;
 players.filter(p=>p&&p.ownerId&&p.ownerId!==ttUserId).forEach(p=>{
  const id=p.ownerId,pc=ttPeers[id];
  const stuckExchange=pc&&pc.signalingState!=='stable'&&Date.now()-Math.max(pc._ttOfferAt||0,pc._ttCreated||0)>20000;
  if(pc&&pc.connectionState==='connected'&&!stuckExchange){delete ttAutoResets[id];return}
  if(!pc||Date.now()-(pc._ttCreated||0)<15000)return;
  if(!ttIsOfferer(id)){/* nudge the other player, but ever more slowly (15s, 30s, 60s, then every 2 minutes) instead of every 5 seconds forever */if(localStream){const n=pc._ttNudges||0,wait=Math.min(120000,15000*Math.pow(2,n));if(Date.now()-(pc._ttNudgeAt||0)>=wait){pc._ttNudgeAt=Date.now();pc._ttNudges=n+1;ttSendRtc(id,{type:'camera-ready'});if(n>=1)ttQualityNoteTrouble()}}return}
  const rec=ttAutoResets[id]||(ttAutoResets[id]={n:0,at:0});if(rec.n>=4)return;/* wait longer after each failed restart: 15s, 30s, 60s */if(Date.now()-rec.at<15000*Math.pow(2,rec.n-1)&&rec.n>0)return;rec.at=Date.now();rec.n++;if(rec.n>=2)ttQualityNoteTrouble();
  console.warn('Video connection to',p.name||id,'did not come up; restarting it (attempt '+rec.n+')');
  ttResetPeerConnection(id);
 });
}
setInterval(ttHealthCheck,5000);
/* If an offer is still unanswered after 6 seconds, send it again (up to 3 times) so one lost message cannot leave two players unable to see each other. */
function ttWatchOffer(id,pc,stamp,tries){setTimeout(()=>{if(ttPeers[id]!==pc||pc._ttOfferAt!==stamp||pc.signalingState!=='have-local-offer'||tries>=3)return;pc._ttOfferAt=Date.now();const next=pc._ttOfferAt;ttSendRtc(id,{type:'offer',description:pc.localDescription});ttWatchOffer(id,pc,next,tries+1)},6000)}
function ttMakeOffer(id){return ttQueueSignal(id,()=>ttMakeOfferNow(id))}
async function ttMakeOfferNow(id){const pc=ttPeer(id);await ttAddLocalTracks(pc);if(pc.signalingState==='have-local-offer'){/* an offer is already waiting for its answer: if it has waited a while it may have been lost, so send it again */if(pc.localDescription&&Date.now()-(pc._ttOfferAt||0)>4000){pc._ttOfferAt=Date.now();console.warn('Video offer was not answered; sending it again',id);await ttSendRtc(id,{type:'offer',description:pc.localDescription});ttWatchOffer(id,pc,pc._ttOfferAt,1)}else console.info('Skipping duplicate video offer',id,pc.signalingState);return}if(pc.signalingState!=='stable'){console.info('Skipping duplicate video offer',id,pc.signalingState);return}try{const offer=await pc.createOffer();await pc.setLocalDescription(offer);const stamp=pc._ttOfferAt=Date.now();const sent=await ttSendRtc(id,{type:'offer',description:pc.localDescription});if(!sent)console.warn('Video offer could not be sent to',id);ttWatchOffer(id,pc,stamp,0)}catch(error){console.error('Video offer creation failed for',id,error);toast('Could not start video with another player: '+(error.message||error));throw error}}
function ttHandleRtc(payload){if(!payload||(payload.to!==ttUserId&&payload.to!=='*')||payload.from===ttUserId)return;return ttQueueSignal(payload.from,()=>ttHandleRtcNow(payload))}
async function ttHandleRtcNow(payload){if(!payload||(payload.to!==ttUserId&&payload.to!=='*')||payload.from===ttUserId)return;const id=payload.from,s=payload.signal||{};try{if(s.type==='hello'){if(!ttHelloSeen.has(id)){ttHelloSeen.add(id);ttSendRtc(id,{type:'hello'});if(localStream)ttSendRtc(id,{type:'camera-ready'})}return}if(s.type==='camera-ready'){if(ttIsOfferer(id)){await ttMakeOfferNow(id)}else{ttSendRtc(id,{type:'camera-ready-ack'});[1200,3000,6000].forEach(delay=>setTimeout(()=>{if(!ttRemoteStreams[id]&&!ttPeers[id]?.remoteDescription)ttSendRtc(id,{type:'camera-ready-ack'})},delay))}return}if(s.type==='camera-ready-ack'){if(ttIsOfferer(id))await ttMakeOfferNow(id);return}if(s.type==='quality-hint'){ttHandleQualityHint(id,s.want);return}if(s.type==='reset'){ttFreshPeer(id);ttSendRtc(id,{type:'reset-done'});if(ttIsOfferer(id))await ttMakeOfferNow(id);return}if(s.type==='reset-done'){if(ttIsOfferer(id))await ttMakeOfferNow(id);return}const pc=ttPeer(id);if(s.type==='offer'){/* the lower id is always the one who offers, so a new offer from them always wins: drop any half-finished exchange of ours instead of ignoring it */if(pc.signalingState==='have-local-offer'){try{await pc.setLocalDescription({type:'rollback'})}catch(e){}}await pc.setRemoteDescription(new RTCSessionDescription(s.description));for(const c of ttPendingIce[id])await pc.addIceCandidate(c);ttPendingIce[id]=[];await ttAddLocalTracks(pc);const answer=await pc.createAnswer();await pc.setLocalDescription(answer);await ttSendRtc(id,{type:'answer',description:pc.localDescription})}else if(s.type==='answer'){if(pc.signalingState!=='have-local-offer'){console.info('Ignoring stale video answer',id,pc.signalingState);return}await pc.setRemoteDescription(new RTCSessionDescription(s.description));for(const c of ttPendingIce[id])await pc.addIceCandidate(c);ttPendingIce[id]=[]}else if(s.type==='ice'){const c=new RTCIceCandidate(s.candidate);if(pc.remoteDescription)await pc.addIceCandidate(c);else ttPendingIce[id].push(c)}else if(s.type==='renegotiate'&&ttIsOfferer(id)){await ttMakeOfferNow(id)}}catch(e){const detail=[e?.name,e?.message].filter(Boolean).join(': ')||String(e);console.error('WebRTC negotiation failed', {peer:id,signalType:s.type,signalingState:ttPeers[id]?.signalingState,connectionState:ttPeers[id]?.connectionState,error:e});toast('Video connection issue: '+detail)}}
async function toggleCamera(){if(localStream){localStream.getTracks().forEach(t=>t.stop());localStream=null;ttMicEnabled=false;Object.values(ttPeers).forEach(pc=>pc.getSenders().forEach(x=>{if(x.track)pc.removeTrack(x)}));renderPlayers();return}const i=players.findIndex(p=>p.ownerId===ttUserId);if(i<0){toast('Join an online room before enabling your camera');return}await cameraFor(i)}
function toggleMic(){if(!localStream)return;ttMicEnabled=!ttMicEnabled;localStream.getAudioTracks().forEach(t=>t.enabled=ttMicEnabled);renderPlayers();toast(ttMicEnabled?'Microphone enabled':'Microphone muted')}