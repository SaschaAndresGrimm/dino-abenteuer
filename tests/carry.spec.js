// Packen und Werfen (carry and throw) and Volldampf (the sprint meter).
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

const FLAT = row => ['                              ', '                              ', '                              ', row, '##############################'];

test('run held grabs an idle shell, letting go throws it, it slides and bowls over an enemy', async ({ page }) => {
  await customMap(page, FLAT(' P     l           r          '));
  const r = await page.evaluate(() => {
    const g = __game.G, sn = g.L.enemies[0], rap = g.L.enemies[1]; sn.awake = true; hideSnail(sn);
    g.p.x = sn.x - 70; __game.input({ x: 1, run: true });
    for (let i = 0; i < 40 && !g.p.held; i++) __game.steps(1);
    const held = g.p.held === sn; __game.steps(10);
    const inJaws = Math.abs(sn.x - (g.p.x + g.p.face * (g.p.w / 2 + sn.w * 0.5))) < 2 && !sn.onGround;
    rap.st = 'patrol'; rap.x = g.p.x + 330; rap.awake = true;
    __game.input({ x: 0 }); __game.steps(1); // let go of run: throw
    const thrown = sn.slide === 1 && !g.p.held;
    const a0 = g.amber; for (let i = 0; i < 90; i++) __game.steps(1);
    return { held, inJaws, thrown, raptorDown: rap.knocked || rap.gone, paid: g.amber - a0, hits: g.hits };
  });
  expect(r.held).toBe(true); expect(r.inJaws).toBe(true); expect(r.thrown).toBe(true);
  expect(r.raptorDown).toBe(true); expect(r.paid).toBeGreaterThan(0); expect(r.hits).toBe(0);
});

test('a dizzy critter can be packed and thrown into another one; down sets it down instead', async ({ page }) => {
  await customMap(page, FLAT(' P     w            w         '));
  const r = await page.evaluate(() => {
    const g = __game.G, [a, b] = g.L.enemies; a.awake = b.awake = true;
    a.stun = 2; g.p.x = a.x - 70; __game.input({ x: 1, run: true });
    for (let i = 0; i < 40 && !g.p.held; i++) __game.steps(1);
    const held = g.p.held === a;
    __game.input({ x: 0, down: true }); __game.steps(1); // down + let go: set it down gently
    const setDown = !g.p.held && !a.thrown && !a.knocked && a.stun > 0;
    g.p.x = a.x - 70; __game.steps(30); __game.input({ x: 1, run: true }); for (let i = 0; i < 60 && !g.p.held; i++) __game.steps(1);
    const again = g.p.held === a;
    b.stun = 0; b.x = g.p.x + 300; __game.input({ x: 0 }); __game.steps(1);
    const flying = !!a.thrown; for (let i = 0; i < 60; i++) __game.steps(1);
    return { held, setDown, again, flying, bothDown: (a.knocked || a.gone) && (b.knocked || b.gone), hits: g.hits };
  });
  expect(r.held).toBe(true); expect(r.setDown).toBe(true); expect(r.again).toBe(true);
  expect(r.flying).toBe(true); expect(r.bothDown).toBe(true); expect(r.hits).toBe(0);
});

test('a carried critter wriggles free after a while and a thrown shell bumps a switch block', async ({ page }) => {
  await customMap(page, ['                              ', '                              ', '                     N        ', ' P   w   l         X n        ', '##############################']);
  const r = await page.evaluate(() => {
    const g = __game.G, [w, sn] = g.L.enemies; w.awake = sn.awake = true; w.stun = 2; hideSnail(sn); sn.shellT = 30; // a parked shell
    g.p.x = w.x - 60; __game.input({ x: 1, run: true }); for (let i = 0; i < 40 && !g.p.held; i++) __game.steps(1);
    const held = g.p.held === w; __game.input({ x: 0, run: true }); __game.steps(60 * 7); // CARRY.max is 6 s
    const free = !g.p.held && !w.knocked;
    // a shell thrown at the switch block flips it
    w.gone = true; sn.shellT = 8; g.p.x = sn.x - 60; g.p.y = sn.y; g.p.inv = 0; __game.input({ x: 1, run: true });
    for (let i = 0; i < 40 && !g.p.held; i++) __game.steps(1);
    const sw0 = !!g.L.sw; __game.input({ x: 0 }); for (let i = 0; i < 100; i++) __game.steps(1);
    return { held, free, flipped: !!g.L.sw !== sw0 };
  });
  expect(r.held).toBe(true); expect(r.free).toBe(true); expect(r.flipped).toBe(true);
});

test('Volldampf: running flat out fills the meter, then Rex is faster and jumps higher; slowing down drains it', async ({ page }) => {
  await customMap(page, ['                                                                                ', ...Array(8).fill('                                                                                '), ' P                                                                              ', '################################################################################']);
  const r = await page.evaluate(() => {
    const g = __game.G, P = __game.PHYS; __game.input({ x: 1, run: true }); __game.steps(40);
    const early = { sprint: g.p.sprint, vx: g.p.vx };
    __game.steps(50); const sprint = g.p.sprint, vx = g.p.vx;
    const y0 = g.p.y; let minY = y0; __game.input({ x: 1, run: true, jump: true, jumpEdge: true });
    for (let i = 0; i < 70; i++) { __game.steps(1); minY = Math.min(minY, g.p.y); }
    __game.input({}); __game.steps(80);
    return { early, sprint, vx, run: P.run, height: (y0 - minY) / 48, drained: !g.p.sprint && g.p.dash < 0.1 };
  });
  expect(r.early.sprint).toBe(false); expect(r.early.vx).toBeCloseTo(r.run, 0); // the run speed itself is unchanged
  expect(r.sprint).toBe(true); expect(r.vx).toBeGreaterThan(r.run + 50);
  expect(r.height).toBeGreaterThan(5.4); // a running jump is about 5.1
  expect(r.drained).toBe(true);
});
