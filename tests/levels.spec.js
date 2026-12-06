// Every level must be finishable: a simple bot runs right and jumps at walls and gaps. Boss levels add a fighting rule.
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

const count = 10; // keep in sync with LEVELS.length (checked below)
test('level count matches the bot loop', async ({ page }) => {
  expect(await page.evaluate(() => __game.LEVELS.length)).toBe(count);
});

// The bot, run inside the page. In a boss arena it keeps its distance, jumps over a charge or a leap and stomps the boss
// while he is dizzy; everywhere else it runs right, jumps at walls, gaps and enemies and double-jumps near the apex.
function playBot(li) {
  __game.start(li);
  __game.SPRINT.charge = 1e9; // a beginner never fills the Volldampf meter: the main path must not need it (carrying stays on: the bot holds run)
  const g = __game.G; for (const A of g.level.areas) A.exit2 = null; // the bot plays the main path to the real goal (secret exits have their own tests)
  const T_ = __game.TILE, solid = __game.solid, stand = __game.standable; // the game's own tile rules
  let hold = 0, steps = 0, stuck = 0, back = 0;
  const bossBot = () => {
    const b = g.boss, p = g.p;
    if (!b || b.dead || b.state === 'wait' || g.area !== 0) return null;
    const dx = b.x - p.x, adx = Math.abs(dx), sd = Math.sign(dx) || 1;
    let x = 0, edge = false;
    if (b.state === 'dizzy' || b.state === 'hurt') { x = adx > 30 ? sd : 0; if (p.onGround && adx < 150 && hold <= 0) { hold = 30; edge = true; } } // run in and stomp
    else if (b.state === 'charge' && b.dir === -sd) { if (p.onGround && adx < 210 && hold <= 0) { hold = 30; edge = true; } } // jump over the charge
    else if (b.state === 'leap') { x = Math.sign(p.x - b.leapX) || -sd; } // step away from the landing spot
    else { // keep a distance of about 5 tiles
      const want = b.x - sd * 5 * T_; x = Math.abs(p.x - want) > 30 ? Math.sign(want - p.x) : 0;
      if (p.x < b.ax0 + 60 && x < 0) x = 0; if (p.x > b.ax1 - 60 && x > 0) x = 0;
    }
    for (const ic of b.icicles) if (Math.abs(ic.x - p.x) < 50) x = Math.sign(p.x - ic.x) || 1; // out from under an icicle
    return { x, run: true, jump: hold > 0, jumpEdge: edge };
  };
  // Bounce ferns: only aimed for when one is needed (a tall wall or a long pit right after it). The bot hops onto the fern,
  // steers onto it in the air, holds jump through the bounce and then aims for the next fern in a chain.
  const tileC = (tx, ty) => (g.L.grid[ty] || [])[tx];
  const needFern = s => {
    const tx = Math.floor(s.x / T_), ty = Math.floor((s.y - 4) / T_);
    for (let k = 1; k <= 4; k++) { let h = 0; while (h < 9 && solid((tx + k) * T_ + 2, (ty - h) * T_ + 2)) h++; if (h >= 5) return true; }
    let pit = 0; for (let k = 1; k <= 6; k++) if (!stand((tx + k) * T_ + 24, (ty + 1) * T_ + 4) && !stand((tx + k) * T_ + 24, (ty + 3) * T_ + 4)) pit++;
    return pit >= 5;
  };
  let lastFern = null, fernHold = 0;
  const fernBot = () => {
    const p = g.p, L = g.L;
    if (p.onGround) lastFern = null;
    if (p.boost && p.vy < 0) { // bouncing: hold jump and keep going right
      let s0 = null; for (const s of L.springs) if (!s.pot && Math.abs(s.x - p.x) < 60 && (!s0 || Math.abs(s.x - p.x) < Math.abs(s0.x - p.x))) s0 = s;
      if (s0) lastFern = s0; return { x: 1, run: true, jump: true };
    }
    let t = null;
    for (const s of L.springs) { // fixed ferns only: a Farntopf is for side rewards, never the main path
      if (s.pot) continue;
      if (lastFern && s.x <= lastFern.x + 10) continue;
      const dx = s.x - p.x, top = s.y - SPRING.h;
      if (dx < (p.onGround ? 30 : -60) || dx > (p.onGround ? 260 : 700) || top < p.y - 3 * T_ || top > p.y + 14 * T_ || !needFern(s)) continue;
      if (!t || dx < t.dx) t = { dx, top };
    }
    if (!t) return null;
    if (p.onGround) {
      if (t.dx > 150) return { x: 1, run: false };
      if (t.dx < 50) return { x: -1 };
      fernHold = 8; return { x: 1, jump: true, jumpEdge: true };
    }
    fernHold--;
    // steer by where Rex would come down at the fern's height (jump held while rising), not by where he is now
    let y = p.y, vy = p.vy, n = 0; while (n < 150 && (vy < 0 || y < t.top)) { vy = Math.min(vy + (vy < 0 ? 1500 : 3000) / 60, 900); y += vy / 60; n++; }
    const err = t.dx - p.vx * n / 60;
    return { x: Math.abs(err) > 10 ? Math.sign(err) : 0, run: Math.abs(err) > 60, jump: fernHold > 0 || p.vy > 0 }; // hold jump on landing: the high bounce
  };
  // Switch blocks: when a red or blue wall blocks the way, or a bridge ahead is only a ghost, go to the nearest switch and
  // jump into it from below (or Stampfer it when it sits in the floor).
  let swDown = false;
  const swBot = () => {
    const p = g.p, L = g.L; swDown = false;
    if (!L.grid.some(r => r.includes('X'))) return null;
    const isSw = c => c === 'N' || c === 'n', fx = Math.floor(p.x / T_), fy = Math.floor((p.y + 4) / T_);
    let blocked = false;
    for (let k = 1; k <= 2 && !blocked; k++) for (let ty = Math.floor((p.y - p.h + 4) / T_); ty <= Math.floor((p.y - 4) / T_); ty++) if (isSw(tileC(fx + k, ty)) && solid((fx + k) * T_ + 2, ty * T_ + 2)) blocked = true;
    if (p.onGround) for (let k = 1; k <= 2 && !blocked; k++) if (isSw(tileC(fx + k, fy)) && !solid((fx + k) * T_ + 2, fy * T_ + 2)) blocked = true; // a ghost bridge in the floor ahead
    if (p.onGround && L.swT > 0 && L.swT < 3 && tileC(fx, fy) !== 'n') for (let k = 1; k <= 2 && !blocked; k++) if (tileC(fx + k, fy) === 'n') blocked = true; // a timed bridge ahead and the clock nearly out: start it over first
    if (!blocked && !g.swGoal) return null;
    if (!g.swGoal) {
      let best = null;
      for (let ty = 0; ty < L.grid.length; ty++) for (let tx = fx - 14; tx <= fx + 14; tx++) if (tileC(tx, ty) === 'X' && ty <= fy && ty >= fy - 6) { const d = Math.abs(tx - fx); if (!best || d < best.d) best = { tx, ty, d, sw: L.sw }; }
      if (!best) return null; g.swGoal = best;
    }
    const q = g.swGoal, swT = L.swT || 0; if (L.sw !== q.sw || swT > (q.swT || 0) + 0.05) { g.swGoal = null; return null; } // flipped (or a timed switch's clock started over)
    q.swT = swT;
    const dx = q.tx * T_ + T_ / 2 - p.x;
    if (q.ty === fy || p.y <= q.ty * T_ + 2) { // a switch in the floor (or Rex is above it): jump and Stampfer onto it
      if (p.onGround) return Math.abs(dx) < 70 ? { x: 0, jump: true, jumpEdge: true } : { x: Math.sign(dx) || 1 };
      if (Math.abs(dx) < 10 && p.vy > -150 && !p.pound) { swDown = true; return { down: true }; }
      return { x: Math.abs(dx) > 4 ? Math.sign(dx) : 0, jump: true };
    }
    if (Math.abs(dx) > 8) return { x: Math.sign(dx) };
    return p.onGround ? { jump: true, jumpEdge: true } : { jump: true };
  };
  // Stampfer plug: a brittle floor (B) in the ground row ahead. Walk onto its middle, jump, Stampfer through it; the tunnel rule crawls on.
  const plugBot = () => {
    const p = g.p, fx = Math.floor(p.x / T_); let fy = Math.floor((p.y + 4) / T_);
    if (!p.onGround) while (fy < g.L.h && !stand(p.x, fy * T_ + 4)) fy++; // in the air: the floor Rex will come down on
    let tx = -1; for (let k = 0; k <= 6 && tx < 0; k++) if (tileC(fx + k, fy) === 'B') tx = fx + k;
    if (tx < 0) return null;
    let x1 = tx; while (tileC(x1 + 1, fy) === 'B') x1++;
    const dx = (tx + x1 + 1) / 2 * T_ - p.x;
    if (p.pound) return { down: true };
    if (p.onGround) return Math.abs(dx) > 14 ? { x: Math.sign(dx), run: false } : { x: 0, jump: true, jumpEdge: true };
    if (Math.abs(dx) < 14 && p.vy > -150) return { down: true };
    return { x: Math.abs(dx) > 4 ? Math.sign(dx) : 0, jump: true };
  };
  // Moving planks (H) over a gap too wide to jump: walk to the lip, wait until the plank is back at its start, step on, ride it
  // (staying in its middle) and jump off as soon as the far side is within 2.5 tiles of its front (a standing jump covers 3).
  const plankBot = () => {
    const p = g.p, L = g.L, pl = p.plat;
    if (pl && pl.kind === 'H') {
      const front = pl.x + pl.w; let land = false;
      for (let k = 0; k <= 2.5 * T_; k += 12) if (stand(front + k, pl.y + 4)) land = true;
      if (land) return { x: 1, run: true, jump: true, jumpEdge: true };
      const mid = pl.x + pl.w / 2 - p.x; return { x: Math.abs(mid) > 8 ? Math.sign(mid) : 0 };
    }
    if (!p.onGround) return null;
    const q = L.plats.find(o => o.kind === 'H' && o.x0 >= p.x - T_ && o.x0 < p.x + 3 * T_ && Math.abs(o.y0 - p.y) < 8);
    if (!q) return null;
    let far = 0; while (far < 12 && !stand(q.x0 + far * T_ + 24, q.y0 + 4)) far++;
    if (far < 11) return null; // a gap the bot can jump: no need to wait
    if (p.x + p.w / 2 < q.x0 - 6) return { x: 1 }; // to the lip
    return q.x - q.x0 < 40 && q.dir > 0 ? { x: 1 } : { x: 0 }; // follow the plank out as it leaves the lip (Rex walks faster than it moves), else wait
  };
  // Ice door: ice (I) in the ground row within 5 tiles. Without fire go back to the fire bowl; with fire stand a few tiles away and shoot until there is a gap.
  let fireCd = 0;
  const fireBot = () => {
    const p = g.p, L = g.L; fireCd--;
    const fx = Math.floor(p.x / T_), fy = Math.floor((p.y - 4) / T_);
    let k = 0; for (let j = 1; j <= 5 && !k; j++) if (tileC(fx + j, fy) === 'I') k = j;
    if (!k || !p.onGround) return null;
    if (!p.fire) { // walk to the nearest fire bowl (usually behind, but Rex can land between it and the door)
      const b = L.bowls.reduce((q, o) => !q || Math.abs(o.x - p.x) < Math.abs(q.x - p.x) ? o : q, null);
      return b ? { x: Math.sign(b.x - p.x) || -1, run: true } : null;
    }
    if (k > 3) return { x: 1 };
    if (fireCd <= 0 && g.shots.length < 2) { fireCd = 25; return { x: 0, fireEdge: true }; }
    return { x: 0 };
  };
  while (!g.done && steps < 60 * 180) {
    const fight = g.boss && bossBot();
    if (fight) { __game.input(fight); hold--; __game.steps(1); steps++; continue; }
    const gad = swBot() || plankBot() || fernBot() || plugBot() || fireBot();
    if (gad) { __game.input(gad); hold = 0; __game.steps(1); steps++; continue; }
    const p = g.p, ahead = p.x + p.w / 2 + 40;
    // a hedgehog is roared at (wait until the roar is ready); a snapping fern is passed while it is down
    const hog = g.L.enemies.find(e => e.kind === 'hog' && !e.knocked && !e.gone && e.stun <= 0 && e.x - p.x > 0 && e.x - p.x < 300);
    const fern = g.L.enemies.find(e => e.kind === 'plant' && !e.gone && e.x - p.x > 0 && e.x - p.x < 150);
    if (p.onGround && ((hog && g.roarCd > 0) || (fern && fern.prog > 0.05))) { __game.input({ x: 0 }); __game.steps(1); steps++; continue; }
    stuck = p.onGround && Math.abs(p.vx) < 1 ? stuck + 1 : 0;
    if (stuck > 20) { back = 40; stuck = 0; } // pressed against a wall: back off and take a run-up
    if (back > 0) { back--; __game.input({ x: -1 }); __game.steps(1); steps++; continue; }
    // a low tunnel (free at the feet, solid at head height): duck and crawl through, stay down until there is room to stand
    const tunnel = p.onGround && ((!solid(ahead, p.y - 10) && !solid(ahead + T_, p.y - 10) && solid(ahead, p.y - p.h + 10)) || (p.duck && !roomToStand(g.L, p))); // a nook with a stone in it is no tunnel
    if (tunnel) { __game.input({ x: 1, down: true }); hold = 0; __game.steps(1); steps++; continue; }
    const wall = solid(ahead, p.y - 10) || solid(ahead, p.y - p.h + 10);
    const gap = p.onGround && !stand(p.x + p.w / 2 + 24, p.y + 4) && !stand(p.x + p.w / 2 + 70, p.y + 4);
    const foe = g.L.enemies.some(e => !e.knocked && !e.gone && e.x - p.x > 0 && e.x - p.x < 170 && Math.abs(e.y - p.y) < 70);
    if (p.onGround && (wall || gap || foe) && hold <= 0) hold = 30;
    // double jump near the top of a jump when a wall is still in the way, or when falling with no ground anywhere below
    let pitBelow = true; for (let y = p.y + 4; y < g.L.ph; y += T_ / 2) if (stand(p.x + 20, y)) { pitBelow = false; break; }
    let dj = false;
    if (!p.onGround && p.airJumps === 0 && p.vy > -80 && (wall || (p.vy > 0 && pitBelow))) { dj = true; hold = 26; }
    // Fabio roars whenever an enemy (flyers included) is close ahead: stunned enemies are harmless
    const near = g.L.enemies.some(e => !e.knocked && !e.gone && e.x - p.x > -40 && e.x - p.x < 300);
    __game.input({ x: 1, run: true, jump: hold > 0, jumpEdge: hold === 30 || dj, roarEdge: near && g.roarCd === 0 });
    hold--; __game.steps(1); steps++;
  }
  return { done: !!g.done, falls: g.falls, kos: g.kos, hits: g.hits, roars: g.roars, x: Math.round(g.p.x / T_), steps, amber: g.amber, boss: g.boss ? { hp: g.boss.hp, state: g.boss.state } : null };
}
for (let li = 0; li < count; li++) {
  test(`level ${li + 1} can be finished by the bot without falling or running out of hearts`, async ({ page }) => {
    const r = await page.evaluate(`(${playBot})(${li})`);
    expect(r, JSON.stringify(r)).toMatchObject({ done: true, falls: 0, kos: 0 });
  });
}

test('the level maps are well formed: ids, one start, one goal, no stray characters, signs match', async ({ page }) => {
  const bad = await page.evaluate(() => {
    const ids = new Set();
    return __game.LEVELS.map((L, i) => {
      const s = L.map.join('\n') + (L.areas || []).map(a => '\n' + a.map.join('\n')).join(''), out = [];
      if (!L.id || ids.has(L.id)) out.push(`level ${i + 1}: needs a unique id`); ids.add(L.id);
      if ((s.match(/P/g) || []).length !== 1) out.push(`level ${i + 1}: needs exactly one P`);
      if ((s.match(/R/g) || []).length > 1) out.push(`level ${i + 1}: at most one secret exit R`);
      if ((s.match(/G/g) || []).length !== 1) out.push(`level ${i + 1}: needs exactly one G`);
      if (!!L.boss !== (s.match(/Z/g) || []).length > 0) out.push(`level ${i + 1}: boss levels need one Z, others none`);
      const stray = s.replace(/[\n #S=ABEFUIoPCGhwrvbftmikO1-9KDZyuqHVLxjJXNnYWgsezldpRacT\/\\]/g, ''); if (stray) out.push(`level ${i + 1}: unknown tiles ${stray}`);
      if (/^w1-/.test(L.id) && (s.match(/g/g) || []).length !== 3) out.push(`level ${i + 1}: needs 3 Glutfunken`);
      const signs = rows => rows.join('').replace(/[^iuq]/g, '').length;
      if (signs(L.map) !== (L.signs || []).length) out.push(`level ${i + 1}: ${signs(L.map)} signposts, ${(L.signs || []).length} texts`);
      for (const a of L.areas || []) if (signs(a.map) !== (a.signs || []).length) out.push(`level ${i + 1} area: signposts and texts differ`);
      return out;
    }).flat();
  });
  expect(bad).toEqual([]);
});

test('every map plate has a level and every level a plate', async ({ page }) => {
  const r = await page.evaluate(() => ({ plates: __game.MAP_NODES.map(n => n.id).sort(), levels: __game.LEVELS.map(l => l.id).sort() }));
  expect(r.plates).toEqual(r.levels);
});
