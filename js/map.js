'use strict';
// World map: the start card, then Rex walks along a path between level plates. A plate opens when the one before it is done.
// =====================================================================
// World map
// =====================================================================
// Nodes in path order; id = level id in LEVELS. The path between two nodes is a quadratic curve through c (control point).
const MAP_NODES = [
  { id: 'uebung', x: 120, y: 410, kind: 'sign', short: 'Übung' },
  { id: 'w1-1', x: 270, y: 408, c: [190, 450], short: '1' },
  { id: 'w1-2', x: 400, y: 318, c: [360, 400], short: '2' },
  { id: 'w1-3', x: 560, y: 352, c: [470, 280], short: '3' },
  { id: 'w1-4', x: 690, y: 262, c: [660, 360], short: '4' },
  { id: 'w1-f', x: 836, y: 196, c: [780, 270], kind: 'fort', short: 'Festung' },
];
const MAP_WALK = 1.6; // nodes per second
let mapS = { at: 0, walk: null, title: true, prevX: 0, prevJump: true, go: false, unlock: -1, unlockT: 0 };

function levelIndex(id) { return LEVELS.findIndex(l => l.id === id); }
function nodeOpen(i) { return i <= 1 || !!save.done[MAP_NODES[i - 1].id]; }
const amberTotals = {};
function levelStats(id) { if (!(id in amberTotals)) { const lv = parseLevel(LEVELS[levelIndex(id)]); amberTotals[id] = { amber: lv.amberTotal, sparks: lv.sparkTotal }; } return amberTotals[id]; }
const levelAmberTotal = id => levelStats(id).amber, levelSparkTotal = id => levelStats(id).sparks;

function initMap() {
  scene = 'map'; menu = null;
  mapS = { at: clamp(save.at | 0, 0, MAP_NODES.length - 1), walk: null, title: true, prevX: 0, prevJump: true, go: false, unlock: -1, unlockT: 0 };
  if (!nodeOpen(mapS.at)) mapS.at = 1;
}
// Back from a level. After a first win the next plate pops open and Rex walks over to it.
function goMap() {
  const won = G && G.firstWin, i = G ? MAP_NODES.findIndex(n => n.id === G.def.id) : -1;
  scene = 'map'; menu = null; toasts = []; parts = [];
  mapS.title = false; mapS.walk = null; mapS.go = false; mapS.prevJump = true;
  if (i >= 0) mapS.at = i;
  if (won && i >= 0 && i + 1 < MAP_NODES.length && nodeOpen(i + 1)) { mapS.unlock = i + 1; mapS.unlockT = 0; SFX.sprout(); }
  storeAt();
}
function storeAt() { if (save.at !== mapS.at) { save.at = mapS.at; writeSave(); } }

// path position: t in [0, 1] from node a to the next node a + 1
function pathPoint(a, t) {
  const p = MAP_NODES[a], q = MAP_NODES[a + 1], c = q.c || [(p.x + q.x) / 2, (p.y + q.y) / 2], u = 1 - t;
  return { x: u * u * p.x + 2 * u * t * c[0] + t * t * q.x, y: u * u * p.y + 2 * u * t * c[1] + t * t * q.y };
}
function rexMapPos() {
  const w = mapS.walk; if (!w) return { x: MAP_NODES[mapS.at].x, y: MAP_NODES[mapS.at].y, face: 1 };
  const a = Math.min(w.from, w.to), t = w.from < w.to ? w.t : 1 - w.t, pt = pathPoint(a, t);
  return { x: pt.x, y: pt.y, face: w.to > w.from ? 1 : -1 };
}
// start walking one plate towards target (when it is open)
function mapStep(dir) {
  const to = mapS.at + dir;
  if (to < 0 || to >= MAP_NODES.length || !nodeOpen(to)) return false;
  mapS.walk = { from: mapS.at, to, t: 0 }; return true;
}
function enterNode(i) {
  const li = levelIndex(MAP_NODES[i].id); if (li < 0) return;
  SFX.click(); startLevel(li);
}
function mapConfirm() {
  if (mapS.title) { mapS.title = false; SFX.click(); return; }
  if (!mapS.walk) enterNode(mapS.at);
}
function mapTap(p) {
  if (mapS.title) { mapConfirm(); return true; }
  const i = MAP_NODES.findIndex(n => Math.hypot(p.x - n.x, p.y - n.y) < 46);
  if (i < 0 || !nodeOpen(i)) return false;
  if (i === mapS.at && !mapS.walk) { enterNode(i); return true; }
  mapS.target = i; mapS.go = true; return true; // walk there, then start the level
}
function stepMap(dt, raw) {
  const jumpEdge = raw.jumpEdge || (raw.jump && !mapS.prevJump); mapS.prevJump = raw.jump;
  if (menu) { if (raw.pause) closeMenu(); else stepMenu(raw); return; }
  if (raw.pause && !mapS.title) { openMenu(); return; }
  if (mapS.unlock >= 0) { mapS.unlockT += dt; if (mapS.unlockT > 0.7 && !mapS.walk && mapS.at === mapS.unlock - 1) { mapS.target = mapS.unlock; } if (mapS.unlockT > 1.6) mapS.unlock = -1; }
  if (mapS.title) { if (jumpEdge) mapConfirm(); mapS.prevX = raw.x; return; }
  const w = mapS.walk;
  if (w) {
    w.t += dt * MAP_WALK;
    if (w.t >= 1) { mapS.at = w.to; mapS.walk = null; storeAt(); if (mapS.go && mapS.target === mapS.at) { mapS.go = false; mapS.target = null; enterNode(mapS.at); return; } }
  }
  if (!mapS.walk && mapS.target != null && mapS.target !== mapS.at) { if (!mapStep(Math.sign(mapS.target - mapS.at))) { mapS.target = null; mapS.go = false; } }
  else if (!mapS.walk && mapS.target === mapS.at) { mapS.target = null; mapS.go = false; }
  if (!mapS.walk && raw.x && raw.x !== mapS.prevX) { mapS.target = null; mapS.go = false; mapStep(raw.x); }
  else if (!mapS.walk && raw.x && mapS.holdT > 0.35) { mapStep(raw.x); mapS.holdT = 0; } // holding the direction keeps walking
  mapS.holdT = raw.x ? (mapS.holdT || 0) + dt : 0;
  mapS.prevX = raw.x;
  if (!mapS.walk && (jumpEdge || raw.fireEdge)) enterNode(mapS.at);
}

// ---------- drawing ----------
let mapCache = null;
function paintMapArt(g) { // the island, painted once: sea, beach, fern forest, kauri giants, the grey volcano far away
  g.fillStyle = vgrad(0, H, '#2f8fc4', '#4fb2d8', '#2a7fb4'); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) { const x = hash(i * 3.3) * W, y = hash(i * 7.7) * H; g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8, 0.2, Math.PI - 0.2); g.stroke(); }
  const island = (pad, col) => {
    g.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.05) {
      const r = 1 + 0.06 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 11), x = 480 + Math.cos(a) * (440 + pad) * r, y = 300 + Math.sin(a) * (230 + pad) * r;
      a === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.closePath(); g.fillStyle = col; g.fill();
  };
  island(26, 'rgba(255,255,255,.35)'); island(16, '#f1dc9e'); island(0, vgrad(60, 540, '#7cc46a', '#4f9e4c', '#3e8642'));
  // volcano with the grey Feuerherz (top right, far away)
  g.beginPath(); g.moveTo(700, 130); g.lineTo(790, 30); g.lineTo(830, 30); g.lineTo(920, 130); g.closePath(); g.fillStyle = vgrad(30, 130, '#9a8f8a', '#6f6560'); g.fill();
  g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.moveTo(790, 30); g.lineTo(800, 48); g.lineTo(812, 38); g.lineTo(822, 50); g.lineTo(830, 30); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); // snow cap: the island is freezing
  // fern forest: clumps of round crowns, darker towards the south
  for (let i = 0; i < 140; i++) {
    const x = 90 + hash(i * 5.1) * 780, y = 120 + hash(i * 8.9) * 340, r = 14 + hash(i * 2.7) * 12;
    if (MAP_NODES.some(n => Math.hypot(n.x - x, n.y - y) < 60) || (x > 690 && y < 150)) continue;
    let near = false; for (let a = 0; a < MAP_NODES.length - 1 && !near; a++) for (let t = 0; t <= 1; t += 0.1) { const pt = pathPoint(a, t); if (Math.hypot(pt.x - x, pt.y - y) < 36) { near = true; break; } }
    if (near) continue;
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x + 4, y + r * 0.7, r, r * 0.4, 0, 0, 7); g.fill();
    const c = ['#2f7a3e', '#3a8c46', '#46a050'][i % 3];
    g.fillStyle = INK; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.45, 0, 7); g.fill();
  }
  // snow drifts: Frostzahn's cold has reached the island
  for (let i = 0; i < 14; i++) { const x = 120 + hash(i * 9.3) * 720, y = 140 + hash(i * 4.1) * 320; g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x, y, 16 + hash(i) * 14, 5, 0, 0, 7); g.fill(); }
}
function drawMap() {
  const k = Math.min(2, SC * DPR);
  if (!mapCache || mapCache.k !== k) {
    const c = document.createElement('canvas'); c.width = Math.ceil(W * k); c.height = Math.ceil(H * k);
    const g = c.getContext('2d'); g.scale(k, k); const old = ctx; ctx = g; try { paintMapArt(g); } finally { ctx = old; }
    mapCache = { k, c };
  }
  ctx.drawImage(mapCache.c, 0, 0, W, H);
  // the path: solid between open plates, faint dots towards locked ones
  for (let a = 0; a < MAP_NODES.length - 1; a++) {
    const open = nodeOpen(a + 1), fresh = mapS.unlock === a + 1 ? clamp(mapS.unlockT / 0.7, 0, 1) : 1;
    for (let t = 0.06; t < 0.95; t += 0.08) {
      const pt = pathPoint(a, t), on = open && t <= fresh;
      circle(pt.x, pt.y + 2, on ? 6 : 4, 'rgba(0,0,0,.25)'); circle(pt.x, pt.y, on ? 6 : 4, on ? '#fff3c0' : 'rgba(255,243,192,.45)');
    }
  }
  MAP_NODES.forEach((n, i) => drawMapNode(n, i));
  // Rex with the boys
  const r = rexMapPos(), bob = mapS.walk ? Math.abs(Math.sin(T * 12)) * 3 : 0;
  ell(r.x, r.y - 6, 24, 6, 0, 'rgba(0,0,0,.3)');
  oRex(r.x - r.face * 6, r.y - 12 - bob, 0.3, mapS.walk ? T * 14 : 0, 0, { rider: true, flip: r.face < 0 }); // stands just behind the plate's number
  // header and amber
  woodFrame(W / 2 - 200, 10, 400, 54, 18);
  txt('Welt 1: Farn-Dschungel', W / 2, 38, 28, '#3b2410');
  rr(14, 14, 132, 44, 22); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill(); drawAmber(40, 36, 14); otxt(String(save.amber), 96, 37, 24, '#ffe08a', 'rgba(0,0,0,.6)', 5);
  if (!mapS.title && !menu) {
    button('Menü', W - 140, 12, 126, 48, () => openMenu(), { icon: icon('pause'), color: '#e8dcc0', size: 22 });
    drawMapInfo();
  }
  drawToasts();
  if (menu) drawMenu();
  else if (mapS.title) drawTitle();
}
function drawMapNode(n, i) {
  const open = nodeOpen(i), done = !!save.done[n.id], here = i === mapS.at && !mapS.walk;
  const pop = mapS.unlock === i ? 1 + 0.35 * Math.max(0, Math.sin(clamp(mapS.unlockT / 0.8, 0, 1) * Math.PI)) : 1;
  ctx.save(); ctx.translate(n.x, n.y); ctx.scale(pop, pop);
  if (here) glow(0, 0, 60, '255,230,140', 0.45 + 0.15 * Math.sin(T * 4));
  if (n.kind === 'fort') drawMapFort(open, done);
  else if (n.kind === 'sign') {
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -34); ctx.stroke(); ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 5; ctx.stroke();
    rr(-24, -58, 48, 32, 7); ctx.fillStyle = vgrad(-58, -26, '#e8b070', '#b97a3c'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    otxt('?', 0, -42, 24, '#ffe08a', INK, 4);
  } else {
    ell(0, 6, 30, 12, 0, 'rgba(0,0,0,.3)');
    ell(0, 0, 30, 16, 0, INK); ell(0, -2, 27, 13, 0, open ? (done ? '#9fe39a' : '#e8dcc0') : '#9a948a');
    ell(-6, -6, 12, 4, 0, 'rgba(255,255,255,.4)');
    otxt(n.short, 0, -2, 22, open ? '#3b2410' : '#5a554c', 'rgba(255,255,255,.6)', 3);
  }
  if (!open) ico('lock', 22, -22, 24);
  else if (done) { circle(22, -22, 13, INK); circle(22, -22, 11, '#2fae5a'); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(16, -22); ctx.lineTo(21, -17); ctx.lineTo(29, -27); ctx.stroke(); }
  ctx.restore();
  const sp = save.sparks[n.id] || [], st = levelSparkTotal(n.id);
  if (open && st) for (let k = 0; k < st; k++) drawGlutfunke(n.x - (st - 1) * 9 + k * 18, n.y + 24, 0.32, 0, !sp[k]); // the level's Glutfunken
  if (open && n.kind !== 'sign' && done && (save.best[n.id] || 0) >= levelAmberTotal(n.id)) { glow(n.x - 24, n.y - 22, 20, '255,190,80', 0.6); drawAmber(n.x - 24, n.y - 22, 9); } // all amber
}
function drawMapFort(open, done) { // the fern fortress: two stone towers and a gate, a frost flag (a green one once Zack is beaten)
  ell(0, 8, 48, 12, 0, 'rgba(0,0,0,.3)');
  const stone = open ? ['#b8b2a6', '#8a8478'] : ['#8f8a80', '#6c675e'];
  for (const sx of [-26, 26]) { rr(sx - 13, -58, 26, 64, 4); ctx.fillStyle = vgrad(-58, 6, stone[0], stone[1]); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); for (const dx of [-8, 0, 8]) { rr(sx + dx - 3, -66, 6, 9, 1); ctx.fill(); ctx.stroke(); } }
  rr(-16, -40, 32, 46, 4); ctx.fillStyle = vgrad(-40, 6, stone[0], stone[1]); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(-10, -16); ctx.quadraticCurveTo(0, -30, 10, -16); ctx.lineTo(10, 6); ctx.closePath(); ctx.fillStyle = '#3a2614'; ctx.fill(); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(26, -66); ctx.lineTo(26, -96); ctx.stroke();
  const wave = Math.sin(T * 4) * 3;
  ctx.beginPath(); ctx.moveTo(27, -96); ctx.quadraticCurveTo(40, -92 + wave, 50, -88); ctx.quadraticCurveTo(40, -82 - wave, 27, -78); ctx.closePath(); ctx.fillStyle = done ? '#2fae5a' : '#8fd3ff'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  for (const [x, y] of [[-30, -60], [22, -60], [0, -42]]) ell(x, y, 10, 3.5, 0, 'rgba(255,255,255,.85)'); // snow on the battlements
}
function drawMapInfo() {
  if (mapS.walk) return;
  const n = MAP_NODES[mapS.at], def = LEVELS[levelIndex(n.id)]; if (!def) return;
  const done = !!save.done[n.id], bw = 440, bh = 78, x = W / 2 - bw / 2, y = H - bh - 12;
  woodFrame(x, y, bw, bh, 18);
  fitTxt(def.name, W / 2, y + 26, bw - 40, 26, '#3b2410', 'center');
  const total = levelAmberTotal(n.id), line = done ? `Bernstein: ${save.best[n.id] || 0} / ${total}` : n.kind === 'fort' ? 'Hier wartet Frost-Raptor Zack!' : 'Neu!';
  const go = lastKind === 'touch' ? 'Tippen' : BTN_SHORT[lastKind].jump;
  fitTxt(`${line} · ${go}: Los!`, W / 2, y + 56, bw - 40, 19, '#7a4a20', 'center', 'normal'); // fonts differ between machines: shrink to fit
}
function drawTitle() {
  panel(250, 90, 460, 370);
  txt('Dino-Abenteuer', W / 2, 142, 42, '#3b2410');
  txt('Das Feuerherz', W / 2, 186, 26, '#c0501a');
  txt('Laufen, springen, Bernstein sammeln!', W / 2, 226, 21, '#3b2410', 'center', 'normal');
  txt(BUILD === 'dino-abenteuer-build' ? 'dev' : BUILD, W - 12, H - 14, 13, 'rgba(255,255,255,.8)', 'right', 'normal');
  button('Los geht\'s!', W / 2 - 120, 262, 240, 64, () => mapConfirm(), { icon: icon('play') });
  button('Steuerung', W / 2 - 120, 350, 240, 54, () => openMenu('controls'), { icon: icon('gear'), color: '#e8dcc0', size: 24 });
}
