# Table Tap code map

The site is a static page. `index.html` holds only the page markup; the styles and the code live in separate files so each can be read and changed on its own.

## Layout

| Path | What it is |
|---|---|
| `index.html` | Page markup (dashboard, table, modals). Loads the styles and scripts below. |
| `css/base.css` | The original base `<style>` blocks (page head). |
| `css/patches.css` | The later layout/artwork `<style>` blocks (originally in the page body). |
| `js/01 … js/13` | The application code, split in the original order. |
| `api/scryfall.js` | Vercel function that proxies Scryfall card search. |
| `supabase/migrations/` | Database changes, applied in date order. |
| `docs/STATUS.md` | Running status log. |

## Rules for changing the code

1. **Load order matters.** `index.html` loads `js/01` to `js/13` in order as ordinary scripts. They share one global scope, so a function in one file can be called from another. Do not reorder or convert them to modules without testing.
2. **Nothing may run at load time that needs a later file.** Code at the top level of a file (not inside a function) may only use things declared in the same or an earlier file. Everything inside functions is free to call any file.
3. **CSS order matters.** Later rules override earlier ones. `css/patches.css` must load after `css/base.css`. Each block carries its original id in a comment.
4. **Make the smallest change in the file that owns the feature** (see the table). Add new code to the matching file, not at the end of the last one.
5. **Video code (`js/11-video-webrtc.js`) is delicate.** The lower user-id always makes the offer; signals for each peer are handled one at a time; every pair has fixed video and audio slots. Change it only with a multi-player test.
6. Test on a Vercel preview with several players before anything goes to production.

## Files

| File | Area | Contents |
|---|---|---|
| `js/01-core-state.js` | Core state and first-draw | Global variables, toast(), page(), makePlayers(), renderPlayers() (draws every player panel). |
| `js/02-life-turns-cards.js` | Life, turn order, battlefield cards | Magnifier, turn order drag/drop, life and poison changes, renderTurn(), renderCards(), removeBattleCard(). |
| `js/03-battlefield-preview.js` | Battlefield card interactions and hover preview | Battlefield card thumbnails, Scryfall card add, hover preview of cards. |
| `js/04-counters-tokens.js` | Counters and feed tokens | Counter tray, dropping counters on cards and feeds, number tokens, remove counters. |
| `js/05-feed-gestures-dice.js` | Feed gestures, dice and coin | Pointer gestures on feeds, showTemporaryResult(), rollFor(), flipFor(), ttLocalPlayerIndex(). |
| `js/06-room-buttons-shortcuts.js` | Room buttons, shortcuts, layout | Demo room, join/leave/end buttons, Space and arrow-key shortcuts, layout buttons, cameraFor(). |
| `js/07-card-search-commander-rules.js` | Card search, commander, rules | Scryfall search, card details, commander fields and identity colours, rules search. |
| `js/08-contracts.js` | Contracts and deals | Deal proposals, signing, declining and ending contracts, contract indicators. |
| `js/09-leagues-accounts.js` | Leagues and accounts | Custom leagues, league games and history, dashboard account modal, sign-in, invites to leagues/tables. |
| `js/10-supabase-room-sync.js` | Supabase connection and room sync | Supabase client, heartbeat, room events, roster, create/join table, rooms closing. |
| `js/11-video-webrtc.js` | Video (WebRTC) and feeds | TT_RTC_CONFIG, peer connections, offers/answers, camera and microphone toggles, feed zoom/flip. |
| `js/12-camera-card-search.js` | Manual card search from a feed | Clicking a feed opens the Scryfall search dropdown and adds the card to the player Battlefield Reference. |
| `js/13-startup.js` | Startup | Runs once everything above is defined: invite handling, rejoin after refresh, dashboard account. |

## What each file declares

### `js/01-core-state.js`
Global variables, toast(), page(), makePlayers(), renderPlayers() (draws every player panel).

Declares: `feedZoomLevels`, `$`, `code`, `tableName`, `players`, `active`, `phase`, `history`, `layout`, `localStream`, `bigPicturePlayerIndex`, `ttPeers`, `ttRemoteStreams`, `ttPendingIce`, `ttHelloSeen`, `ttPeerRetryTimers`, `ttMicEnabled`, `ttSpectators`, `ttIsSpectator`, `ttOpenSeatAvailable`, `cards`, `toast`, `page`, `makePlayers`, `playLifeAnimation`, `dealPromptMarkup`, `renderPlayers`, `focusBigPicturePlayer`

### `js/02-life-turns-cards.js`
Magnifier, turn order drag/drop, life and poison changes, renderTurn(), renderCards(), removeBattleCard().

Declares: `magnifierEnabled`, `toggleMagnifier`, `magnifierHide`, `magnifierMove`, `renderTurnOrder`, `draggedOrderIndex`, `orderDragStart`, `orderDrop`, `advanceTurn`, `movePlayer`, `esc`, `changeLife`, `editLife`, `changePoison`, `renderTurn`, `renderCards`, `removeBattleCard`

### `js/03-battlefield-preview.js`
Battlefield card thumbnails, Scryfall card add, hover preview of cards.

Declares: `loadBattlefieldThumbnail`, `searchBattlefieldCards`, `addBattlefieldCard`, `previewImageCache`, `previewImagePromises`, `positionPreview`, `cardPreviewMarkup`, `loadFullCardPreview`, `showPreview`, `activeBattlePreviewName`, `showPreviewByName`, `hidePreview`

### `js/04-counters-tokens.js`
Counter tray, dropping counters on cards and feeds, number tokens, remove counters.

Declares: `counterSymbol`, `counters`, `counterImageFiles`, `counterImageMarkup`, `dropCounter`, `adjustCardCounter`, `ttFeedImageRect`, `ttPositionFeedTokens`, `dropFeedToken`, `adjustFeedToken`, `editNumberToken`, `startRemoveCounter`, `finishRemoveCounter`

### `js/05-feed-gestures-dice.js`
Pointer gestures on feeds, showTemporaryResult(), rollFor(), flipFor(), ttLocalPlayerIndex().

Declares: `feedGesture`, `feedPointerDown`, `showTemporaryResult`, `ttLocalPlayerIndex`, `rollFor`, `flipFor`

### `js/06-room-buttons-shortcuts.js`
Demo room, join/leave/end buttons, Space and arrow-key shortcuts, layout buttons, cameraFor().

Declares: `ttInviteUrl`, `copySeatInvite`, `setRoomLayout`, `cameraFor`

### `js/07-card-search-commander-rules.js`
Scryfall search, card details, commander fields and identity colours, rules search.

Declares: `cardSearchState`, `cardSearchTimer`, `lastScryfallRequestAt`, `scryfallQueue`, `scryfallFetch`, `cardImage`, `cardRules`, `cardSearchRequestId`, `searchCards`, `scheduleCardSearch`, `showCardDetails`, `commanderSuggestTimers`, `suggestCommander`, `setCommander`, `updateCommanderIdentity`, `showCommanderSlot`, `ruleTopics`, `searchRuleTopics`

### `js/08-contracts.js`
Deal proposals, signing, declining and ending contracts, contract indicators.

Declares: `contracts`, `showCommander`, `hidePreview`, `commanderClass`, `dealSignedNotices`, `seenDealSignedNoticeIds`, `showDealModal`, `localRoomPlayerIndex`, `pendingDealProposerIndex`, `openDealProposalModal`, `closeDealProposalModal`, `submitDealProposal`, `renderContractOptions`, `applyDealTemplate`, `currentRoomPlayer`, `canEndContract`, `endContract`, `activeContractsForPlayer`, `updatePlayerContractIndicators`, `renderContracts`

### `js/09-leagues-accounts.js`
Custom leagues, league games and history, dashboard account modal, sign-in, invites to leagues/tables.

Declares: `ttLeaguesCache`, `ttLeagueEditingId`, `ttLeaguePlayerDraft`, `ttLeagueEsc`, `ttRenderCustomLeaguePlayers`, `ttResetCustomLeagueForm`, `ttReadCustomLeagueForm`, `ttAccountModalMode`, `TT_DASHBOARD_ACCOUNT_KEY`, `ttUpdateDashboardAccountUI`, `ttRestoreDashboardAccountUI`, `ttRefreshLeagueAccount`, `ttOpenAccountModal`, `ttCloseAccountModal`, `ttEnsureLeagueAuth`, `loadLeagues`, `ttRenderLeagueLists`, `ttGameResultDraft`, `ttGameCommanderTimers`, `ttLoadLeagueGames`, `ttOpenLeagueGameForm`, `ttRenderLeagueGameForm`, `ttSearchLeagueCommander`, `ttSaveLeagueGame`, `ttOpenLeague`, `ttEditLeague`, `ttHandleTableInvite`, `ttHandleLeagueInvite`

### `js/10-supabase-room-sync.js`
Supabase client, heartbeat, room events, roster, create/join table, rooms closing.

Declares: `TT_SUPABASE_URL`, `TT_SUPABASE_KEY`, `ttSupabase`, `ttRoomId`, `ttChannel`, `ttApplying`, `ttSyncTimer`, `ttUserId`, `ttHeartbeatTimer`, `ttPollingTimer`, `ttLastEventId`, `ttPollingBusy`, `ttIsRoomCreator`, `ttConnectPromise`, `ttAuthListenerRegistered`, `ttSeatCount`, `ttSupabaseLoader`, `ttLoadSupabaseClient`, `ttConnect`, `ttTouchRoom`, `ttStartRoomHeartbeat`, `ttStopRoomHeartbeat`, `ttHandleRoomClosed`, `ttPollRoomEvents`, `ttStartRoomPolling`, `renderSpectatorRoster`, `ttApplyRoster`, `ttAcceptOpenSeat`, `ttSnapshot`, `ttSeenLifeEffects`, `ttPublish`, `ttApply`, `ttSubscribe`, `ttCreateRoom`, `ttGenerateRoomCode`, `ttHandleCreateTable`, `ttJoinRoom`, `ttPendingInviteCode`, `ttBeginJoinFlow`, `ttShowJoinNameStep`

### `js/11-video-webrtc.js`
TT_RTC_CONFIG, peer connections, offers/answers, camera and microphone toggles, feed zoom/flip.

Declares: `TT_RTC_CONFIG`, `ttRequestPeerVideos`, `ttPlayerForOwner`, `ttSendRtc`, `toggleFeedFlip`, `setFeedZoom`, `ttAttachMedia`, `ttAddLocalTracks`, `ttSignalChains`, `ttQueueSignal`, `ttPeer`, `ttRestartPeer`, `ttMakeOffer`, `ttMakeOfferNow`, `ttHandleRtc`, `ttHandleRtcNow`, `toggleCamera`, `toggleMic`

### `js/12-camera-card-search.js`
Clicking a feed opens the Scryfall search dropdown and adds the card to the player Battlefield Reference.

Declares: `showCardSearchDropdown`, `searchCameraCardNames`, `addCameraSearchCard`, `requestCardScan`

### `js/13-startup.js`
Runs once everything above is defined: invite handling, rejoin after refresh, dashboard account.

Declares: `ttRestoreBusy`, `ttRestoreRoomSession`, `ttInitialiseDashboardAccount`
