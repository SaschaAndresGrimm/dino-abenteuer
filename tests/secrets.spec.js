// The goal bar (bonus amber), the secret exit (R) with its hidden stair in 1-2, and the secret side plate on the map.
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

test('the goal bar pays bonus amber only while it touches Rex', async ({ page }) => {
  const r = await page.evaluate(() => {
    const res = [];
    for (let k = 0; k < 8; k++) {
      __game.start({ name: 'Test', map: ['', '', ' P      G', '##########'] });
      const g = __game.G, T = 48; g.p.x = 7.6 * T; g.p.y = 3 * T; g.p.vy = 0; g.p.onGround = true;
      g.t = k / 8 * GOALBAR.period; __game.input({ x: 1 });
      for (let i = 0; i < 40 && !g.done; i++) __game.steps(1);
      const hit = g.barY + GOALBAR.thick / 2 > g.p.y - g.p.h && g.barY - GOALBAR.thick / 2 < g.p.y;
      res.push({ done: !!g.done, bonus: g.bonus, hit });
    }
    return res;
  });
  expect(r.every(x => x.done)).toBe(true);
  for (const x of r) expect(x.bonus).toBe(x.hit ? 5 : 0); // the bonus follows the bar
  expect(r.some(x => x.bonus === 5)).toBe(true); expect(r.some(x => x.bonus === 0)).toBe(true);
});

test('the hidden stair in 1-2 leads to the secret exit; it marks the secret, finishes the level and opens the side plate', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({ done: { uebung: true, 'w1-1': true } });
    __game.start('w1-2'); const g = __game.G, T = 48, L = g.L, out = {};
    const ex = L.exit2; out.exit = !!ex;
    const top = 8 * T, at = (x, y) => { g.p.x = x * T; g.p.y = y; g.p.py = y; g.p.vx = 0; g.p.vy = 0; g.p.onGround = true; g.p.inv = 99; __game.input({}); __game.steps(2); };
    const col = Math.round(ex.x / T - 0.5), gx = col - 5; // plateau column of the first hidden block: the exit sits 5 columns right of it
    out.cols = [col, gx];
    // bump both hidden blocks from the plateau
    for (const cx of [gx + 0.5, gx + 1.5]) { at(cx, top); __game.input({ jump: true }); __game.press(); __game.steps(40); __game.input({}); __game.steps(30); }
    out.stair = [__game.tile(gx, 5), __game.tile(gx + 1, 5)];
    // climb onto the first block from the left, then jump over to the ledge
    at(gx - 0.5, top); __game.input({ x: 1, jump: true }); __game.press(); __game.steps(34); __game.input({ x: 0 }); __game.steps(40);
    out.onStair = g.p.y; out.stairX = g.p.x / T;
    return out;
  });
  expect(r.exit).toBe(true);
  expect(r.stair).toEqual(['U', 'U']); // the hidden blocks turned solid
  expect(r.onStair).toBe(5 * 48); // Rex stands on top of them (3 tiles above the plateau)
});

test('finishing through the secret exit saves it; the side plate on the map opens and Rex can walk there with down', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({ done: { uebung: true, 'w1-1': true } });
    const out = { before: nodeOpen(MAP_NODES.findIndex(n => n.id === 'bonus1')) };
    __game.start('w1-2'); const g = __game.G, ex = g.L.exit2;
    g.p.x = ex.x; g.p.y = ex.y; g.p.py = ex.y; g.p.vy = 0; g.p.onGround = true; __game.input({}); __game.steps(2);
    out.done = !!g.done; out.secretExit = g.secretExit; out.saved = [__game.save.secret['w1-2'], __game.save.done['w1-2']];
    goMap(); __game.map.title = false; dlg = null; const b = MAP_NODES.findIndex(n => n.id === 'bonus1');
    out.after = nodeOpen(b); out.at = __game.map.at; out.unlock = __game.map.unlock;
    __game.steps(20); __game.input({ down: true }); __game.steps(1); __game.input({}); __game.steps(120); // down right away: Rex walks onto the secret plate instead of waiting for the walk to the next plate
    out.walked = __game.map.at === b;
    __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({});
    out.level = __game.scene === 'play' ? __game.G.def.id : null;
    return out;
  });
  expect(r.before).toBe(false);
  expect(r.done).toBe(true); expect(r.secretExit).toBe(true); expect(r.saved).toEqual([true, true]);
  expect(r.after).toBe(true); expect(r.walked).toBe(true);
  expect(r.level).toBe('bonus1');
});

test('the map still walks the main path with left/right, and back from the side plate with left', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({ done: { uebung: true, 'w1-1': true, 'w1-2': true }, secret: { 'w1-2': true }, at: 2 });
    const m = () => __game.map; __game.steps(2); const out = { at0: m().at };
    m().title = false; __game.input({ x: 1 }); __game.steps(1); __game.input({}); __game.steps(100); out.right = m().at; // 1-3
    __game.input({ x: -1 }); __game.steps(1); __game.input({}); __game.steps(100); out.left = m().at;
    __game.input({ down: true }); __game.steps(1); __game.input({}); __game.steps(100); out.side = m().at;
    __game.input({ x: -1 }); __game.steps(1); __game.input({}); __game.steps(100); out.back = m().at;
    return out;
  });
  expect(r).toEqual({ at0: 2, right: 3, left: 2, side: 6, back: 2 });
});

test('1-4: coming down on the bounce fern throws Rex up to the high ledge and the secret exit', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({ done: { uebung: true, 'w1-1': true, 'w1-2': true, 'w1-3': true } });
    __game.start('w1-4'); const g = __game.G, T = 48, L = g.L, ex = L.exit2, out = { exit: !!ex };
    const fern = L.springs[0];
    g.p.x = fern.x; g.p.y = 9 * T; g.p.py = g.p.y; g.p.vx = 0; g.p.vy = 100; g.p.onGround = false; g.p.inv = 99; __game.input({}); // comes down on the fern from above
    for (let i = 0; i < 400 && !g.done; i++) {
      const dx = ex.x - g.p.x, thrown = g.p.boost; // jump stays held from the start (a double jump first, then down onto the fern: the high bounce); steer to the exit once thrown
      __game.input({ x: thrown ? (Math.abs(dx) > 6 ? Math.sign(dx) : 0) : 0, run: true, jump: true }); __game.steps(1);
    }
    out.done = !!g.done; out.secretExit = g.secretExit;
    return out;
  });
  expect(r.exit).toBe(true);
  expect(r.done).toBe(true); expect(r.secretExit).toBe(true);
});

test('the second secret plate hangs off 1-4: it opens with the exit, down on the plate of 1-4 walks there', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({ done: { uebung: true, 'w1-1': true, 'w1-2': true, 'w1-3': true, 'w1-4': true }, secret: { 'w1-4': true }, at: 4, story: { intro: true, king: true } });
    const m = __game.map, b = MAP_NODES.findIndex(n => n.id === 'bonus2'), out = { b, open: nodeOpen(b), at0: m.at };
    m.title = false; dlg = null; __game.steps(2);
    __game.input({ down: true }); __game.steps(1); __game.input({}); __game.steps(120); out.side = m.at;
    __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({}); out.level = __game.scene === 'play' ? __game.G.def.id : null;
    return out;
  });
  expect(r.open).toBe(true); expect(r.at0).toBe(4); expect(r.side).toBe(r.b); expect(r.level).toBe('bonus2');
});

test('picked-up amber flies on to the counter and the counter bumps when it arrives', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.start({ name: 'Test', map: ['', '', ' P o     G', '##########'] });
    const g = __game.G, T = 48; g.p.x = 1.5 * T; g.p.y = 3 * T; g.p.onGround = true;
    __game.input({ x: 1 }); const out = { seen: 0, bump: 0 };
    for (let i = 0; i < 80; i++) { __game.steps(1); out.seen = Math.max(out.seen, (g.fly || []).length); out.bump = Math.max(out.bump, g.bump || 0); }
    out.amber = g.amber; out.left = (g.fly || []).length;
    return out;
  });
  expect(r.amber).toBeGreaterThanOrEqual(1); expect(r.seen).toBeGreaterThanOrEqual(1); expect(r.bump).toBeGreaterThan(0); expect(r.left).toBe(0);
});

test('1-1: two bounce ferns on top of each other throw Rex to the high ledge and the secret exit', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({});
    __game.start('w1-1'); const g = __game.G, T = 48, L = g.L, ex = L.exit2, out = { exit: !!ex };
    const ferns = L.springs.filter(s => Math.abs(s.x - ex.x) < 12 * T && s.x < ex.x + T).sort((a, b) => a.y - b.y); // the stacked pair below and left of the exit, the high one first
    const f2 = ferns[0], f1 = ferns[ferns.length - 1]; out.ferns = ferns.length;
    g.p.x = f1.x; g.p.y = f1.y - 5 * T; g.p.py = g.p.y; g.p.vx = 0; g.p.vy = 100; g.p.onGround = false; g.p.inv = 99; __game.input({});
    let boosts = 0, was = false, lastBoost = -99, hopped = false;
    for (let i = 0; i < 900 && !g.done; i++) {
      if (g.p.boost && !was) { boosts++; lastBoost = i; } was = g.p.boost;
      let x = 0, jump = true; // jump stays held from the start (a double jump first, then down onto the fern: the high bounce)
      if (boosts === 0) x = 0;
      else if (boosts === 1) { // thrown by the first fern: steer to the second one; on the rock walk onto it and hop (jump still held)
        const dx = f2.x - g.p.x, e = dx - g.p.vx * 0.3; x = Math.abs(e) > 8 ? Math.sign(e) : 0; // steer with a little look-ahead: the air does not stop him at once
        if (g.p.onGround) { jump = Math.abs(dx) <= 10; if (jump && !hopped) { hopped = true; __game.input({ x: 0, jump: false }); __game.steps(2); __game.press(); } }
      } else { const e = ex.x - g.p.x - g.p.vx * 0.3; x = Math.abs(e) > 8 ? Math.sign(e) : 0; }
      __game.input({ x, run: false, jump }); __game.steps(1);
    }
    out.boosts = boosts; out.done = !!g.done; out.secretExit = g.secretExit;
    return out;
  });
  expect(r.exit).toBe(true); expect(r.ferns).toBeGreaterThanOrEqual(2);
  expect(r.done).toBe(true); expect(r.secretExit).toBe(true);
});

test('1-3: the lift next to the shelf carries Rex up to the rock with the secret exit', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({});
    __game.start('w1-3'); const g = __game.G, T = 48, L = g.L, ex = L.exit2, out = { exit: !!ex };
    const lift = L.plats.filter(p => p.kind === 'V').sort((a, b) => Math.abs(a.x - ex.x) - Math.abs(b.x - ex.x))[0];
    g.p.x = lift.x + lift.w / 2; g.p.y = lift.y; g.p.py = g.p.y; g.p.vx = 0; g.p.vy = 0; g.p.onGround = true; g.p.inv = 99; __game.input({}); __game.steps(2);
    let top = lift.y; // ride up, then step right and jump on the rock
    for (let i = 0; i < 900 && !g.done; i++) {
      const up = lift.y <= lift.y0 - 6.5 * T; top = Math.min(top, lift.y);
      __game.input({ x: up || !g.p.onGround ? 1 : 0, run: true, jump: false });
      if (up && g.p.onGround) { __game.input({ x: 1, run: true, jump: true }); __game.press(); }
      __game.steps(1);
    }
    out.done = !!g.done; out.secretExit = g.secretExit; out.rise = (lift.y0 - top) / T;
    return out;
  });
  expect(r.exit).toBe(true); expect(r.rise).toBeGreaterThan(6);
  expect(r.done).toBe(true); expect(r.secretExit).toBe(true);
});

test('1-1 and 1-3 hang their secret plates off the main path: they open with the exit and the map walks there with down', async ({ page }) => {
  const r = await page.evaluate(() => {
    const out = {};
    for (const [par, id, at] of [['w1-1', 'bonus3', 1], ['w1-3', 'bonus4', 3]]) {
      const done = {}; for (let i = 0; i <= at; i++) done[MAP_NODES[i].id] = true;
      __game.restartSave({ done, secret: { [par]: true }, at, story: { intro: true, king: true } });
      const m = __game.map, b = MAP_NODES.findIndex(n => n.id === id); m.title = false; dlg = null; __game.steps(2);
      __game.input({ down: true }); __game.steps(1); __game.input({}); __game.steps(150);
      const res = { open: nodeOpen(b), onPlate: m.at === b };
      __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({}); res.level = __game.scene === 'play' ? __game.G.def.id : null;
      out[id] = res;
    }
    return out;
  });
  expect(r.bonus3).toEqual({ open: true, onPlate: true, level: 'bonus3' });
  expect(r.bonus4).toEqual({ open: true, onPlate: true, level: 'bonus4' });
});

test('a first win through the secret exit pops the side plate first, then the next main plate, and Rex walks over to it', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({}); __game.start('w1-1'); const g = __game.G, ex = g.L.exit2;
    g.p.x = ex.x; g.p.y = ex.y; g.p.py = ex.y; g.p.vy = 0; g.p.onGround = true; __game.input({}); __game.steps(2);
    const out = { done: !!g.done, secret: g.secretExit, first: g.firstWin && g.firstSecret };
    goMap(); __game.map.title = false; dlg = null;
    const side = MAP_NODES.findIndex(n => n.id === 'bonus3'), m = __game.map; out.first_unlock = m.unlock === side; out.next = m.unlockNext;
    __game.steps(60 * 1.4); out.second_unlock = m.unlock; // the main plate follows
    __game.steps(60 * 2.5); out.at = m.at;
    return out;
  });
  expect(r).toMatchObject({ done: true, secret: true, first: true, first_unlock: true, next: 2, second_unlock: 2, at: 2 });
});

test('the secret exit of 1-1 skips the king outro: the results card comes at the normal time', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({}); __game.start('w1-1'); const g = __game.G, ex = g.L.exit2;
    g.p.x = ex.x; g.p.y = ex.y; g.p.py = ex.y; g.p.vy = 0; g.p.onGround = true; __game.input({}); __game.steps(2);
    return { at: resultsAt(), secret: g.secretExit, x0: g.p.x, x1: (__game.steps(60), g.p.x) };
  });
  expect(r.secret).toBe(true); expect(r.at).toBeLessThan(2); expect(Math.abs(r.x1 - r.x0)).toBeLessThan(120); // he walks into the gate at most, not across the level
});
