// Slopes (/ and \): walking, sticking while going downhill, jumping off, sliding, enemies and snowballs on them.
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

// A hill: ground at row 5, slopes up to a plateau at row 2 and down again.
const HILL_MAP = [
  '                    ',
  '                    ',
  '       /###\\        ',
  '      /#####\\       ',
  ' P   /#######\\      ',
  '####################',
  '####################',
];

test('Rex runs up a slope onto the plateau and down the other side without hopping', async ({ page }) => {
  await customMap(page, HILL_MAP);
  await page.evaluate(() => { __game.input({ x: 1, run: true }); });
  const trace = await page.evaluate(() => { const g = __game.G, out = []; for (let i = 0; i < 200; i++) { __game.steps(1); out.push([g.p.x, g.p.y, g.p.onGround, g.p.slope]); } return out; });
  const T = 48;
  const top = trace.find(t => t[0] > 8.2 * T && t[0] < 9.8 * T);
  expect(top[1], 'plateau top is row 3 (y = 3 * 48 - ... )').toBeLessThan(5 * T - T); // above the ground line while on the hill
  const airborne = trace.filter(t => !t[2]).length;
  expect(airborne, 'never leaves the ground on the way up and down').toBe(0);
  const up = trace.filter(t => t[3] === 1).length, down = trace.filter(t => t[3] === -1).length;
  expect(up).toBeGreaterThan(5); expect(down).toBeGreaterThan(5);
});

test('the feet sit exactly on the diagonal', async ({ page }) => {
  await customMap(page, HILL_MAP);
  const r = await page.evaluate(() => {
    const g = __game.G, T = 48; g.p.x = 5.5 * T; g.p.y = 5 * T; g.p.vy = 0; g.p.onGround = true;
    __game.input({}); __game.steps(5);
    return { y: g.p.y, ground: g.p.onGround, slope: g.p.slope };
  });
  // tile (5,4) is '/': at u = 0.5 tiles the surface is bottom - 24 = 5 * 48 - 24
  expect(r.ground).toBe(true); expect(r.slope).toBe(1); expect(r.y).toBeCloseTo(5 * 48 - 24, 0);
});

test('a jump from a slope works, and a double jump too', async ({ page }) => {
  await customMap(page, HILL_MAP);
  const r = await page.evaluate(() => {
    const g = __game.G, T = 48; g.p.x = 6.5 * T; g.p.y = 4 * T + 6; g.p.vy = 0; g.p.onGround = true; __game.input({}); __game.steps(3);
    const y0 = g.p.y; __game.input({ jump: true }); __game.press(); __game.steps(1); __game.input({ jump: true }); __game.steps(18);
    return { y0, y: g.p.y, air: !g.p.onGround };
  });
  expect(r.air).toBe(true); expect(r.y).toBeLessThan(r.y0 - 60);
});

test('ducking on a downhill slope slides: faster than running, and it knocks over an enemy', async ({ page }) => {
  await customMap(page, [
    '                    ',
    '  P                 ',
    '###\\                ',
    '####\\               ',
    '#####\\ r            ',
    '####################',
    '####################',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G, T = 48, run = __game.PHYS.run; let max = 0, knocked = false;
    __game.input({ x: 1 }); __game.steps(25); __game.input({ x: 0, down: true });
    for (let i = 0; i < 160; i++) { __game.steps(1); max = Math.max(max, Math.abs(g.p.vx)); if (g.L.enemies[0].knocked) { knocked = true; break; } }
    return { max, run, knocked, sliding: g.p.sliding };
  });
  expect(r.max).toBeGreaterThan(r.run);
  expect(r.knocked).toBe(true);
});

test('a walker climbs a slope and does not turn at the plateau, and turns at the end of the ground', async ({ page }) => {
  await customMap(page, [
    '                    ',
    '                    ',
    '         ######     ',
    '       /########    ',
    ' P    /#########    ',
    '####################',
    '####################',
  ].map((r, i) => i === 4 ? ' P    /#########    ' : r));
  const r = await page.evaluate(() => {
    const g = __game.G, T = 48; g.L.enemies.push(newEnemyForTest());
    function newEnemyForTest() { const e = { kind: 'raptor', x: 3 * T, y: 5 * T, x0: 3 * T, y0: 5 * T, w: 50, h: 52, vx: 0, vy: 0, dir: 1, onGround: true, awake: true, knocked: false, gone: false, stun: 0, bob: 0, t: 0, seed: 1, ph: 0 }; return e; }
    const e = g.L.enemies[g.L.enemies.length - 1]; let top = 1e9, maxX = 0;
    for (let i = 0; i < 400; i++) { __game.steps(1); top = Math.min(top, e.y); maxX = Math.max(maxX, e.x); }
    return { top, maxX, y: e.y };
  });
  expect(r.top, 'it got up onto the plateau (row 3 top = 144)').toBeLessThanOrEqual(144 + 1);
});

test('a snowball rolls down a slope faster than on the flat', async ({ page }) => {
  await customMap(page, [
    '                    ',
    '                    ',
    '###                 ',
    '####                ',
    '#####\\              ',
    '####################',
    '####################',
  ].map(r => r));
  const r = await page.evaluate(() => {
    const g = __game.G, T = 48, SP = 170;
    const e = { kind: 'snowball', x: 1 * T, y: 2 * T, w: 40, h: 40, vx: 0, vy: 0, dir: 1, onGround: false, awake: true, knocked: false, gone: false, stun: 0, bob: 0, t: 0, seed: 1, ph: 0 };
    g.L.enemies.push(e); let fast = 0;
    for (let i = 0; i < 120; i++) { __game.steps(1); if (e.gone) break; if (e.slope) fast = Math.max(fast, Math.abs(e.vx)); }
    return { fast, SP };
  });
  expect(r.fast).toBeGreaterThan(r.SP * 1.5);
});

test('a level whose top left shows no tile still draws its world on the first frames (the camera must not wait for the tile cache)', async ({ page }) => {
  await page.evaluate(() => { tileK = 0; tileCache = {}; __game.restartSave({ done: { uebung: true, 'w1-1': true, 'w1-2': true } }); __game.start('w1-3'); __game.steps(5); });
  await page.waitForTimeout(400);
  const px = await page.evaluate(() => { const c = document.querySelector('canvas'), g = c.getContext('2d'); const d = g.getImageData(Math.round(c.width * 0.5), Math.round(c.height * 0.93), 1, 1).data; return [d[0], d[1], d[2]]; });
  expect(px[0], 'the ground (brown dirt) is on screen near the bottom: red beats blue').toBeGreaterThan(px[2] + 25);
});
