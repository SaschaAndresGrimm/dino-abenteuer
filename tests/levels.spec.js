// Every level must be finishable: a simple bot runs right and jumps at walls and gaps.
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

const count = 1; // keep in sync with LEVELS.length (checked below)
test('level count matches the bot loop', async ({ page }) => {
  expect(await page.evaluate(() => __game.LEVELS.length)).toBe(count);
});
for (let li = 0; li < count; li++) {
  test(`level ${li + 1} can be finished by the bot without falling`, async ({ page }) => {
    const r = await page.evaluate(li => {
      __game.start(li);
      const g = __game.G, T_ = __game.TILE, solid = (x, y) => '#S'.includes(__game.tile(Math.floor(x / T_), Math.floor(y / T_)));
      const stand = (x, y) => '#S='.includes(__game.tile(Math.floor(x / T_), Math.floor(y / T_)));
      let hold = 0, steps = 0, stuck = 0, back = 0;
      while (!g.done && steps < 60 * 120) {
        const p = g.p, ahead = p.x + p.w / 2 + 40;
        stuck = p.onGround && Math.abs(p.vx) < 1 ? stuck + 1 : 0;
        if (stuck > 20) { back = 40; stuck = 0; } // pressed against a wall: back off and take a run-up
        if (back > 0) { back--; __game.input({ x: -1 }); __game.steps(1); steps++; continue; }
        const wall = solid(ahead, p.y - 10) || solid(ahead, p.y - p.h + 10);
        const gap = p.onGround && !stand(p.x + p.w / 2 + 24, p.y + 4) && !stand(p.x + p.w / 2 + 70, p.y + 4);
        if (p.onGround && (wall || gap) && hold <= 0) hold = 30;
        __game.input({ x: 1, run: true, jump: hold > 0, jumpEdge: hold === 30 });
        hold--; __game.steps(1); steps++;
      }
      return { done: !!g.done, falls: g.falls, x: Math.round(g.p.x / T_), steps, amber: g.amber };
    }, li);
    expect(r, JSON.stringify(r)).toMatchObject({ done: true, falls: 0 });
  });
}

test('the level map is well formed: one start, one goal, no stray characters', async ({ page }) => {
  const bad = await page.evaluate(() => __game.LEVELS.map((L, i) => {
    const s = L.map.join('\n'), out = [];
    if ((s.match(/P/g) || []).length !== 1) out.push(`level ${i + 1}: needs exactly one P`);
    if ((s.match(/G/g) || []).length !== 1) out.push(`level ${i + 1}: needs exactly one G`);
    const stray = s.replace(/[\n #S=oPCGbft]/g, ''); if (stray) out.push(`level ${i + 1}: unknown tiles ${stray}`);
    return out;
  }).flat());
  expect(bad).toEqual([]);
});
