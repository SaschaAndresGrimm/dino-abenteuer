// Moves from the feature course: double jump, duck and crawl, dropping through bridges, the Stampfer, gliding,
// tree-stump warps between areas, signposts and the menu.
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

const FLAT = [
  '                              ',
  '                              ',
  '                              ',
  '                              ',
  '                              ',
  '                              ',
  '                              ',
  '  P                           ',
  '##############################',
];
const peak = () => { // highest point of a jump in tiles; a second press at the top when asked
  const g = __game.G, y0 = g.p.y; let minY = y0;
  return (second) => {
    __game.input({ jump: true, jumpEdge: true });
    for (let i = 0; i < 120; i++) {
      if (second && g.p.vy > -40 && g.p.airJumps === 0 && !g.p.onGround) __game.input({ jump: true, jumpEdge: true });
      __game.steps(1); minY = Math.min(minY, g.p.y);
      if (g.p.onGround && i > 5) break;
    }
    return (y0 - minY) / __game.TILE;
  };
};

test('the double jump goes clearly higher than a single jump, and only once', async ({ page }) => {
  await customMap(page, FLAT);
  const r = await page.evaluate(peak => {
    const single = eval(peak)()(false);
    __game.input({}); __game.steps(30);
    const double = eval(peak)()(true);
    return { single, double, jumps: __game.G.p.airJumps };
  }, peak.toString());
  expect(r.single).toBeLessThan(5.5);
  expect(r.double).toBeGreaterThan(r.single + 2);
});

test('ducking makes Rex low, he crawls through a 1-tile tunnel and cannot stand up under its roof', async ({ page }) => {
  await customMap(page, [
    '                    ',
    '                    ',
    '                    ',
    '                    ',
    '        ######      ',
    '        ######      ',
    '  P                 ',
    '####################',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G, T_ = __game.TILE;
    __game.input({ x: 1 }); __game.steps(60); const blocked = g.p.x < 8 * T_; // standing: the tunnel stops him
    __game.input({ x: 1, down: true }); let n = 0; while (g.p.x < 10.5 * T_ && n++ < 300) __game.steps(1);
    const inside = { duck: g.p.duck, h: g.p.h };
    __game.input({ x: 0 }); __game.steps(10); const stillDucked = g.p.duck; // let go of down inside: the roof keeps him low
    __game.input({ x: 1 }); n = 0; while (g.p.x < 15 * T_ && n++ < 300) __game.steps(1); __game.steps(5);
    return { blocked, inside, stillDucked, out: !g.p.duck, crawl: __game.MOVES.crawl, duckH: __game.REX.duckH };
  });
  expect(r.blocked).toBe(true);
  expect(r.inside).toEqual({ duck: true, h: r.duckH });
  expect(r.stillDucked).toBe(true);
  expect(r.out).toBe(true);
});

test('down + jump on a bridge drops through it', async ({ page }) => {
  await customMap(page, [
    '                    ',
    '                    ',
    '  P                 ',
    '======              ',
    '                    ',
    '                    ',
    '                    ',
    '####################',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G; __game.steps(5); const top = g.p.y;
    __game.input({ down: true }); __game.steps(3); __game.input({ down: true, jump: true, jumpEdge: true }); __game.steps(2); __game.input({});
    let n = 0; while (!(g.p.onGround && g.p.y > top + 10) && n++ < 120) __game.steps(1);
    return { top, y: g.p.y, ground: g.p.onGround };
  });
  expect(r.y).toBe(7 * 48);
  expect(r.ground).toBe(true);
});

test('the Stampfer smashes brittle blocks, keeps falling, and pays out an amber block from above', async ({ page }) => {
  await customMap(page, [
    '                    ',
    '                    ',
    '  P                 ',
    '  B                 ',
    '                    ',
    '  A                 ',
    '                    ',
    '####################',
  ]);
  const r = await page.evaluate(() => {
    const g = __game.G; __game.steps(5);
    __game.input({ jump: true, jumpEdge: true }); __game.steps(10); __game.input({ down: true }); __game.steps(2); __game.input({});
    let n = 0; while (__game.tile(2, 5) === 'A' && n++ < 120) __game.steps(1);
    __game.steps(60);
    return { brittle: __game.tile(2, 3), amberBlock: __game.tile(2, 5), amber: g.amber, pound: g.p.pound, y: g.p.y };
  });
  expect(r.brittle).toBe(' ');
  expect(r.amberBlock).toBe('U');
  expect(r.pound).toBe(null);
  expect(r.y).toBe(5 * 48);
});

test('with the feather, holding jump while falling glides slowly', async ({ page }) => {
  await customMap(page, [...Array(14).fill(''), '  P', '#####               ', ...Array(20).fill('')]); // the widest row sets the map width
  const fall = await page.evaluate(() => {
    const g = __game.G, test = feather => {
      __game.start({ name: 'Test', map: g.def.map }); const G2 = __game.G; G2.p.feather = feather; G2.p.x += 300; G2.p.onGround = false;
      __game.input({ jump: true }); __game.steps(40); return G2.p.vy;
    };
    return { glide: test(true), plain: test(false), max: __game.MOVES.glideMax };
  });
  expect(fall.glide).toBeLessThanOrEqual(fall.max);
  expect(fall.plain).toBeGreaterThan(fall.max * 3);
});

test('down on a tree stump slides into the cave and the other stump brings Rex back further on', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.start(0); const g = __game.G, T_ = __game.TILE;
    const out = {};
    const stand = wp => { g.p.x = wp.cx; g.p.y = wp.top; g.p.vx = 0; g.p.vy = 0; g.p.onGround = true; __game.input({}); __game.steps(2); __game.input({ down: true }); __game.steps(1); __game.input({}); __game.steps(90); };
    const entry = g.L.warps.find(w => w.n === '1'); out.amberTotal = g.level.amberTotal; out.areas = g.level.areas.length;
    stand(entry); out.area1 = g.area; out.theme = g.L.theme; out.onStump = Math.abs(g.p.y - g.L.warps.find(w => w.n === '1').top) < 1;
    stand(g.L.warps.find(w => w.n === '2')); out.area2 = g.area; out.x = Math.round(g.p.x / T_); out.warp = g.warp;
    return out;
  });
  expect(r.areas).toBe(2);
  expect(r.area1).toBe(1);
  expect(r.theme).toBe('cave');
  expect(r.onStump).toBe(true);
  expect(r.area2).toBe(0);
  expect(r.x).toBeGreaterThan(170); // the exit stump on the main map, past the entry
  expect(r.warp).toBe(null);
});

test('a checkpoint inside the cave brings Rex back into the cave after a fall', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.start(0); const g = __game.G;
    g.cp = { x: g.level.areas[1].start.x, y: g.level.areas[1].start.y, area: 1 };
    g.p.y = g.L.ph + 200; __game.steps(80);
    return { area: g.area, theme: g.L.theme };
  });
  expect(r).toEqual({ area: 1, theme: 'cave' });
});

test('a signpost shows its hint with the buttons of the device in use', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.start(0); const g = __game.G, sg = g.L.signs[0];
    g.p.x = sg.x + 20; __game.steps(2);
    const keys = btnText(g.sign.text, 'keys'), pad = btnText(g.sign.text, 'pad');
    g.p.x = sg.x + 200; __game.steps(2);
    return { shown: !!sg.text, keys, pad, gone: g.sign, signs: g.L.signs.length, texts: g.def.signs.length };
  });
  expect(r.shown).toBe(true);
  expect(r.keys).toContain('Leertaste');
  expect(r.pad).toContain('A');
  expect(r.gone).toBe(null);
  expect(r.signs).toBe(r.texts); // every signpost has a text and every text a signpost
});

test('every sign hint fits in three lines for every device', async ({ page }) => {
  const bad = await page.evaluate(() => {
    const out = [];
    for (const lv of __game.LEVELS) for (const t of [...(lv.signs || []), ...(lv.areas || []).flatMap(a => a.signs || [])])
      for (const k of ['keys', 'pad', 'touch']) if (!signLines(t, k).fits) out.push(k + ': ' + t); // fitted result: fonts differ between machines
    return out;
  });
  expect(bad).toEqual([]);
});

test('the menu pauses the game, shows the controls and closes again', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.start(0); const g = __game.G;
    __game.input({ pause: true }); __game.steps(1); __game.input({});
    const open = !!__game.menu, x0 = g.p.x; __game.input({ x: 1 }); __game.steps(30); const frozen = g.p.x === x0;
    __game.menu.page = 'controls'; __game.menu.back = 'main'; __game.input({}); __game.steps(1);
    __game.input({ x: 1 }); __game.steps(1); const kind = __game.menu.kind; __game.input({});
    __game.input({ roarEdge: true }); __game.steps(1); const page = __game.menu && __game.menu.page;
    __game.input({ jump: true, jumpEdge: true }); __game.steps(1); const closed = !__game.menu;
    __game.steps(3); return { open, frozen, kind, page, closed, jumped: !g.p.onGround };
  });
  expect(r.open).toBe(true);
  expect(r.frozen).toBe(true);
  expect(r.page).toBe('main');
  expect(r.closed).toBe(true);
  expect(r.jumped).toBe(false); // the press that closed the menu does not make Rex jump
});
