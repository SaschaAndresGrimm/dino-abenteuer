// Move gates on the main path: the fire bowl + ice door in 1-2 and the Stampfer plug + crawl corridor in 1-1.
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

test('1-2: the ice door stops Rex, the fire bowl gives fire as often as needed, fireballs melt a gap he can crawl through', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave(); __game.start('w1-2'); const g = __game.G, p = g.p; for (const e of g.L.enemies) e.gone = true; p.inv = 999;
    const put = tx => { p.x = tx * 48 + 24; p.y = 12 * 48; p.vx = 0; p.vy = 0; p.onGround = true; p.duck = false; };
    const out = {};
    put(112); for (let i = 0; i < 200; i++) { __game.input({ x: 1, run: true }); __game.steps(1); } // he walks over the bowl on his way and gets fire
    out.litByWalking = p.fire; out.blockedX = p.x;
    // lose the fire again, run into the bowl again: fire back, and no amber for a second visit
    p.fire = false; put(114); __game.input({}); __game.steps(2); out.fireAgain = p.fire; const a0 = g.amber; __game.steps(30); out.noAmberFromBowl = g.amber === a0;
    // shoot the door
    put(115); p.face = 1; let shots = 0; for (let i = 0; i < 160; i++) { __game.input({ x: 0, fireEdge: i % 25 === 0 }); __game.steps(1); }
    out.iceLeft = g.L.grid.flat().filter(c => c === 'I').length; out.bottomOpen = g.L.grid[11][118] === ' ' && g.L.grid[11][119] === ' ';
    for (let i = 0; i < 400; i++) { __game.input({ x: 1, down: true }); __game.steps(1); } out.afterX = p.x;
    return out;
  });
  expect(r.litByWalking).toBe(true); // the bowl lights Rex when he walks past it
  expect(r.blockedX).toBeLessThan(118 * 48); // the door holds
  expect(r.fireAgain).toBe(true); expect(r.noAmberFromBowl).toBe(true);
  expect(r.iceLeft).toBeLessThan(4); expect(r.bottomOpen).toBe(true);
  expect(r.afterX).toBeGreaterThan(121 * 48); // crawled through
});

test('1-1: the plug holds a walking Rex, the Stampfer breaks it and a crawl under the wall leads out of the shaft', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave(); __game.start('w1-1'); const g = __game.G, p = g.p; for (const e of g.L.enemies) e.gone = true; p.inv = 999;
    const out = {};
    p.x = 128 * 48; p.y = 14 * 48; p.vx = 0; for (let i = 0; i < 240; i++) { __game.input({ x: 1, run: true }); __game.steps(1); }
    out.walkedX = p.x; out.plugIntact = g.L.grid[14][132] === 'B';
    // jump on the plug and Stampfer
    p.x = 132 * 48 + 24; p.y = 14 * 48; p.vx = 0; p.vy = 0; p.onGround = true; __game.input({ x: 0, jump: true, jumpEdge: true }); __game.steps(1);
    for (let i = 0; i < 20; i++) { __game.input({ jump: true }); __game.steps(1); }
    for (let i = 0; i < 120; i++) { __game.input({ down: true }); __game.steps(1); }
    out.brokeCell = [131, 132, 133].filter(x => g.L.grid[14][x] !== 'B').length; out.inCorridor = p.y > 15 * 48;
    for (let i = 0; i < 400; i++) { __game.input({ x: 1, down: true }); __game.steps(1); } out.crawledX = p.x;
    // out of the shaft behind the wall
    for (let i = 0; i < 90; i++) { __game.input({ x: 1, jump: i < 30, jumpEdge: i === 0 }); __game.steps(1); } out.outX = p.x; out.outY = p.y;
    return out;
  });
  expect(r.walkedX).toBeLessThan(134 * 48); expect(r.plugIntact).toBe(true);
  expect(r.brokeCell).toBeGreaterThan(0); expect(r.inCorridor).toBe(true);
  expect(r.crawledX).toBeGreaterThan(136 * 48);
  expect(r.outX).toBeGreaterThan(138 * 48); expect(r.outY).toBeLessThanOrEqual(14 * 48 + 1); // back on the surface behind the wall
});
