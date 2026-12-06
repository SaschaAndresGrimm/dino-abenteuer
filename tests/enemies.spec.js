// Enemies that think: the raptor charges after a warning, the wētā hops at Rex, the ptero swoops, the spitter lobs ice, the beetle needs the Stampfer.
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

const FLAT = row => ['                                        ', '                                        ', '                                        ', row, '########################################'];
const put = (x, face = 1) => `(() => { const g = __game.G; g.p.x = ${x}; g.p.vx = 0; g.p.inv = 99; g.hearts = 3; g.p.face = ${face}; g.cam.x = 0; __game.input({}); })()`;

test('the raptor crouches with a warning, charges in a straight line, pants and goes back to patrolling', async ({ page }) => {
  await customMap(page, FLAT(' P                  r                   '));
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.awake = true; e.dir = -1; g.p.inv = 99; g.p.x = e.x - 5 * 48; // Rex 5 tiles to its left, it looks at him
    const seen = {}; let teleVx = null, chargeVx = 0, x0 = e.x, maxX = e.x;
    for (let i = 0; i < 400; i++) {
      __game.steps(1); g.p.x = Math.min(g.p.x, e.x - 5 * 48); g.p.vx = 0; // keep Rex out of the way
      seen[e.st] = (seen[e.st] || 0) + 1; if (e.st === 'tele' && teleVx === null) teleVx = e.vx; if (e.st === 'charge') chargeVx = Math.max(chargeVx, Math.abs(e.vx));
    }
    return { seen, teleVx, chargeVx, tele: ENEMY.raptor.tele, charge: ENEMY.raptor.charge };
  });
  expect(r.seen.tele).toBeGreaterThan(20); expect(r.teleVx).toBe(0); // it stands still while it warns
  expect(r.chargeVx).toBe(r.charge); expect(r.seen.charge).toBeGreaterThan(10); expect(r.seen.rest).toBeGreaterThan(10); expect(r.seen.patrol).toBeGreaterThan(10);
});

test('a charging raptor stops at a ledge and a roar cancels the charge', async ({ page }) => {
  await customMap(page, ['                    ', '                    ', '                    ', ' P       r          ', '###########         ']);
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.awake = true; e.dir = -1; g.p.inv = 99; g.p.x = e.x - 4 * 48; g.p.y = e.y; g.p.vx = 0; g.p.vy = 0;
    e.dir = 1; e.st = 'charge'; e.t = 5; e.x = 9 * 48 + 24; // facing the cliff at the right
    let off = false; for (let i = 0; i < 120; i++) { __game.steps(1); if (e.y > 5 * 48) off = true; }
    return { off, st: e.st, x: e.x };
  });
  expect(r.off).toBe(false); expect(['rest', 'patrol']).toContain(r.st);
  const r2 = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.st = 'tele'; e.t = 0.5; e.tele = 0.5; e.stun = 2; __game.steps(2);
    return { st: e.st, tele: e.tele };
  });
  expect(r2.st).toBe('patrol'); expect(r2.tele).toBe(0);
});

test('a wētā hops towards Rex when he is close and strolls otherwise', async ({ page }) => {
  await customMap(page, FLAT(' P              w                       '));
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.awake = true; g.p.inv = 99; g.p.x = e.x - 4 * 48; g.p.vx = 0; e.dir = 1; // walking away, Rex behind it
    const x0 = e.x, d0 = Math.abs(e.x - g.p.x); for (let i = 0; i < 90; i++) { __game.steps(1); g.p.x = Math.min(g.p.x, e.x - 100); }
    return { closer: d0 - Math.abs(e.x - g.p.x), dir: e.dir };
  });
  expect(r.dir).toBe(-1);
  const far = await page.evaluate(() => { const g = __game.G, e = g.L.enemies[0]; g.p.x = e.x - 20 * 48; e.dir = 1; const d = ENEMY.weta.sight; return d < 20 * 48; });
  expect(far).toBe(true);
});

test('the ptero hovers with a warning, swoops down at Rex, climbs back home and waits', async ({ page }) => {
  await customMap(page, ['                    ', ' v                  ', '                    ', '                    ', '                    ', ' P                  ', '####################']);
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.awake = true; g.p.inv = 99; g.p.x = e.x + 40; g.p.y = 5 * 48 + 48; g.p.py = g.p.y;
    const seen = {}; let lowest = e.y, hits0 = g.hits;
    for (let i = 0; i < 420; i++) { __game.steps(1); g.p.x = e.x0 + 40; g.p.y = 6 * 48; g.p.vx = 0; g.p.vy = 0; seen[e.st] = (seen[e.st] || 0) + 1; lowest = Math.max(lowest, e.y); }
    return { seen, dive: lowest - e.y0, back: Math.hypot(e.x - e.x0, e.y - e.y0) };
  });
  expect(r.seen.tele).toBeGreaterThan(20); expect(r.seen.dive).toBeGreaterThan(3); expect(r.seen.back).toBeGreaterThan(3); expect(r.dive).toBeGreaterThan(80);
});

test('the spitter swells its cheeks, lobs an ice ball that lands near Rex', async ({ page }) => {
  await customMap(page, FLAT(' P                c                     '));
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.awake = true; g.p.inv = 0; g.p.x = e.x - 6 * 48; g.p.vx = 0;
    let shots = 0, teleSeen = false, hurt = 0, landed = null;
    for (let i = 0; i < 260; i++) { __game.steps(1); g.p.vx = 0; if (e.st === 'tele') teleSeen = true; shots = Math.max(shots, g.spits.length); if (g.hits > hurt) hurt = g.hits; }
    return { teleSeen, shots, hurt };
  });
  expect(r.teleSeen).toBe(true); expect(r.shots).toBeGreaterThan(0);
  // a ball aimed at a standing Rex hurts him; one that misses bursts on the ground
  const r2 = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; g.p.inv = 0; g.hits = 0; g.p.x = e.x - 6 * 48; g.p.vx = 0; e.stun = 0; e.st = 'idle'; e.cool = 0; g.spits = [];
    spit(e, ENEMY.spitter); e.stun = 99; const n = g.spits.length; for (let i = 0; i < 90; i++) { __game.steps(1); g.p.vx = 0; }
    return { n, left: g.spits.length, hits: g.hits };
  });
  expect(r2.n).toBe(1); expect(r2.left).toBe(0); expect(r2.hits).toBe(1);
});

test('the shield beetle: a stomp bounces off (Klong), only the Stampfer or a stun beats it, the side hurts', async ({ page }) => {
  await customMap(page, FLAT(' P         a                           '));
  const r = await page.evaluate(() => {
    const g = __game.G, e = g.L.enemies[0]; e.awake = true; g.p.inv = 0; const out = {};
    g.p.x = e.x; g.p.y = e.y - e.h - 70; g.p.py = g.p.y; g.p.vy = 400; g.p.onGround = false; __game.input({}); __game.steps(14);
    out.stompAlive = !e.knocked && !e.gone; out.stompHits = g.hits; out.bounced = g.p.vy < 0 || g.p.y < e.y - e.h;
    g.p.x = e.x; g.p.y = e.y - e.h - 120; g.p.py = g.p.y; g.p.vy = 0; g.p.onGround = false; g.p.vx = 0; g.p.pound = 'fall'; g.p.vy = 1250; const a0 = g.amber; __game.input({ down: true }); __game.steps(10);
    out.poundKilled = e.knocked; out.paid = g.amber - a0;
    return out;
  });
  expect(r.stompAlive).toBe(true); expect(r.stompHits).toBe(0); expect(r.bounced).toBe(true);
  expect(r.poundKilled).toBe(true); expect(r.paid).toBeGreaterThanOrEqual(4);
  const r2 = await page.evaluate(() => { // touching it from the side hurts; a dizzy beetle can be stomped
    const g = __game.G; __game.restartSave(); __game.start({ name: 'T', map: ['                    ', '                    ', '                    ', ' P    a             ', '####################'] });
    const G2 = __game.G, e = G2.L.enemies[0]; e.awake = true; G2.p.inv = 0; G2.p.x = e.x - 30; G2.p.vx = 0; __game.input({ x: 1 }); __game.steps(30);
    const sideHurt = G2.hits;
    G2.p.inv = 0; e.stun = 2; G2.p.x = e.x; G2.p.y = e.y - e.h - 70; G2.p.py = G2.p.y; G2.p.vy = 400; G2.p.onGround = false; __game.input({}); __game.steps(14);
    return { sideHurt, stunStomped: e.knocked };
  });
  expect(r2.sideHurt).toBeGreaterThan(0); expect(r2.stunStomped).toBe(true);
});

test('the hollow trunk in 1-3 can only be passed by ducking', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave(); __game.start('w1-3'); const g = __game.G, p = g.p; for (const e of g.L.enemies) e.gone = true;
    const go = (down, n) => { p.x = 196 * 48; p.y = g.L.goal.y; p.vx = 0; p.vy = 0; p.onGround = true; p.inv = 99; for (let i = 0; i < n; i++) { __game.input({ x: 1, down }); __game.steps(1); } return p.x; };
    const standing = go(false, 200), crawling = go(true, 400);
    return { standing, crawling, trunkEnd: 205 * 48 };
  });
  expect(r.standing).toBeLessThan(200 * 48); // blocked at the foot of the trunk
  expect(r.crawling).toBeGreaterThan(r.trunkEnd); // crawled all the way through
});
