'use strict';
// Enemies, items and blocks: wētā, snow raptors and frost pteros; the Glut-Ei, Chili-Schote and hearts; bumping blocks;
// Rex's fire breath and Fabio's roar.
// =====================================================================
// Enemies
// =====================================================================
// Every enemy kind: hitbox, how it moves and how it is drawn (draw in draw.js: drawEnemy).
// Enemies wake up when they come near the screen, so they are where the level designer put them when Rex arrives.
const ENEMY = {
  weta: { w: 46, h: 36, grav: 2400, hopVx: 130, hopVy: 520, wait: 0.7, sight: 300, chaseVx: 200, chaseWait: 0.4 }, // hops in little arcs, never off a ledge; hops towards Rex when he is close
  raptor: { w: 56, h: 58, grav: 2400, speed: 95, sight: 360, tele: 0.5, charge: 370, chargeT: 1.1, rest: 1.0, cool: 1.0 }, // patrols; sees Rex ahead, crouches ('!'), charges, runs out of breath
  ptero: { w: 56, h: 40, speed: 85, range: 150, bob: 18, sight: 190, depth: 300, tele: 0.6, dive: 380, back: 190, cool: 1.8, hit: 1.1 }, // flies around its home; when Rex is below it hovers ('!'), swoops at him and climbs back
  snowball: { w: 40, h: 40, grav: 2400, speed: 170 },                       // shot by the snow cannon: rolls, falls off ledges, bursts at walls
  weka: { w: 38, h: 44, grav: 2400, speed: 60, flee: 300, steal: 3, far: 620, near: 330 }, // harmless thief: grabs amber and runs (a bit slower than Rex runs)
  snail: { w: 44, h: 38, grav: 2400, speed: 36 },                           // giant snail: stomp = it hides in its shell; the idle shell can be kicked
  hog: { w: 46, h: 34, grav: 2400, speed: 68 },                             // hedgehog: spiky, cannot be stomped (only when dizzy)
  plant: { w: 40, h: 58, rise: 0.4, up: 1.1, sink: 0.4, down: 1.5, near: 70 }, // snapping fern: grows out of the ground in a cycle, never next to Rex
  beetle: { w: 48, h: 34, grav: 2400, speed: 54, pay: 4 },                  // shield beetle: a normal stomp only bounces off (Klong!); the Stampfer, a slide, fire, a shell or a stun beat it
  spitter: { w: 48, h: 46, grav: 2400, range: 500, tele: 0.65, cool: 2.2, flight: 1.05, grav2: 1100, lead: 0.55 }, // frost spitter: stands still, swells its cheeks ('!') and lobs an ice ball at Rex
};
const SPIT = { r: 11, burst: 0.25 }; // the spitter's ice ball
// The snail's shell: after a stomp it sits still for `hide` s (then the snail comes out again), a kick sends it sliding. A sliding
// shell never hurts Rex; it knocks over every enemy it hits (the nth one pays n amber, up to `pay`), turns at walls `bounces` times.
const SHELL = { w: 40, h: 28, speed: 430, hide: 8, wiggle: 1.5, bounces: 4, pay: 5 };
// The weka never hurts: a touch from the side steals up to `steal` amber (or just bumps Rex when he has none), then it flees.
// It stops to taunt once it is `far` ahead and runs again when Rex comes within `near`. A stomp, fireball or roar-and-stomp
// gives the amber back plus one.
const WAKE_DIST = W * 0.75 + 120; // px from Rex at which an enemy starts moving
const STOMP_BOUNCE = 430, STOMP_BOUNCE_HELD = 680; // Rex's bounce after a stomp (jump held = higher)

function newEnemy(kind, x, y, i) {
  const k = ENEMY[kind];
  const e = { kind, x, y, x0: x, y0: y, w: k.w, h: k.h, vx: 0, vy: 0, dir: -1, onGround: true, awake: false, knocked: false, gone: false, stun: 0, bob: 0, t: 0.4 + hash(i * 3.7) * 0.6, seed: i, ph: hash(i) * 6 };
  if (kind === 'plant') { e.cyc = hash(i * 1.9) * (k.down + k.rise); e.prog = 0; e.h = 0; e.w = 36; } // starts somewhere in its cycle, hidden
  if (kind === 'snail') { e.shell = false; e.slide = 0; e.shellT = 0; e.bounces = 0; e.shellHits = 0; }
  return e;
}
// Is there ground to step on just ahead of the body in direction dir?
function groundAhead(L, e, dir) {
  const x = e.x + dir * (e.w / 2 + 6), ty = Math.floor((e.y + 4) / TILE), tx = Math.floor(x / TILE);
  if (isSolid(L, tx, ty) || isOneWay(L, tx, ty)) return true;
  const r = Math.floor((e.y - 0.5) / TILE); return isSlope(L, tx, r) || isSlope(L, tx, r + 1); // a slope ahead is ground too
}
// A hop is safe when there is ground right ahead and where it comes down (a hop covers vx * 2 * hopVy / grav px), and no wall
function hopSafe(L, e, dir, vx, k) {
  const d = vx * 2 * k.hopVy / k.grav, land = Object.assign({}, e, { x: e.x + dir * d });
  return groundAhead(L, e, dir) && !wallAhead(L, e, dir) && groundAhead(L, land, dir) && !wallAhead(L, land, dir);
}
function wallAhead(L, e, dir) {
  const tx = Math.floor((e.x + dir * (e.w / 2 + 6)) / TILE), lo = e.slope ? e.w / 2 + 8 : 6; // on a slope the plateau ahead starts at the feet
  return isSolid(L, tx, Math.floor((e.y - lo) / TILE)) || isSolid(L, tx, Math.floor((e.y - e.h + 4) / TILE));
}
function updateEnemies(dt) {
  const L = G.L, p = G.p;
  for (const e of L.enemies) {
    if (e.gone) continue;
    if (e.knocked) { // tumbling off the screen, no collisions
      e.vy += 1800 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.spin += dt * 9 * Math.sign(e.vx || 1);
      if (e.y > G.cam.y + H + 200) e.gone = true;
      continue;
    }
    if (!e.awake) { if (Math.abs(e.x - p.x) < WAKE_DIST) e.awake = true; else continue; }
    if (e.held) continue; // in Rex's jaws: updateCarry places it
    if (e.thrown) { updateThrown(e, L, dt); continue; }
    const k = ENEMY[e.kind];
    e.stun = Math.max(0, e.stun - dt);
    e.tele = Math.max(0, (e.tele || 0) - dt); e.clonk = Math.max(0, (e.clonk || 0) - dt);
    if (e.kind === 'ptero') { updatePtero(e, k, dt); touchEnemy(e); continue; }
    if (e.kind === 'snowball') { if (!e.stun && updateSnowball(e, L, dt)) continue; touchEnemy(e); continue; }
    if (e.kind === 'plant') { updatePlant(e, k, dt); touchEnemy(e); continue; }
    if (e.kind === 'snail') snailThink(e, k, dt);
    else if (e.stun) { e.vx = 0; calmDown(e); }
    else if (e.kind === 'weta') {
      if (e.onGround) {
        e.vx = 0; e.t -= dt;
        if (e.t <= 0) {
          const dx = p.x - e.x, chase = G.fallT <= 0 && !G.done && Math.abs(dx) < k.sight && Math.abs(p.y - e.y) < TILE * 2; // Rex is close: hop at him
          const blocked = !hopSafe(L, e, e.dir, k.hopVx, k);
          if (chase) { e.dir = Math.sign(dx) || e.dir; if (!hopSafe(L, e, e.dir, k.chaseVx, k)) { e.t = 0.25; e.vx = 0; } }
          else if (blocked) e.dir = -e.dir;
          if (e.t <= 0) { e.vx = e.dir * (chase ? k.chaseVx : k.hopVx); e.vy = -k.hopVy; e.onGround = false; e.t = (chase ? k.chaseWait : k.wait) + hash(e.seed * 5.1 + G.t) * 0.5; }
        }
      }
    } else if (e.kind === 'weka') {
      const away = Math.sign(e.x - p.x) || 1, dist = Math.abs(e.x - p.x);
      if (e.loot && e.flee && dist > k.far) e.flee = false; // far enough: stop and taunt
      else if (e.loot && !e.flee && dist < k.near) { e.flee = true; e.dir = away; }
      e.stealCd = Math.max(0, (e.stealCd || 0) - dt);
      if (e.onGround && (!groundAhead(L, e, e.dir) || wallAhead(L, e, e.dir))) e.dir = -e.dir; // cliff turn, also while fleeing
      if (e.flee) { e.vx = e.dir * k.flee; if (e.onGround && hash(e.seed + Math.floor(G.t * 3)) < 0.02) e.vy = -380; }
      else if (e.loot) { e.vx = 0; e.dir = -away; } // taunting: faces Rex
      else { e.peck = (e.peck || 0) + dt; e.vx = e.peck % 3 < 2.2 ? e.dir * k.speed : 0; } // strolls and pecks
    } else if (e.kind === 'raptor') raptorThink(e, k, dt);
    else if (e.kind === 'spitter') spitterThink(e, k, dt);
    else if (e.kind === 'hog' || e.kind === 'beetle') {
      if (e.onGround && (!groundAhead(L, e, e.dir) || wallAhead(L, e, e.dir))) e.dir = -e.dir; // cliff turn
      e.vx = e.dir * k.speed;
    }
    e.vy = Math.min(e.vy + k.grav * dt, 900);
    const hit = moveBody(L, e, dt);
    e.onGround = hit.ground;
    if (hit.wall) { if (e.kind === 'snail' && e.shell) shellBounce(e, hit.wall); else e.dir = -hit.wall; }
    if (e.kind === 'snail' && e.slide) shellStrike(e);
    e.ph += Math.abs(e.vx) * dt * 0.06 + dt;
    if (e.y - e.h > L.ph + 60) e.gone = true;
    touchEnemy(e);
  }
}
// Rex against one enemy: landing on top stomps it, anything else hurts Rex.
function touchEnemy(e) {
  const p = G.p;
  if (G.fallT > 0 || G.done) return;
  const a = { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h }, b = { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
  if (!overlap(a, b) || e.held || e.thrown) return;
  if (G.inp.run && !p.held && !p.duck && !p.pound && canGrab(e) && !(p.vy > 0 && p.py <= e.y - e.h + 16)) { grab(e); return; } // run held: Rex packs it
  if (e.kind === 'snail' && e.shell) { touchShell(e); return; }
  if (e.kind === 'plant') { if (e.prog < 0.3) return; if (p.sliding && Math.abs(p.vx) >= MOVES.slideKnock) { slideHit(e); return; } if (e.stun <= 0) hurt(e.x); return; } // never stompable
  if (p.sliding && Math.abs(p.vx) >= MOVES.slideKnock) { slideHit(e); return; } // Rutschen: a fast slide bowls over whatever it touches
  if (e.kind === 'hog' && e.stun <= 0) { hurt(e.x); return; } // spikes: a stomp hurts Rex too (only a dizzy hedgehog can be stomped)
  if (e.kind === 'weka' && !(p.vy > 0 && p.py <= e.y - e.h + 16)) { wekaGrab(e); return; }
  if (e.kind === 'beetle' && e.stun <= 0 && p.vy > 0 && p.py <= e.y - e.h + 16) { beetleStomp(e); return; } // the shield holds unless it is a Stampfer
  if (p.vy > 0 && p.py <= e.y - e.h + 16) { // feet were above the enemy's head last step (stomping works on stunned enemies too)
    p.y = e.y - e.h; p.vy = -(G.inp.jump ? STOMP_BOUNCE_HELD : STOMP_BOUNCE); p.jumping = G.inp.jump; p.onGround = false; p.pound = null; p.airJumps = 0;
    if (e.kind === 'snowball') burstSnow(e); else if (e.kind === 'snail') hideSnail(e); else knock(e, Math.sign(e.x - p.x) || 1, true);
    G.chain++; const bonus = G.chain >= 3;
    SFX.stomp(G.chain); if (bonus) { G.amber++; SFX.amber(G.amber); flyAmber(e.x, e.y - e.h); }
    burst(e.x, e.y - e.h, 8, ['#fff', '#e8f4ff', '#ffe08a'], 200, 400, 6, 0.4);
    if (G.chain >= 2) pop(e.x, e.y - e.h - 20, `Kette ×${G.chain}`);
    return;
  }
  if (e.stun > 0) return; // a stunned enemy is harmless
  hurt(e.x);
}

// ---------- how the enemies think ----------
// The warning before an attack: a beep, and once per level a hint what the red '!' means.
function warnTip() { SFX.warn(); if (!G.teleTip) { G.teleTip = true; toast('Rotes Ausrufezeichen: gleich greift er an!', '#ffb09a'); } }
// A stun (roar, Stampfer) cancels whatever an enemy was about to do.
function calmDown(e) {
  e.tele = 0;
  if (e.st === 'tele' || e.st === 'charge') { e.st = e.kind === 'spitter' ? 'idle' : 'patrol'; e.cool = 1; }
}
// Back to the quiet start state (after a respawn): nobody keeps charging, diving or aiming at the checkpoint.
function resetEnemyStates(L) {
  G.spits = [];
  for (const e of L.enemies) {
    e.tele = 0; e.cool = 1;
    if (e.kind === 'raptor') e.st = 'patrol'; else if (e.kind === 'spitter') e.st = 'idle';
    else if (e.kind === 'ptero' && e.st && e.st !== 'fly') { e.st = 'fly'; e.x = e.x0; e.y = e.y0; e.bob = -e.seed; }
  }
}
// Snow raptor: patrols; when Rex is ahead of it on its level it stops and crouches (red glow, '!'), charges in a straight line,
// stops at a ledge or wall, then pants for a while (a good moment to stomp it). A raptor never charges off a ledge.
function raptorThink(e, k, dt) {
  const p = G.p, L = G.L, dx = p.x - e.x; e.st = e.st || 'patrol'; e.cool = Math.max(0, (e.cool || 0) - dt);
  const blocked = () => !groundAhead(L, e, e.dir) || wallAhead(L, e, e.dir);
  if (e.st === 'patrol') {
    if (e.onGround && blocked()) e.dir = -e.dir;
    e.vx = e.dir * k.speed;
    if (e.cool <= 0 && e.onGround && G.fallT <= 0 && !G.done && Math.abs(dx) < k.sight && Math.sign(dx) === e.dir && Math.abs(p.y - e.y) < TILE * 1.6 && !blocked()) {
      e.st = 'tele'; e.t = k.tele; e.tele = k.tele; e.vx = 0; warnTip();
    }
  } else if (e.st === 'tele') {
    e.vx = 0; e.dir = Math.sign(dx) || e.dir; e.t -= dt;
    if (e.t <= 0) { e.st = 'charge'; e.t = k.chargeT; SFX.charge(); }
  } else if (e.st === 'charge') {
    e.t -= dt;
    if (e.t <= 0 || (e.onGround && blocked())) { e.st = 'rest'; e.t = k.rest; e.vx = 0; if (wallAhead(L, e, e.dir)) { SFX.bump(); G.shake = Math.max(G.shake, 0.1); } }
    else e.vx = e.dir * k.charge;
  } else { e.vx = 0; e.t -= dt; if (e.t <= 0) { e.st = 'patrol'; e.cool = k.cool; } }
}
// Frost pterosaur: flies around its home; when Rex is under it, it hovers and shakes ('!'), swoops down at the spot where he was,
// then climbs back home and waits a while before the next try. Never over a jump the main path needs.
function updatePtero(e, k, dt) {
  const p = G.p, L = G.L; e.st = e.st || 'fly'; e.cool = Math.max(0, (e.cool || 0) - dt); e.ph += dt * (e.stun ? 2 : 7);
  if (e.stun > 0) { // dizzy: a diver gives up and hangs there, then climbs home
    if (e.st === 'tele') { e.st = 'fly'; e.tele = 0; e.cool = 1; } else if (e.st === 'dive') e.st = 'back';
    if (e.st === 'fly') { e.vx = 0; e.bob += dt * 0.6; e.y = e.y0 + Math.sin(e.bob + e.seed) * k.bob; }
    return;
  }
  const below = (p.y - p.h / 2) - (e.y - e.h / 2);
  if (e.st === 'fly') {
    e.vx = e.dir * k.speed; if ((e.x - e.x0) * e.dir > k.range || isSolid(L, Math.floor((e.x + e.dir * (e.w / 2 + 4)) / TILE), Math.floor((e.y - e.h / 2) / TILE))) e.dir = -e.dir;
    e.x += e.vx * dt; e.bob += dt * 2.2; e.y = e.y0 + Math.sin(e.bob + e.seed) * k.bob;
    if (e.cool <= 0 && G.fallT <= 0 && !G.done && Math.abs(p.x - e.x) < k.sight && below > 40 && below < k.depth) { e.st = 'tele'; e.t = k.tele; e.tele = k.tele; warnTip(); }
  } else if (e.st === 'tele') {
    e.dir = Math.sign(p.x - e.x) || e.dir; e.t -= dt;
    if (e.t <= 0) {
      const tx = p.x, ty = p.y - p.h / 2 + e.h / 2, d = Math.hypot(tx - e.x, ty - e.y) || 1;
      e.vx = (tx - e.x) / d * k.dive; e.vy = (ty - e.y) / d * k.dive; e.tx = tx; e.ty = ty; e.t = k.hit; e.st = 'dive'; SFX.swoop();
    }
  } else if (e.st === 'dive') {
    e.x += e.vx * dt; e.y += e.vy * dt; e.t -= dt; e.dir = Math.sign(e.vx) || e.dir;
    const passed = (e.tx - e.x) * e.vx + (e.ty - e.y) * e.vy <= 0, hitRock = isSolid(L, Math.floor(e.x / TILE), Math.floor((e.y - e.h / 2) / TILE));
    if (passed || hitRock || e.t <= 0) { e.st = 'back'; if (hitRock) { e.x -= e.vx * dt; e.y -= e.vy * dt; } }
  } else { // back: climb to the home point, then fly around again
    const hx = e.x0, hy = e.y0, d = Math.hypot(hx - e.x, hy - e.y);
    if (d < 8) { e.st = 'fly'; e.cool = k.cool; e.bob = -e.seed; e.x = hx; e.y = hy; }
    else { e.x += (hx - e.x) / d * k.back * dt; e.y += (hy - e.y) / d * k.back * dt; e.dir = Math.sign(hx - e.x) || e.dir; }
  }
}
// Frost spitter: stands still; when Rex is in range it turns to him, swells its cheeks ('!') and lobs an ice ball that lands about
// where he will be a moment later. The ball bursts on the ground, on walls and on Rex. A stun or a stomp ends the spitter's turn.
function spitterThink(e, k, dt) {
  const p = G.p, dx = p.x - e.x; e.vx = 0; e.st = e.st || 'idle'; e.cool = Math.max(0, (e.cool || 0) - dt);
  const see = G.fallT <= 0 && !G.done && Math.abs(dx) < k.range && Math.abs(p.y - e.y) < TILE * 4;
  if (see) e.dir = Math.sign(dx) || e.dir;
  if (e.st === 'idle') { if (see && e.cool <= 0) { e.st = 'tele'; e.t = k.tele; e.tele = k.tele; warnTip(); } }
  else {
    e.t -= dt;
    if (!see) { e.st = 'idle'; e.tele = 0; }
    else if (e.t <= 0) { spit(e, k); e.st = 'idle'; e.cool = k.cool; }
  }
}
function spit(e, k) {
  const p = G.p, sx = e.x + e.dir * 20, sy = e.y - e.h * 0.7, f = k.flight, tx = p.x + p.vx * f * k.lead, ty = p.y - p.h * 0.5;
  G.spits.push({ x: sx, y: sy, vx: (tx - sx) / f, vy: (ty - sy - 0.5 * k.grav2 * f * f) / f, g: k.grav2, t: 3 });
  SFX.spit(); burst(sx, sy, 5, ['#e8f6ff', '#bfe6ff'], 120, 100, 4, 0.3);
}
function popSpit(s) { SFX.icicle(); burst(s.x, s.y, 8, ['#ffffff', '#e8f6ff', '#bfe6ff'], 200, 500, 5, 0.45); s.t = 0; }
function updateSpits(dt) {
  const L = G.L, p = G.p;
  for (const s of G.spits) {
    s.t -= dt; s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (isSolid(L, Math.floor(s.x / TILE), Math.floor(s.y / TILE)) || s.y > L.ph + 60) { popSpit(s); continue; }
    if (G.fallT <= 0 && !G.done && overlap({ x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h }, { x: s.x - SPIT.r, y: s.y - SPIT.r, w: SPIT.r * 2, h: SPIT.r * 2 })) { hurt(s.x - Math.sign(s.vx) * 30); popSpit(s); }
  }
  G.spits = G.spits.filter(s => s.t > 0);
}
// The shield beetle: only the Stampfer (or a slide, fire, a shell, a stun) gets through its shield; a plain stomp bounces off with a Klong.
function beetleStomp(e) {
  const p = G.p, k = ENEMY.beetle; p.y = e.y - e.h; p.onGround = false; p.airJumps = 0; p.jumping = false;
  if (p.pound === 'fall') { // Panzerknacker
    p.pound = null; p.vy = -STOMP_BOUNCE_HELD; knock(e, Math.sign(e.x - p.x) || 1, true); G.chain++;
    G.amber += k.pay; SFX.pound(); SFX.amber(G.amber); G.shake = Math.max(G.shake, 0.2); G.freeze = Math.max(G.freeze, 0.05); flyAmber(e.x, e.y - e.h);
    burst(e.x, e.y - e.h / 2, 12, ['#9fc4e8', '#fff', '#ffe08a'], 260, 500, 6, 0.5); pop(e.x, e.y - e.h - 24, `Panzerknacker! +${k.pay}`);
    for (let i = 0; i < k.pay; i++) G.pops.push({ kind: 'amber', x: e.x, y: e.y - e.h, vy: -480 - i * 60, t: 0.55 });
  } else {
    p.vy = -STOMP_BOUNCE; p.pound = null; e.clonk = 0.35; SFX.clonk(); burst(e.x, e.y - e.h, 5, ['#d8ecff', '#fff'], 160, 300, 4, 0.3); pop(e.x, e.y - e.h - 20, 'Klong!');
    if (!G.beetleTip) { G.beetleTip = true; toast(btnText('Der Panzer hält! Spring hoch und drück {down}: Stampfer!'), '#ffe08a'); }
  }
}
function slideHit(e) {
  const p = G.p; if (e.kind === 'snowball') burstSnow(e); else knock(e, Math.sign(p.vx) || 1, false);
  G.chain++; SFX.stomp(G.chain); G.amber++; SFX.amber(G.amber); G.freeze = Math.max(G.freeze, 0.04);
  burst(e.x, e.y - e.h / 2, 8, ['#fff', '#e8f4ff', '#ffe08a'], 220, 300, 6, 0.4); pop(e.x, e.y - e.h - 20, G.chain >= 2 ? `Rutsch ×${G.chain}` : 'Rutsch!');
}
function knock(e, dir, stomp) {
  e.knocked = true; e.stun = 0; e.vx = dir * 160; e.vy = stomp ? -260 : -520; e.spin = 0;
  e.koAt = T; e.stomped = !!stomp; if (stomp) burst(e.x, e.y - e.h / 2, 9, ['#ffffff', '#fff3c0', '#ffe08a'], 230, 500, 5, 0.45); // looks only: the squash and the puff (drawEnemies)
  if (!stomp) SFX.oof();
  if (e.loot) { const n = e.loot + 1; e.loot = 0; G.amber += n; SFX.heart(); pop(e.x, e.y - e.h - 40, `Zurück! +${n}`); for (let i = 0; i < n; i++) G.pops.push({ kind: 'amber', x: e.x, y: e.y - e.h, vy: -480 - i * 60, t: 0.55 }); }
}
function wekaGrab(e) { // the weka touches Rex from the side: steal, or bump him off
  const p = G.p;
  if (e.stun > 0 || e.stealCd > 0) return;
  e.stealCd = 1;
  p.vx = (Math.sign(p.x - e.x) || -1) * 260; if (p.onGround) { p.vy = -220; p.onGround = false; }
  if (!e.loot && G.amber > 0) {
    const n = Math.min(ENEMY.weka.steal, G.amber); G.amber -= n; e.loot = n; e.flee = true; e.dir = Math.sign(e.x - p.x) || 1; e.stole = (e.stole || 0) + 1;
    SFX.steal(); pop(e.x, e.y - e.h - 30, `Weka klaut ${n}!`);
    if (!G.wekaTip) { G.wekaTip = true; toast('Hüpf der Weka auf den Kopf!', '#ffe08a'); }
  } else SFX.bump();
}
// ---------- snail and shell ----------
function snailThink(e, k, dt) { // walking snail, idle shell or sliding shell
  e.kickCd = Math.max(0, (e.kickCd || 0) - dt);
  if (e.shell) {
    if (e.slide) { e.vx = e.slide * SHELL.speed; e.stun = 0; }
    else { e.vx = 0; e.shellT -= dt; if (e.shellT <= 0) { e.shell = false; e.w = k.w; e.h = k.h; } } // the snail comes out again
  } else if (e.stun) e.vx = 0;
  else { if (e.onGround && (!groundAhead(G.L, e, e.dir) || wallAhead(G.L, e, e.dir))) e.dir = -e.dir; e.vx = e.dir * k.speed; }
}
function hideSnail(e) { e.shell = true; e.slide = 0; e.shellT = SHELL.hide; e.w = SHELL.w; e.h = SHELL.h; e.vx = 0; e.stun = 0; e.bounces = 0; e.shellHits = 0; }
function kickShell(e, dir) { e.slide = dir; e.bounces = 0; e.shellHits = 0; e.kickCd = 0.25; SFX.kick(); burst(e.x - dir * 18, e.y - 8, 6, ['#e8d6b0', '#fff2d6'], 160, 200, 5, 0.3); }
function shellBounce(e, wall) { // slides on in the other direction; after `bounces` walls it stops
  bumpWall(e, wall); SFX.bump(); e.bounces++; e.slide = e.bounces >= SHELL.bounces ? 0 : -wall; e.shellT = SHELL.hide; G.shake = Math.max(G.shake, 0.08);
  burst(e.x + wall * 20, e.y - 14, 5, ['#fff', '#e8d6b0'], 140, 200, 5, 0.3);
}
function shellStrike(e) { // a sliding shell bowls over everything it touches; the nth one pays n amber
  for (const o of G.L.enemies) {
    if (o === e || o.knocked || o.gone || !o.awake || o.held || !overlap(boxOf(e), boxOf(o))) continue;
    if (o.kind === 'plant' && o.prog < 0.3) continue;
    if (o.kind === 'snowball') burstSnow(o); else knock(o, e.slide, false);
    const n = Math.min(SHELL.pay, ++e.shellHits); G.amber += n; SFX.stomp(n); SFX.amber(G.amber); G.freeze = Math.max(G.freeze, 0.05); G.shake = Math.max(G.shake, 0.1); flyAmber(o.x, o.y - o.h);
    pop(o.x, o.y - o.h - 24, n > 1 ? `Panzer ×${n}  +${n}` : 'Panzer! +1');
    for (let i = 0; i < n; i++) G.pops.push({ kind: 'amber', x: o.x, y: o.y - o.h, vy: -480 - i * 60, t: 0.55 });
  }
}
function touchShell(e) { // Rex meets a shell: from above he stops it or kicks it; from the side he kicks an idle one; a sliding one never hurts
  const p = G.p, stomp = p.vy > 0 && p.py <= e.y - e.h + 16;
  if (stomp) {
    p.y = e.y - e.h; p.vy = -(G.inp.jump ? STOMP_BOUNCE_HELD : STOMP_BOUNCE); p.jumping = G.inp.jump; p.onGround = false; p.pound = null; p.airJumps = 0;
    if (e.slide) { e.slide = 0; e.shellT = SHELL.hide; SFX.stomp(1); } else kickShell(e, Math.sign(e.x - p.x) || p.face);
    return;
  }
  if (e.slide || e.kickCd > 0) return;
  kickShell(e, Math.sign(e.x - p.x) || p.face); pop(e.x, e.y - e.h - 20, 'Tritt!');
}
// ---------- carrying (Packen und Werfen) ----------
// Hold run and touch an idle shell or a dizzy critter: Rex takes it in his jaws (it stays dizzy for `max` s, then wriggles free;
// a shell lets its snail out when its timer runs down). Let go of run: Rex throws it (down held: he sets it down). Whatever he
// carries or throws knocks over the first enemy it touches (both tumble, `pay` amber); a thrown one bumps the block it flies into
// (amber, switch, brittle) and is out when it lands. A thrown shell slides like a kicked one.
const CARRY = { kinds: new Set(['weta', 'beetle', 'spitter', 'weka', 'snail']), max: 6, wiggle: 1.2, speed: 560, up: 170, grav: 1000, pay: 2 };
function canGrab(e) {
  if (e.knocked || e.gone || e.held || e.thrown || !CARRY.kinds.has(e.kind) || G.t < (e.noGrab || 0)) return false;
  return e.kind === 'snail' ? e.shell && !e.slide : e.stun > 0;
}
function grab(e) {
  const p = G.p; p.held = e; e.held = true; e.vx = 0; e.vy = 0; calmDown(e);
  if (e.kind !== 'snail') e.stun = CARRY.max;
  SFX.grab(); placeHeld(p); pop(e.x, e.y - e.h - 20, 'Gepackt!');
  if (!G.carryTip) { G.carryTip = true; toast(btnText('Lass {run} los: Rex wirft es!'), '#ffe08a'); }
}
function placeHeld(p) { // in front of the snout, a bit below the head
  const e = p.held; if (!e) return;
  e.dir = p.face; e.onGround = false; e.x = p.x + p.face * (p.w / 2 + e.w * 0.5); e.y = p.y - (p.duck ? 0 : p.h * 0.22);
}
const bodyInWall = e => { // any solid tile inside the body's box?
  for (let ty = Math.floor((e.y - e.h + 1) / TILE); ty <= Math.floor((e.y - 1) / TILE); ty++)
    for (let tx = Math.floor((e.x - e.w / 2) / TILE); tx <= Math.floor((e.x + e.w / 2 - 0.01) / TILE); tx++) if (isSolid(G.L, tx, ty)) return true;
  return false;
};
function updateCarry(dt, inp) { // after updatePlayer: hold, wriggle, hit, throw
  const p = G.p, e = p.held; if (!e) return;
  if (e.pot) { placePot(p, e); if (!inp.run) releaseHeld('set'); return; } // a Farntopf is only ever set down
  if (e.gone || e.knocked) { p.held = null; e.held = false; return; }
  placeHeld(p);
  if (e.kind === 'snail') e.shellT -= dt; else e.stun -= dt;
  if ((e.kind === 'snail' ? e.shellT : e.stun) <= 0) { releaseHeld('free'); return; } // it wriggles free
  for (const o of G.L.enemies) {
    if (o === e || o.knocked || o.gone || !o.awake || o.held || !overlap(boxOf(e), boxOf(o)) || (o.kind === 'plant' && o.prog < 0.3)) continue;
    p.held = null; e.held = false; whack(e, o, p.face); return;
  }
  if (!inp.run) releaseHeld(inp.down ? 'set' : 'throw');
}
function releaseHeld(mode) { // 'throw', 'set' (put down in front) or 'free' (it wriggled out, or Rex got hit)
  const p = G.p, e = p.held; if (!e) return;
  if (e.pot) { p.held = null; dropPot(p, e); return; }
  p.held = null; e.held = false; e.vx = 0; e.vy = 0; e.noGrab = G.t + (mode === 'free' ? 1.5 : 0.4); // no instant re-grab while run is still held
  if (bodyInWall(e)) e.x = p.x; // the snout is in a wall: let go over Rex instead
  if (e.kind === 'snail') e.kickCd = 0.3;
  if (mode === 'throw') {
    SFX.toss(); p.fireT = Math.max(p.fireT, 0.18); // the jaw snaps open
    if (e.kind === 'snail') { kickShell(e, p.face); e.vy = -CARRY.up * 0.5; }
    else { e.thrown = p.face; e.vx = p.face * CARRY.speed + p.vx * 0.3; e.vy = -CARRY.up; }
  } else if (mode === 'free') {
    if (e.kind === 'snail') e.shellT = 0.01; else { e.stun = 0.7; e.vy = -260; }
    pop(e.x, e.y - e.h - 20, 'Entwischt!');
  } else if (e.kind !== 'snail') e.stun = Math.max(e.stun, 1.2);
}
function updateThrown(e, L, dt) { // flies in a flat arc until it hits something
  e.vy = Math.min(e.vy + CARRY.grav * dt, 900); e.ph += dt * 4;
  const hit = moveBody(L, e, dt);
  for (const o of L.enemies) {
    if (o === e || o.knocked || o.gone || o.held || !overlap(boxOf(e), boxOf(o)) || (o.kind === 'plant' && o.prog < 0.3)) continue;
    whack(e, o, e.thrown); return;
  }
  if (hit.wall) { bumpWall(e, hit.wall); knock(e, -hit.wall, false); }
  else if (hit.ground || hit.head) knock(e, e.thrown, false);
  if (e.knocked) e.thrown = 0;
  if (e.y - e.h > L.ph + 60) e.gone = true;
}
function whack(e, o, dir) { // a carried or thrown thing hits an enemy: both tumble, amber
  if (o.kind === 'snowball') burstSnow(o); else knock(o, dir, false);
  knock(e, -dir, false); e.thrown = 0;
  G.amber += CARRY.pay; SFX.stomp(2); SFX.amber(G.amber); G.freeze = Math.max(G.freeze, 0.06); G.shake = Math.max(G.shake, 0.12); flyAmber(o.x, o.y - o.h);
  pop(o.x, o.y - o.h - 24, `Volltreffer! +${CARRY.pay}`); burst(o.x, o.y - o.h / 2, 10, ['#fff', '#ffe08a', '#ffa520'], 240, 300, 6, 0.45);
}
function bumpWall(e, wall) { // a shell or thrown critter flies into a wall: the block there gets bumped (amber, switch, a brittle block breaks)
  const tx = Math.floor((e.x + wall * (e.w / 2 + 2)) / TILE);
  for (let ty = Math.floor((e.y - e.h + 2) / TILE); ty <= Math.floor((e.y - 2) / TILE); ty++) {
    const c = tileAt(G.L, tx, ty);
    if (c === 'B') { breakBlock(tx, ty); return; }
    if (BLOCKS[c] && c !== 'U') { hitBlock(tx, ty); return; }
  }
}
// ---------- the Farntopf (a bounce fern in a pot) ----------
// Run held and walking into it on the ground: Rex picks it up. Letting go of run sets it down in front of him on the ground below
// (no throw: it is a tool, not a weapon). Set down over a pit, it pops back to where it started; a respawn sends every pot home.
function potGrab(L, p, inp) {
  if (!inp.run || p.held || p.duck || p.pound || !p.onGround || G.done) return;
  for (const s of L.springs) {
    if (!s.pot || s.carried || Math.abs(s.y - p.y) > 6 || Math.abs(s.x - p.x) > p.w / 2 + POT.w / 2 || (Math.sign(s.x - p.x) || p.face) !== p.face) continue;
    p.held = s; s.carried = true; SFX.grab(); placePot(p, s); pop(s.x, p.y - p.h - 20, 'Farntopf!');
    if (!G.potTip) { G.potTip = true; toast(btnText('Lass {run} los: Rex stellt den Topf hin.'), '#ffe08a'); }
    return;
  }
}
function placePot(p, s) { s.x = p.x + p.face * (p.w / 2 + POT.w * 0.45); s.y = p.y - p.h * 0.15; }
function dropPot(p, s) {
  const L = G.L; s.carried = false; s.sq = 1;
  let x = p.x + p.face * (p.w / 2 + POT.w / 2 + 2);
  const row = Math.floor((p.y - 2) / TILE);
  if (isSolid(L, Math.floor(x / TILE), row) || isSolid(L, Math.floor(x / TILE), row - 1)) x = p.x; // against a wall: at Rex's feet
  const tx = Math.floor(x / TILE);
  for (let ty = row; ty < L.h; ty++) {
    if (isSlope(L, tx, ty)) break;
    if (isSolid(L, tx, ty) || isOneWay(L, tx, ty)) { s.x = x; s.y = ty * TILE; SFX.land(false); dust(x, s.y, 4); return; }
  }
  if (p.onGround && !p.slope) { s.x = p.x; s.y = p.y; return; }
  potHome(s, true);
}
function potHome(s, puff) {
  s.carried = false; s.x = s.x0; s.y = s.y0;
  if (puff) { SFX.puff(); burst(s.x, s.y - 20, 10, ['#9fe36a', '#e88d5c', '#fff'], 180, 300, 5, 0.5); }
}
// ---------- snapping fern ----------
// Cycle: hidden (down s) -> rises (rise) -> snaps (up) -> sinks (sink). It stays down while Rex stands right next to it.
function updatePlant(e, k, dt) {
  if (e.stun) { return; }
  const cycle = k.down + k.rise + k.up + k.sink, near = Math.abs(G.p.x - e.x) < k.near && G.p.y > e.y - 90 && G.p.y < e.y + 40;
  if (!(near && e.cyc < k.down)) e.cyc = (e.cyc + dt) % cycle; // waiting at the bottom while Rex is close
  const c = e.cyc; e.prog = c < k.down ? 0 : c < k.down + k.rise ? (c - k.down) / k.rise : c < k.down + k.rise + k.up ? 1 : 1 - (c - k.down - k.rise - k.up) / k.sink;
  e.h = k.h * e.prog; e.ph += dt;
}
function resetShells(L) { for (const e of L.enemies) if (e.kind === 'snail' && e.shell && e.slide) { e.slide = 0; e.shellT = SHELL.hide; } }
function resetWeka(L) { for (const e of L.enemies) if (e.kind === 'weka' && e.flee) e.flee = false; } // after a respawn it waits again

// =====================================================================
// Items
// =====================================================================
// egg: the Glut-Ei rises out of its block, hops off it in the direction Rex faces and stops on the ground below
//      (no rolling away: small hands, slow chase).
// heart: floats in place (map) or pops out of a block.
function newItem(kind, x, y, o = {}) { return Object.assign({ kind, x, y, w: 30, h: 34, vx: 0, vy: 0, rise: 0, got: false, onGround: false, float: false, ph: x * 0.01 }, o); }
function updateItems(dt) {
  const L = G.L, p = G.p, box = { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h };
  for (const it of L.items) {
    if (it.got) continue;
    if (it.rise > 0) { // emerging from the block
      const d = Math.min(it.rise, dt * 70); it.y -= d; it.rise -= d;
      if (it.rise <= 0 && it.slide) { it.vy = -330; it.vx = it.slide * 110; }
      continue;
    }
    if (!it.float) {
      it.vy = Math.min(it.vy + 2000 * dt, 900); const h = moveBody(L, it, dt); it.onGround = h.ground;
      if (h.wall) it.vx = -it.vx * 0.5;
      if (h.ground && !it.slide) it.vx = approach(it.vx, 0, 600 * dt);
      if (it.slide && h.ground && it.y > it.blockTop + 1) { it.slide = 0; it.vx = 0; } // landed below the block: stay
      if (it.y - it.h > L.ph + 60) it.got = true; // fell into a pit
    }
    if (G.fallT > 0 || G.done) continue;
    if (overlap(box, { x: it.x - it.w / 2, y: it.y - it.h, w: it.w, h: it.h })) collect(it);
  }
}
function collect(it) {
  it.got = true;
  if (it.kind === 'egg') grow();
  else if (it.kind === 'chili') powerFire();
  else if (it.kind === 'glut') { G.glut = true; SFX.glut(); pop(it.x, it.y - 60, 'Glutstein!'); burst(it.x, it.y - 20, 24, ['#ffb02e', '#ffe08a', '#ff5a2a', '#fff'], 300, 200, 7, 0.9); }
  else if (it.kind === 'feather') { G.p.feather = true; SFX.grow(); pop(G.p.x, G.p.y - G.p.h - 30, 'Feder!'); }
  else if (it.kind === 'amber') { G.amber++; SFX.amber(G.amber); burst(it.x, it.y - 12, 5, ['#ffe08a', '#ffa520', '#fff'], 140, 200, 5, 0.4); }
  else if (it.kind === 'heart') {
    if (G.hearts < G.maxH) G.hearts++; else { G.amber += 3; SFX.amber(G.amber); } // full: worth amber instead
    SFX.heart(); burst(it.x, it.y - 16, 10, ['#ff6f7f', '#ffd0d6', '#fff'], 180, 200, 5, 0.5);
  }
}

// =====================================================================
// Blocks
// =====================================================================
// Called by updatePlayer when Rex's head hits a solid tile while rising.
const BUMP_TIME = 0.16;
// Also called by the Stampfer landing on a block (fromAbove): then items pop out upwards instead of rising from below.
function hitBlock(tx, ty, fromAbove = false) {
  const L = G.L, c = tileAt(L, tx, ty);
  if (!BLOCKS[c]) return;
  const cx = tx * TILE + TILE / 2, top = ty * TILE;
  // enemies standing on the block get knocked off
  if (!fromAbove) for (const e of L.enemies) if (!e.knocked && !e.gone && e.onGround && Math.abs(e.y - top) < 2 && Math.abs(e.x - cx) < TILE / 2 + e.w / 2) knock(e, Math.sign(e.x - cx) || 1, false);
  if (c === 'B' && G.p.big) { breakBlock(tx, ty); return; } // big Rex breaks brittle blocks
  if (c === 'X') { L.bumps.push({ tx, ty, t: BUMP_TIME }); flipSwitch(L); return; }
  if (c === 'Y') { L.grid[ty][tx] = 'U'; L.bumps.push({ tx, ty, t: BUMP_TIME }); G.amber++; SFX.amber(G.amber); popAmber(cx, top); burst(cx, top + 24, 10, ['#fff', '#ffe08a'], 200, 300, 5, 0.5); return; }
  L.bumps.push({ tx, ty, t: BUMP_TIME });
  if (c === 'A') { L.grid[ty][tx] = 'U'; G.amber++; SFX.amber(G.amber); popAmber(cx, top); }
  else if (c === 'E' || c === 'F') {
    L.grid[ty][tx] = 'U'; SFX.sprout();
    const kind = c === 'E' ? 'egg' : 'chili';
    if (fromAbove) L.items.push(newItem(kind, cx, top, { vy: -420, slide: G.p.face, blockTop: top }));
    else L.items.push(newItem(kind, cx, top + TILE, { rise: TILE, slide: G.p.face, blockTop: top }));
  }
  else SFX.bump();
}
function breakBlock(tx, ty) {
  const L = G.L, cx = tx * TILE + TILE / 2, top = ty * TILE;
  L.grid[ty][tx] = ' '; SFX.crumble();
  for (let i = 0; i < 4; i++) parts.push({ x: cx + (i % 2 ? 10 : -10), y: top + (i < 2 ? 12 : 34), vx: (i % 2 ? 1 : -1) * (120 + i * 30), vy: -520 + i * 60, g: 1800, s: 14, life: 1, max: 1, c: i % 2 ? '#d9b98a' : '#b8946a' });
}
function updateBumps(dt) { const L = G.L; for (const b of L.bumps) b.t -= dt; L.bumps = L.bumps.filter(b => b.t > 0); }
function bumpOffset(L, tx, ty) { for (const b of L.bumps) if (b.tx === tx && b.ty === ty) return -Math.sin((1 - b.t / BUMP_TIME) * Math.PI) * 10; return 0; }
// an amber that jumps out of the block and spins up into the counter
function popAmber(x, y) { G.pops.push({ kind: 'amber', x, y: y - 10, vy: -520, t: 0.55 }); }
function pop(x, y, text) { G.pops.push({ kind: 'text', x, y, vy: -60, t: 0.9, text }); }
// Amber that is picked up flies on to the counter in the corner (screen space; start = where it was picked up) and the counter bumps
const FLY = { time: 0.55, bump: 0.22, hudX: 40, hudY: 34 };
function flyAmber(wx, wy) { (G.fly = G.fly || []).push({ x: wx - G.cam.x, y: wy - G.cam.y, t: 0 }); if (G.fly.length > 24) G.fly.shift(); }
function updateFly(dt) {
  G.bump = Math.max(0, (G.bump || 0) - dt);
  if (!G.fly) return;
  for (const f of G.fly) { f.t += dt; if (f.t >= FLY.time && !f.done) { f.done = true; G.bump = FLY.bump; } }
  G.fly = G.fly.filter(f => !f.done);
}
function updatePops(dt) { updateFly(dt); for (const q of G.pops) { q.t -= dt; q.y += q.vy * dt; if (q.kind === 'amber') q.vy += 1500 * dt; } G.pops = G.pops.filter(q => q.t > 0); }

// =====================================================================
// Fire breath (Chili-Schote)
// =====================================================================
// Rex spits glowing fireballs that bounce along the ground: they knock enemies over and melt ice blocks (freeing the amber inside).
const FIRE = { speed: 470, grav: 1700, bounce: 430, life: 1.5, max: 2, size: 18 };
function breathFire() {
  const p = G.p;
  if (!p.fire || G.shots.length >= FIRE.max) return false;
  G.shots.push({ x: p.x + p.face * (p.w / 2 + 8), y: p.y - p.h * 0.62 + FIRE.size / 2, w: FIRE.size, h: FIRE.size, vx: p.face * FIRE.speed + p.vx * 0.3, vy: 0, t: FIRE.life });
  p.fireT = 0.22; SFX.fire();
  return true;
}
function updateShots(dt) {
  const L = G.L;
  for (const s of G.shots) {
    s.t -= dt; s.vy = Math.min(s.vy + FIRE.grav * dt, 900);
    const h = moveBody(L, s, dt);
    if (h.ground) { s.vy = -FIRE.bounce; meltAt(Math.floor(s.x / TILE), Math.floor((s.y + 2) / TILE)); }
    if (h.head) meltAt(h.headTx, h.headTy);
    if (h.wall) { const tx = Math.floor((s.x + h.wall * (s.w / 2 + 2)) / TILE); meltAt(tx, Math.floor((s.y - 2) / TILE)) || meltAt(tx, Math.floor((s.y - s.h + 2) / TILE)); s.t = 0; }
    for (const e of L.enemies) {
      if (e.knocked || e.gone || !e.awake || e.held) continue;
      if (overlap({ x: s.x - s.w / 2, y: s.y - s.h, w: s.w, h: s.h }, { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h })) { if (e.kind === 'snowball') { burstSnow(e); SFX.melt(); } else knock(e, Math.sign(s.vx) || 1, false); s.t = 0; break; }
    }
    if (s.t <= 0) burst(s.x, s.y - s.h / 2, 6, ['#ffd34d', '#ff8a20', '#fff3b0'], 120, -100, 6, 0.35);
    if (s.y > L.ph + 60) s.t = 0;
  }
  G.shots = G.shots.filter(s => s.t > 0);
}
function meltAt(tx, ty) {
  const L = G.L; if (tileAt(L, tx, ty) !== 'I') return false;
  L.grid[ty][tx] = ' '; SFX.melt();
  const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
  burst(cx, cy, 14, ['#e8f6ff', '#bfe6ff', '#ffffff'], 200, -150, 8, 0.7); // steam rises
  G.amber++; SFX.amber(G.amber); popAmber(cx, cy);
  return true;
}

// =====================================================================
// Fabio's roar (Brüll)
// =====================================================================
// Always available (cooldown ROAR.cd): stuns every enemy in reach (stunned = harmless, still stompable), shakes amber out
// of trees (TREE_AMBER each, once per tree) and rattles bushes. Never needed to finish a level, always rewarding.
const ROAR = { cd: 3, reach: 320, stun: 2.5 };
const TREE_AMBER = 3;
function roar() {
  if (G.roarCd > 0 || G.fallT > 0 || G.done) return false;
  const p = G.p, L = G.L, cx = p.x + p.face * 30, cy = p.y - p.h * 0.7;
  G.roarCd = ROAR.cd; G.roarT = 0.9; G.shake = 0.35; G.roars++; SFX.roar();
  for (let i = 0; i < 3; i++) G.rings.push({ x: cx, y: cy, r: 10, t: 0.7, delay: i * 0.12 });
  for (const e of L.enemies) {
    if (e.knocked || e.gone || Math.hypot(e.x - p.x, (e.y - e.h / 2) - cy) > ROAR.reach) continue;
    e.awake = true; e.stun = ROAR.stun; if (e.onGround && e.kind !== 'ptero' && e.kind !== 'plant' && !(e.kind === 'snail' && e.shell)) e.vy = -260;
  }
  if (G.boss) bossRoared(cx, cy);
  if (!G.grabTip && L.enemies.some(e => canGrab(e) && e.kind !== 'snail' && Math.abs(e.x - p.x) < ROAR.reach)) { G.grabTip = true; toast(btnText('Schwindlig! Halte {run} und lauf hin: Rex packt es.'), '#ffe08a'); }
  for (const d of L.decor) {
    if (Math.abs(d.x - p.x) > ROAR.reach + 60) continue;
    d.shake = 1;
    if (d.kind === 'tree' && !d.shaken) {
      d.shaken = true;
      for (let i = 0; i < TREE_AMBER; i++) L.items.push(newItem('amber', d.x + 14 + (i - 1) * 26, d.y - 160, { w: 24, h: 24, vx: (i - 1) * 60, vy: -200 - i * 40 }));
    }
  }
  return true;
}
function updateRoar(dt) {
  G.roarCd = Math.max(0, G.roarCd - dt); G.roarT = Math.max(0, G.roarT - dt); G.shake = Math.max(0, G.shake - dt);
  for (const r of G.rings) { if (r.delay > 0) { r.delay -= dt; continue; } r.t -= dt; r.r += dt * 520; }
  G.rings = G.rings.filter(r => r.t > 0);
  for (const d of G.L.decor) if (d.shake) d.shake = Math.max(0, d.shake - dt * 1.5);
}
