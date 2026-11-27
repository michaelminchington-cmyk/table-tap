# Table Tap multiplayer backend

This folder contains the first shared-state database migration.

## Supabase project setup
1. Create or connect a Supabase project.
2. In Authentication → Providers, enable **Anonymous Sign-Ins**.
3. Run `001_shared_rooms.sql` in the Supabase SQL Editor.
4. Add the Supabase project URL and anon/publishable key to the Table Tap Vercel project as:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`

The anon key is intended for browser use; never put a service-role key in the browser.

## Data model
- `rooms`: room identity and open/closed status.
- `room_members`: authenticated anonymous browser sessions joined to a room.
- `room_events`: append-only event stream for game actions.

Room creation/join and event writes are performed through security-definer RPCs. RLS limits room and event reads to members. Each action should have a client-generated UUID event key so retries are idempotent.

## Event contract (initial)
Use small, descriptive events such as:
- `room.initialized` — player list, starting life, commander selection.
- `life.changed` — player ID and new life total / delta.
- `counter.changed` — player ID, counter type, new value.
- `token.added`, `token.moved`, `token.removed`, `token.quantity_changed`.
- `dice.rolled`, `coin.flipped`.
- `turn.changed`, `turn_order.changed`.
- `contract.proposed`, `contract.signed`, `contract.declined`, `contract.ended`.
- `commander.changed`.

Persist the event before applying it locally; subscribers apply committed events from other members. Do not broadcast camera frames through this event stream—video will use a dedicated WebRTC service later.


## Custom leagues
The `002_custom_leagues.sql` migration adds centrally stored custom leagues, manually entered player names, six configurable placement scores, and shareable viewer invites. League creators can update league settings through owner-checked RPC functions. Invitees join through a tokenised link and receive read-only access enforced by Row Level Security; invite tokens are stored as hashes.


## League game results
The `003_league_game_results.sql` migration adds league game records and participant snapshots (placement plus two optional commanders). League members can read game history; only the league creator can submit results through the owner-checked `record_table_tap_league_game` RPC.
