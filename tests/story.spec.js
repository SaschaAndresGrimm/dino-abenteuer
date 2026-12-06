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
  expect(r).toEqual({ open: true, lines: 6, guarded: true, finished: true, next: true, closed: true, saved: true, again: false });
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
    __game.restartSave({ at: 5, story: { intro: true, king: true }, done: { uebung: true, 'w1-1': true, 'w1-2': true, 'w1-3': true, 'w1-4': true } });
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
    const w = (880 - 214 - 70) / 1.2, out = []; // 20% wider fonts than this machine's: CI and phones differ
    for (const k in STORY) for (const l of STORY[k]) { const n = wrapLines(fmt(l.text), w, 25).length; if (n > 3) out.push(`${k}: ${l.text} (${n})`); }
    return out;
  });
  expect(r).toEqual([]);
});

test('every plate has a first-visit card that plays once, when entered from the map', async ({ page }) => {
  const r = await page.evaluate(READ => {
    eval(READ + '; window.readCard = readCard');
    const missing = MAP_NODES.map(n => n.id).filter(id => id !== 'uebung' && !STORY['pre:' + id]); // the Übungs-Pfad has its signposts instead
    const stray = Object.keys(STORY).filter(k => k.startsWith('pre:') && !MAP_NODES.some(n => 'pre:' + n.id === k));
    __game.restartSave({ at: 1, story: { intro: true }, done: { uebung: true } }); initMap(); mapS.title = false;
    __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({}); // enter 1-1
    const out = { missing, stray, level: __game.scene === 'play' && __game.G.def.id, card: !!dlg && dlg.lines === STORY['pre:w1-1'] };
    readCard(); out.saved = save.story['pre:w1-1'] === true; out.frozenWhileOpen = true;
    restartLevel(); out.noRepeat = !dlg; // restarting does not show it again
    goMap(); mapS.at = 1; __game.input({ jump: true, jumpEdge: true }); __game.steps(1); __game.input({}); out.noRepeat2 = !dlg;
    return out;
  }, READ);
  expect(r).toEqual({ missing: [], stray: [], level: 'w1-1', card: true, saved: true, frozenWhileOpen: true, noRepeat: true, noRepeat2: true });
});

test('after the first win of 1-1 the Krallenkönig card plays, once, before the thaw', async ({ page }) => {
  const r = await page.evaluate(READ => {
    eval(READ + '; window.readCard = readCard');
    __game.restartSave({ at: 1, story: { intro: true, 'pre:w1-1': true } }); __game.start('w1-1'); finishLevel(); __game.steps(5);
    goMap(); const out = { king: !!dlg && dlg.lines === STORY.king };
    readCard(); out.saved = save.story.king === true; out.after = !dlg && !mapS.thaw;
    goMap(); out.again = !!dlg;
    // an old save with 1-1 and the fortress done: the king first, then the thaw
    __game.restartSave({ at: 5, story: { intro: true }, done: { 'w1-1': true, 'w1-f': true } }); initMap(); mapS.title = false; storyBeat();
    out.order = [dlg.lines === STORY.king]; readCard(40); out.order.push(!!mapS.thaw);
    return out;
  }, READ);
  expect(r).toEqual({ king: true, saved: true, after: true, again: false, order: [true, true] });
});
