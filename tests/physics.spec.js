// Game feel: jump heights, speeds, coyote time, jump buffer, one-way bridges and walls.
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

const FLAT = [
  '                                        ',
  '                                        ',
  '                                        ',
  '                                        ',
  '                                        ',
  '                                        ',
  '                                        ',
  '  P                                     ',
  '########################################',
  '########################################',
];
// Holds the input for n steps and returns the highest point (in tiles above the start feet) and final state.
async function jumpProbe(page, input, holdSteps, totalSteps) {
  return page.evaluate(([input, holdSteps, totalSteps]) => {
    const g = __game.G, y0 = g.p.y; let minY = y0;
    __game.input(Object.assign({}, input, { jump: true, jumpEdge: true }));
    for (let i = 0; i < totalSteps; i++) {
      if (i === holdSteps) __game.input(Object.assign({}, input, { jump: false }));
      __game.steps(1); minY = Math.min(minY, g.p.y);
    }
    return { height: (y0 - minY) / __game.TILE, x: g.p.x, onGround: g.p.onGround };
  }, [input, holdSteps, totalSteps]);
}

test.beforeEach(async ({ page }) => { await openGame(page); });

test('a held standing jump clears about 4 tiles, a tap is a real but small hop', async ({ page }) => {
  await customMap(page, FLAT);
  const full = await jumpProbe(page, {}, 60, 90);
  expect(full.height).toBeGreaterThan(3.6);
  expect(full.height).toBeLessThan(4.6);
  expect(full.onGround).toBe(true);
  await customMap(page, FLAT);
  const tap = await jumpProbe(page, {}, 1, 60);
  expect(tap.height).toBeGreaterThan(1.0);
  expect(tap.height).toBeLessThan(2.2);
});

test('running is faster than walking and a running jump goes higher and further', async ({ page }) => {
  await customMap(page, FLAT);
  const speeds = await page.evaluate(() => {
    const g = __game.G; __game.input({ x: 1 }); __game.steps(40); const walk = g.p.vx;
    __game.input({ x: 1, run: true }); __game.steps(40); const run = g.p.vx; return { walk, run };
  });
  expect(speeds.walk).toBeCloseTo(await page.evaluate(() => __game.PHYS.walk), 0);
  expect(speeds.run).toBeCloseTo(await page.evaluate(() => __game.PHYS.run), 0);
  const x0 = await page.evaluate(() => __game.G.p.x);
  const run = await jumpProbe(page, { x: 1, run: true }, 60, 90);
  expect(run.height).toBeGreaterThan(4.6);
  expect((run.x - x0) / 48).toBeGreaterThan(6);
});

test('letting go of a direction stops quickly; turning around skids', async ({ page }) => {
  await customMap(page, FLAT);
  const r = await page.evaluate(() => {
    const g = __game.G; __game.input({ x: 1, run: true }); __game.steps(60);
    __game.input({ x: -1 }); __game.steps(2); const skid = g.p.skid;
    __game.input({}); __game.steps(30); return { skid, vx: g.p.vx };
  });
  expect(r.skid).toBe(true);
  expect(r.vx).toBe(0);
});

test('coyote time: a jump just after walking off a ledge still works', async ({ page }) => {
  await customMap(page, [
    '            ',
    '            ',
    '            ',
    '  P         ',
    '#####       ',
    '#####       ',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G; __game.input({ x: 1 });
    let n = 0; while (g.p.onGround && n++ < 200) __game.steps(1);
    __game.steps(3); // three frames into the air
    __game.input({ x: 1, jump: true, jumpEdge: true }); __game.steps(1);
    return { vy: g.p.vy };
  });
  expect(r.vy).toBeLessThan(-500);
});

test('jump buffer: pressing just before landing jumps on touchdown', async ({ page }) => {
  await customMap(page, FLAT);
  const r = await page.evaluate(() => {
    const g = __game.G; __game.input({ jump: true, jumpEdge: true }); __game.steps(2); __game.input({}); // a hop
    let n = 0; while (!(g.p.vy > 0 && g.p.y > g.L.start.y - 30) && n++ < 200) __game.steps(1); // falling, close to the ground
    __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({ jump: true });
    n = 0; while (!g.p.onGround && n++ < 60) __game.steps(1);
    __game.steps(2); return { vy: g.p.vy, ground: g.p.onGround };
  });
  expect(r.vy).toBeLessThan(-300);
  expect(r.ground).toBe(false);
});

test('one-way bridges: jump up through from below and stand on top', async ({ page }) => {
  await customMap(page, [
    '          ',
    '          ',
    '          ',
    '          ',
    '          ',
    '  ====    ',
    '          ',
    '  P       ',
    '##########',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G; __game.input({ jump: true, jumpEdge: true }); __game.steps(80);
    return { y: g.p.y, ground: g.p.onGround };
  });
  expect(r.ground).toBe(true);
  expect(r.y).toBe(5 * 48);
});

test('walls stop Rex; a head bump on a ceiling ends the jump', async ({ page }) => {
  await customMap(page, [
    '            ',
    '            ',
    '            ',
    '  SSS       ',
    '            ',
    '            ',
    '  P     S   ',
    '############',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G; const y0 = g.p.y; let minY = y0;
    __game.input({ jump: true, jumpEdge: true }); for (let i = 0; i < 60; i++) { __game.steps(1); minY = Math.min(minY, g.p.y); }
    __game.input({ x: 1 }); __game.steps(120);
    return { peak: y0 - minY, x: g.p.x, wallX: 8 * 48 - g.p.w / 2 };
  });
  expect(r.peak).toBeLessThan(2 * 48); // the ceiling is 3 tiles above the feet and Rex is REX.h px tall
  expect(r.x).toBeCloseTo(r.wallX, 3);
});

test('falling into a pit respawns at the start or the last checkpoint', async ({ page }) => {
  await customMap(page, [
    '                ',
    '                ',
    '  P   C         ',
    '#########   ####',
    '#########   ####',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G; __game.input({ x: 1 }); let n = 0;
    while (!g.fallT && n++ < 600) __game.steps(1);
    const fell = g.falls; __game.input({}); __game.steps(80);
    return { fell, x: g.p.x, cp: g.L.cps[0].x, on: g.L.cps[0].on };
  });
  expect(r.fell).toBe(1);
  expect(r.on).toBe(true);
  expect(r.x).toBe(r.cp);
});
