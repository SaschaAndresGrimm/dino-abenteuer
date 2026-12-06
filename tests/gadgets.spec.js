// The level toolbox (js/gadgets.js): movers and lifts, falling branches, bounce ferns, switch blocks, hidden blocks, walls you
// can walk through, Glutfunken, the snow cannon and the set pieces (giant snowball chase, rising water, boss-arena bridges).
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

const FLAT = '##############################################################';
// Inside the page: put Rex at (x, y) (feet), falling slowly, so the next steps land him.
const place = () => (p, x, y, vy = 60) => { p.x = x; p.y = y; p.py = y; p.vx = 0; p.vy = vy; p.onGround = false; p.pound = null; };

test('a horizontal mover carries Rex, a lift takes him up', async ({ page }) => {
  const r = await page.evaluate(`(() => { const put = (${place})();
    __game.start({ name: 'T', map: ['', '', '', '', '', '  P   HH        ', '', '', '', '   V', '', '', '${FLAT}'] }); const g = __game.G, p = g.p, T = 48;
    const h = g.L.plats.find(q => q.kind === 'H'), v = g.L.plats.find(q => q.kind === 'V');
    __game.input({}); put(p, h.x + h.w / 2, h.y - 2); __game.steps(2);
    const onH = p.plat === h, x0 = p.x; __game.steps(60);
    const moved = p.x - x0, stillOn = p.plat === h;
    put(p, v.x + v.w / 2, v.y - 2); __game.steps(2); const onV = p.plat === v, y0 = p.y; __game.steps(60);
    return { onH, moved: Math.round(moved), stillOn, onV, rose: Math.round(y0 - p.y), vOn: p.plat === v }; })()`);
  expect(r.onH).toBe(true);
  expect(r.stillOn).toBe(true);
  expect(r.moved).toBeGreaterThan(80); // about MOVER.speed px in one second
  expect(r.onV).toBe(true);
  expect(r.vOn).toBe(true);
  expect(r.rose).toBeGreaterThan(80);
});

test('a dry branch shakes, drops and grows back once Rex is off it', async ({ page }) => {
  const r = await page.evaluate(`(() => { const put = (${place})();
    __game.start({ name: 'T', map: ['', '', '', '', '', '  P      LL', '', '', '', '', '', '', '#######      ###########'] }); const g = __game.G, p = g.p;
    const b = g.L.plats[0]; __game.input({}); put(p, b.x + b.w / 2, b.y - 2); __game.steps(2);
    const states = [b.state]; __game.steps(30); states.push(b.state);
    put(p, 3 * 48, 12 * 48, 0); p.onGround = true; // step off onto the ground
    let n = 0; while (b.state !== 'gone' && n++ < 300) __game.steps(1); states.push(b.state);
    n = 0; while (b.state !== 'idle' && n++ < 600) __game.steps(1); states.push(b.state);
    return { states, back: b.y === b.y0 }; })()`);
  expect(r.states).toEqual(['shake', 'fall', 'gone', 'idle']);
  expect(r.back).toBe(true);
});

test('a bounce fern throws Rex higher than a jump, higher with jump held, highest from a Stampfer', async ({ page }) => {
  const r = await page.evaluate(`(() => { const put = (${place})();
    const run = setup => { __game.start({ name: 'T', map: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '  P      j', '${FLAT}'] });
      const g = __game.G, p = g.p, s = g.L.springs[0]; setup(g, p, s); let top = p.y;
      for (let i = 0; i < 120; i++) { __game.steps(1); top = Math.min(top, p.y); } __game.input({}); return Math.round((15 * 48 - top) / 48 * 10) / 10; };
    const jump = run((g, p) => { __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({ jump: true }); });
    const plain = run((g, p, s) => { __game.input({}); put(p, s.x, s.y - 60, 200); });
    const held = run((g, p, s) => { __game.input({ jump: true }); put(p, s.x, s.y - 60, 200); });
    const pound = run((g, p, s) => { __game.input({ jump: true }); put(p, s.x, s.y - 60, 1250); p.pound = 'fall'; });
    return { jump, plain, held, pound }; })()`);
  expect(r.plain).toBeGreaterThan(r.jump);
  expect(r.held).toBeGreaterThan(r.plain);
  expect(r.pound).toBeGreaterThan(r.held);
});

test('a switch block swaps the red and blue blocks and pushes Rex out of a block that turns solid', async ({ page }) => {
  const r = await page.evaluate(`(() => { const put = (${place})();
    __game.start({ name: 'T', map: ['', '', '', '', '', '', '', '    X', '', '', '  P       N   n', '${FLAT}'] }); const g = __game.G, p = g.p, L = g.L;
    const solidAt = (tx, ty) => __game.solid(tx * 48 + 4, ty * 48 + 4);
    const before = { red: solidAt(10, 10), blue: solidAt(14, 10) };
    put(p, 4.5 * 48, 11 * 48, 0); p.onGround = true; __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({ jump: true });
    let n = 0; while (!L.sw && n++ < 60) __game.steps(1); __game.input({}); __game.steps(60);
    const after = { red: solidAt(10, 10), blue: solidAt(14, 10) };
    put(p, 14.5 * 48, 11 * 48, 0); p.onGround = true; flipSwitch(L); flipSwitch(L); // blue off, then on again with Rex inside it
    return { before, after, sw: L.sw, inside: bodyInSolid(L, p) }; })()`);
  expect(r.before).toEqual({ red: true, blue: false });
  expect(r.after).toEqual({ red: false, blue: true });
  expect(r.sw).toBe(true);
  expect(r.inside).toBe(false);
});

test('a timed switch: blue for switchTime s, a bump starts the clock over, then it flips back by itself; a wall that comes back pushes Rex out sideways; a respawn resets it', async ({ page }) => {
  const r = await page.evaluate(`(() => {
    __game.start({ name: 'T', switchTime: 2, map: ['', '', '', '', '', '', '', '    X', '          N', '          N', '  P       N   n', '${FLAT}'] }); const g = __game.G, p = g.p, L = g.L;
    const out = {}; __game.input({});
    flipSwitch(L); out.on = L.sw; out.t = L.swT;
    __game.steps(60); out.left = Math.round(L.swT * 10) / 10;
    flipSwitch(L); out.restart = L.swT; out.stillOn = L.sw; // a bump while blue never turns it back by hand
    p.x = 10.5 * 48; p.y = 11 * 48; p.py = p.y; p.vx = 0; p.vy = 0; p.onGround = true; p.face = 1; // Rex waits in the red wall's ghost
    __game.steps(130); out.back = L.sw; out.inside = bodyInSolid(L, p); out.moved = Math.abs(p.x - 10.5 * 48) > 20; out.row = Math.round(p.y / 48);
    flipSwitch(L); respawn(); out.reset = [L.sw, L.swT];
    return out; })()`);
  expect(r).toEqual({ on: true, t: 2, left: 1, restart: 2, stillOn: true, back: false, inside: false, moved: true, row: 11, reset: [false, 0] });
});

test('a hidden block lets Rex fall through but stops his head and shows amber; a W wall can be walked through', async ({ page }) => {
  const r = await page.evaluate(`(() => { const put = (${place})();
    __game.start({ name: 'T', map: ['', '', '', '', '', '', '', '    Y', '', '', '  P        W', '${FLAT}'] }); const g = __game.G, p = g.p, L = g.L;
    put(p, 4.5 * 48, 6 * 48, 300); __game.steps(40); const fellThrough = p.y > 8 * 48 && L.grid[7][4] === 'Y';
    put(p, 4.5 * 48, 11 * 48, 0); p.onGround = true; const amber = g.amber;
    __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({ jump: true }); __game.steps(30); __game.input({});
    const shown = L.grid[7][4] === 'U', paid = g.amber - amber;
    put(p, 8 * 48, 11 * 48, 0); p.onGround = true; __game.input({ x: 1 }); __game.steps(110); __game.input({});
    return { fellThrough, shown, paid, through: p.x > 13 * 48 }; })()`);
  expect(r).toEqual({ fellThrough: true, shown: true, paid: 1, through: true });
});

test('Glutfunken: three per level, collected in the level and saved per level', async ({ page }) => {
  const r = await page.evaluate(`(() => { const put = (${place})();
    __game.restartSave(); __game.start('w1-1'); const g = __game.G, p = g.p, L = g.L;
    const total = L.sparks.length, ids = L.sparks.map(s => s.i).sort();
    for (const s of L.sparks) { put(p, s.x, s.y + 20, 0); __game.steps(1); }
    const got = g.sparks.slice(); finishLevel(); __game.steps(2);
    return { total, ids, got, saved: __game.save.sparks['w1-1'], fresh: g.newSparks }; })()`);
  expect(r.total).toBe(3);
  expect(r.ids).toEqual([0, 1, 2]);
  expect(r.got).toEqual([true, true, true]);
  expect(r.saved).toEqual([true, true, true]);
  expect(r.fresh).toBe(3);
});

test("Frostzahn's cannon fires snowballs, and a snowball bowls over a raptor", async ({ page }) => {
  const r = await page.evaluate(`(() => {
    __game.start({ name: 'T', map: ['', '', '', '', '', '', '', '', '', '', '  P          r       s', '${FLAT}'] }); const g = __game.G, p = g.p, L = g.L;
    p.inv = 9999; __game.input({});
    const raptor = L.enemies.find(e => e.kind === 'raptor'); let fired = 0, n = 0;
    while (!raptor.knocked && n++ < 60 * 10) { __game.steps(1); fired = Math.max(fired, L.enemies.filter(e => e.kind === 'snowball').length); p.inv = 9999; }
    return { fired: fired > 0, knocked: !!raptor.knocked }; })()`);
  expect(r).toEqual({ fired: true, knocked: true });
});

test('the giant snowball chases Rex, hurts him when it catches up, and starts again after a respawn', async ({ page }) => {
  const r = await page.evaluate(`(() => {
    __game.start({ name: 'T', chase: { from: 6, to: 60 }, map: ['', '', '', '', '', '', '', '', '', '', '  P', '${FLAT}'] }); const g = __game.G, p = g.p, c = g.set.chase;
    __game.input({}); p.x = 8 * 48; __game.steps(2); const on = c.on;
    const hits = g.hits; let n = 0; while (g.hits === hits && n++ < 300) __game.steps(1);
    const hurt = g.hits > hits;
    fellOut(); n = 0; while (g.fallT > 0 && n++ < 200) __game.steps(1); __game.steps(2);
    return { on, hurt, offAfter: !c.on, from: c.from }; })()`);
  expect(r.on).toBe(true);
  expect(r.hurt).toBe(true);
  expect(r.offAfter).toBe(true);
});

test('the icy water rises, sends Rex back to the checkpoint and drops below it', async ({ page }) => {
  const r = await page.evaluate(`(() => {
    const map = ['', '', '', '', '', '', '', '', '  P', '#######', '', '', '', '', '', '', '', '', '', '', '##################'];
    __game.start({ name: 'T', rise: { from: 1, top: 2 }, map }); const g = __game.G, p = g.p, w = g.set.rise;
    __game.input({}); p.x = 4 * 48; p.y = 20 * 48; p.py = p.y; __game.steps(2); // down on the floor of the shaft
    const on = w.on, y0 = w.y, falls = g.falls; let n = 0; while (g.falls === falls && n++ < 60 * 20) __game.steps(1);
    const rose = y0 - w.y, fell = g.falls > falls; n = 0; while (g.fallT > 0 && n++ < 200) __game.steps(1); __game.steps(2);
    return { on, rose: rose > 48, fell, below: w.y > p.y }; })()`);
  expect(r).toEqual({ on: true, rose: true, fell: true, below: true });
});

test("the arena bridges appear with Zack's second phase", async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.start('w1-f'); const g = __game.G, b = g.boss, L = g.L;
    const before = L.appear.map(a => L.grid[a.ty][a.tx]).join('');
    g.p.x = b.ax0 + 120; g.p.y = b.y; g.p.py = g.p.y; g.p.onGround = true; g.p.inv = 9999; __game.input({}); __game.steps(2);
    let n = 0; while (b.state !== 'dizzy' && n++ < 60 * 20) __game.steps(1);
    g.p.x = b.x; g.p.y = b.y - b.h - 8; g.p.py = g.p.y; g.p.vy = 400; g.p.onGround = false; __game.steps(3);
    return { n: L.appear.length, before, after: L.appear.map(a => L.grid[a.ty][a.tx]).join(''), hp: b.hp };
  });
  expect(r.n).toBeGreaterThan(0);
  expect(r.before).toBe(' '.repeat(r.n));
  expect(r.hp).toBe(2);
  expect(r.after).toBe('='.repeat(r.n));
});

test('crumbling ground: a wave of falling columns follows Rex, a runner escapes, a respawn puts the ground back', async ({ page }) => {
  const r = await page.evaluate(() => {
    const row = n => '#'.repeat(n);
    __game.start({ name: 'Test', map: ['', '', ' P' + ' '.repeat(40), row(60), row(60)].map((x, i) => i === 3 || i === 4 ? row(60) : x), collapse: { from: 10, to: 30 } });
    const g = __game.G, T = 48; let fell = false;
    // runner
    g.p.x = 8 * T; g.p.y = 3 * T;
    __game.input({ x: 1, run: true }); for (let i = 0; i < 400 && g.p.x < 38 * T; i++) { __game.steps(1); if (g.fallT > 0) { fell = true; break; } }
    __game.input({}); __game.steps(120); // a sprinting runner is far ahead of the wave
    const gone = [10, 20, 30].map(tx => __game.tile(tx, 3));
    const result = { fell, gone, x: g.p.x, on: g.set.collapse.on };
    // a walker is caught
    __game.start({ name: 'Test', map: ['', '', ' P', row(60), row(60)], collapse: { from: 10, to: 30 } });
    const h = __game.G; h.p.x = 8 * T; h.p.y = 3 * T; __game.input({ x: 1 }); let fell2 = false;
    for (let i = 0; i < 700; i++) { __game.steps(1); if (h.fallT > 0) { fell2 = true; break; } }
    result.walkerFell = fell2; __game.steps(80);
    result.restored = [10, 20, 30].map(tx => __game.tile(tx, 3)); result.restoredOn = h.set.collapse.on;
    return result;
  });
  expect(r.fell).toBe(false); expect(r.gone).toEqual([' ', ' ', ' ']);
  expect(r.walkerFell).toBe(true); expect(r.restored).toEqual(['#', '#', '#']); expect(r.restoredOn).toBe(false);
});
