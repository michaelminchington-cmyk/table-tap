# Oddsoup

A falling-substance sandbox for phones. Plain HTML, CSS and JavaScript with no build step: open `index.html`, or visit `/oddsoup/` once deployed. It shares nothing with Table Tap.

- `elements.js`: substances and reactions. Add a line to either table to extend the game.
- `creatures.js`: what the main creature is built from (bodies, limbs, heads, backs, powers), how it is drawn, and the small background life.
- `sim.js`: the falling-substance simulation (no DOM).
- `bodies.js`: solid shapes as rigid bodies: falling, tipping, stacking, floating, breaking (no DOM).
- `life.js`: the one creature per game (hatching, growing, final-form powers, old age and the family) and the small life (no DOM).
- `saves.js`: save files on the device, copied to the player's private storage when running as a Claude artifact.
- `app.js`: drawing, touch, journal, sound, new and saved games.
- `test.cjs`: `node test.cjs`, or run the parts side by side: `rules r0 r1 r2 r3 world grow0..grow4 final0..final4 small solid family air`.
