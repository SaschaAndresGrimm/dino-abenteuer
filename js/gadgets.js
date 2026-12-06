'use strict';
// Level gadgets: the toolbox from docs/DESIGN.md. Moving platforms (H, V), falling branches (L), bounce ferns (j), switch blocks
// (X with N / n tiles), hidden blocks (Y), walls you can walk through (W), Glutfunken (g, 3 per level), the snowball cannon (s),
// and the set pieces of a level definition: a giant snowball chasing Rex (def.chase) and rising icy water (def.rise).
// =====================================================================
// Tuning
// =====================================================================
const MOVER = { speed: 95, range: 7, h: 18 };          // px/s; tiles it travels at most. H starts at its left end and moves right, V starts at its bottom and moves up; both turn at solid tiles, x markers, the range and their start
const FALLP = { shake: 0.45, grav: 1500, back: 4 };     // falling branch: shakes, then drops; comes back after `back` s
const SPRING = { v: 900, held: 1060, pound: 1180, w: 46, h: 24 }; // bounce fern: take-off speed, with jump held, from a Stampfer
const POT = { h: 20, w: 40 }; // the Farntopf: a bounce fern in a clay pot (the fern sits h higher); Rex carries it like a shell
const springTop = s => s.y - (s.lift || 0) - SPRING.h;
const CANNON = { every: 2.7, reach: 1100, speed: 190 }; // snowball cannon: shot interval, only while Rex is this close, ball speed
const CHASE = { r: 118, speed: 305, lead: 560 };        // giant snowball: radius, px/s (Rex runs 380, walks 230), starts this far behind Rex
const COLLAPSE = { speed: 6.5, lead: 3, shake: 0.4 }; // crumbling ground: wave speed in tiles/s (Rex runs 7.9, walks 4.8), tiles the wave starts behind Rex, s a column shakes before it falls
const RISE = { speed: 46, grace: 1.6, under: 3.5 };      // icy water: px/s, s before it moves, tiles below the checkpoint after a respawn
const SLOPES = { rollDown: 1.8, rollUp: 0.6 };          // snowball speed factor down and up a slope
const SPARKS = 3;                                       // Glutfunken per level

// =====================================================================
// Parsing helpers (called by parseArea)
// =====================================================================
function addPlat(L, kind, tx, ty) { // consecutive H, V or L cells in a row form one platform
  const last = L.plats[L.plats.length - 1], x = tx * TILE, y = ty * TILE;
  if (last && last.kind === kind && last.ty === ty && last.x0 + last.w === x) { last.w += TILE; return; }
  L.plats.push({ kind, ty, x0: x, y0: y, x, y, w: TILE, h: MOVER.h, dx: 0, dy: 0, dir: kind === 'V' ? -1 : 1, state: 'idle', t: 0, vy: 0 });
}

// =====================================================================
// Platforms: movers (H horizontal, V vertical) and falling branches (L)
// =====================================================================
function platBlocked(L, pl, dir) { // the next cell in the direction of travel is solid or a stop marker; a mover never goes past its start
  if (dir < 0 && pl.kind === 'H' && pl.x <= pl.x0) return true;
  if (dir > 0 && pl.kind === 'V' && pl.y >= pl.y0) return true;
  if (pl.kind === 'H') {
    for (const o of L.plats) if (o !== pl && o.kind === 'L' && o.state === 'idle' && Math.abs(o.y - pl.y) < 4 && (dir > 0 ? Math.abs(o.x - (pl.x + pl.w)) < 3 : Math.abs(o.x + o.w - pl.x) < 3)) return true; // stops at a branch
    const tx = Math.floor((dir > 0 ? pl.x + pl.w + 1 : pl.x - 1) / TILE), ty = Math.floor((pl.y + 4) / TILE);
    return isSolid(L, tx, ty) || L.stops.has(tx + ',' + ty);
  }
  const ty = Math.floor((dir < 0 ? pl.y - 1 : pl.y + pl.h + 1) / TILE);
  for (let tx = Math.floor(pl.x / TILE); tx <= Math.floor((pl.x + pl.w - 1) / TILE); tx++) if (isSolid(L, tx, ty) || L.stops.has(tx + ',' + ty)) return true;
  return false;
}
function updatePlats(dt) {
  const L = G.L;
  for (const pl of L.plats) {
    const ox = pl.x, oy = pl.y;
    if (pl.kind === 'H' || pl.kind === 'V') {
      const d = MOVER.speed * dt * pl.dir, far = pl.kind === 'H' ? pl.x + d - pl.x0 : pl.y0 - (pl.y + d);
      if (platBlocked(L, pl, pl.dir) || far > MOVER.range * TILE) { pl.dir = -pl.dir; pl.x = Math.max(pl.x, pl.x0); pl.y = Math.min(pl.y, pl.y0); }
      else if (pl.kind === 'H') pl.x += d; else pl.y += d;
    } else { // falling branch
      if (pl.state === 'shake') { pl.t -= dt; if (pl.t <= 0) { pl.state = 'fall'; pl.vy = 0; SFX.crack(); burst(pl.x + pl.w / 2, pl.y + pl.h / 2, 10, BRANCH.chips, 220, 800, 5, 0.7); } } // snap: splinters
      else if (pl.state === 'fall') { pl.vy = Math.min(pl.vy + FALLP.grav * dt, 900); pl.y += pl.vy * dt; if (pl.y > L.ph + 100) { pl.state = 'gone'; pl.t = FALLP.back; } }
      else if (pl.state === 'gone') { pl.t -= dt; if (pl.t <= 0 && !overlap(boxOf(G.p), { x: pl.x0, y: pl.y0 - 10, w: pl.w, h: pl.h + 10 })) { pl.state = 'idle'; pl.y = pl.y0; pl.grow = 1; } }
      if (pl.grow) pl.grow = Math.max(0, pl.grow - dt * 3);
    }
    pl.dx = pl.x - ox; pl.dy = pl.y - oy;
  }
}
// Rex rides the platform he stood on last step (called before updatePlayer)
function carryPlayer(p, L) {
  const pl = p.plat; if (!pl) return;
  if (!L.plats.includes(pl) || pl.state === 'gone') { p.plat = null; return; }
  if (pl.dx) { const o = { x: p.x, y: p.y, w: p.w, h: p.h, vx: pl.dx / DT, vy: 0 }; moveBody(L, o, DT); p.x = o.x; } // pushed sideways, but never into a wall
  if (pl.dy) p.y += pl.dy;
}
// Landing on a platform from above (one-way, like a bridge). Returns true when Rex now stands on one.
function platLand(L, p) {
  p.plat = null;
  if (p.vy < 0 || p.dropT > 0) return false;
  for (const pl of L.plats) {
    if (pl.state === 'gone' || p.x + p.w / 2 - 6 < pl.x || p.x - p.w / 2 + 6 > pl.x + pl.w) continue;
    const top = pl.y, prev = p.py + Math.min(0, pl.dy) - 1; // a rising lift may come up to meet the feet
    if (prev <= top + 2 + Math.max(0, pl.dy) && p.y >= top - 1) {
      p.y = top; p.vy = 0; p.plat = pl;
      if (pl.kind === 'L' && pl.state === 'idle') { pl.state = 'shake'; pl.t = FALLP.shake; SFX.creak(); burst(pl.x + pl.w / 2, pl.y + pl.h, 6, BRANCH.chips, 90, 700, 4, 0.6); } // bark crumbles off underneath
      return true;
    }
  }
  return false;
}
function resetPlats(L) { for (const pl of L.plats) if (pl.kind === 'L') Object.assign(pl, { state: 'idle', y: pl.y0, vy: 0, t: 0, grow: 0 }); }

// =====================================================================
// Bounce ferns (j)
// =====================================================================
// Called by updatePlayer after the move: falling onto a fern from above bounces Rex up (higher with jump held, higher still from a Stampfer).
function springCheck(L, p, inp) {
  if (p.vy < 0) return false;
  for (const s of L.springs) {
    if (s.carried) continue;
    const top = springTop(s);
    if (Math.abs(p.x - s.x) > SPRING.w / 2 + p.w / 2 - 8 || p.py > top + 6 || p.y < top) continue;
    const pound = p.pound === 'fall';
    p.y = top; p.vy = -(pound ? SPRING.pound : inp.jump ? SPRING.held : SPRING.v); p.boost = true; p.jumping = inp.jump; p.onGround = false; p.pound = null; p.airJumps = 0; p.coyote = 0;
    s.sq = 1; SFX.boing(pound); burst(s.x, top, 6, ['#9fe36a', '#5fc35a', '#fff'], 160, 300, 5, 0.4);
    return true;
  }
  return false;
}
function updateSprings(dt) { for (const s of G.L.springs) s.sq = Math.max(0, (s.sq || 0) - dt * 4); }

// =====================================================================
// Switch blocks (X toggles the red N and blue n blocks), hidden blocks (Y)
// =====================================================================
// A level with def.switchTime has timed switches: a flip to blue starts a clock (it ticks, faster at the end, and the blocks blink),
// then the switch flips back to red by itself. A bridge that was blue is gone again, so the way after a switch becomes a race.
const SWCLOCK = { slow: 0.5, fast: 0.25, hurry: 2, blink: 1.5 }; // s between ticks, faster in the last `hurry` s; blocks blink in the last `blink` s
function flipSwitch(L) {
  if (G.def.switchTime && L.sw) { L.swT = G.def.switchTime; SFX.switch(); return; } // timed and already blue: the clock starts over (a bump never turns it back by hand)
  setSwitch(L, !L.sw);
}
function setSwitch(L, on) {
  L.sw = on; SFX.switch(); G.shake = Math.max(G.shake, 0.15);
  L.swT = on && G.def.switchTime ? G.def.switchTime : 0;
  unstick(L, G.p);
}
function updateSwitchClock(dt) {
  const L = G.L; if (!L.swT) return;
  const before = L.swT; L.swT = Math.max(0, L.swT - dt);
  const step = L.swT < SWCLOCK.hurry ? SWCLOCK.fast : SWCLOCK.slow;
  if (Math.floor(before / step) !== Math.floor(L.swT / step)) SFX.tick(L.swT < SWCLOCK.hurry);
  if (L.swT <= 0) setSwitch(L, false);
}
function resetSwitches() { if (G.def.switchTime) for (const A of G.level.areas) { A.sw = false; A.swT = 0; } } // after a respawn: every timed switch is red again
const swBlink = () => { const L = G && G.L; return !!(L && L.swT > 0 && L.swT < SWCLOCK.blink && Math.floor(T * 10) % 2); };
function unstick(L, p) { // a block that just turned solid around Rex: one step up frees him from a floor, else out to the side (a wall), else up
  if (!bodyInSolid(L, p)) return;
  const x0 = p.x, y0 = p.y;
  p.y = Math.floor((y0 - 1) / TILE) * TILE; if (!bodyInSolid(L, p)) { p.vy = Math.min(p.vy, 0); return; }
  p.y = y0;
  for (let d = 4; d <= 3 * TILE; d += 4) for (const s of [p.face || 1, -(p.face || 1)]) { p.x = x0 + s * d; if (!bodyInSolid(L, p)) { p.vx = 0; return; } }
  p.x = x0;
  for (let i = 0; i < 4 && bodyInSolid(L, p); i++) { p.y = (Math.floor((p.y - 1) / TILE)) * TILE; p.vy = Math.min(p.vy, 0); }
}
function bodyInSolid(L, b) {
  for (let ty = Math.floor((b.y - b.h + 1) / TILE); ty <= Math.floor((b.y - 1) / TILE); ty++)
    for (let tx = Math.floor((b.x - b.w / 2 + 1) / TILE); tx <= Math.floor((b.x + b.w / 2 - 1) / TILE); tx++) if (isSolid(L, tx, ty)) return true;
  return false;
}

// =====================================================================
// Glutfunken (g): three per level, saved when the level is finished
// =====================================================================
function sparkPickups(L, p) {
  const box = { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h };
  for (const s of L.sparks) {
    if (s.got || !overlap(box, { x: s.x - 22, y: s.y - 22, w: 44, h: 44 })) continue;
    s.got = true; G.sparks[s.i] = true; SFX.spark(G.sparks.filter(Boolean).length);
    burst(s.x, s.y, 22, ['#ffb02e', '#ffe08a', '#ff5a2a', '#fff'], 320, 100, 7, 0.9);
    pop(s.x, s.y - 40, `Glutfunke ${G.sparks.filter(Boolean).length}/${SPARKS}`);
  }
}

// =====================================================================
// Snowball cannon (s) and snowballs
// =====================================================================
// The cannon faces left (towards Rex) and fires a rolling snowball every CANNON.every s while Rex is near and in front of it.
// Snowballs roll down slopes and off ledges, burst at walls, knock over other enemies they hit (a tool!), and can be stomped.
function updateCannons(dt) {
  const L = G.L, p = G.p;
  for (const c of L.cannons) {
    c.kick = Math.max(0, (c.kick || 0) - dt * 3);
    if (p.x > c.x + 30 || c.x - p.x > CANNON.reach) { c.t = Math.min(c.t, 1); continue; }
    c.t -= dt;
    if (c.t <= 0) {
      c.t = CANNON.every; c.kick = 1; SFX.puff();
      const e = newEnemy('snowball', c.x - 40, c.y, L.enemies.length + 100); e.awake = true; e.dir = -1; e.vx = -CANNON.speed; e.spawned = true; L.enemies.push(e);
      burst(c.x - 40, c.y - 30, 8, ['#fff', '#e8f6ff'], 140, 100, 6, 0.4);
    }
  }
}
function updateSnowball(e, L, dt) { // called from updateEnemies; returns true when the ball burst
  e.vx = e.dir * ENEMY.snowball.speed * (e.slope * e.dir < 0 ? SLOPES.rollDown : e.slope * e.dir > 0 ? SLOPES.rollUp : 1); // faster downhill, slower uphill
  e.spin = (e.spin || 0) + e.vx * dt / 20;
  e.vy = Math.min(e.vy + ENEMY.snowball.grav * dt, 900);
  const hit = moveBody(L, e, dt); e.onGround = hit.ground;
  if (hit.wall) { burstSnow(e); return true; }
  for (const o of L.enemies) if (o !== e && !o.knocked && !o.gone && o.kind !== 'snowball' && o.kind !== 'ptero' && overlap(boxOf(e), boxOf(o))) { knock(o, e.dir, false); G.amber++; popAmber(o.x, o.y - o.h); } // snowball bowling pays an amber
  if (e.y - e.h > L.ph + 60) e.gone = true;
  return false;
}
const boxOf = e => ({ x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h });
function burstSnow(e) { e.gone = true; SFX.icicle(); burst(e.x, e.y - e.h / 2, 12, ['#ffffff', '#e8f6ff', '#bfe6ff'], 240, 600, 7, 0.6); }
function clearSpawned(L) { L.enemies = L.enemies.filter(e => !e.spawned); for (const c of L.cannons) c.t = 1.2; }

// =====================================================================
// Set pieces: the giant snowball chase (def.chase) and the rising icy water (def.rise)
// =====================================================================
// def.chase = { from, to } in tiles: when Rex passes `from`, a giant snowball rolls in from behind and chases him to `to`,
// where it smashes. Touching it hurts and throws Rex forward. Restarts from the checkpoint after a respawn.
// def.rise = { from, top } in tiles: when Rex passes `from`, icy water rises from the bottom of the level up to row `top`.
// Touching the water = back to the checkpoint (like a pit, no heart).
function newSetPieces(def) {
  return {
    chase: def.chase ? { from: def.chase.from * TILE, to: def.chase.to * TILE, on: false, done: false, x: 0, y: 0, spin: 0 } : null,
    rise: def.rise ? { from: def.rise.from * TILE, top: def.rise.top * TILE, on: false, y: 0, wait: 0, y0: null } : null,
    collapse: def.collapse ? { from: def.collapse.from, to: def.collapse.to, on: false, front: 0, cols: new Map(), saved: [] } : null, // columns (tiles)
  };
}
function groundTop(L, x, yFrom) { let ty = Math.max(0, Math.floor(yFrom / TILE)); while (ty < L.h && !isSolid(L, Math.floor(x / TILE), ty) && !isOneWay(L, Math.floor(x / TILE), ty)) ty++; return ty * TILE; }
function updateSetPieces(dt) {
  const sp = G.set, p = G.p, L = G.L; if (!sp || G.area !== 0) return;
  const c = sp.chase;
  if (c && !c.done) {
    if (!c.on && p.x > c.from && G.fallT <= 0) { c.on = true; c.x = p.x - CHASE.lead; c.y = groundTop(L, c.x, p.y - 200); SFX.rumble(); toast('Lauf!', '#cfeaff'); }
    if (c.on) {
      c.x += CHASE.speed * dt; c.spin += CHASE.speed * dt / CHASE.r;
      const gy = groundTop(L, c.x, c.y - CHASE.r - TILE * 2); c.y += (gy - c.y) * Math.min(1, dt * 6); // rolls over the hills
      G.shake = Math.max(G.shake, 0.12);
      if (Math.random() < 0.4) burst(c.x - CHASE.r * 0.6, c.y - 10, 1, ['#fff', '#e8f6ff'], 120, 400, 6, 0.6);
      for (const e of L.enemies) if (!e.knocked && !e.gone && Math.abs(e.x - c.x) < CHASE.r && e.y > c.y - CHASE.r * 2) knock(e, 1, false);
      const cx = c.x, cy = c.y - CHASE.r;
      if (G.fallT <= 0 && !G.done && Math.hypot(p.x - cx, (p.y - p.h / 2) - cy) < CHASE.r + p.w / 2) { hurt(cx - 200); p.vx = 520; p.vy = -520; }
      if (c.x > c.to) { c.done = true; c.on = false; SFX.crash(); G.shake = 0.6; burst(c.x, c.y - CHASE.r, 40, ['#fff', '#e8f6ff', '#bfe6ff'], 420, 700, 9, 1.2); toast('Geschafft!', '#9fe3a0'); }
    }
  }
  const k = sp.collapse;
  if (k) {
    if (!k.on && p.x > k.from * TILE && p.x < (k.to + 1) * TILE && G.fallT <= 0 && !G.done) { k.on = true; k.front = p.x / TILE - COLLAPSE.lead; SFX.rumble(); toast('Der Boden bricht ein!', '#ffd9a0'); }
    if (k.on) {
      k.front += COLLAPSE.speed * dt; G.shake = Math.max(G.shake, 0.1);
      for (let tx = k.from; tx <= k.to; tx++) if (tx <= k.front && !k.cols.has(tx)) k.cols.set(tx, COLLAPSE.shake);
      for (const [tx, t] of k.cols) {
        if (t === -1) continue;
        if (t - dt > 0) { k.cols.set(tx, t - dt); if (Math.random() < 0.3) burst(tx * TILE + 24, groundTop(L, tx * TILE + 24, 0), 1, ['#cdb68c', '#a8703c'], 80, 200, 5, 0.4); continue; }
        k.cols.set(tx, -1); crumbleColumn(L, k, tx);
      }
    }
  }
  const r = sp.rise;
  if (r) {
    if (r.y0 === null) r.y0 = r.y = L.ph + 20;
    if (!r.on && p.x > r.from && G.fallT <= 0) { r.on = true; r.wait = RISE.grace; SFX.rumble(); toast('Das Eiswasser steigt!', '#cfeaff'); }
    if (r.on) {
      if (r.wait > 0) r.wait -= dt; else r.y = Math.max(r.top, r.y - RISE.speed * dt);
      if (G.fallT <= 0 && !G.done && p.y - 12 > r.y) { fellOut(); SFX.splash(); burst(p.x, r.y, 16, ['#e8f6ff', '#9fd8ff', '#fff'], 260, 600, 7, 0.7); }
    }
  }
}
function crumbleColumn(L, k, tx) { // the whole column of ground falls away (the tiles are kept so a respawn can put them back)
  SFX.crumble(); let first = true;
  for (let ty = 0; ty < L.h; ty++) {
    if (L.grid[ty][tx] !== '#') continue;
    k.saved.push({ tx, ty, c: '#' }); L.grid[ty][tx] = ' ';
    for (let i = 0; i < 2; i++) parts.push({ x: tx * TILE + 12 + i * 24, y: ty * TILE + 24, vx: (i ? 1 : -1) * 40, vy: -60 - Math.random() * 120, g: 1800, s: 12, life: 1.2, max: 1.2, c: first ? '#6cc34f' : i ? '#a8703c' : '#8a5a2e' });
    first = false;
  }
}
function collapseShake(tx) { // the horizontal wobble of a column that is about to fall (drawTiles)
  const k = G.set && G.set.collapse; if (!k || !k.on) return 0;
  const t = k.cols.get(tx); return t > 0 ? Math.sin(T * 70 + tx) * 2.6 * (1 - t / COLLAPSE.shake * 0.4) : 0;
}
function resetSetPieces() { // after a respawn: the chase starts again when Rex passes `from`; the water drops below the checkpoint
  const sp = G.set; if (!sp) return;
  if (sp.collapse) { for (const q of sp.collapse.saved) G.level.areas[0].grid[q.ty][q.tx] = q.c; Object.assign(sp.collapse, { on: false, front: 0, saved: [], cols: new Map() }); }
  if (sp.chase && !sp.chase.done) { sp.chase.on = false; if (G.cp.x > sp.chase.from) sp.chase.from = G.cp.x + TILE; }
  if (sp.rise && sp.rise.on) { sp.rise.y = Math.max(sp.rise.y, Math.min(sp.rise.y0, G.cp.y + RISE.under * TILE)); sp.rise.wait = RISE.grace + 0.6; }
}

// =====================================================================
// Drawing
// =====================================================================
function drawPlats(L, cam) {
  for (const pl of L.plats) {
    if (pl.state === 'gone') continue;
    let x = pl.x - cam.x, y = pl.y - cam.y; if (x > W + 60 || x + pl.w < -60) continue;
    if (pl.state === 'shake') x += Math.sin(T * 70) * 2.5;
    ctx.save(); if (pl.grow) { ctx.globalAlpha = 1 - pl.grow; }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (pl.kind !== 'L') { // a mossy plank hanging from two vines out of the canopy
      for (const vx of [x + 12, x + pl.w - 12]) { ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(vx, y); ctx.lineTo(vx, y - 600); ctx.stroke(); ctx.strokeStyle = '#4f9a3c'; ctx.lineWidth = 2.5; ctx.stroke(); for (let k = 1; k < 6; k++) ell(vx + (k % 2 ? 4 : -4), y - k * 42, 5, 2.5, k % 2 ? 0.5 : -0.5, '#5fc35a'); }
      rr(x, y, pl.w, pl.h, 6); ctx.fillStyle = vgrad(y, y + pl.h, '#c98a4c', '#9a6232'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      ctx.strokeStyle = 'rgba(70,40,15,.45)'; ctx.lineWidth = 1.5; for (let k = 24; k < pl.w; k += 24) { ctx.beginPath(); ctx.moveTo(x + k, y + 3); ctx.lineTo(x + k, y + pl.h - 3); ctx.stroke(); }
      for (let k = 6; k < pl.w - 6; k += 14) ell(x + k + 4, y + 1, 7, 3.5, 0, k % 28 ? '#5fc35a' : '#4aa848');
      const ax = x + pl.w / 2, ay = y + pl.h + 10, sx = pl.kind === 'H' ? 1 : 0; // a small arrow shows the way it moves
      ctx.save(); ctx.globalAlpha *= 0.55; ctx.translate(ax, ay); ctx.rotate(pl.kind === 'H' ? (pl.dir > 0 ? 0 : Math.PI) : (pl.dir > 0 ? Math.PI / 2 : -Math.PI / 2)); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -6); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fillStyle = '#fff3c0'; ctx.fill(); ctx.restore(); void sx;
    } else drawBranch(pl, x, y);
    ctx.restore();
  }
}
// L: a dead, grey-brown branch with snapped pale ends, peeling bark and a crack in the middle, so it reads as "this will break"
// next to the warm, mossy movers. Stood on, it sags at the crack (the crack opens underneath); then it snaps and the halves tumble apart.
const BRANCH = { sag: 0.07, spread: 0.0025, tumble: 260, chips: ['#a08a70', '#64513f', '#e8d4ad'] }; // rad the halves bend while shaking; spread per px fallen; px of fall for the full tumble; bark chip colours
function drawBranch(pl, x, y) {
  const w = pl.w, h = pl.h, mid = x + w / 2, fell = Math.max(0, pl.y - pl.y0);
  const s = pl.state === 'shake' ? 1 - pl.t / FALLP.shake : pl.state === 'fall' ? 1 : 0;
  const bend = BRANCH.sag * s + (pl.state === 'fall' ? Math.min(0.9, fell / BRANCH.tumble) : 0);
  for (const side of [-1, 1]) { // two halves hinge at the top of the crack
    ctx.save(); ctx.translate(mid + side * fell * BRANCH.spread * 40, y); ctx.rotate(-side * bend); ctx.translate(-mid, -y);
    ctx.beginPath(); ctx.rect(side < 0 ? x - 30 : mid, y - 40, w / 2 + 30, h + 60); ctx.clip();
    branchLog(x, y, w, h, pl.x0, s);
    ctx.restore();
  }
}
function branchLog(x, y, w, h, seed, s) {
  const mid = x + w / 2, r = k => hash(seed * 0.37 + k * 7.1);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // a twig with two dry leaves sticks up near one end
  const tx = x + w * (r(1) < 0.5 ? 0.22 : 0.74), lean = r(2) < 0.5 ? -1 : 1;
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(tx, y + 3); ctx.quadraticCurveTo(tx + lean * 4, y - 8, tx + lean * 12, y - 14); ctx.stroke();
  ctx.strokeStyle = '#8a7258'; ctx.lineWidth = 2.5; ctx.stroke();
  for (const [dx, dy, a] of [[lean * 12, -14, lean * 0.9], [lean * 5, -8, -lean * 0.6]]) { ctx.save(); ctx.translate(tx + dx, y + dy); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(lean * 5, 0, 6, 3, 0, 0, Math.PI * 2); ctx.fillStyle = '#b8823e'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
  // the log: knobbly top, ragged snapped ends
  ctx.beginPath(); ctx.moveTo(x + 5, y + 1);
  for (let k = 1; k < 6; k++) ctx.lineTo(x + 5 + (w - 10) * k / 6, y + (k % 2 ? -1.5 : 1));
  ctx.lineTo(x + w - 5, y + 1); ctx.lineTo(x + w + 1, y + h * 0.3); ctx.lineTo(x + w - 3, y + h * 0.5); ctx.lineTo(x + w + 2, y + h * 0.75); ctx.lineTo(x + w - 5, y + h);
  ctx.lineTo(x + 5, y + h); ctx.lineTo(x - 2, y + h * 0.7); ctx.lineTo(x + 2, y + h * 0.45); ctx.lineTo(x - 1, y + h * 0.2); ctx.closePath();
  ctx.fillStyle = vgrad(y, y + h, '#a08a70', '#64513f'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  // peeling bark: broken grain lines and a few knots
  ctx.strokeStyle = 'rgba(40,25,10,.5)'; ctx.lineWidth = 1.6;
  for (const gy of [6, 12]) for (let gx = x + 8; gx < x + w - 14; gx += 22) { const l = 8 + r(gx + gy) * 10; ctx.beginPath(); ctx.moveTo(gx + r(gx) * 6, y + gy); ctx.lineTo(gx + l, y + gy + (r(gx * 3) - 0.5) * 2); ctx.stroke(); }
  for (let kx = x + 30; kx < x + w - 20; kx += 46) { if (Math.abs(kx - mid) < 14) continue; ell(kx, y + h * 0.5, 4, 2.6, 0, '#5a4636'); ell(kx - 1, y + h * 0.5 - 1, 1.8, 1.1, 0, '#b8a283'); }
  ell(x + 8, y + 4, 5, 2, 0, 'rgba(255,240,215,.25)'); // a little light on the top
  // pale snapped wood at both ends
  for (const ex of [x + 3, x + w - 3]) { ell(ex, y + h * 0.5, 3.2, h * 0.32, 0, '#e8d4ad'); ctx.strokeStyle = 'rgba(120,80,40,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(ex, y + h * 0.5, 1.4, h * 0.16, 0, 0, Math.PI * 2); ctx.stroke(); }
  // the crack in the middle: a dark zigzag from below that opens while the branch sags
  const gap = 1.5 + s * 3;
  ctx.beginPath(); ctx.moveTo(mid - gap, y + h + 1); ctx.lineTo(mid - 3, y + h * 0.55); ctx.lineTo(mid + 2, y + h * 0.35); ctx.lineTo(mid - 1, y + 3 - s * 3);
  ctx.lineTo(mid + 3, y + h * 0.35); ctx.lineTo(mid, y + h * 0.55); ctx.lineTo(mid + 2 + gap, y + h + 1); ctx.closePath();
  ctx.fillStyle = '#2a1a0e'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = '#e8d4ad'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(mid - 5, y + h * 0.6); ctx.lineTo(mid - 9, y + h * 0.75); ctx.moveTo(mid + 5, y + h * 0.4); ctx.lineTo(mid + 9, y + h * 0.3); ctx.stroke(); // splinters
}
// Feuerschale: a stone bowl on a post with a flame; it burns brighter for a moment after Rex lights up
function drawBowls(L, cam) {
  for (const b of L.bowls) {
    const x = b.x - cam.x, y = b.y - cam.y; if (x < -60 || x > W + 60) continue;
    const k = b.lit || 0, f = 1 + 0.12 * Math.sin(T * 14 + b.x) + k * 0.5;
    glow(x, y - 54, 70 * f, '255,140,50', 0.5 + k * 0.3);
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x - 5, y - 30); ctx.lineTo(x + 5, y - 30); ctx.lineTo(x + 7, y); ctx.closePath(); ctx.fillStyle = vgrad(y - 30, y, '#b8b2a6', '#7e786c'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); // post
    ctx.beginPath(); ctx.moveTo(x - 22, y - 38); ctx.quadraticCurveTo(x - 20, y - 22, x, y - 22); ctx.quadraticCurveTo(x + 20, y - 22, x + 22, y - 38); ctx.closePath(); ctx.fillStyle = vgrad(y - 40, y - 20, '#cfc9bc', '#8a8478'); ctx.fill(); ctx.stroke(); // bowl
    for (const [dx, h, c] of [[-8, 26, '#ff7a2a'], [8, 22, '#ff7a2a'], [0, 38, '#ffb02e']]) { // flames
      const w = Math.sin(T * 11 + dx + b.x) * 3;
      ctx.beginPath(); ctx.moveTo(x + dx - 9, y - 38); ctx.quadraticCurveTo(x + dx - 7 + w, y - 38 - h * 0.6 * f, x + dx + w, y - 38 - h * f); ctx.quadraticCurveTo(x + dx + 7 + w, y - 38 - h * 0.5 * f, x + dx + 9, y - 38); ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(x - 4, y - 38); ctx.quadraticCurveTo(x, y - 52 * f, x + 4, y - 38); ctx.closePath(); ctx.fillStyle = '#fff3b0'; ctx.fill();
  }
}
function drawSprings(L, cam) { for (const s of L.springs) if (!s.carried) drawSpring(s, cam); }
function drawSpring(s, cam) { // bounce fern: a koru (unfurling fern frond) under a broad leaf pad; a Farntopf stands in a clay pot
  {
    let x = s.x - cam.x, y = s.y - cam.y; if (x < -60 || x > W + 60) return;
    if (s.pot) { // terracotta pot with a rim and a little shine
      const ph = POT.h, tw = POT.w / 2, bw = POT.w / 2 - 6;
      ctx.beginPath(); ctx.moveTo(x - bw, y); ctx.lineTo(x - tw, y - ph); ctx.lineTo(x + tw, y - ph); ctx.lineTo(x + bw, y); ctx.closePath();
      ctx.fillStyle = vgrad(y - ph, y, '#d9784a', '#a24d2a'); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      rr(x - tw - 3, y - ph - 6, POT.w + 6, 9, 4); ctx.fillStyle = '#e88d5c'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x - tw + 6, y - ph + 5, 4, ph - 9);
      y -= s.lift;
    }
    const q = s.sq || 0, h = SPRING.h * (1 - 0.45 * Math.sin(q * Math.PI)), top = y - h;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, top + 4); ctx.stroke(); ctx.strokeStyle = '#3f9e48'; ctx.lineWidth = 5; ctx.stroke();
    for (const sd of [-1, 1]) { // the koru spirals at the sides
      ctx.beginPath(); for (let a = 0; a < 9; a += 0.3) { const r = 11 - a * 1.1; ctx.lineTo(x + sd * (16 + Math.cos(a) * r), y - h * 0.45 + Math.sin(a) * r * 0.9); }
      ctx.strokeStyle = INK; ctx.lineWidth = 5.5; ctx.stroke(); ctx.strokeStyle = '#7fd35a'; ctx.lineWidth = 2.8; ctx.stroke();
    }
    ell(x, top + 2, SPRING.w / 2 + 2, 8, 0, INK); ell(x, top + 1, SPRING.w / 2, 6, 0, '#7fd35a'); ell(x - 6, top - 1, 10, 2.5, 0, 'rgba(255,255,255,.5)');
    ctx.restore();
  }
}
function drawSparks(L, cam) { // Glutfunken: a big glowing ember star
  for (const s of L.sparks) {
    if (s.got) continue;
    const x = s.x - cam.x, y = s.y - cam.y + Math.sin(T * 2.6 + s.i) * 4; if (x < -60 || x > W + 60) continue;
    drawGlutfunke(x, y, 1, T);
  }
}
function drawGlutfunke(x, y, s = 1, t = 0, dim = false) {
  if (!dim) glow(x, y, 54 * s, '255,150,50', 0.55 + 0.12 * Math.sin(t * 5));
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.sin(t * 1.5) * 0.15);
  ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 9 : 21; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
  ctx.fillStyle = dim ? 'rgba(255,255,255,.18)' : vgrad(-21, 21, '#fff3b0', '#ffb02e', '#e0501a'); ctx.fill(); ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = dim ? 'rgba(255,255,255,.4)' : INK; ctx.stroke();
  if (!dim) { circle(0, 0, 5, '#fff8d8'); circle(-5, -7, 2.4, 'rgba(255,255,255,.8)'); }
  ctx.restore();
}
function drawCannons(L, cam) { // Frostzahn's snow cannon: an ice barrel on a stone base, pointing left
  for (const c of L.cannons) {
    const x = c.x - cam.x, y = c.y - cam.y; if (x < -80 || x > W + 80) continue;
    const k = c.kick || 0;
    ctx.save(); ctx.lineJoin = 'round';
    rr(x - 22, y - 26, 44, 26, 6); ctx.fillStyle = vgrad(y - 26, y, '#a19c90', '#767165'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.translate(x + k * 6, y - 34); ctx.rotate(-0.15);
    rr(-40, -14, 56, 28, 12); ctx.fillStyle = vgrad(-14, 14, '#e8f6ff', '#8fc8e8', '#5f9ac0'); ctx.fill(); ctx.stroke();
    ell(-40, 0, 6, 13, 0, INK); ell(-40, 0, 4, 10, 0, '#2a4a66');
    for (const [sx, l] of [[-28, 10], [-12, 13], [4, 9]]) { ctx.beginPath(); ctx.moveTo(sx - 4, 14); ctx.lineTo(sx, 14 + l); ctx.lineTo(sx + 4, 14); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.restore();
  }
}
function drawSnowball(x, y, r, spin) {
  ell(x, y + 2, r * 0.9, 4, 0, 'rgba(0,0,0,.2)');
  ctx.save(); ctx.translate(x, y - r); ctx.rotate(spin);
  circle(0, 0, r + 2.5, INK); ctx.fillStyle = vgrad(-r, r, '#ffffff', '#d8eefa', '#9fc8e0'); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  for (const [a, d, q] of [[0.5, 0.5, 3], [2.4, 0.6, 2.5], [4.1, 0.4, 3.5]]) circle(Math.cos(a) * r * d, Math.sin(a) * r * d, q * r / 20, 'rgba(120,170,210,.55)');
  ctx.restore();
}
// The giant snowball of a chase: it has to read as a heavy, rolling threat. Light and shadow stay fixed (a sphere), the lumpy edge,
// packed clumps, stones and branches turn with it, snow sprays up where it touches the ground and speed arcs trail behind it.
function drawGiantSnowball(x, y, r, spin) {
  const cy = y - r;
  ell(x, y + 3, r * 1.05, 10, 0, 'rgba(20,40,70,.32)');
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { // speed arcs behind it (it rolls to the right)
    const a0 = Math.PI * (0.62 + i * 0.13), k = (T * 3 + i * 0.33) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${0.75 * (1 - k)})`; ctx.lineWidth = 6 - i * 1.5;
    ctx.beginPath(); ctx.arc(x - 18 - k * 30, cy, r + 14 + i * 10, a0, a0 + 0.5); ctx.stroke();
  }
  ctx.save(); ctx.translate(x, cy);
  const bumpy = () => { ctx.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2, rr2 = r + Math.sin(a * 5 + 1.3) * 3.5 + Math.sin(a * 9) * 2; const q = a + spin; i ? ctx.lineTo(Math.cos(q) * rr2, Math.sin(q) * rr2) : ctx.moveTo(Math.cos(q) * rr2, Math.sin(q) * rr2); } ctx.closePath(); };
  // branches poke out behind the body
  for (const a of [0.3, 2.2, 4]) { const q = a + spin, x0 = Math.cos(q) * r * 0.6, y0 = Math.sin(q) * r * 0.6, x1 = Math.cos(q) * (r + 26), y1 = Math.sin(q) * (r + 26);
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = '#7a5130'; ctx.lineWidth = 4.5; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 5; const tx = Math.cos(q) * (r + 14), ty = Math.sin(q) * (r + 14), q2 = q + 0.7; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + Math.cos(q2) * 12, ty + Math.sin(q2) * 12); ctx.stroke(); ctx.strokeStyle = '#7a5130'; ctx.lineWidth = 2.5; ctx.stroke(); }
  bumpy(); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#e3f2fc'); g.addColorStop(0.85, '#a9cde6'); g.addColorStop(1, '#7fa9c9');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); bumpy(); ctx.clip(); ctx.rotate(spin); // texture that turns with the ball
  for (let i = 0; i < 9; i++) { const a = i * 2.39, d = r * (0.25 + (i % 3) * 0.24), cx = Math.cos(a) * d, cy2 = Math.sin(a) * d, cr = r * (0.16 + (i % 2) * 0.06);
    ctx.strokeStyle = 'rgba(90,140,185,.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy2, cr, a, a + 2.4); ctx.stroke(); } // packed clumps
  for (const [a, d, sr] of [[1.1, 0.55, 9], [3.3, 0.7, 7], [5.2, 0.35, 8]]) { const sx = Math.cos(a) * r * d, sy = Math.sin(a) * r * d; ell(sx, sy, sr + 2, sr * 0.8 + 2, a, INK); ell(sx, sy, sr, sr * 0.8, a, '#8c8a86'); ell(sx - 2, sy - 2, sr * 0.4, sr * 0.25, a, '#c4c2bc'); } // stones rolled up
  ctx.rotate(-spin); ctx.fillStyle = 'rgba(30,70,120,.18)'; ctx.beginPath(); ctx.arc(0, 0, r + 8, -0.2, Math.PI * 0.8); ctx.arc(-r * 0.12, -r * 0.18, r * 0.92, Math.PI * 0.8, -0.2, true); ctx.fill(); // core shadow, lower right (inside the clip, fixed)
  ctx.restore();
  ell(-r * 0.4, -r * 0.45, r * 0.2, r * 0.1, -0.6, 'rgba(255,255,255,.8)'); // shine
  ctx.restore();
  for (let i = 0; i < 7; i++) { // snow spray at the ground, mostly in front
    const k = (T * 2.6 + i * 0.37) % 1, sx = x + (i % 2 ? 1 : -0.6) * (r * 0.5 + k * 60), sy = y - 6 - Math.sin(k * Math.PI) * (26 + (i % 3) * 14);
    circle(sx, sy, (11 - k * 7) * (1 + (i % 3) * 0.2), `rgba(255,255,255,${0.95 * (1 - k)})`);
  }
}
function drawSetPieces(cam, front) {
  const sp = G.set; if (!sp || G.area !== 0) return;
  const c = sp.chase;
  if (!front && c && c.on) {
    const x = c.x - cam.x, y = c.y - cam.y, r = CHASE.r;
    drawGiantSnowball(x, y, r, c.spin);
  }
  const r = sp.rise;
  if (front && r && r.y0 !== null && r.y < G.L.ph + 10) {
    const y = r.y - cam.y; if (y < H) {
      ctx.save(); ctx.globalAlpha = 0.82;
      ctx.fillStyle = vgrad(y, H, '#bfe8ff', '#5fa8d8', '#2a5f8a'); ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, y);
      for (let x = 0; x <= W; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.04 + T * 3) * 4); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.04 + T * 3) * 4); ctx.stroke();
      for (let i = 0; i < 6; i++) { const fx = ((i * 197 + T * 20) % (W + 80)) - 40; rr(fx, y - 4 + Math.sin(T * 2 + i) * 3, 46, 10, 4); ctx.fillStyle = '#f4fbff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1d3a52'; ctx.stroke(); } // ice floes
      ctx.restore();
    }
  }
}
// Hidden blocks give a faint glint now and then (a secret is hinted, never pure luck); fake walls fade when Rex is close.
function drawHints(L, cam) {
  for (const h of L.hidden) {
    if (L.grid[h.ty][h.tx] !== 'Y') continue;
    const ph = (T * 0.8 + h.tx * 0.37) % 4; if (ph > 0.5) continue;
    ctx.save(); ctx.globalAlpha = Math.sin(ph / 0.5 * Math.PI) * 0.7; drawStar(h.tx * TILE + 24 - cam.x, h.ty * TILE + 24 - cam.y, 7, '#fff'); ctx.restore();
  }
}
function fakeWallAlpha(L, tx, ty) { const p = G.p, cx = tx * TILE + 24, cy = ty * TILE + 24; return Math.hypot(p.x - cx, p.y - p.h / 2 - cy) < 110 ? 0.35 : 1; }
function drawSwitchTile(c, sw, x, y) { // red N (solid while the switch is off), blue n (solid while it is on)
  const on = c === 'N' ? !sw : sw, col = c === 'N' ? ['#ff8a7a', '#d8402e', '#8a1e14'] : ['#8ac8ff', '#2e7ad8', '#143e8a'];
  if (on && c === 'n' && swBlink()) { ctx.save(); ctx.globalAlpha = 0.45; rr(x + 1, y + 1, TILE - 2, TILE - 2, 7); ctx.fillStyle = col[0]; ctx.fill(); ctx.restore(); return; } // about to vanish
  if (on) {
    rr(x + 1, y + 1, TILE - 2, TILE - 2, 7); ctx.fillStyle = vgrad(y, y + TILE, col[0], col[1], col[2]); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    rr(x + 6, y + 6, TILE - 12, TILE - 12, 5); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.stroke();
  } else {
    ctx.save(); ctx.setLineDash([6, 5]); rr(x + 3, y + 3, TILE - 6, TILE - 6, 7); ctx.lineWidth = 2.5; ctx.strokeStyle = col[1]; ctx.globalAlpha = 0.7; ctx.stroke(); ctx.restore();
  }
}
function drawSwitchBlock(sw, x, y) { // the switch: a stone block with a gem showing which colour is solid
  rr(x + 1, y + 1, TILE - 2, TILE - 2, 8); ctx.fillStyle = vgrad(y, y + TILE, '#e8e0cc', '#b8ae98', '#8a8270'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  const gc = sw ? ['#bfe2ff', '#2e7ad8'] : ['#ffc0b0', '#d8402e'];
  ctx.beginPath(); ctx.moveTo(x + 24, y + 8); ctx.lineTo(x + 38, y + 24); ctx.lineTo(x + 24, y + 40); ctx.lineTo(x + 10, y + 24); ctx.closePath(); ctx.fillStyle = vgrad(y + 8, y + 40, gc[0], gc[1]); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
  glow(x + 24, y + 24, 30, sw ? '90,160,255' : '255,90,70', 0.25 + 0.1 * Math.sin(T * 4));
  const L = G && G.L; if (L && L.swT > 0) drawSwitchClock(x + 24, y + 24, 21, L.swT / G.def.switchTime); // a timed switch: the time left drains around the gem
}
function drawSwitchClock(x, y, r, k) {
  ctx.save(); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.lineWidth = 4; ctx.strokeStyle = k < 0.3 ? '#ff6a4a' : '#bfe2ff'; ctx.stroke();
  ctx.restore();
}
