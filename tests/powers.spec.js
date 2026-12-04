// Chili-Schote (fire breath), ice blocks, Fabio's roar, frost pteros.
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

const fireRex = () => { const g = __game.G; g.p.fire = true; g.p.big = true; g.p.w = 66; g.p.h = 92; };

test('the chili block releases a Chili-Schote that turns small Rex into fire Rex', async ({ page }) => {
  await customMap(page, ['          ', '          ', '          ', '  F       ', '          ', '          ', '  P       ', '##########']);
  const r = await page.evaluate(() => {
    const g = __game.G; __game.input({ jump: true, jumpEdge: true }); __game.steps(40); __game.input({}); __game.steps(60);
    __game.input({ x: 1 }); __game.steps(30); __game.input({ x: -1 }); __game.steps(60);
    return { fire: g.p.fire, big: g.p.big, h: g.p.h, tile: __game.tile(2, 3) };
  });
  expect(r).toEqual({ fire: true, big: true, h: 92, tile: 'U' });
});

test('fireballs bounce along the ground and knock a raptor over', async ({ page }) => {
  await customMap(page, ['                    ', '                    ', '                    ', '  P       r         ', '####################']);
  const r = await page.evaluate(new Function(`(${fireRex})(); const g = __game.G, e = g.L.enemies[0];
    __game.input({}); __game.steps(1); __game.fire(); __game.steps(1);
    const shots = g.shots.length; let minY = 1e9, maxY = 0, n = 0;
    while (!e.knocked && n++ < 120) { __game.steps(1); for (const s of g.shots) { minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y); } }
    return { shots, knocked: e.knocked, bounced: maxY - minY > 20, hearts: g.hearts, max: g.maxH };`));
  expect(r.shots).toBe(1);
  expect(r.knocked).toBe(true);
  expect(r.bounced).toBe(true);
  expect(r.hearts).toBe(r.max);
});

test('only two fireballs at a time, and small Rex cannot breathe fire', async ({ page }) => {
  await customMap(page, ['                         ', '                         ', '  P                      ', '#########################']);
  const r = await page.evaluate(new Function(`const g = __game.G; __game.input({});
    __game.fire(); __game.steps(1); const small = g.shots.length;
    (${fireRex})(); for (let i = 0; i < 4; i++) { __game.fire(); __game.steps(2); }
    return { small, max: g.shots.length };`));
  expect(r).toEqual({ small: 0, max: 2 });
});

test('fire melts an ice block and frees the amber inside; bumping ice does nothing', async ({ page }) => {
  await customMap(page, ['            ', '            ', '            ', '  I         ', '            ', '            ', '  P     I   ', '############']);
  const r = await page.evaluate(new Function(`const g = __game.G;
    __game.input({ jump: true, jumpEdge: true }); __game.steps(40); __game.input({}); __game.steps(40);
    const bumped = __game.tile(2, 3);
    (${fireRex})(); g.p.face = 1; __game.fire(); __game.steps(60);
    return { bumped, melted: __game.tile(8, 6), amber: g.amber, total: g.L.amberTotal };`));
  expect(r).toEqual({ bumped: 'I', melted: ' ', amber: 1, total: 2 });
});

test('a hit takes the fire away but Rex stays big', async ({ page }) => {
  await customMap(page, ['                    ', '                    ', '                    ', '  P       r         ', '####################']);
  const r = await page.evaluate(new Function(`(${fireRex})(); const g = __game.G; __game.input({ x: 1 }); let n = 0;
    while (g.hits === 0 && n++ < 400) __game.steps(1);
    return { fire: g.p.fire, big: g.p.big, hearts: g.hearts, max: g.maxH };`));
  expect(r).toEqual({ fire: false, big: true, hearts: r.max, max: r.max });
});

test("Fabio's roar stuns enemies in reach; stunned enemies are harmless; the roar needs to recharge", async ({ page }) => {
  await customMap(page, ['                         ', '                         ', '                         ', '  P     r            r   ', '#########################']);
  const r = await page.evaluate(() => {
    const g = __game.G, [near, far] = g.L.enemies; __game.input({}); __game.steps(1);
    __game.roar(); __game.steps(1);
    const stunned = { near: near.stun > 0, far: far.stun > 0 };
    __game.roar(); __game.steps(1); const roars = g.roars;
    __game.input({ x: 1 }); __game.steps(50); // walk into the dizzy raptor
    return { stunned, roars, hearts: g.hearts, max: g.maxH, hits: g.hits };
  });
  expect(r.stunned).toEqual({ near: true, far: false });
  expect(r.roars).toBe(1);
  expect(r.hits).toBe(0);
  expect(r.hearts).toBe(r.max);
});

test('a roar shakes amber out of a tree, once', async ({ page }) => {
  await customMap(page, ['                    ', '                    ', '                    ', '                    ', '                    ', '  P   t             ', '####################']);
  const r = await page.evaluate(() => {
    const g = __game.G, total = g.L.amberTotal; __game.input({}); __game.roar(); __game.steps(1);
    const drops = g.L.items.filter(i => i.kind === 'amber').length;
    __game.steps(200); __game.roar(); __game.steps(1);
    const again = g.L.items.filter(i => i.kind === 'amber').length;
    __game.input({ x: 1 }); __game.steps(80);
    return { total, drops, again, amber: g.amber };
  });
  expect(r).toEqual({ total: 3, drops: 3, again: 3, amber: 3 });
});

test('frost pteros fly back and forth around their home and never fall', async ({ page }) => {
  await customMap(page, ['                         ', '                         ', '          v              ', '                         ', '                         ', '  P                      ', '#########################']);
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0], x0 = e.x, y0 = e.y; let minX = 1e9, maxX = 0, maxDy = 0;
    __game.input({}); for (let i = 0; i < 60 * 10; i++) { __game.steps(1); minX = Math.min(minX, e.x); maxX = Math.max(maxX, e.x); maxDy = Math.max(maxDy, Math.abs(e.y - y0)); }
    return { range: [Math.round(x0 - minX), Math.round(maxX - x0)], maxDy, gone: e.gone };
  });
  expect(r.gone).toBe(false);
  expect(r.range[0]).toBeGreaterThan(100); expect(r.range[0]).toBeLessThan(170);
  expect(r.range[1]).toBeGreaterThan(100); expect(r.range[1]).toBeLessThan(170);
  expect(r.maxDy).toBeLessThan(25);
});

test("tapping Fabio's face on the touch screen roars", async ({ page }) => {
  await customMap(page, ['                    ', '                    ', '  P                 ', '####################']);
  const r = await page.evaluate(() => {
    __game.input(null); // real input from here on
    const c = document.getElementById('game'), x = OX + ROAR_BTN.x * SC, y = OY + ROAR_BTN.y * SC;
    c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
    __game.steps(1);
    c.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
    return __game.G.roars;
  });
  expect(r).toBe(1);
});
