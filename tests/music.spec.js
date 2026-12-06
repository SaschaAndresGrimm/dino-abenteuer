// Music: every plate has a theme, the themes compose to sane loops, the right theme follows the game, the sequencer runs and the volume is respected.
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

test('every plate has a theme, and the map and the boss do too', async ({ page }) => {
  const missing = await page.evaluate(() => [...LEVELS.map(l => l.id), 'map', 'boss'].filter(id => !THEMES[id]));
  expect(missing).toEqual([]); // a new level needs an entry in THEMES (js/music.js)
});

test('every theme composes to a sane, deterministic 8-bar loop (cold and warm)', async ({ page }) => {
  const r = await page.evaluate(() => {
    const bad = [];
    for (const id in THEMES) for (const cold of [false, true]) {
      const def = THEMES[id], a = composeTheme(def, cold), b = composeTheme(def, cold), at = `${id}${cold ? ' cold' : ''}`;
      if (JSON.stringify(a) !== JSON.stringify(b)) bad.push(`${at}: not deterministic`);
      if (a.length !== 128) bad.push(`${at}: ${a.length} steps`);
      const lead = [], bass = [];
      a.forEach((e, i) => { for (const n of e.lead) lead.push([i, n]); for (const n of e.bass) bass.push([i, n]); for (const k of ['lead', 'bass', 'pad', 'arp', 'bell']) for (const n of e[k]) if (!(n.m >= 30 && n.m <= 110) || !(n.d > 0) || i + 0 > 127) bad.push(`${at}: ${k} note ${n.m} at ${i}`); });
      if (!lead.length) bad.push(`${at}: no melody`);
      for (let bar = 0; bar < 8; bar++) if (!bass.some(([i]) => Math.floor(i / 16) === bar)) bad.push(`${at}: no bass in bar ${bar}`);
      if (!(cold && def.sparseCold)) for (const bar of [3, 7]) { // the cadence ends on the key note
        const last = lead.filter(([i]) => Math.floor(i / 16) === bar).pop();
        if (!last || last[1].m % 12 !== def.key % 12) bad.push(`${at}: bar ${bar} does not end on the key note`);
      }
    }
    return bad;
  });
  expect(r).toEqual([]);
});

test('the theme follows the game: map cold and warm, levels, the boss and silence', async ({ page }) => {
  const r = await page.evaluate(() => {
    const k = () => { const w = musicWant(); return w ? w.key : null; }, out = {};
    __game.restartSave({ story: { intro: true } });
    out.mapCold = k(); __game.save.story.thaw = true; out.mapWarm = k(); __game.save.story.thaw = false;
    out.thawing = (() => { mapS.thaw = { phase: 'fly', t: 0 }; const a = k(); mapS.thaw.phase = 'wave'; const b = k(); mapS.thaw = null; return [a, b]; })();
    __game.start('uebung'); out.uebung = k();
    __game.start('w1-1'); out.w11 = k(); // cold but still major
    __game.start('w1-4'); out.w14 = k(); __game.save.story.thaw = true; out.w14warm = k(); __game.save.story.thaw = false;
    __game.start('w1-f'); const g = __game.G; out.fort = k();
    g.boss.state = 'intro'; out.boss = [k(), musicWant().int]; g.boss.hp = 2; out.boss2 = musicWant().int; g.boss.hp = 1; out.boss3 = musicWant().int;
    g.boss.dead = true; out.bossDead = k(); g.boss.dead = false; g.boss.state = 'wait';
    g.done = 1; out.done = k(); g.done = 0;
    __game.start({ name: 'Test', map: ['', 'P', '#########'] }); out.custom = k();
    __game.save.volMusic = 0; out.off = k(); __game.save.volMusic = 4;
    return out;
  });
  expect(r).toEqual({ mapCold: 'map|c', mapWarm: 'map|w', thawing: [null, 'map|w'], uebung: 'uebung|w', w11: 'w1-1|w', w14: 'w1-4|c', w14warm: 'w1-4|w', fort: 'w1-f|w', boss: ['boss', 0], boss2: 1, boss3: 2, bossDead: null, done: null, custom: 'w1-1|w', off: null });
});

test('the sequencer runs: notes are scheduled, themes change with the scene, volume 0 is silent', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.keyboard.press('Shift'); // a gesture unlocks audio
  await page.waitForFunction(() => AC && AC.state === 'running');
  await page.waitForFunction(() => MUS.cur && MUS.scheduled > 20);
  expect(await page.evaluate(() => MUS.cur.key)).toBe('map|c');
  await page.evaluate(() => { __game.start('w1-3'); });
  await page.waitForFunction(() => MUS.cur && MUS.cur.key === 'w1-3|c');
  const before = await page.evaluate(() => MUS.scheduled);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => MUS.scheduled)).toBeGreaterThan(before);
  await page.evaluate(() => { setMusicVol(0); });
  await page.waitForFunction(() => !MUS.cur);
  await page.evaluate(() => { setMusicVol(3); });
  await page.waitForFunction(() => MUS.cur && MUS.cur.key === 'w1-3|c');
  expect(await page.evaluate(() => save.volMusic)).toBe(3);
  expect(errors).toEqual([]);
});

test('the menu has a music row, left/right change the volume, M mutes and unmutes', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({ volMusic: 4 }); __game.start('w1-1'); openMenu(); const out = { v0: save.volMusic };
    __game.input({ x: -1 }); __game.steps(1); __game.input({}); __game.steps(1); out.left = save.volMusic;
    __game.input({ x: 1 }); __game.steps(1); __game.input({}); __game.steps(1); out.right = save.volMusic;
    __game.input({ x: 1 }); __game.steps(1); __game.input({}); out.max = save.volMusic;
    draw(); const b = buttons.find(b => b.label === 'Musik'); out.button = !!b;
    b.cb(); out.cycled = save.volMusic; // 4 -> 0
    b.cb(); out.cycled2 = save.volMusic; // 0 -> 1
    return out;
  });
  expect(r).toEqual({ v0: 4, left: 3, right: 4, max: 4, button: true, cycled: 0, cycled2: 1 });
  await page.keyboard.press('KeyM'); expect(await page.evaluate(() => save.volMusic)).toBe(0);
  await page.keyboard.press('KeyM'); expect(await page.evaluate(() => save.volMusic)).toBe(1);
});

// Nobody can listen in CI, so render every theme offline and check the level: not silent, not clipping, all about equally loud.
test('every theme renders at a sane and even loudness', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const out = {}, real = AC;
    const variants = [['map', true], ['map', false], ['uebung', false], ['w1-1', false], ['w1-1', true], ['w1-2', true], ['w1-3', true], ['w1-4', true], ['w1-4', false], ['w1-f', true], ['boss', true]];
    for (const [id, cold] of variants) for (const int of id === 'boss' ? [0, 2] : [0]) {
      const secs = 16;
      AC = new OfflineAudioContext(2, 44100 * secs, 44100); master = AC.createGain(); master.gain.value = 0.5; master.connect(AC.destination); MUS.bus = null; musicNoise = null;
      const def = THEMES[id], frost = def.fixed ? def.frost : cold ? 0.8 : 0;
      musicBus().gain.value = MUSIC.bus; MUS.int = int;
      musicStart({ id, cold, frost, key: id });
      const th = MUS.cur; th.rig.out.gain.value = 1;
      while (th.next < secs - 0.5) { musicStep(th, th.i, th.next); th.next += th.stepDur; th.i = (th.i + 1) % 128; }
      const d = (await AC.startRendering()).getChannelData(0); let pk = 0, sum = 0; for (let i = 0; i < d.length; i++) { pk = Math.max(pk, Math.abs(d[i])); sum += d[i] * d[i]; }
      out[`${id}${cold ? ' cold' : ''}${int ? ' int' + int : ''}`] = { pk, rms: Math.sqrt(sum / d.length) };
      MUS.cur = null; MUS.bus = null;
    }
    AC = real; master = null;
    return out;
  });
  const rms = Object.values(r).map(v => v.rms);
  for (const [k, v] of Object.entries(r)) { expect(v.pk, `${k} peak`).toBeGreaterThan(0.03); expect(v.pk, `${k} peak`).toBeLessThan(0.5); expect(v.rms, `${k} rms`).toBeGreaterThan(0.01); }
  expect(Math.max(...rms) / Math.min(...rms), 'loudness spread between themes').toBeLessThan(1.6);
});
