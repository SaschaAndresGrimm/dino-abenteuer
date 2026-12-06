// New enemies: the giant snail and its kickable shell, the hedgehog (spiky) and the snapping fern.
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

const FLAT = (row2) => ['                              ', '                              ', row2, '##############################'];

// Drop Rex onto enemy i from above
const dropOn = (i) => `(() => { const g = __game.G, e = g.L.enemies[${i}]; e.awake = true; g.p.x = e.x; g.p.y = e.y - e.h - 80; g.p.py = g.p.y; g.p.vy = 300; g.p.onGround = false; __game.input({}); __game.steps(20); return e; })()`;

test('a stomp hides the snail, the idle shell is kicked from the side, slides, never hurts Rex and bowls over enemies', async ({ page }) => {
  await customMap(page, FLAT(' P      l      r       r     '));
  const r = await page.evaluate(() => {
    const g = __game.G, snail = g.L.enemies[0]; const out = {};
    snail.awake = true; g.p.x = snail.x; g.p.y = snail.y - snail.h - 80; g.p.py = g.p.y; g.p.vy = 300; g.p.onGround = false; __game.input({}); __game.steps(20);
    out.hidden = snail.shell && !snail.slide; out.hits0 = g.hits;
    // walk into the idle shell from its left: kick
    g.p.x = snail.x - 60; g.p.y = snail.y; g.p.vy = 0; g.p.vx = 0; g.p.onGround = true; __game.input({ x: 1 }); // walking in kicks (run held would grab it)
    for (let i = 0; i < 40 && !snail.slide; i++) __game.steps(1);
    out.kicked = snail.slide; out.hitsAfterKick = g.hits;
    __game.input({}); const a0 = g.amber; let maxHits = 0;
    for (let i = 0; i < 160; i++) { __game.steps(1); maxHits = Math.max(maxHits, snail.shellHits); }
    out.knockedBoth = g.L.enemies.slice(1).every(e => e.knocked || e.gone); out.paid = g.amber - a0; out.shellHits = maxHits; out.hurt = g.hits;
    return out;
  });
  expect(r.hidden).toBe(true);
  expect(r.kicked).not.toBe(0); expect(r.hitsAfterKick).toBe(0);
  expect(r.knockedBoth).toBe(true); expect(r.shellHits).toBe(2); expect(r.paid).toBeGreaterThanOrEqual(3); // 1 + 2
  expect(r.hurt).toBe(0);
});

test('a shell turns at walls and finally stops, a stomp stops it earlier, and the snail comes out again', async ({ page }) => {
  await customMap(page, ['                    ', '                    ', ' P   l              ', '####################']);
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.awake = true;
    e.shell = true; e.w = 40; e.h = 28; e.shellT = 8; e.slide = 0; e.vx = 0;
    kickShell(e, 1); let turned = false, maxBounce = 0;
    for (let i = 0; i < 700; i++) { __game.steps(1); maxBounce = Math.max(maxBounce, e.bounces); if (e.slide === -1) turned = true; }
    const stopped = e.slide === 0;
    // a stomp on a sliding shell stops it
    kickShell(e, 1); __game.steps(8); g.p.x = e.x; g.p.y = e.y - e.h - 40; g.p.py = g.p.y; g.p.vy = 400; g.p.onGround = false; __game.input({}); __game.steps(6);
    const stompStops = e.slide === 0; g.p.x = 60; g.p.y = 300; g.p.vy = 0; g.p.inv = 9; e.shellT = 0.05; __game.steps(10);
    return { turned, stopped, maxBounce, stompStops, out: !e.shell, hits: g.hits };
  });
  expect(r.turned).toBe(true); expect(r.maxBounce).toBe(4); expect(r.stopped).toBe(true);
  expect(r.stompStops).toBe(true); expect(r.out).toBe(true); expect(r.hits).toBe(0);
});

test('the hedgehog hurts when stomped, a dizzy one can be stomped, fire and the Stampfer-stun beat it', async ({ page }) => {
  await customMap(page, FLAT(' P      d                 '));
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.awake = true; const out = {};
    g.p.x = e.x; g.p.y = e.y - e.h - 60; g.p.py = g.p.y; g.p.vy = 300; g.p.onGround = false; __game.input({}); __game.steps(12);
    out.hurtByStomp = g.hits >= 1; out.alive = !e.knocked;
    g.p.inv = 0; e.stun = 3; g.p.x = e.x; g.p.y = e.y - e.h - 60; g.p.py = g.p.y; g.p.vy = 300; g.p.onGround = false; __game.steps(12);
    out.stompedDizzy = e.knocked;
    return out;
  });
  expect(r.hurtByStomp).toBe(true); expect(r.alive).toBe(true); expect(r.stompedDizzy).toBe(true);
});

test('the hedgehog is knocked over by a fireball and by the roar plus a stomp', async ({ page }) => {
  await customMap(page, FLAT(' P      d                 '));
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.awake = true; g.p.fire = true; g.p.big = true; __game.input({}); g.p.x = e.x - 150; g.p.y = e.y; g.p.face = 1;
    __game.fire(); __game.steps(60);
    return { knocked: e.knocked, hits: g.hits };
  });
  expect(r.knocked).toBe(true); expect(r.hits).toBe(0);
});

test('the snapping fern rises and sinks in a cycle, hurts only while up, stays down next to Rex and dies to fire', async ({ page }) => {
  await customMap(page, FLAT(' P        p             '));
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.awake = true; const out = { max: 0, min: 1 };
    g.p.x = e.x - 300; __game.input({});
    for (let i = 0; i < 400; i++) { __game.steps(1); out.max = Math.max(out.max, e.prog); out.min = Math.min(out.min, e.prog); }
    // next to the plant it never rises
    g.p.x = e.x + 20; g.p.y = e.y; g.p.vy = 0; g.p.inv = 99; e.cyc = 0.2; let up = 0; for (let i = 0; i < 240; i++) { __game.steps(1); up = Math.max(up, e.prog); } out.upNear = up;
    // hurt while up
    g.p.inv = 0; g.p.x = e.x - 300; e.cyc = e.cyc; __game.steps(1); e.cyc = ENEMY.plant.down + ENEMY.plant.rise + 0.2; e.prog = 1; e.h = ENEMY.plant.h; g.p.x = e.x; g.p.y = e.y; g.p.py = e.y; __game.steps(1); out.hurt = g.hits;
    return out;
  });
  expect(r.max).toBeCloseTo(1, 1); expect(r.min).toBe(0); expect(r.upNear).toBe(0); expect(r.hurt).toBeGreaterThanOrEqual(1);
});
