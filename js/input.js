'use strict';
// Input: keyboard, gamepad and touch merged into one state per frame.
// =====================================================================
// Input
// =====================================================================
// Keyboard: arrows / A D move, Space / Up / W / K jump, Shift / J / X run, P / Esc pause, R restart.
// Gamepad (standard mapping): stick or d-pad moves, A or B jumps, X or Y runs, Start pauses.
// Touch: two arrow buttons bottom left (slide between them), a big jump button bottom right.
//        Holding a direction for RUN_HOLD seconds switches to running, so a tablet needs no run button.
const RUN_HOLD = 0.45;
const PAD = { l: { x: 92, y: 470 }, r: { x: 222, y: 470 }, rad: 56, mid: 157 }; // touch arrows (logical coords)
const JUMP_BTN = { x: 862, y: 458, rad: 66 };
const keys = {};
let kbJumpEdge = false, kbPauseEdge = false, kbRestartEdge = false;
let touchMode = false; // show the touch controls once the screen was touched; keyboard or gamepad hides them
const touches = new Map(); // pointerId -> { zone: 'pad' | 'jump', x, y }
let holdDir = 0, holdT = 0, gpPrev = {};

const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW', 'KeyK'], RUN_KEYS = ['ShiftLeft', 'ShiftRight', 'KeyJ', 'KeyX'];
window.addEventListener('keydown', e => {
  audioUnlock();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  touchMode = false;
  if (!e.repeat) {
    if (JUMP_KEYS.includes(e.code)) kbJumpEdge = true;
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

// Builds this frame's input: { x: -1|0|1, run, jump (held), jumpEdge, pause, restart }
function pollInput(dt) {
  const k = c => !!keys[c];
  let x = (k('ArrowRight') || k('KeyD') ? 1 : 0) - (k('ArrowLeft') || k('KeyA') ? 1 : 0);
  let run = RUN_KEYS.some(k), jump = JUMP_KEYS.some(k), jumpEdge = kbJumpEdge, pause = kbPauseEdge, restart = kbRestartEdge;
  kbJumpEdge = kbPauseEdge = kbRestartEdge = false;
  const gp = firstPad();
  if (gp) {
    const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), ax = gp.axes[0] || 0;
    const gx = (b(15) || ax > 0.4 ? 1 : 0) - (b(14) || ax < -0.4 ? 1 : 0), gj = b(0) || b(1), gr = b(2) || b(3), gs = b(9);
    if (gx || gj || gr || gs) touchMode = false;
    if (gx) x = gx;
    run = run || gr; jump = jump || gj;
    if (gj && !gpPrev.j) jumpEdge = true;
    if (gs && !gpPrev.s) pause = true;
    gpPrev = { j: gj, s: gs };
  }
  let touchDir = 0;
  for (const t of touches.values()) {
    if (t.zone === 'pad') touchDir = t.x < PAD.mid ? -1 : 1;
    else if (t.zone === 'jump') { jump = true; if (t.fresh) jumpEdge = true; }
    t.fresh = false;
  }
  if (touchDir) {
    x = touchDir;
    if (touchDir === holdDir) holdT += dt; else { holdDir = touchDir; holdT = 0; }
    if (holdT > RUN_HOLD) run = true;
  } else { holdDir = 0; holdT = 0; }
  return { x, run, jump, jumpEdge, pause, restart };
}
