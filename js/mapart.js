// World map art: the island is painted once per look (cold = Frostzahn's winter, warm = thawed), a light animated layer
// (foam, smoke, whale, birds, snow) is drawn on top every frame. Each plate sits in a region of its own:
// 1 kauri forest (west), 2 hills, 3 giant canopy trees, 4 flower meadow, the fortress at the foot of the volcano.
const ISLE = { cx: 480, cy: 300, rx: 440, ry: 230 };
const VOLCANO = { x: 764, y: 56 }; // the crater (THAW.to in map.js)
const MAP_PAL = {
  warm: { sea: ['#2f8fc4', '#4fb2d8', '#2a7fb4'], shallow: 'rgba(130,236,226,.55)', sand: '#f1dc9e', sandEdge: '#c9a566', land: ['#86cc70', '#58a650', '#448c46'], forest: '#2c7a44', hills: '#a9d25e', canopy: '#2f9556', meadow: '#b6e373', ash: '#8e7a66',
    crowns: ['#2f7a3e', '#3a8c46', '#46a050'], light: '#7ccf68', trunk: '#a4713c', water: ['#8fe0f2', '#46b4de'], rock: ['#c7c0b2', '#8d8678'], hill: ['#b6dc68', '#7fb94a'], volc: ['#d49272', '#9a6350', '#67402f'], trail: '#e6cf94' },
  cold: { sea: ['#5d86a6', '#8db4cc', '#56809f'], shallow: 'rgba(200,232,244,.55)', sand: '#e4ecf2', sandEdge: '#a9bccb', land: ['#b4cfbd', '#88ad98', '#6f9783'], forest: '#5f8a76', hills: '#a9c6a8', canopy: '#5b8a76', meadow: '#bcd8c4', ash: '#8f9096',
    crowns: ['#3b6e55', '#467d62', '#528b6c'], light: '#a6cdb4', trunk: '#8a6a4a', water: ['#e4f4ff', '#a8cde6'], rock: ['#c9ccd2', '#8f949c'], hill: ['#c2d9c4', '#93b59c'], volc: ['#bdb6b3', '#8d8582', '#625b5a'], trail: '#f2f7fa' },
};
function islandPath(g, pad) {
  g.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.05) {
    const r = 1 + 0.06 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 11), x = ISLE.cx + Math.cos(a) * (ISLE.rx + pad) * r, y = ISLE.cy + Math.sin(a) * (ISLE.ry + pad) * r;
    a === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
  }
  g.closePath();
}
const onIsland = (x, y, k = 0.9) => ((x - ISLE.cx) / (ISLE.rx * k)) ** 2 + ((y - ISLE.cy) / (ISLE.ry * k)) ** 2 < 1;
// everything on the island keeps clear of the plates, the paths, the header and the info panel
function mapClear() {
  const pts = []; for (let a = 0; a < MAIN_N - 1; a++) for (let t = 0; t <= 1; t += 0.08) pts.push(pathPoint(a, t));
  for (let b = MAIN_N; b < MAP_NODES.length; b++) for (let t = 0; t <= 1; t += 0.12) pts.push(branchPoint(b, t));
  return (x, y, r = 14) => !(MAP_NODES.some(n => Math.hypot(n.x - x, (n.y - y) * 1.2) < 58 + r * 0.4) || pts.some(p => Math.hypot(p.x - x, p.y - y) < 26 + r * 0.6)
    || (y < 104 && x > 270 && x < 690) || (y > 452 && x > 240 && x < 720) || (x < 160 && y < 62) || (x > 810 && y < 66));
}
function mapTree(kind, x, y, s, P, cold, i) { // one tree sitting at (x, y); each kind has its own silhouette
  const g = ctx, c = P.crowns[i % 3];
  ell(x, y + 1, 20 * s, 6 * s, 0, 'rgba(0,0,0,.2)');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const trunk = (h, w) => { g.strokeStyle = INK; g.lineWidth = w + 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke(); g.strokeStyle = P.trunk; g.lineWidth = w; g.stroke(); };
  const puff = (px, py, rx, ry, col) => { ell(px, py, rx + 2.2, ry + 2.2, 0, INK); ell(px, py, rx, ry, 0, col); ell(px - rx * 0.25, py - ry * 0.3, rx * 0.55, ry * 0.5, 0, 'rgba(255,255,255,.16)'); };
  const snow = (px, py, rx, ry) => { if (cold) ell(px, py, rx, ry, 0, 'rgba(255,255,255,.88)'); };
  if (kind === 'kauri') { // tall straight trunk, flat tiers of needles
    trunk(46 * s, 7 * s); puff(x, y - 36 * s, 21 * s, 8 * s, shade(c, 0.92)); puff(x, y - 47 * s, 17 * s, 7.5 * s, c); puff(x, y - 57 * s, 11 * s, 6.5 * s, shade(c, 1.08));
    snow(x, y - 60 * s, 8 * s, 3.4 * s); snow(x, y - 50 * s, 12 * s, 3.4 * s);
  } else if (kind === 'fern') { // a tree fern: a bent trunk with a rosette of fronds
    g.strokeStyle = INK; g.lineWidth = 8 * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 7 * s, y - 20 * s, x + 2 * s, y - 36 * s); g.stroke(); g.strokeStyle = P.trunk; g.lineWidth = 4.6 * s; g.stroke();
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.52, len = 26 * s; g.save(); g.translate(x + 2 * s, y - 36 * s); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -8 * s, len, 7 * s); g.quadraticCurveTo(len * 0.5, 4 * s, 0, 0); g.fillStyle = k % 2 ? c : shade(c, 1.15); g.fill(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke(); g.restore(); }
    snow(x + 2 * s, y - 40 * s, 10 * s, 3 * s);
  } else if (kind === 'canopy') { // a giant crown on a thick trunk, the treetop world of level 3
    trunk(26 * s, 11 * s);
    for (const [dx, dy, r] of [[-22, -34, 17], [20, -36, 18], [0, -50, 21], [-8, -30, 18], [14, -26, 14]]) puff(x + dx * s, y + dy * s, r * s, r * 0.86 * s, shade(c, 0.9 + (dy + 50) / 120));
    snow(x - 2 * s, y - 62 * s, 16 * s, 5 * s); snow(x - 22 * s, y - 48 * s, 9 * s, 3.4 * s);
  } else if (kind === 'rock') {
    g.beginPath(); g.moveTo(x - 15 * s, y); g.quadraticCurveTo(x - 17 * s, y - 14 * s, x - 5 * s, y - 17 * s); g.quadraticCurveTo(x + 10 * s, y - 20 * s, x + 16 * s, y - 6 * s); g.quadraticCurveTo(x + 18 * s, y, x + 12 * s, y); g.closePath();
    g.fillStyle = vgrad(y - 20 * s, y, P.rock[0], P.rock[1]); g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke(); snow(x - 2 * s, y - 15 * s, 9 * s, 3 * s);
  } else if (kind === 'flowers') {
    for (let k = 0; k < 5; k++) { const fx = x + (hash(i + k * 3.1) - 0.5) * 34 * s, fy = y + (hash(i * 2 + k * 1.7) - 0.5) * 12 * s; if (cold) { ell(fx, fy, 4, 1.6, 0, 'rgba(255,255,255,.8)'); continue; } circle(fx, fy - 5, 4.4, INK); circle(fx, fy - 5, 3.2, ['#ff7a8a', '#ffd34d', '#fff', '#b78cff'][(i + k) % 4]); circle(fx, fy - 5, 1.2, '#ffd34d'); g.strokeStyle = '#2f7a3e'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(fx, fy - 2); g.lineTo(fx, fy + 2); g.stroke(); }
  } else if (kind === 'mound') { // a rolling hill with a lighter top
    const w = 54 * s, h = 36 * s; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.55, y - h * 1.5, x, y - h); g.quadraticCurveTo(x + w * 0.55, y - h * 1.5, x + w, y); g.quadraticCurveTo(x, y + 8 * s, x - w, y); g.closePath();
    g.fillStyle = vgrad(y - h, y + 6, P.hill[0], P.hill[1]); g.fill(); g.lineWidth = 2.8; g.strokeStyle = INK; g.stroke();
    g.strokeStyle = shade(P.hill[1], 0.8); g.lineWidth = 1.8; for (let k = 0; k < 4; k++) { const tx = x - w * 0.5 + k * w * 0.33, ty = y - h * 0.35 + (k % 2) * 6; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + 3, ty - 6); g.moveTo(tx + 3, ty); g.lineTo(tx + 7, ty - 5); g.stroke(); }
    ell(x - w * 0.22, y - h * 0.82, w * 0.3, h * 0.12, -0.35, 'rgba(255,255,255,.28)'); snow(x, y - h * 0.9, w * 0.42, h * 0.2);
  }
}
function paintMapArt(g, warm) { // sea, beach, the regions of the island, river and lake, the volcano
  const P = warm ? MAP_PAL.warm : MAP_PAL.cold, cold = !warm, clear = mapClear();
  g.fillStyle = vgrad(0, H, ...P.sea); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) { const x = hash(i * 3.3) * W, y = hash(i * 7.7) * H; g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8, 0.2, Math.PI - 0.2); g.stroke(); }
  // shallow water and the beach, with a faint coast line
  islandPath(g, 64); g.fillStyle = P.shallow; g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1;
  islandPath(g, 40); g.fillStyle = P.shallow; g.globalAlpha = 0.5; g.fill(); g.globalAlpha = 1;
  islandPath(g, 17); g.fillStyle = P.sand; g.fill(); g.lineWidth = 2.5; g.strokeStyle = P.sandEdge; g.stroke();
  islandPath(g, 0); g.fillStyle = vgrad(60, 540, ...P.land); g.fill(); g.lineWidth = 3; g.strokeStyle = shade(P.land[2], 0.7); g.stroke();
  g.save(); islandPath(g, -2); g.clip();
  const blob = (x, y, rx, ry, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, 1); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(x, y); g.scale(rx, ry); g.translate(-x, -y); g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(x, y, 1, 0, 7); g.fill(); g.restore(); };
  blob(190, 250, 190, 150, P.forest, 0.55); blob(400, 215, 130, 85, P.hills, 0.7); blob(540, 420, 150, 75, P.canopy, 0.55); blob(725, 350, 120, 90, P.meadow, 0.85); blob(790, 170, 150, 70, P.ash, 0.75); blob(480, 300, 300, 150, P.light, 0.22);
  for (let i = 0; i < 260; i++) { const x = hash(i * 1.7) * W, y = 60 + hash(i * 4.9) * 440; if (!onIsland(x, y)) continue; g.strokeStyle = shade(P.land[1], hash(i) < 0.5 ? 0.86 : 1.14); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1.5, y - 5); g.moveTo(x + 3, y); g.lineTo(x + 4.5, y - 4); g.stroke(); } // grass tufts
  // the trail under the dots: a worn footpath between the plates
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [w, col] of [[22, 'rgba(70,45,20,.28)'], [16, P.trail]]) for (let a = 0; a < MAIN_N - 1; a++) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let t = 0; t <= 1.001; t += 0.05) { const p = pathPoint(a, t); t === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y); } g.stroke(); }
  // lake and river: they flow away to the north coast
  const river = () => { g.beginPath(); g.moveTo(588, 176); g.bezierCurveTo(612, 150, 600, 118, 630, 96); g.bezierCurveTo(642, 86, 640, 74, 644, 58); };
  river(); g.strokeStyle = INK; g.lineWidth = 17; g.stroke(); river(); g.strokeStyle = P.water[1]; g.lineWidth = 12; g.stroke(); river(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.stroke();
  ell(572, 196, 62, 34, 0.1, INK); ell(572, 196, 58, 30, 0.1, vgrad(166, 228, ...P.water)); ell(558, 186, 24, 6.5, -0.2, 'rgba(255,255,255,.4)');
  if (cold) { g.strokeStyle = 'rgba(120,160,190,.6)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(534, 198); g.lineTo(564, 190); g.lineTo(578, 206); g.moveTo(564, 190); g.lineTo(574, 178); g.moveTo(598, 194); g.lineTo(614, 202); g.stroke(); }
  g.restore();
  // volcano: curved flanks, ridges, a crater; ice-capped in the cold, glowing lava when thawed
  const vx = VOLCANO.x, vy = VOLCANO.y;
  g.beginPath(); g.moveTo(646, 184); g.bezierCurveTo(704, 176, 724, 112, vx - 30, vy + 2); g.lineTo(vx + 30, vy + 2); g.bezierCurveTo(806, 116, 846, 164, 890, 184); g.quadraticCurveTo(770, 206, 646, 184); g.closePath();
  g.fillStyle = hgrad(646, 890, P.volc[0], P.volc[1], P.volc[2]); g.fill(); g.lineWidth = 3.2; g.strokeStyle = INK; g.stroke();
  g.save(); g.clip(); g.strokeStyle = 'rgba(40,20,12,.3)'; g.lineWidth = 3; for (const [dx, bx] of [[-18, 650], [6, 730], [26, 800], [40, 880]]) { g.beginPath(); g.moveTo(vx + dx, vy + 8); g.quadraticCurveTo((vx + dx + bx) / 2 + 8, 120, bx, 192); g.stroke(); }
  g.strokeStyle = 'rgba(255,240,220,.22)'; g.lineWidth = 5; g.beginPath(); g.moveTo(vx - 24, vy + 8); g.quadraticCurveTo(690, 110, 640, 180); g.stroke();
  if (warm) for (const [dx, bx, by] of [[10, 812, 150], [-6, 748, 132]]) { const lava = () => { g.beginPath(); g.moveTo(vx + dx, vy + 6); g.bezierCurveTo(vx + dx + 8, vy + 40, bx - 14, by - 40, bx, by); }; lava(); g.strokeStyle = 'rgba(255,90,20,.5)'; g.lineWidth = 9; g.stroke(); lava(); g.strokeStyle = '#ffb02e'; g.lineWidth = 4; g.stroke(); lava(); g.strokeStyle = '#fff1a0'; g.lineWidth = 1.5; g.stroke(); }
  g.restore();
  if (cold) { g.beginPath(); g.moveTo(vx - 30, vy + 2); g.lineTo(vx - 40, vy + 14); g.lineTo(vx - 30, vy + 18); g.lineTo(vx - 24, vy + 32); g.lineTo(vx - 12, vy + 20); g.lineTo(vx, vy + 38); g.lineTo(vx + 12, vy + 22); g.lineTo(vx + 22, vy + 34); g.lineTo(vx + 30, vy + 16); g.lineTo(vx + 42, vy + 14); g.lineTo(vx + 30, vy + 2); g.closePath(); g.fillStyle = vgrad(vy, vy + 38, '#ffffff', '#cfe6f6'); g.fill(); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke(); }
  ell(vx, vy + 2, 30, 8, 0, INK); ell(vx, vy + 2.5, 26.5, 6, 0, warm ? '#ff9a2e' : '#cfe6f6'); if (warm) ell(vx, vy + 3, 16, 3, 0, '#fff1a0');
  // scenery, tallest in front: the regions decide what grows where
  const items = [], add = (kind, x, y, s, i) => { if (!onIsland(x, y, 0.93) || !clear(x, y, 22 * s)) return; if (kind !== 'rock' && y < 194 && x > 630 && x < 900) return; if (Math.hypot((x - 572) / 78, (y - 196) / 46) < 1) return; items.push({ kind, x, y, s, i }); }; // not on the volcano and not in the lake
  const spot = (cx, cy, rx, ry, k, seed) => { const a = hash(k * 3.1 + seed) * 6.283, d = Math.sqrt(hash(k * 7.7 + seed + 1)); return [cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d]; };
  for (let k = 0; k < 40; k++) { const [x, y] = spot(190, 235, 150, 150, k, 11); add(k % 5 === 4 ? 'fern' : 'kauri', x, y, 0.85 + hash(k * 2.3) * 0.6, k); } // 1: kauri forest
  for (let k = 0; k < 6; k++) { const [x, y] = spot(395, 215, 85, 55, k, 23); add('mound', x, y, 0.8 + hash(k) * 0.55, k); } // 2: hills
  for (let k = 0; k < 7; k++) { const [x, y] = spot(405, 215, 90, 55, k, 29); add('fern', x, y, 0.75, k); }
  for (let k = 0; k < 9; k++) { const [x, y] = spot(525, 408, 125, 42, k, 37); add('canopy', x, y, 0.8 + hash(k * 1.9) * 0.55, k); } // 3: canopy giants
  for (let k = 0; k < 34; k++) { const [x, y] = spot(735, 350, 110, 85, k, 41); add('flowers', x, y, 1.25, k); } // 4: meadow
  for (let k = 0; k < 3; k++) { const [x, y] = spot(740, 340, 110, 80, k, 47); add('fern', x, y, 0.8, k); }
  for (let k = 0; k < 9; k++) { const [x, y] = spot(770, 214, 120, 22, k, 53); add('rock', x, y, 0.8 + hash(k) * 0.7, k); } // the volcano's foot
  for (let k = 0; k < 12; k++) { const [x, y] = spot(480, 300, 410, 205, k, 61); add(k % 3 === 0 ? 'rock' : 'fern', x, y, 0.7 + hash(k * 2.1) * 0.35, k); } // sprinkled everywhere
  items.sort((a, b) => a.y - b.y).forEach(it => mapTree(it.kind, it.x, it.y, it.s, P, cold, it.i));
}
// ---------- the living layer: drawn every frame on top of the cached island ----------
const MAPLIFE_SMOKE = 9;
function drawMapLife(warm) {
  const g = ctx;
  // foam breathing along the coast
  g.save(); g.lineJoin = 'round';
  for (const [pad, ph, a] of [[26, 0, 0.5], [34, 2.2, 0.28]]) { islandPath(g, pad + Math.sin(T * 1.1 + ph) * 5); g.strokeStyle = `rgba(255,255,255,${a * (0.6 + 0.4 * Math.sin(T * 1.1 + ph + 1))})`; g.lineWidth = 3.2; g.stroke(); }
  g.restore();
  // sparkles on the sea, drifting floes in the cold
  for (let i = 0; i < 16; i++) {
    const a = hash(i * 5.3) * 6.283, d = 1.1 + hash(i * 2.9) * 0.5, x = ISLE.cx + Math.cos(a) * ISLE.rx * d, y = ISLE.cy + Math.sin(a) * ISLE.ry * d * 1.15;
    if (x < 8 || x > W - 8 || y < 8 || y > H - 8 || onIsland(x, y, 1.18)) continue;
    const s = Math.max(0, Math.sin(T * 1.6 + i * 1.9)); if (s < 0.2) continue;
    g.strokeStyle = `rgba(255,255,255,${0.8 * s})`; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 5 * s, y); g.lineTo(x + 5 * s, y); g.moveTo(x, y - 5 * s); g.lineTo(x, y + 5 * s); g.stroke();
  }
  if (!warm) for (let i = 0; i < 5; i++) { const x = (hash(i * 8.1) * (W + 200) + T * (6 + i * 2)) % (W + 200) - 100, y = [40, 500, 520, 70, 430][i]; if (onIsland(x, y, 1.15)) continue; ell(x, y + Math.sin(T + i) * 2, 30 + i * 5, 8, 0, 'rgba(255,255,255,.8)'); ell(x - 4, y - 2 + Math.sin(T + i) * 2, 20 + i * 3, 4, 0, 'rgba(255,255,255,.9)'); }
  // volcano: a column of smoke in the warm, a thin breath of frost in the cold
  for (let i = 0; i < MAPLIFE_SMOKE; i++) {
    const t = ((T * 0.22 + i / MAPLIFE_SMOKE) % 1), x = VOLCANO.x + Math.sin(t * 5 + i) * 10 + t * 40, y = VOLCANO.y - 6 - t * 58, r = 7 + t * 17;
    g.fillStyle = warm ? `rgba(70,60,60,${0.55 * (1 - t)})` : `rgba(255,255,255,${0.38 * (1 - t)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  if (warm) { glow(VOLCANO.x, VOLCANO.y, 40 + 6 * Math.sin(T * 3), '255,150,50', 0.5); for (let i = 0; i < 5; i++) { const t = (T * 0.7 + i * 0.37) % 1; circle(VOLCANO.x + Math.sin(i * 2.3) * 14 + (i - 2) * 6 * t, VOLCANO.y - t * 46, 2.2 * (1 - t) + 0.6, `rgba(255,${160 + i * 15},60,${1 - t})`); } }
  // lake glints
  for (let i = 0; i < 4; i++) { const s = Math.max(0, Math.sin(T * 2.1 + i * 1.7)); g.strokeStyle = `rgba(255,255,255,${0.7 * s})`; g.lineWidth = 2; g.beginPath(); const x = 544 + i * 22, y = 192 + (i % 2) * 12; g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.stroke(); }
  if (warm) { mapWhale(); mapBoat(); mapBirds(); mapButterflies(); } else mapSnow();
  // cloud shadows slide over the island
  g.save(); islandPath(g, 0); g.clip();
  for (let i = 0; i < 3; i++) { const x = ((T * (9 + i * 3) + i * 340) % (W + 400)) - 200; ell(x, 150 + i * 150, 120 + i * 20, 32, 0, 'rgba(0,30,40,.07)'); }
  g.restore();
}
function mapWhale() { // a whale in the bottom-left corner: it surfaces now and then and blows a fountain
  const c = (T % 9) / 9, up = Math.sin(clamp(c / 0.45, 0, 1) * Math.PI), x = 70, y = 500;
  const g = ctx; if (up < 0.02) return;
  g.save(); g.translate(x, y - up * 14); g.rotate(-0.08);
  g.beginPath(); g.moveTo(-42, 8); g.quadraticCurveTo(-34, -26, 4, -28); g.quadraticCurveTo(42, -26, 48, 8); g.closePath(); g.clip(); // only the part above the water shows
  g.fillStyle = vgrad(-28, 8, '#7f9bb8', '#4c6a8c'); g.fillRect(-60, -40, 120, 60); g.restore();
  g.save(); g.translate(x, y - up * 14); g.rotate(-0.08); g.beginPath(); g.moveTo(-42, 8); g.quadraticCurveTo(-34, -26, 4, -28); g.quadraticCurveTo(42, -26, 48, 8); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
  circle(26, -12, 3.4, INK); circle(26.8, -12.6, 1.2, '#fff'); ell(14, -4, 18, 4, 0.1, 'rgba(255,255,255,.4)'); g.restore();
  ell(x, y + 6, 54 * up + 8, 7, 0, 'rgba(255,255,255,.55)');
  if (up > 0.5) for (let i = 0; i < 9; i++) { const t = (c * 6 + i * 0.11) % 1, a = (i - 4) * 0.2; circle(x + 6 + Math.sin(a) * 30 * t, y - 28 - Math.cos(a) * 44 * t + 60 * t * t, 3 * (1 - t * 0.5), 'rgba(255,255,255,.85)'); }
}
function mapBoat() { // a little sailing boat in the bottom-right corner
  const g = ctx, x = 850 + Math.sin(T * 0.22) * 55, y = 498 + Math.sin(T * 1.4) * 2.5, d = Math.cos(T * 0.22) > 0 ? 1 : -1;
  g.save(); g.translate(x, y); g.rotate(Math.sin(T * 1.4) * 0.05); g.scale(d, 1); g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-20, -8); g.lineTo(22, -8); g.quadraticCurveTo(14, 6, -12, 6); g.closePath(); g.fillStyle = '#c0502a'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.moveTo(0, -10); g.lineTo(0, -44); g.stroke(); g.beginPath(); g.moveTo(3, -42); g.quadraticCurveTo(24, -30, 16, -12); g.lineTo(3, -12); g.closePath(); g.fillStyle = '#fff8e0'; g.fill(); g.stroke();
  g.restore(); ell(x, y + 8, 30, 4, 0, 'rgba(255,255,255,.45)');
}
function mapBirds() { for (let i = 0; i < 3; i++) { const g = ctx, x = ((T * (16 + i * 4) + i * 300) % (W + 120)) - 60, y = 120 + i * 90 + Math.sin(T * 0.8 + i) * 12, f = Math.sin(T * 7 + i * 2) * 4; g.strokeStyle = 'rgba(40,40,50,.8)'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 8, y - f); g.quadraticCurveTo(x - 3, y - 4 + f * 0.5, x, y); g.quadraticCurveTo(x + 3, y - 4 + f * 0.5, x + 8, y - f); g.stroke(); } }
function mapButterflies() { for (let i = 0; i < 4; i++) { const x = 700 + Math.sin(T * 0.7 + i * 2) * 60 + i * 12, y = 340 + Math.cos(T * 0.9 + i * 1.3) * 34, f = 3 + Math.abs(Math.sin(T * 14 + i)) * 3, col = ['#ffd34d', '#ff8aa0', '#fff', '#b78cff'][i]; ell(x - f * 0.7, y, f, 3.2, -0.4, col); ell(x + f * 0.7, y, f, 3.2, 0.4, col); circle(x, y, 1.3, INK); } }
function mapSnow() { const g = ctx; g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 60; i++) { const x = (hash(i * 3.7) * W + Math.sin(T * 0.6 + i) * 18) % W, y = (hash(i * 9.1) * H + T * (22 + hash(i) * 26)) % H; g.beginPath(); g.arc(x, y, 1.3 + hash(i * 2) * 1.5, 0, 7); g.fill(); } }
