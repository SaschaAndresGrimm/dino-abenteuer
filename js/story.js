'use strict';
// Story: the dialog card (portrait, name, typed text), the story texts and the frost that lies on the island until the first Glutstein is back.
// Beats: the intro on the first start, the thaw after Frost-Raptor Zack (played by the map, see startThaw in map.js). Seen beats are kept in save.story.
// =====================================================================
// Story texts
// =====================================================================
// who: goetti, frost, oli, fabio, chili, kiwi. Names in {braces} come from the save (see fmt). Swiss spelling, short lines.
const STORY = {
  intro: [
    { who: 'goetti', text: 'Ihr zwei! Spürt ihr das? Es wird immer kälter auf der Insel.' },
    { who: 'goetti', text: 'Das Feuerherz im Vulkan ist grau. Jemand hat seine sieben Glutsteine gestohlen!' },
    { who: 'frost', text: 'Hahaha! Ab jetzt ist für immer Winter! Mein Eispalast schmilzt nie mehr!', sfx: 'laugh' },
    { who: 'goetti', text: 'Graf Frostzahn! {oli}, {fabio}, {rex}: Holt die Glutsteine zurück!' },
    { who: 'kiwi', text: 'Ich zeige euch den Weg!' },
    { who: 'fabio', text: 'Ich brüll ihn weg!' },
  ],
  // before a plate, the first time Rex enters it (levelCard): a hint for the idea of the level, in the voice of a helper
  'pre:w1-1': [
    { who: 'kiwi', text: 'Willkommen im Kauri-Wald! Die Bäume hier sind über tausend Jahre alt.' },
    { who: 'kiwi', text: 'Springt auf die grünen Farne: Sie federn euch ganz hoch hinauf!' },
  ],
  'pre:w1-2': [
    { who: 'goetti', text: 'Vorsicht! Frostzahn hat hier Schneekanonen aufgestellt.' },
    { who: 'chili', text: 'Die Schneebälle rollen auch über Raptoren. Das merken wir uns!' },
  ],
  'pre:w1-3': [
    { who: 'kiwi', text: 'Die Baumkronen! Hier oben fahren Planken und Lifte. Wartet auf den richtigen Moment.' },
    { who: 'chili', text: 'Und bleibt nicht auf trockenen Ästen stehen!' },
  ],
  'pre:w1-4': [
    { who: 'goetti', text: 'Die Weka-Wiese. Wekas klauen Bernstein, aber sie sind ganz harmlos.' },
    { who: 'fabio', text: 'Ich hol mir alles zurück!' },
    { who: 'oli', text: 'Und hört ihr die Schalter ticken? Blau hält nur kurz. Dann rennen wir!' },
  ],
  'pre:bonus1': [
    { who: 'kiwi', text: 'Ihr habt den Geheimausgang gefunden! Das ist die Glühwurm-Grotte.' },
    { who: 'fabio', text: 'Hier liegt ja überall Bernstein! Und Hänge zum Rutschen!' },
  ],
  'pre:bonus2': [
    { who: 'kiwi', text: 'Noch ein Geheimausgang! Das ist die Weka-Schatzkammer.' },
    { who: 'fabio', text: 'Die Wekas haben hier ihren ganzen Bernstein versteckt!' },
  ],
  'pre:bonus3': [
    { who: 'kiwi', text: 'Der Geheimausgang im Kauri-Wald! Das ist die Hüpf-Höhle.' },
    { who: 'fabio', text: 'Farne, Farne, Farne! Los, hüpfen!' },
  ],
  'pre:bonus4': [
    { who: 'kiwi', text: 'Der Geheimlift in den Baumkronen! Das ist die Lianen-Grotte.' },
    { who: 'fabio', text: 'Wackelige Bretter. Ich halte mich fest!' },
  ],
  'pre:w1-f': [
    { who: 'goetti', text: 'Das ist die Farn-Festung. Dort wartet Frost-Raptor Zack mit dem Glutstein.' },
    { who: 'goetti', text: 'Springt auf seinen Kopf, wenn er benommen ist!' },
    { who: 'chili', text: 'Und wenn es eng wird, brüllt {fabio}!' },
  ],
  // after the first win of 1-1 (the outro showed the Krallenkönig with a Glutstein)
  king: [
    { who: 'chili', text: 'Da! Der Krallenkönig! Er hat einen Glutstein!' },
    { who: 'goetti', text: 'Lasst euch nicht ärgern. Ihr macht das zusammen, und ich bin da.' },
    { who: 'fabio', text: 'Den holen wir uns auch noch!' },
  ],
  thaw1: [
    { who: 'goetti', text: 'Ihr habt Zack besiegt und den ersten Glutstein gefunden!' },
    { who: 'goetti', text: 'Schnell, bringt ihn zum Feuerherz!' },
  ],
  thaw2: [
    { who: 'goetti', text: 'Seht ihr? Das Feuerherz glüht wieder, und der Schnee schmilzt!' },
    { who: 'frost', text: 'Pah! Das ist erst einer von sieben! Die anderen sechs bekommt ihr nie!' },
    { who: 'chili', text: 'Wir holen sie alle!' },
    { who: 'kiwi', text: 'Ich kenne den Weg zu den Glühwurm-Höhlen. Die nächste Welt kommt bald!' },
  ],
};
const SPEAKERS = { // display name, voice pitch for the typing blips, dialog card paper colour
  goetti: { name: 'Götti', pitch: 1, paper: '#fff3d6' },
  frost: { name: 'Graf Frostzahn', pitch: 0.62, paper: '#e3eef8' },
  oli: { name: '{oli}', pitch: 1.25, paper: '#fff3d6' },
  fabio: { name: '{fabio}', pitch: 1.5, paper: '#fff3d6' },
  chili: { name: 'Chili', pitch: 1.8, paper: '#fff3d6' },
  kiwi: { name: 'Kiwi', pitch: 1.6, paper: '#fff3d6' },
};
const DIALOG = { speed: 42, guard: 0.2 }; // letters per second; seconds before the first press counts

// =====================================================================
// Frost
// =====================================================================
// Frostzahn's cold lies on the island until the first Glutstein is back at the Feuerherz (save.story.thaw).
// The levels get colder the nearer they are to his fortress; the Übungs-Pfad stays sunny.
const FROST_LEVEL = { 'w1-1': 0.35, 'w1-2': 0.5, 'w1-3': 0.65, 'w1-4': 0.8 };
function islandThawed() { return !!save.story.thaw; }
function frostAmount(def) { return islandThawed() || !def ? 0 : FROST_LEVEL[def.id] || 0; }
function glutCount() { return save.done['w1-f'] && save.story.thaw ? 1 : 0; } // Glutsteine back at the Feuerherz (one per world)

// =====================================================================
// Dialog card
// =====================================================================
let dlg = null; // the open dialog: { lines, i, shown (letters), age, done }
function levelCard(id) { // the plate's first-visit card; it plays once (also when skipped)
  const key = 'pre:' + id; if (!STORY[key] || save.story[key]) return;
  openDialog(key, () => { save.story[key] = true; writeSave(); });
}
function openDialog(key, done) {
  dlg = { lines: STORY[key], i: 0, shown: 0, age: 0, done: done || null, tick: 0 };
  announceLine();
}
function announceLine() { const l = dlg.lines[dlg.i]; if (l.sfx && SFX[l.sfx]) SFX[l.sfx](); }
function lineText() { return fmt(dlg.lines[dlg.i].text); }
function closeDialog() {
  const d = dlg; dlg = null;
  if (typeof mapS !== 'undefined') mapS.prevJump = true; // a held jump must not start a level when the card closes
  if (G) G.prevJump = true;
  if (d && d.done) d.done();
}
function dlgAdvance() { // a press or tap: finish the line, then go on to the next
  const d = dlg; if (!d || d.age < DIALOG.guard) return;
  const full = lineText().length;
  if (d.shown < full) { d.shown = full; return; }
  SFX.click();
  if (d.i + 1 < d.lines.length) { d.i++; d.shown = 0; d.tick = 0; announceLine(); } else closeDialog();
}
function stepDialog(dt, raw) {
  const d = dlg;
  d.age += dt;
  const full = lineText().length, was = Math.floor(d.shown);
  d.shown = Math.min(full, d.shown + dt * DIALOG.speed);
  if (Math.floor(d.shown) > was && Math.floor(d.shown) % 2 === 0 && lineText()[Math.floor(d.shown) - 1] !== ' ') SFX.blip(SPEAKERS[d.lines[d.i].who].pitch);
  if (raw.pause) { closeDialog(); return; } // Esc / P / Start skips the whole card
  if (raw.jumpEdge) dlgAdvance();
  if (dlg) { mapS.prevJump = raw.jump; if (G) G.prevJump = raw.jump; }
}

// Graf Frostzahn: a vain sabre-toothed cat with a small crown (drawn like drawPortrait, which has no frost)
function drawFrostHead(cx, cy, r) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(r / 40, r / 40); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const fur = vgrad(-34, 34, '#f1f7fd', '#b9cde4', '#8ea8c8');
  for (const s of [-1, 1]) { // ears
    ctx.beginPath(); ctx.moveTo(s * 10, -22); ctx.lineTo(s * 30, -48); ctx.lineTo(s * 36, -12); ctx.closePath(); ctx.fillStyle = fur; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 18, -22); ctx.lineTo(s * 29, -38); ctx.lineTo(s * 31, -18); ctx.closePath(); ctx.fillStyle = '#e8b4c8'; ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(-36, -4); ctx.quadraticCurveTo(-44, 10, -34, 18); ctx.lineTo(-40, 30); ctx.lineTo(-22, 28); ctx.quadraticCurveTo(0, 46, 22, 28); ctx.lineTo(40, 30); ctx.lineTo(34, 18); ctx.quadraticCurveTo(44, 10, 36, -4); // fluffy cheeks
  ctx.quadraticCurveTo(30, -30, 0, -30); ctx.quadraticCurveTo(-30, -30, -36, -4); ctx.closePath(); ctx.fillStyle = fur; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = 'rgba(70,100,140,.45)'; ctx.lineWidth = 2; for (const s of [-1, 1]) for (const y of [-14, -8]) { ctx.beginPath(); ctx.moveTo(s * 33, y); ctx.lineTo(s * 20, y + 2); ctx.stroke(); } // stripes
  for (const s of [-1, 1]) { // half-closed, superior eyes
    ctx.beginPath(); ctx.ellipse(s * 15, -3, 8, 6, 0, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    circle(s * 15 + 1, -2, 4, '#3a9be0'); circle(s * 15 + 1, -2, 1.8, INK);
    ctx.beginPath(); ctx.moveTo(s * 5, -9 + s * 0); ctx.lineTo(s * 25, -10 - s * 0); ctx.lineWidth = 4.5; ctx.strokeStyle = '#8ea8c8'; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); // heavy lid
    ctx.beginPath(); ctx.moveTo(s * 7, -17); ctx.lineTo(s * 24, -13); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); // raised brow
  }
  ctx.beginPath(); ctx.moveTo(-5, 7); ctx.lineTo(5, 7); ctx.lineTo(0, 13); ctx.closePath(); ctx.fillStyle = '#e8708f'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); // nose
  ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(0, 17); ctx.moveTo(-14, 19); ctx.quadraticCurveTo(-7, 24, 0, 17); ctx.quadraticCurveTo(7, 24, 14, 17); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke(); // sly smile
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 11, 19); ctx.lineTo(s * 8, 40); ctx.lineTo(s * 4, 20); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke(); } // sabre teeth
  ctx.beginPath(); ctx.moveTo(-16, -29); ctx.lineTo(-18, -44); ctx.lineTo(-8, -37); ctx.lineTo(0, -48); ctx.lineTo(8, -37); ctx.lineTo(18, -44); ctx.lineTo(16, -29); ctx.closePath(); ctx.fillStyle = vgrad(-48, -29, '#ffe27a', '#e0a010'); ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke(); // crown
  circle(0, -40, 2.4, '#ff5a4a');
  ctx.restore();
}
function drawSpeaker(who, cx, cy, r) {
  if (who !== 'frost') { drawPortrait(who, cx, cy, r, false); return; }
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = '#cfe4f7'; ctx.fill(); ctx.clip();
  drawFrostHead(cx, cy + r * 0.12, r * 0.86);
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = '#6b4a2b'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
}
function drawDialog() {
  const d = dlg, l = d.lines[d.i], sp = SPEAKERS[l.who];
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(0, 0, W, H);
  const x = 40, y = 346, w = 880, h = 168, full = lineText().length, left = l.who !== 'frost';
  woodFrame(x, y, w, h, 22, sp.paper);
  const cx = left ? 128 : W - 128, tx = left ? 214 : 70, bob = d.shown < full ? Math.sin(T * 14) * 1.5 : 0; // the speaker bobs while talking
  drawSpeaker(l.who, cx, y + 4 + bob, 62);
  txt(fmt(sp.name), tx, y + 40, 26, '#c0501a', 'left');
  const lines = wrapLines(lineText(), w - 214 - 70, 25), count = Math.floor(d.shown);
  let k = 0;
  lines.forEach((ln, i) => { txt(ln.slice(0, clamp(count - k, 0, ln.length)), tx, y + 78 + i * 32, 25, '#3b2410', 'left'); k += ln.length + 1; }); // wrapLines splits at single spaces
  if (d.shown >= full && Math.sin(T * 6) > -0.3) { ctx.fillStyle = '#c0501a'; ctx.beginPath(); ctx.moveTo(x + w - 52, y + h - 42); ctx.lineTo(x + w - 32, y + h - 42); ctx.lineTo(x + w - 42, y + h - 30); ctx.closePath(); ctx.fill(); }
  const go = lastKind === 'touch' ? 'Tippen' : BTN_SHORT[lastKind].jump;
  txt(`${go}: weiter`, x + w - 60, y + h - 22, 15, '#8a6a40', 'right', 'normal');
}
