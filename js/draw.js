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
function paintGround(open, depth, v) {
  const T_ = TILE, R = 12, up = open & 1, rt = open & 2, dn = open & 4, lf = open & 8;
  const shape = () => { // rounded only where two open sides meet
    const r = (a, b) => (a && b ? R : 0);
    const tl = r(up, lf), tr = r(up, rt), br = r(dn, rt), bl = r(dn, lf);
    ctx.beginPath(); ctx.moveTo(tl, 0); ctx.lineTo(T_ - tr, 0); ctx.arcTo(T_, 0, T_, tr, tr); ctx.lineTo(T_, T_ - br); ctx.arcTo(T_, T_, T_ - br, T_, br);
    ctx.lineTo(bl, T_); ctx.arcTo(0, T_, 0, T_ - bl, bl); ctx.lineTo(0, tl); ctx.arcTo(0, 0, tl, 0, tl); ctx.closePath();
  };
  const base = ['#a8703c', '#94602f', '#7f5027', '#6c4321'][Math.min(3, depth)];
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
  if (dn) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(lf ? 6 : 0, T_ - 8, T_ - (lf ? 6 : 0) - (rt ? 6 : 0), 5); }
  if (up) { // grass cap with drips and blades
    const gx0 = lf ? -3 : -1, gx1 = rt ? T_ + 3 : T_ + 1;
    ctx.beginPath(); ctx.moveTo(gx0, -2);
    ctx.lineTo(gx1, -2); ctx.lineTo(gx1, 10);
    for (let x = gx1; x >= gx0; x -= 8) { const d = 10 + (hash(x * 1.3 + v * 7) * 7) | 0; ctx.quadraticCurveTo(x - 2, d + 5, x - 4, 10); ctx.quadraticCurveTo(x - 6, 13, x - 8, 9); }
    ctx.closePath(); ctx.fillStyle = vgrad(-2, 16, '#8fe068', '#4fb33f', '#2f8a2c'); ctx.fill();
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
      ctx.fillStyle = '#5fc048'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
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
    if (c === '#') { const d = groundDepth(L, tx, ty); spr = tileSprite(`g${open}.${d}.${v}`, () => paintGround(open, d, v)); }
    else if (c === 'S') spr = tileSprite(`s${open & 1}.${v % 3}`, () => paintStone(open, v));
    else if (c === '=') spr = tileSprite(`b${open & 10}.${v % 2}`, () => paintBridge(open, v));
    if (spr) ctx.drawImage(spr, tx * TILE - cam.x - TPAD, ty * TILE - cam.y - TPAD, S, S);
  }
}

// =====================================================================
// Decoration, checkpoints, goal, amber
// =====================================================================
function drawDecor(L, cam) {
  for (const d of L.decor) {
    const x = d.x - cam.x, y = d.y - cam.y; if (x < -200 || x > W + 200) continue;
    ctx.lineJoin = 'round';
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
      circle(x + 8, y - 166, 7, '#7a4a20'); circle(x + 20, y - 164, 7, '#8a5a28');
      ctx.restore();
    }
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
// Rex and the play screen
// =====================================================================
function drawRexPlayer(p, cam) {
  if (G.fallT > 0) return;
  const x = p.x - p.face * REX.back - cam.x, y = p.y - cam.y;
  if (p.onGround) ell(x + p.face * REX.back, y + 2, 26, 5, 0, 'rgba(0,0,0,.22)');
  const jaw = G.done ? 0.6 : !p.onGround && p.vy < -200 ? 0.25 : 0;
  const lean = p.skid ? -0.25 * p.face : clamp(p.vx / PHYS.run, -1, 1) * 0.08 * p.face;
  oRex(x, y, REX.scale, p.ph, jaw, { rider: true, flip: p.face < 0, air: !p.onGround, vy: p.vy, sq: p.sq, lean, joy: !!G.done });
}
function drawPlay() {
  const L = G.L, cam = { x: Math.round(G.cam.x * tileK) / (tileK || 1), y: Math.round(G.cam.y * tileK) / (tileK || 1) };
  drawBackdrop(cam);
  drawDecor(L, cam);
  drawGoal(L, cam);
  drawTiles(L, cam);
  drawCheckpoints(L, cam);
  drawAmberAll(L, cam);
  drawRexPlayer(G.p, cam);
  ctx.save(); ctx.translate(0, -cam.y); drawParts(cam.x); ctx.restore();
  drawHud();
  if (touchMode && !G.done && !G.intro) drawTouch();
  drawToasts();
  if (G.intro) drawIntro();
  else if (G.paused) drawPause();
  else if (G.done > 1.4) drawResults();
}
function drawHud() {
  const total = G.L.amber.length;
  rr(14, 12, 150, 44, 22); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill();
  drawAmber(40, 34, 14); otxt(`${G.amber} / ${total}`, 104, 35, 24, '#ffe08a', 'rgba(0,0,0,.6)', 5);
  if (!G.intro && !G.done) button('', W - 66, 12, 52, 48, () => { G.paused = !G.paused; }, { icon: icon('pause'), color: '#e8dcc0' });
  if (G.fallT > 0) otxt('Hoppla!', W / 2, H / 2 - 30, 44, '#fff', 'rgba(0,0,0,.6)', 7);
}
function touchButton(x, y, r, on, glyph) {
  ctx.save(); ctx.globalAlpha = on ? 0.85 : 0.5;
  circle(x, y + 4, r, 'rgba(0,0,0,.35)'); circle(x, y, r, on ? '#ffe08a' : '#fff3d6');
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.globalAlpha = on ? 1 : 0.75; glyph(x, y); ctx.restore();
}
function arrowGlyph(dir) { return (x, y) => { ctx.beginPath(); ctx.moveTo(x - 14 * dir, y - 22); ctx.lineTo(x + 18 * dir, y); ctx.lineTo(x - 14 * dir, y + 22); ctx.closePath(); ctx.fillStyle = INK; ctx.fill(); }; }
function drawTouch() {
  let dir = 0, jmp = false; for (const t of touches.values()) { if (t.zone === 'pad') dir = t.x < PAD.mid ? -1 : 1; if (t.zone === 'jump') jmp = true; }
  touchButton(PAD.l.x, PAD.l.y, PAD.rad, dir < 0, arrowGlyph(-1));
  touchButton(PAD.r.x, PAD.r.y, PAD.rad, dir > 0, arrowGlyph(1));
  if (dir && holdT > RUN_HOLD) { const x = dir < 0 ? PAD.l.x : PAD.r.x; ctx.save(); ctx.globalAlpha = 0.7; ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, PAD.l.y, PAD.rad + 8, 0, 7); ctx.stroke(); ctx.restore(); }
  touchButton(JUMP_BTN.x, JUMP_BTN.y, JUMP_BTN.rad, jmp, (x, y) => { ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x + 24, y + 2); ctx.lineTo(x + 10, y + 2); ctx.lineTo(x + 10, y + 22); ctx.lineTo(x - 10, y + 22); ctx.lineTo(x - 10, y + 2); ctx.lineTo(x - 24, y + 2); ctx.closePath(); ctx.fillStyle = INK; ctx.fill(); });
}
function drawIntro() {
  panel(250, 110, 460, 300);
  txt('Dino-Abenteuer', W / 2, 160, 40, '#3b2410');
  txt(G.def.name, W / 2, 206, 26, '#7a4a20');
  txt('Laufen, springen, Bernstein sammeln!', W / 2, 250, 21, '#3b2410', 'center', 'normal');
  txt(BUILD === 'dino-abenteuer-build' ? 'dev' : BUILD, W - 12, H - 14, 13, 'rgba(255,255,255,.7)', 'right', 'normal');
  button('Los geht\'s!', W / 2 - 120, 300, 240, 64, () => { G.intro = false; toast(G.def.name, '#ffe08a'); }, { icon: icon('play') });
}
function drawPause() {
  panel(300, 130, 360, 280);
  txt('Pause', W / 2, 180, 38, '#3b2410');
  button('Weiter', W / 2 - 120, 220, 240, 60, () => { G.paused = false; }, { icon: icon('play') });
  button('Neu starten', W / 2 - 120, 300, 240, 60, () => { restartLevel(); }, { icon: icon('loop'), color: '#e8dcc0' });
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
