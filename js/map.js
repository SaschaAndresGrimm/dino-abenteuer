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
  // side plates: they hang off a main plate (branch = its id) and open when the secret exit of that level was found (save.secret)
  { id: 'bonus1', x: 318, y: 232, c: [340, 270], kind: 'bonus', short: '★', branch: 'w1-2' },
  { id: 'bonus2', x: 770, y: 372, c: [770, 310], kind: 'bonus', short: '★', branch: 'w1-4' },
  { id: 'bonus3', x: 196, y: 318, c: [205, 365], kind: 'bonus', short: '★', branch: 'w1-1' },
  { id: 'bonus4', x: 660, y: 432, c: [610, 410], kind: 'bonus', short: '★', branch: 'w1-3' },
];
const MAIN_N = MAP_NODES.filter(n => !n.branch).length; // the main path comes first in the list
const MAP_WALK = 1.6; // nodes per second
let mapS = { at: 0, walk: null, title: true, prevX: 0, prevJump: true, go: false, unlock: -1, unlockT: 0, thaw: null };

function levelIndex(id) { return LEVELS.findIndex(l => l.id === id); }
function nodeOpen(i) { const n = MAP_NODES[i]; if (n.branch) return !!save.secret[n.branch]; return i <= 1 || !!save.done[MAP_NODES[i - 1].id]; }
const branchParent = i => MAP_NODES.findIndex(n => n.id === MAP_NODES[i].branch); // index of the main plate a side plate hangs off
// the plate to walk to next on the way to `target` (the main path is a line; a side plate is reached from its parent)
function nextToward(from, target) {
  if (from === target) return from;
  const side = i => MAP_NODES[i].branch ? branchParent(i) : -1;
  if (side(from) >= 0) return side(from);                    // on a side plate: back to its parent first
  if (side(target) >= 0) return from === side(target) ? target : from + Math.sign(side(target) - from);
  return from + Math.sign(target - from);
}
const amberTotals = {};
function levelStats(id) { if (!(id in amberTotals)) { const lv = parseLevel(LEVELS[levelIndex(id)]); amberTotals[id] = { amber: lv.amberTotal, sparks: lv.sparkTotal }; } return amberTotals[id]; }
const levelAmberTotal = id => levelStats(id).amber, levelSparkTotal = id => levelStats(id).sparks;

function initMap() {
  scene = 'map'; menu = null;
  mapS = { at: clamp(save.at | 0, 0, MAP_NODES.length - 1), walk: null, title: true, prevX: 0, prevJump: true, go: false, unlock: -1, unlockT: 0, thaw: null };
  if (!nodeOpen(mapS.at)) mapS.at = 1;
}
// Back from a level. After a first win the next plate pops open and Rex walks over to it.
function goMap() {
  const won = G && G.firstWin, i = G ? MAP_NODES.findIndex(n => n.id === G.def.id) : -1;
  scene = 'map'; menu = null; toasts = []; parts = [];
  mapS.title = false; mapS.walk = null; mapS.go = false; mapS.prevJump = true;
  if (i >= 0) mapS.at = i;
  mapS.unlockNext = -1;
  if (won && i >= 0 && i + 1 < MAIN_N && nodeOpen(i + 1)) { mapS.unlock = i + 1; mapS.unlockT = 0; SFX.sprout(); }
  if (G && G.secretExit && G.firstSecret) { // the secret path pops open first; the next main plate follows (and Rex walks over)
    const b = MAP_NODES.findIndex(n => n.branch === G.def.id);
    if (b >= 0) { mapS.unlockNext = mapS.unlock; mapS.unlock = b; mapS.unlockT = 0; SFX.sprout(); toast('Ein Geheimpfad!', '#d9b8ff'); }
  }
  storeAt();
  storyBeat();
}
function storeAt() { if (save.at !== mapS.at) { save.at = mapS.at; writeSave(); } }

// ---------- story beats ----------
// The next story beat that has not been seen: the intro on the first start, the Krallenkönig after 1-1, the thaw once Zack is beaten.
function storyBeat() {
  if (!save.story.intro) openDialog('intro', () => { save.story.intro = true; writeSave(); storyBeat(); });
  else if (save.done['w1-1'] && !save.story.king) openDialog('king', () => { save.story.king = true; writeSave(); storyBeat(); });
  else if (save.done['w1-f'] && !save.story.thaw && !mapS.thaw) startThaw();
}
// The thaw: Götti talks, the Glutstein flies to the Feuerherz, a wave of warmth spreads over the island from the volcano, Götti and the others talk.
const THAW = { fly: 1.7, wave: 3.4, from: [836, 118], to: [810, 44], ctrl: [690, 10], radius: 1180 };
function startThaw() {
  mapS.thaw = { phase: 'talk1', t: 0 };
  openDialog('thaw1', () => { mapS.thaw.phase = 'fly'; mapS.thaw.t = 0; });
}
function thawPos(k) { const u = 1 - k, a = THAW.from, c = THAW.ctrl, b = THAW.to; return { x: u * u * a[0] + 2 * u * k * c[0] + k * k * b[0], y: u * u * a[1] + 2 * u * k * c[1] + k * k * b[1] }; }
function stepThaw(dt) {
  const th = mapS.thaw; th.t += dt; updateParts(dt);
  if (th.phase === 'fly') {
    const pt = thawPos(clamp(th.t / THAW.fly, 0, 1));
    if (Math.random() < 0.8) burst(pt.x, pt.y, 1, ['#ffd34d', '#ff9a3c', '#fff3c0'], 60, 80, 5, 0.6);
    if (th.t >= THAW.fly) { th.phase = 'wave'; th.t = 0; SFX.thaw(); burst(THAW.to[0], THAW.to[1], 40, ['#fff', '#ffe08a', '#ff9a3c', '#ff5a2a'], 380, 200, 8, 1.2); }
  } else if (th.phase === 'wave' && th.t >= THAW.wave) {
    th.phase = 'talk2'; th.t = 0; save.story.thaw = true; writeSave();
    openDialog('thaw2', () => { mapS.thaw = null; });
  }
}

// path position: t in [0, 1] from node a to the next node a + 1
function pathPoint(a, t) {
  const p = MAP_NODES[a], q = MAP_NODES[a + 1], c = q.c || [(p.x + q.x) / 2, (p.y + q.y) / 2], u = 1 - t;
  return { x: u * u * p.x + 2 * u * t * c[0] + t * t * q.x, y: u * u * p.y + 2 * u * t * c[1] + t * t * q.y };
}
function branchPoint(b, t) { const n = MAP_NODES[b], p = MAP_NODES[branchParent(b)], c = n.c, u = 1 - t; return { x: u * u * p.x + 2 * u * t * c[0] + t * t * n.x, y: u * u * p.y + 2 * u * t * c[1] + t * t * n.y }; } // parent -> side plate
function rexMapPos() {
  const w = mapS.walk; if (!w) return { x: MAP_NODES[mapS.at].x, y: MAP_NODES[mapS.at].y, face: 1 };
  const side = Math.max(w.from, w.to) >= MAIN_N ? Math.max(w.from, w.to) : -1;
  if (side >= 0) { const t = w.to === side ? w.t : 1 - w.t, pt = branchPoint(side, t); return { x: pt.x, y: pt.y, face: Math.sign(MAP_NODES[w.to].x - MAP_NODES[w.from].x) || 1 }; }
  const a = Math.min(w.from, w.to), t = w.from < w.to ? w.t : 1 - w.t, pt = pathPoint(a, t);
  return { x: pt.x, y: pt.y, face: w.to > w.from ? 1 : -1 };
}
// start walking one plate towards target (when it is open)
function mapStep(dir) { // left / right along the main path (from a side plate: back to its parent)
  const to = MAP_NODES[mapS.at].branch ? branchParent(mapS.at) : mapS.at + dir;
  if (to < 0 || to >= MAIN_N || !nodeOpen(to)) return false;
  mapS.walk = { from: mapS.at, to, t: 0 }; return true;
}
function mapGoTo(to) { if (to === mapS.at || !nodeOpen(to)) return false; mapS.walk = { from: mapS.at, to, t: 0 }; return true; }
function sidePlateOf(i) { return MAP_NODES.findIndex(n => n.branch === MAP_NODES[i].id && nodeOpen(MAP_NODES.indexOf(n))); } // an open side plate hanging off plate i, or -1
function enterNode(i) {
  const li = levelIndex(MAP_NODES[i].id); if (li < 0) return;
  SFX.click(); startLevel(li); levelCard(MAP_NODES[i].id);
}
function mapConfirm() {
  if (mapS.title) { mapS.title = false; SFX.click(); storyBeat(); return; }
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
  const downEdge = raw.down && !mapS.prevDown; mapS.prevDown = !!raw.down; // tracked every frame, also while a card or the menu is open
  if (mapS.thaw) { stepThaw(dt); return; }
  if (menu) { if (raw.pause) closeMenu(); else stepMenu(raw); return; }
  if (raw.pause && !mapS.title) { openMenu(); return; }
  if (mapS.unlock >= 0) { mapS.unlockT += dt; if (mapS.unlockT > 0.7 && !mapS.walk && mapS.unlock < MAIN_N && mapS.at === mapS.unlock - 1) { mapS.target = mapS.unlock; } if (mapS.unlock >= MAIN_N && mapS.unlockNext >= 0 && mapS.unlockT > 1.2) { mapS.unlock = mapS.unlockNext; mapS.unlockNext = -1; mapS.unlockT = 0; SFX.sprout(); } else if (mapS.unlockT > 1.6) mapS.unlock = -1; }
  if (mapS.title) { if (jumpEdge) mapConfirm(); mapS.prevX = raw.x; return; }
  const w = mapS.walk;
  if (w) {
    w.t += dt * MAP_WALK;
    if (w.t >= 1) { mapS.at = w.to; mapS.walk = null; storeAt(); if (mapS.go && mapS.target === mapS.at) { mapS.go = false; mapS.target = null; enterNode(mapS.at); return; } }
  }
  if (!mapS.walk && mapS.target != null && mapS.target !== mapS.at) { if (!mapGoTo(nextToward(mapS.at, mapS.target))) { mapS.target = null; mapS.go = false; } }
  else if (!mapS.walk && mapS.target === mapS.at) { mapS.target = null; mapS.go = false; }
  if (!mapS.walk && downEdge) { // down: onto the secret side plate of this plate, or back from it
    const b = sidePlateOf(mapS.at); mapS.target = null; mapS.go = false;
    if (MAP_NODES[mapS.at].branch) mapGoTo(branchParent(mapS.at)); else if (b >= 0) mapGoTo(b);
  } else if (!mapS.walk && raw.x && raw.x !== mapS.prevX) { mapS.target = null; mapS.go = false; mapStep(raw.x); }
  else if (!mapS.walk && raw.x && mapS.holdT > 0.35) { mapStep(raw.x); mapS.holdT = 0; } // holding the direction keeps walking
  mapS.holdT = raw.x ? (mapS.holdT || 0) + dt : 0;
  mapS.prevX = raw.x;
  if (!mapS.walk && (jumpEdge || raw.fireEdge)) enterNode(mapS.at);
}

// ---------- drawing ----------
let mapCache = null;
function paintMapArt(g, warm) { // the island, painted once per look: sea, beach, fern forest, the volcano. cold = Frostzahn's winter, warm = after the first Glutstein is back
  g.fillStyle = warm ? vgrad(0, H, '#2f8fc4', '#4fb2d8', '#2a7fb4') : vgrad(0, H, '#5d86a6', '#8db4cc', '#56809f'); g.fillRect(0, 0, W, H);
  if (!warm) for (let i = 0; i < 26; i++) { const x = hash(i * 6.1) * W, y = hash(i * 2.3 + 5) * H; g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x, y, 16 + hash(i) * 22, 6 + hash(i * 3) * 5, hash(i) - 0.5, 0, 7); g.fill(); } // ice floes
  for (let i = 0; i < 60; i++) { const x = hash(i * 3.3) * W, y = hash(i * 7.7) * H; g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8, 0.2, Math.PI - 0.2); g.stroke(); }
  const island = (pad, col) => {
    g.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.05) {
      const r = 1 + 0.06 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 11), x = 480 + Math.cos(a) * (440 + pad) * r, y = 300 + Math.sin(a) * (230 + pad) * r;
      a === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.closePath(); g.fillStyle = col; g.fill();
  };
  island(26, 'rgba(255,255,255,.35)'); island(16, warm ? '#f1dc9e' : '#e4ecf2'); island(0, warm ? vgrad(60, 540, '#7cc46a', '#4f9e4c', '#3e8642') : vgrad(60, 540, '#a9c8b4', '#7fa790', '#6a917c'));
  // volcano with the grey Feuerherz (top right, far away)
  g.beginPath(); g.moveTo(700, 130); g.lineTo(790, 30); g.lineTo(830, 30); g.lineTo(920, 130); g.closePath(); g.fillStyle = warm ? vgrad(30, 130, '#b0705a', '#7a4a3c') : vgrad(30, 130, '#9a8f8a', '#6f6560'); g.fill();
  g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
  if (!warm) { g.beginPath(); g.moveTo(790, 30); g.lineTo(800, 48); g.lineTo(812, 38); g.lineTo(822, 50); g.lineTo(830, 30); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); } // snow cap: the island is freezing
  else { const old = ctx; ctx = g; try { glow(810, 34, 70, '255,150,50', 0.75); } finally { ctx = old; } g.beginPath(); g.ellipse(810, 31, 22, 6, 0, 0, 7); g.fillStyle = '#ffb02e'; g.fill(); g.lineWidth = 2; g.stroke(); } // the Feuerherz glows in the crater
  // fern forest: clumps of round crowns, darker towards the south
  for (let i = 0; i < 140; i++) {
    const x = 90 + hash(i * 5.1) * 780, y = 120 + hash(i * 8.9) * 340, r = 14 + hash(i * 2.7) * 12;
    if (MAP_NODES.some(n => Math.hypot(n.x - x, n.y - y) < 60) || (x > 690 && y < 150)) continue;
    let near = false; for (let a = 0; a < MAIN_N - 1 && !near; a++) for (let t = 0; t <= 1; t += 0.1) { const pt = pathPoint(a, t); if (Math.hypot(pt.x - x, pt.y - y) < 36) { near = true; break; } }
    if (near) continue;
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x + 4, y + r * 0.7, r, r * 0.4, 0, 0, 7); g.fill();
    const c = ['#2f7a3e', '#3a8c46', '#46a050'][i % 3];
    g.fillStyle = INK; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill();
    g.fillStyle = warm ? c : shade(c, 0.9); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.45, 0, 7); g.fill();
    if (!warm) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(x - r * 0.1, y - r * 0.5, r * 0.75, r * 0.38, -0.1, 0, 7); g.fill(); } // snow on the crown
    else if (i % 7 === 0) { g.fillStyle = ['#ff7a8a', '#ffd34d', '#fff'][i % 3]; for (const [dx, dy] of [[-0.5, 0.2], [0.3, -0.1], [0.1, 0.5]]) { g.beginPath(); g.arc(x + dx * r, y + dy * r, 2.4, 0, 7); g.fill(); } } // a few flowers
  }
  // snow drifts: Frostzahn's cold has reached the island
  const drifts = warm ? 0 : 44;
  for (let i = 0; i < drifts; i++) { const x = 100 + hash(i * 9.3) * 760, y = 130 + hash(i * 4.1) * 340; g.fillStyle = 'rgba(255,255,255,.62)'; g.beginPath(); g.ellipse(x, y, 16 + hash(i) * 22, 5 + hash(i * 2) * 3, 0, 0, 7); g.fill(); }
}
function drawMap() {
  const k = Math.min(2, SC * DPR);
  if (!mapCache || mapCache.k !== k) {
    const paint = warm => { const c = document.createElement('canvas'); c.width = Math.ceil(W * k); c.height = Math.ceil(H * k); const g = c.getContext('2d'); g.scale(k, k); const old = ctx; ctx = g; try { paintMapArt(g, warm); } finally { ctx = old; } return c; };
    mapCache = { k, cold: paint(false), warm: paint(true) };
  }
  const th = mapS.thaw, wave = th && th.phase === 'wave' ? clamp(th.t / THAW.wave, 0, 1) : 0, warmNow = islandThawed() || (th && th.phase === 'talk2');
  ctx.drawImage(warmNow ? mapCache.warm : mapCache.cold, 0, 0, W, H);
  if (wave > 0) { // the warm island spreads from the volcano
    const r = (1 - Math.pow(1 - wave, 2)) * THAW.radius;
    ctx.save(); ctx.beginPath(); ctx.arc(THAW.to[0], THAW.to[1], r, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(mapCache.warm, 0, 0, W, H); ctx.restore();
    ctx.lineWidth = 8; ctx.strokeStyle = `rgba(255,214,120,${0.7 * (1 - wave)})`; ctx.beginPath(); ctx.arc(THAW.to[0], THAW.to[1], r, 0, Math.PI * 2); ctx.stroke();
  }
  // the path: solid between open plates, faint dots towards locked ones
  for (let b = MAIN_N; b < MAP_NODES.length; b++) if (nodeOpen(b)) { // side paths
    const fresh = mapS.unlock === b ? clamp(mapS.unlockT / 0.7, 0, 1) : 1;
    for (let t = 0.1; t < 0.95; t += 0.1) if (t <= fresh) { const pt = branchPoint(b, t); circle(pt.x, pt.y + 2, 5, 'rgba(0,0,0,.25)'); circle(pt.x, pt.y, 5, '#e6d2ff'); }
  }
  for (let a = 0; a < MAIN_N - 1; a++) {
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
  if (th) drawThawActors(th);
  // header and amber
  woodFrame(W / 2 - 200, 10, 400, 54, 18);
  txt('Welt 1: Farn-Dschungel', W / 2, 38, 28, '#3b2410');
  rr(14, 14, 132, 44, 22); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill(); drawAmber(40, 36, 14); otxt(String(save.amber), 96, 37, 24, '#ffe08a', 'rgba(0,0,0,.6)', 5);
  if (!mapS.title) drawFeuerherz();
  if (!mapS.title && !menu && !dlg && !th) {
    button('Menü', W - 140, 12, 126, 48, () => openMenu(), { icon: icon('pause'), color: '#e8dcc0', size: 22 });
    drawMapInfo();
  }
  drawParts(0);
  drawToasts();
  if (menu) drawMenu();
  else if (mapS.title) drawTitle();
}
function drawThawActors(th) { // the flying Glutstein and the flash when it arrives
  if (th.phase === 'fly') { const pt = thawPos(clamp(th.t / THAW.fly, 0, 1)); drawGlutstein(pt.x, pt.y, 0.9); }
  else if (th.phase === 'wave') {
    const f = clamp(1 - th.t / 0.6, 0, 1); if (f > 0) { ctx.fillStyle = `rgba(255,248,220,${0.65 * f})`; ctx.fillRect(0, 0, W, H); }
    glow(THAW.to[0], THAW.to[1], 120 + 50 * Math.sin(th.t * 8), '255,170,60', 0.8);
  }
}
// The Feuerherz counter under the header: seven Glutsteine, the ones that are back glow.
function drawFeuerherz() {
  const n = 7, bw = 30 + n * 30, x = W / 2 - bw / 2, y = 70, have = glutCount();
  rr(x, y, bw, 34, 17); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill();
  for (let i = 0; i < n; i++) {
    const cx = x + 30 + i * 30, cy = y + 17;
    if (i < have) drawGlutstein(cx, cy, 0.52);
    else { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 - Math.PI / 2; ctx.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 10); } ctx.closePath(); ctx.fillStyle = 'rgba(160,170,190,.35)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke(); }
  }
}
function drawMapNode(n, i) {
  const open = nodeOpen(i), done = !!save.done[n.id], here = i === mapS.at && !mapS.walk;
  if (n.branch && !open) return; // a secret plate stays hidden until its exit was found
  const pop = mapS.unlock === i ? 1 + 0.35 * Math.max(0, Math.sin(clamp(mapS.unlockT / 0.8, 0, 1) * Math.PI)) : 1;
  ctx.save(); ctx.translate(n.x, n.y); ctx.scale(pop, pop);
  if (here) glow(0, 0, 60, '255,230,140', 0.45 + 0.15 * Math.sin(T * 4));
  if (n.kind === 'fort') drawMapFort(open, done);
  else if (n.kind === 'bonus') { // a violet star plate
    ell(0, 6, 30, 12, 0, 'rgba(0,0,0,.3)'); ell(0, 0, 30, 16, 0, INK); ell(0, -2, 27, 13, 0, done ? '#c9f0c0' : '#d8c4ff');
    drawStar(0, -3, 13, '#ffe08a'); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  }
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
  if (open && n.kind !== 'sign' && done && medalsOf(levelSparkTotal(n.id)).every(m => (save.medals[n.id] || {})[m.id])) drawStar(n.x + 24, n.y + 24, 9, '#ffd34d'); // every medal of the level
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
  if (mapS.walk || dlg || mapS.thaw) return;
  const n = MAP_NODES[mapS.at], def = LEVELS[levelIndex(n.id)]; if (!def) return;
  const done = !!save.done[n.id], bw = 440, bh = 78, x = W / 2 - bw / 2, y = H - bh - 12;
  woodFrame(x, y, bw, bh, 18);
  fitTxt(def.name, W / 2, y + 26, bw - 40, 26, '#3b2410', 'center');
  const total = levelAmberTotal(n.id), line = done ? `Bernstein: ${save.best[n.id] || 0} / ${total}` : n.kind === 'fort' ? 'Hier wartet Frost-Raptor Zack!' : 'Neu!';
  const go = lastKind === 'touch' ? 'Tippen' : BTN_SHORT[lastKind].jump;
  fitTxt(`${line} · ${go}: Los!`, W / 2, y + 56, bw - 40, 19, '#7a4a20', 'center', 'normal'); // fonts differ between machines: shrink to fit
  const md = medalsOf(levelSparkTotal(n.id)), got = save.medals[n.id] || {}; // the level's medals, lit when earned
  if (md.length) { ctx.fillStyle = 'rgba(40,24,10,.7)'; rr(x + bw - 22 - md.length * 38, y - 30, md.length * 38 + 22, 34, 17); ctx.fill(); md.forEach((m, i) => drawMedal(m.id, x + bw - 22 - md.length * 38 + 29 + i * 38, y - 13, 12, !!got[m.id], T + i)); }
  if (sidePlateOf(mapS.at) >= 0 && lastKind !== 'touch') { // the secret path
    ctx.fillStyle = 'rgba(40,20,70,.75)'; rr(W / 2 - 130, y - 40, 260, 28, 14); ctx.fill();
    fitTxt(`${btnText('{down}', lastKind, BTN_NAMES)}: Geheimpfad`, W / 2, y - 20, 236, 18, '#fff3c0', 'center');
  }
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
