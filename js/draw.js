'use strict';
// Drawing: backdrop, tiles (cached sprites), decoration, pickups, Rex, HUD, touch controls and overlays.
// =====================================================================
// Backdrop
// =====================================================================
// Parallax layers (the level's look, js/looks.js) are painted once into LP-wide canvases (seamless via ridge()) and tiled while scrolling.
let bgCache = null;
function bgScale() { return Math.min(1.5, SC * DPR); }
function paintLayers(look) {
  const k = bgScale();
  bgCache = { k, id: look.id, layers: look.layers.map(Lr => { const c = document.createElement('canvas'); c.width = Math.ceil(LP * k); c.height = Math.ceil(H * k); const g = c.getContext('2d'); g.scale(k, k); const old = ctx; ctx = g; try { Lr.paint(g); } finally { ctx = old; } return c; }) };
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
  if (G.L.theme === 'fort') { drawFortBackdrop(cam); drawSnow(0.5); return; } // js/fortart.js: Frostzahn's castle at dusk
  const look = lookFor(G.def);
  ctx.fillStyle = vgrad(0, H, ...look.sky); ctx.fillRect(0, 0, W, H);
  if (look.sun) { const su = look.sun; glow(su.x, su.y, su.r * 4.4, su.glow, su.a); circle(su.x, su.y, su.r, su.col); }
  if (look.clouds !== false) for (let i = 0; i < 6; i++) { // clouds drift slowly on their own and with a little parallax
    const span = W + 400, x = ((hash(i * 4.4) * span - cam.x * 0.06 - T * (6 + i * 2)) % span + span) % span - 200, y = 50 + hash(i * 9.1) * 120 - cam.y * 0.04, s = 0.7 + hash(i * 2.2) * 0.6;
    cloud(x, y, s, look.cloudCol);
  }
  if (!bgCache || bgCache.k !== bgScale() || bgCache.id !== look.id) paintLayers(look);
  look.layers.forEach((Lr, i) => {
    const c = bgCache.layers[i], ox = -((cam.x * Lr.f) % LP), oy = 70 - cam.y * Lr.fy; // layers sit a bit lower; the camera range is small
    for (let x = ox; x < W; x += LP) ctx.drawImage(c, x, oy, LP, H);
    if (oy > 0) { ctx.fillStyle = Lr.fill; ctx.fillRect(0, oy + H - 1, W, 2); }
  });
  if (look.fx) drawLookFx(look.fx, cam);
  const frost = frostAmount(G.def); // the jungle levels get colder towards his fortress, until the first Glutstein is back
  if (frost > 0) { ctx.fillStyle = `rgba(140,180,225,${0.34 * frost})`; ctx.fillRect(0, 0, W, H); drawSnow(0.15 + 0.35 * frost); }
}
// Glow-worm cave (a preview of world 2): dark rock, blue-green glow-worms with silk threads, rock teeth in two parallax layers
function drawCaveBackdrop(cam) {
  const cp = caveFor(G.def);
  ctx.fillStyle = vgrad(0, H, ...cp.bg); ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 80; i++) {
    const span = W + 100, x = ((hash(i * 3.7) * span * 3 - cam.x * 0.15) % span + span) % span - 50, y = 12 + hash(i * 5.3) * 210 - cam.y * 0.1;
    const a = 0.45 + 0.4 * Math.sin(T * (1 + hash(i) * 2) + i);
    if (i % 3 === 0) { ctx.strokeStyle = `rgba(180,240,255,${a * 0.3})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x, y); ctx.stroke(); }
    glow(x, y, 8, cp.glow, a * 0.7); circle(x, y, 1.7, `rgba(255,255,255,${a})`);
  }
  for (const [f, col, n, len] of [[0.25, cp.teeth[0], 9, 120], [0.45, cp.teeth[1], 7, 170]]) {
    const span = W + 300; ctx.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const x = ((hash(i * 7.1 + f) * span - cam.x * f) % span + span) % span - 150, w = 40 + hash(i * 2.3 + f) * 70, l = len * (0.5 + hash(i * 4.9 + f)), y0 = -10 - cam.y * f * 0.3;
      ctx.beginPath(); ctx.moveTo(x - w / 2, y0); ctx.quadraticCurveTo(x - w * 0.15, y0 + l * 0.6, x, y0 + l); ctx.quadraticCurveTo(x + w * 0.15, y0 + l * 0.6, x + w / 2, y0); ctx.closePath(); ctx.fill();
      const x2 = x + 90, y1 = H + 40 - cam.y * f * 0.3, l2 = l * 0.8;
      ctx.beginPath(); ctx.moveTo(x2 - w / 2, y1); ctx.quadraticCurveTo(x2 - w * 0.15, y1 - l2 * 0.6, x2, y1 - l2); ctx.quadraticCurveTo(x2 + w * 0.15, y1 - l2 * 0.6, x2 + w / 2, y1); ctx.closePath(); ctx.fill();
    }
  }
}
function cloud(x, y, s, col = 'rgba(255,255,255,.88)') {
  ctx.fillStyle = col;
  for (const [dx, dy, r] of [[0, 0, 26], [28, -10, 30], [58, 0, 24], [30, 8, 26]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill(); }
}

// =====================================================================
// Tiles
// =====================================================================
// Each tile kind is drawn once per look (open sides, depth, variant) into a small canvas and stamped every frame.
const TPAD = 12; // sprite margin: grass blades and outlines reach past the cell
const INK = '#2b1a0c';
let tileCache = {}, tileK = 0;
const tileScale = () => Math.min(3, SC * DPR); // the sprite scale; the camera snaps to its pixel grid (tileK is only set once a sprite was drawn)
function tileSprite(key, paint) {
  const k = tileScale();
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
// Fortress ground: warm dark stone with a snow cap in front of the cold blue-grey castle wall (the old grey stone had the same hue and
// brightness as the wall, so platforms melted into the backdrop). Every solid tile casts a soft shadow onto the wall (drawTileShadow).
const FORT_GROUND = { stone: ['#9c8569', '#85705a', '#6e5d4b', '#5a4c3e'], cap: ['#ffffff', '#e2efff', '#a9c6e6'], blade: '#e8f3ff', shadow: { dx: 9, dy: 12, a: 0.34, col: '8,12,32' } };
const tileLook = L => L.theme === 'cave' ? (CAVES[G.def.id] ? 'cave:' + G.def.id : 'cave') : L.theme === 'fort' ? 'fort' : LOOKS[G.def.id] ? G.def.id : ''; // the key of the ground palette for the current area
function paintGround(open, depth, v, look = '', snowy = false, fossil = 0, sl = '') { // sl: the slope at the top of this column ('/' or '\\'), depth = tiles below it // look: '' jungle, 'cave' or 'cave:<level id>' (CAVES), 'fort', or a level id with its own palette (js/looks.js)
  const cave = look.startsWith('cave'), cp = CAVES[look.slice(5)] || CAVES.default, fort = look === 'fort', pal = (LOOKS[look] || LOOKS.default).ground;
  const T_ = TILE, R = 12, up = open & 1, rt = open & 2, dn = open & 4, lf = open & 8;
  const shape = () => { // rounded only where two open sides meet
    const r = (a, b) => (a && b ? R : 0);
    const tl = r(up, lf), tr = r(up, rt), br = r(dn, rt), bl = r(dn, lf);
    ctx.beginPath(); ctx.moveTo(tl, 0); ctx.lineTo(T_ - tr, 0); ctx.arcTo(T_, 0, T_, tr, tr); ctx.lineTo(T_, T_ - br); ctx.arcTo(T_, T_, T_ - br, T_, br);
    ctx.lineTo(bl, T_); ctx.arcTo(0, T_, 0, T_ - bl, bl); ctx.lineTo(0, tl); ctx.arcTo(0, 0, tl, 0, tl); ctx.closePath();
  };
  const bands = cave ? cp.rock : fort ? FORT_GROUND.stone : pal.dirt, base = bands[Math.min(3, depth)];
  ctx.save(); shape();
  // closed sides bleed 1 px so neighbours join without seams; each tile fades into the band below it, and under a slope the bands
  // run parallel to the slope (bandFill), so they flow instead of stacking up as 48 px blocks under hills and steps
  ctx.clip(); ctx.fillStyle = sl ? bandFill(bands, sl, depth) : vgrad(0, T_, base, bands[Math.min(3, depth + 1)]); ctx.fillRect(lf ? 0 : -1, up ? 0 : -1, T_ + (lf ? 0 : 1) + (rt ? 0 : 1), T_ + (up ? 0 : 1) + (dn ? 0 : 1));
  const rnd = rng(v * 977 + open * 31 + depth * 7);
  for (let i = 0; i < 4; i++) { const x = 6 + rnd() * 36, y = 8 + rnd() * 34, rx = 3 + rnd() * 4; ell(x, y, rx, rx * 0.7, 0, shade(base, 0.82)); ell(x - 1, y - 1, rx * 0.5, rx * 0.3, 0, shade(base, 1.18)); }
  for (let i = 0; i < 6; i++) circle(rnd() * 48, rnd() * 48, 1.2, shade(base, 0.7));
  if (fort) { ctx.fillStyle = shade(base, 0.78); for (const [y, off] of [[15, 0], [31, 24]]) { ctx.fillRect(-1, y, T_ + 2, 2.5); for (let x = off - 24; x < T_; x += 48) ctx.fillRect(x + 23, y - 16, 2.5, 16); } } // stone bricks
  if (rnd() < 0.25 && depth > 1) { ctx.strokeStyle = shade(base, 0.75); ctx.lineWidth = 2; ctx.beginPath(); const x = 10 + rnd() * 28; ctx.moveTo(x, 10); ctx.quadraticCurveTo(x + 8, 24, x - 2, 40); ctx.stroke(); } // root
  if (fossil) paintFossil(fossil, base, cave ? cp.glow : null); // a fossil, bone or amber in the dirt (js/props.js)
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
    ctx.closePath(); ctx.fillStyle = cave ? vgrad(-2, 16, ...cp.moss) : fort ? vgrad(-2, 16, ...FORT_GROUND.cap) : vgrad(-2, 16, ...pal.grass); ctx.fill(); // grass, moss in the cave, frosted moss on the fortress
    if (snowy) { ctx.save(); ctx.clip(); ctx.fillStyle = vgrad(-3, 13, 'rgba(255,255,255,.95)', 'rgba(235,245,255,.0)'); ctx.fillRect(gx0 - 2, -4, gx1 - gx0 + 4, 20); ctx.restore(); } // Frostzahn's cold: a dusting of snow on the grass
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
      ctx.fillStyle = cave ? cp.blade : fort ? FORT_GROUND.blade : pal.blade; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
    }
    if (pal.flowers && !cave && !fort) for (let i = 0; i < 2; i++) { // a meadow: flowers in the grass
      const fx = 6 + hash(v * 4.3 + i * 7.1) * 36, fy = -9 - hash(v * 2.7 + i) * 4, col = pal.flowers[(v + i * 2) % pal.flowers.length];
      if (hash(v * 9.1 + i * 3.3 + open) < 0.55) continue; circle(fx, fy, 4.4, INK); circle(fx, fy, 3.2, col); circle(fx, fy, 1.2, '#ffd34d');
    }
  }
}
// '/' and '\\': a 45° wedge of ground with a grass band along the diagonal. open: bit 2 right, 4 down, 8 left (the vertical side and the bottom get an outline when nothing joins them)
function paintSlope(dir, open, v, look = '', snowy = false) {
  const T_ = TILE, cave = look.startsWith('cave'), cp = CAVES[look.slice(5)] || CAVES.default, fort = look === 'fort', pal = (LOOKS[look] || LOOKS.default).ground, up = dir === '/';
  const tri = () => { ctx.beginPath(); if (up) { ctx.moveTo(-1, T_ + 1); ctx.lineTo(T_ + 1, T_ + 1); ctx.lineTo(T_ + 1, -1); } else { ctx.moveTo(T_ + 1, T_ + 1); ctx.lineTo(-1, T_ + 1); ctx.lineTo(-1, -1); } ctx.closePath(); };
  const hy = x => up ? T_ - x : x; // diagonal height at x
  const bands = cave ? cp.rock : fort ? FORT_GROUND.stone : pal.dirt, base = bands[1];
  ctx.save(); tri(); ctx.clip(); ctx.fillStyle = bandFill(bands, dir, 0); ctx.fillRect(-1, -1, T_ + 2, T_ + 2); // bands parallel to the slope, joining the ground on both sides
  const rnd = rng(v * 811 + (up ? 5 : 9));
  for (let i = 0; i < 3; i++) { const x = 8 + rnd() * 32, y = 18 + rnd() * 26; if (y < hy(x) + 14) continue; const rx = 3 + rnd() * 4; ell(x, y, rx, rx * 0.7, 0, shade(base, 0.82)); ell(x - 1, y - 1, rx * 0.5, rx * 0.3, 0, shade(base, 1.18)); }
  if (fort) { ctx.fillStyle = shade(base, 0.78); ctx.fillRect(-1, 31, T_ + 2, 2.5); }
  // grass band along the diagonal (moss in the cave, frost on the fortress)
  const gc = cave ? cp.moss[1] : fort ? FORT_GROUND.cap[1] : pal.grass[1], gl = cave ? cp.moss[0] : fort ? FORT_GROUND.cap[0] : pal.grass[0];
  ctx.lineCap = 'butt'; ctx.strokeStyle = gc; ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(-8, hy(-8) + 3); ctx.lineTo(T_ + 8, hy(T_ + 8) + 3); ctx.stroke();
  ctx.strokeStyle = gl; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-8, hy(-8) - 1); ctx.lineTo(T_ + 8, hy(T_ + 8) - 1); ctx.stroke();
  if (snowy) { ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-8, hy(-8) - 3); ctx.lineTo(T_ + 8, hy(T_ + 8) - 3); ctx.stroke(); }
  for (let x = 4; x < T_; x += 8) { ctx.strokeStyle = shade(gc, 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, hy(x) + 9 + (hash(x + v) * 5 | 0)); ctx.lineTo(x + 2, hy(x) + 14 + (hash(x + v) * 5 | 0)); ctx.stroke(); } // grass roots
  ctx.restore();
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-2, hy(-2)); ctx.lineTo(T_ + 2, hy(T_ + 2)); ctx.stroke(); // the slope's outline
  const side = up ? 2 : 8, sx = up ? T_ : 0;
  ctx.lineWidth = 6; ctx.save(); tri(); ctx.clip();
  if (open & side) { ctx.beginPath(); ctx.moveTo(sx, -2); ctx.lineTo(sx, T_ + 2); ctx.stroke(); }
  if (open & 4) { ctx.beginPath(); ctx.moveTo(-2, T_); ctx.lineTo(T_ + 2, T_); ctx.stroke(); }
  ctx.restore();
  for (let i = 0; i < 4; i++) { // blades along the edge, standing straight up
    const x = 6 + i * 11 + hash(v * 3 + i * 1.9) * 6, hgt = 5 + hash(v + i * 9.3) * 5, y = hy(x);
    ctx.beginPath(); ctx.moveTo(x - 2.5, y + 1); ctx.quadraticCurveTo(x, y - hgt * 0.4, x + 1, y - hgt); ctx.quadraticCurveTo(x + 1, y - hgt * 0.3, x + 2.5, y + 1); ctx.closePath();
    ctx.fillStyle = cave ? cp.blade : fort ? FORT_GROUND.blade : pal.blade; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
  }
  ctx.restore();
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
// K: giant kauri trunk: warm grey-brown bark in flaky plates with dark fissures; an open top gets a leafy crown cap
function paintTrunk(open, v, tx) {
  const lf = open & 8, rt = open & 2, up = open & 1;
  ctx.save(); ctx.beginPath(); ctx.rect(lf ? 0 : -1, up ? 4 : -1, TILE + (lf ? 0 : 1) + (rt ? 0 : 1), TILE + (up ? -4 : 1) + 1); ctx.clip();
  ctx.fillStyle = hgrad(lf ? 0 : -1, rt ? TILE : TILE + 1, lf ? '#7a5c40' : '#9a7a58', '#a8875f', rt ? '#6a4e36' : '#94744f'); ctx.fillRect(-1, -1, TILE + 2, TILE + 2);
  const rnd = rng(v * 131 + tx * 17);
  for (let i = 0; i < 3; i++) { // bark plates with a light upper edge
    const x = 4 + rnd() * 30, y = rnd() * 36, w = 12 + rnd() * 10, h = 10 + rnd() * 8;
    rr(x, y, w, h, 5); ctx.fillStyle = 'rgba(70,48,28,.22)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,235,200,.28)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 3, y + 1); ctx.lineTo(x + w - 3, y + 1); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(45,28,14,.55)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; // fissures run along the trunk (matched at tile edges)
  for (const x of [10 + (tx % 3) * 3, 26 + (tx % 2) * 4, 40 - (tx % 3) * 2]) { ctx.beginPath(); ctx.moveTo(x, -1); ctx.bezierCurveTo(x + 4, 14, x - 4, 32, x, TILE + 1); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  if (lf) { ctx.beginPath(); ctx.moveTo(0, up ? 4 : -1); ctx.lineTo(0, TILE + 1); ctx.stroke(); }
  if (rt) { ctx.beginPath(); ctx.moveTo(TILE, up ? 4 : -1); ctx.lineTo(TILE, TILE + 1); ctx.stroke(); }
  if (up) { // leafy cap: a row of round leaf clumps that bulges over the top edge
    const blobs = [[4, 4, 10], [16, 0, 12], [30, 2, 11], [43, 4, 10]];
    for (const [x, y, r] of blobs) { ctx.beginPath(); ctx.arc(x, y, r + 2.5, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill(); }
    for (const [x, y, r] of blobs) circle(x, y, r, '#3f9e48');
    for (const [x, y, r] of blobs) circle(x - r * 0.25, y - r * 0.3, r * 0.5, '#5fc35a');
  }
}
// D: the fortress gate, an iron portcullis: four heavy bars, thin dark cross straps behind them (bright rungs between two rails read
// as a ladder, and a kid locked in the arena would try to climb it), rivets where they cross, iron spikes at the bottom
function paintGate(open) {
  ctx.fillStyle = 'rgba(12,16,28,.5)'; ctx.fillRect(2, 0, TILE - 4, TILE);
  for (const y of [14, 38]) { ctx.fillStyle = INK; ctx.fillRect(1, y - 2.5, TILE - 2, 5); ctx.fillStyle = '#3c4352'; ctx.fillRect(1, y - 1.2, TILE - 2, 2.4); } // straps, behind the bars
  for (const x of [7, 18, 30, 41]) {
    ctx.fillStyle = INK; ctx.fillRect(x - 5, -1, 10, TILE + 2);
    ctx.fillStyle = hgrad(x - 3.5, x + 3.5, '#9aa4b6', '#5c6577', '#3e4554'); ctx.fillRect(x - 3.5, -1, 7, TILE + 2);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - 2.5, -1, 1.4, TILE + 2);
    for (const y of [14, 38]) { circle(x, y, 2.6, INK); circle(x, y, 1.6, '#b8c0ce'); }
  }
  if (open & 1) { for (const x of [7, 18, 30, 41]) ell(x, 1, 4.5, 2, 0, 'rgba(225,240,255,.85)'); } // frost on top
  if (open & 4) for (const x of [7, 18, 30, 41]) { ctx.beginPath(); ctx.moveTo(x - 5, TILE - 2); ctx.lineTo(x, TILE + 10); ctx.lineTo(x + 5, TILE - 2); ctx.closePath(); ctx.fillStyle = hgrad(x - 5, x + 5, '#a7b0c0', '#5c6577'); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); }
}
function gateOffset(L, tx, ty) { const g = L.gates.find(q => q.tx === tx && q.ty === ty); return g && g.anim ? g.anim * TILE * 2.5 : 0; } // a closing gate slides down from above
// The dirt bands below a slope run parallel to it. A tile k rows under a slope tile (k = 0: the slope itself) spans band k-1 at its
// upper corner to band k+1 at its lower corner; this matches the flat ground on both sides of the slope exactly.
function bandFill(bands, sl, k) {
  const b = i => bands[clamp(i, 0, 3)], g = sl === '/' ? ctx.createLinearGradient(0, 0, TILE, TILE) : ctx.createLinearGradient(TILE, 0, 0, TILE);
  g.addColorStop(0, b(k - 1)); g.addColorStop(0.5, b(k)); g.addColorStop(1, b(k + 1)); return g;
}
function slopeAbove(L, tx, ty) { // the slope at the top of this ground column within 3 rows, or ''
  let k = 1; while (k <= 3 && tileAt(L, tx, ty - k) === '#') k++;
  return k <= 3 && SLOPE[tileAt(L, tx, ty - k)] ? tileAt(L, tx, ty - k) : '';
}
function groundDepth(L, tx, ty) { let d = 0; while (d < 3 && (tileAt(L, tx, ty - d - 1) === '#' || isSlope(L, tx, ty - d - 1))) d++; return d; }
function drawTileShadow(L, cam, tx0, tx1, ty0, ty1) { // the fortress: solid tiles cast one soft shadow onto the wall behind them
  const sh = FORT_GROUND.shadow; ctx.beginPath();
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (isSolid(L, tx, ty) || tileAt(L, tx, ty) === '=') ctx.rect(tx * TILE - cam.x + sh.dx, ty * TILE - cam.y + sh.dy, TILE, TILE);
  ctx.fillStyle = `rgba(${sh.col},${sh.a})`; ctx.fill(); // one path: overlapping rects are filled once
}
function drawTiles(L, cam) {
  const S = TILE + TPAD * 2, tx0 = Math.max(0, Math.floor(cam.x / TILE) - 1), tx1 = Math.min(L.w - 1, Math.ceil((cam.x + W) / TILE));
  const ty0 = Math.max(0, Math.floor(cam.y / TILE) - 1), ty1 = Math.min(L.h - 1, Math.ceil((cam.y + H) / TILE));
  if (L.theme === 'fort') drawTileShadow(L, cam, tx0, tx1, ty0, ty1);
  const snowy = L.theme !== 'cave' && L.theme !== 'fort' && frostAmount(G.def) >= 0.3; // the grass is dusted with snow until the island thaws
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const c = L.grid[ty][tx]; if (c === ' ' || c === 'Y') continue; // Y: hidden until bumped
    if (c === 'X') { drawSwitchBlock(L.sw, tx * TILE - cam.x, ty * TILE - cam.y + bumpOffset(L, tx, ty)); continue; }
    if (c === 'N' || c === 'n') { drawSwitchTile(c, L.sw, tx * TILE - cam.x, ty * TILE - cam.y); continue; }
    const ground = k => k === '#' || k === 'W'; // a walk-through wall joins the ground around it
    const same = (dx, dy) => {
      const n = tileAt(L, tx + dx, ty + dy);
      if (SLOPE[n] && ground(c)) return dy === -1 || (n === '/' ? dx === -1 : dx === 1); // a slope joins the ground above it and on its tall side
      if (SLOPE[c]) return (dy === 1 && ground(n)) || (dy === 0 && dx === (c === '/' ? 1 : -1) && ground(n)); // a slope joins the ground under it and at its tall side
      return c === '=' ? n === '=' : ground(c) ? ground(n) : n === c;
    };
    const open = (same(0, -1) ? 0 : 1) | (same(1, 0) ? 0 : 2) | (same(0, 1) ? 0 : 4) | (same(-1, 0) ? 0 : 8);
    const v = ((tx * 7 + ty * 13) % 5 + 5) % 5;
    let spr;
    if (c === '#' || c === 'W') { const d = groundDepth(L, tx, ty), look = tileLook(L), fx = c === '#' ? fossilAt(tx, ty, d, look) : 0, sl = slopeAbove(L, tx, ty); spr = tileSprite(`g${look}${snowy ? 'f' : ''}${open}.${d}.${v}${fx ? 'x' + fx : ''}${sl ? (sl === '/' ? 'u' : 'n') : ''}`, () => paintGround(open, d, v, look, snowy, fx, sl)); }
    else if (SLOPE[c]) { const look = tileLook(L); spr = tileSprite(`sl${c}${look}${snowy ? 'f' : ''}${open & 14}.${v % 3}`, () => paintSlope(c, open, v, look, snowy)); }
    else if (c === 'K') spr = tileSprite(`t${open}.${v}`, () => paintTrunk(open, v, tx));
    else if (c === 'D') spr = tileSprite(`d${open & 4}`, () => paintGate(open));
    else if (c === 'S') spr = tileSprite(`s${open & 1}.${v % 3}`, () => paintStone(open, v));
    else if (c === '=') spr = tileSprite(`b${open & 10}.${v % 2}`, () => paintBridge(open, v));
    else if (c === 'I') spr = tileSprite(`i${v % 3}`, () => paintIce(v));
    else if (BLOCKS[c]) spr = tileSprite(`k${c}`, () => paintBlock(c, v));
    const by = BLOCKS[c] ? bumpOffset(L, tx, ty) : c === 'D' ? -gateOffset(L, tx, ty) : 0;
    if (spr) { const fa = c === 'W' ? fakeWallAlpha(L, tx, ty) : 1; if (fa < 1) ctx.globalAlpha = fa; ctx.drawImage(spr, tx * TILE - cam.x - TPAD + collapseShake(tx), ty * TILE - cam.y - TPAD + by, S, S); ctx.globalAlpha = 1; }
    if (c === 'A' || c === 'E' || c === 'F') { // a live shimmer says "hit me"
      const x = tx * TILE - cam.x + 24, y = ty * TILE - cam.y + 24 + by, ph = T * 2.4 + tx * 0.9;
      glow(x, y, 30, c === 'A' ? '255,200,90' : c === 'E' ? '255,150,60' : '255,90,50', 0.22 + 0.12 * Math.sin(ph));
      const tw = (ph % 3.2); if (tw < 0.5) { ctx.save(); ctx.globalAlpha = Math.sin(tw / 0.5 * Math.PI); drawStar(x + 8, y - 9, 5, '#fff'); ctx.restore(); }
    }
  }
}

// Pits read as deep: every gap open to the bottom of the level fades from its lower lip into the dark, so a fall never looks like
// a walkable dip in the backdrop (the fern bed and hills of the parallax layers used to show through as a floor).
const PIT = { fade: 2.2, dark: 0.92 }; // fade: tiles from the lip to full dark; dark: alpha at the bottom
function pitRgb(L) {
  const cave = L.theme === 'cave', hex = cave ? caveFor(G.def).bg[2] : L.theme === 'fort' ? '#1a2438' : (lookFor(G.def).ground.dirt || JUNGLE_GROUND.dirt)[3];
  const n = parseInt(hex.slice(1), 16), k = cave ? 0.6 : 0.38;
  return `${(n >> 16) * k | 0},${(n >> 8 & 255) * k | 0},${(n & 255) * k | 0}`;
}
function floorTop(L, tx) { // the top row of the solid stack that stands on the bottom of the level, or -1 over a pit
  let ty = L.h - 1; if (!isSolid(L, tx, ty)) return -1;
  while (ty > 0 && isSolid(L, tx, ty - 1)) ty--;
  return ty;
}
function drawPits(L, cam) {
  const tx1 = Math.min(L.w - 1, Math.floor((cam.x + W) / TILE)), rgb = pitRgb(L);
  for (let tx = Math.max(0, Math.floor(cam.x / TILE)); tx <= tx1; tx++) {
    if (floorTop(L, tx) >= 0) continue;
    let a = tx, b = tx; while (a > 0 && floorTop(L, a - 1) < 0) a--; while (b < L.w - 1 && floorTop(L, b + 1) < 0) b++;
    const lip = Math.max(a > 0 ? floorTop(L, a - 1) : -1, b < L.w - 1 ? floorTop(L, b + 1) : -1); // the lower of the two lips
    const y0 = (lip >= 0 ? lip : L.h - PIT.fade) * TILE - cam.y;
    if (y0 < H) {
      const g = ctx.createLinearGradient(0, y0, 0, y0 + PIT.fade * TILE); g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.55, `rgba(${rgb},${PIT.dark * 0.6})`); g.addColorStop(1, `rgba(${rgb},${PIT.dark})`);
      ctx.fillStyle = g; ctx.fillRect(a * TILE - cam.x, y0, (b - a + 1) * TILE, H - y0 + 2);
    }
    tx = b;
  }
}

// =====================================================================
// Decoration, checkpoints, goal, amber
// =====================================================================
function drawDecor(L, cam) {
  const pl = lookFor(G.def).plant;
  for (const d of L.decor) {
    const x = d.x - cam.x, y = d.y - cam.y; if (x < -200 || x > W + 200) continue;
    ctx.lineJoin = 'round';
    ctx.save(); if (d.shake) { ctx.translate(x, y); ctx.rotate(Math.sin(T * 40) * 0.05 * d.shake); ctx.translate(-x, -y); } // a roar rattles plants
    if (d.kind === 'bush') {
      const blobs = [[-26, -12, 18], [0, -22, 24], [24, -12, 18], [10, -8, 16], [-12, -6, 16]];
      for (const [dx, dy, r] of blobs) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r + 2.5, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill(); }
      for (const [dx, dy, r] of blobs) circle(x + dx, y + dy, r, pl.bush[0]);
      for (const [dx, dy, r] of blobs) circle(x + dx - r * 0.25, y + dy - r * 0.3, r * 0.55, pl.bush[1]);
      circle(x - 4, y - 30, 3, pl.berry); circle(x + 18, y - 20, 3, pl.berry);
    } else if (d.kind === 'fern') {
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.45 + Math.sin(T * 1.6 + d.seed + i) * 0.04, len = 34 + (i % 2) * 8;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -9, len, 4); ctx.quadraticCurveTo(len * 0.5, 4, 0, 0);
        ctx.fillStyle = i % 2 ? pl.fern[0] : pl.fern[1]; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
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
        ctx.fillStyle = i % 2 ? pl.leaf[0] : pl.leaf[1]; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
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
    if (sg.who) { drawHelper(sg, x, y, on); continue; }
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 54); ctx.stroke(); ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 6; ctx.stroke();
    if (on) glow(x, y - 74, 50, '255,230,140', 0.45);
    rr(x - 28, y - 94 + b, 56, 42, 8); ctx.fillStyle = vgrad(y - 94, y - 52, '#e8b070', '#b97a3c'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    otxt('?', x, y - 72 + b, 30, on ? '#fff3c0' : '#ffe08a', INK, 5);
    ell(x, y + 1, 14, 3.5, 0, 'rgba(0,0,0,.22)');
  }
}
const HELPER_NAMES = { tua: 'Opa Tua', kiwi: 'Kiwi' };
function drawHelper(sg, x, y, on) { // a helper animal that talks like a signpost; a speech bubble says "come closer"
  const face = G.p.x < sg.x ? -1 : 1; // looks at Rex
  if (on) glow(x, y - 30, 60, '255,230,140', 0.4);
  ell(x, y + 1, 30, 4, 0, 'rgba(0,0,0,.22)');
  if (sg.who === 'tua') drawTuatara(x, y, 1, face < 0, on);
  else { ctx.save(); ctx.translate(x, y); ctx.scale(1.35, 1.35); drawKiwi(0, 0, 1, on ? T * 8 : 0, face < 0); ctx.restore(); }
  if (!on) { const bx = x + 18, by = y - 74 + Math.sin(T * 3) * 3; ctx.save(); rr(bx - 18, by - 14, 36, 26, 12); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.beginPath(); ctx.moveTo(bx - 8, by + 11); ctx.lineTo(bx - 14, by + 20); ctx.lineTo(bx - 1, by + 11); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke(); for (const d of [-8, 0, 8]) circle(bx + d, by - 1, 2.6, INK); ctx.restore(); }
}
// Opa Tua: an old tuatara with a spiny crest, round glasses and a walking stick
function drawTuatara(x, y, s, flip, talk) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -s : s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const body = vgrad(-44, 0, '#9aa86a', '#6f7f4a', '#55633a'), jaw = talk ? Math.max(0, Math.sin(T * 10)) * 4 : 0;
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(30, -2); ctx.lineTo(42, -58); ctx.stroke(); ctx.strokeStyle = '#8a5a2c'; ctx.lineWidth = 2.4; ctx.stroke(); // stick
  ctx.beginPath(); ctx.moveTo(-14, -12); ctx.bezierCurveTo(-40, -10, -56, -4, -66, 0); ctx.bezierCurveTo(-50, 2, -30, 0, -10, -2); ctx.closePath(); ctx.fillStyle = body; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke(); // tail
  for (const lx of [-16, 14]) { ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(lx, -12); ctx.lineTo(lx + 4, -1); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = '#6f7f4a'; ctx.stroke(); }
  ell(0, -18, 26, 14, -0.08, INK); ell(0, -18, 23.5, 11.5, -0.08, body); // body
  ctx.fillStyle = '#e8d8a0'; for (const [sx, sy] of [[-10, -12], [2, -10], [-4, -20], [10, -16]]) circle(sx, sy, 1.6, ctx.fillStyle); // pale spots
  ctx.beginPath(); ctx.moveTo(16, -28); ctx.quadraticCurveTo(28, -42, 42, -36); ctx.quadraticCurveTo(52, -30, 48, -22); ctx.lineTo(24, -16); ctx.closePath(); ctx.fillStyle = body; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke(); // head
  ctx.beginPath(); ctx.moveTo(48, -22 + jaw * 0.3); ctx.quadraticCurveTo(40, -16 + jaw, 24, -16); ctx.stroke(); // mouth
  ctx.fillStyle = '#f2ecd8'; for (let i = 0; i < 9; i++) { const px = -18 + i * 5.4, py = -31 - Math.sin(i / 8 * Math.PI) * 4 + (i > 6 ? -6 : 0); ctx.beginPath(); ctx.moveTo(px - 2.4, py + 3); ctx.lineTo(px, py - 6); ctx.lineTo(px + 2.4, py + 3); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke(); } // spiny crest
  circle(36, -32, 5.5, '#fff'); circle(37, -32, 3, '#2b1a0c'); circle(36, -33.5, 1, '#fff'); // eye
  ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(36, -32, 7.5, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(43, -32); ctx.lineTo(49, -30); ctx.stroke(); // glasses
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(30, -41); ctx.quadraticCurveTo(36, -44, 42, -41); ctx.stroke(); // white eyebrow
  ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(18, -18); ctx.lineTo(31, -30); ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#6f7f4a'; ctx.stroke(); // arm on the stick
  ctx.restore();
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
// The hint is a wooden speech bubble above the sign (or helper) that talks, never over the ground in front of Rex: that is where
// the move it explains happens. It stays below the HUD and on screen; its tail points at the sign.
const SIGNBUBBLE = { w: 460, gap: 24, top: 64, signTop: 100, helperTop: 84 };
function signBubble(sg, cam) { // screen box of the hint bubble: { x, y, w, h, sx (sign x), anchor (top of the sign), fs, lh, lines }
  const { fs, lines } = signLines(sg.text), lh = Math.round(fs * 1.27), bw = SIGNBUBBLE.w, bh = 30 + lines.length * lh;
  const sx = sg.x - cam.x, anchor = sg.y - cam.y - (sg.who ? SIGNBUBBLE.helperTop : SIGNBUBBLE.signTop);
  return { x: clamp(sx - bw / 2, 12, W - bw - 12), y: clamp(anchor - SIGNBUBBLE.gap - bh, SIGNBUBBLE.top, H - bh - 14), w: bw, h: bh, sx, anchor, fs, lh, lines };
}
function drawSignHint(cam) {
  const sg = G.sign; if (!sg || G.done || menu || G.fallT > 0 || G.warp) return;
  const { x, y, w: bw, h: bh, sx, anchor, fs, lh, lines } = signBubble(sg, cam);
  if (anchor - (y + bh) > 6) { // the tail
    const tx = clamp(sx, x + 34, x + bw - 34);
    ctx.beginPath(); ctx.moveTo(tx - 16, y + bh - 6); ctx.lineTo(sx, anchor - 2); ctx.lineTo(tx + 16, y + bh - 6); ctx.closePath();
    ctx.fillStyle = '#6a4325'; ctx.fill(); ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2b1a0c'; ctx.stroke();
  }
  woodFrame(x, y, bw, bh, 18);
  lines.forEach((l, i) => txt(l, x + bw / 2, y + 15 + lh / 2 + i * lh + 1, fs, '#3b2410'));
  if (sg.who) { const name = HELPER_NAMES[sg.who]; setFont(18); const tw = ctx.measureText(name).width + 24; rr(x + 16, y - 16, tw, 28, 14); ctx.fillStyle = '#7a4a20'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); txt(name, x + 16 + tw / 2, y - 1, 18, '#fff3c0'); }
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
// Checkpoint: a flag on a stone cairn. Not reached: the rust flag hangs at half-mast and droops. Reached (c.at = G.t): it runs up the
// pole with an overshoot, turns green with a golden Rex footprint and the knob glows, so a saved spot reads from far away.
const CPFLAG = { pole: 132, low: 66, rise: 0.7, off: '#c4683f', on: '#2fae5a' }; // pole height, flag top when not reached (px above the feet), s to run up, cloth colours
function drawFootprint(x, y, s, col) { // a three-toed dino track: a heel and three long toes
  ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = 3 * s;
  ctx.beginPath(); for (const [dx, dy] of [[-4.5, -4.5], [0, -6.5], [4.5, -4.5]]) { ctx.moveTo(x, y + 2 * s); ctx.lineTo(x + dx * s, y + dy * s); } ctx.stroke();
  circle(x, y + 2.5 * s, 2.6 * s, col);
}
function drawCheckpoints(L, cam) {
  for (const c of L.cps) {
    const x = c.x - cam.x, y = c.y - cam.y; if (x < -100 || x > W + 100) continue;
    const u = c.on ? clamp((G.t - (c.at ?? -9)) / CPFLAG.rise, 0, 1) : 0, e = c.on ? 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2) : 0; // ease out with a small overshoot
    const top = y - CPFLAG.low - (CPFLAG.pole - 4 - CPFLAG.low) * e;
    ell(x, y + 1, 26, 5, 0, 'rgba(0,0,0,.25)');
    if (c.on) glow(x, y - CPFLAG.pole, 46 + 6 * Math.sin(T * 4), '255,220,120', 0.55);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x, y - 16); ctx.lineTo(x, y - CPFLAG.pole); ctx.stroke();
    ctx.strokeStyle = '#b07a44'; ctx.lineWidth = 5; ctx.stroke();
    circle(x, y - CPFLAG.pole - 2, 8, INK); circle(x, y - CPFLAG.pole - 2, 5.8, c.on ? '#ffd34d' : '#bfb6a4');
    if (c.on) circle(x - 2, y - CPFLAG.pole - 4, 1.8, '#fff8d8');
    // the cairn: three stacked stones hold the pole
    ctx.lineWidth = 2.5; ctx.strokeStyle = INK;
    for (const [dx, dy, rx, ry, col] of [[0, -7, 22, 8, '#a59d8e'], [-3, -17, 14, 6.5, '#bdb5a5'], [2, -24, 8, 4.5, '#cfc8b8']]) {
      ctx.beginPath(); ctx.ellipse(x + dx, y + dy, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.stroke();
      ell(x + dx - rx * 0.35, y + dy - ry * 0.35, rx * 0.35, ry * 0.3, 0, 'rgba(255,255,255,.35)');
    }
    // the flag: droops at half-mast, flies straight out at the top
    const fly = c.on ? 1 : 0.35, wave = Math.sin(T * 5 + c.x) * (c.on ? 5 : 1.5), len = 54 * (0.7 + 0.3 * fly), droop = (1 - fly) * 26, fh = 34;
    ctx.beginPath(); ctx.moveTo(x + 3, top);
    ctx.quadraticCurveTo(x + len * 0.5, top + 4 + wave + droop * 0.4, x + len, top + fh * 0.5 + wave + droop);
    ctx.quadraticCurveTo(x + len * 0.5, top + fh - wave + droop * 0.6, x + 3, top + fh); ctx.closePath();
    ctx.fillStyle = c.on ? CPFLAG.on : CPFLAG.off; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.save(); ctx.translate(x + len * 0.42, top + fh * 0.5 + wave * 0.5 + droop * 0.45); ctx.rotate(Math.PI / 2 + (1 - fly) * 0.5);
    drawFootprint(0, 0, 1.6, c.on ? '#ffd34d' : 'rgba(255,240,220,.8)'); ctx.restore();
  }
}
function drawGoal(L, cam) {
  if (!L.goal) return;
  const x = L.goal.x - cam.x, y = L.goal.y - cam.y; if (x < -200 || x > W + 200) return;
  ctx.lineCap = 'round';
  for (const dx of [-62, 62]) { ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.lineTo(x + dx, y - 170); ctx.stroke(); ctx.strokeStyle = '#a8703c'; ctx.lineWidth = 10; ctx.stroke(); circle(x + dx, y - 176, 9, '#ffd34d'); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(x + dx, y - 176, 9, 0, 7); ctx.stroke(); }
  rr(x - 74, y - 168, 148, 40, 10); ctx.fillStyle = vgrad(y - 168, y - 128, '#e8b070', '#b97a3c'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  otxt('ZIEL', x, y - 147, 26, '#fff3c0', INK, 5);
  // the goal bar slides up and down between the posts: touch it for bonus amber
  const by = (G.done && G.barY !== undefined ? G.barY : goalBarY(L.goal, G.t)) - cam.y, hit = G.done && G.bonus > 0;
  ctx.strokeStyle = INK; ctx.lineWidth = GOALBAR.thick; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 58, by); ctx.lineTo(x + 58, by); ctx.stroke();
  ctx.strokeStyle = hit ? '#ffe08a' : '#ff5a4a'; ctx.lineWidth = GOALBAR.thick - 6; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 50, by - 3); ctx.lineTo(x + 50, by - 3); ctx.stroke();
  for (const dx of [-58, 58]) { circle(x + dx, by, 9, INK); circle(x + dx, by, 6.5, '#ffd34d'); }
  if (hit) glow(x, by, 90, '255,220,120', 0.6);
}
// R: the secret exit, a shimmering violet-gold gate
function drawSecretExit(L, cam) {
  const g = L.exit2; if (!g) return;
  const x = g.x - cam.x, y = g.y - cam.y; if (x < -120 || x > W + 120) return;
  glow(x, y - 50, 80, '200,140,255', 0.5 + 0.15 * Math.sin(T * 4));
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.lineTo(x - 30, y - 100); ctx.quadraticCurveTo(x, y - 128, x + 30, y - 100); ctx.lineTo(x + 30, y); ctx.stroke();
  ctx.strokeStyle = '#8a5cc0'; ctx.lineWidth = 9; ctx.stroke();
  ctx.fillStyle = 'rgba(190,140,255,.35)'; ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x - 26, y - 100); ctx.quadraticCurveTo(x, y - 122, x + 26, y - 100); ctx.lineTo(x + 26, y); ctx.fill();
  for (let i = 0; i < 4; i++) drawStar(x + Math.sin(T * 1.5 + i * 1.7) * 14, y - 24 - ((T * 28 + i * 24) % 80), 4 + i % 2 * 2, '#fff3b0');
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
// mid-tone ice blue with dark slate stripes: a near-white raptor vanished against the pale, frost-veiled hills of 1-2 and 1-4
const SNOW_RAPTOR = { col: '#a9c8e4', dark: '#34587c', fea: '#3aa6ee', belly: '#f4fbff' };
const FROST_PTERO = { dark: '#2f5a7a', mid: '#6fa8d0', light: '#cfeaff' };
// Eyes: every creature looks at Rex, blinks now and then, opens its eyes wide when he comes close, spins them when dizzy and shows crosses when knocked out
let EYE = { lx: 0, ly: 0, blink: false, wide: 0, dizzy: false, dead: false };
function eye(cx, cy, r, pr, col = '#fff') {
  const R = r * (1 + EYE.wide * 0.3);
  if (EYE.dead) { ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.3, r * 0.5); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - r * 0.8, cy - r * 0.8); ctx.lineTo(cx + r * 0.8, cy + r * 0.8); ctx.moveTo(cx + r * 0.8, cy - r * 0.8); ctx.lineTo(cx - r * 0.8, cy + r * 0.8); ctx.stroke(); return; }
  if (EYE.blink) { ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.4, r * 0.55); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - r, cy + r * 0.15); ctx.lineTo(cx + r, cy + r * 0.15); ctx.stroke(); return; }
  circle(cx, cy, R, col);
  if (EYE.dizzy) { ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.beginPath(); for (let a = 0; a < 9; a += 0.4) { const q = a / 9 * R * 0.85; ctx.lineTo(cx + Math.cos(a + T * 8) * q, cy + Math.sin(a + T * 8) * q); } ctx.stroke(); return; }
  const off = (R - pr) * 0.85, px = cx + EYE.lx * off, py = cy + EYE.ly * off, pw = pr * (1 - EYE.wide * 0.25);
  circle(px, py, pw, INK); if (pr >= 1.3) circle(px - pw * 0.3, py - pw * 0.35, pw * 0.32, '#fff');
}
function lookAt(e, np) { // aim the eyes (sprites are drawn facing right and mirrored when e.dir < 0); np 0..1 is the notice animation
  const p = G.p, dx = p.x - e.x, dy = (p.y - p.h * 0.5) - (e.y - e.h * 0.6), n = Math.hypot(dx, dy) || 1;
  EYE.lx = dx / n * (e.dir < 0 ? -1 : 1); EYE.ly = dy / n; EYE.blink = ((T * 0.8 + (e.ph || 0) * 0.37) % 3.7) < 0.13;
  EYE.dizzy = e.stun > 0 && !e.knocked; EYE.dead = !!e.knocked; EYE.wide = np < 1 ? Math.sin(np * Math.PI) : 0;
}
const NOTICERS = new Set(['weta', 'raptor', 'hog', 'beetle', 'spitter', 'weka', 'snail']); // they hop once when Rex first comes close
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
  eye(20, -16, 2.5, 1.3);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; // antennae
  for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(20, -19); ctx.quadraticCurveTo(34, -40 - k * 6, 30 + Math.sin(T * 3 + k) * 4, -52 - k * 4); ctx.stroke(); }
  ell(-10, -19, 6, 2.5, -0.2, 'rgba(255,255,255,.3)');
  ctx.restore();
}
// Weka: a brown, streaky, flightless rail with a strong beak and red eyes; carries stolen amber in its beak
function drawWeka(x, y, ph, flip, loot, run) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -1 : 1, 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const step = Math.sin(ph * (run ? 2.4 : 1.6)), bob = Math.abs(step) * 2;
  for (const [lx, k] of [[-4, 1], [6, -1]]) { const a = step * k * 0.5; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(lx, -16); ctx.lineTo(lx + Math.sin(a) * 10, -1); ctx.lineTo(lx + Math.sin(a) * 10 + 8, 0); ctx.stroke(); ctx.strokeStyle = '#c7908a'; ctx.lineWidth = 2.6; ctx.stroke(); }
  ctx.translate(0, -bob);
  ctx.beginPath(); ctx.moveTo(-16, -26); ctx.lineTo(-30, -40 + Math.sin(T * 9) * 3); ctx.lineTo(-20, -20); ctx.closePath(); ctx.fillStyle = '#6a4626'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke(); // flicking tail
  ell(-2, -24, 20, 13, -0.15, INK); ell(-2, -24, 17.5, 10.8, -0.15, vgrad(-36, -12, '#a87a48', '#7a5430')); // body
  ctx.strokeStyle = 'rgba(40,24,10,.6)'; ctx.lineWidth = 2; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-14 + i * 6, -30 + (i % 2) * 3); ctx.lineTo(-10 + i * 6, -22 + (i % 2) * 3); ctx.stroke(); } // streaks
  ell(-4, -26, 8, 5, -0.3, 'rgba(60,36,16,.45)'); // little wing
  ell(15, -36, 9, 8.5, 0, INK); ell(15, -36, 7.5, 7, 0, '#8a6038'); // head
  ctx.beginPath(); ctx.moveTo(20, -39); ctx.lineTo(36, -35); ctx.lineTo(21, -31); ctx.closePath(); ctx.fillStyle = '#c99a8a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); // strong beak
  eye(17, -38, 2.9, 1.3, '#d8302a'); // red eye
  if (loot) { glow(36, -33, 18, '255,190,80', 0.6); drawAmber(37, -33, 6.5); }
  ctx.restore();
}
// Giant snail (Powelliphanta): a soft grey-green body with eye stalks under a big amber spiral shell. Hidden: only the shell, rolling when it slides.
function drawShell(sz, spin) {
  ctx.save(); ctx.rotate(spin);
  ctx.beginPath(); ctx.arc(0, 0, sz, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, sz - 2.5, 0, Math.PI * 2); ctx.fillStyle = vgrad(-sz, sz, '#f3b562', '#c97a2c', '#8e4f1c'); ctx.fill();
  ctx.strokeStyle = 'rgba(70,35,10,.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); for (let a = 0; a < 11; a += 0.25) { const r = 2 + a * (sz - 6) / 11; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,200,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, sz - 6, -2.6, -1.4); ctx.stroke();
  ctx.restore();
}
function drawSnail(x, y, ph, flip, shell, spin, wig) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -1 : 1, 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (shell) { // just the shell: a sliding one rolls, one about to wake wiggles
    ctx.translate(wig ? Math.sin(T * 40) * 2 : 0, -SHELL.h / 2); drawShell(SHELL.h / 2 + 3, spin || 0);
    if (!spin && wig) { ell(8, 4, 8, 5, 0, '#9fb08a'); }
    ctx.restore(); return;
  }
  const st = Math.sin(ph * 2) * 1.5;
  ctx.beginPath(); ctx.moveTo(-26, -1); ctx.quadraticCurveTo(-4, -8 + st, 22, -6); ctx.quadraticCurveTo(30, -10, 30, -20); ctx.quadraticCurveTo(27, -22, 25, -14); ctx.quadraticCurveTo(14, 0, -26, 2); ctx.closePath();
  ctx.fillStyle = vgrad(-20, 2, '#b9c9a0', '#8da174'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  for (const [ex, ey, a] of [[27, -22, -0.1], [31, -20, 0.5]]) { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ex - 1, ey + 4); ctx.lineTo(ex + 4 + Math.sin(T * 3 + a) * 1.5, ey - 9); ctx.stroke(); const sx = ex + 4 + Math.sin(T * 3 + a) * 1.5; circle(sx, ey - 10, 3.6, INK); eye(sx, ey - 10, 2.5, 1.2); }
  ctx.translate(-4, -22 + st * 0.3); drawShell(17, 0.3);
  ctx.restore();
}
// Stachel-Igel: a brown hedgehog with a back full of quills
function drawHog(x, y, ph, flip, dizzy) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -1 : 1, 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const step = Math.sin(ph * 1.8), bob = Math.abs(step) * 1.6;
  for (const [lx, k] of [[-10, 1], [8, -1]]) { ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(lx, -9); ctx.lineTo(lx + step * k * 5, -1); ctx.stroke(); }
  ctx.translate(0, -bob);
  for (let i = 0; i < 9; i++) { // quills, a bit longer in the middle
    const a = Math.PI + 0.25 + i * 0.3, r = 17, l = 11 + Math.sin(i / 8 * Math.PI) * 6;
    const bx = -2 + Math.cos(a) * r, by = -15 + Math.sin(a) * 14, tx = bx + Math.cos(a) * l * (1 + (dizzy ? 0 : 0)), ty = by + Math.sin(a) * l;
    ctx.beginPath(); ctx.moveTo(bx - 3, by + 2); ctx.lineTo(tx, ty); ctx.lineTo(bx + 3.5, by - 1); ctx.closePath(); ctx.fillStyle = i % 2 ? '#5b3b22' : '#7a5230'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  }
  ell(-2, -15, 19, 13, 0, INK); ell(-2, -15, 16.5, 10.8, 0, vgrad(-26, -4, '#9a6a3c', '#6f4624'));
  ctx.beginPath(); ctx.moveTo(10, -22); ctx.quadraticCurveTo(26, -20, 31, -12); ctx.quadraticCurveTo(24, -6, 10, -8); ctx.closePath(); ctx.fillStyle = '#d9b48a'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke(); // snout
  circle(31, -12, 3, INK); eye(17, -17, 3.3, 1.7);
  ctx.restore();
}
// Schnappfarn: a stalk with a snapping head, grows out of a little hole; prog 0 (hidden) .. 1 (fully up)
function drawPlant(x, y, prog, ph, stunned) {
  ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ell(0, 1, 24, 7, 0, INK); ell(0, 1, 20.5, 5, 0, '#4a3220'); // the hole it grows from
  const h = 8 + 50 * prog;
  if (prog > 0.02) {
    ctx.save(); ctx.beginPath(); ctx.rect(-40, -80, 80, 80 + 2); ctx.clip();
    const sway = Math.sin(ph * 4) * 3 * prog;
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(sway, -h * 0.5, sway * 1.4, -h); ctx.stroke();
    ctx.strokeStyle = '#4fa83c'; ctx.lineWidth = 5; ctx.stroke();
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(d * 18, -h * 0.35, d * 24, -h * 0.2); ctx.quadraticCurveTo(d * 12, -h * 0.15, 0, -4); ctx.fillStyle = '#3f8f34'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke(); } // leaves
    if (prog > 0.25) { // the head: two jaws that snap
      const open = stunned ? 0.35 : 0.5 + 0.5 * Math.sin(T * 9), hx = sway * 1.4, hy = -h;
      ctx.save(); ctx.translate(hx, hy);
      for (const d of [-1, 1]) {
        ctx.save(); ctx.rotate(d * (0.15 + open * 0.55)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(d * 22, -4, d * 24, -22); ctx.quadraticCurveTo(d * 8, -30, 0, -6); ctx.closePath();
        ctx.fillStyle = vgrad(-26, 0, '#ff6b6b', '#c4284a'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(d * (6 + i * 5), -9 - i * 5); ctx.lineTo(d * (3 + i * 5), -16 - i * 5); ctx.lineTo(d * (10 + i * 5), -12 - i * 5); ctx.closePath(); ctx.fill(); }
        circle(d * 14, -10, 2, '#fff3b0'); ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  } else { ctx.strokeStyle = INK; ctx.lineWidth = 2.5; for (const d of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(d * 8, 0); ctx.lineTo(d * 11, -6 - (d === 0 ? 3 : 0)); ctx.stroke(); } } // leaf tips peek out of the hole
  ctx.restore();
}
function drawGlutstein(x, y, s = 1) { // a Glutstein: a faceted, glowing ember stone of the Feuerherz
  glow(x, y, 50 * s, '255,140,50', 0.55 + 0.15 * Math.sin(T * 5));
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.sin(T * 2) * 0.1); ctx.lineJoin = 'round';
  const pts = [[0, -20], [15, -9], [13, 11], [0, 20], [-13, 11], [-15, -9]];
  ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.closePath(); ctx.fillStyle = vgrad(-20, 20, '#fff1a8', '#ff9a2a', '#d0401a'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(15, -9); ctx.lineTo(0, -4); ctx.lineTo(-15, -9); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,40,10,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 20); ctx.moveTo(-13, 11); ctx.lineTo(0, -4); ctx.lineTo(13, 11); ctx.stroke();
  ctx.restore();
}
function drawEnemies(L, cam) { for (const e of L.enemies) if (!e.gone && !e.held) drawEnemy(e, cam); }
function drawHeld(cam) { const e = G.p.held; if (e && e.pot) drawSpring(e, cam); else if (e && !e.gone) drawEnemy(e, cam); } // in Rex's jaws: drawn after him
function drawEnemy(e, cam) {
  {
    const x = e.x - cam.x, y = e.y - cam.y; if (x < -120 || x > W + 120) return;
    const tp = e.tele > 0 && !e.knocked ? clamp(1 - e.tele / ENEMY[e.kind].tele, 0, 1) : -1; // 0..1 while an attack is announced
    if (e.knocked && e.stomped) { // a stomp: flat as a pancake with crossed eyes for a moment, then a puff
      const sp = (T - e.koAt) / 0.28; if (sp > 1) return;
      lookAt(e, 1); ctx.save(); ctx.translate(x, y); ctx.scale(1.3 + sp * 0.25, 0.42 * (1 - sp * 0.4)); ctx.translate(-x, -y); ctx.globalAlpha = 1 - sp * sp;
      if (e.kind === 'weta') drawWeta(x, y, 1.25, e.ph, e.dir < 0); else if (e.kind === 'raptor') oRaptor(x, y, 0.5, e.ph, e.dir < 0, SNOW_RAPTOR);
      else if (e.kind === 'hog') drawHog(x, y, e.ph, e.dir < 0, false); else if (e.kind === 'beetle') drawBeetle(x, y, e.ph, e.dir < 0, false, 0); else if (e.kind === 'spitter') drawSpitter(x, y, e.ph, e.dir < 0, 0, false);
      else if (e.kind === 'weka') drawWeka(x, y, e.ph, e.dir < 0, 0, false); else if (e.kind === 'snail') drawSnail(x, y, e.ph, e.dir < 0, false, 0, false); else if (e.kind === 'ptero') oPtero(x, y - e.h / 2, 0.62, e.ph, e.dir < 0, FROST_PTERO);
      ctx.restore(); return;
    }
    if (e.seenAt == null && !e.knocked && Math.abs(G.p.x - e.x) < 340 && Math.abs(G.p.y - e.y) < 300) e.seenAt = T; // the first time Rex comes close
    const np = e.seenAt != null ? clamp((T - e.seenAt) / 0.5, 0, 1) : 1, noticing = np < 1 && NOTICERS.has(e.kind) && !e.knocked && !(e.tele > 0);
    lookAt(e, noticing ? np : 1);
    if (e.onGround && e._air) e.landAt = T; e._air = !e.onGround && e.kind !== 'ptero' && e.kind !== 'plant' && e.kind !== 'snowball';
    const lp = e.landAt ? clamp(1 - (T - e.landAt) / 0.16, 0, 1) : 0, air = e._air ? clamp(Math.abs(e.vy) / 700, 0, 1) : 0; // stretch while hopping, squash on landing
    ctx.save();
    if (e.knocked) { ctx.translate(x, y - e.h / 2); ctx.rotate(e.spin); ctx.scale(1, -1); ctx.translate(-x, -(y - e.h / 2)); }
    else if (e.thrown) { ctx.translate(x, y - e.h / 2); ctx.rotate(e.ph * Math.sign(e.thrown)); ctx.translate(-x, -(y - e.h / 2)); } // spins through the air
    else if (e.held) { const wg = (e.kind === 'snail' ? e.shellT : e.stun) < CARRY.wiggle ? Math.sin(T * 40) * 0.12 : 0; ctx.translate(x, y); ctx.rotate(wg); ctx.translate(-x, -y); } // wriggles before it gets free
    else if (e.kind !== 'ptero') ell(x, y + 2, e.w * 0.45, 4, 0, 'rgba(0,0,0,.2)'); // flyers cast no ground shadow
    if (tp >= 0) glow(x, y - e.h / 2, 80, '255,70,50', 0.3 + 0.25 * Math.sin(T * 30)); // red: an attack is coming
    if (noticing) ctx.translate(0, -Math.sin(np * Math.PI) * 9); // a startled hop
    if ((lp > 0 || air > 0) && !e.knocked && e.kind !== 'ptero') { ctx.translate(x, y); ctx.scale(1 + lp * 0.2 - air * 0.12, 1 - lp * 0.22 + air * 0.2); ctx.translate(-x, -y); }
    if (e.stun > 0 && !e.knocked) { ctx.translate(x, y); ctx.rotate(Math.sin(T * 18) * 0.06); ctx.translate(-x, -y); } // dizzy
    else if (tp >= 0 && e.kind !== 'ptero') { ctx.translate(x, y); ctx.scale(1 + 0.1 * tp, 1 - 0.14 * tp); ctx.translate(-x, -y); } // crouch before the attack
    else if (e.kind === 'raptor' && e.st === 'rest') { ctx.translate(x, y); ctx.rotate(0.05 + Math.sin(T * 14) * 0.02); ctx.translate(-x, -y); } // panting after a charge
    const sx = tp >= 0 && e.kind === 'ptero' ? Math.sin(T * 50) * 2.5 * tp : 0; // a diver shakes before it swoops
    if (e.kind === 'weta') drawWeta(x, y, 1.25, e.ph, e.dir < 0); // all sprites face right; flip when moving left
    else if (e.kind === 'raptor') oRaptor(x, y, 0.5, e.ph, e.dir < 0, SNOW_RAPTOR);
    else if (e.kind === 'ptero') oPtero(x + sx, y - e.h / 2, 0.62, e.ph, e.dir < 0, FROST_PTERO);
    else if (e.kind === 'snowball') drawSnowball(x, y, e.w / 2, e.spin || 0);
    else if (e.kind === 'snail') drawSnail(x, y, e.ph, e.dir < 0, e.shell, e.slide ? (e.spin = (e.spin || 0) + e.slide * 0.35) : 0, e.shell && !e.slide && e.shellT < SHELL.wiggle);
    else if (e.kind === 'hog') drawHog(x, y, e.ph, e.dir < 0, e.stun > 0);
    else if (e.kind === 'plant') drawPlant(x, y, e.prog, e.ph, e.stun > 0);
    else if (e.kind === 'beetle') drawBeetle(x, y, e.ph, e.dir < 0, e.stun > 0, e.clonk || 0);
    else if (e.kind === 'spitter') drawSpitter(x, y, e.ph, e.dir < 0, Math.max(0, tp), e.stun > 0);
    else if (e.kind === 'weka') { drawWeka(x, y, e.ph, e.dir < 0, e.loot, e.flee); if (e.loot && !e.flee && !e.knocked) otxt('Ätsch!', x, y - e.h - 22 + Math.sin(T * 6) * 3, 18, '#fff3b0', 'rgba(0,0,0,.7)', 4); }
    ctx.restore();
    if (e.stun > 0 && !e.knocked) stunStars(x, y - e.h - 12);
    else if (tp >= 0) { const bx = x + (e.dir < 0 ? -26 : 26), by = y - e.h - 30 + Math.sin(T * 20) * 2; circle(bx, by, 15, INK); circle(bx, by, 12.5, '#ff4a3a'); otxt('!', bx, by + 1, 22, '#fff', INK, 3); } // the warning bubble
  }
}
// Schildkäfer: a steel-blue beetle with a domed shield; a plain stomp only goes Klong
function drawBeetle(x, y, ph, flip, dizzy, clonk) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -1 : 1, 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const step = Math.sin(ph * 2.2), bob = Math.abs(step) * 1.2;
  for (const [lx, k] of [[-14, 1], [-2, -1], [10, 1]]) { ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(lx, -8); ctx.lineTo(lx + step * k * 4 - 3, -1); ctx.stroke(); }
  ctx.translate(0, -bob);
  ctx.beginPath(); ctx.moveTo(-24, -9); ctx.quadraticCurveTo(-24, -34, 0, -34); ctx.quadraticCurveTo(22, -34, 24, -9); ctx.closePath(); // the shield
  ctx.fillStyle = vgrad(-34, -8, '#cfe3f5', '#7d9fc0', '#4b6d93'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = 'rgba(30,50,80,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -33); ctx.lineTo(0, -10); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -20, 14, 3.6, 5.2); ctx.stroke();
  ell(-8, -27, 8, 3, -0.4, `rgba(255,255,255,${0.55 + clonk * 1.2})`); // shine (flashes on a Klong)
  ell(23, -12, 9, 7.5, 0, INK); ell(23, -12, 7.4, 5.8, 0, '#3f4f66'); // head under the rim
  eye(26, -14, 2.8, 1.3);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(27, -17); ctx.quadraticCurveTo(34, -26, 36 + Math.sin(T * 4) * 2, -27); ctx.stroke();
  ctx.restore();
}
// Eis-Spucker: a squat, pale-blue frost lizard with ice crystals on its back; its cheeks swell (prog 0..1) before it spits
function drawSpitter(x, y, ph, flip, prog, dizzy) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -1 : 1, 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const bob = Math.sin(ph * 1.5) * 1.2;
  for (const lx of [-12, 12]) { ell(lx, -3, 9, 5, 0, INK); ell(lx, -3.5, 7.3, 3.8, 0, '#7fb0d6'); }
  ctx.translate(0, bob);
  for (let i = 0; i < 4; i++) { const cx = -16 + i * 9, h = 12 + (i % 2) * 5; ctx.beginPath(); ctx.moveTo(cx - 4, -26); ctx.lineTo(cx, -26 - h); ctx.lineTo(cx + 4, -26); ctx.closePath(); ctx.fillStyle = '#e8f6ff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); } // ice crystals
  ell(-3, -20, 25, 17, 0, INK); ell(-3, -20, 22.5, 14.6, 0, vgrad(-36, -4, '#a9d3ee', '#5e95c0'));
  ell(-3, -13, 15, 7, 0, 'rgba(255,255,255,.45)'); // belly
  const sw = 1 + prog * 0.6; // swelling cheek
  ell(20, -17, 12 * sw, 11 * sw, 0, INK); ell(20, -17, 10 * sw, 9 * sw, 0, vgrad(-28, -6, prog > 0 ? '#e8fbff' : '#b9dcf1', '#7fb6dc'));
  if (prog > 0) glow(26, -17, 26 * sw, '190,235,255', 0.35 + prog * 0.4);
  ell(15, -30, 7, 7, 0, INK); eye(15, -30, 5.4, 2.6); // big eye
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(24, -13); ctx.lineTo(32 + prog * 3, -13); ctx.stroke(); // mouth
  ctx.restore();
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
    } else if (it.kind === 'glut') {
      drawGlutstein(x, y - 22 + Math.sin(T * 3) * 4, 1.2);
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
  if (p.sprint && Math.abs(p.vx) > PHYS.run) { // Volldampf: speed streaks and warm sparks behind Rex
    const d = -Math.sign(p.vx); ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const ly = y - p.h * (0.2 + i * 0.2), ph = (T * 9 + i * 0.37) % 1, lx = cx + d * (34 + ph * 50); ctx.strokeStyle = `rgba(255,${235 - i * 30},120,${0.9 * (1 - ph)})`; ctx.lineWidth = 6 - i; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + d * (40 + i * 8), ly); ctx.stroke(); }
    if (p.onGround && Math.random() < 0.5) burst(p.x + d * 18, p.y - 4, 1, ['#ffd34d', '#ff9a3c', '#fff3c0'], 90, 200, 4, 0.3);
  }
  if (p.glide) for (const sd of [-1, 1]) drawFeather(cx + sd * 30, y - p.h + 6, 1.1, sd * (1.25 + Math.sin(T * 14) * 0.12)); // spread like little wings
  ctx.save();
  if (p.tilt) { const fy = y; ctx.translate(cx, fy); ctx.rotate(-p.tilt * 0.4); ctx.translate(-cx, -fy); } // lean along the slope
  if (p.pound === 'hover') { const a = (1 - p.poundT / MOVES.poundHover) * Math.PI * 2 * p.face; ctx.translate(cx, y - p.h / 2); ctx.rotate(a); ctx.translate(-cx, -(y - p.h / 2)); } // a quick flip before the Stampfer
  oRex(x, y, S.scale, p.ph, jaw, Object.assign({ rider: true, duck: p.duck, flip: p.face < 0, air: !p.onGround, vy: p.vy, sq: p.sq, lean, joy: !!G.done, alpha, hurt: p.inv > INV_TIME - 0.4 ? 1 : 0, fire: p.fireT > 0 }, pw === 2 ? FIRE_REX : null));
  ctx.restore();
}
// Where Rex will land: in the air a shadow lies on the first floor below him (smaller and lighter the higher he is), and during a
// Stampfer it becomes a target ring. No floor within reach (a pit) = no shadow, which is a warning in itself.
const LANDSHADOW = { reach: 9, a: 0.55, min: 0.5, inset: 6 }; // tiles searched below the feet; darkest alpha; smallest size factor; body inset (as platLand)
function landingY(L, p) { // y of the first surface below Rex's feet under any column his body spans, or null
  let best = null;
  const take = y => { if (y >= p.y - 2 && (best === null || y < best)) best = y; };
  for (const x of [p.x - p.w / 2 + LANDSHADOW.inset, p.x, p.x + p.w / 2 - LANDSHADOW.inset]) {
    const tx = Math.floor(x / TILE), ty0 = Math.floor((p.y - 2) / TILE);
    for (let ty = ty0; ty <= ty0 + LANDSHADOW.reach && ty < L.h; ty++) {
      const c = tileAt(L, tx, ty);
      if (SLOPE[c]) { const s = slopeY(c, tx, ty, x); if (s >= p.y - 2) { take(s); break; } continue; }
      if (ty * TILE < p.y - 2) continue; // the row the feet are already in
      if (isSolid(L, tx, ty) || (isOneWay(L, tx, ty) && !(p.dropT > 0))) { take(ty * TILE); break; }
    }
    for (const pl of L.plats) if (pl.state !== 'gone' && x >= pl.x && x <= pl.x + pl.w && pl.y - p.y < LANDSHADOW.reach * TILE) take(pl.y);
  }
  return best;
}
function drawLandShadow(p, cam) {
  if (p.onGround || G.fallT > 0 || G.warp || G.done) return;
  const fy = landingY(G.L, p); if (fy === null) return;
  const big = power(p) >= 1, k = clamp(1 - (fy - p.y) / (LANDSHADOW.reach * TILE), 0, 1), s = LANDSHADOW.min + (1 - LANDSHADOW.min) * k;
  const x = p.x - cam.x, y = fy - cam.y + 2, rw = (big ? 32 : 26) * s;
  ell(x, y, rw, 6 * s + 1, 0, `rgba(25,15,5,${LANDSHADOW.a * (0.45 + 0.55 * k)})`);
  if (p.pound) { // Stampfer: a pulsing target ring with four ticks where he will hit
    const pr = 1 + 0.12 * Math.sin(T * 18), r = (big ? 40 : 34) * pr;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.3);
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(40,20,0,.45)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
    ctx.lineCap = 'round'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6)); ctx.lineTo(Math.cos(a) * (r + 16), Math.sin(a) * (r + 16)); ctx.stroke(); }
    ctx.restore();
  }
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
function drawSpits(cam) {
  for (const q of G.spits) {
    const x = q.x - cam.x, y = q.y - cam.y;
    glow(x, y, 26, '170,225,255', 0.55);
    for (let k = 1; k <= 3; k++) { ctx.globalAlpha = 0.4 / k; circle(x - q.vx * 0.012 * k, y - q.vy * 0.012 * k, SPIT.r - k * 2, '#d8f0ff'); }
    ctx.globalAlpha = 1; circle(x, y, SPIT.r + 2, INK); circle(x, y, SPIT.r, '#e8f8ff'); circle(x - 3, y - 3, 3.5, '#fff');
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
  const L = G.L, k = tileScale() || 1, cam = { x: Math.round(G.cam.x * k) / k, y: Math.round(G.cam.y * k) / k };
  if (G.shake > 0) { cam.x += (Math.random() - 0.5) * 12 * G.shake; cam.y += (Math.random() - 0.5) * 12 * G.shake; } // roar shake (effect only)
  drawBackdrop(cam);
  drawPits(L, cam);
  drawDecor(L, cam);
  drawGoal(L, cam);
  drawSecretExit(L, cam);
  drawSetPieces(cam, false);
  drawItems(L, cam, true); // still rising out of their block: behind it
  drawBackProps(L, cam); // ribs, logs, crystals, stalagmites stand behind the walk line (js/props.js)
  drawTiles(L, cam);
  drawProps(L, cam);
  drawPlats(L, cam);
  drawSprings(L, cam);
  drawLandShadow(G.p, cam); // on the floor and platforms, under everything that stands on them
  drawBowls(L, cam);
  drawCannons(L, cam);
  drawHints(L, cam);
  drawStumps(L, cam);
  drawSigns(L, cam);
  drawCheckpoints(L, cam);
  drawAmberAll(L, cam);
  drawSparks(L, cam);
  drawItems(L, cam, false);
  drawEnemies(L, cam);
  if (G.boss && G.area === 0) drawBoss(G.boss, cam);
  if (G.done && G.def.outro === 'king' && !G.secretExit) drawKingOutro(cam);
  drawRexPlayer(G.p, cam);
  drawHeld(cam);
  if (G.warp) drawStump(L, G.warp.phase === 'in' ? G.warp.from : G.warp.to.wp, cam, true); // the trunk hides Rex as he slides in or out
  drawFgBushes(L, cam);
  drawForeground(cam);
  downHint(cam);
  drawShots(cam);
  drawSpits(cam);
  drawRings(cam);
  drawPops(cam);
  ctx.save(); ctx.translate(0, -cam.y); drawParts(cam.x); ctx.restore();
  drawSetPieces(cam, true); // the icy water covers everything below its surface
  drawHud();
  if (G.boss && G.area === 0) drawBossHud(G.boss);
  drawSignHint(cam);
  if (touchMode && !G.done && !menu) drawTouch();
  drawToasts();
  if (G.bossBanner) drawBossBanner();
  if (menu) drawMenu();
  else if (G.done > resultsAt()) drawResults();
}
// ---------- boss ----------
const ZACK_LOOK = { col: '#e4f1fb', dark: '#5f86ad', fea: '#8fd3ff', belly: '#ffffff' };
function drawBoss(b, cam) {
  if (b.state === 'gone') return;
  const x = b.x - cam.x, y = b.y - cam.y, s = ZACK.scale, flip = b.dir < 0;
  for (const ic of b.icicles) drawIcicle(ic, cam);
  if (b.state === 'leap') { const sx = b.leapX - cam.x, sy = b.home !== undefined ? b.y - cam.y : y; void sy; const gy = groundBelow(b.leapX, b.y) - cam.y; ell(sx, gy + 2, 46, 9, 0, 'rgba(160,20,20,.35)'); }
  ell(x, y + 3, 46, 7, 0, 'rgba(0,0,0,.25)');
  if (b.tele > 0 || b.state === 'charge') glow(x, y - b.h / 2, 110, '255,70,50', b.tele > 0 ? 0.45 + 0.2 * Math.sin(T * 30) : 0.25); // red: an attack is coming
  ctx.save();
  if (b.state === 'ko') { ctx.translate(x, y - 20); ctx.rotate(-b.dir * clamp((1.6 - b.t) * 2.2, 0, 1.5)); ctx.translate(-x, -(y - 20)); }
  if (b.state === 'tele') { const k = 1 - b.t / ZACK.tele; ctx.translate(x, y); ctx.scale(1 + 0.08 * k, 1 - 0.12 * k); ctx.translate(-x, -y); } // crouch before the attack
  if (b.state === 'dizzy') { ctx.translate(x, y); ctx.rotate(Math.sin(T * 14) * 0.07); ctx.translate(-x, -y); }
  const alpha = b.inv > 0 && Math.floor(T * 18) % 2 ? 0.45 : 1;
  const [bx, by, bw, bh] = obox(s, flip, -118, 90, -150, 6);
  outlined('zack', x, y, bx, by, bw, bh, () => { drawRaptor(x, y, s, b.ph * 3, flip, ZACK_LOOK); zackIce(x, y, s, flip); }, alpha, 3, '#bfe8ff');
  ctx.restore();
  if (b.tele > 0) { const bx2 = x + (flip ? -30 : 30), by2 = y - b.h - 40 + Math.sin(T * 20) * 2; circle(bx2, by2, 17, INK); circle(bx2, by2, 14.5, '#ff4a3a'); otxt('!', bx2, by2 + 1, 24, '#fff', INK, 3); }
  if (b.state === 'dizzy' || b.state === 'ko') stunStars(x, y - b.h - 16);
}
function zackIce(x, y, s, flip) { // icicle crest along Zack's back and head (raptor coordinates)
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -s : s, s);
  for (const [px, py, l] of [[-30, -62, 14], [-18, -66, 18], [-6, -68, 20], [6, -70, 16], [36, -100, 18], [46, -104, 22], [56, -100, 16]]) {
    ctx.beginPath(); ctx.moveTo(px - 5, py + 2); ctx.lineTo(px + 1, py - l); ctx.lineTo(px + 5, py + 2); ctx.closePath(); ctx.fillStyle = vgrad(py - l, py, '#ffffff', '#9fd8ff'); ctx.fill();
  }
  ctx.restore();
}
function groundBelow(x, y) { let ty = Math.floor(y / TILE); while (ty < G.L.h && !isSolid(G.L, Math.floor(x / TILE), ty)) ty++; return ty * TILE; }
function drawIcicle(ic, cam) {
  const I = ZACK.ice, x = ic.x - cam.x;
  if (ic.state === 'warn') {
    const k = 1 - ic.t / (I.warn + 0.5), shy = ic.floor - cam.y;
    ell(x, shy + 2, 16 + 14 * k, 5 + 2 * k, 0, `rgba(30,60,110,${0.25 + 0.3 * k})`); // shadow on the floor grows
    ctx.save(); ctx.translate(x + Math.sin(T * 40) * 1.5, ic.y - cam.y); paintIcicle(I); ctx.restore(); // wobbles at the ceiling
  } else { ctx.save(); ctx.translate(x, ic.y - cam.y); paintIcicle(I); ctx.restore(); }
}
function paintIcicle(I) { ctx.beginPath(); ctx.moveTo(-I.w / 2, 0); ctx.lineTo(0, I.h); ctx.lineTo(I.w / 2, 0); ctx.closePath(); ctx.fillStyle = vgrad(0, I.h, '#ffffff', '#a9dcf5', '#6fb4dc'); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#1d3a52'; ctx.stroke(); }
function drawBossHud(b) { // top right, left of the menu button (the Glutfunken take the top centre): the boss's name and his hit points as frost shards
  if (b.state === 'wait' || b.state === 'gone') return;
  const w = 250, x = W - 154 - w, y = 12;
  rr(x, y, w, 44, 22); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
  txt('Zack', x + 52, y + 23, 22, '#cfeaff');
  for (let i = 0; i < ZACK.hp; i++) { const cx = x + 118 + i * 40, on = i < b.hp; ctx.save(); ctx.translate(cx, y + 22); ctx.rotate(0.3); rr(-9, -13, 18, 26, 6); ctx.fillStyle = on ? vgrad(-13, 13, '#ffffff', '#8fd3ff') : 'rgba(255,255,255,.15)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = on ? '#1d3a52' : 'rgba(255,255,255,.3)'; ctx.stroke(); ctx.restore(); }
}
// 1-1 outro: the Krallenkönig leaps onto the rock behind the goal with a Glutstein, teases, and leaps away
function drawKingOutro(cam) {
  const t = G.done, L = G.L; if (!L.goal || t < OUTRO.in[0] || t > OUTRO.out) return;
  const kx = L.goal.x + 216, ky = groundBelow(kx, 0);
  let x = kx, y = ky, flip = true, ph = 0;
  if (t < OUTRO.in[1]) { const k = (t - OUTRO.in[0]) / (OUTRO.in[1] - OUTRO.in[0]); x = kx + (1 - k) * 420; y = ky - Math.sin(k * Math.PI) * 160; ph = t * 14; }
  else if (t > OUTRO.talk) { const k = (t - OUTRO.talk) / (OUTRO.out - OUTRO.talk); x = kx + k * 520; y = ky - Math.sin(k * Math.PI) * 200; flip = false; ph = t * 14; }
  if (!G.kingSaid && t >= OUTRO.in[1]) { G.kingSaid = true; SFX.laugh(); }
  const sx = x - cam.x, sy = y - cam.y;
  ell(sx, ky - cam.y + 2, 30, 5, 0, 'rgba(0,0,0,.25)');
  oRaptor(sx, sy, 0.5, ph, flip, { crown: true });
  drawGlutstein(sx + (flip ? -24 : 24), sy - 34, 0.55);
  if (t >= OUTRO.in[1] && t <= OUTRO.talk) speechBubble(sx - 40, sy - 108, 'Selber schuld, wenn ihr so langsam seid!');
}
function speechBubble(x, y, text) { // a white bubble with a tail pointing down-right to the speaker
  const lines = wrapLines(text, 230, 19), w = 260, h = 22 + lines.length * 24, bx = x - w + 40, by = y - h;
  ctx.save(); rr(bx, by, w, h, 16); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, by + h - 2); ctx.lineTo(x + 24, by + h + 22); ctx.lineTo(x + 18, by + h - 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke(); ctx.fillRect(x + 1, by + h - 6, 16, 6);
  lines.forEach((l, i) => txt(l, bx + w / 2, by + 23 + i * 24, 19, '#3b2410'));
  ctx.restore();
}
function drawBossBanner() {
  const bn = G.bossBanner, a = clamp(Math.min(bn.t * 3, (2.2 - bn.t) * 6), 0, 1), sc = 1 + 0.25 * Math.max(0, 1 - (2.2 - bn.t) * 5);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 134); ctx.scale(sc, sc);
  setFont(34); const w = ctx.measureText(bn.text).width + 60; rr(-w / 2, -28, w, 56, 16); ctx.fillStyle = 'rgba(20,40,70,.8)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#8fd3ff'; ctx.stroke();
  otxt(bn.text, 0, 1, 34, '#e8f6ff', INK, 6); ctx.restore();
}
function drawHud() {
  const total = G.level.amberTotal; // all areas together (main map and cave)
  rr(14, 12, 150, 44, 22); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill();
  const bump = clamp((G.bump || 0) / FLY.bump, 0, 1); // the counter pulses when a flying amber arrives
  ctx.save(); ctx.translate(40, 34); ctx.scale(1 + 0.3 * bump, 1 + 0.3 * bump); drawAmber(0, 0, 14); ctx.restore();
  otxt(`${G.amber} / ${total}`, 104, 35 - 2 * bump, 24, bump > 0 ? '#fff6c8' : '#ffe08a', 'rgba(0,0,0,.6)', 5);
  if (G.chain >= 2 && !G.done) { // the stomp chain grows while Rex stays in the air
    const k = Math.min(G.chain, 8), s = 1 + 0.05 * k;
    rr(14, 62, 78 + 6 * k, 38, 19); ctx.fillStyle = 'rgba(255,90,60,.85)'; ctx.fill();
    otxt(`Kette ×${G.chain}`, 14 + (78 + 6 * k) / 2, 82, 20 * s, '#fff', 'rgba(0,0,0,.55)', 4);
  }
  for (const f of G.fly || []) { // flying amber
    const k = clamp(f.t / FLY.time, 0, 1), e = k * k * (3 - 2 * k), x = f.x + (FLY.hudX - f.x) * e, y = f.y + (FLY.hudY - f.y) * e - Math.sin(k * Math.PI) * 50;
    ctx.save(); ctx.globalAlpha = 1 - 0.3 * k; glow(x, y, 20, '255,200,80', 0.5); drawAmber(x, y, 12 - 4 * k); ctx.restore();
  }
  rr(174, 12, 22 + G.maxH * 34, 44, 22); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill();
  for (let i = 0; i < G.maxH; i++) drawHeart(202 + i * 34, 36, 1.05, i < G.hearts);
  if (G.p.dash > 0.05 && !G.done) { // the Volldampf meter: five arrows fill up, full = they flash
    const k = G.p.dash / SPRINT.charge, full = G.p.sprint, n = 5, bx = 182;
    rr(174, 62, 22 + G.maxH * 34, 30, 15); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill();
    for (let i = 0; i < n; i++) {
      const on = k >= (i + 1) / n - 0.001, ax = bx + i * 17, col = full ? (Math.floor(T * 12) % 2 ? '#fff3b0' : '#ff9a3c') : on ? '#ffd34d' : 'rgba(255,255,255,.25)';
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ax, 69); ctx.lineTo(ax + 10, 77); ctx.lineTo(ax, 85); ctx.lineTo(ax + 5, 77); ctx.closePath(); ctx.fill();
    }
    if (full) glow(bx + n * 17 + 8, 77, 22, '255,170,60', 0.5 + 0.3 * Math.sin(T * 20)), drawGlutfunke(bx + n * 17 + 8, 77, 0.42, T * 3, false);
  }
  let hx = 174 + 22 + G.maxH * 34 + 10;
  if (G.sparks.length) { rr(hx, 12, 18 + G.sparks.length * 34, 44, 22); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill(); G.sparks.forEach((on, i) => drawGlutfunke(hx + 26 + i * 34, 34, 0.62, T + i, !on)); hx += 28 + G.sparks.length * 34; }
  if (G.L.swT > 0) { const cx = hx + 26; circle(cx, 34, 22, 'rgba(0,0,0,.42)'); drawSwitchClock(cx, 34, 14, G.L.swT / G.def.switchTime); otxt(String(Math.ceil(G.L.swT)), cx, 35, 18, '#fff', 'rgba(0,0,0,.6)', 3); hx += 54; } // a timed switch is running
  if (G.p.feather) { const fx = hx + 20; circle(fx, 34, 22, 'rgba(0,0,0,.42)'); drawFeather(fx, 36, 0.7, 0.5); }
  if (!G.done && !menu) button('Menü', W - 140, 12, 126, 48, () => openMenu(), { icon: icon('pause'), color: '#e8dcc0', size: 22 });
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
// =====================================================================
// Menu (top right button, P / Esc / Start): continue, controls, restart
// =====================================================================
const MENU_KINDS = [['keys', 'Tastatur'], ['pad', 'Gamepad'], ['touch', 'Touch']];
const CONTROL_ROWS = [ // move, how (button names per device from BTN_SHORT)
  ['Laufen', '{move}'], ['Springen', '{jump}'], ['Doppelsprung', '{jump} nochmal in der Luft'], ['Rennen, Feuer spucken', '{run}'], ['Volldampf', '{run} lange halten'], ['Packen, werfen', '{run} halten, loslassen'],
  ['Brüllen ({fabio})', '{roar}'], ['Ducken, kriechen', '{down} am Boden'], ['Stampfer', '{down} in der Luft'],
  ['Durch die Brücke', '{down} + {jump}'], ['Gleiten (mit Feder)', '{jump} halten'], ['In den Baumstumpf', '{down} auf dem Stumpf'],
];
let menu = null; // the open menu (in a level or on the map), null when closed
function openMenu(page = 'main') { menu = { page, kind: lastKind, back: page === 'main' ? null : 'close', prevX: 0 }; SFX.click(); }
function closeMenu() { menu = null; }
function menuBack() { const m = menu; if (m.page === 'controls' && m.back !== 'close') m.page = 'main'; else closeMenu(); }
function menuConfirm() { if (menu.page === 'main') closeMenu(); else menuBack(); }
function stepMenu(raw) { // keyboard / gamepad: jump = continue (or back), roar = back, left/right switch the device on the controls page
  const m = menu;
  if (raw.jumpEdge) menuConfirm();
  else if (raw.roarEdge) menuBack();
  else if (m.page === 'controls' && raw.x && raw.x !== m.prevX) { const i = MENU_KINDS.findIndex(k => k[0] === m.kind); m.kind = MENU_KINDS[(i + raw.x + 3) % 3][0]; SFX.click(); }
  if (menu && m.page === 'main' && raw.x && raw.x !== m.prevX) { setMusicVol((save.volMusic ?? 4) + raw.x); SFX.click(); } // left/right change the music volume
  if (menu) menu.prevX = raw.x;
  if (G) G.prevJump = raw.jump; // a held jump must not fire when the menu closes
}
function fitTxt(s, x, y, maxW, size, color, align = 'left', weight = 'bold') { setFont(size, weight); while (size > 12 && ctx.measureText(s).width > maxW) setFont(--size, weight); txt(s, x, y, size, color, align, weight); }
function drawMenu() {
  const m = menu;
  if (m.page === 'main') {
    const inLevel = scene === 'play' && typeof G.li === 'number', rows = inLevel ? 5 : 3, top = 270 - (rows * 74 + 70) / 2;
    panel(300, top, 360, rows * 74 + 96);
    txt('Menü', W / 2, top + 46, 38, '#3b2410');
    const at = i => top + 86 + i * 74;
    button('Weiter', W / 2 - 120, at(0), 240, 60, closeMenu, { icon: icon('play') });
    button('Steuerung', W / 2 - 120, at(1), 240, 60, () => { m.page = 'controls'; m.back = 'main'; }, { icon: icon('gear'), color: '#e8dcc0' });
    button('Musik', W / 2 - 120, at(2), 240, 60, () => setMusicVol((save.volMusic ?? 4) >= 4 ? 0 : (save.volMusic ?? 4) + 1), { icon: icon(save.volMusic ? 'sound' : 'mute'), color: '#e8dcc0' });
    for (let i = 0; i < 4; i++) circle(W / 2 + 80 + i * 12, at(2) + 30, 4, i < (save.volMusic ?? 4) ? '#c0501a' : 'rgba(0,0,0,.22)'); // volume pips
    if (inLevel) {
      button('Neu starten', W / 2 - 120, at(3), 240, 60, () => { closeMenu(); restartLevel(); }, { icon: icon('loop'), color: '#e8dcc0' });
      button('Zur Karte', W / 2 - 120, at(4), 240, 60, () => { closeMenu(); goMap(); }, { icon: icon('home'), color: '#e8dcc0' });
    }
    return;
  }
  panel(130, 22, 700, 496);
  txt('Steuerung', W / 2, 62, 34, '#3b2410');
  MENU_KINDS.forEach(([k, label], i) => button(label, W / 2 - 270 + i * 184, 88, 172, 44, () => { m.kind = k; }, { size: 21, color: m.kind === k ? '#f4b400' : '#e8dcc0' }));
  CONTROL_ROWS.forEach(([what, how], i) => {
    const y = 152 + i * 24;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(120,80,30,.08)'; ctx.fillRect(160, y - 12, 640, 24); }
    fitTxt(fmt(what), 176, y, 250, 20, '#3b2410');
    fitTxt(btnText(how, m.kind, BTN_SHORT), 440, y, 350, 20, '#7a4a20', 'left', 'normal');
  });
  button('Zurück', W / 2 - 110, 450, 220, 52, menuBack, { icon: icon('back'), color: '#e8dcc0', size: 24 });
}
// A round medal: a heart (no hit), an amber or a spark; dim when not earned yet
function drawMedal(id, x, y, r, on, t = 0) {
  ctx.save(); ctx.globalAlpha *= on ? 1 : 0.45;
  if (on) glow(x, y, r * 2.2, '255,200,80', 0.5);
  circle(x, y, r + 2.5, INK); circle(x, y, r, on ? '#ffd34d' : '#9c968a'); circle(x, y, r - 4, on ? '#fff0a8' : '#c8c2b6');
  if (id === 'clean') drawHeart(x, y + 1, r / 22, on); else if (id === 'amber') drawAmber(x, y, r * 0.52); else drawGlutfunke(x, y, r / 34, t, !on);
  ctx.restore();
}
// Paper confetti and amber glints fall behind the results card for a few seconds after a win.
function drawConfetti(u) {
  const f = clamp(1 - (u - 4) / 2, 0, 1); if (f <= 0 || u <= 0) return;
  const cols = ['#ffd34d', '#ff7a4a', '#5ad06a', '#6ab8ff', '#e08aff'];
  ctx.save(); ctx.globalAlpha = f;
  for (let i = 0; i < 60; i++) {
    const x0 = hash(i * 3.1) * W, sp = 90 + hash(i * 7.3) * 120, y = (u * sp + hash(i * 5.7) * H) % (H + 40) - 20, x = x0 + Math.sin(u * 2.4 + i) * 26;
    ctx.save(); ctx.translate(x, y); ctx.rotate(u * (2 + hash(i) * 3) + i); ctx.scale(1, Math.abs(Math.cos(u * 3 + i))); ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(-8, -5, 16, 10); ctx.restore();
  }
  ctx.restore();
}
function drawResults() {
  const a = clamp((G.done - resultsAt()) * 4, 0, 1), md = medalsOf(G.level.sparkTotal), got = save.medals[G.def.id] || {};
  const u = Math.max(0, G.done - resultsAt()), pop = k => { const x = clamp(k, 0, 1) - 1; return x <= -1 ? 0 : 1 + 2.7 * x * x * x + 1.7 * x * x; }; // easeOutBack
  drawConfetti(u);
  ctx.save(); ctx.globalAlpha = a;
  panel(270, 70, 420, 390);
  const tp = 1 + 0.35 * Math.max(0, 1 - u * 3) * (u > 0 ? 1 : 0); ctx.save(); ctx.translate(W / 2, 118); ctx.scale(tp, tp); txt('Geschafft!', 0, 0, 42, '#3b2410'); ctx.restore();
  const cnt = Math.round(G.amber * (1 - Math.pow(1 - clamp((u - 0.2) / 0.9, 0, 1), 3))); // the amber counts up
  drawAmber(W / 2 - 70, 178, 18); txt(`${cnt} / ${G.total}`, W / 2 + 20, 180, 32, '#7a4a20');
  if (G.bonus && u > 1.2) { ctx.save(); const bp = pop((u - 1.2) * 4); ctx.translate(W / 2 + 112, 180); ctx.scale(bp, bp); txt(`+${G.bonus}`, 0, 0, 26, '#2e8a3a'); ctx.restore(); }
  const s = Math.floor(G.t), mm = Math.floor(s / 60), ss = String(s % 60).padStart(2, '0');
  txt(`Zeit ${mm}:${ss}`, W / 2 + 90, 226, 22, '#3b2410', 'center', 'normal');
  const had = (save.sparks[G.def.id] || []); G.sparks.forEach((on, i) => drawGlutfunke(W / 2 - 130 + i * 44, 226, 0.75, T + i, !(on || had[i])));
  if (G.secretExit) txt(G.firstSecret ? 'Geheimausgang gefunden!' : 'Geheimausgang!', W / 2, 264, 22, '#8a5cc0');
  else if (G.def.boss && G.firstWin) txt('Der Glutstein ist dein!', W / 2, 264, 22, '#c0501a');
  else if (G.newMedals && G.newMedals.length) txt(G.newMedals.length === 1 ? 'Neue Medaille!' : `${G.newMedals.length} neue Medaillen!`, W / 2, 264, 22, '#c0501a');
  else if (G.newSparks) txt(G.newSparks === 1 ? 'Neuer Glutfunke!' : `${G.newSparks} neue Glutfunken!`, W / 2, 264, 22, '#c0501a');
  md.forEach((m, i) => { // the medals of this level: earned ones shine, new ones bounce
    const mx = W / 2 + (i - (md.length - 1) / 2) * 118, isNew = G.newMedals && G.newMedals.includes(m.id);
    const mp = pop((u - 0.5 - i * 0.2) * 4); if (mp <= 0) return;
    ctx.save(); ctx.translate(mx, 318 - (isNew ? Math.abs(Math.sin(T * 5)) * 5 : 0)); ctx.scale(mp, mp);
    drawMedal(m.id, 0, 0, 24, !!got[m.id], T + i);
    if (isNew) { const ring = clamp((u - 0.5 - i * 0.2) * 2, 0, 1); if (ring < 1) { ctx.lineWidth = 4 * (1 - ring); ctx.strokeStyle = `rgba(255,224,120,${1 - ring})`; ctx.beginPath(); ctx.arc(0, 0, 26 + ring * 40, 0, Math.PI * 2); ctx.stroke(); } }
    ctx.restore();
    txt(m.name, mx, 358, 15, got[m.id] ? '#3b2410' : '#7a7468', 'center', 'normal');
  });
  ctx.restore();
  if (a >= 1) {
    button('Weiter', W / 2 + 8, 380, 170, 62, () => goMap(), { icon: icon('play') });
    button('Nochmal', W / 2 - 178, 380, 170, 62, () => restartLevel(), { icon: icon('loop'), color: '#e8dcc0', size: 24 });
  }
}
