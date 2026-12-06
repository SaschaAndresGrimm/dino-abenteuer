// Story: the intro card, the frost on the levels, the thaw after Zack and the Glutstein counter on the map.
const { test, expect } = require('@playwright/test');
const { openGame } = require('./helpers');

test.beforeEach(async ({ page }) => { await openGame(page); });

// press jump on the open card (finishes the typing first, then goes on) until it closes
const READ = `function readCard(max = 40) { let n = 0; while (dlg && n++ < max) { __game.steps(30); __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({}); __game.steps(1); } }`;

test('the intro: first start only, every line has a speaker, a tap advances, Esc skips', async ({ page }) => {
  const r = await page.evaluate(READ => {
    eval(READ + '; window.readCard = readCard');
    for (const k in STORY) for (const l of STORY[k]) if (!SPEAKERS[l.who] || !l.text) return { bad: k };
    __game.restartSave(); __game.input({});
    __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({}); __game.steps(1); // Los geht's
    const out = { open: !!dlg, lines: dlg.lines.length };
    __game.steps(5); const before = dlg.shown; dlgAdvance(); out.guarded = dlg.shown === before; // ignored in the first moments
    __game.steps(30); dlgAdvance(); out.finished = dlg.shown >= lineText().length && dlg.i === 0; // first press completes the line
    dlgAdvance(); out.next = dlg.i === 1;
    __game.input({ pause: true }); __game.steps(1); __game.input({}); // Esc: skip it all
    out.closed = !dlg; out.saved = __game.save.story.intro === true;
    __game.restartSave({ story: { intro: true } }); __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({});
    out.again = !!dlg; // seen: it does not come back
    return out;
  }, READ);
  expect(r).toEqual({ open: true, lines: 5, guarded: true, finished: true, next: true, closed: true, saved: true, again: false });
});

test('the card holds the game still and taps never reach the buttons beneath it', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave(); __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({ x: 1 }); const at = __game.map.at; __game.steps(100);
    return { moved: __game.map.walk !== null || __game.map.at !== at, open: !!dlg };
  });
  expect(r).toEqual({ moved: false, open: true });
});

test('frost lies on the jungle levels until the island thaws, the Übungs-Pfad stays sunny', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave();
    const cold = ['uebung', 'w1-1', 'w1-2', 'w1-3', 'w1-4'].map(id => frostAmount({ id }));
    __game.save.story.thaw = true;
    const warm = ['w1-1', 'w1-4'].map(id => frostAmount({ id }));
    __game.save.story.thaw = false; __game.start('w1-3'); __game.steps(2);
    let err = null; try { draw(); } catch (e) { err = String(e); } // the backdrop draws with frost
    return { cold, warm, err };
  });
  expect(r.cold[0]).toBe(0);
  expect(r.cold.slice(1)).toEqual([...r.cold.slice(1)].sort((a, b) => a - b)); // colder towards the fortress
  expect(r.cold[1]).toBeGreaterThan(0);
  expect(r.warm).toEqual([0, 0]);
  expect(r.err).toBe(null);
});

test('after Zack the map plays the thaw: Glutstein flies, the island warms, the counter lights up', async ({ page }) => {
  const r = await page.evaluate(READ => {
    eval(READ + '; window.readCard = readCard');
    __game.restartSave({ at: 5, story: { intro: true }, done: { uebung: true, 'w1-1': true, 'w1-2': true, 'w1-3': true, 'w1-4': true } });
    __game.start('w1-f'); const g = __game.G; g.amber = 3; finishLevel(); __game.steps(5);
    const out = { counterBefore: glutCount(), warmBefore: islandThawed(), firstWin: g.firstWin };
    goMap(); __game.input({});
    out.talk1 = !!dlg && mapS.thaw.phase === 'talk1';
    readCard(); out.fly = mapS.thaw.phase;
    __game.steps(Math.ceil(THAW.fly * 60) + 2); out.wave = mapS.thaw.phase;
    __game.steps(Math.ceil(THAW.wave * 60) / 2); out.halfWay = !islandThawed();
    draw(); // mid-wave drawing works
    __game.steps(Math.ceil(THAW.wave * 60) / 2 + 3); out.talk2 = !!dlg && mapS.thaw.phase === 'talk2'; out.thawedAtTalk2 = islandThawed();
    readCard(); out.end = mapS.thaw === null && !dlg;
    out.counterAfter = glutCount(); out.saved = JSON.parse(localStorage.getItem('dinoAbenteuer.v1')).story.thaw;
    draw(); // the warm map with the lit counter draws
    goMap(); out.noRepeat = mapS.thaw === null && !dlg; // it plays only once
    out.frostAfter = frostAmount({ id: 'w1-3' });
    return out;
  }, READ);
  expect(r).toEqual({ counterBefore: 0, warmBefore: false, firstWin: true, talk1: true, fly: 'fly', wave: 'wave', halfWay: true, talk2: true, thawedAtTalk2: true, end: true, counterAfter: 1, saved: true, noRepeat: true, frostAfter: 0 });
});

test('a save from before the story: finishing the fortress earlier still gets its thaw on the next visit', async ({ page }) => {
  const r = await page.evaluate(() => {
    __game.restartSave({ at: 5, story: { intro: true }, done: { 'w1-f': true } });
    __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({});
    return { thaw: !!mapS.thaw, dlg: !!dlg };
  });
  expect(r).toEqual({ thaw: true, dlg: true });
});

test('every story line fits the card in three lines, even with long names', async ({ page }) => {
  const r = await page.evaluate(() => {
    save.oliName = 'Maximilian'; save.fabioName = 'Bartholomäus'; save.rexName = 'Tyrannosaurus';
    const w = 880 - 214 - 70, out = [];
    for (const k in STORY) for (const l of STORY[k]) { const n = wrapLines(fmt(l.text), w, 25).length; if (n > 3) out.push(`${k}: ${l.text} (${n})`); }
    return out;
  });
  expect(r).toEqual([]);
});
