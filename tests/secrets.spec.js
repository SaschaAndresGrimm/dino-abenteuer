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
    __game.steps(120); __game.input({ down: true }); __game.steps(1); __game.input({}); __game.steps(120);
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
