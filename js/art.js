'use strict';
// Shared art helpers copied from Dino-Advent (scenery.js): gradients, shading, outlines, glow.
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  if (f >= 1) { const k = f - 1; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= f; g *= f; b *= f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function vgrad(y0, y1, c0, c1, c2) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); if (c2) { g.addColorStop(0.5, c1); g.addColorStop(1, c2); } else g.addColorStop(1, c1); return g; }
function hgrad(x0, x1, c0, c1, c2) { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, c0); if (c2) { g.addColorStop(0.5, c1); g.addColorStop(1, c2); } else g.addColorStop(1, c1); return g; }
function shadow(x, y, w, a = 0.3) { ell(x, y, w, w * 0.18, 0, `rgba(0,0,0,${a})`); }
function ridge(x, seed, f = [2, 5, 11, 23], a = [0.5, 0.26, 0.15, 0.09]) {
  let v = 0; for (let i = 0; i < f.length; i++) v += a[i] * Math.sin(x / LP * Math.PI * 2 * f[i] + seed * (i + 1.7));
  return v;
}
const glowCache = {};
function glow(x, y, r, rgb, a) {
  if (LOWFX || a <= 0) return;
  let c = glowCache[rgb];
  if (!c) { c = glowCache[rgb] = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.4, `rgba(${rgb},.35)`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.drawImage(c, x - r, y - r, r * 2, r * 2); ctx.restore();
}
let LOWFX = false;
const outlinePool = {};
function outlined(key, x, y, bx, by, bw, bh, fn, alpha = 1, lw = 2.6, rim = null) { // rim: colour of a thin light edge on the upper left (Rex warm, hazards red-orange)
  if (alpha <= 0) return;
  const m = ctx.getTransform(), k = Math.min(3, Math.hypot(m.a, m.b) || 1);
  if (LOWFX || k * bw > 1600) { ctx.globalAlpha = alpha; fn(); ctx.globalAlpha = 1; return; }
  const pad = lw + 2, X = x + bx - pad, Y = y + by - pad, Wd = bw + pad * 2, Ht = bh + pad * 2;
  const cw = Math.ceil(Wd * k), ch = Math.ceil(Ht * k);
  let P = outlinePool[key];
  if (!P) P = outlinePool[key] = { a: document.createElement('canvas'), b: document.createElement('canvas') };
  for (const c of [P.a, P.b]) if (c.width < cw || c.height < ch) { c.width = Math.max(c.width, cw); c.height = Math.max(c.height, ch); }
  const ca = P.a.getContext('2d'), cb = P.b.getContext('2d');
  ca.setTransform(1, 0, 0, 1, 0, 0); ca.clearRect(0, 0, cw + 2, ch + 2);
  const old = ctx; ctx = ca; ctx.setTransform(k, 0, 0, k, -X * k, -Y * k); ctx.globalAlpha = 1;
  try { fn(); } finally { ctx = old; }
  cb.setTransform(1, 0, 0, 1, 0, 0); cb.globalCompositeOperation = 'source-over'; cb.clearRect(0, 0, cw + 2, ch + 2);
  cb.drawImage(P.a, 0, 0); cb.globalCompositeOperation = 'source-in'; cb.fillStyle = '#1b120c'; cb.fillRect(0, 0, cw, ch); cb.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.globalAlpha = alpha;
  const nO = bw * bh * k * k > 60000 ? 4 : 6, rO = nO === 4 ? lw * 1.2 : lw; // big sprites (the bosses) use fewer outline stamps: it is the costliest draw in a fight
  for (let i = 0; i < nO; i++) { const a = i / nO * Math.PI * 2 + (nO === 4 ? Math.PI / 4 : 0); ctx.drawImage(P.b, 0, 0, cw, ch, X + Math.cos(a) * rO, Y + Math.sin(a) * rO, cw / k, ch / k); }
  ctx.drawImage(P.a, 0, 0, cw, ch, X, Y, cw / k, ch / k);
  if (rim) { // sprite minus itself shifted down-right = a lit edge strip, tinted and laid over the sprite
    const C = P.c || (P.c = document.createElement('canvas')); if (C.width < cw || C.height < ch) { C.width = Math.max(C.width, cw); C.height = Math.max(C.height, ch); }
    const cc = C.getContext('2d'); cc.setTransform(1, 0, 0, 1, 0, 0); cc.globalCompositeOperation = 'source-over'; cc.clearRect(0, 0, cw + 2, ch + 2);
    cc.drawImage(P.a, 0, 0, cw, ch, 0, 0, cw, ch); cc.globalCompositeOperation = 'destination-out'; cc.drawImage(P.a, 0, 0, cw, ch, 2.4 * k, 2.4 * k, cw, ch);
    cc.globalCompositeOperation = 'source-in'; cc.fillStyle = rim; cc.fillRect(0, 0, cw, ch); cc.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha * 0.75; ctx.drawImage(C, 0, 0, cw, ch, X, Y, cw / k, ch / k);
  }
  ctx.restore();
}
// bounding boxes are in unscaled character units; flip mirrors x
function hslHex(h, sat, l) { l /= 100; const a = sat / 100 * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12, c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * c).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; }
const FIRES = [
  { n: 'Orange', cost: 0, a: '255,190,60', b: '255,80,10', c: '255,40,0', fl: ['#fff3b0', '#ffa628', '#ff4a10'], ball: '#ff8a20', glow: '255,140,30' },
  { n: 'Blau', cost: 200, a: '130,200,255', b: '40,100,255', c: '0,30,200', fl: ['#e6f4ff', '#5fb0ff', '#2a50ff'], ball: '#4a90ff', glow: '80,150,255' },
  { n: 'Lila', cost: 450, a: '225,160,255', b: '150,50,230', c: '90,0,160', fl: ['#f6e6ff', '#c070ff', '#8a30e0'], ball: '#b060ff', glow: '170,90,255' },
  { n: 'Grün', gift: 3, a: '170,255,150', b: '60,200,60', c: '0,120,20', fl: ['#f0ffe6', '#7aff7a', '#2ab52a'], ball: '#4adf4a', glow: '90,230,90' },
  { n: 'Rosa', gift: 9, a: '255,190,225', b: '240,90,170', c: '170,20,100', fl: ['#fff0f8', '#ff9ad0', '#e0409a'], ball: '#ff70b8', glow: '255,120,190' },
  { n: 'Gold', gift: 15, a: '255,240,150', b: '255,190,30', c: '200,120,0', fl: ['#fffbe0', '#ffe066', '#e8a317'], ball: '#ffd034', glow: '255,215,80' },
  { n: 'Regenbogen', gift: 19, rainbow: true, a: '255,200,100', b: '255,80,80', c: '200,0,60', fl: ['#fff', '#ff9a3c', '#ff4a8a'], ball: '#ff8a20', glow: '255,160,80' },
];
const JACKETS = [
  { n: 'Rot', cost: 0, jac: ['#f26a5e', '#e0473c', '#a82e26'], scarf: '#2e9e5b', scarfD: 'rgba(15,70,35,.5)', zip: '#ffd34d', pocket: 'rgba(120,20,20,.55)' },
  { n: 'Gelb', cost: 0, jac: ['#ffd65c', '#f5b324', '#c2800e'], scarf: '#2f8fd6', scarfD: 'rgba(15,50,100,.5)', zip: '#fff4c8', pocket: 'rgba(140,80,0,.55)' },
  { n: 'Blau', cost: 150, jac: ['#6aa8f2', '#3a7ee0', '#22549e'], scarf: '#ffb02e', scarfD: 'rgba(120,70,0,.5)', zip: '#fff', pocket: 'rgba(20,40,100,.55)' },
  { n: 'Grün', cost: 150, jac: ['#7fd67a', '#46ad4a', '#2a7a30'], scarf: '#e53935', scarfD: 'rgba(110,10,10,.5)', zip: '#ffe08a', pocket: 'rgba(20,70,20,.55)' },
  { n: 'Lila', cost: 250, jac: ['#c49af0', '#9a5ed8', '#6a34a8'], scarf: '#ffd34d', scarfD: 'rgba(120,90,0,.5)', zip: '#fff', pocket: 'rgba(60,20,100,.55)' },
  { n: 'Nacht', cost: 300, jac: ['#5a6aa8', '#34407a', '#1c2450'], scarf: '#40c4ff', scarfD: 'rgba(0,60,100,.5)', zip: '#ffd34d', pocket: 'rgba(0,0,30,.55)' },
  { n: 'Weihnacht', cost: 400, jac: ['#e85a5a', '#c62828', '#8a1414'], scarf: '#ffffff', scarfD: 'rgba(160,160,170,.6)', zip: '#ffffff', pocket: 'rgba(255,255,255,.6)' },
  { n: 'Gold', cost: 600, jac: ['#ffe680', '#f0c030', '#b08010'], scarf: '#c62828', scarfD: 'rgba(100,10,10,.5)', zip: '#fff8d0', pocket: 'rgba(120,80,0,.55)' },
];
const CHILI_ITEMS = [{ n: 'Ohne', cost: 0 }, { n: 'Schleife', cost: 80, k: 'bow' }, { n: 'Halstuch', cost: 120, k: 'scarf' }, { n: 'Mini-Mütze', cost: 150, k: 'santa' }, { n: 'Sonnenbrille', cost: 200, k: 'glasses' }, { n: 'Rucksack', cost: 250, k: 'pack' }, { n: 'Blumenkranz', cost: 300, k: 'flowers' }];
function fireOf(i) { const f = FIRES[i] || FIRES[0]; if (!f.rainbow) return f; const h = (T * 90) % 360, a = hslHex(h, 100, 78), b = hslHex(h, 100, 56), c = hslHex(h, 100, 36); return Object.assign({}, f, { a: rgbStr(a), b: rgbStr(b), c: rgbStr(c), fl: [hslHex(h, 100, 94), a, b], ball: b, glow: rgbStr(b) }); }
function obox(s, flip, x0, x1, y0, y1) { return flip ? [-x1 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s] : [x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s]; }
function oRex(x, y, s, ph, jaw, o = {}) { const [bx, by, bw, bh] = obox(s, o.flip, -134, o.fire ? 152 : 132, o.rider ? (o.hat || o.hat2 ? -214 : -186) : -142, 14); const a = o.alpha == null ? 1 : o.alpha; outlined('rex', x, y, bx, by, bw, bh, () => drawRex(x, y, s, ph, jaw, Object.assign({}, o, { alpha: null })), a, 2.6, '#fff0b8'); }
function oRaptor(x, y, s, ph, flip, o = {}) { const [bx, by, bw, bh] = obox(s, flip, -118, 90, o.crown ? -128 : -128, 6); const a = o.alpha == null ? 1 : Math.max(0, o.alpha); outlined(o.crown ? 'boss' : 'raptor', x, y, bx, by, bw, bh, () => drawRaptor(x, y, s, ph, flip, Object.assign({}, o, { alpha: null })), a, 2.6, '#ff7a4a'); }
function oCompy(x, y, s, ph, flip, o = {}) { const [bx, by, bw, bh] = obox(s, flip, -46, 38, -56, 4); const a = o.alpha == null ? 1 : Math.max(0, o.alpha); outlined('compy', x, y, bx, by, bw, bh, () => drawCompy(x, y, s, ph, flip, { flat: o.flat, tone: o.tone }), a, 2.6, '#ff7a4a'); }
const LP = 1920;
function oPtero(x, y, s, ph, flip, o = {}) { const [bx, by, bw, bh] = obox(s, flip, -52, 68, -64, 56); const a = o.alpha == null ? 1 : Math.max(0, o.alpha); outlined('ptero', x, y, bx, by, bw, bh, () => drawPtero(x, y, s, ph, flip, Object.assign({}, o, { alpha: null })), a, 2.6, '#ff7a4a'); } // passes colour options through (Dino-Abenteuer)
