# CLAUDE.md

Dino-Abenteuer (repo `dino-abenteuer`): a German-language 2D side-scrolling platformer for Oli (10), spin-off of Dino-Advent (`../dino-advent`). Rex carries Oli and Fabio (one player controls everything); free movement left/right, running, variable jumps, hand-made tile levels. Original game in the platformer genre: never copy names, characters, art, music or levels of existing games. Plain scripts in `js/` (no modules, no build), no runtime dependencies. Read `docs/ARCHITECTURE.md` before larger changes.

## Commands
```bash
npm run check     # node --check js/*.js
npm test          # Playwright, a few seconds, starts its own server on port 8791
npm run serve     # manual play on http://localhost:8766
npm run icons     # regenerate the app icons from the drawing code
```
Playwright needs Node 20+ (`/opt/homebrew/bin/node` on the dev Mac; the default `node` on PATH may be 18) and `npx playwright install chromium` once.

## Rules of this project
- **Language:** all text the player sees is German, short, kid-friendly, Swiss spelling (ss, no ß). Code, comments, docs and commits are English.
- **No build step, no external assets, no new runtime dependencies.** Art is vector drawing in canvas; sound is synthesised.
- **New source file:** add it to `index.html` (load order matters: top-level code runs in that order), to `FILES` in `sw.js` and, outside `js/`, to the copy step in `.github/workflows/ci.yml`. No top-level function or `var` may share a name with a browser built-in; `tests/files.spec.js` checks both.
- **Shared code from Dino-Advent:** `js/characters.js` and `js/helpers.js` are copies (the Rex, Oli, Fabio, Chili and enemy drawing and the UI kit); `js/art.js` holds the copied gradient/outline/glow helpers and the outfit tables. Keep them close to the originals so fixes can be ported in both directions; put new game code in the other files.
- **Save compatibility:** never rename or remove fields of the save (`dinoAbenteuer.v1`). Add new ones with defaults in `buildSave` (`js/core.js`) and add the field to `SAVE_TYPES`.
- **Release:** merging to `main` deploys to GitHub Pages via GitHub Actions (tests first): https://saschaandresgrimm.github.io/dino-abenteuer/. The deploy job stamps the service-worker cache name (`dino-abenteuer-dev` in `sw.js`) and `BUILD` in `js/core.js` (`dino-abenteuer-build`, shown bottom right on the start card); never hand-edit them and keep both literals. An installed copy reloads itself on the start card once a new release is cached.
- **Commits:** commit and push only when the user asks. Remote: `origin` (GitHub, branch `main`).

## Conventions
- Logical size 960×540, `TILE = 48`. World coordinates: the player body `G.p` has `x` = centre, `y` = feet; screen = world − `G.cam`.
- Levels are text tile maps in `js/levels.js` (legend at the top of the file). Keep every jump the main path needs within a standing jump (4 tiles up, 3 tiles across) or offer a bridge/step; running jumps (5 up, 7 across) are for shortcuts and extra amber.
- All tuning numbers live in `PHYS`, `REX`, `CAM` (`js/play.js`) and the touch layout in `PAD`/`JUMP_BTN` (`js/input.js`). Change them there, never inline; `tests/physics.spec.js` pins the jump heights and speeds.
- **One player** controls everything (concept change after phase 2: no second-player button for Fabio). Fabio still rides along and roars in the story; the player triggers the roar.
- Input goes through `pollInput()` only (keyboard, gamepad, touch merged). The touch layout copies a gamepad: d-pad left (`DPAD`), face-button diamond right (`FACE`, `FACE_BTNS`: bottom jump, left run/fire, top roar, right free for later), the same roles as the gamepad buttons. Fire = a press of the run button. A finger resting between run and jump presses both. The roar is never required to finish a level.
- Never put a flying enemy over a jump the main path needs, and leave roar cooldown time (`ROAR.cd`) between enemies that a player would roar at.
- Never use `Math.random()` for level content or enemy behaviour (use `hash()`); effects may use it.
- A new enemy kind needs: an entry in `ENEMY` and `ENEMY_CHARS` (`js/enemies.js`, `js/world.js`), its movement in `updateEnemies` (walkers turn at ledges and walls via `groundAhead`/`wallAhead`), a drawing in `drawEnemies`, a bot rule in `tests/levels.spec.js` if jumping over it is not enough, and the character in the map check there.
- Blocks Rex should bump sit 3 rows above the ground he stands on (2 free rows fit Rex small and big). Never put a block over a jump the main path needs: the head bump ends the jump.
- Bodies can be wider than a tile (Rex is 60/66 px): collision code must check every column/row a body spans.
- Health: `G.hearts` of `G.maxH`, never a hard-coded count. Falling into a pit costs no heart; running out of hearts respawns at the checkpoint with full hearts (no game over).

## Testing pitfalls
- `tests/levels.spec.js` has a bot that must finish every level without falling. If you add a level, raise `count` there. If it fails with `done:false`, print `x` (tile column) and look at the map there.
- Tests freeze the loop with `__game.manual()` and drive fixed steps with `__game.input({...})` + `__game.steps(n)`. `__game.start({ name, map })` loads a custom map (not saved).
- Screenshots for visual checks: a temporary spec with `page.screenshot`; delete it afterwards.
