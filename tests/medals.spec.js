// Medals: no hit, every amber, every Glutfunke. Saved per level, shown on the results card and the map.
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

test('a clean run with all amber earns two medals, a hit loses the clean one, medals are never lost again', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave(); __game.start('bonus1'); let g = __game.G;
    g.amber = g.level.amberTotal; g.p.x = g.L.goal.x; g.p.y = g.L.goal.y; __game.steps(2);
    const first = { done: !!g.done, medals: Object.assign({}, __game.save.medals.bonus1), now: g.newMedals.slice(), offered: medalsOf(g.level.sparkTotal).map(m => m.id) };
    __game.start('bonus1'); g = __game.G; g.hits = 2; g.amber = 0; g.p.x = g.L.goal.x; g.p.y = g.L.goal.y; __game.steps(2);
    return { first, second: { medals: Object.assign({}, __game.save.medals.bonus1), now: g.newMedals.slice() } };
  });
  expect(r.first.done).toBe(true);
  expect(r.first.offered).toEqual(['clean', 'amber']); // bonus levels have no Glutfunken
  expect(r.first.medals).toEqual({ clean: true, amber: true }); expect(r.first.now).toEqual(['clean', 'amber']);
  expect(r.second.medals).toEqual({ clean: true, amber: true }); expect(r.second.now).toEqual([]);
});

test('the sparks medal needs all three Glutfunken (over several visits) and a fall or hit spoils the clean medal', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave(); __game.start('w1-1'); let g = __game.G;
    g.falls = 1; g.sparks = [true, true, false]; g.p.x = g.L.goal.x; g.p.y = g.L.goal.y; __game.steps(2);
    const a = { medals: Object.assign({}, __game.save.medals['w1-1']), offered: medalsOf(g.level.sparkTotal).length };
    __game.start('w1-1'); g = __game.G; g.sparks = [false, false, true]; g.p.x = g.L.goal.x; g.p.y = g.L.goal.y; __game.steps(2);
    return { a, b: Object.assign({}, __game.save.medals['w1-1']) };
  });
  expect(r.a.offered).toBe(3); expect(r.a.medals.clean).toBeFalsy(); expect(r.a.medals.sparks).toBeFalsy();
  expect(r.b.sparks).toBe(true); expect(r.b.clean).toBe(true); // the second run was clean
});

test('an old save without medals still loads', async ({ page }) => {
  const r = await page.evaluate(() => { __game.restartSave({ done: { uebung: true } }); return typeof __game.save.medals; });
  expect(r).toBe('object');
});
