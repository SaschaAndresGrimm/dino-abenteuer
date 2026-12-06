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

test('the Farntopf: run held picks it up, letting go sets it down on the ground, it bounces, a respawn sends it home', async ({ page }) => {
  await customMap(page, FLAT(' P   J                        '));
  const r = await page.evaluate(() => {
    const g = __game.G, s = g.L.springs[0], x0 = s.x;
    __game.input({ x: 1, run: true }); for (let i = 0; i < 40 && !g.p.held; i++) __game.steps(1);
    const held = g.p.held === s && s.carried; __game.steps(30);
    __game.input({ x: 0 }); __game.steps(1);
    const set = !s.carried && !g.p.held && s.y === g.p.y && s.x > x0 + 48;
    // jump onto it from above: a bounce
    g.p.x = s.x; g.p.vx = 0; g.p.y = s.y - 200; g.p.py = g.p.y; g.p.vy = 300; g.p.onGround = false; g.prevJump = true; __game.input({ jump: true }); let minVy = 0; // jump held, not a new press
    for (let i = 0; i < 30; i++) { __game.steps(1); minVy = Math.min(minVy, g.p.vy); }
    g.hearts = 1; hurt(g.p.x); __game.steps(80); // out of hearts: respawn, the pot goes home
    return { held, set, minVy, held2: !!g.p.held, home: s.x === x0 };
  });
  expect(r.held).toBe(true); expect(r.set).toBe(true);
  expect(r.minVy).toBeLessThan(-1000); // the held-jump bounce
  expect(r.home).toBe(true);
});

test('1-2: the stone ledge over the start is reached with the Farntopf, not with a plain double jump', async ({ page }) => {
  const r = await page.evaluate(() => {
    const T = 48, attempt = usePot => { // drop onto the pot (or the bare ground) with jump held, double-jump near the top, steer onto the ledge
      __game.start('w1-2'); const g = __game.G, p = g.p, pot = g.L.springs.find(s => s.pot);
      pot.x = usePot ? 9.5 * T : 30 * T;
      p.x = 9.5 * T; p.y = 10 * T; p.py = p.y; p.vy = 200; p.onGround = false; g.prevJump = true; let best = 99, jumped = !usePot;
      for (let i = 0; i < 240; i++) {
        const inp = { x: p.y < 3.2 * T ? -1 : 0, jump: true };
        if (!usePot && p.onGround && !jumped) { inp.jumpEdge = true; jumped = true; } // the plain try: a full jump from the ground
        if (!p.onGround && p.vy > -80 && p.airJumps === 0 && i > 5) inp.jumpEdge = true;
        __game.input(inp); __game.steps(1); best = Math.min(best, p.y / T);
        if (p.onGround && i > 20) break;
      }
      return { top: p.onGround ? p.y / T : null, x: p.x / T, best };
    };
    return { pot: attempt(true), plain: attempt(false) };
  });
  expect(r.pot.top, JSON.stringify(r)).toBe(2); // standing on the SSS ledge (row 2)
  expect(r.plain.best, JSON.stringify(r)).toBeGreaterThan(2.5); // never gets the feet up there
});

test('1-2: a kicked or thrown shell breaks the bright stone in the cannon block and opens the amber tunnel', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.start('w1-2'); const g = __game.G, T = 48, sn = g.L.enemies.find(e => e.kind === 'snail');
    const before = __game.tile(69, 11);
    sn.awake = true; hideSnail(sn); sn.x = 66 * T; sn.y = 12 * T; g.p.x = 30 * T; g.p.inv = 99;
    kickShell(sn, 1); for (let i = 0; i < 60; i++) __game.steps(1);
    return { before, after: __game.tile(69, 11), amberInside: g.L.amber.filter(a => a.y > 11 * T && a.y < 12 * T && a.x > 70 * T && a.x < 74 * T).length };
  });
  expect(r.before).toBe('B'); expect(r.after).toBe(' '); expect(r.amberInside).toBe(4);
});

test('1-1: the stone island past the runway block is reached at Volldampf, not with a plain running double jump', async ({ page }) => {
  const r = await page.evaluate(() => {
    const T = 48, attempt = sprint => {
      __game.start('w1-1'); const g = __game.G, p = g.p; __game.SPRINT.charge = sprint ? 0.95 : 1e9;
      p.x = 187.6 * T; p.y = 6 * T; p.py = p.y; p.vy = 0; p.onGround = true;
      __game.input({ x: 1, run: true }); for (let i = 0; i < 200 && p.x < 199.4 * T; i++) __game.steps(1);
      const full = p.sprint; __game.input({ x: 1, run: true, jump: true, jumpEdge: true }); __game.steps(1); let dj = false;
      for (let i = 0; i < 150; i++) {
        const inp = { x: 1, run: true, jump: true }; if (!dj && p.vy > -60) { inp.jumpEdge = true; dj = true; }
        __game.input(inp); __game.steps(1); if (p.onGround) break;
      }
      return { full, row: p.onGround ? p.y / T : null, x: p.x / T };
    };
    return { sprint: attempt(true), run: attempt(false) };
  });
  expect(r.sprint.full).toBe(true);
  expect(r.sprint.row, JSON.stringify(r)).toBe(5); // on the island
  expect(r.run.row, JSON.stringify(r)).not.toBe(5);
});
