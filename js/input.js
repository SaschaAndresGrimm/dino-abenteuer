'use strict';
// Input: keyboard, gamepad and touch merged into one state per frame.
// =====================================================================
// Input
// =====================================================================
// Keyboard: arrows / A D move, Space / Up / W / K jump, Shift / J / X run (a press also breathes fire),
//           E / B roar (Fabio), P / Esc pause, R restart.
// Gamepad (standard mapping): stick or d-pad moves, A or B jumps, X runs and breathes fire, Y or a shoulder button roars, Start pauses.
// Touch: two arrow buttons bottom left (slide between them), a big jump button bottom right, the fire button next to it
//        (only with the Chili-Schote) and Fabio's roar button in the middle (big enough for a 4-year-old).
//        Holding a direction for RUN_HOLD seconds switches to running, so a tablet needs no run button.
const RUN_HOLD = 0.45;
const PAD = { l: { x: 92, y: 470 }, r: { x: 222, y: 470 }, rad: 56, mid: 157 }; // touch arrows (logical coords)
const JUMP_BTN = { x: 862, y: 458, rad: 66 };
const FIRE_BTN = { x: 730, y: 478, rad: 46 };
const ROAR_BTN = { x: 480, y: 476, rad: 50 };
const keys = {};
let kbJumpEdge = false, kbPauseEdge = false, kbRestartEdge = false, kbFireEdge = false, kbRoarEdge = false;
let touchMode = false; // show the touch controls once the screen was touched; keyboard or gamepad hides them
const touches = new Map(); // pointerId -> { zone: 'pad' | 'jump', x, y }
let holdDir = 0, holdT = 0, gpPrev = {};

const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW', 'KeyK'], RUN_KEYS = ['ShiftLeft', 'ShiftRight', 'KeyJ', 'KeyX'], ROAR_KEYS = ['KeyE', 'KeyB'];
window.addEventListener('keydown', e => {
  audioUnlock();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  touchMode = false;
  if (!e.repeat) {
    if (JUMP_KEYS.includes(e.code)) kbJumpEdge = true;
    if (RUN_KEYS.includes(e.code)) kbFireEdge = true;
    if (ROAR_KEYS.includes(e.code)) kbRoarEdge = true;
    if (e.code === 'KeyP' || e.code === 'Escape') kbPauseEdge = true;
    if (e.code === 'KeyR') kbRestartEdge = true;
    if (e.code === 'Enter') uiConfirm();
  }
  keys[e.code] = true;
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; touches.clear(); });

function toLogical(e) { return { x: (e.clientX - OX) / SC, y: (e.clientY - OY) / SC }; }
function touchZone(p) { // which on-screen control a finger is on; generous areas, small hands miss
  const near = (b, extra) => Math.hypot(p.x - b.x, p.y - b.y) < b.rad + extra;
  if (near(ROAR_BTN, 26)) return 'roar';
  if (G && G.p.fire && near(FIRE_BTN, 18)) return 'fire';
  if (p.y > H - 170 && p.x < PAD.r.x + PAD.rad + 50) return 'pad';
  if (p.y > H - 200 && p.x > W - 250) return 'jump';
  return null;
}
canvas.addEventListener('pointerdown', e => {
  audioUnlock(); e.preventDefault();
  const p = toLogical(e);
  if (e.pointerType !== 'mouse') touchMode = true;
  if (hitButtons(p.x, p.y)) return;
  if (uiTap(p)) return;
  const z = e.pointerType !== 'mouse' || touchMode ? touchZone(p) : null;
  if (z) { touches.set(e.pointerId, { zone: z, x: p.x, y: p.y, fresh: true }); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not supported: moves still arrive */ } }
});
canvas.addEventListener('pointermove', e => { const t = touches.get(e.pointerId); if (t) { const p = toLogical(e); t.x = p.x; t.y = p.y; } });
const endTouch = e => touches.delete(e.pointerId);
canvas.addEventListener('pointerup', endTouch); canvas.addEventListener('pointercancel', endTouch);

function firstPad() { const list = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of list) if (g && g.connected) return g; return null; }

// Builds this frame's input: { x: -1|0|1, run, jump (held), jumpEdge, fireEdge, roarEdge, pause, restart }
function pollInput(dt) {
  const k = c => !!keys[c];
  let x = (k('ArrowRight') || k('KeyD') ? 1 : 0) - (k('ArrowLeft') || k('KeyA') ? 1 : 0);
  let run = RUN_KEYS.some(k), jump = JUMP_KEYS.some(k), jumpEdge = kbJumpEdge, pause = kbPauseEdge, restart = kbRestartEdge, fireEdge = kbFireEdge, roarEdge = kbRoarEdge;
  kbJumpEdge = kbPauseEdge = kbRestartEdge = kbFireEdge = kbRoarEdge = false;
  const gp = firstPad();
  if (gp) {
    const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), ax = gp.axes[0] || 0;
    const gx = (b(15) || ax > 0.4 ? 1 : 0) - (b(14) || ax < -0.4 ? 1 : 0), gj = b(0) || b(1), gr = b(2), go = b(3) || b(4) || b(5), gs = b(9);
    if (gx || gj || gr || go || gs) touchMode = false;
    if (gx) x = gx;
    run = run || gr; jump = jump || gj;
    if (gj && !gpPrev.j) jumpEdge = true;
    if (gr && !gpPrev.r) fireEdge = true;
    if (go && !gpPrev.o) roarEdge = true;
    if (gs && !gpPrev.s) pause = true;
    gpPrev = { j: gj, r: gr, o: go, s: gs };
  }
  let touchDir = 0;
  for (const t of touches.values()) {
    if (t.zone === 'pad') touchDir = t.x < PAD.mid ? -1 : 1;
    else if (t.zone === 'jump') { jump = true; if (t.fresh) jumpEdge = true; }
    else if (t.zone === 'fire') { if (t.fresh) fireEdge = true; }
    else if (t.zone === 'roar') { if (t.fresh) roarEdge = true; }
    t.fresh = false;
  }
  if (touchDir) {
    x = touchDir;
    if (touchDir === holdDir) holdT += dt; else { holdDir = touchDir; holdT = 0; }
    if (holdT > RUN_HOLD) run = true;
  } else { holdDir = 0; holdT = 0; }
  return { x, run, jump, jumpEdge, fireEdge, roarEdge, pause, restart };
}
