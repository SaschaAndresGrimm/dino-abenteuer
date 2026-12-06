// Fern fortress backdrop (Frostzahn's castle): an icy dusk with moon, aurora and far peaks, a stone curtain wall with towers, frost-blue
// roofs, glowing windows, flickering torches, waving banners and drifting mist. The stone is painted once (fortCache); lights, flags,
// banners, aurora and mist are drawn live. Parallax: peaks 0.1, wall 0.38 (FORTBG.f).
const FORTBG = { span: 960, wy: 200, f: 0.38, towers: [{ x: 150, top: -140 }, { x: 570, top: -112 }], torches: [250, 400, 720, 880], banners: [320, 470, 790], windows: [360, 680, 840, 930] };
let fortCache = null;
function fortBlocks(g, x0, y0, x1, y1, base) { // courses of stone blocks (60 px wide, offset every other row so the span repeats seamlessly)
  g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
  for (let r = 0, y = y0; y < y1; r++, y += 24) for (let x = x0 - (r % 2) * 30 - 60; x < x1 + 60; x += 60) {
    const h = hash(r * 17.3 + x * 0.113 + base.length);
    g.fillStyle = h < 0.5 ? `rgba(255,255,255,${0.02 + h * 0.1})` : `rgba(10,16,40,${0.02 + (h - 0.5) * 0.14})`; g.fillRect(x + 1, y + 1, 58, 22);
    g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x + 1, y + 1, 58, 2); // lit top edge of every block
  }
  g.strokeStyle = 'rgba(14,20,44,.34)'; g.lineWidth = 2; g.beginPath();
  for (let r = 0, y = y0; y < y1; r++, y += 24) { g.moveTo(x0, y); g.lineTo(x1, y); for (let x = x0 - (r % 2) * 30 - 60; x < x1 + 60; x += 60) { g.moveTo(x, y); g.lineTo(x, y + 24); } }
  g.stroke(); g.restore();
}
function paintFortWall(g) { // one span of curtain wall with two towers; the wall top is at FORTBG.wy
  const { span, wy } = FORTBG, bot = H + wy, old = ctx; ctx = g;
  try {
    g.fillStyle = vgrad(wy, bot, '#939bb0', '#737a90', '#4c5269'); g.fillRect(0, wy, span, bot - wy); fortBlocks(g, 0, wy + 6, span, bot, 'wall');
    g.fillStyle = '#b9c1d2'; g.fillRect(0, wy, span, 7); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, wy + 7, span, 4); // the walkway lip and its shadow
    for (let x = 0; x < span; x += 48) { // battlements with snow caps
      g.fillStyle = hgrad(x + 6, x + 34, '#a7aec0', '#8a91a6'); g.fillRect(x + 6, wy - 26, 28, 28); g.fillStyle = 'rgba(14,20,44,.3)'; g.fillRect(x + 6, wy - 26, 2, 28); g.fillRect(x + 32, wy - 26, 2, 28);
      ell(x + 20, wy - 26, 16, 5, 0, '#f2f8ff'); ell(x + 15, wy - 29, 8, 3, 0, '#ffffff');
    }
    for (let x = 6; x < span; x += 24) if (hash(x * 0.31) < 0.6) { const l = 7 + hash(x * 1.7) * 14; g.beginPath(); g.moveTo(x - 3, wy + 10); g.lineTo(x + 0.5, wy + 10 + l); g.lineTo(x + 3, wy + 10); g.closePath(); g.fillStyle = vgrad(wy + 10, wy + 10 + l, '#f2fbff', '#9fd0ee'); g.fill(); } // icicles under the lip
    for (const x of FORTBG.windows) { // arrow slits with a warm light behind them
      g.fillStyle = '#1b2036'; rr(x - 7, wy + 50, 14, 38, 7); g.fill(); g.fillStyle = vgrad(wy + 52, wy + 86, '#ffd98a', '#ff9a40'); rr(x - 4.5, wy + 53, 9, 32, 4.5); g.fill();
      g.strokeStyle = 'rgba(14,20,44,.5)'; g.lineWidth = 2; rr(x - 8, wy + 49, 16, 40, 8); g.stroke();
    }
    FORTBG.towers.forEach(({ x, top }, ti) => { // towers: stone, a frost-blue cone roof, a lit window
      const y0 = wy + top, w = 100;
      g.fillStyle = hgrad(x - w / 2, x + w / 2, '#a2a9bd', '#8087a0', '#60677f'); g.fillRect(x - w / 2, y0, w, bot - y0); fortBlocks(g, x - w / 2, y0 + 4, x + w / 2, bot, 'tower' + ti);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x - w / 2, y0, 8, bot - y0); g.fillStyle = 'rgba(8,12,34,.25)'; g.fillRect(x + w / 2 - 12, y0, 12, bot - y0);
      g.fillStyle = '#b9c1d2'; g.fillRect(x - w / 2 - 6, y0, w + 12, 9); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - w / 2 - 6, y0 + 9, w + 12, 4); // the platform under the roof
      g.beginPath(); g.moveTo(x - w / 2 - 6, y0); g.lineTo(x, y0 - 88); g.lineTo(x + w / 2 + 6, y0); g.closePath(); g.fillStyle = hgrad(x - 56, x + 56, '#7fa2d4', '#4f78b4', '#34548a'); g.fill();
      g.strokeStyle = 'rgba(14,24,56,.55)'; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = 'rgba(14,24,56,.25)'; g.lineWidth = 1.5; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * 9, y0 - 80 + Math.abs(k) * 12); g.lineTo(x + k * 18, y0 - 2); g.stroke(); }
      g.beginPath(); g.moveTo(x - 20, y0 - 55); g.quadraticCurveTo(x - 6, y0 - 70, x, y0 - 88); g.quadraticCurveTo(x - 4, y0 - 60, x - 12, y0 - 44); g.closePath(); g.fillStyle = '#f2f8ff'; g.fill(); // snow on the roof
      g.strokeStyle = '#3a4258'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y0 - 88); g.lineTo(x, y0 - 118); g.stroke(); // the flagpole
      g.fillStyle = '#20263c'; g.beginPath(); g.moveTo(x - 14, y0 + 64); g.lineTo(x - 14, y0 + 40); g.quadraticCurveTo(x, y0 + 22, x + 14, y0 + 40); g.lineTo(x + 14, y0 + 64); g.closePath(); g.fill(); // arched window
      g.fillStyle = vgrad(y0 + 28, y0 + 62, '#ffe3a0', '#ff9a40'); g.beginPath(); g.moveTo(x - 10, y0 + 62); g.lineTo(x - 10, y0 + 42); g.quadraticCurveTo(x, y0 + 30, x + 10, y0 + 42); g.lineTo(x + 10, y0 + 62); g.closePath(); g.fill();
      g.strokeStyle = '#20263c'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y0 + 32); g.lineTo(x, y0 + 62); g.moveTo(x - 10, y0 + 50); g.lineTo(x + 10, y0 + 50); g.stroke();
      ell(x, y0 + 66, 20, 3.6, 0, 'rgba(240,248,255,.9)'); // snow on the sill
    });
  } finally { ctx = old; }
}
function paintFortFar(g) { // the far side: snowy peaks and pointed spires of the castle behind them (LP wide, seamless)
  const old = ctx; ctx = g;
  try {
    mountainLayer(g, 318, 118, 9, '#51668f', true); mountainLayer(g, 372, 84, 4, '#3f5379', true);
    g.fillStyle = 'rgba(40,56,92,.88)';
    for (let i = 0; i < 6; i++) { const x = 160 + i * 300 + hash(i * 5.1) * 90, w = 22 + hash(i * 2.7) * 12, y = 250 - hash(i * 8.3) * 40; g.fillRect(x - w / 2, y, w, 200); g.beginPath(); g.moveTo(x - w / 2 - 5, y); g.lineTo(x, y - 54 - hash(i) * 20); g.lineTo(x + w / 2 + 5, y); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,214,140,.7)'; g.fillRect(x - 2, y + 22, 4, 9); g.fillStyle = 'rgba(40,56,92,.88)'; }
  } finally { ctx = old; }
}
function fortFlame(x, y, s, seed) { // a flickering flame: three nested tongues with a glow
  const fl = 1 + Math.sin(T * 18 + seed) * 0.12 + Math.sin(T * 31 + seed * 2) * 0.08, sw = Math.sin(T * 9 + seed) * 3 * s;
  glow(x, y - 12 * s, 56 * s * fl, '255,150,50', 0.55); glow(x, y - 12 * s, 120 * s, '255,170,80', 0.16 + Math.sin(T * 13 + seed) * 0.03);
  for (const [k, c] of [[1, '#ff7a22'], [0.68, '#ffc24a'], [0.36, '#fff1b0']]) { ctx.beginPath(); ctx.moveTo(x - 7 * s * k, y); ctx.bezierCurveTo(x - 9 * s * k, y - 11 * s * k * fl, x - 2 * s * k + sw * k, y - 16 * s * k * fl, x + sw * k, y - 27 * s * k * fl); ctx.bezierCurveTo(x + 5 * s * k + sw * k, y - 15 * s * k, x + 9 * s * k, y - 9 * s * k, x + 7 * s * k, y); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); }
  for (let i = 0; i < 3; i++) { const t = (T * 0.8 + i / 3 + seed) % 1; circle(x + Math.sin(t * 6 + i + seed) * 9, y - 14 * s - t * 60, 1.8 * (1 - t) + 0.4, `rgba(255,${190 - i * 20},80,${1 - t})`); } // embers
}
function drawFortBackdrop(cam) {
  const k = bgScale(), { span, wy, f } = FORTBG;
  if (!fortCache || fortCache.k !== k) {
    const mk = (w, h, fn) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d'); g.scale(k, k); fn(g); return c; };
    fortCache = { k, wall: mk(span, H + wy, paintFortWall), far: mk(LP, H, paintFortFar) };
  }
  ctx.fillStyle = vgrad(0, H, '#1c2848', '#43639a', '#9db8d6', '#dbe6f0'); ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) { const a = 0.35 + 0.4 * Math.sin(T * (1 + hash(i) * 2) + i), y = hash(i * 5.3) * 200; circle(hash(i * 3.7) * W, y, 0.8 + hash(i * 7.1) * 1.1, `rgba(255,255,255,${a * (1 - y / 230)})`); } // stars
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; // aurora curtains
  for (const [i, c0, c1, y0] of [[0, 'rgba(110,255,200,', 'rgba(70,200,255,', 40], [1, 'rgba(170,140,255,', 'rgba(110,200,255,', 78]]) {
    const top = x => y0 + Math.sin(x * 0.008 + T * 0.35 + i * 2) * 26 + Math.sin(x * 0.021 + T * 0.6 + i) * 9; const gr = ctx.createLinearGradient(0, y0 - 40, 0, y0 + 130); gr.addColorStop(0, c0 + '0)'); gr.addColorStop(0.35, c0 + (0.22 - i * 0.06) + ')'); gr.addColorStop(1, c1 + '0)');
    ctx.beginPath(); ctx.moveTo(0, top(0)); for (let x = 0; x <= W; x += 24) ctx.lineTo(x, top(x)); for (let x = W; x >= 0; x -= 24) ctx.lineTo(x, top(x) + 100 + Math.sin(x * 0.03 + T + i) * 24); ctx.closePath(); ctx.fillStyle = gr; ctx.fill();
  }
  ctx.restore();
  glow(800, 92, 170, '225,238,255', 0.4); circle(800, 92, 31, '#f4f8ff'); ell(791, 85, 8, 6, 0, 'rgba(150,170,200,.4)'); ell(808, 100, 6, 5, 0, 'rgba(150,170,200,.35)'); ell(812, 80, 4, 3.4, 0, 'rgba(150,170,200,.3)'); // the moon
  const fx = -((cam.x * 0.1) % LP); for (let x = fx; x < W; x += LP) ctx.drawImage(fortCache.far, x, 120 - cam.y * 0.05, LP, H);
  const oy = 250 - cam.y * 0.15, base = -((cam.x * f) % span);
  for (let x = base; x < W; x += span) ctx.drawImage(fortCache.wall, x, oy - wy, span, H + wy);
  for (let x = base; x < W + span; x += span) { // live parts of every span
    for (const { x: tx, top } of FORTBG.towers) { // windows glow, pennants wave
      const wxx = x + tx, wyy = oy + top; if (wxx < -80 || wxx > W + 80) continue;
      glow(wxx, wyy + 52, 38 + Math.sin(T * 7 + tx) * 3, '255,190,100', 0.5);
      const w = Math.sin(T * 3 + tx) * 3, fy = oy + top - 118; ctx.beginPath(); ctx.moveTo(wxx, fy); ctx.quadraticCurveTo(wxx + 18, fy + 4 + w, wxx + 36, fy + 12); ctx.quadraticCurveTo(wxx + 18, fy + 18 - w, wxx, fy + 22); ctx.closePath(); ctx.fillStyle = '#9fd8ff'; ctx.fill(); ctx.strokeStyle = 'rgba(20,30,60,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    for (const wx of FORTBG.windows) if (x + wx > -60 && x + wx < W + 60) glow(x + wx, oy + 69, 24, '255,190,100', 0.4 + Math.sin(T * 9 + wx) * 0.05);
    for (const bx of FORTBG.banners) { // a frost banner with an ice crystal swaying on the wall
      const px = x + bx; if (px < -40 || px > W + 40) continue; const sw = Math.sin(T * 1.6 + bx) * 4, y0 = oy + 24;
      ctx.fillStyle = '#2a3552'; ctx.fillRect(px - 20, y0 - 5, 40, 5);
      ctx.beginPath(); ctx.moveTo(px - 16, y0); ctx.lineTo(px + 16, y0); ctx.lineTo(px + 16 + sw, y0 + 76); ctx.lineTo(px + sw, y0 + 62); ctx.lineTo(px - 16 + sw, y0 + 76); ctx.closePath(); ctx.fillStyle = vgrad(y0, y0 + 76, '#5b86c8', '#3b5f9c'); ctx.fill(); ctx.strokeStyle = 'rgba(14,24,56,.55)'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + sw * 0.3, y0 + 12); ctx.lineTo(px + 8 + sw * 0.4, y0 + 30); ctx.lineTo(px + sw * 0.5, y0 + 50); ctx.lineTo(px - 8 + sw * 0.4, y0 + 30); ctx.closePath(); ctx.fillStyle = '#e8f6ff'; ctx.fill(); ctx.strokeStyle = 'rgba(14,24,56,.4)'; ctx.stroke();
    }
    for (const [i, tx] of FORTBG.torches.entries()) { // wall torches
      const px = x + tx; if (px < -60 || px > W + 60) continue; const y0 = oy + 62;
      ctx.fillStyle = '#2a2f40'; ctx.fillRect(px - 2.5, y0, 5, 18); ctx.beginPath(); ctx.moveTo(px - 11, y0 - 8); ctx.lineTo(px + 11, y0 - 8); ctx.lineTo(px + 6, y0 + 4); ctx.lineTo(px - 6, y0 + 4); ctx.closePath(); ctx.fillStyle = '#3a4054'; ctx.fill(); ctx.strokeStyle = '#161a28'; ctx.lineWidth = 2; ctx.stroke();
      fortFlame(px, y0 - 8, 1, tx + i);
    }
  }
  // drifting mist along the foot of the wall, then the cold veil and a vignette
  for (let i = 0; i < 5; i++) { const mx = ((i * 260 + T * (7 + i * 2) - cam.x * 0.2) % (W + 400) + W + 400) % (W + 400) - 200; ell(mx, oy + 120 + i * 24, 220, 26, 0, 'rgba(225,238,250,.16)'); }
  ctx.fillStyle = 'rgba(60,85,130,.16)'; ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, W * 0.72); vg.addColorStop(0, 'rgba(8,14,36,0)'); vg.addColorStop(1, 'rgba(8,14,36,.42)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
