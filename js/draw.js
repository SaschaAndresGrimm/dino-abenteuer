'use strict';
// Drawing: backdrop, tiles (cached sprites), decoration, pickups, Rex, HUD, touch controls and overlays.
// =====================================================================
// Backdrop
// =====================================================================
// Parallax layers are painted once into LP-wide canvases (seamless via ridge()) and tiled while scrolling.
const BG_LAYERS = [ // f = horizontal parallax, fy = vertical parallax
  { f: 0.12, fy: 0.05, paint: g => hillLayer(g, 300, 70, 1.3, '#a7d3c0', '#c9e6d6', 0) },
  { f: 0.28, fy: 0.12, paint: g => hillLayer(g, 360, 55, 4.1, '#6fb08a', '#8cc7a0', 6) },
  { f: 0.5, fy: 0.22, paint: g => jungleLayer(g) },
];
let bgCache = null;
function bgScale() { return Math.min(1.5, SC * DPR); }
function paintLayers() {
  const k = bgScale();
  bgCache = { k, layers: BG_LAYERS.map(Lr => { const c = document.createElement('canvas'); c.width = Math.ceil(LP * k); c.height = Math.ceil(H * k); const g = c.getContext('2d'); g.scale(k, k); const old = ctx; ctx = g; try { Lr.paint(g); } finally { ctx = old; } return c; }) };
}
function hillLayer(g, y0, amp, seed, col, hi, trees) {
  g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= LP; x += 8) g.lineTo(x, y0 - amp * ridge(x, seed));
  g.lineTo(LP, H); g.closePath(); g.fillStyle = vgrad(y0 - amp, H, hi, col); g.fill();
  for (let i = 0; i < trees * 6; i++) { // round tree tops on the ridge
    const x = hash(i * 7.3 + seed) * LP, y = y0 - amp * ridge(x, seed) + 6, r = 14 + hash(i * 3.1) * 14;
    for (const dx of [0, LP, -LP]) { circle(x + dx, y, r, shade(col.startsWith('#') ? col : '#6fb08a', 0.9)); circle(x + dx - r * 0.3, y - r * 0.3, r * 0.5, hi); }
  }
}
function jungleLayer(g) {
  const y0 = 420;
  g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= LP; x += 8) g.lineTo(x, y0 - 30 * ridge(x, 9.2, [3, 7, 13], [0.5, 0.3, 0.2]));
  g.lineTo(LP, H); g.closePath(); g.fillStyle = vgrad(y0 - 40, H, '#4a9a68', '#2f6e4a'); g.fill();
  for (let i = 0; i < 16; i++) { // palm silhouettes
    const x = (i + hash(i * 5.7) * 0.6) / 16 * LP, hgt = 120 + hash(i * 2.9) * 90, lean = (hash(i * 8.1) - 0.5) * 40;
    for (const dx of [0, LP, -LP]) palm(x + dx, y0 + 10, hgt, lean, '#3b8458', '#2f6e4a', 0.85);
  }
}
function palm(x, y, hgt, lean, col, dark, s = 1) {
  ctx.strokeStyle = dark; ctx.lineWidth = 9 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * 0.2, y - hgt * 0.6, x + lean, y - hgt); ctx.stroke();
  const tx = x + lean, ty = y - hgt;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.5, len = 60 * s;
    ctx.fillStyle = i % 2 ? col : shade(col.startsWith('#') ? col : '#3b8458', 1.12);
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -14 * s, len, 18 * s); ctx.quadraticCurveTo(len * 0.5, 6 * s, 0, 0); ctx.fill(); ctx.restore();
  }
}
function drawBackdrop(cam) {
  if (G.L.theme === 'cave') { drawCaveBackdrop(cam); return; }
  ctx.fillStyle = vgrad(0, H, '#4fa9e0', '#a9dcef', '#f3efc4'); ctx.fillRect(0, 0, W, H);
  glow(800, 90, 150, '255,240,190', 0.55); circle(800, 90, 34, '#fff6d0');
  for (let i = 0; i < 6; i++) { // clouds drift slowly on their own and with a little parallax
    const span = W + 400, x = ((hash(i * 4.4) * span - cam.x * 0.06 - T * (6 + i * 2)) % span + span) % span - 200, y = 50 + hash(i * 9.1) * 120 - cam.y * 0.04, s = 0.7 + hash(i * 2.2) * 0.6;
    cloud(x, y, s);
  }
  if (!bgCache || bgCache.k !== bgScale()) paintLayers();
  const k = bgCache.k;
  BG_LAYERS.forEach((Lr, i) => {
    const c = bgCache.layers[i], ox = -((cam.x * Lr.f) % LP), oy = 70 - cam.y * Lr.fy; // layers sit a bit lower; the camera range is small
    for (let x = ox; x < W; x += LP) ctx.drawImage(c, x, oy, LP, H);
    if (oy > 0) { ctx.fillStyle = i === 2 ? '#2f6e4a' : i === 1 ? '#6fb08a' : '#a7d3c0'; ctx.fillRect(0, oy + H - 1, W, 2); }
    void k;
  });
}
// Glow-worm cave (a preview of world 2): dark rock, blue-green glow-worms with silk threads, rock teeth in two parallax layers
function drawCaveBackdrop(cam) {
  ctx.fillStyle = vgrad(0, H, '#141a2c', '#1d2438', '#121624'); ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 80; i++) {
    const span = W + 100, x = ((hash(i * 3.7) * span * 3 - cam.x * 0.15) % span + span) % span - 50, y = 12 + hash(i * 5.3) * 210 - cam.y * 0.1;
    const a = 0.45 + 0.4 * Math.sin(T * (1 + hash(i) * 2) + i);
    if (i % 3 === 0) { ctx.strokeStyle = `rgba(180,240,255,${a * 0.3})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x, y); ctx.stroke(); }
    glow(x, y, 8, '120,230,255', a * 0.7); circle(x, y, 1.7, `rgba(210,250,255,${a})`);
  }
  for (const [f, col, n, len] of [[0.25, '#252c43', 9, 120], [0.45, '#2d3550', 7, 170]]) {
    const span = W + 300; ctx.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const x = ((hash(i * 7.1 + f) * span - cam.x * f) % span + span) % span - 150, w = 40 + hash(i * 2.3 + f) * 70, l = len * (0.5 + hash(i * 4.9 + f)), y0 = -10 - cam.y * f * 0.3;
      ctx.beginPath(); ctx.moveTo(x - w / 2, y0); ctx.quadraticCurveTo(x - w * 0.15, y0 + l * 0.6, x, y0 + l); ctx.quadraticCurveTo(x + w * 0.15, y0 + l * 0.6, x + w / 2, y0); ctx.closePath(); ctx.fill();
      const x2 = x + 90, y1 = H + 40 - cam.y * f * 0.3, l2 = l * 0.8;
      ctx.beginPath(); ctx.moveTo(x2 - w / 2, y1); ctx.quadraticCurveTo(x2 - w * 0.15, y1 - l2 * 0.6, x2, y1 - l2); ctx.quadraticCurveTo(x2 + w * 0.15, y1 - l2 * 0.6, x2 + w / 2, y1); ctx.closePath(); ctx.fill();
    }
  }
}
function cloud(x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,.88)';
  for (const [dx, dy, r] of [[0, 0, 26], [28, -10, 30], [58, 0, 24], [30, 8, 26]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill(); }
}

// =====================================================================
// Tiles
// =====================================================================
// Each tile kind is drawn once per look (open sides, depth, variant) into a small canvas and stamped every frame.
const TPAD = 12; // sprite margin: grass blades and outlines reach past the cell
const INK = '#2b1a0c';
let tileCache = {}, tileK = 0;
function tileSprite(key, paint) {
  const k = Math.min(3, SC * DPR);
  if (k !== tileK) { tileCache = {}; tileK = k; }
  let c = tileCache[key];
  if (!c) {
    c = tileCache[key] = document.createElement('canvas');
    const S = TILE + TPAD * 2; c.width = c.height = Math.ceil(S * k);
    const g = c.getContext('2d'); g.scale(k, k); g.translate(TPAD, TPAD);
    const old = ctx; ctx = g; try { paint(); } finally { ctx = old; }
  }
  return c;
}
// open: bit 1 up, 2 right, 4 down, 8 left (neighbour is not ground)
const CAVE_ROCK = ['#7a7088', '#655d74', '#544d62', '#453f52'];
function paintGround(open, depth, v, cave = false) {
  const T_ = TILE, R = 12, up = open & 1, rt = open & 2, dn = open & 4, lf = open & 8;
  const shape = () => { // rounded only where two open sides meet
    const r = (a, b) => (a && b ? R : 0);
    const tl = r(up, lf), tr = r(up, rt), br = r(dn, rt), bl = r(dn, lf);
    ctx.beginPath(); ctx.moveTo(tl, 0); ctx.lineTo(T_ - tr, 0); ctx.arcTo(T_, 0, T_, tr, tr); ctx.lineTo(T_, T_ - br); ctx.arcTo(T_, T_, T_ - br, T_, br);
    ctx.lineTo(bl, T_); ctx.arcTo(0, T_, 0, T_ - bl, bl); ctx.lineTo(0, tl); ctx.arcTo(0, 0, tl, 0, tl); ctx.closePath();
  };
  const base = (cave ? CAVE_ROCK : ['#a8703c', '#94602f', '#7f5027', '#6c4321'])[Math.min(3, depth)];
  ctx.save(); shape();
  // closed sides bleed 1 px so neighbours join without seams
  ctx.clip(); ctx.fillStyle = base; ctx.fillRect(lf ? 0 : -1, up ? 0 : -1, T_ + (lf ? 0 : 1) + (rt ? 0 : 1), T_ + (up ? 0 : 1) + (dn ? 0 : 1));
  const rnd = rng(v * 977 + open * 31 + depth * 7);
  for (let i = 0; i < 4; i++) { const x = 6 + rnd() * 36, y = 8 + rnd() * 34, rx = 3 + rnd() * 4; ell(x, y, rx, rx * 0.7, 0, shade(base, 0.82)); ell(x - 1, y - 1, rx * 0.5, rx * 0.3, 0, shade(base, 1.18)); }
  for (let i = 0; i < 6; i++) circle(rnd() * 48, rnd() * 48, 1.2, shade(base, 0.7));
  if (rnd() < 0.25 && depth > 1) { ctx.strokeStyle = shade(base, 0.75); ctx.lineWidth = 2; ctx.beginPath(); const x = 10 + rnd() * 28; ctx.moveTo(x, 10); ctx.quadraticCurveTo(x + 8, 24, x - 2, 40); ctx.stroke(); } // root
  ctx.restore();
  // outline on open sides only
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.save(); shape(); ctx.clip(); ctx.lineWidth = 6;
  const edge = (on, x0, y0, x1, y1) => { if (!on) return; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  edge(lf, 0, -2, 0, T_ + 2); edge(rt, T_, -2, T_, T_ + 2); edge(dn, -2, T_, T_ + 2, T_);
  ctx.restore();
  if (dn && cave) { // cave ceiling: little rock teeth hang down
    for (const [x, l] of [[10 + v * 3, 9], [30 - v, 6]]) { ctx.beginPath(); ctx.moveTo(x - 6, T_ - 1); ctx.lineTo(x, T_ + l); ctx.lineTo(x + 6, T_ - 1); ctx.closePath(); ctx.fillStyle = shade(base, 0.85); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); }
  }
  if (dn) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(lf ? 6 : 0, T_ - 8, T_ - (lf ? 6 : 0) - (rt ? 6 : 0), 5); }
  if (up) { // grass cap with drips and blades
    const gx0 = lf ? -3 : -1, gx1 = rt ? T_ + 3 : T_ + 1;
    ctx.beginPath(); ctx.moveTo(gx0, -2);
    ctx.lineTo(gx1, -2); ctx.lineTo(gx1, 10);
    for (let x = gx1; x >= gx0; x -= 8) { const d = 10 + (hash(x * 1.3 + v * 7) * 7) | 0; ctx.quadraticCurveTo(x - 2, d + 5, x - 4, 10); ctx.quadraticCurveTo(x - 6, 13, x - 8, 9); }
    ctx.closePath(); ctx.fillStyle = cave ? vgrad(-2, 16, '#86d6b8', '#4a9a84', '#2f6e60') : vgrad(-2, 16, '#8fe068', '#4fb33f', '#2f8a2c'); ctx.fill(); // grass, or moss in the cave
    // outline: top edge and drips; the sides only at open ends so neighbouring caps join seamlessly
    ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(gx1, rt ? 10 : -2);
    if (rt) ctx.lineTo(gx1, -2); else ctx.moveTo(gx1, -2);
    ctx.lineTo(gx0, -2); if (lf) ctx.lineTo(gx0, 10);
    ctx.moveTo(gx1, 10);
    for (let x = gx1; x >= gx0; x -= 8) { const d = 10 + (hash(x * 1.3 + v * 7) * 7) | 0; ctx.quadraticCurveTo(x - 2, d + 5, x - 4, 10); ctx.quadraticCurveTo(x - 6, 13, x - 8, 9); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,220,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx0 + 4, 1.5); ctx.lineTo(gx1 - 4, 1.5); ctx.stroke();
    for (let i = 0; i < 5; i++) { // blades
      const x = 4 + hash(v * 3 + i * 1.7) * 40, hgt = 5 + hash(v + i * 9.3) * 6;
      ctx.beginPath(); ctx.moveTo(x - 2.5, 0); ctx.quadraticCurveTo(x, -hgt * 0.4, x + 1, -hgt); ctx.quadraticCurveTo(x + 1, -hgt * 0.3, x + 2.5, 0); ctx.closePath();
      ctx.fillStyle = cave ? '#5fb89a' : '#5fc048'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
    }
  }
}
function paintStone(open, v) {
  rr(1, 1, TILE - 2, TILE - 2, 7); ctx.fillStyle = vgrad(0, TILE, '#c9c1b0', '#a39a88', '#7d7565'); ctx.fill();
  rr(5, 5, TILE - 10, TILE - 10, 5); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(60,50,40,.45)'; ctx.lineWidth = 1.6; ctx.beginPath();
  if (v % 3 === 0) { ctx.moveTo(14, 8); ctx.lineTo(20, 20); ctx.lineTo(16, 30); } else if (v % 3 === 1) { ctx.moveTo(32, 36); ctx.lineTo(38, 28); ctx.lineTo(42, 30); } else { ctx.moveTo(8, 30); ctx.lineTo(16, 34); }
  ctx.stroke();
  // carved spiral, a nod to old dino stones
  ctx.strokeStyle = 'rgba(70,60,45,.35)'; ctx.lineWidth = 2.2; ctx.beginPath(); for (let a = 0; a < 9; a += 0.3) { const r = a * 1.3; ctx.lineTo(24 + Math.cos(a) * r, 24 + Math.sin(a) * r); } ctx.stroke();
  rr(1, 1, TILE - 2, TILE - 2, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  if (open & 1) { for (let i = 0; i < 3; i++) ell(10 + i * 14 + (v % 2) * 4, 3, 7, 3.5, 0, i % 2 ? '#5fb04a' : '#73c457'); }
}
function paintBridge(open, v) {
  const lEnd = open & 8, rEnd = open & 2, x0 = lEnd ? 2 : -1, x1 = rEnd ? TILE - 2 : TILE + 1;
  if (lEnd || rEnd) { // little brace under the ends
    const bx = lEnd ? 10 : TILE - 10; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(bx, 12); ctx.lineTo(bx + (lEnd ? 10 : -10), 26); ctx.stroke(); ctx.strokeStyle = '#8a5a2c'; ctx.lineWidth = 3; ctx.stroke();
  }
  rr(x0, 0, x1 - x0, 15, lEnd || rEnd ? 4 : 0); ctx.fillStyle = vgrad(0, 15, '#e0a660', '#b97a3c', '#8a5528'); ctx.fill();
  ctx.strokeStyle = 'rgba(60,30,10,.5)'; ctx.lineWidth = 1.5; for (const sx of [16, 32]) { ctx.beginPath(); ctx.moveTo(sx + (v % 2) * 6, 1); ctx.lineTo(sx + (v % 2) * 6, 14); ctx.stroke(); }
  circle(8, 7, 1.5, '#5a3a1a'); circle(40, 7, 1.5, '#5a3a1a');
  ctx.strokeStyle = 'rgba(255,240,200,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0 + 3, 2.5); ctx.lineTo(x1 - 3, 2.5); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x1, 0); ctx.moveTo(x0, 15); ctx.lineTo(x1, 15);
  if (lEnd) { ctx.moveTo(x0, 0); ctx.lineTo(x0, 15); } if (rEnd) { ctx.moveTo(x1, 0); ctx.lineTo(x1, 15); }
  ctx.stroke();
}
// A amber block, E egg block, U used block, B brittle block: carved sandstone, outlined like the other tiles
function paintBlock(c, v) {
  const used = c === 'U', brittle = c === 'B';
  const top = used ? '#a89c88' : brittle ? '#f0dcb4' : '#ecd09a', mid = used ? '#8a7f6c' : brittle ? '#d8bc8a' : '#cfa765', bot = used ? '#6a6050' : brittle ? '#b8966a' : '#a87c44';
  rr(1, 1, TILE - 2, TILE - 2, 8); ctx.fillStyle = vgrad(0, TILE, top, mid, bot); ctx.fill();
  rr(4, 4, TILE - 8, TILE - 8, 6); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2; ctx.stroke();
  if (c === 'A' || c === 'E' || c === 'F') {
    ctx.strokeStyle = 'rgba(110,60,20,.35)'; ctx.lineWidth = 2; // carved rays around the socket
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; ctx.beginPath(); ctx.moveTo(24 + Math.cos(a) * 15, 24 + Math.sin(a) * 15); ctx.lineTo(24 + Math.cos(a) * 20, 24 + Math.sin(a) * 20); ctx.stroke(); }
    circle(24, 24, 14, 'rgba(80,40,10,.45)');
    if (c === 'A') drawAmber(24, 24, 11);
    else if (c === 'E') drawEgg(24, 25, 11, '#ffcf6a', '#ff8a3a', 0, 0.15);
    else drawPepper(24, 24, 0.75, 0.6);
  } else if (used) {
    ell(24, 24, 11, 11, 0, 'rgba(40,30,20,.45)'); ell(24, 26, 8, 7, 0, 'rgba(0,0,0,.25)');
  } else if (brittle) {
    ctx.strokeStyle = 'rgba(90,60,30,.75)'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(18, 18); ctx.lineTo(12, 28); ctx.lineTo(20, 44); ctx.moveTo(18, 18); ctx.lineTo(34, 22); ctx.lineTo(44, 14); ctx.moveTo(34, 22); ctx.lineTo(36, 36); ctx.lineTo(30, 44); ctx.stroke();
    circle(38, 38, 2, 'rgba(90,60,30,.5)'); circle(8, 36, 1.6, 'rgba(90,60,30,.5)');
  }
  rr(1, 1, TILE - 2, TILE - 2, 8); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
}
// I: Frostzahn's ice with a frozen amber inside; only fire melts it
function paintIce(v) {
  rr(1, 1, TILE - 2, TILE - 2, 6); ctx.fillStyle = vgrad(0, TILE, '#e6f7ff', '#a9dcf5', '#6fb4dc'); ctx.fill();
  ctx.save(); ctx.globalAlpha = 0.55; drawAmber(24, 25, 10); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8, 12); ctx.lineTo(16, 6); ctx.moveTo(8, 20); ctx.lineTo(22, 8); ctx.stroke();
  ctx.strokeStyle = 'rgba(80,140,190,.6)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(30 + (v % 3) * 2, 30); ctx.lineTo(40, 40); ctx.moveTo(34, 34); ctx.lineTo(42, 30); ctx.stroke();
  ctx.fillStyle = '#ffffff'; for (const [x, w] of [[6, 8], [18, 6], [30, 10]]) { ctx.beginPath(); ctx.moveTo(x, 1); ctx.lineTo(x + w, 1); ctx.lineTo(x + w / 2, 7 + (x % 5)); ctx.closePath(); ctx.fill(); } // frosty lip
  rr(1, 1, TILE - 2, TILE - 2, 6); ctx.lineWidth = 3; ctx.strokeStyle = '#1d3a52'; ctx.stroke();
}
function groundDepth(L, tx, ty) { let d = 0; while (d < 3 && tileAt(L, tx, ty - d - 1) === '#') d++; return d; }
function drawTiles(L, cam) {
  const S = TILE + TPAD * 2, tx0 = Math.max(0, Math.floor(cam.x / TILE) - 1), tx1 = Math.min(L.w - 1, Math.ceil((cam.x + W) / TILE));
  const ty0 = Math.max(0, Math.floor(cam.y / TILE) - 1), ty1 = Math.min(L.h - 1, Math.ceil((cam.y + H) / TILE));
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const c = L.grid[ty][tx]; if (c === ' ') continue;
    const same = (dx, dy) => { const n = tileAt(L, tx + dx, ty + dy); return c === '=' ? n === '=' : n === c; };
    const open = (same(0, -1) ? 0 : 1) | (same(1, 0) ? 0 : 2) | (same(0, 1) ? 0 : 4) | (same(-1, 0) ? 0 : 8);
    const v = ((tx * 7 + ty * 13) % 5 + 5) % 5;
    let spr;
    if (c === '#') { const d = groundDepth(L, tx, ty); const cv = L.theme === 'cave'; spr = tileSprite(`g${cv ? 'c' : ''}${open}.${d}.${v}`, () => paintGround(open, d, v, cv)); }
    else if (c === 'S') spr = tileSprite(`s${open & 1}.${v % 3}`, () => paintStone(open, v));
    else if (c === '=') spr = tileSprite(`b${open & 10}.${v % 2}`, () => paintBridge(open, v));
    else if (c === 'I') spr = tileSprite(`i${v % 3}`, () => paintIce(v));
    else if (BLOCKS[c]) spr = tileSprite(`k${c}`, () => paintBlock(c, v));
    const by = BLOCKS[c] ? bumpOffset(L, tx, ty) : 0;
    if (spr) ctx.drawImage(spr, tx * TILE - cam.x - TPAD, ty * TILE - cam.y - TPAD + by, S, S);
    if (c === 'A' || c === 'E' || c === 'F') { // a live shimmer says "hit me"
      const x = tx * TILE - cam.x + 24, y = ty * TILE - cam.y + 24 + by, ph = T * 2.4 + tx * 0.9;
      glow(x, y, 30, c === 'A' ? '255,200,90' : c === 'E' ? '255,150,60' : '255,90,50', 0.22 + 0.12 * Math.sin(ph));
      const tw = (ph % 3.2); if (tw < 0.5) { ctx.save(); ctx.globalAlpha = Math.sin(tw / 0.5 * Math.PI); drawStar(x + 8, y - 9, 5, '#fff'); ctx.restore(); }
    }
  }
}

// =====================================================================
// Decoration, checkpoints, goal, amber
// =====================================================================
function drawDecor(L, cam) {
  for (const d of L.decor) {
    const x = d.x - cam.x, y = d.y - cam.y; if (x < -200 || x > W + 200) continue;
    ctx.lineJoin = 'round';
    ctx.save(); if (d.shake) { ctx.translate(x, y); ctx.rotate(Math.sin(T * 40) * 0.05 * d.shake); ctx.translate(-x, -y); } // a roar rattles plants
    if (d.kind === 'bush') {
      const blobs = [[-26, -12, 18], [0, -22, 24], [24, -12, 18], [10, -8, 16], [-12, -6, 16]];
      for (const [dx, dy, r] of blobs) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r + 2.5, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill(); }
      for (const [dx, dy, r] of blobs) circle(x + dx, y + dy, r, '#3f9e48');
      for (const [dx, dy, r] of blobs) circle(x + dx - r * 0.25, y + dy - r * 0.3, r * 0.55, '#5fc35a');
      circle(x - 4, y - 30, 3, '#ff6f6f'); circle(x + 18, y - 20, 3, '#ff6f6f');
    } else if (d.kind === 'fern') {
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.45 + Math.sin(T * 1.6 + d.seed + i) * 0.04, len = 34 + (i % 2) * 8;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -9, len, 4); ctx.quadraticCurveTo(len * 0.5, 4, 0, 0);
        ctx.fillStyle = i % 2 ? '#3f9e48' : '#58b94f'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
      }
    } else if (d.kind === 'shroom') { drawShroom(x, y, d.seed);
    } else if (d.kind === 'tree') {
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = INK; ctx.lineWidth = 17; ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.quadraticCurveTo(x - 4, y - 90, x + 14, y - 170); ctx.stroke();
      ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 12; ctx.stroke();
      ctx.strokeStyle = 'rgba(70,40,15,.5)'; ctx.lineWidth = 2; for (let i = 1; i < 8; i++) { const t = i / 8, px = x - 4 * 2 * t * (1 - t) + 14 * t * t, py = y - 170 * t; ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.lineTo(px + 5, py - 3); ctx.stroke(); }
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.55 + Math.sin(T * 1.2 + i) * 0.03, len = 74;
        ctx.save(); ctx.translate(x + 14, y - 170); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -18, len, 22); ctx.quadraticCurveTo(len * 0.5, 6, 0, 0);
        ctx.fillStyle = i % 2 ? '#3f9e48' : '#5fc35a'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
      }
      if (!d.shaken) for (const [ax, ay] of [[0, -150], [26, -146], [-14, -158]]) drawAmber(x + 14 + ax, y + ay - 10, 7); // amber hidden in the crown
      circle(x + 8, y - 166, 7, '#7a4a20'); circle(x + 20, y - 164, 7, '#8a5a28');
      ctx.restore();
    }
    ctx.restore();
  }
}
// Hollow tree stumps lead to another area (stand on one and press down). Drawn as one piece per stump, not per tile.
function stumpDepth(L, wp) { let d = 1; while (tileAt(L, Math.floor(wp.x0 / TILE), wp.ty + d) === 'O') d++; return d; }
function drawStump(L, wp, cam, front = false) {
  const x0 = wp.x0 - cam.x, x1 = wp.x1 - cam.x, top = wp.top - cam.y, bot = top + stumpDepth(L, wp) * TILE + 2, w = x1 - x0, cx = (x0 + x1) / 2;
  if (x1 < -40 || x0 > W + 40) return;
  ctx.save(); ctx.lineJoin = 'round';
  if (front) { ctx.beginPath(); ctx.rect(x0 - 20, top + 7, w + 40, bot - top); ctx.clip(); } // in front of Rex while he slides in
  else glow(cx, top, 46, '255,210,130', 0.25 + 0.1 * Math.sin(T * 3));
  ctx.beginPath(); ctx.moveTo(x0 + 2, top + 6); ctx.lineTo(x0 - 5, bot); ctx.lineTo(x1 + 5, bot); ctx.lineTo(x1 - 2, top + 6); ctx.closePath();
  ctx.fillStyle = hgrad(x0, x1, '#5a3818', '#9a6a3a', '#5a3818'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = 'rgba(40,20,5,.45)'; ctx.lineWidth = 2.2;
  for (const f of [0.2, 0.42, 0.62, 0.82]) { const bx = x0 + w * f; ctx.beginPath(); ctx.moveTo(bx, top + 16); ctx.quadraticCurveTo(bx + 5, (top + bot) / 2, bx - 2, bot - 4); ctx.stroke(); }
  for (const sd of [-1, 1]) { const rx = sd < 0 ? x0 - 2 : x1 + 2; ctx.beginPath(); ctx.moveTo(rx, top + 30); ctx.quadraticCurveTo(rx + sd * 10, top + 42, rx + sd * 16, top + 44); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#7a5028'; ctx.stroke(); } // stubby roots
  ell(cx, top + 6, w / 2 + 2, 12, 0, INK); ell(cx, top + 6, w / 2 - 1, 9.5, 0, '#e2b878');
  ctx.strokeStyle = 'rgba(140,90,40,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, top + 6, w / 2 - 7, 7, 0, 0, 7); ctx.stroke();
  if (!front) { ell(cx, top + 7, w / 2 - 13, 5.5, 0, '#1a0e06'); ell(cx, top + 9, w / 2 - 20, 2.5, 0, 'rgba(255,190,90,.35)'); } // the hole
  ctx.restore();
}
function drawStumps(L, cam) { for (const wp of L.warps) drawStump(L, wp, cam); }
function downHint(cam) { // a bobbing arrow over Rex while he stands on a stump
  const p = G.p; if (G.warp || !stumpUnder(G.L, p)) return;
  const x = p.x - cam.x, y = p.y - p.h - 46 - cam.y + Math.sin(T * 6) * 5;
  ctx.save(); ctx.globalAlpha = 0.9; circle(x, y, 18, 'rgba(0,0,0,.4)'); ctx.translate(x, y + 2); ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(-10, -6); ctx.lineTo(10, -6); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
}
// Signposts: a wooden board with a big question mark; the hint shows at the bottom while Rex stands next to one
function drawSigns(L, cam) {
  for (const sg of L.signs) {
    const x = sg.x - cam.x, y = sg.y - cam.y; if (x < -80 || x > W + 80) continue;
    const on = G.sign === sg, b = on ? Math.sin(T * 5) * 2 : 0;
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 54); ctx.stroke(); ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 6; ctx.stroke();
    if (on) glow(x, y - 74, 50, '255,230,140', 0.45);
    rr(x - 28, y - 94 + b, 56, 42, 8); ctx.fillStyle = vgrad(y - 94, y - 52, '#e8b070', '#b97a3c'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    otxt('?', x, y - 72 + b, 30, on ? '#fff3c0' : '#ffe08a', INK, 5);
    ell(x, y + 1, 14, 3.5, 0, 'rgba(0,0,0,.22)');
  }
}
// A sign text with this device's button names, wrapped to at most 3 lines; the font shrinks when a wider font
// (other machines, CI) needs more room
const SIGN_FS = 22, SIGN_FS_MIN = 17;
function signLines(text, kind = lastKind) {
  const s = btnText(fmt(text), kind);
  let fs = SIGN_FS, lines = wrapLines(s, 410, fs);
  while (lines.length > 3 && fs > SIGN_FS_MIN) lines = wrapLines(s, 410, --fs);
  return { fs, lines: lines.slice(0, 3), fits: lines.length <= 3 };
}
function drawSignHint() {
  const sg = G.sign; if (!sg || G.done || G.menu || G.fallT > 0 || G.warp) return;
  const { fs, lines } = signLines(sg.text), lh = Math.round(fs * 1.27), bw = 460, bh = 30 + lines.length * lh, x = W / 2 - bw / 2, y = H - 14 - bh;
  woodFrame(x, y, bw, bh, 18);
  lines.forEach((l, i) => txt(l, W / 2, y + 15 + lh / 2 + i * lh + 1, fs, '#3b2410'));
}
// Kea Kiki's feather (later the Feder power-up): olive green with an orange underside, like a real kea
function drawFeather(x, y, s = 1, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 22); ctx.bezierCurveTo(-15, 8, -12, -14, 0, -27); ctx.bezierCurveTo(12, -14, 15, 8, 0, 22); ctx.closePath();
  ctx.fillStyle = hgrad(-14, 14, '#ff8a3a', '#6aa84a', '#3f7a3a'); ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = 'rgba(30,60,20,.5)'; ctx.lineWidth = 1.4; for (const yy of [-12, -4, 4, 12]) { ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(-9, yy - 6); ctx.moveTo(0, yy); ctx.lineTo(9, yy - 6); ctx.stroke(); }
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 28); ctx.lineTo(0, -20); ctx.stroke();
  ctx.restore();
}
function drawShroom(x, y, seed) { // glowing cave mushrooms
  for (const [dx, hgt, r] of [[-12, 20, 9], [4, 30, 12], [16, 16, 7]]) {
    const cx = x + dx, a = 0.35 + 0.15 * Math.sin(T * 2 + seed + dx);
    glow(cx, y - hgt, r * 3, '120,255,210', a);
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y - hgt); ctx.stroke(); ctx.strokeStyle = '#e8f0e0'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, y - hgt, r, r * 0.7, 0, Math.PI, 0); ctx.closePath(); ctx.fillStyle = vgrad(y - hgt - r, y - hgt, '#b0ffe6', '#3fc4a0'); ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    circle(cx - r * 0.35, y - hgt - r * 0.35, 1.8, '#ffffff');
  }
}
function drawCheckpoints(L, cam) {
  for (const c of L.cps) {
    const x = c.x - cam.x, y = c.y - cam.y; if (x < -100 || x > W + 100) continue;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 120); ctx.stroke();
    ctx.strokeStyle = '#b07a44'; ctx.lineWidth = 5; ctx.stroke();
    circle(x, y - 122, 6, c.on ? '#ffd34d' : '#bfb6a4');
    const wave = Math.sin(T * 5) * (c.on ? 5 : 1.5), col = c.on ? '#2fae5a' : '#d8cfbf';
    ctx.beginPath(); ctx.moveTo(x + 3, y - 116); ctx.quadraticCurveTo(x + 30, y - 112 + wave, x + 56, y - 100 + wave); ctx.quadraticCurveTo(x + 30, y - 92 - wave, x + 3, y - 82); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    if (c.on) drawAmber(x + 22, y - 99 + wave * 0.5, 7);
    ell(x, y + 1, 16, 4, 0, 'rgba(0,0,0,.25)');
  }
}
function drawGoal(L, cam) {
  if (!L.goal) return;
  const x = L.goal.x - cam.x, y = L.goal.y - cam.y; if (x < -200 || x > W + 200) return;
  ctx.lineCap = 'round';
  for (const dx of [-62, 62]) { ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.lineTo(x + dx, y - 170); ctx.stroke(); ctx.strokeStyle = '#a8703c'; ctx.lineWidth = 10; ctx.stroke(); circle(x + dx, y - 176, 9, '#ffd34d'); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(x + dx, y - 176, 9, 0, 7); ctx.stroke(); }
  rr(x - 74, y - 168, 148, 40, 10); ctx.fillStyle = vgrad(y - 168, y - 128, '#e8b070', '#b97a3c'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  otxt('ZIEL', x, y - 147, 26, '#fff3c0', INK, 5);
  if (!G.done) { // ribbon to run through
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x - 56, y - 70); ctx.quadraticCurveTo(x, y - 58 + Math.sin(T * 3) * 4, x + 56, y - 70); ctx.stroke();
    ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 5; ctx.stroke();
  }
}
function drawAmberAll(L, cam) {
  for (const a of L.amber) {
    if (a.got) continue;
    const x = a.x - cam.x, y = a.y - cam.y + Math.sin(T * 3 + a.ph) * 3; if (x < -30 || x > W + 30) continue;
    glow(x, y, 26, '255,190,80', 0.5);
    ctx.save(); ctx.translate(x, y); ctx.scale(0.75 + 0.25 * Math.abs(Math.cos(T * 2 + a.ph)), 1); drawAmber(0, 0, 13); ctx.restore();
  }
}

// =====================================================================
// Enemies and items
// =====================================================================
const SNOW_RAPTOR = { col: '#e4f1fb', dark: '#86a9c9', fea: '#8fd3ff', belly: '#ffffff' };
const FROST_PTERO = { dark: '#2f5a7a', mid: '#6fa8d0', light: '#cfeaff' };
function stunStars(x, y) { for (let i = 0; i < 3; i++) { const a = T * 5 + i * 2.1; drawStar(x + Math.cos(a) * 18, y + Math.sin(a) * 6, 6, '#ffe08a'); } }
function drawWeta(x, y, s, ph, flip) { // giant wētā: brown armour, spiky hind legs, very long antennae
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -s : s, s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const kick = Math.sin(ph * 2) * 0.15;
  ctx.strokeStyle = INK; ctx.lineWidth = 5; // legs, outline pass
  const legs = () => { ctx.beginPath(); ctx.moveTo(4, -12); ctx.lineTo(-6, -2); ctx.lineTo(2, 0); ctx.moveTo(-6, -14); ctx.lineTo(-14, -26 - kick * 10); ctx.lineTo(-26, -2); ctx.moveTo(-10, -12); ctx.lineTo(-20, -20 - kick * 8); ctx.lineTo(-30, -1); ctx.moveTo(12, -12); ctx.lineTo(18, -1); ctx.stroke(); };
  legs(); ctx.strokeStyle = '#6a4220'; ctx.lineWidth = 2.6; legs();
  ctx.fillStyle = INK; for (const [sx, sy] of [[-17, -23], [-22, -14], [-23, -18]]) circle(sx, sy, 1.6, INK); // leg spikes
  ell(-6, -14, 17, 11, 0.12, INK); ell(-6, -14, 15, 9, 0.12, '#a5713e'); // abdomen
  ctx.strokeStyle = 'rgba(60,30,10,.55)'; ctx.lineWidth = 1.6; for (const sx of [-14, -8, -2]) { ctx.beginPath(); ctx.moveTo(sx, -22); ctx.lineTo(sx + 2, -6); ctx.stroke(); }
  ell(9, -15, 10, 9, 0, INK); ell(9, -15, 8.4, 7.4, 0, '#8a5a2c'); // thorax
  ell(18, -14, 7, 7, 0, INK); ell(18, -14, 5.6, 5.6, 0, '#9a6a36'); // head
  circle(20, -16, 2.2, '#fff'); circle(20.6, -16, 1.2, INK);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; // antennae
  for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(20, -19); ctx.quadraticCurveTo(34, -40 - k * 6, 30 + Math.sin(T * 3 + k) * 4, -52 - k * 4); ctx.stroke(); }
  ell(-10, -19, 6, 2.5, -0.2, 'rgba(255,255,255,.3)');
  ctx.restore();
}
function drawEnemies(L, cam) {
  for (const e of L.enemies) {
    if (e.gone) continue;
    const x = e.x - cam.x, y = e.y - cam.y; if (x < -120 || x > W + 120) continue;
    ctx.save();
    if (e.knocked) { ctx.translate(x, y - e.h / 2); ctx.rotate(e.spin); ctx.scale(1, -1); ctx.translate(-x, -(y - e.h / 2)); }
    else if (e.kind !== 'ptero') ell(x, y + 2, e.w * 0.45, 4, 0, 'rgba(0,0,0,.2)'); // flyers cast no ground shadow
    if (e.stun > 0 && !e.knocked) { ctx.translate(x, y); ctx.rotate(Math.sin(T * 18) * 0.06); ctx.translate(-x, -y); } // dizzy
    if (e.kind === 'weta') drawWeta(x, y, 1, e.ph, e.dir < 0); // all sprites face right; flip when moving left
    else if (e.kind === 'raptor') oRaptor(x, y, 0.42, e.ph, e.dir < 0, SNOW_RAPTOR);
    else if (e.kind === 'ptero') oPtero(x, y - e.h / 2, 0.62, e.ph, e.dir < 0, FROST_PTERO);
    ctx.restore();
    if (e.stun > 0 && !e.knocked) stunStars(x, y - e.h - 12);
  }
}
function drawItems(L, cam, rising) {
  for (const it of L.items) {
    if (it.got || (it.rise > 0) !== rising) continue;
    const x = it.x - cam.x, y = it.y - cam.y; if (x < -60 || x > W + 60) continue;
    if (it.kind === 'egg') {
      glow(x, y - 18, 40, '255,150,60', 0.5);
      drawEgg(x, y - 18, 17, '#ffcf6a', '#ff8a3a', 0, Math.sin(T * 6 + it.ph) * 0.12);
    } else if (it.kind === 'chili') {
      glow(x, y - 18, 40, '255,90,50', 0.5);
      drawPepper(x, y - 18, 1.1, 0.5 + Math.sin(T * 6 + it.ph) * 0.15);
    } else if (it.kind === 'amber') {
      glow(x, y - 12, 22, '255,190,80', 0.45); drawAmber(x, y - 12, 11);
    } else if (it.kind === 'heart') {
      const b = it.float ? Math.sin(T * 3 + it.ph) * 4 : 0;
      glow(x, y - 16 + b, 30, '255,110,130', 0.45); drawHeart(x, y - 14 + b, 1.15, true);
    } else if (it.kind === 'feather') {
      const b = Math.sin(T * 2.5 + it.ph) * 6;
      glow(x, y - 20 + b, 44, '140,230,120', 0.5); drawFeather(x, y - 20 + b, 1.15, Math.sin(T * 2 + it.ph) * 0.3);
    }
  }
}
function drawPops(cam) {
  for (const q of G.pops) {
    const x = q.x - cam.x, y = q.y - cam.y, a = clamp(q.t * 4, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    if (q.kind === 'amber') drawAmber(x, y, 13); else otxt(q.text, x, y, 22, '#fff3b0', 'rgba(0,0,0,.7)', 5);
    ctx.restore();
  }
}

// =====================================================================
// Rex and the play screen
// =====================================================================
const FIRE_REX = { body: '#e8743a', dark: '#b0451f', belly: '#ffe3b0', spike: '#ffd34d' }; // Feuer-Rex colours
function drawRexPlayer(p, cam) {
  if (G.fallT > 0) return;
  const flick = p.growT > 0 && Math.floor(p.growT * 14) % 2 === 0, pw = flick ? (p.fromPow || 0) : power(p); // grow/shrink flicker between old and new look
  const big = pw >= 1, S = big ? REX_BIG : REX;
  const x = p.x - p.face * S.back - cam.x, y = p.y - cam.y;
  if (p.onGround) ell(x + p.face * S.back, y + 2, big ? 32 : 26, 5, 0, 'rgba(0,0,0,.22)');
  if (big) glow(x + p.face * S.back, y - 50, 80, pw === 2 ? '255,120,60' : '255,170,80', 0.3 + 0.08 * Math.sin(T * 4)); // Glut-Rex is warm
  let jaw = G.done ? 0.6 : !p.onGround && p.vy < -200 ? 0.25 : 0;
  if (p.fireT > 0) jaw = Math.max(jaw, 0.55);
  if (G.roarT > 0) jaw = Math.max(jaw, 0.9); // Fabio roars, Rex roars with him (and the boys cheer: jaw > 0.5)
  const lean = p.skid ? -0.25 * p.face : clamp(p.vx / PHYS.run, -1, 1) * 0.08 * p.face;
  const alpha = p.inv > 0 && Math.floor(T * 16) % 2 ? 0.35 : 1, cx = x + p.face * S.back;
  if (p.pound === 'fall') { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; for (const dx of [-18, 0, 18]) { ctx.beginPath(); ctx.moveTo(cx + dx, y - p.h - 10 - Math.abs(dx)); ctx.lineTo(cx + dx, y - p.h - 50 - Math.abs(dx)); ctx.stroke(); } }
  if (p.glide) for (const sd of [-1, 1]) drawFeather(cx + sd * 30, y - p.h + 6, 1.1, sd * (1.25 + Math.sin(T * 14) * 0.12)); // spread like little wings
  ctx.save();
  if (p.pound === 'hover') { const a = (1 - p.poundT / MOVES.poundHover) * Math.PI * 2 * p.face; ctx.translate(cx, y - p.h / 2); ctx.rotate(a); ctx.translate(-cx, -(y - p.h / 2)); } // a quick flip before the Stampfer
  oRex(x, y, S.scale, p.ph, jaw, Object.assign({ rider: true, duck: p.duck, flip: p.face < 0, air: !p.onGround, vy: p.vy, sq: p.sq, lean, joy: !!G.done, alpha, hurt: p.inv > INV_TIME - 0.4 ? 1 : 0, fire: p.fireT > 0 }, pw === 2 ? FIRE_REX : null));
  ctx.restore();
}
function drawShots(cam) {
  const fc = fireOf(save.equip.fire || 0);
  for (const s of G.shots) {
    const x = s.x - cam.x, y = s.y - s.h / 2 - cam.y, fl = 1 + 0.12 * Math.sin(T * 45), r = 22 * fl;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.35, `rgba(${fc.a},.95)`); g.addColorStop(0.7, `rgba(${fc.b},.5)`); g.addColorStop(1, `rgba(${fc.c},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    for (let k = 1; k <= 3; k++) { ctx.globalAlpha = 0.45 / k; circle(x - Math.sign(s.vx) * k * 9, y + Math.sin(T * 30 + k) * 2, 9 - k * 2, fc.ball); }
    ctx.globalAlpha = 1;
  }
}
function drawRings(cam) {
  for (const r of G.rings) {
    if (r.delay > 0) continue;
    const a = clamp(r.t / 0.7, 0, 1);
    ctx.strokeStyle = `rgba(255,240,190,${0.8 * a})`; ctx.lineWidth = 7 * a + 1; ctx.beginPath(); ctx.arc(r.x - cam.x, r.y - cam.y, r.r, 0, Math.PI * 2); ctx.stroke();
  }
}
function drawPlay() {
  const L = G.L, cam = { x: Math.round(G.cam.x * tileK) / (tileK || 1), y: Math.round(G.cam.y * tileK) / (tileK || 1) };
  if (G.shake > 0) { cam.x += (Math.random() - 0.5) * 12 * G.shake; cam.y += (Math.random() - 0.5) * 12 * G.shake; } // roar shake (effect only)
  drawBackdrop(cam);
  drawDecor(L, cam);
  drawGoal(L, cam);
  drawItems(L, cam, true); // still rising out of their block: behind it
  drawTiles(L, cam);
  drawStumps(L, cam);
  drawSigns(L, cam);
  drawCheckpoints(L, cam);
  drawAmberAll(L, cam);
  drawItems(L, cam, false);
  drawEnemies(L, cam);
  drawRexPlayer(G.p, cam);
  if (G.warp) drawStump(L, G.warp.phase === 'in' ? G.warp.from : G.warp.to.wp, cam, true); // the trunk hides Rex as he slides in or out
  downHint(cam);
  drawShots(cam);
  drawRings(cam);
  drawPops(cam);
  ctx.save(); ctx.translate(0, -cam.y); drawParts(cam.x); ctx.restore();
  drawHud();
  drawSignHint();
  if (touchMode && !G.done && !G.intro && !G.menu) drawTouch();
  drawToasts();
  if (G.menu) drawMenu();
  else if (G.intro) drawIntro();
  else if (G.done > 1.4) drawResults();
}
function drawHud() {
  const total = G.level.amberTotal; // all areas together (main map and cave)
  rr(14, 12, 150, 44, 22); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill();
  drawAmber(40, 34, 14); otxt(`${G.amber} / ${total}`, 104, 35, 24, '#ffe08a', 'rgba(0,0,0,.6)', 5);
  rr(174, 12, 22 + G.maxH * 34, 44, 22); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill();
  for (let i = 0; i < G.maxH; i++) drawHeart(202 + i * 34, 36, 1.05, i < G.hearts);
  if (G.p.feather) { const fx = 174 + 22 + G.maxH * 34 + 30; circle(fx, 34, 22, 'rgba(0,0,0,.42)'); drawFeather(fx, 36, 0.7, 0.5); }
  if (!G.intro && !G.done && !G.menu) button('Menü', W - 140, 12, 126, 48, () => openMenu(), { icon: icon('pause'), color: '#e8dcc0', size: 22 });
  if (G.fallT > 0) otxt('Hoppla!', W / 2, H / 2 - 30, 44, '#fff', 'rgba(0,0,0,.6)', 7);
}
function touchButton(x, y, r, on, glyph) {
  ctx.save(); ctx.globalAlpha = on ? 0.85 : 0.5;
  circle(x, y + 4, r, 'rgba(0,0,0,.35)'); circle(x, y, r, on ? '#ffe08a' : '#fff3d6');
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.globalAlpha = on ? 1 : 0.75; glyph(x, y); ctx.restore();
}
function arrowGlyph(dx, dy, sz = 1) { return (x, y) => { // a triangle pointing (dx, dy)
  const px = -dy, py = dx; ctx.beginPath(); ctx.moveTo(x + dx * 16 * sz, y + dy * 16 * sz); ctx.lineTo(x - dx * 10 * sz + px * 14 * sz, y - dy * 10 * sz + py * 14 * sz); ctx.lineTo(x - dx * 10 * sz - px * 14 * sz, y - dy * 10 * sz - py * 14 * sz); ctx.closePath(); ctx.fillStyle = INK; ctx.fill(); }; }
// Gamepad-style touch controls: d-pad left, face-button diamond right (positions from DPAD / FACE in input.js)
function drawTouch() {
  let dir = 0, down = false; const held = new Set();
  for (const t of touches.values()) { if (t.zone === 'dpad') { dir = dpadDir(t) || dir; down = down || dpadDown(t); } else for (const n of t.held) held.add(n); }
  // d-pad: a cross; left, right and down work, up is kept for later and stays dim
  const { x: cx, y: cy, arm: A, w: Wd } = DPAD;
  ctx.save(); ctx.globalAlpha = 0.32; circle(cx, cy + 4, A + 22, 'rgba(0,0,0,.6)'); ctx.restore();
  ctx.save(); ctx.globalAlpha = 0.6;
  rr(cx - A, cy - Wd / 2, A * 2, Wd, 12); ctx.fillStyle = '#fff3d6'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  rr(cx - Wd / 2, cy - A, Wd, A * 2, 12); ctx.fill(); ctx.stroke();
  rr(cx - Wd / 2 + 2, cy - Wd / 2 + 2, Wd - 4, Wd - 4, 6); ctx.fill(); // hide the inner outline where the arms cross
  ctx.restore();
  for (const d of [-1, 1]) {
    const ax = cx + d * (A - 24), on = dir === d;
    if (on) { ctx.save(); ctx.globalAlpha = 0.85; rr(d < 0 ? cx - A + 3 : cx + Wd / 2, cy - Wd / 2 + 3, A - Wd / 2 - 3, Wd - 6, 10); ctx.fillStyle = '#ffe08a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
    ctx.save(); ctx.globalAlpha = on ? 1 : 0.75; arrowGlyph(d, 0)(ax, cy); ctx.restore();
  }
  if (down) { ctx.save(); ctx.globalAlpha = 0.85; rr(cx - Wd / 2 + 3, cy + Wd / 2, Wd - 6, A - Wd / 2 - 3, 10); ctx.fillStyle = '#ffe08a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
  ctx.save(); ctx.globalAlpha = down ? 1 : 0.75; arrowGlyph(0, 1, 0.8)(cx, cy + A - 24); ctx.restore();
  ctx.save(); ctx.globalAlpha = 0.25; arrowGlyph(0, -1, 0.8)(cx, cy - A + 24); ctx.restore();
  // face buttons
  ctx.save(); ctx.globalAlpha = 0.32; circle(FACE.x, FACE.y + 4, FACE.gap + FACE.rad + 10, 'rgba(0,0,0,.6)'); ctx.restore();
  const free = facePos('free'); ctx.save(); ctx.globalAlpha = 0.22; circle(free.x, free.y, FACE.rad - 6, '#fff3d6'); ctx.restore(); // reserved slot
  const j = facePos('jump'), r = facePos('run'), o = facePos('roar'), R = FACE.rad;
  touchButton(j.x, j.y, R, held.has('jump'), arrowGlyph(0, -1, 1.1));
  touchButton(r.x, r.y, R, held.has('run'), (x, y) => { if (G.p.fire) { ico('fire', x - 4, y, 34); ico('dash', x + 12, y + 12, 18); } else ico('dash', x, y, 34); });
  touchButton(o.x, o.y, R, G.roarT > 0, (x, y) => { ctx.save(); if (G.roarCd > 0) ctx.globalAlpha = 0.45; ico('roar', x, y, 40); ctx.restore(); });
  if (G.roarCd > 0) { ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(o.x, o.y, R + 5, -Math.PI / 2, -Math.PI / 2 + (1 - G.roarCd / ROAR.cd) * Math.PI * 2); ctx.stroke(); } // recharging
}
function drawIntro() {
  panel(250, 96, 460, 350);
  txt('Dino-Abenteuer', W / 2, 146, 40, '#3b2410');
  txt(G.def.name, W / 2, 190, 26, '#7a4a20');
  txt('Laufen, springen, Bernstein sammeln!', W / 2, 230, 21, '#3b2410', 'center', 'normal');
  txt(BUILD === 'dino-abenteuer-build' ? 'dev' : BUILD, W - 12, H - 14, 13, 'rgba(255,255,255,.7)', 'right', 'normal');
  button('Los geht\'s!', W / 2 - 120, 266, 240, 64, () => { G.intro = false; toast(G.def.name, '#ffe08a'); }, { icon: icon('play') });
  button('Steuerung', W / 2 - 120, 352, 240, 54, () => openMenu('controls'), { icon: icon('gear'), color: '#e8dcc0', size: 24 });
}

// =====================================================================
// Menu (top right button, P / Esc / Start): continue, controls, restart
// =====================================================================
const MENU_KINDS = [['keys', 'Tastatur'], ['pad', 'Gamepad'], ['touch', 'Touch']];
const CONTROL_ROWS = [ // move, how (button names per device from BTN_SHORT)
  ['Laufen', '{move}'], ['Springen', '{jump}'], ['Doppelsprung', '{jump} nochmal in der Luft'], ['Rennen, Feuer spucken', '{run}'],
  ['Brüllen ({fabio})', '{roar}'], ['Ducken, kriechen', '{down} am Boden'], ['Stampfer', '{down} in der Luft'],
  ['Durch die Brücke', '{down} + {jump}'], ['Gleiten (mit Feder)', '{jump} halten'], ['In den Baumstumpf', '{down} auf dem Stumpf'],
];
function openMenu(page = 'main') { G.menu = { page, kind: lastKind, back: page === 'main' ? null : 'close', prevX: 0 }; SFX.click(); }
function closeMenu() { G.menu = null; }
function menuBack() { const m = G.menu; if (m.page === 'controls' && m.back !== 'close') m.page = 'main'; else closeMenu(); }
function menuConfirm() { if (G.menu.page === 'main') closeMenu(); else menuBack(); }
function stepMenu(raw) { // keyboard / gamepad: jump = continue (or back), roar = back, left/right switch the device on the controls page
  const m = G.menu;
  if (raw.jumpEdge) menuConfirm();
  else if (raw.roarEdge) menuBack();
  else if (m.page === 'controls' && raw.x && raw.x !== m.prevX) { const i = MENU_KINDS.findIndex(k => k[0] === m.kind); m.kind = MENU_KINDS[(i + raw.x + 3) % 3][0]; SFX.click(); }
  if (G.menu) G.menu.prevX = raw.x;
  G.prevJump = raw.jump; // a held jump must not fire when the menu closes
}
function fitTxt(s, x, y, maxW, size, color, align = 'left', weight = 'bold') { setFont(size, weight); while (size > 12 && ctx.measureText(s).width > maxW) setFont(--size, weight); txt(s, x, y, size, color, align, weight); }
function drawMenu() {
  const m = G.menu;
  if (m.page === 'main') {
    panel(300, 100, 360, 340);
    txt('Menü', W / 2, 148, 38, '#3b2410');
    button('Weiter', W / 2 - 120, 186, 240, 60, closeMenu, { icon: icon('play') });
    button('Steuerung', W / 2 - 120, 266, 240, 60, () => { m.page = 'controls'; m.back = 'main'; }, { icon: icon('gear'), color: '#e8dcc0' });
    button('Neu starten', W / 2 - 120, 346, 240, 60, () => { restartLevel(); }, { icon: icon('loop'), color: '#e8dcc0' });
    return;
  }
  panel(130, 22, 700, 496);
  txt('Steuerung', W / 2, 62, 34, '#3b2410');
  MENU_KINDS.forEach(([k, label], i) => button(label, W / 2 - 270 + i * 184, 88, 172, 44, () => { m.kind = k; }, { size: 21, color: m.kind === k ? '#f4b400' : '#e8dcc0' }));
  CONTROL_ROWS.forEach(([what, how], i) => {
    const y = 160 + i * 29;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(120,80,30,.08)'; ctx.fillRect(160, y - 14, 640, 28); }
    fitTxt(fmt(what), 176, y, 250, 20, '#3b2410');
    fitTxt(btnText(how, m.kind, BTN_SHORT), 440, y, 350, 20, '#7a4a20', 'left', 'normal');
  });
  button('Zurück', W / 2 - 110, 450, 220, 52, menuBack, { icon: icon('back'), color: '#e8dcc0', size: 24 });
}
function drawResults() {
  const a = clamp((G.done - 1.4) * 4, 0, 1);
  ctx.save(); ctx.globalAlpha = a;
  panel(270, 100, 420, 330);
  txt('Geschafft!', W / 2, 150, 42, '#3b2410');
  drawAmber(W / 2 - 70, 214, 18); txt(`${G.amber} / ${G.total}`, W / 2 + 20, 216, 32, '#7a4a20');
  const s = Math.floor(G.t), mm = Math.floor(s / 60), ss = String(s % 60).padStart(2, '0');
  txt(`Zeit ${mm}:${ss}`, W / 2, 262, 22, '#3b2410', 'center', 'normal');
  if (G.amber === G.total) txt('Alle Bernsteine!', W / 2, 296, 22, '#2e8a3a');
  ctx.restore();
  if (a >= 1) button('Nochmal', W / 2 - 120, 330, 240, 62, () => { restartLevel(); }, { icon: icon('loop') });
}
