# Dino-Abenteuer

A 2D side-scrolling platformer in the browser, a spin-off of [Oli & Fabios Dino-Advent](../dino-advent). Rex carries Oli and Fabio through hand-made jungle levels: run, jump, collect amber, reach the goal gate.

Status: **world 1, second pass**: a world map with the Farn-Dschungel, each level built around one idea (bounce ferns, Frostzahn's snowballs and a giant snowball chase, moving and falling platforms in the tree tops, switch blocks, a tower climb against rising water) and the Farn-Festung with the boss Frost-Raptor Zack; three hidden Glutfunken per level; plan in [docs/WORLD1.md](docs/WORLD1.md), design rules in [docs/DESIGN.md](docs/DESIGN.md). Also the weka thief, Opa Tua and Kiwi as helpers. Before that, phase 2: tile engine and movement, blocks (amber, Glut-Ei, Chili-Schote, brittle, ice), wētā, snow raptors and frost pteros, hearts, fire breath and the roar, double jump, ducking, Stampfer, gliding with the Feder, dropping through bridges, tree stumps down into a glow-worm cave; gamepad-style touch controls; one feature course (Übungs-Pfad) with a signpost before every move. Story: [docs/STORY.md](docs/STORY.md).

## Play
Online: https://saschaandresgrimm.github.io/dino-abenteuer/ (on the iPad: Share → Add to Home Screen, then it also works offline).

Locally:
```bash
npm run serve   # then open http://localhost:8766
```

One player controls everything. The tablet controls are laid out like a gamepad: d-pad on the left, four buttons in a diamond on the right, in the same places as on a controller.

| | Keyboard | Gamepad | Tablet |
|---|---|---|---|
| Move | ← → or A D | stick / d-pad | d-pad (slide to turn) |
| Run (hold) | Shift, J or X | left button (X) | left button |
| Jump (hold = higher) | Space, ↑, W or K | bottom button (A), also right (B) | bottom button |
| Running jump | both together | both together | rest the thumb between left and bottom |
| Fire breath (with the Chili-Schote) | press Shift, J or X | press X | press the left button |
| Double jump | jump again in the air | A again | bottom button again |
| Roar | E or B | top button (Y) or a shoulder | top button |
| Duck / crawl | ↓ or S on the ground | d-pad down | d-pad down |
| Stampfer (smash down) | ↓ or S in the air | d-pad down in the air | d-pad down in the air |
| Drop through a bridge | ↓ + jump | down + A | down + bottom button |
| Glide (with the Feder) | hold jump while falling | hold A | hold the bottom button |
| Into a tree stump | ↓ while standing on it | d-pad down | d-pad down |
| Map: walk / enter a level | ← → / Space | d-pad / A | tap a plate |
| Menu (continue, controls, restart, back to the map) | P / Esc | Start | Menü button top right |
| Restart | R | | menu |

## Develop
```bash
npm install
npx playwright install chromium   # once
npm run check && npm test
```
See [CLAUDE.md](CLAUDE.md) for the project rules and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the code layout.

## License
PolyForm Noncommercial 1.0.0 (same as Dino-Advent).
