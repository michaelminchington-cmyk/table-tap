# Status log

Newest first. Each entry: date, branch, commit ID, what changed, what was verified.

- 30 Nov 2026: TableTap-Main is now the production and default branch. All other branches were archived as `archive/*` tags (32 tags) and deleted. Video negotiation fixed, rejoin after refresh added, host leaving closes the table, closed rooms auto-delete.

- 2026-11-30 | TableTap-Main | d93da57 | Added purge_closed_rooms migration (not yet applied to Supabase) | Verified: 1,666 bytes; SHA-256 bdb4d00f0405b965951ddc9e5886c635721c0558488cd498dd89b33e4f78ffd2
- 2026-11-30 | TableTap-Main | 9bcd332 | Card recognition removed; invite fix merged; arrow-key life shortcuts; room-closed handling | Verified: index.html 319,110 bytes; SHA-256 44c919b4c808da239bc57d9b4cff6538fe52bc5867ac8abb8137089e881742f4
- 2026-11-30 | TableTap-Main | f3cdd1a | Video negotiation fixed (messages handled one at a time per player, fixed video slots); rejoin after page refresh added; card recognition removed; invite fix merged; arrow-key life shortcuts; room-closed handling
- 2026-11-30 | TableTap-Main | this commit | Added host-leave room closure migration: supabase/migrations/20261130170500_host_leave_ends_room.sql
30 Nov 2026: index.html split into css/base.css, css/patches.css and js/01–js/13 (see docs/CODE_MAP.md); no behaviour change. Fixed: passing the turn now syncs the gold turn indicator to all players. Spacebar passing for any seated player left as is, by decision.
Video quality raised to 1080p capture with per-peer bitrate caps (4 players = 3 Mbps each).
Fixed: open card searches and typing are no longer interrupted when another player acts (js/13-startup.js).
5-player table layout: first four panels fill the screen, fifth panel reached by scrolling (css/patches.css).
Video hardening: lost offers are resent, stuck connections restart themselves, and a reconnect (↻) button sits next to the zoom slider on each player panel (js/01, js/11, css/patches.css).
