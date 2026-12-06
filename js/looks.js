'use strict';
// Looks: every jungle level has its own sky, parallax backdrop, weather, ground and plant colours, so no two plates look alike (docs/DESIGN.md, section 6).
// lookFor(def) picks the look by level id; levels without one (the Übungs-Pfad, the fortress, test maps) use LOOKS.default.
// The frost veil of the island (drawBackdrop) lies on top of every look, so each one also reads colder until the thaw.
// layers: f/fy = parallax, fill = colour under the layer's lower edge, paint(g) = painted once into an LP-wide canvas (ctx is switched to it).
// =====================================================================
// Backdrop painters (all seamless over LP)
// =====================================================================
function mountainLayer(g, y0, amp, seed, col, snow) { // far snowy peaks (the Southern Alps)
  const top = x => y0 - amp * (0.3 + 1.4 * Math.abs(ridge(x, seed, [3, 7, 13, 29], [0.5, 0.3, 0.15, 0.06])));
  const path = () => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= LP; x += 6) g.lineTo(x, top(x)); g.lineTo(LP, H); g.closePath(); };
  path(); g.fillStyle = vgrad(y0 - amp * 1.7, H, shade(col, 1.12), col); g.fill();
  if (snow) { g.save(); path(); g.clip(); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(LP, 0); const sy = y0 - amp * 1.0; for (let x = LP, i = 0; x >= 0; x -= 22, i++) g.lineTo(x, sy + (i % 2 ? 12 : -4) + hash(i * 3.3 + seed) * 10); g.closePath(); g.fill(); g.restore(); }
}
function kauriLayer(g, seed, n, wMin, wMax, c0, c1, haze) { // tall straight trunks, bark rings, a leafy edge at the top of the screen
  for (let i = 0; i < n; i++) {
    const x = (i + hash(i * 5.3 + seed) * 0.7) / n * LP, w = wMin + hash(i * 2.1 + seed) * (wMax - wMin);
    for (const dx of [0, LP, -LP]) {
      const xx = x + dx; if (xx < -w || xx > LP + w) continue;
      g.fillStyle = hgrad(xx - w / 2, xx + w / 2, c0, c1, c0); g.fillRect(xx - w / 2, -10, w, H + 20);
      g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 2; for (let y = 16 + hash(i + seed) * 30, k = 0; y < H; y += 30 + hash(k++ * 1.7 + i) * 24) { g.beginPath(); g.moveTo(xx - w * 0.42, y); g.quadraticCurveTo(xx, y + 6, xx + w * 0.42, y - 2); g.stroke(); }
      g.fillStyle = 'rgba(255,255,210,.12)'; g.fillRect(xx - w * 0.3, -10, w * 0.12, H + 20);
    }
  }
  for (let x = 0; x < LP; x += 46) { const r = 34 + hash(x * 0.37 + seed) * 26, y = -6 + hash(x * 0.9 + seed) * 22; for (const dx of [0, LP]) { circle(x + dx, y, r, shade(c0, 0.75)); circle(x + dx - r * 0.25, y - r * 0.3, r * 0.5, shade(c1, 0.95)); } } // leaves high above
  if (haze) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = haze; g.fillRect(0, 0, LP, H); g.globalCompositeOperation = 'source-over'; } // distance haze on the trunks only
}
function fernBed(g, y0, n, seed, c0, c1, s) { // low ferns along the ground
  g.fillStyle = vgrad(y0, H, c0, shade(c0, 0.8)); g.fillRect(0, y0, LP, H - y0);
  for (let i = 0; i < n; i++) {
    const x = (i + hash(i * 4.7 + seed) * 0.8) / n * LP, big = 0.7 + hash(i * 1.9 + seed) * 0.7;
    for (const dx of [0, LP, -LP]) for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * 0.42, len = (38 + (k % 2) * 12) * s * big;
      g.save(); g.translate(x + dx, y0 + 6); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -8 * s, len, 5 * s); g.quadraticCurveTo(len * 0.5, 4 * s, 0, 0); g.fillStyle = k % 2 ? c1 : shade(c1, 0.88); g.fill(); g.restore();
    }
  }
}
function canopyLayer(g, y0, amp, seed, cols, r0, step) { // a sea of tree crowns seen from above
  g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= LP; x += 8) g.lineTo(x, y0 - amp * ridge(x, seed)); g.lineTo(LP, H); g.closePath(); g.fillStyle = vgrad(y0 - amp, H, cols[1], cols[0]); g.fill();
  for (let x = 0; x < LP; x += step) {
    const y = y0 - amp * ridge(x, seed) + (hash(x * 0.7 + seed) - 0.5) * 12, r = r0 + hash(x * 1.3 + seed) * r0 * 0.6;
    for (const dx of [0, LP, -LP]) { circle(x + dx, y, r, cols[hash(x + seed) > 0.5 ? 0 : 1]); circle(x + dx - r * 0.3, y - r * 0.3, r * 0.55, cols[2]); }
  }
}
function meadowLayer(g, y0, amp, seed, col, hi, flowers, fcols) { // rolling meadow with flower specks
  hillLayer(g, y0, amp, seed, col, hi, 0);
  for (let i = 0; i < flowers; i++) { const x = hash(i * 3.7 + seed) * LP, y = y0 - amp * ridge(x, seed) + 10 + hash(i * 5.1 + seed) * (H - y0 + amp - 20) * 0.5; for (const dx of [0, LP, -LP]) circle(x + dx, y, 2 + hash(i) * 1.6, fcols[i % fcols.length]); }
}
function flaxLayer(g, y0, amp, seed, n, c0, c1) { // flax: stiff fans of sword leaves, with flower stalks
  for (let i = 0; i < n; i++) {
    const x = (i + hash(i * 6.1 + seed) * 0.8) / n * LP, y = y0 - amp * ridge(x, seed) + 14, big = 0.8 + hash(i * 2.3 + seed) * 0.8;
    for (const dx of [0, LP, -LP]) {
      for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.3, len = 56 * big; g.save(); g.translate(x + dx, y); g.rotate(a); g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(len * 0.5, -len * 0.12, len, 0); g.quadraticCurveTo(len * 0.5, len * 0.06, 3, 0); g.fillStyle = k % 2 ? c0 : c1; g.fill(); g.restore(); }
      if (i % 3 === 0) { g.strokeStyle = c0; g.lineWidth = 3; g.beginPath(); g.moveTo(x + dx, y); g.lineTo(x + dx + 10, y - 82 * big); g.stroke(); circle(x + dx + 10, y - 84 * big, 5, '#d8402a'); circle(x + dx + 6, y - 74 * big, 4, '#d8402a'); }
    }
  }
}
function treeFernLayer(g, y0, amp, seed, n, col, dark) { // ponga tree ferns on a hill
  g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= LP; x += 8) g.lineTo(x, y0 - amp * ridge(x, seed)); g.lineTo(LP, H); g.closePath(); g.fillStyle = vgrad(y0 - amp, H, shade(col, 1.15), shade(dark, 0.95)); g.fill();
  for (let i = 0; i < n; i++) { const x = (i + hash(i * 5.9 + seed) * 0.6) / n * LP, y = y0 - amp * ridge(x, seed) + 8; for (const dx of [0, LP, -LP]) palm(x + dx, y, 60 + hash(i * 2.9 + seed) * 70, (hash(i * 8.1) - 0.5) * 24, col, dark, 1.05); }
}

// =====================================================================
// Weather in front of the backdrop (screen space; cam = the camera)
// =====================================================================
function drawDrift(cam, cols, n, vy, vx, size) { // leaves or petals tumbling past
  for (let i = 0; i < n; i++) {
    const sw = Math.sin(T * 1.3 + i * 1.7) * 18, x = ((hash(i * 3.1) * (W + 80) + T * vx * (0.6 + hash(i)) - cam.x * 0.18) % (W + 80) + W + 80) % (W + 80) - 40 + sw;
    const y = ((hash(i * 5.7) * (H + 40) + T * vy * (0.7 + hash(i * 2.2) * 0.6)) % (H + 40)) - 20, rot = T * 1.6 + i;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
}
function drawLookFx(fx, cam) {
  if (fx === 'shafts') { // light shafts through the kauri crowns
    for (let i = 0; i < 5; i++) {
      const span = W * 1.5, x = ((hash(i * 7.3) * span - cam.x * 0.25) % span + span) % span - 120, w = 46 + hash(i * 1.9) * 70, a = 0.1 + 0.05 * Math.sin(T * 0.7 + i * 2.3);
      const g = ctx.createLinearGradient(0, 0, 0, H * 0.95); g.addColorStop(0, `rgba(255,244,190,${a})`); g.addColorStop(1, 'rgba(255,244,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + w - 150, H * 0.95); ctx.lineTo(x - 150, H * 0.95); ctx.closePath(); ctx.fill();
    }
    drawDrift(cam, ['rgba(255,244,190,.7)'], 14, 10, 4, 1.6); // dust in the light
  } else if (fx === 'mist') { // banks of mist drifting between the hills
    for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) {
      const span = W + 520, x = ((j * 250 + hash(i * 4.1 + j) * 80 + T * (7 + i * 5) - cam.x * (0.08 + i * 0.06)) % span + span) % span - 260;
      ell(x, 330 + i * 62 - cam.y * 0.05, 250, 30 + i * 6, 0, `rgba(255,255,255,${0.2 - i * 0.03})`);
    }
  } else if (fx === 'leaves') drawDrift(cam, ['#7fd36a', '#a8e07a', '#e8c452'], 16, 34, 16, 4.5); // the canopy sheds leaves
  else if (fx === 'petals') drawDrift(cam, ['#fff', '#ffb3c4', '#ffe38a'], 22, 26, 22, 3.6); // meadow petals
}

// =====================================================================
// Foreground: leaves and fern fronds in front of everything, scrolling faster than the ground (depth)
// =====================================================================
const FG = { speed: 1.35, alpha: 0.92, top: 62, bottom: 46 }; // parallax factor of the layer, opacity, how far the leaves hang from the top / stand up from the bottom
let fgCache = null;
function paintForeground(look) {
  const k = bgScale(), c = document.createElement('canvas'); c.width = Math.ceil(LP * k); c.height = Math.ceil(H * k);
  const g = c.getContext('2d'); g.scale(k, k); const old = ctx; ctx = g;
  try {
    const [c0, c1] = (look.plant || LOOKS.default.plant).leaf, dark = shade(c0, 0.55), mid = shade(c0, 0.8);
    for (let i = 0; i < 16; i++) { // leaf clusters hanging from the top edge
      const x = (i + hash(i * 3.3 + 1) * 0.8) / 16 * LP, len = 24 + hash(i * 2.1) * FG.top;
      for (const dx of [0, LP, -LP]) for (let j = 0; j < 4; j++) {
        const a = Math.PI / 2 + (j - 1.5) * 0.5 + (hash(i + j * 7) - 0.5) * 0.3, l = len * (0.7 + hash(i * 5 + j) * 0.5);
        ctx.save(); ctx.translate(x + dx, -6); ctx.rotate(a - Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(14, l * 0.45, 0, l); ctx.quadraticCurveTo(-14, l * 0.45, 0, 0);
        ctx.fillStyle = j % 2 ? dark : mid; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(15,25,10,.7)'; ctx.stroke(); ctx.restore();
      }
    }
    for (let i = 0; i < 12; i++) { // ferns standing up from the bottom edge
      const x = (i + hash(i * 6.1 + 4) * 0.8) / 12 * LP, big = 0.7 + hash(i * 2.7) * 0.6;
      for (const dx of [0, LP, -LP]) for (let j = 0; j < 5; j++) {
        const a = -Math.PI / 2 + (j - 2) * 0.5, l = (FG.bottom + 10) * big * (j % 2 ? 0.85 : 1);
        ctx.save(); ctx.translate(x + dx, H + 6); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(l * 0.5, -10, l, 4); ctx.quadraticCurveTo(l * 0.5, 5, 0, 0);
        ctx.fillStyle = j % 2 ? dark : shade(c1, 0.7); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(15,25,10,.7)'; ctx.stroke(); ctx.restore();
      }
    }
  } finally { ctx = old; }
  return { k, id: look.id, c };
}
function drawForeground(cam) {
  if (G.L.theme === 'cave' || G.def.id === 'w1-f' || G.L.theme === 'fort') return;
  const look = lookFor(G.def);
  if (!fgCache || fgCache.k !== bgScale() || fgCache.id !== look.id) fgCache = paintForeground(look);
  const ox = -((cam.x * FG.speed) % LP); ctx.save(); ctx.globalAlpha = FG.alpha;
  for (let x = ox; x < W; x += LP) ctx.drawImage(fgCache.c, x, 0, LP, H);
  ctx.restore();
}
// Walk-behind bushes (z): drawn in front of Rex, they fade while he stands in them, so a secret can hide there
function drawFgBushes(L, cam) {
  const pl = lookFor(G.def).plant;
  for (const b of L.fgs) {
    const x = b.x - cam.x, y = b.y - cam.y; if (x < -120 || x > W + 120) continue;
    const near = clamp(1 - Math.abs(G.p.x - b.x) / 70, 0, 1) * (Math.abs(G.p.y - b.y) < 80 ? 1 : 0);
    ctx.save(); ctx.globalAlpha = 1 - 0.7 * near; ctx.lineJoin = 'round';
    const blobs = [[-34, -16, 24], [-8, -32, 30], [26, -22, 26], [48, -10, 20], [10, -10, 22], [-22, -4, 18]];
    for (const [dx, dy, r] of blobs) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r + 2.5, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill(); }
    for (const [dx, dy, r] of blobs) circle(x + dx, y + dy, r, shade(pl.bush[0], 0.85));
    for (const [dx, dy, r] of blobs) circle(x + dx - r * 0.25, y + dy - r * 0.3, r * 0.55, pl.bush[1]);
    ctx.restore();
  }
}

// =====================================================================
// The looks
// =====================================================================
const JUNGLE_GROUND = { dirt: ['#a8703c', '#94602f', '#7f5027', '#6c4321'], grass: ['#8fe068', '#4fb33f', '#2f8a2c'], blade: '#5fc048' };
const LOOKS = {
  default: { // the Übungs-Pfad, the fortress, test maps: the original palm jungle
    sky: ['#4fa9e0', '#a9dcef', '#f3efc4'], sun: { x: 800, y: 90, r: 34, glow: '255,240,190', a: 0.55, col: '#fff6d0' }, fx: null,
    layers: [
      { f: 0.12, fy: 0.05, fill: '#a7d3c0', paint: g => hillLayer(g, 300, 70, 1.3, '#a7d3c0', '#c9e6d6', 0) },
      { f: 0.28, fy: 0.12, fill: '#6fb08a', paint: g => hillLayer(g, 360, 55, 4.1, '#6fb08a', '#8cc7a0', 6) },
      { f: 0.5, fy: 0.22, fill: '#2f6e4a', paint: g => jungleLayer(g) },
    ],
    ground: JUNGLE_GROUND, plant: { bush: ['#3f9e48', '#5fc35a'], berry: '#ff6f6f', fern: ['#3f9e48', '#58b94f'], leaf: ['#3f9e48', '#5fc35a'] },
  },
  'w1-1': { // Kauri-Wald: a dark, tall forest; the sun only comes through in shafts
    sky: ['#25584c', '#6aa88a', '#dfe3a4'], sun: null, clouds: false, fx: 'shafts',
    layers: [
      { f: 0.1, fy: 0.04, fill: '#4f8f78', paint: g => hillLayer(g, 330, 60, 2.2, '#4f8f78', '#86bda0', 0) },
      { f: 0.26, fy: 0.1, fill: '#5c7a62', paint: g => kauriLayer(g, 3, 9, 38, 64, '#6f8a6c', '#93ab88', 'rgba(150,200,170,.28)') },
      { f: 0.5, fy: 0.2, fill: '#3a4f3a', paint: g => kauriLayer(g, 8, 6, 62, 104, '#4a4636', '#6d6650', 'rgba(20,60,40,.12)') },
      { f: 0.72, fy: 0.3, fill: '#1f5a36', paint: g => fernBed(g, 478, 30, 5, '#1f5a36', '#2f8a4a', 1) },
    ],
    ground: { dirt: ['#7a5a3e', '#654a31', '#523b27', '#42301f'], grass: ['#6fc46a', '#2f8a4a', '#1d5e36'], blade: '#3f9e56' },
    plant: { bush: ['#2f7e48', '#4aa860'], berry: '#ffb04a', fern: ['#2f8a4a', '#48a85a'], leaf: ['#2f8a4a', '#4aa860'] },
  },
  'w1-2': { // Farn-Hügel: misty hills with tree ferns, snowy peaks far behind
    sky: ['#7fa6c8', '#c7dce6', '#f2efe0'], sun: { x: 740, y: 120, r: 30, glow: '255,255,255', a: 0.4, col: '#fffbe8' }, fx: 'mist',
    layers: [
      { f: 0.08, fy: 0.03, fill: '#a9b6d0', paint: g => mountainLayer(g, 330, 95, 2.7, '#a9b6d0', true) },
      { f: 0.22, fy: 0.1, fill: '#8fb092', paint: g => hillLayer(g, 372, 52, 5.3, '#8fb092', '#bcd6bb', 0) },
      { f: 0.4, fy: 0.16, fill: '#4f8a60', paint: g => treeFernLayer(g, 404, 36, 1.1, 10, '#4f9a6a', '#2f6e48') },
      { f: 0.62, fy: 0.24, fill: '#2f6e48', paint: g => treeFernLayer(g, 446, 26, 6.4, 8, '#3b8458', '#235a3a') },
    ],
    ground: { dirt: ['#9a8466', '#85704f', '#6f5c40', '#5c4c34'], grass: ['#9fdc78', '#62b04a', '#3e8a36'], blade: '#74c05a' },
    plant: { bush: ['#4a9a58', '#74c070'], berry: '#e8e8ff', fern: ['#3f9a58', '#62b868'], leaf: ['#3f9a58', '#62b868'] },
  },
  'w1-3': { // Baumkronen: high in the canopy, bright sky, a sea of tree tops, falling leaves
    sky: ['#2f93e6', '#8fd0f4', '#e6f6ff'], sun: { x: 820, y: 80, r: 40, glow: '255,236,150', a: 0.6, col: '#fff2a8' }, fx: 'leaves',
    layers: [
      { f: 0.1, fy: 0.05, fill: '#74b8a0', paint: g => canopyLayer(g, 360, 24, 1.9, ['#74b8a0', '#8fcfb4', '#b4e4cc'], 30, 26) },
      { f: 0.26, fy: 0.12, fill: '#4aa07a', paint: g => canopyLayer(g, 410, 28, 4.6, ['#3f9670', '#58b088', '#86d0a8'], 36, 30) },
      { f: 0.5, fy: 0.24, fill: '#2f7e5a', paint: g => canopyLayer(g, 462, 24, 7.7, ['#2a7450', '#3f9468', '#6cc08e'], 44, 36) },
    ],
    ground: { dirt: ['#9b5f3a', '#864f2e', '#704025', '#5b331e'], grass: ['#7fe08a', '#35b36a', '#1f8a52'], blade: '#46c27a' },
    plant: { bush: ['#2f9a62', '#58c884'], berry: '#ffd34d', fern: ['#2f9a62', '#4cc07c'], leaf: ['#2f9a62', '#58c884'] },
  },
  'w1-4': { // Weka-Wiese: a golden evening over a flower meadow, the sun low behind the far peaks
    sky: ['#f08a5a', '#f9c58a', '#fff0c4'], sun: { x: 690, y: 255, r: 62, glow: '255,170,80', a: 0.7, col: '#ffe4a0' }, fx: 'petals', cloudCol: 'rgba(255,225,200,.8)',
    layers: [
      { f: 0.07, fy: 0.03, fill: '#b9a2c4', paint: g => mountainLayer(g, 340, 90, 4.2, '#b9a2c4', true) },
      { f: 0.2, fy: 0.08, fill: '#c8c476', paint: g => meadowLayer(g, 380, 46, 3.6, '#c8c476', '#e4e29a', 90, ['#ff8aa0', '#fff', '#ffe27a']) },
      { f: 0.42, fy: 0.16, fill: '#8aae48', paint: g => { meadowLayer(g, 430, 34, 8.1, '#8aae48', '#bfd870', 140, ['#ff6f8a', '#fff', '#ffd34d', '#b58cff']); flaxLayer(g, 430, 34, 8.1, 9, '#3f6a30', '#58883c'); } },
      { f: 0.64, fy: 0.26, fill: '#6a9a38', paint: g => { hillLayer(g, 478, 22, 2.4, '#6a9a38', '#9cc858', 0); flaxLayer(g, 478, 22, 2.4, 7, '#2f5a28', '#46782f'); } },
    ],
    ground: { dirt: ['#c99b5a', '#b4864a', '#9c703b', '#845c30'], grass: ['#c6ea6a', '#8ec93c', '#5f9a2a'], blade: '#a6d84a', flowers: ['#ff7a8a', '#fff', '#ffd34d', '#b58cff'] },
    plant: { bush: ['#6a9a38', '#9cc858'], berry: '#ff6f8a', fern: ['#5a8a34', '#86b848'], leaf: ['#5a8a34', '#86b848'] },
  },
};
for (const k in LOOKS) LOOKS[k].id = k;
// Cave palettes: the stump caves use `default`; every bonus level is a cave of its own (backdrop gradient, rock teeth, glow-worm colour, rock, moss).
const CAVES = {
  default: { bg: ['#141a2c', '#1d2438', '#121624'], teeth: ['#252c43', '#2d3550'], glow: '120,230,255', rock: ['#7a7088', '#655d74', '#544d62', '#453f52'], moss: ['#86d6b8', '#4a9a84', '#2f6e60'], blade: '#5fb89a' },
  bonus1: { bg: ['#10202c', '#183040', '#0d1a24'], teeth: ['#1f3446', '#28435a'], glow: '110,240,210', rock: ['#6f8590', '#5b707c', '#4a5e69', '#3b4d57'], moss: ['#9ff0d0', '#4fb89a', '#2f7a68'], blade: '#6fd4b4' }, // Glühwurm-Grotte: teal
  bonus2: { bg: ['#2a1a14', '#3a2418', '#1e120e'], teeth: ['#42281c', '#553520'], glow: '255,200,90', rock: ['#9a7a62', '#826450', '#6c5242', '#58423a'], moss: ['#f0dc84', '#c0a844', '#80702a'], blade: '#d8c464' }, // Weka-Schatzkammer: warm gold
  bonus3: { bg: ['#10241c', '#183428', '#0e1c16'], teeth: ['#1f3a2c', '#2a4c3a'], glow: '160,255,150', rock: ['#76866c', '#627358', '#506046', '#40503a'], moss: ['#b4f08c', '#6cc84c', '#3e8a30'], blade: '#8ae060' }, // Hüpf-Höhle: fern green
  bonus4: { bg: ['#1e1630', '#2a2044', '#150f24'], teeth: ['#2e2450', '#3a2e62'], glow: '215,160,255', rock: ['#8478a0', '#6e6488', '#5a5272', '#48425e'], moss: ['#d4b8ff', '#9672d8', '#5f419c'], blade: '#b490f0' }, // Lianen-Grotte: violet
};
const caveFor = def => CAVES[def && def.id] || CAVES.default;
function lookFor(def) { return (def && LOOKS[def.id]) || LOOKS.default; }
