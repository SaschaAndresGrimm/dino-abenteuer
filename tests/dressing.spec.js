// Art pass: the world map regions, set dressing (props, fossils), and the eyes and reactions of the enemies.
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

test('the map paints a cold and a warm island, nothing sits on a plate and the crater is the thaw target', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const r = await page.evaluate(() => {
    const out = {};
    for (const thaw of [false, true]) { __game.restartSave({ story: { intro: true, king: true, thaw } }); mapS.title = false; __game.steps(30); T += 1.3; draw(); }
    out.cached = !!mapCache && !!mapCache.cold && !!mapCache.warm;
    out.crater = THAW.to[0] === VOLCANO.x && THAW.to[1] === VOLCANO.y;
    const clear = mapClear();
    out.plates = MAP_NODES.every(n => !clear(n.x, n.y, 0));
    out.onIsland = MAP_NODES.every(n => onIsland(n.x, n.y, 1));
    return out;
  });
  expect(r).toEqual({ cached: true, crater: true, plates: true, onIsland: true });
  expect(errors).toEqual([]);
});

test('every level gets props that are deterministic, stay off its signs and enemies and sit on solid ground', async ({ page }) => {
  const r = await page.evaluate(() => {
    const out = [];
    for (const l of LEVELS) {
      __game.restartSave({ story: { intro: true, thaw: true } }); __game.start(l.id); __game.steps(5); draw();
      const L = G.L, a = L.props, b = buildProps(L);
      if (!a || !a.length) out.push(`${l.id}: no props`);
      if (JSON.stringify(a) !== JSON.stringify(b)) out.push(`${l.id}: props differ between builds`);
      for (const p of a) {
        if (p.kind === 'vine' || p.kind === 'icicle') continue;
        if (tileAt(L, Math.floor(p.x / TILE), Math.floor(p.y / TILE)) !== '#') out.push(`${l.id}: prop in the air at ${p.x}`);
        if (L.signs.some(s => Math.abs(s.x - p.x) < TILE) || L.enemies.some(e => Math.abs(e.x0 - p.x) < TILE)) out.push(`${l.id}: prop next to a sign or an enemy at ${p.x}`);
      }
    }
    return out;
  });
  expect(r).toEqual([]);
});

test('each kind of ground gets its own dressing: flowers in the meadow, icicles on the fortress, crystals in the caves, vines only once thawed', async ({ page }) => {
  const r = await page.evaluate(() => {
    const kinds = (id, thaw) => { __game.restartSave({ story: { intro: true, thaw } }); __game.start(id); __game.steps(3); return new Set(buildProps(G.L).map(p => p.kind)); };
    const cave = kinds('bonus1', true), fort = kinds('w1-f', false), warm = kinds('w1-3', true), cold = kinds('w1-3', false), meadow = kinds('w1-4', true);
    return { flowers: meadow.has('flower'), icicles: fort.has('icicle') && fort.has('icecrystal'), crystals: cave.has('crystal') && cave.has('stalagmite') && !cave.has('flower'), vines: warm.has('vine') && !cold.has('vine'), frozen: cold.has('icicle') && !warm.has('icicle') };
  });
  expect(r).toEqual({ flowers: true, icicles: true, crystals: true, vines: true, frozen: true });
});

test('fossils sit inside the dirt only: never on the surface, never in the fortress, and the same every time', async ({ page }) => {
  const r = await page.evaluate(() => {
    let n = 0, top = 0, fort = 0, twice = true;
    for (let tx = 0; tx < 120; tx++) for (let ty = 0; ty < 20; ty++) {
      const f = fossilAt(tx, ty, 2, '');
      if (f) { n++; if (f !== fossilAt(tx, ty, 2, '')) twice = false; }
      if (fossilAt(tx, ty, 0, '')) top++;
      if (fossilAt(tx, ty, 3, 'fort')) fort++;
    }
    return { some: n > 40 && n < 400, top, fort, twice, caveGems: [...Array(200).keys()].some(i => fossilAt(i, 5, 2, 'cave:bonus1') === 5) };
  });
  expect(r).toEqual({ some: true, top: 0, fort: 0, twice: true, caveGems: true });
});

test('enemy eyes look at Rex, a stomp squashes and puffs, a knocked-out enemy has crossed eyes', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await customMap(page, ['                    ', '                    ', '                    ', '                    ', '                    ', ' P      w   w       ', '######################', '######################']);
  const r = await page.evaluate(() => {
    __game.input({}); __game.steps(2);
    const e = G.L.enemies[0]; e.dir = 1;
    G.p.x = e.x - 150; draw(); lookAt(e, 1); const left = EYE.lx;
    G.p.x = e.x + 150; lookAt(e, 1); const right = EYE.lx;
    e.dir = -1; lookAt(e, 1); const mirrored = EYE.lx; // a sprite facing left is mirrored, so "towards Rex on the right" flips
    e.dir = 1; draw(); const noticed = e.seenAt != null;
    const parts0 = parts.length; knock(e, 1, true); const puff = parts.length - parts0;
    T += 0.05; draw(); const squashed = e.stomped && e.koAt != null; lookAt(e, 1);
    const dead = EYE.dead; T += 0.5; draw();
    return { left, right, mirrored, noticed, puff, squashed, dead };
  });
  expect(r.left).toBeLessThan(0); expect(r.right).toBeGreaterThan(0); expect(r.mirrored).toBeLessThan(0);
  expect(r.noticed).toBe(true); expect(r.puff).toBeGreaterThan(3); expect(r.squashed).toBe(true); expect(r.dead).toBe(true);
  expect(errors).toEqual([]);
});

test('the start card leaves the island visible and the results card animates without errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const r = await page.evaluate(() => {
    const out = {};
    __game.manual(); __game.restartSave({}); __game.steps(40);
    out.title = mapS.title && mapS.titleT > 0.5;
    out.buttons = buttons.map(b => b.label).sort();
    const big = buttons.every(b => b.w < 300 && b.y > 400 || b.y < 100);
    out.noPanel = big;
    mapS.title = false;
    __game.start('w1-2'); __game.steps(5); G.amber = 5; finishLevel();
    __game.steps(1); const at = resultsAt();
    out.results = false;
    for (let i = 0; i < 200; i++) { __game.steps(1); if (G.done > at + 0.5) { draw(); out.results = true; } }
    return out;
  });
  expect(r.title).toBe(true);
  expect(r.buttons).toEqual(["Los geht's!", 'Steuerung']);
  expect(r.noPanel).toBe(true);
  expect(r.results).toBe(true);
  expect(errors).toEqual([]);
});

test('nothing pointy stands on the walk line: ribs, logs, crystals and stalagmites go on the back plane, no fake icicles in the boss arena', async ({ page }) => {
  const r = await page.evaluate(() => {
    const out = [];
    for (const l of LEVELS) for (const thaw of [false, true]) {
      __game.restartSave({ story: { intro: true, thaw } }); __game.start(l.id); __game.steps(3);
      const L = G.L, gx = L.gates.map(g => g.tx);
      for (const p of buildProps(L)) {
        if (BACK_PROPS.has(p.kind) !== !!p.back) out.push(`${l.id}: ${p.kind} on the wrong plane`);
        if (p.kind === 'icicle' && gx.length && p.x >= Math.min(...gx) * TILE && p.x < (Math.max(...gx) + 1) * TILE) out.push(`${l.id}: icicle in the arena at ${p.x}`);
      }
    }
    return out;
  });
  expect(r).toEqual([]);
});

test('a pit fades to dark below its lip, solid ground does not', async ({ page }) => {
  await customMap(page, ['                    ', '                    ', '                    ', '                    ', '                    ', '                    ', '                    ', '                    ', ' P                  ', '########     #######', '########     #######', '########     #######']);
  const r = await page.evaluate(() => {
    __game.input({}); __game.steps(2);
    const L = G.L, sample = (wx, wy) => { // the brightness of the drawn pixel at a world point
      draw(); const k = tileScale() || 1, cam = { x: Math.round(G.cam.x * k) / k, y: Math.round(G.cam.y * k) / k };
      const m = ctx.getTransform(), px = m.a * (wx - cam.x) + m.e, py = m.d * (wy - cam.y) + m.f, d = ctx.getImageData(Math.round(px), Math.round(py), 1, 1).data;
      return (d[0] + d[1] + d[2]) / 3;
    };
    const bottom = (L.h - 0.3) * TILE;
    return { pit: floorTop(L, 10), ground: floorTop(L, 3), pitDark: sample(10.5 * TILE, bottom), lipLight: sample(10.5 * TILE, 8.5 * TILE) };
  });
  expect(r.pit).toBe(-1);
  expect(r.ground).toBe(9);
  expect(r.pitDark).toBeLessThan(60);
  expect(r.lipLight).toBeGreaterThan(r.pitDark + 60);
});

test('in the air Rex casts a shadow on the floor below him (ground, bridge, moving plank), none over a pit, and the Stampfer aims at it', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await customMap(page, [
    '                    ',
    '                    ',
    '                    ',
    '      ===     HH    ',
    '                    ',
    '                    ',
    ' P                  ',
    '#####    ###########',
  ]);
  const r = await page.evaluate(() => {
    const p = G.p, at = (x, y) => { p.x = x; p.y = y; p.onGround = false; return landingY(G.L, p); };
    const out = {
      ground: at(2.5 * TILE, 4 * TILE), bridge: at(7.5 * TILE, 2 * TILE), plank: at(15 * TILE, 2 * TILE), pit: at(6.5 * TILE, 5 * TILE),
      tooHigh: at(2.5 * TILE, 7 * TILE - (LANDSHADOW.reach + 2) * TILE),
    };
    at(2.5 * TILE, 4 * TILE); p.pound = 'fall'; draw(); p.pound = null; draw();
    return out;
  });
  expect(r).toEqual({ ground: 7 * 48, bridge: 3 * 48, plank: 3 * 48, pit: null, tooHigh: null });
  expect(errors).toEqual([]);
});

test('a checkpoint flag runs up the pole when reached; a dry branch sags, snaps and draws in every state', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await customMap(page, [
    '                    ',
    '                    ',
    '                    ',
    '      LLL           ',
    '                    ',
    '                    ',
    ' P   C              ',
    '#########     ######',
  ]);
  const r = await page.evaluate(() => {
    const c = G.L.cps[0], b = G.L.plats.find(q => q.kind === 'L'), out = {};
    __game.input({ x: 1 }); for (let i = 0; i < 120 && !c.on; i++) { __game.steps(1); draw(); }
    out.cp = c.on && typeof c.at === 'number' && Math.abs(c.at - G.t) < 0.1;
    __game.input({}); G.p.x = b.x + b.w / 2; G.p.y = b.y - 20; G.p.vy = 0;
    const seen = new Set(); for (let i = 0; i < 120; i++) { __game.steps(1); seen.add(b.state); draw(); }
    out.states = [...seen].filter(s => s !== 'idle').sort();
    return out;
  });
  expect(r).toEqual({ cp: true, states: ['fall', 'gone', 'shake'] });
  expect(errors).toEqual([]);
});

test('a sign hint is a bubble above its sign: it never covers the ground in front of Rex and stays below the HUD', async ({ page }) => {
  const r = await page.evaluate(() => {
    const out = [];
    for (const l of LEVELS) {
      __game.start(l.id); __game.input({}); __game.steps(2);
      for (const sg of G.L.signs) {
        G.p.x = sg.x - 40; G.p.y = sg.y; G.cam.x = G.p.x - W * 0.4; G.cam.y = sg.y - H * 0.74; // where the camera holds Rex on flat ground
        const b = signBubble(sg, G.cam);
        if (b.y + b.h > b.anchor || b.y + b.h > G.p.y - G.cam.y - 60) out.push(`${l.id}: hint at ${Math.round(sg.x / TILE)} covers the walk line`);
        if (b.y < SIGNBUBBLE.top || b.x < 0 || b.x + b.w > W) out.push(`${l.id}: hint at ${Math.round(sg.x / TILE)} leaves the screen`);
      }
    }
    return out;
  });
  expect(r).toEqual([]);
});

test('decor icicles are short round drips and never hang over a passage Rex walks through; the chase ball and slopes draw cleanly', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const r = await page.evaluate(() => {
    const out = [];
    for (const l of LEVELS) {
      __game.restartSave({ story: { intro: true, thaw: false } }); __game.start(l.id); __game.steps(2); draw();
      const L = G.L;
      for (const p of L.props.filter(q => q.kind === 'icicle')) {
        const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
        if ([2, 3].some(d => isSolid(L, tx, ty + d) || isOneWay(L, tx, ty + d))) out.push(`${l.id}: icicle over a passage at ${tx}`);
        if (p.len > 16) out.push(`${l.id}: long icicle at ${tx}`);
      }
    }
    __game.start('w1-2'); const c = G.set.chase; G.p.x = c.from + 40; __game.steps(30); draw();
    out.push(c.on ? 'chase on' : 'chase off');
    return out;
  });
  expect(r).toEqual(['chase on']);
  expect(errors).toEqual([]);
});
