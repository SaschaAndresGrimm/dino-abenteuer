// Load order and global names: every js/ file is loaded, the game starts without errors.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const scripts = [...read('index.html').matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);

test('every js/ file is loaded by index.html and exists', () => {
  for (const s of scripts) expect(fs.existsSync(path.join(root, s)), `${s} exists`).toBe(true);
  for (const f of fs.readdirSync(path.join(root, 'js'))) expect(scripts, `js/${f} is loaded`).toContain(`js/${f}`);
});

// The scripts share one global scope. A top-level function or var named like a browser built-in
// (open, stop, print, ...) would overwrite it; a let/const that clashes with a non-configurable window property would not load.
test('top-level names do not collide with browser built-ins', async ({ page }) => {
  const funcs = new Set(), lexical = new Set();
  for (const s of scripts.filter(s => s.startsWith('js/'))) {
    for (const line of read(s).split('\n')) {
      let m = /^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/.exec(line); if (m) funcs.add(m[1]);
      m = /^var\s+([A-Za-z_$][\w$]*)/.exec(line); if (m) funcs.add(m[1]);
      m = /^(?:let|const|class)\s+([A-Za-z_$][\w$]*)/.exec(line); if (m) lexical.add(m[1]);
    }
  }
  await page.goto('about:blank');
  const bad = await page.evaluate(([f, l]) => ({
    overwritten: f.filter(n => n in window),
    unloadable: l.filter(n => { const d = Object.getOwnPropertyDescriptor(window, n); return d && !d.configurable; }),
  }), [[...funcs], [...lexical]]);
  expect(bad).toEqual({ overwritten: [], unloadable: [] });
});

test('the game starts and draws without errors, also with the touch controls', async ({ page }) => {
  const errors = await openGame(page);
  await page.evaluate(() => { __game.manual(false); });
  await page.mouse.click(480, 330); // start card
  await page.waitForTimeout(300);
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
  await page.evaluate(() => { touchMode = true; });
  await page.waitForTimeout(200);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => __game.G.intro)).toBe(false);
});
