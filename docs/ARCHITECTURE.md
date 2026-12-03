# Architecture

Plain JavaScript in `js/*.js`, loaded by `index.html` in this order (one shared global scope, no modules):

| File | What lives there |
|---|---|
| `core.js` | Constants (`W`, `H`, `TILE`), canvas scaling (`resize`), globals `T`, `DT`, `scene`, `G`; save game (`buildSave`, `writeSave`) |
| `art.js` | Copied from Dino-Advent: `shade`, `vgrad`, `hgrad`, `ridge`, `glow`, `outlined`/`oRex`/`oRaptor`/`oCompy`, `hslHex`, outfit tables (`JACKETS`, `FIRES`, `CHILI_ITEMS`) |
| `helpers.js` | Copied from Dino-Advent: `clamp`, `rr`, `circle`, `ell`, `txt`/`otxt`, `button`, `ico`, `woodFrame`/`panel`, particles (`burst`), toasts |
| `characters.js` | Copied from Dino-Advent: `drawRex` (with Oli and Fabio riding), `drawOli`, `drawChili`, raptors, compys, `drawAmber` … |
| `audio.js` | Small Web Audio synth: `tone`, `noise`, `SFX` |
| `levels.js` | `LEVELS`: hand-made tile maps (legend in the file) |
| `world.js` | `parseLevel` (map → grid + amber, decoration, checkpoints, start, goal), `tileAt`, `moveBody` (tile collision) |
| `input.js` | `pollInput(dt)`: keyboard, gamepad and touch merged into `{ x, run, jump, jumpEdge, pause, restart }` |
| `play.js` | `PHYS` tuning, `updatePlayer`, level flow (`startLevel`, `stepPlay`, pickups, checkpoints, falling out, `finishLevel`), camera (`CAM`) |
| `draw.js` | Parallax backdrop, cached tile sprites, decoration, checkpoints, goal gate, amber, Rex, HUD, touch controls, overlays |
| `main.js` | Fixed-step loop (`step` at 1/60 s, `draw`), UI taps, test hook `window.__game` |

## Movement
- `updatePlayer` integrates speed (ground acceleration, friction, skid when reversing, air steering that keeps running momentum), then gravity and `moveBody`.
- Jump: `PHYS.buffer` remembers a press before landing, `PHYS.coyote` allows a jump just after leaving a ledge. Take-off speed grows with horizontal speed (`runBonus`). Gravity is soft while the button is held on the way up (`gUp`), hard after release (`gCut`) and when falling (`gDown`); near the apex it softens a bit more (`hangG`).

## Collision (`moveBody`)
- Axis by axis: move x and stop at solid tiles (`#`, `S`), then move y. Falling lands on solid tiles and on one-way bridges (`=`) when the feet were above the bridge top in the previous step.
- Rising into a ceiling corner by less than `CORNER_NUDGE` px slides Rex past it instead of stopping the jump.
- The level is walled at its left and right edges; below the map is a pit (`fellOut` → respawn at the last checkpoint after `FALL_RESPAWN`).

## Camera
Horizontal: Rex sits behind the centre with `CAM.look` px of view ahead, swinging over slowly when he turns. Vertical: the camera only re-centres when Rex lands, or when he leaves the top/bottom band (so small hops do not shake the view). Both clamp to the level.

## Drawing
Tiles are painted once per look (open sides, depth, variant) into small canvases at the current device scale (`tileSprite`) and stamped each frame; ground gets grass and outlines only on open sides, so neighbours join seamlessly. Parallax layers are LP-wide (1920 px) cached canvases built with `ridge()` so they tile.

## Roadmap
1. **Prototype** (done): tile engine, movement feel, camera, keyboard/gamepad/touch, one level, tests.
2. **Core:** hittable blocks (amber block, breakable block), 3 enemies (compy walker, shell-like armoured enemy to kick, flyer), power-ups (egg = bigger Rex with an extra hit, Chili pepper = fire breath), hearts and hurt.
3. **World 1:** 4 levels + boss fortress, overworld map with paths, save progress.
4. **Later:** more worlds, secret exits, story with Götti and the Krallenkönig, music (song engine from Dino-Advent), shop.
