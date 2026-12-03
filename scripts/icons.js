// Renders the app icons (Rex with Oli and Fabio on a jungle disc) from the game's own drawing code.
// Run: node scripts/icons.js  (needs Playwright's chromium)
const path = require('path');
const fs = require('fs');
const { chromium } = require('@playwright/test');
(async () => {
  const root = path.join(__dirname, '..');
  const browser = await chromium.launch(); const page = await browser.newPage();
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForFunction(() => window.__game);
  for (const [name, size, mask] of [['icon-180.png', 180, false], ['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true]]) {
    const url = await page.evaluate(([S, mask]) => {
      __game.manual(); T = 1; // T = 0 is a blink frame
      const c = document.createElement('canvas'); c.width = c.height = S; const old = ctx; ctx = c.getContext('2d');
      try {
        const k = S / 512; ctx.scale(k, k);
        ctx.fillStyle = vgrad(0, 512, '#4fa9e0', '#a9dcef', '#f3efc4'); ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = vgrad(360, 512, '#6fb08a', '#2f6e4a'); ctx.beginPath(); ctx.moveTo(0, 512); for (let x = 0; x <= 512; x += 8) ctx.lineTo(x, 380 - 22 * Math.sin(x / 70)); ctx.lineTo(512, 512); ctx.fill();
        const s = mask ? 1.3 : 1.6; drawRex(250 - 10 * s, 430, s, 0.6, 0.35, { rider: true, joy: true });
      } finally { ctx = old; }
      return c.toDataURL('image/png');
    }, [size, mask]);
    fs.writeFileSync(path.join(root, name), Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', name);
  }
  await browser.close();
})();
