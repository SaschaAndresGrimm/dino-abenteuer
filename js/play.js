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
// Rex's hitbox is narrower than a tile so he fits 1-tile gaps; the sprite is shifted back (back) so the snout ends near the
// front of the box and the tail hangs out behind (a tail poking into a wall reads fine, a snout in it does not).
const REX = { w: 40, h: 72, duckH: 40, scale: 0.42, back: 16 };
const REX_BIG = { w: 44, h: 88, duckH: 44, scale: 0.52, back: 20 }; // with the Glut-Ei: bigger, warm, one extra hit
const MOVES = {
  doubleV: 640,     // take-off speed of the double jump (one extra jump in the air)
  crawl: 95,        // top speed while ducking
  poundHover: 0.14, // s Rex hangs in the air before the Stampfer drops
  poundV: 1250,     // falling speed of the Stampfer (ignores fallMax)
  poundStun: 130,   // px: ground enemies this close to the landing get dizzy
  glideMax: 120,    // fall speed while gliding with the Feder
  dropT: 0.2,       // s a bridge lets Rex fall through after down + jump
  slideAcc: 1500,   // px/s²: ducking on a slope slides Rex downhill (Rutschen)
  slideMax: 620,    // top speed of the slide (faster than running)
  slideKnock: 300,  // sliding at least this fast knocks over the ground enemies Rex touches
  slideDust: 200,   // sliding faster than this kicks up dust
  slideTurn: 40,    // sliding faster than this turns Rex to face the way he slides
  slopeStick: 6,    // px: a body that walks downhill is pulled down onto the slope (plus its step length) so it does not hop
  slopeReach: 20,   // px: feet this far below a slope tile still count as standing on it (at the foot of the slope)
  slopeWall: 3,     // px: on a slope the wall check also skips this much more of the body's lowest part
};
// Volldampf (sprint): running flat out on the ground fills a meter (p.dash, `charge` s); full = faster top speed and a higher,
// longer jump. The meter keeps its charge in the air and on slopes (the extra speed is for flat ground only) and drains on flat
// ground when Rex slows down, ducks or lets go of run.
const SPRINT = { charge: 0.95, speed: 470, acc: 600, jump: 55, drain: 2.5, lines: 0.6 };
const FALL_RESPAWN = 0.9; // s between falling out (or running out of hearts) and respawning
const MAX_HEARTS = 3, INV_TIME = 1.6, GROW_FREEZE = 0.5; // never hard-code a heart count: use G.maxH

const approach = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);

function newPlayer(x, y, big = false, fire = false) {
  const S = big ? REX_BIG : REX;
  return { x, y, py: y, w: S.w, h: S.h, big, fire, fireT: 0, vx: 0, vy: 0, face: 1, onGround: true, coyote: 0, buf: 0, jumping: false, ph: 0, sq: 0, skid: false, air: 0, inv: 0, growT: 0,
    airJumps: 0, dash: 0, sprint: false, held: null, duck: false, pound: null, poundT: 0, glide: false, dropT: 0, prevDown: false, player: true, plat: null, boost: false, slope: 0, tilt: 0, sliding: false };
}
const power = p => p.fire ? 2 : p.big ? 1 : 0; // 0 small, 1 Glut-Rex, 2 Feuer-Rex
const sizeOf = p => p.big ? REX_BIG : REX;
function setSize(p, big) { p.big = big; const S = sizeOf(p); p.w = S.w; p.h = p.duck ? S.duckH : S.h; }
// Can Rex stand up (full height) where he is? (a low ceiling keeps him ducked)
function roomToStand(L, p) {
  const S = sizeOf(p), top = p.y - S.h + 1, c0 = Math.floor((p.x - p.w / 2) / TILE), c1 = Math.floor((p.x + p.w / 2 - 0.01) / TILE);
  for (let ty = Math.floor(top / TILE); ty <= Math.floor((p.y - 1) / TILE); ty++) for (let tx = c0; tx <= c1; tx++) if (isSolid(L, tx, ty)) return false;
  return true;
}
function setDuck(L, p, on) {
  if (on === p.duck) return true;
  if (!on && !roomToStand(L, p)) return false;
  p.duck = on; p.h = on ? sizeOf(p).duckH : sizeOf(p).h; return true;
}
function onBridge(L, p) { // standing on a one-way bridge (and nothing solid)?
  const ty = Math.floor((p.y + 1) / TILE), c0 = Math.floor((p.x - p.w / 2) / TILE), c1 = Math.floor((p.x + p.w / 2 - 0.01) / TILE);
  let bridge = false; for (let tx = c0; tx <= c1; tx++) { if (isSolid(L, tx, ty)) return false; if (isOneWay(L, tx, ty)) bridge = true; }
  return bridge;
}

function updatePlayer(p, dt, inp, L) {
  const sk = G.skills, downEdge = inp.down && !p.prevDown; p.prevDown = inp.down;
  // duck on the ground; stand up again only where there is room
  if (p.onGround && !p.pound) setDuck(L, p, !!(inp.down && sk.duck)); else if (!p.onGround && p.duck && !p.pound) setDuck(L, p, false);
  // Volldampf: the meter fills while Rex runs flat out on the ground, keeps its charge in the air, drains otherwise
  if (p.onGround && !p.slope) { // on a slope the meter keeps its charge (and the extra speed waits for flat ground)
    const flatOut = inp.run && inp.x && Math.sign(p.vx) === inp.x && Math.abs(p.vx) >= PHYS.run - 4 && !p.duck && !p.pound;
    p.dash = flatOut ? Math.min(SPRINT.charge, p.dash + dt) : Math.max(0, p.dash - dt * SPRINT.drain);
  }
  const wasSprint = p.sprint; p.sprint = p.dash >= SPRINT.charge && inp.run;
  if (p.sprint && !wasSprint && p.onGround) { SFX.dash(); dust(p.x - p.face * 20, p.y, 6); if (!G.dashTip) { G.dashTip = true; pop(p.x, p.y - p.h - 30, 'Volldampf!'); } }
  const dir = inp.x, top = p.duck ? MOVES.crawl : p.sprint && !(p.onGround && p.slope) ? SPRINT.speed : inp.run ? PHYS.run : PHYS.walk;
  p.sliding = !!(p.onGround && p.duck && p.slope && sk.duck && !p.pound); // ducking on a slope: slide downhill
  if (p.pound) { p.vx = 0; }
  else if (p.sliding) {
    p.skid = false; p.vx = clamp(p.vx - p.slope * MOVES.slideAcc * dt, -MOVES.slideMax, MOVES.slideMax);
    if (Math.abs(p.vx) > MOVES.slideDust && Math.random() < 0.5) dust(p.x - Math.sign(p.vx) * 14, p.y, 1);
  }
  else if (p.onGround) {
    if (dir && Math.sign(p.vx) === -dir && Math.abs(p.vx) > 30) { // skid to turn around
      p.vx += dir * PHYS.skid * dt;
      if (!p.skid && Math.abs(p.vx) > 160) { SFX.skid(); dust(p.x + p.face * 20, p.y, 4); }
      p.skid = true;
    } else if (dir) {
      p.skid = false;
      if (Math.abs(p.vx) <= top) p.vx = clamp(p.vx + dir * (p.sprint && Math.abs(p.vx) >= PHYS.run - 4 ? SPRINT.acc : inp.run ? PHYS.runAcc : PHYS.acc) * dt, -top, top);
      else p.vx = approach(p.vx, dir * top, PHYS.dec * dt); // let go of run (or duck): ease down
    } else { p.skid = false; p.vx = approach(p.vx, 0, PHYS.dec * dt); }
  } else {
    p.skid = false;
    if (dir) { const lim = Math.max(top, Math.abs(p.vx)); p.vx = clamp(p.vx + dir * PHYS.airAcc * dt, -lim, lim); } // keep running momentum in the air
    else p.vx = approach(p.vx, 0, PHYS.airDec * dt);
  }
  if (p.sliding && Math.abs(p.vx) > MOVES.slideTurn) p.face = Math.sign(p.vx); else if (dir && !p.pound) p.face = dir;

  // jump: buffered press + coyote time; down + jump on a bridge drops through; in the air a second press is the double jump
  p.buf = inp.jumpPressed ? PHYS.buffer : Math.max(0, p.buf - dt);
  if (p.buf > 0 && p.onGround && p.duck && onBridge(L, p)) { p.dropT = MOVES.dropT; p.buf = 0; p.onGround = false; setDuck(L, p, false); p.y += 2; SFX.drop(); }
  else if (p.buf > 0 && (p.onGround || p.coyote > 0) && !p.pound) {
    if (p.duck && roomToStand(L, p)) setDuck(L, p, false); // a ducked jump stands up when it can
    const big = Math.abs(p.vx) > PHYS.walk + 40;
    p.vy = -(PHYS.jumpV + Math.abs(p.vx) * PHYS.runBonus + (p.sprint ? SPRINT.jump : 0)); p.jumping = true; p.onGround = false; p.coyote = 0; p.buf = 0;
    p.sq = -0.12; SFX.jump(big); dust(p.x, p.y, 5);
  } else if (inp.jumpPressed && !p.onGround && p.coyote <= 0 && !p.pound && sk.double && p.airJumps < 1 && !landingSoon(L, p)) {
    p.vy = -MOVES.doubleV; p.airJumps++; p.jumping = true; p.buf = 0; p.sq = -0.1; SFX.jump2();
    burst(p.x, p.y, 8, ['#ffffff', '#e8f4ff', '#fff3c0'], 160, 100, 6, 0.35); // a puff under the feet
  }
  // Stampfer: down in the air hangs a moment, then drops straight down
  if (downEdge && !p.onGround && !p.pound && sk.pound) { p.pound = 'hover'; p.poundT = MOVES.poundHover; p.vy = 0; p.vx = 0; p.jumping = false; SFX.poundStart(); }
  if (p.pound === 'hover') { p.poundT -= dt; p.vy = 0; if (p.poundT <= 0) { p.pound = 'fall'; p.vy = MOVES.poundV; } }

  // gravity: soft while the button is held on the way up, hard after letting go or when falling
  if (!p.pound) {
    if (p.vy >= 0) p.boost = false;
    let g = p.vy < 0 ? ((inp.jump && p.jumping) || p.boost ? PHYS.gUp : PHYS.gCut) : PHYS.gDown; // a bounce fern gives the full arc (boost)
    if (inp.jump && p.jumping && Math.abs(p.vy) < PHYS.hangV) g *= PHYS.hangG;
    p.vy = Math.min(p.vy + g * dt, PHYS.fallMax);
    p.glide = !!(p.feather && sk.glide && inp.jump && p.vy > 0 && !p.onGround); // Feder: hold jump while falling
    if (p.glide) p.vy = Math.min(p.vy, MOVES.glideMax);
  } else p.glide = false;

  const vyBefore = p.vy, wasGround = p.onGround;
  p.py = p.y;
  p.dropT = Math.max(0, p.dropT - dt);
  const hit = moveBody(L, p, dt, p.dropT > 0);
  if (springCheck(L, p, inp)) { hit.ground = false; p.plat = null; }
  else if (!hit.ground && platLand(L, p)) hit.ground = true; // moving platforms and branches (one-way)
  else if (hit.ground) p.plat = null;
  p.onGround = hit.ground;
  p.tilt = approach(p.tilt || 0, hit.ground ? p.slope : 0, dt * 6); // the sprite leans into a slope
  if (hit.ground) {
    if (p.pound === 'fall') { if (poundLand(L, p)) { p.onGround = false; p.vy = MOVES.poundV; } } // smashed through a block: keep falling
    else if (!wasGround) { // landing
      p.jumping = false; p.sq = clamp(vyBefore / 900, 0, 1) * 0.22;
      if (vyBefore > 420) { SFX.land(vyBefore > 800); dust(p.x, p.y, vyBefore > 800 ? 8 : 4); }
    }
    if (p.onGround) { p.coyote = PHYS.coyote; p.air = 0; p.airJumps = 0; G.chain = 0; }
  } else { p.coyote = Math.max(0, p.coyote - dt); p.air += dt; }
  if (hit.wall && p.onGround) p.dash = 0; // ran into a wall: out of steam
  if (hit.head) { p.jumping = false; if (BLOCKS[tileAt(L, hit.headTx, hit.headTy)]) hitBlock(hit.headTx, hit.headTy); else SFX.bump(); }
  p.inv = Math.max(0, p.inv - dt); p.growT = Math.max(0, p.growT - dt); p.fireT = Math.max(0, p.fireT - dt);
  p.sq = approach(p.sq, 0, dt * 1.6);
  p.ph += p.onGround ? Math.abs(p.vx) * dt * 0.05 : dt * 2;
}
// Falling and about to land: a jump pressed now waits for the ground (full jump) instead of spending the double jump
function landingSoon(L, p) {
  if (p.vy <= 0) return false;
  const reach = p.y + p.vy * PHYS.buffer, c0 = Math.floor((p.x - p.w / 2) / TILE), c1 = Math.floor((p.x + p.w / 2 - 0.01) / TILE);
  for (let ty = Math.floor(p.y / TILE); ty <= Math.floor(reach / TILE); ty++) for (let tx = c0; tx <= c1; tx++) {
    if (ty * TILE < p.y - 0.5) continue;
    if (isSolid(L, tx, ty) || isOneWay(L, tx, ty) || isSlope(L, tx, ty)) return ty * TILE <= reach;
  }
  return false;
}
// The Stampfer lands: brittle blocks under the feet break (Rex keeps falling through them), amber/egg/chili blocks pay out
// from above, ground enemies close by get dizzy. Returns true when it smashed through something.
function poundLand(L, p) {
  const ty = Math.floor((p.y + 1) / TILE), c0 = Math.floor((p.x - p.w / 2) / TILE), c1 = Math.floor((p.x + p.w / 2 - 0.01) / TILE);
  let broke = false;
  for (let tx = c0; tx <= c1; tx++) {
    const c = tileAt(L, tx, ty);
    if (c === 'B') { breakBlock(tx, ty); broke = true; }
    else if (c === 'A' || c === 'E' || c === 'F' || c === 'X') hitBlock(tx, ty, true);
  }
  if (broke) return true;
  p.pound = null; p.sq = 0.3; G.shake = Math.max(G.shake, 0.25); SFX.pound(); dust(p.x, p.y, 12);
  for (const e of L.enemies) if (!e.knocked && !e.gone && e.onGround && e.kind !== 'ptero' && Math.abs(e.x - p.x) < MOVES.poundStun + e.w / 2 && Math.abs(e.y - p.y) < 30) { e.awake = true; e.stun = ROAR.stun; e.vy = -300; }
  return false;
}

function dust(x, y, n) { burst(x, y - 4, n, ['#e8d6b0', '#cdb68c', '#fff2d6'], 120, 300, 7, 0.45); }

// =====================================================================
// Level flow
// =====================================================================
const ALL_SKILLS = { double: true, duck: true, pound: true, glide: true };
function startLevel(li) { // li: index into LEVELS, or a level definition (tests use small custom maps)
  const def = typeof li === 'number' ? LEVELS[li] : li;
  const level = parseLevel(def), L = level.areas[0];
  const p = newPlayer(L.start.x, L.start.y);
  G = { li, def, level, area: 0, L, p, sparks: new Array(level.sparkTotal).fill(false), set: newSetPieces(def), skills: def.skills || ALL_SKILLS, t: 0, amber: 0, falls: 0, kos: 0, hits: 0, hearts: MAX_HEARTS, maxH: MAX_HEARTS, chain: 0, pops: [], shots: [], spits: [], rings: [], roarCd: 0, roarT: 0, roars: 0, shake: 0, freeze: 0, ko: false,
    cp: { x: L.start.x, y: L.start.y, area: 0, t: 0 }, fallT: 0, done: 0, paused: false, warp: null, sign: null, prevJump: false, inp: { x: 0, run: false, jump: false, jumpPressed: false },
    cam: { x: 0, y: 0, look: 110 } };
  if (def.boss) G.boss = newBoss(def.boss, L);
  snapCamera();
  parts = []; toasts = [];
  scene = 'play'; menu = null;
  toast(def.name, '#ffe08a');
}
// Switch to another area of the level (main map, cave). Enemies and items keep their state; shots and rings stay behind.
function setArea(i) {
  G.area = i; G.L = G.level.areas[i]; G.shots = []; G.spits = []; G.rings = []; parts = [];
}

// =====================================================================
// Tree stumps (warps between areas)
// =====================================================================
const WARP = { sink: 0.6, rise: 0.6 };
function stumpUnder(L, p) { // the stump Rex stands on, centred enough to fit through the hole
  if (!p.onGround) return null;
  return L.warps.find(wp => Math.abs(p.y - wp.top) < 2 && p.x > wp.x0 + 6 && p.x < wp.x1 - 6) || null;
}
function warpTarget(n) { // the other end: the stump with the same number in another area
  for (let i = 0; i < G.level.areas.length; i++) {
    if (i === G.area) continue;
    const wp = G.level.areas[i].warps.find(w => w.n === n);
    if (wp) return { area: i, wp };
  }
  return null;
}
function startWarp(wp) {
  const to = warpTarget(wp.n); if (!to) return false;
  const p = G.p; releaseHeld('set');
  G.warp = { phase: 'in', t: 0, from: wp, to };
  p.x = wp.cx; p.vx = 0; p.vy = 0; p.pound = null; p.glide = false; setDuck(G.L, p, false);
  SFX.warpIn();
  return true;
}
function updateWarp(dt) {
  const w = G.warp, p = G.p;
  w.t += dt;
  if (w.phase === 'in') {
    p.y = w.from.top + Math.min(1, w.t / WARP.sink) * (p.h + 6);
    if (w.t >= WARP.sink) {
      setArea(w.to.area);
      w.phase = 'out'; w.t = 0; p.x = w.to.wp.cx; p.y = w.to.wp.top; p.face = 1;
      snapCamera(); p.y = w.to.wp.top + p.h + 6; SFX.warpOut();
    }
  } else {
    p.y = w.to.wp.top + (1 - Math.min(1, w.t / WARP.rise)) * (p.h + 6);
    if (w.t >= WARP.rise) { p.y = w.to.wp.top; p.py = p.y; p.onGround = true; p.coyote = 0; p.inv = Math.max(p.inv, 0.5); G.warp = null; }
  }
}

// =====================================================================
// Signposts
// =====================================================================
const SIGN_NEAR = 70; // px: the hint shows while Rex stands this close to a sign
function nearSign(L, p) { return L.signs.find(sg => sg.text && Math.abs(p.x - sg.x) < SIGN_NEAR && Math.abs(p.y - sg.y) < 60) || null; }

function restartLevel() { startLevel(typeof G.li === 'number' ? G.li : G.def); }

function stepPlay(dt, raw) {
  if (raw.restart) { restartLevel(); return; }
  if (raw.pause && !G.done) { if (menu) closeMenu(); else openMenu(); return; }
  if (menu) { stepMenu(raw); return; }
  if (G.done > resultsAt() + 0.2 && raw.jumpEdge) { G.prevJump = true; goMap(); return; } // results: jump = back to the map
  const L = G.L, p = G.p;
  G.t += dt;
  const inp = { x: raw.x, down: !!raw.down, run: raw.run, jump: raw.jump, jumpPressed: raw.jumpEdge || (raw.jump && !G.prevJump), fire: !!raw.fireEdge, roar: !!raw.roarEdge };
  G.prevJump = raw.jump; G.inp = inp;
  if (G.freeze > 0) { G.freeze -= dt; G.p.growT = Math.max(0, G.p.growT - dt); updateParts(dt); updatePops(dt); return; } // the world holds still while Rex grows

  if (G.warp) { updateWarp(dt); updateCamera(dt); updateParts(dt); updatePops(dt); return; } // sliding through a stump: the world waits

  if (G.done) { // walk into the goal gate, then show the results
    G.done += dt;
    const gate = G.secretExit ? L.exit2 : L.goal; // walk on into the gate that was taken
    updatePlayer(p, dt, { x: gate && p.x < gate.x + 30 ? 1 : 0, run: false, jump: false, jumpPressed: false }, L);
  } else if (G.fallT > 0) {
    G.fallT -= dt;
    if (G.fallT <= 0) respawn();
  } else {
    const downEdge = inp.down && !p.prevDown; // read before updatePlayer stores it
    carryPlayer(p, L);
    updatePlayer(p, dt, inp, L);
    updateCarry(dt, inp);
    potGrab(L, p, inp);
    const st = downEdge && !p.pound ? stumpUnder(L, p) : null;
    if (st && startWarp(st)) return;
    G.sign = nearSign(L, p);
    if (inp.fire && !p.held) breathFire();
    if (inp.roar) roar();
    if (p.y - p.h > L.ph + 60) fellOut();
    pickups();
    sparkPickups(L, p);
  }
  updatePlats(dt);
  updateSwitchClock(dt);
  updateSprings(dt);
  updateCannons(dt);
  updateSetPieces(dt);
  updateShots(dt);
  if (G.boss) updateBoss(dt);
  updateRoar(dt);
  updateItems(dt);
  updateEnemies(dt);
  updateSpits(dt);
  updateBumps(dt);
  updatePops(dt);
  updateCamera(dt);
  updateParts(dt);
}

function pickups() {
  const L = G.L, p = G.p, box = { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h };
  for (const a of L.amber) {
    if (a.got) continue;
    if (overlap(box, { x: a.x - 14, y: a.y - 14, w: 28, h: 28 })) {
      a.got = true; a.gotAt = G.t; G.amber++; SFX.amber(G.amber); burst(a.x, a.y, 6, ['#ffe08a', '#ffa520', '#fff'], 160, 200, 5, 0.4); flyAmber(a.x, a.y);
    }
  }
  for (const b of L.bowls) { // a Feuerschale gives Feuer-Rex again whenever he has lost the fire (never a softlock at a fire gate)
    b.lit = Math.max(0, b.lit - 1 / 60);
    if (!p.fire && Math.abs(p.x - b.x) < 34 && p.y > b.y - 110 && p.y <= b.y + 6) { b.lit = 1; powerFire(); }
  }
  for (const c of L.cps) {
    if (!c.on && Math.abs(p.x - c.x) < 40 && p.y > c.y - 140 && p.y <= c.y + 4) {
      c.on = true; c.at = G.t; G.cp = { x: c.x, y: c.y, area: G.area, t: G.t }; SFX.checkpoint(); toast('Zwischenstopp!', '#9fe3a0');
      burst(c.x, c.y - 90, 14, ['#7fd67a', '#ffe08a', '#fff'], 220, 400, 6, 0.7);
      for (let i = 0; i < 2; i++) G.rings.push({ x: c.x, y: c.y - 128, r: 8, t: 0.6, delay: 0.35 + i * 0.12 }); // the flag reaches the top: the knob flashes
    }
  }
  if (L.goal && p.x > L.goal.x - 20 && p.y <= L.goal.y + 4 && p.y > L.goal.y - 200) finishLevel();
  else if (L.exit2 && Math.abs(p.x - L.exit2.x) < 30 && p.y <= L.exit2.y + 4 && p.y > L.exit2.y - 120) finishLevel(true);
}
// The goal bar slides up and down between the goal posts; crossing the goal while it touches Rex pays bonus amber (not part of the level's amber total)
const GOALBAR = { period: 1.7, lo: 22, hi: 150, thick: 18, bonus: 5 };
function goalBarY(goal, t) { return goal.y - GOALBAR.lo - (GOALBAR.hi - GOALBAR.lo) * (0.5 - 0.5 * Math.cos(t / GOALBAR.period * Math.PI * 2)); }

// Falling into a pit (or the icy water) costs a heart; Rex comes back at the last checkpoint and keeps the Glut-Ei and the fire.
// The last heart lost this way is a knock-out like any other (see respawn).
function fellOut() {
  G.sign = null; G.fallT = FALL_RESPAWN; G.falls++; G.chain = 0; SFX.fall();
  G.hearts--; if (G.hearts <= 0) { G.hearts = 0; G.ko = true; G.kos++; }
}
// A knock-out puts the loose amber Rex picked up since the checkpoint back in its place (amber from blocks, stomps and trees stays):
// no game over, but running out of hearts costs something. Returns how many went back.
function returnAmber() {
  let n = 0;
  for (const A of G.level.areas) for (const a of A.amber) if (a.got && a.gotAt >= G.cp.t) { a.got = false; n++; }
  G.amber = Math.max(0, G.amber - n);
  return n;
}
function respawn() {
  releaseHeld('set');
  for (const A of G.level.areas) for (const s of A.springs) if (s.pot) potHome(s, false); // every Farntopf goes home
  const p = G.p, big = p.big && !G.ko, fire = p.fire && !G.ko, feather = p.feather && !G.ko;
  if (G.cp.area !== G.area) setArea(G.cp.area);
  Object.assign(p, newPlayer(G.cp.x, G.cp.y, big, fire)); p.feather = feather; p.inv = 1;
  if (G.ko) { G.hearts = G.maxH; G.ko = false; if (returnAmber()) toast('Der Bernstein liegt wieder an seinem Platz.', '#ffe08a'); }
  if (G.boss) bossRespawn();
  resetWeka(G.L); resetShells(G.L); resetEnemyStates(G.L);
  for (const A of G.level.areas) { resetPlats(A); clearSpawned(A); }
  resetSetPieces(); resetSwitches();
  snapCamera();
}
// A hit: fire Rex loses the fire, big Rex shrinks back (no heart lost either time), small Rex loses a heart;
// out of hearts = back to the checkpoint with full hearts.
function hurt(fromX) {
  const p = G.p;
  if (p.inv > 0 || G.fallT > 0 || G.done) return;
  releaseHeld('set'); G.hits++; p.inv = INV_TIME; p.pound = null; p.vx = (Math.sign(p.x - fromX) || -p.face) * 240; p.vy = -340; p.jumping = false; p.onGround = false;
  p.fromPow = power(p); // the flicker shows the old and the new look in turn
  if (p.fire) { p.fire = false; p.growT = 0.6; SFX.shrink(); return; }
  if (p.big) { setSize(p, false); p.growT = 0.6; SFX.shrink(); return; }
  G.hearts--; SFX.hurt();
  if (G.hearts <= 0) { G.hearts = 0; G.ko = true; G.kos++; G.fallT = FALL_RESPAWN; }
}
function grow() {
  const p = G.p;
  if (p.big) { G.amber += 5; SFX.amber(G.amber); return; } // already big: worth amber
  p.fromPow = power(p); setSize(p, true); p.growT = 0.6; G.freeze = GROW_FREEZE; SFX.grow();
  burst(p.x, p.y - p.h / 2, 16, ['#ffb02e', '#ffe08a', '#ff7a3a', '#fff'], 260, 300, 6, 0.6);
  pop(p.x, p.y - p.h - 30, 'Glut-Rex!');
}
function powerFire() { // the Chili-Schote: big and fire in one go
  const p = G.p;
  if (p.fire) { G.amber += 5; SFX.amber(G.amber); return; }
  p.fromPow = power(p); setSize(p, true); p.fire = true; p.growT = 0.6; G.freeze = GROW_FREEZE; SFX.grow();
  burst(p.x, p.y - p.h / 2, 18, ['#ff5a2a', '#ffb02e', '#ffe08a', '#fff'], 280, 300, 6, 0.6);
  pop(p.x, p.y - p.h - 30, 'Feuer-Rex!');
}

// The results card waits for an outro (1-1: the Krallenkönig runs off with a Glutstein)
const OUTRO = { in: [0.3, 0.9], talk: 3.6, out: 4.3 };
function resultsAt() { return G.def.outro && !G.secretExit ? OUTRO.out + 0.2 : 1.4; } // the outro belongs to the main goal
function finishLevel(secret = false) {
  const p = G.p, gate = secret ? G.L.exit2 : G.L.goal;
  releaseHeld('set'); G.done = 0.0001; G.secretExit = secret; SFX.goal();
  burst(gate.x, gate.y - 120, secret ? 60 : 40, secret ? ['#fff', '#ffe08a', '#ff9a3c', '#c58cff'] : ['#ff5a4a', '#ffd34d', '#5ad1ff', '#7fd67a', '#fff'], 420, 500, 7, 1.4);
  G.bonus = 0;
  if (!secret) { // the goal bar: it hit Rex = bonus amber
    const by = G.barY = goalBarY(gate, G.t);
    if (by + GOALBAR.thick / 2 > p.y - p.h && by - GOALBAR.thick / 2 < p.y) { G.bonus = GOALBAR.bonus; SFX.heart(); G.freeze = 0.08; pop(gate.x, by - 40, `Volltreffer! +${G.bonus}`); burst(gate.x, by, 24, ['#fff', '#ffe08a', '#ffa520'], 360, 300, 6, 0.9); }
  }
  const k = G.def.id, total = G.level.amberTotal;
  G.total = total;
  if (typeof G.li !== 'number' || !k) return; // custom test maps are not saved
  G.firstWin = !save.done[k];
  if (secret) { G.firstSecret = !save.secret[k]; save.secret[k] = true; }
  save.done[k] = true; save.amber += G.amber + G.bonus;
  save.best[k] = Math.max(save.best[k] || 0, G.amber);
  const old = save.sparks[k] || []; G.newSparks = G.sparks.filter((s, i) => s && !old[i]).length;
  save.sparks[k] = G.sparks.map((s, i) => !!(s || old[i]));
  awardMedals(k);
  writeSave();
}

// Medals: three goals for mastery, saved per level (save.medals[id]). The game never stops anyone from finishing, the medals are for
// the ones who want more: no hit (and no fall) all level, every amber, every Glutfunke (levels with sparks only).
const MEDALS = [
  { id: 'clean', name: 'Unversehrt', hint: 'Ohne Treffer und Sturz' },
  { id: 'amber', name: 'Bernstein', hint: 'Alle Bernsteine' },
  { id: 'sparks', name: 'Glutfunken', hint: 'Alle Glutfunken', needs: 'sparks' },
];
const medalsOf = sparkTotal => MEDALS.filter(m => m.needs !== 'sparks' || sparkTotal > 0); // the medals a level offers
function awardMedals(id) {
  const had = save.medals[id] || {}, now = { clean: G.hits === 0 && G.falls === 0, amber: G.amber >= G.total, sparks: (save.sparks[id] || []).length > 0 && save.sparks[id].every(Boolean) };
  G.newMedals = []; save.medals[id] = Object.assign({}, had);
  for (const m of medalsOf(G.level.sparkTotal)) if (now[m.id] && !had[m.id]) { save.medals[id][m.id] = true; G.newMedals.push(m.id); }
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
