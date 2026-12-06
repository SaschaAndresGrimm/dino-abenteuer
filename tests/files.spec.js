// Load order and global names: every js/ file is loaded, the game starts without errors.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const scripts = [...read('index.html').matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);

test('every script of index.html exists, is precached by the service worker and is deployed by CI', () => {
  const sw = read('sw.js'), ci = read('.github/workflows/ci.yml');
  for (const s of scripts) {
    expect(fs.existsSync(path.join(root, s)), `${s} exists`).toBe(true);
    expect(sw, `${s} is in sw.js FILES`).toContain(`'${s}'`);
    const dir = s.includes('/') ? s.split('/')[0] : null;
    expect(dir ? new RegExp(`cp -r ${dir} _site/`).test(ci) : ci.includes(s), `${s} is copied by ci.yml`).toBe(true);
  }
  for (const f of fs.readdirSync(path.join(root, 'js'))) expect(scripts, `js/${f} is loaded`).toContain(`js/${f}`);
  // everything sw.js precaches exists and is shipped
  for (const f of [...sw.matchAll(/'([^']+\.(?:js|html|png|webmanifest))'/g)].map(m => m[1])) {
    expect(fs.existsSync(path.join(root, f)), f).toBe(true);
    if (!f.startsWith('js/')) expect(ci, `${f} is copied by ci.yml`).toContain(f);
  }
  // the deploy job stamps these literals
  expect(sw).toContain("'dino-abenteuer-dev'");
  expect(read('js/core.js')).toContain("const BUILD = 'dino-abenteuer-build'");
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
  const at = async (x, y) => page.evaluate(([x, y]) => [OX + x * SC, OY + y * SC], [x, y]);
  await page.mouse.click(...await at(480, 294)); // start card: Los geht's -> the map
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => __game.map.title)).toBe(false);
  for (let i = 0; i < 12 && await page.evaluate(() => !!dlg); i++) { await page.waitForTimeout(350); await page.keyboard.press('Space'); await page.waitForTimeout(100); } // the intro card
  await page.keyboard.press('Space'); // enter the plate Rex stands on (the Übungs-Pfad)
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => __game.scene)).toBe('play');
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
  await page.evaluate(() => { touchMode = true; });
  await page.waitForTimeout(200);
  expect(errors).toEqual([]);
});
