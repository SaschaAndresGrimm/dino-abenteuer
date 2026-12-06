// Phase 2: blocks, the Glut-Ei, enemies, stomping, hearts.
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

// Rex starts under the block in column 2; blocks sit 3 rows above the ground row.
const under = c => [
  '          ',
  '          ',
  '          ',
  `  ${c}       `,
  '          ',
  '          ',
  '  P       ',
  '##########',
];

test('an amber block pays one amber and turns into a used block', async ({ page }) => {
  await customMap(page, under('A'));
  const r = await page.evaluate(() => {
    __game.input({ jump: true, jumpEdge: true }); __game.steps(40); __game.input({}); __game.steps(40);
    return { amber: __game.G.amber, tile: __game.tile(2, 3), total: __game.G.L.amberTotal };
  });
  expect(r).toEqual({ amber: 1, tile: 'U', total: 1 });
});

test('the egg block releases a Glut-Ei; taking it makes Rex big', async ({ page }) => {
  await customMap(page, under('E'));
  const r = await page.evaluate(() => {
    const g = __game.G; __game.input({ jump: true, jumpEdge: true }); __game.steps(40); __game.input({}); __game.steps(60);
    const egg = g.L.items.find(i => i.kind === 'egg');
    const before = { big: g.p.big, h: g.p.h };
    __game.input({ x: 1 }); __game.steps(30); __game.input({ x: -1 }); __game.steps(60); // walk off and back over the egg
    return { egg: !!egg, before, big: g.p.big, h: g.p.h, tile: __game.tile(2, 3), small: __game.REX.h, bigH: __game.REX_BIG.h };
  });
  expect(r.egg).toBe(true);
  expect(r.before).toEqual({ big: false, h: r.small });
  expect(r.big).toBe(true);
  expect(r.h).toBe(r.bigH);
  expect(r.tile).toBe('U');
});

test('brittle blocks only break for big Rex', async ({ page }) => {
  await customMap(page, under('B'));
  const small = await page.evaluate(() => { __game.input({ jump: true, jumpEdge: true }); __game.steps(40); __game.input({}); __game.steps(40); return __game.tile(2, 3); });
  expect(small).toBe('B');
  const big = await page.evaluate(() => { const g = __game.G; g.p.big = true; g.p.h = __game.REX_BIG.h; g.p.w = __game.REX_BIG.w; __game.input({ jump: true, jumpEdge: true }); __game.steps(40); __game.input({}); __game.steps(40); return __game.tile(2, 3); });
  expect(big).toBe(' ');
});

const ARENA = e => [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  `  P       ${e}         `,
  '####################',
];

test('stomping a wētā bounces Rex and sends it tumbling; no heart lost', async ({ page }) => {
  await customMap(page, ARENA('w'));
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.t = 99; // keep it still
    g.p.x = e.x; g.p.y = e.y - 120; g.p.vy = 300; g.p.onGround = false; __game.input({}); __game.steps(1);
    let n = 0; while (!e.knocked && n++ < 30) __game.steps(1);
    return { knocked: e.knocked, vy: g.p.vy, hearts: g.hearts, max: g.maxH };
  });
  expect(r.knocked).toBe(true);
  expect(r.vy).toBeLessThan(0);
  expect(r.hearts).toBe(r.max);
});

test('touching a raptor from the side costs one heart, then Rex blinks and is safe for a moment', async ({ page }) => {
  await customMap(page, ARENA('r'));
  const r = await page.evaluate(() => {
    const g = __game.G; __game.input({ x: 1 }); let n = 0;
    while (g.hits === 0 && n++ < 400) __game.steps(1);
    const after = g.hearts, inv = g.p.inv; __game.steps(30);
    return { after, inv, hearts: g.hearts, max: g.maxH };
  });
  expect(r.after).toBe(r.max - 1);
  expect(r.inv).toBeGreaterThan(1);
  expect(r.hearts).toBe(r.max - 1);
});

test('big Rex shrinks instead of losing a heart', async ({ page }) => {
  await customMap(page, ARENA('r'));
  const r = await page.evaluate(() => {
    const g = __game.G; g.p.big = true; g.p.h = __game.REX_BIG.h; g.p.w = __game.REX_BIG.w; __game.input({ x: 1 }); let n = 0;
    while (g.hits === 0 && n++ < 400) __game.steps(1);
    return { big: g.p.big, h: g.p.h, hearts: g.hearts, max: g.maxH, small: __game.REX.h };
  });
  expect(r).toEqual({ big: false, h: r.small, hearts: r.max, max: r.max, small: r.small });
});

test('a fall costs a heart; the last heart lost is a knock-out that puts back the loose amber picked up since the checkpoint', async ({ page }) => {
  await customMap(page, [
    '                         ',
    '                         ',
    '                         ',
    '                         ',
    '  Po C oo                ',
    '##########   ############',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G; __game.input({ x: 1 }); let n = 0;
    while (g.falls === 0 && n++ < 600) __game.steps(1); // picks up the amber before and after the checkpoint, then runs into the pit
    const got = g.amber, cp = g.L.cps[0].on;
    __game.input({}); __game.steps(80);
    const afterFall = { hearts: g.hearts, amber: g.amber, kos: g.kos };
    g.hearts = 1; __game.input({ x: 1 }); n = 0;
    while (g.falls === 1 && n++ < 600) __game.steps(1); // the last heart goes in the pit
    __game.input({}); __game.steps(80);
    return { got, cp, afterFall, max: g.maxH, kos: g.kos, hearts: g.hearts, amber: g.amber, back: g.L.amber.filter(a => !a.got).length };
  });
  expect(r.got).toBe(3); expect(r.cp).toBe(true);
  expect(r.afterFall).toEqual({ hearts: r.max - 1, amber: 3, kos: 0 }); // a plain fall keeps the amber
  expect(r.kos).toBe(1); expect(r.hearts).toBe(r.max);
  expect(r.amber).toBe(1); expect(r.back).toBe(2); // the two after the checkpoint lie in their place again
});

test('out of hearts: back to the checkpoint with full hearts', async ({ page }) => {
  await customMap(page, [
    '                    ',
    '                    ',
    '                    ',
    '                    ',
    '  P C     r         ',
    '####################',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G; __game.input({ x: 1 }); __game.steps(30); // pass the checkpoint
    const cp = g.L.cps[0].on;
    g.hearts = 1; let n = 0;
    while (g.kos === 0 && n++ < 400) __game.steps(1);
    __game.input({}); __game.steps(80);
    return { cp, kos: g.kos, hearts: g.hearts, max: g.maxH, x: g.p.x, cpx: g.L.cps[0].x };
  });
  expect(r.cp).toBe(true);
  expect(r.kos).toBe(1);
  expect(r.hearts).toBe(r.max);
  expect(r.x).toBe(r.cpx);
});

test('enemies turn at ledges and walls instead of walking off', async ({ page }) => {
  await customMap(page, [
    '                         ',
    '                         ',
    '                         ',
    '            w      r     ',
    '          ######  ####   ',
    '                         ',
    '                         ',
    '  P                      ',
    '#########################',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G, low = g.L.enemies.map(() => 0); __game.input({});
    for (let i = 0; i < 60 * 12; i++) { __game.steps(1); g.L.enemies.forEach((e, j) => { low[j] = Math.max(low[j], e.y); }); } // the lowest point each one reached (a wētā is often mid-hop)
    return g.L.enemies.map((e, j) => ({ kind: e.kind, gone: e.gone, ty: Math.round(low[j] / 48) }));
  });
  for (const e of r) expect(e, JSON.stringify(e)).toMatchObject({ gone: false, ty: 4 });
});

test('bumping a block knocks the enemy standing on it', async ({ page }) => {
  await customMap(page, [
    '          ',
    '          ',
    '  w       ',
    '  U       ',
    '          ',
    '          ',
    '  P       ',
    '##########',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.t = 99;
    __game.input({ jump: true, jumpEdge: true }); __game.steps(40);
    return { knocked: e.knocked, hearts: g.hearts, max: g.maxH };
  });
  expect(r.knocked).toBe(true);
  expect(r.hearts).toBe(r.max);
});
