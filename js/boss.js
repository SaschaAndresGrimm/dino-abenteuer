'use strict';
// Boss fights: Frost-Raptor Zack in the fern fortress. The arena lies between the boss gates (D): the entry gate shuts
// when Rex walks in, the exit gate opens when the boss is beaten and the Glutstein is picked up.
// =====================================================================
// Boss: Frost-Raptor Zack
// =====================================================================
// Every attack is announced first (bossTele: red glow, '!' and SFX.warn). Phase = hits taken (0, 1, 2):
// phase 0 charges, phase 1 adds a leap at Rex, phase 2 also drops icicles after each crash (each marked by a shadow first).
// Stomping his head is the only way to hurt him; the roar and fireballs only make him dizzy.
const ZACK = {
  w: 96, h: 108, scale: 0.88, hp: 3, // bigger than Glut-Rex, still low enough to jump over
  walk: 230,                    // px/s walking back home between attacks
  idle: [1.5, 1.1, 0.9],        // s at home before the next attack, per phase
  tele: 0.8,                    // s wind-up before every attack
  charge: [420, 500, 570],      // px/s charge speed per phase
  dizzy: [2.6, 2.2, 2.0],       // s dizzy after crashing into a wall
  leapVy: 860, grav: 2400,      // the leap (phase 1+)
  hurt: 0.9,                    // s knocked back after a stomp
  stomp: 20,                    // px: feet above his head last step = a stomp
  fireDizzy: 1.4, fireCd: 3,    // a fireball makes him dizzy, at most once every fireCd s
  roarDizzy: 2,
  ice: { n: 3, warn: 0.9, vy: 700, slots: 6, w: 26, h: 54 }, // phase 2 icicles: n of `slots` arena slots, one of them over Rex
};
function newBoss(kind, L) {
  const s = L.bossSpot || { x: L.pw - 6 * TILE, y: L.ph - 3 * TILE };
  const entry = L.gates.filter(g => g.entry), exit = L.gates.filter(g => !g.entry);
  const ax0 = entry.length ? (Math.max(...entry.map(g => g.tx)) + 1) * TILE : 0, ax1 = exit.length ? Math.min(...exit.map(g => g.tx)) * TILE : L.pw;
  return { kind, x: s.x, y: s.y, home: s.x, w: ZACK.w, h: ZACK.h, vx: 0, vy: 0, dir: -1, onGround: true, hp: ZACK.hp, state: 'wait', t: 0, tele: 0, next: 'charge', n: 0,
    inv: 0, fireCd: 0, ph: 0, ax0, ax1, leapX: 0, icicles: [], dead: false, glut: false };
}
const bossPhase = b => ZACK.hp - b.hp; // 0, 1, 2
function bossTele(b, next) { b.state = 'tele'; b.t = ZACK.tele; b.tele = ZACK.tele; b.next = next; b.dir = Math.sign(G.p.x - b.x) || b.dir; SFX.warn(); }
function setGates(L, entry, shut) { for (const g of L.gates) if (g.entry === entry) { L.grid[g.ty][g.tx] = shut ? 'D' : ' '; g.anim = 1; } }
function startBossFight(b) {
  const L = G.L; setGates(L, true, true); SFX.gate(); SFX.bossStart();
  b.state = 'intro'; b.t = 1.4; b.dir = -1; G.shake = 0.5;
  G.bossBanner = { t: 2.2, text: 'Frost-Raptor Zack!' };
}
function updateBoss(dt) {
  const b = G.boss, L = G.L, p = G.p; if (!b || G.area !== 0) return;
  for (const g of L.gates) if (g.anim) g.anim = Math.max(0, g.anim - dt * 3);
  if (G.bossBanner) { G.bossBanner.t -= dt; if (G.bossBanner.t <= 0) G.bossBanner = null; }
  b.inv = Math.max(0, b.inv - dt); b.fireCd = Math.max(0, b.fireCd - dt); b.tele = Math.max(0, b.tele - dt);
  updateIcicles(b, dt);
  if (b.state === 'wait') { if (p.x > b.ax0 + TILE * 1.5 && G.fallT <= 0) startBossFight(b); b.ph += dt * 0.5; return; }
  if (b.state === 'gone') return;
  const ph = bossPhase(b);
  b.t -= dt;
  if (b.state === 'intro') { b.vx = 0; if (b.t <= 0) { b.state = 'idle'; b.t = ZACK.idle[0]; } }
  else if (b.state === 'idle') { // walk back home, then wait and attack
    const d = b.home - b.x;
    if (Math.abs(d) > 8) { b.vx = Math.sign(d) * ZACK.walk; b.dir = Math.sign(d); b.t = Math.max(b.t, 0.3); }
    else { b.vx = 0; b.dir = Math.sign(p.x - b.x) || b.dir; if (b.t <= 0) { b.n++; bossTele(b, ph >= 1 && b.n % 2 === 0 ? 'leap' : 'charge'); } }
  } else if (b.state === 'tele') {
    b.vx = 0;
    if (b.t <= 0) {
      if (b.next === 'charge') { b.state = 'charge'; b.dir = Math.sign(p.x - b.x) || b.dir; }
      else { // leap: land where Rex stands now (his shadow marks the spot)
        b.state = 'leap'; b.leapX = clamp(p.x, b.ax0 + b.w, b.ax1 - b.w);
        const air = 2 * ZACK.leapVy / ZACK.grav; b.vy = -ZACK.leapVy; b.vx = (b.leapX - b.x) / air; b.onGround = false; b.dir = Math.sign(b.vx) || b.dir; SFX.jump(true);
      }
    }
  } else if (b.state === 'charge') {
    b.vx = b.dir * ZACK.charge[ph];
    if (Math.random() < 0.5) dust(b.x - b.dir * 30, b.y, 1);
  } else if (b.state === 'land') { b.vx = 0; if (b.t <= 0) { b.state = 'idle'; b.t = ZACK.idle[ph]; } }
  else if (b.state === 'dizzy') { b.vx = 0; if (b.t <= 0) { b.state = 'idle'; b.t = ZACK.idle[ph]; } }
  else if (b.state === 'hurt') { b.vx = approach(b.vx, 0, 900 * dt); if (b.t <= 0) { b.state = 'idle'; b.t = ZACK.idle[ph]; } }
  else if (b.state === 'ko') { b.vx = 0; if (b.t <= 0) bossDefeated(b); }

  b.vy = Math.min(b.vy + ZACK.grav * dt, 1200);
  const wasAir = !b.onGround, hit = moveBody(L, b, dt, true); // he ignores bridges
  b.onGround = hit.ground;
  if (b.state === 'charge' && hit.wall) { // crash: dizzy (phase 2: icicles fall)
    b.state = 'dizzy'; b.t = ZACK.dizzy[ph]; b.vx = 0; G.shake = 0.6; SFX.crash(); dust(b.x + b.dir * 40, b.y - 40, 14);
    if (ph >= 2) dropIcicles(b);
  }
  if (b.state === 'leap' && wasAir && hit.ground) { b.state = 'land'; b.t = 0.45; G.shake = 0.45; SFX.pound(); dust(b.x, b.y, 14); }
  b.ph += (Math.abs(b.vx) * 0.05 + 1) * dt;
  bossShots(b);
  bossTouch(b);
}
function dizzyBoss(b, t) { if (['idle', 'tele', 'charge', 'land'].includes(b.state)) { b.state = 'dizzy'; b.t = t; b.vx = 0; return true; } return false; }
function bossShots(b) { // fireballs make him dizzy (not more), at most once every fireCd s
  for (const s of G.shots) {
    if (s.t <= 0 || !overlap({ x: s.x - s.w / 2, y: s.y - s.h, w: s.w, h: s.h }, bossBox(b))) continue;
    s.t = 0; if (b.fireCd <= 0 && dizzyBoss(b, ZACK.fireDizzy)) { b.fireCd = ZACK.fireCd; SFX.oof(); }
  }
}
function bossRoared(cx, cy) { // called by roar(): in reach = dizzy
  const b = G.boss; if (!b || G.area !== 0 || Math.hypot(b.x - G.p.x, (b.y - b.h / 2) - cy) > ROAR.reach + 40) return;
  dizzyBoss(b, ZACK.roarDizzy);
}
const bossBox = b => ({ x: b.x - b.w / 2, y: b.y - b.h, w: b.w, h: b.h });
function bossTouch(b) {
  const p = G.p;
  if (G.fallT > 0 || G.done || ['ko', 'gone', 'wait', 'intro'].includes(b.state)) return;
  if (!overlap({ x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h }, bossBox(b))) return;
  if (p.vy > 0 && p.py <= b.y - b.h + ZACK.stomp) { // stomp on the head
    p.y = b.y - b.h; p.vy = -(G.inp.jump ? STOMP_BOUNCE_HELD : STOMP_BOUNCE) - 80; p.jumping = G.inp.jump; p.onGround = false; p.pound = null; p.airJumps = 0;
    if (b.inv > 0) return;
    b.hp--; b.inv = ZACK.hurt + 0.3; SFX.bossHit(); G.shake = 0.4; G.freeze = 0.06;
    burst(b.x, b.y - b.h, 14, ['#fff', '#cfeaff', '#8fd3ff', '#ffe08a'], 260, 500, 7, 0.6);
    b.icicles.forEach(ic => { if (ic.state === 'warn') ic.state = 'gone'; });
    if (b.hp <= 0) { b.state = 'ko'; b.t = 1.6; b.vy = -500; pop(b.x, b.y - b.h - 30, 'Geschafft!'); }
    else { if (b.hp === ZACK.hp - 1) arenaChange(G.L); b.state = 'hurt'; b.t = ZACK.hurt; b.vx = Math.sign(b.x - p.x || 1) * 260; pop(b.x, b.y - b.h - 30, b.hp === 1 ? 'Noch einmal!' : 'Autsch!'); }
    return;
  }
  if (b.state === 'dizzy' || b.state === 'hurt') return; // a dizzy boss is harmless
  hurt(b.x);
}
function arenaChange(L) { // phase 2: bridges appear (e in the map) so Rex can get out of the way of the leap
  for (const a of L.appear) { L.grid[a.ty][a.tx] = '='; burst(a.tx * TILE + 24, a.ty * TILE + 8, 6, ['#e0a660', '#fff3c0'], 160, 300, 5, 0.5); }
  if (L.appear.length) SFX.sprout();
}
function bossDefeated(b) { // he tumbles away; the Glutstein drops; the exit gate opens
  b.state = 'gone'; b.dead = true; SFX.gate(); setGates(G.L, false, false);
  burst(b.x, b.y - b.h / 2, 30, ['#fff', '#cfeaff', '#8fd3ff'], 360, 400, 8, 1.2);
  G.L.items.push(newItem('glut', b.x, b.y - 150, { vy: -200, w: 36, h: 40 }));
  toast('Der Glutstein!', '#ffb02e');
}
function bossRespawn() { // out of hearts: back before the arena; Zack keeps the hits he took, the entry gate opens again
  const b = G.boss; if (!b || b.dead) return;
  Object.assign(b, { x: b.home, vx: 0, vy: 0, state: 'wait', t: 0, tele: 0, icicles: [], onGround: true, dir: -1 });
  setGates(G.L, true, false); G.bossBanner = null;
}
// ---------- icicles (phase 2) ----------
function arenaCeiling(x, yFloor) { let ty = Math.floor((yFloor - 1) / TILE) - 1; while (ty > 0 && !isSolid(G.L, Math.floor(x / TILE), ty)) ty--; return (ty + 1) * TILE; }
function dropIcicles(b) {
  const I = ZACK.ice, span = b.ax1 - b.ax0, slotW = span / I.slots, rexSlot = clamp(Math.floor((G.p.x - b.ax0) / slotW), 0, I.slots - 1);
  const slots = [rexSlot]; let k = 0;
  while (slots.length < I.n && k < 40) { const s = Math.floor(hash(b.n * 7.3 + k * 3.1 + b.hp) * I.slots); k++; if (slots.every(o => Math.abs(o - s) >= 2)) slots.push(s); } // gaps between icicles: there is always a safe spot
  for (const s of slots) { const x = b.ax0 + (s + 0.5) * slotW; b.icicles.push({ x, y: arenaCeiling(x, b.y), floor: b.y, state: 'warn', t: I.warn + slots.indexOf(s) * 0.15 }); }
  SFX.icicle();
}
function updateIcicles(b, dt) {
  const I = ZACK.ice, p = G.p;
  for (const ic of b.icicles) {
    if (ic.state === 'warn') { ic.t -= dt; if (ic.t <= 0) { ic.state = 'fall'; ic.vy = 0; } }
    else if (ic.state === 'fall') {
      ic.vy = Math.min(ic.vy + 2600 * dt, I.vy * 2); ic.y += ic.vy * dt;
      if (overlap({ x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h }, { x: ic.x - I.w / 2, y: ic.y, w: I.w, h: I.h })) { hurt(ic.x); ic.state = 'gone'; }
      if (ic.y + I.h >= ic.floor) { ic.state = 'gone'; SFX.icicle(); burst(ic.x, ic.floor - 6, 10, ['#e8f6ff', '#bfe6ff', '#fff'], 220, 600, 6, 0.5); }
    }
  }
  b.icicles = b.icicles.filter(ic => ic.state !== 'gone');
}
