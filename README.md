# Dino-Abenteuer

A 2D side-scrolling platformer in the browser, a spin-off of [Oli & Fabios Dino-Advent](../dino-advent). Rex carries Oli and Fabio through hand-made jungle levels: run, jump, collect amber, reach the goal gate.

Status: **phase 1 prototype**: tile engine, movement and jump feel, camera, keyboard, gamepad and touch controls, one level.

## Play
Online: https://saschaandresgrimm.github.io/dino-abenteuer/ (on the iPad: Share → Add to Home Screen, then it also works offline).

Locally:
```bash
npm run serve   # then open http://localhost:8766
```

| | Keyboard | Gamepad | Tablet |
|---|---|---|---|
| Move | ← → or A D | stick / d-pad | arrow buttons bottom left |
| Run | Shift, J or X | X / Y | hold a direction (ring lights up) |
| Jump (hold = higher) | Space, ↑, W or K | A / B | big button bottom right |
| Pause | P / Esc | Start | pause button top right |
| Restart | R | | pause menu |

## Develop
```bash
npm install
npx playwright install chromium   # once
npm run check && npm test
```
See [CLAUDE.md](CLAUDE.md) for the project rules and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the code layout.

## License
PolyForm Noncommercial 1.0.0 (same as Dino-Advent).
