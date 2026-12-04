'use strict';
// Input: keyboard, gamepad and touch merged into one state per frame.
// =====================================================================
// Input
// =====================================================================
// One player controls everything. The touch layout copies a gamepad, so tablet and controller feel the same:
// a d-pad on the left, four face buttons in a diamond on the right (bottom jump, left run/fire, top roar, right free for later).
// Keyboard: arrows / A D move, Space / Up / W / K jump, Shift / J / X run (a press also breathes fire),
//           E / B roar, P / Esc pause, R restart.
// Gamepad (standard mapping): stick or d-pad moves, bottom (A) or right (B) face button jumps, left (X) runs and breathes fire,
//           top (Y) or a shoulder button roars, Start pauses.
// Touch: the d-pad reads the finger's offset from its centre (slide between left and right without lifting).
//        A finger on the face buttons can roll from one to the next; resting on the gap between run and jump presses both,
//        like a thumb on a real gamepad (run-jump).
const DPAD = { x: 130, y: 432, arm: 64, w: 56, dead: 14 }; // centre, arm length and width, dead zone (logical coords)
const FACE = { x: 836, y: 424, gap: 70, rad: 38, slack: 16 }; // diamond centre, distance to each button, button radius, extra hit radius
const FACE_BTNS = { jump: [0, 1], run: [-1, 0], roar: [0, -1], free: [1, 0] }; // direction from the centre, times FACE.gap
function facePos(name) { const [dx, dy] = FACE_BTNS[name]; return { x: FACE.x + dx * FACE.gap, y: FACE.y + dy * FACE.gap }; }
const keys = {};
let kbJumpEdge = false, kbPauseEdge = false, kbRestartEdge = false, kbFireEdge = false, kbRoarEdge = false;
let touchMode = false; // show the touch controls once the screen was touched; keyboard or gamepad hides them
const touches = new Map(); // pointerId -> { zone: 'dpad' | 'face', x, y, held: Set of face buttons under the finger last frame }
let gpPrev = {};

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
function touchZone(p) { // which control a finger belongs to; generous areas, small hands miss
  if (Math.hypot(p.x - DPAD.x, p.y - DPAD.y) < DPAD.arm + 70) return 'dpad';
  if (Math.hypot(p.x - FACE.x, p.y - FACE.y) < FACE.gap + FACE.rad + 40) return 'face';
  return null;
}
function facesUnder(t) { // the face buttons under a finger (two when it rests between them)
  const out = new Set();
  for (const n of ['jump', 'run', 'roar']) { const b = facePos(n); if (Math.hypot(t.x - b.x, t.y - b.y) < FACE.rad + FACE.slack) out.add(n); }
  return out;
}
function dpadDir(t) { const dx = t.x - DPAD.x; return dx < -DPAD.dead ? -1 : dx > DPAD.dead ? 1 : 0; }
canvas.addEventListener('pointerdown', e => {
  audioUnlock(); e.preventDefault();
  const p = toLogical(e);
  if (e.pointerType !== 'mouse') touchMode = true;
  if (hitButtons(p.x, p.y)) return;
  if (uiTap(p)) return;
  const z = e.pointerType !== 'mouse' || touchMode ? touchZone(p) : null;
  if (z) { touches.set(e.pointerId, { zone: z, x: p.x, y: p.y, held: new Set() }); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not supported: moves still arrive */ } }
});
canvas.addEventListener('pointermove', e => { const t = touches.get(e.pointerId); if (t) { const p = toLogical(e); t.x = p.x; t.y = p.y; } });
const endTouch = e => touches.delete(e.pointerId);
canvas.addEventListener('pointerup', endTouch); canvas.addEventListener('pointercancel', endTouch);

function firstPad() { const list = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of list) if (g && g.connected) return g; return null; }

// Builds this frame's input: { x: -1|0|1, run, jump (held), jumpEdge, fireEdge, roarEdge, pause, restart }
function pollInput() {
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
  for (const t of touches.values()) {
    if (t.zone === 'dpad') { const d = dpadDir(t); if (d) x = d; continue; }
    const now = facesUnder(t), fresh = n => now.has(n) && !t.held.has(n); // a button the finger just reached counts as a press
    if (now.has('jump')) { jump = true; if (fresh('jump')) jumpEdge = true; }
    if (now.has('run')) { run = true; if (fresh('run')) fireEdge = true; }
    if (fresh('roar')) roarEdge = true;
    t.held = now;
  }
  return { x, run, jump, jumpEdge, fireEdge, roarEdge, pause, restart };
}
