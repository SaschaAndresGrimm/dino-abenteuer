'use strict';
// Main loop: fixed 1/60 s steps, drawing, UI taps and the test hook.
// =====================================================================
// Main loop
// =====================================================================
const STEP = 1 / 60;
let last = 0, acc = 0, testOverride = null, manual = false;

function uiTap(p) { // taps that are not on a button: the start card can be tapped anywhere
  if (scene === 'play' && G && G.menu) return true; // the open menu swallows taps beside its buttons
  if (scene === 'play' && G && G.intro) { G.intro = false; toast(G.def.name, '#ffe08a'); return true; }
  return false;
}
function uiConfirm() {
  if (!G) return;
  if (G.menu) menuConfirm();
  else if (G.intro) uiTap({ x: 0, y: 0 });
  else if (G.done > 1.6) { restartLevel(); }
}
function step(dt) {
  T += dt; DT = dt;
  if (window.updateReady && G && G.intro) { window.updateReady = false; location.reload(); return; } // new release: reload while nothing is going on
  const raw = testOverride ? Object.assign({ x: 0, down: false, run: false, jump: false, jumpEdge: false, fireEdge: false, roarEdge: false, pause: false, restart: false }, testOverride) : pollInput();
  if (testOverride) testOverride.jumpEdge = testOverride.fireEdge = testOverride.roarEdge = false;
  if (scene === 'play') stepPlay(dt, raw);
}
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(DPR * SC, 0, 0, DPR * SC, OX * DPR, OY * DPR);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  buttons = [];
  if (scene === 'play') drawPlay();
  ctx.restore();
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!manual) { acc += dt; let n = 0; while (acc >= STEP && n < 6) { step(STEP); acc -= STEP; n++; } if (n === 6) acc = 0; }
  draw();
}
startLevel(0);
requestAnimationFrame(frame);

// Test hook: tests freeze the loop (manual) and drive steps with a fixed input.
window.__game = {
  get G() { return G; }, get save() { return save; },
  PHYS, REX, REX_BIG, MOVES, TILE, LEVELS,
  manual(on = true) { manual = on; },
  input(o) { testOverride = o ? Object.assign({}, o) : null; },
  press() { if (testOverride) { testOverride.jump = true; testOverride.jumpEdge = true; } },
  fire() { if (testOverride) testOverride.fireEdge = true; },
  roar() { if (testOverride) testOverride.roarEdge = true; },
  steps(n) { for (let i = 0; i < n; i++) step(STEP); },
  start(li = 0) { startLevel(li); G.intro = false; },
  tile(tx, ty) { return tileAt(G.L, tx, ty); },
  solid(x, y) { return isSolid(G.L, Math.floor(x / TILE), Math.floor(y / TILE)); },
  standable(x, y) { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); return isSolid(G.L, tx, ty) || isOneWay(G.L, tx, ty); },
};
