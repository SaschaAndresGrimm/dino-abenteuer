'use strict';
// Main loop: fixed 1/60 s steps, drawing, UI taps and the test hook.
// =====================================================================
// Main loop
// =====================================================================
const STEP = 1 / 60;
let last = 0, acc = 0, testOverride = null, manual = false;

function uiTap(p) { // taps that are not on a button
  if (menu) return true; // the open menu swallows taps beside its buttons
  if (scene === 'map') return mapTap(p);
  return false;
}
function uiConfirm() { // Enter
  if (dlg) dlgAdvance();
  else if (menu) menuConfirm();
  else if (scene === 'map') mapConfirm();
  else if (G && G.done > resultsAt() + 0.2) goMap();
}
function step(dt) {
  T += dt; DT = dt;
  if (window.updateReady && scene === 'map' && mapS.title) { window.updateReady = false; location.reload(); return; } // new release: reload on the start card
  const raw = testOverride ? Object.assign({ x: 0, down: false, run: false, jump: false, jumpEdge: false, fireEdge: false, roarEdge: false, pause: false, restart: false }, testOverride) : pollInput();
  if (testOverride) testOverride.jumpEdge = testOverride.fireEdge = testOverride.roarEdge = false;
  if (dlg) { stepDialog(dt, raw); return; } // a story card holds the game still
  if (scene === 'play') stepPlay(dt, raw);
  else if (scene === 'map') stepMap(dt, raw);
}
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(DPR * SC, 0, 0, DPR * SC, OX * DPR, OY * DPR);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  buttons = [];
  if (scene === 'play') drawPlay();
  else if (scene === 'map') drawMap();
  if (dlg) drawDialog();
  ctx.restore();
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!manual) { acc += dt; let n = 0; while (acc >= STEP && n < 6) { step(STEP); acc -= STEP; n++; } if (n === 6) acc = 0; }
  draw();
}
initMap();
startMusic();
requestAnimationFrame(frame);

// Test hook: tests freeze the loop (manual) and drive steps with a fixed input.
window.__game = {
  get G() { return G; }, get save() { return save; }, get scene() { return scene; }, get menu() { return menu; }, get map() { return mapS; },
  PHYS, SPRINT, CARRY, REX, REX_BIG, MOVES, TILE, LEVELS, ZACK, MAP_NODES, MUS, THEMES, composeTheme, musicWant, musicPump,
  manual(on = true) { manual = on; },
  input(o) { testOverride = o ? Object.assign({}, o) : null; },
  press() { if (testOverride) { testOverride.jump = true; testOverride.jumpEdge = true; } },
  fire() { if (testOverride) testOverride.fireEdge = true; },
  roar() { if (testOverride) testOverride.roarEdge = true; },
  steps(n) { for (let i = 0; i < n; i++) step(STEP); },
  start(li = 0) { startLevel(typeof li === 'string' ? levelIndex(li) : li); },
  restartSave(o) { save = buildSave(o || null); initMap(); },
  tile(tx, ty) { return tileAt(G.L, tx, ty); },
  solid(x, y) { return isSolid(G.L, Math.floor(x / TILE), Math.floor(y / TILE)); },
  standable(x, y) { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); return isSolid(G.L, tx, ty) || isOneWay(G.L, tx, ty) || isSlope(G.L, tx, ty) || isSlope(G.L, tx, ty + 1); },
};
