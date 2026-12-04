// Gamepad-style touch controls: d-pad on the left, face-button diamond on the right.
const { test, expect } = require('@playwright/test');
const { openGame, customMap } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await openGame(page);
  await customMap(page, ['                              ', '                              ', '          P                   ', '##############################']);
  await page.evaluate(() => {
    __game.input(null); // real input from here on
    // tiny touch driver in logical coordinates
    const c = document.getElementById('game'), ev = (type, id, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: OX + x * SC, clientY: OY + y * SC, bubbles: true }));
    window.touch = { down: (id, x, y) => ev('pointerdown', id, x, y), move: (id, x, y) => ev('pointermove', id, x, y), up: (id, x, y) => ev('pointerup', id, x, y) };
  });
});

test('the d-pad moves Rex, and sliding across it turns him round without lifting the finger', async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = __game.G; touch.down(1, DPAD.x + 50, DPAD.y); __game.steps(30); const right = g.p.vx;
    touch.move(1, DPAD.x - 50, DPAD.y); __game.steps(40); const left = g.p.vx;
    touch.move(1, DPAD.x + 4, DPAD.y); __game.steps(40); const centre = g.p.vx; // dead zone
    touch.up(1, DPAD.x, DPAD.y); return { right, left, centre };
  });
  expect(r.right).toBeGreaterThan(100);
  expect(r.left).toBeLessThan(-100);
  expect(r.centre).toBe(0);
});

test('the top face button roars, the bottom one jumps', async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = __game.G, o = facePos('roar'), j = facePos('jump');
    touch.down(2, o.x, o.y); __game.steps(1); touch.up(2, o.x, o.y);
    touch.down(3, j.x, j.y); __game.steps(2); const vy = g.p.vy; touch.up(3, j.x, j.y);
    return { roars: g.roars, vy };
  });
  expect(r.roars).toBe(1);
  expect(r.vy).toBeLessThan(-500);
});

test('a thumb between run and jump presses both: a running jump', async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = __game.G, a = facePos('run'), b = facePos('jump');
    touch.down(4, DPAD.x + 50, DPAD.y); // hold right
    touch.down(5, a.x, a.y); __game.steps(45); const vx = g.p.vx; // run
    touch.move(5, (a.x + b.x) / 2, (a.y + b.y) / 2); __game.steps(2); // roll onto the gap
    const vy = g.p.vy, stillRunning = g.p.vx > __game.PHYS.walk;
    touch.up(5, 0, 0); touch.up(4, 0, 0); return { vx, vy, stillRunning };
  });
  expect(r.vx).toBeCloseTo(await page.evaluate(() => __game.PHYS.run), 0);
  expect(r.vy).toBeLessThan(-700);
  expect(r.stillRunning).toBe(true);
});

test('with the Chili-Schote, pressing the run button breathes fire', async ({ page }) => {
  const r = await page.evaluate(() => {
    const g = __game.G, a = facePos('run'); g.p.fire = true; g.p.big = true; g.p.w = 66; g.p.h = 92;
    touch.down(6, a.x, a.y); __game.steps(1); const shots = g.shots.length; __game.steps(20); const still = g.shots.length; touch.up(6, a.x, a.y);
    return { shots, still };
  });
  expect(r.shots).toBe(1);
  expect(r.still).toBe(1); // holding to run does not keep firing
});
