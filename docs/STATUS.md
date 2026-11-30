# Status log

Newest first. Each entry: date, branch, commit ID, what changed, what was verified.

- 2026-11-30 | TableTap-Main | d93da57 | Added purge_closed_rooms migration (not yet applied to Supabase) | Verified: 1,666 bytes; SHA-256 bdb4d00f0405b965951ddc9e5886c635721c0558488cd498dd89b33e4f78ffd2
- 2026-11-30 | TableTap-Main | 9bcd332 | Card recognition removed; invite fix merged; arrow-key life shortcuts; room-closed handling | Verified: index.html 319,110 bytes; SHA-256 44c919b4c808da239bc57d9b4cff6538fe52bc5867ac8abb8137089e881742f4
- 2026-11-30 | TableTap-Main | f3cdd1a | Video negotiation fixed (messages handled one at a time per player, fixed video slots); rejoin after page refresh added; card recognition removed; invite fix merged; arrow-key life shortcuts; room-closed handling
- 2026-11-30 | TableTap-Main | this commit | Added host-leave room closure migration: supabase/migrations/20261130170500_host_leave_ends_room.sql
