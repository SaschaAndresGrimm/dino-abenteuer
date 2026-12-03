'use strict';
// Play state: starting a level, player physics, pickups, checkpoints, falling out, the goal and the camera.
// =====================================================================
// Player physics
// =====================================================================
// Speeds in px/s (TILE = 48). Tuned for a standing jump of about 4 tiles and a running jump of about 5.
const PHYS = {
  walk: 230, run: 380,       // top speeds
  acc: 950, runAcc: 1050,    // ground acceleration
  dec: 1300,                 // ground friction when no direction is held (or when slowing from run to walk)
  skid: 2600,                // pushing against the current direction on the ground
  airAcc: 760, airDec: 260,  // steering in the air
  jumpV: 760, runBonus: 0.26, // take-off speed, plus this share of the horizontal speed
  gUp: 1500,                 // gravity while rising with the button held
  gCut: 4200,                // gravity while rising after the button was let go (short hop)
  gDown: 3000, fallMax: 900, // gravity while falling, terminal speed
  hangV: 110, hangG: 0.55,   // near the apex (|vy| < hangV) with the button held gravity is softer: a little float
  coyote: 0.09,              // s after walking off a ledge that a jump still counts
  buffer: 0.12,              // s a jump pressed before landing is remembered
};
const REX = { w: 60, h: 76, scale: 0.46, back: 10 }; // hitbox (feet at y), sprite scale, sprite shift back from the hitbox centre
const FALL_RESPAWN = 0.9; // s between falling out and respawning

const approach = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);

function newPlayer(x, y) {
  return { x, y, w: REX.w, h: REX.h, vx: 0, vy: 0, face: 1, onGround: true, coyote: 0, buf: 0, jumping: false, ph: 0, sq: 0, skid: false, air: 0 };
}

function updatePlayer(p, dt, inp, L) {
  const dir = inp.x, top = inp.run ? PHYS.run : PHYS.walk;
  if (p.onGround) {
    if (dir && Math.sign(p.vx) === -dir && Math.abs(p.vx) > 30) { // skid to turn around
      p.vx += dir * PHYS.skid * dt;
      if (!p.skid && Math.abs(p.vx) > 160) { SFX.skid(); dust(p.x + p.face * 20, p.y, 4); }
      p.skid = true;
    } else if (dir) {
      p.skid = false;
      if (Math.abs(p.vx) <= top) p.vx = clamp(p.vx + dir * (inp.run ? PHYS.runAcc : PHYS.acc) * dt, -top, top);
      else p.vx = approach(p.vx, dir * top, PHYS.dec * dt); // let go of run: ease down to walking speed
    } else { p.skid = false; p.vx = approach(p.vx, 0, PHYS.dec * dt); }
  } else {
    p.skid = false;
    if (dir) { const lim = Math.max(top, Math.abs(p.vx)); p.vx = clamp(p.vx + dir * PHYS.airAcc * dt, -lim, lim); } // keep running momentum in the air
    else p.vx = approach(p.vx, 0, PHYS.airDec * dt);
  }
  if (dir) p.face = dir;

  // jump: buffered press + coyote time
  p.buf = inp.jumpPressed ? PHYS.buffer : Math.max(0, p.buf - dt);
  if (p.buf > 0 && (p.onGround || p.coyote > 0)) {
    const big = Math.abs(p.vx) > PHYS.walk + 40;
    p.vy = -(PHYS.jumpV + Math.abs(p.vx) * PHYS.runBonus); p.jumping = true; p.onGround = false; p.coyote = 0; p.buf = 0;
    p.sq = -0.12; SFX.jump(big); dust(p.x, p.y, 5);
  }
  // gravity: soft while the button is held on the way up, hard after letting go or when falling
  let g = p.vy < 0 ? (inp.jump && p.jumping ? PHYS.gUp : PHYS.gCut) : PHYS.gDown;
  if (inp.jump && p.jumping && Math.abs(p.vy) < PHYS.hangV) g *= PHYS.hangG;
  p.vy = Math.min(p.vy + g * dt, PHYS.fallMax);

  const vyBefore = p.vy, wasGround = p.onGround;
  const hit = moveBody(L, p, dt);
  p.onGround = hit.ground;
  if (hit.ground) {
    if (!wasGround) { // landing
      p.jumping = false; p.sq = clamp(vyBefore / 900, 0, 1) * 0.22;
      if (vyBefore > 420) { SFX.land(vyBefore > 800); dust(p.x, p.y, vyBefore > 800 ? 8 : 4); }
    }
    p.coyote = PHYS.coyote; p.air = 0;
  } else { p.coyote = Math.max(0, p.coyote - dt); p.air += dt; }
  if (hit.head) { p.jumping = false; SFX.land(false); }
  p.sq = approach(p.sq, 0, dt * 1.6);
  p.ph += p.onGround ? Math.abs(p.vx) * dt * 0.05 : dt * 2;
}

function dust(x, y, n) { burst(x, y - 4, n, ['#e8d6b0', '#cdb68c', '#fff2d6'], 120, 300, 7, 0.45); }

// =====================================================================
// Level flow
// =====================================================================
function startLevel(li) { // li: index into LEVELS, or a level definition (tests use small custom maps)
  const def = typeof li === 'number' ? LEVELS[li] : li;
  const L = parseLevel(def);
  const p = newPlayer(L.start.x, L.start.y);
  G = { li, def, L, p, t: 0, amber: 0, falls: 0, cp: { x: L.start.x, y: L.start.y }, fallT: 0, done: 0, paused: false, intro: true, prevJump: false,
    cam: { x: 0, y: 0, look: 110 } };
  snapCamera();
  parts = []; toasts = [];
}

function restartLevel() { startLevel(typeof G.li === 'number' ? G.li : G.def); G.intro = false; }

function stepPlay(dt, raw) {
  if (raw.restart) { restartLevel(); return; }
  if (raw.pause && !G.done && !G.intro) G.paused = !G.paused;
  if (G.intro) { if (raw.jumpEdge || raw.x) { G.intro = false; toast(G.def.name, '#ffe08a'); } return; }
  if (G.paused) return;
  const L = G.L, p = G.p;
  G.t += dt;
  const inp = { x: raw.x, run: raw.run, jump: raw.jump, jumpPressed: raw.jumpEdge || (raw.jump && !G.prevJump) };
  G.prevJump = raw.jump;

  if (G.done) { // walk into the goal gate, then show the results
    G.done += dt;
    updatePlayer(p, dt, { x: p.x < L.goal.x + 30 ? 1 : 0, run: false, jump: false, jumpPressed: false }, L);
  } else if (G.fallT > 0) {
    G.fallT -= dt;
    if (G.fallT <= 0) respawn();
  } else {
    updatePlayer(p, dt, inp, L);
    if (p.y - p.h > L.ph + 60) fellOut();
    pickups();
  }
  updateCamera(dt);
  updateParts(dt);
}

function pickups() {
  const L = G.L, p = G.p, box = { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h };
  for (const a of L.amber) {
    if (a.got) continue;
    if (overlap(box, { x: a.x - 14, y: a.y - 14, w: 28, h: 28 })) {
      a.got = true; G.amber++; SFX.amber(G.amber); burst(a.x, a.y, 6, ['#ffe08a', '#ffa520', '#fff'], 160, 200, 5, 0.4);
    }
  }
  for (const c of L.cps) {
    if (!c.on && Math.abs(p.x - c.x) < 40 && p.y > c.y - 140 && p.y <= c.y + 4) {
      c.on = true; G.cp = { x: c.x, y: c.y }; SFX.checkpoint(); toast('Zwischenstopp!', '#9fe3a0');
      burst(c.x, c.y - 90, 14, ['#7fd67a', '#ffe08a', '#fff'], 220, 400, 6, 0.7);
    }
  }
  if (L.goal && p.x > L.goal.x - 20 && p.y <= L.goal.y + 4 && p.y > L.goal.y - 200) finishLevel();
}

function fellOut() {
  G.fallT = FALL_RESPAWN; G.falls++; SFX.fall();
}
function respawn() {
  const p = G.p; Object.assign(p, newPlayer(G.cp.x, G.cp.y)); snapCamera();
}

function finishLevel() {
  G.done = 0.0001; SFX.goal();
  burst(G.L.goal.x, G.L.goal.y - 120, 40, ['#ff5a4a', '#ffd34d', '#5ad1ff', '#7fd67a', '#fff'], 420, 500, 7, 1.4);
  const k = String(G.li), total = G.L.amber.length;
  G.total = total;
  if (typeof G.li !== 'number') return; // custom test maps are not saved
  save.done[k] = true; save.amber += G.amber;
  save.best[k] = Math.max(save.best[k] || 0, G.amber);
  writeSave();
}

// =====================================================================
// Camera
// =====================================================================
// x: Rex sits a little behind the centre with room to see ahead; the look-ahead swings over slowly when he turns.
// y: follows when Rex lands on something (so small hops do not shake the view), or when he leaves the top or bottom band.
const CAM = { look: 110, lookSpeed: 260, lerpX: 9, lerpY: 5, groundY: 0.72, topBand: 120, botBand: 80 };
function camTargetX() { const p = G.p; return p.x + G.cam.look - W / 2; }
function snapCamera() {
  const c = G.cam, p = G.p; c.look = CAM.look * p.face;
  c.x = clamp(camTargetX(), 0, Math.max(0, G.L.pw - W));
  c.ty = clamp(p.y - H * CAM.groundY, 0, Math.max(0, G.L.ph - H)); c.y = c.ty;
}
function updateCamera(dt) {
  const c = G.cam, p = G.p, L = G.L;
  if (Math.abs(p.vx) > 40) c.look = approach(c.look, CAM.look * Math.sign(p.vx), CAM.lookSpeed * dt);
  c.x += (clamp(camTargetX(), 0, Math.max(0, L.pw - W)) - c.x) * Math.min(1, dt * CAM.lerpX);
  const sy = p.y - c.y;
  if (p.onGround) c.ty = p.y - H * CAM.groundY;
  else if (sy - p.h < CAM.topBand) c.ty = p.y - p.h - CAM.topBand;
  else if (sy > H - CAM.botBand && G.fallT <= 0) c.ty = p.y - (H - CAM.botBand);
  c.ty = clamp(c.ty, 0, Math.max(0, L.ph - H));
  c.y += (c.ty - c.y) * Math.min(1, dt * CAM.lerpY);
}
