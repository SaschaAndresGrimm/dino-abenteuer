// Shared test setup: open the game with the loop frozen so tests drive fixed 1/60 s steps.
async function openGame(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => { localStorage.clear(); __game.manual(); });
  return errors;
}
// A small test map: P start, # ground. Rows top to bottom.
async function customMap(page, rows) {
  await page.evaluate(map => { __game.start({ name: 'Test', map }); }, rows);
}
module.exports = { openGame, customMap };
