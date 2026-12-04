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
| `world.js` | `parseLevel` (map → grid + amber, enemies, items, decoration, checkpoints, start, goal), `tileAt`, `moveBody` (tile collision) |
| `enemies.js` | `ENEMY` table, `updateEnemies` (wake-up, hop/patrol/fly, cliff turn, stun), `touchEnemy` (stomp or hurt), `knock`; items (`newItem`, `updateItems`, `collect`); blocks (`hitBlock`, bump animation); fire breath (`FIRE`, `breathFire`, `updateShots`, `meltAt`); Fabio's roar (`ROAR`, `roar`, `updateRoar`, `TREE_AMBER`); pop-ups |
| `input.js` | `pollInput()`: keyboard, gamepad and touch merged into `{ x, run, jump, jumpEdge, fireEdge, roarEdge, pause, restart }`; gamepad-style touch layout (`DPAD`, `FACE`, `facePos`, `facesUnder`, `dpadDir`) |
| `play.js` | `PHYS`/`REX`/`REX_BIG` tuning, `updatePlayer`, level flow (`startLevel`, `stepPlay`, pickups, checkpoints, falling out, `finishLevel`), health (`hurt`, `grow`, `respawn`), camera (`CAM`) |
| `draw.js` | Parallax backdrop, cached tile sprites, decoration, checkpoints, goal gate, amber, Rex, HUD, touch controls, overlays |
| `main.js` | Fixed-step loop (`step` at 1/60 s, `draw`), UI taps, test hook `window.__game` |

## Movement
- `updatePlayer` integrates speed (ground acceleration, friction, skid when reversing, air steering that keeps running momentum), then gravity and `moveBody`.
- Jump: `PHYS.buffer` remembers a press before landing, `PHYS.coyote` allows a jump just after leaving a ledge. Take-off speed grows with horizontal speed (`runBonus`). Gravity is soft while the button is held on the way up (`gUp`), hard after release (`gCut`) and when falling (`gDown`); near the apex it softens a bit more (`hangG`).

## Collision (`moveBody`)
- Axis by axis: move x and stop at solid tiles (`#`, `S`), then move y. Falling lands on solid tiles and on one-way bridges (`=`) when the feet were above the bridge top in the previous step.
- Rising into a ceiling corner by less than `CORNER_NUDGE` px slides Rex past it instead of stopping the jump.
- The level is walled at its left and right edges; below the map is a pit (`fellOut` → respawn at the last checkpoint after `FALL_RESPAWN`).

## Blocks, items, enemies, health
- Blocks (`A` amber, `E` egg, `B` brittle, `U` used) are solid tiles listed in `BLOCKS`. When Rex's head hits one, `updatePlayer` calls `hitBlock` with the column under the middle of his head: `A` pays one amber, `E` releases the Glut-Ei (it rises, hops off towards where Rex faces and stops on the ground below), `B` breaks only for big Rex, everything bumps and knocks enemies standing on top.
- Enemies sleep until Rex is within `WAKE_DIST`. `touchEnemy` decides: Rex falling with his feet above the enemy's head in the previous step (`p.py`) stomps (bounce, higher with jump held; chain counter `G.chain`, from 3 in a row each stomp pays an amber), anything else is `hurt`.
- Health: `G.hearts` of `G.maxH` (never hard-code the count). `hurt` shrinks big Rex (no heart lost) or costs a heart, then `INV_TIME` of blinking safety. Out of hearts = back to the last checkpoint with full hearts (`G.kos`). Falling into a pit costs no heart and keeps the Glut-Ei.
- Power: `power(p)` is 0 small, 1 Glut-Rex (`p.big`), 2 Feuer-Rex (`p.fire`, always big). A hit steps one level down; `grow`/`powerFire` freeze the world for `GROW_FREEZE` while Rex flickers between the old (`p.fromPow`) and the new look (`p.growT`).
- Fire (`F` block → Chili-Schote): a press of the run button (all devices) spits a fireball, at most `FIRE.max` at a time. Fireballs bounce along the ground, knock enemies over and melt ice blocks (`I`, each holds one amber).
- Roar: always available with a cooldown, on the top face button (touch and gamepad), E/B on the keyboard. Stunned enemies (`e.stun`) are harmless and still stompable; trees drop `TREE_AMBER` once. A roar is never required to finish a level; the level bot uses it whenever an enemy is close ahead.

## Camera
Horizontal: Rex sits behind the centre with `CAM.look` px of view ahead, swinging over slowly when he turns. Vertical: the camera only re-centres when Rex lands, or when he leaves the top/bottom band (so small hops do not shake the view). Both clamp to the level.

## Drawing
Tiles are painted once per look (open sides, depth, variant) into small canvases at the current device scale (`tileSprite`) and stamped each frame; ground gets grass and outlines only on open sides, so neighbours join seamlessly. Parallax layers are LP-wide (1920 px) cached canvases built with `ridge()` so they tile.

## Roadmap
1. **Prototype** (done): tile engine, movement feel, camera, keyboard/gamepad/touch, one level, tests.
2. **Core** (done): blocks (amber, egg, brittle), wētā and snow raptor, Glut-Ei (big Rex, one extra hit), hearts and hurt.
2b. **Core, part 2** (done): Chili-Schote with fire breath, ice blocks, Fabio's roar, frost ptero. The Krallenkönig helper spots follow with world 4.
3. **World 1 (Farn-Dschungel, see STORY.md):** 4 levels + boss fortress (Frost-Raptor Zack), overworld map with paths, save progress.
4. **Later:** more worlds, secret exits, story with Götti and the Krallenkönig, music (song engine from Dino-Advent), shop.
