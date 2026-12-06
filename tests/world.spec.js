// World 1: the map (plates open one after another), the weka thief and the boss fight against Frost-Raptor Zack.
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

test('the map: the start card, locked plates, walking and entering a level', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave(); const m = () => __game.map;
    const out = { scene: __game.scene, title: m().title };
    __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({}); __game.steps(1);
    out.afterTitle = m().title;
    out.intro = !!dlg; for (let i = 0; i < 16 && dlg; i++) { __game.steps(20); __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({}); __game.steps(1); __game.steps(60); } // read the intro card through
    out.introDone = !dlg && __game.save.story.intro === true;
    out.open = __game.MAP_NODES.map((n, i) => nodeOpen(i));
    __game.input({ x: 1 }); __game.steps(80); __game.input({}); __game.steps(2); // walk to 1-1; holding keeps walking only to open plates
    out.at = m().at;
    __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({});
    out.level = __game.scene === 'play' ? __game.G.def.id : null;
    return out;
  });
  expect(r.scene).toBe('map');
  expect(r.title).toBe(true);
  expect(r.afterTitle).toBe(false);
  expect(r.intro).toBe(true); // the first start tells the story
  expect(r.introDone).toBe(true);
  expect(r.open).toEqual([true, true, false, false, false, false, false, false, false, false]); // Übung and 1-1 are open from the start; the secret plates are hidden
  expect(r.at).toBe(1);
  expect(r.level).toBe('w1-1');
});

test('finishing a level saves it, opens the next plate and Rex walks over on the map', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({ at: 1, story: { intro: true, king: true } }); __game.start('w1-1'); const g = __game.G;
    g.amber = 7; finishLevel(); __game.steps(5);
    const saved = { done: __game.save.done['w1-1'], best: __game.save.best['w1-1'] };
    goMap(); __game.input({}); __game.steps(200);
    return { saved, open2: nodeOpen(2), at: __game.map.at, scene: __game.scene };
  });
  expect(r.saved).toEqual({ done: true, best: 7 });
  expect(r.open2).toBe(true);
  expect(r.at).toBe(2);
  expect(r.scene).toBe('map');
});

test('an old save keeps the finished Übungs-Pfad', async ({ page }) => {
  const done = await page.evaluate(() => { __game.restartSave({ done: { 0: true }, best: { 0: 12 } }); return [__game.save.done.uebung, __game.save.best.uebung]; });
  expect(done).toEqual([true, 12]);
});

test('the weka steals amber without hurting, and a stomp gets it back with one extra', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.start({ name: 'Test', map: ['', '', '', '', '', '  P  y', '##############################'] }); const g = __game.G;
    g.amber = 5; const hearts = g.hearts;
    __game.input({ x: 1 }); let n = 0; while (!g.L.enemies[0].loot && n++ < 200) __game.steps(1);
    const e = g.L.enemies[0], stolen = { amber: g.amber, loot: e.loot, flee: e.flee, hearts: g.hearts === hearts };
    __game.input({}); __game.steps(240); // it runs off and stops to taunt at the end of the ground
    const taunt = !e.flee;
    g.p.x = e.x; g.p.y = e.y - e.h - 8; g.p.py = g.p.y; g.p.vy = 400; g.p.onGround = false; __game.steps(3);
    return { stolen, taunt, back: g.amber, knocked: e.knocked };
  });
  expect(r.stolen).toEqual({ amber: 2, loot: 3, flee: true, hearts: true });
  expect(r.back).toBe(6);
  expect(r.knocked).toBe(true);
});

// Boss helpers inside the page
const enterArena = () => {
  __game.start('w1-f'); const g = __game.G, b = g.boss;
  g.p.x = b.ax0 + 120; g.p.y = b.y; g.p.py = g.p.y; g.p.onGround = true; __game.input({}); __game.steps(2);
  return { g, b };
};

test('the entry gate shuts when Rex walks into the arena, and Zack announces every attack', async ({ page }) => {
  const r = await page.evaluate(`(() => { const enter = ${enterArena}; const { g, b } = enter();
    const L = g.L, entry = L.gates.filter(q => q.entry), exit = L.gates.filter(q => !q.entry);
    const out = { state: b.state, entryShut: entry.every(q => L.grid[q.ty][q.tx] === 'D'), exitShut: exit.every(q => L.grid[q.ty][q.tx] === 'D'), banner: !!g.bossBanner };
    g.p.inv = 999; g.hearts = 99; // watch the pattern without dying
    const seen = []; let prev = b.state;
    for (let i = 0; i < 60 * 25; i++) { __game.steps(1); if (b.state !== prev) { seen.push(prev + '>' + b.state); prev = b.state; } if (b.state === 'dizzy' && b.hp === 3) { b.hp = 2; b.state = 'idle'; b.t = 0.5; } }
    out.unannounced = seen.filter(s => /charge$|leap$/.test(s) && !s.startsWith('tele'));
    out.kinds = [...new Set(seen.filter(s => s.startsWith('tele>')))];
    return out; })()`);
  expect(r.state).not.toBe('wait');
  expect(r.entryShut).toBe(true);
  expect(r.exitShut).toBe(true);
  expect(r.banner).toBe(true);
  expect(r.unannounced).toEqual([]);
  expect(r.kinds).toEqual(expect.arrayContaining(['tele>charge', 'tele>leap'])); // phase 2 adds the leap
});

test('Zack crashes into the wall, is dizzy, and three stomps beat him; the Glutstein opens the way', async ({ page }) => {
  const r = await page.evaluate(`(() => { const enter = ${enterArena}; const { g, b } = enter();
    g.p.inv = 999; const out = { hp: [] };
    const stomp = () => { g.p.x = b.x; g.p.y = b.y - b.h - 8; g.p.py = g.p.y; g.p.vy = 400; g.p.onGround = false; __game.steps(3); out.hp.push(b.hp); };
    for (let k = 0; k < 3; k++) {
      let n = 0; while (b.state !== 'dizzy' && n++ < 60 * 20) __game.steps(1);
      if (k === 2) out.icicles = b.icicles.length;
      out.dizzy = (out.dizzy || 0) + (b.state === 'dizzy' ? 1 : 0);
      stomp(); g.p.x = b.ax0 + 60; g.p.y = b.y; g.p.vy = 0; __game.steps(1);
    }
    let n = 0; while (b.state !== 'gone' && n++ < 300) __game.steps(1);
    const exit = g.L.gates.filter(q => !q.entry), glut = g.L.items.find(i => i.kind === 'glut');
    out.exitOpen = exit.every(q => g.L.grid[q.ty][q.tx] === ' ');
    out.state = b.state; if (!glut) return out;
    __game.steps(90); g.p.x = glut.x; g.p.y = glut.y; __game.steps(2);
    out.glut = !!g.glut; return out; })()`);
  expect(r.dizzy).toBe(3);
  expect(r.hp).toEqual([2, 1, 0]);
  expect(r.icicles).toBeGreaterThan(0); // phase 3: icicles after the crash
  expect(r.exitOpen).toBe(true);
  expect(r.glut).toBe(true);
});

test("Fabio's roar makes Zack dizzy; touching a dizzy Zack does not hurt", async ({ page }) => {
  const r = await page.evaluate(`(() => { const enter = ${enterArena}; const { g, b } = enter();
    let n = 0; while (b.state !== 'idle' && n++ < 200) __game.steps(1);
    g.p.x = b.x - 200; g.p.face = 1; g.roarCd = 0; __game.input({ roarEdge: true }); __game.steps(1); __game.input({});
    const dizzy = b.state === 'dizzy'; const hearts = g.hearts;
    g.p.x = b.x - 30; g.p.y = b.y; g.p.py = g.p.y; g.p.vy = 0; g.p.onGround = true; __game.steps(2);
    return { dizzy, hurt: g.hearts !== hearts }; })()`);
  expect(r).toEqual({ dizzy: true, hurt: false });
});

test('out of hearts in the fight: back before the arena, the gate opens again and Zack keeps his hits', async ({ page }) => {
  const r = await page.evaluate(`(() => { const enter = ${enterArena}; const { g, b } = enter();
    b.hp = 2; g.cp = { x: b.ax0 - 200, y: b.y, area: 0 }; g.hearts = 1; g.p.inv = 0; hurt(b.x); __game.steps(80);
    const entry = g.L.gates.filter(q => q.entry);
    return { state: b.state, hp: b.hp, open: entry.every(q => g.L.grid[q.ty][q.tx] === ' '), x: g.p.x < b.ax0 }; })()`);
  expect(r).toEqual({ state: 'wait', hp: 2, open: true, x: true });
});
