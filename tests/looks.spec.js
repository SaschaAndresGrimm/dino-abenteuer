// Looks: every jungle level has its own backdrop and ground; the frost dusts the grass until the island thaws.
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

test('the four jungle levels each have their own look, the Übungs-Pfad and test maps keep the default', async ({ page }) => {
  const r = await page.evaluate(() => {
    const ids = ['w1-1', 'w1-2', 'w1-3', 'w1-4'], looks = ids.map(id => lookFor({ id }));
    return {
      own: looks.map((l, i) => l.id === ids[i]),
      skies: new Set(looks.map(l => l.sky.join())).size, grounds: new Set(looks.map(l => JSON.stringify(l.ground))).size, fxs: looks.map(l => l.fx),
      defaults: [lookFor({ id: 'uebung' }).id, lookFor({ id: 'w1-f' }).id, lookFor(undefined).id, lookFor({ name: 'Test' }).id],
    };
  });
  expect(r.own).toEqual([true, true, true, true]);
  expect(r.skies).toBe(4); expect(r.grounds).toBe(4); // nothing shared between neighbours
  expect(new Set(r.fxs).size).toBe(4);
  expect(r.defaults).toEqual(['default', 'default', 'default', 'default']);
});

test('every level draws cold and thawed, each look paints all its layers', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const r = await page.evaluate(() => {
    const out = [];
    for (const thaw of [false, true]) for (const l of LEVELS) {
      __game.restartSave({ story: { intro: true, thaw } }); __game.start(l.id); __game.steps(10);
      try { draw(); } catch (e) { out.push(`${l.id}: ${e}`); }
      const lk = lookFor(l); if (l.theme !== 'fort' && l.theme !== 'cave' && (!bgCache || bgCache.id !== lk.id || bgCache.layers.length !== lk.layers.length)) out.push(`${l.id}: layers not painted`);
    }
    return out;
  });
  expect(r).toEqual([]);
  expect(errors).toEqual([]);
});

test('the grass is dusted with snow while the island is cold and bare after the thaw', async ({ page }) => {
  const r = await page.evaluate(() => {
    const keys = (id, thaw) => { __game.restartSave({ story: { intro: true, thaw } }); tileCache = {}; __game.start(id); __game.steps(5); draw(); return Object.keys(tileCache).filter(k => k.startsWith('g')); };
    const cold = keys('w1-2', false), warm = keys('w1-2', true), uebung = keys('uebung', false);
    return { cold: cold.length > 0 && cold.every(k => k.startsWith('gw1-2f')), warm: warm.length > 0 && warm.every(k => k.startsWith('gw1-2') && !k.startsWith('gw1-2f')), uebung: uebung.some(k => /^gf\d/.test(k)) };
  });
  expect(r).toEqual({ cold: true, warm: true, uebung: false });
});

test('every bonus cave has a palette of its own, the stump caves keep the default', async ({ page }) => {
  const r = await page.evaluate(() => {
    const ids = ['bonus1', 'bonus2', 'bonus3', 'bonus4'], key = id => JSON.stringify([CAVES[id].bg, CAVES[id].glow, CAVES[id].rock, CAVES[id].moss]);
    return { distinct: new Set(ids.map(key)).size, own: ids.every(id => CAVES[id] && caveFor({ id }) === CAVES[id]), fallback: caveFor({ id: 'w1-4' }) === CAVES.default && caveFor(null) === CAVES.default, whole: ids.concat('default').every(id => ['bg', 'teeth', 'glow', 'rock', 'moss', 'blade'].every(k => CAVES[id][k])) };
  });
  expect(r).toEqual({ distinct: 4, own: true, fallback: true, whole: true });
});
