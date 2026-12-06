// Set dressing: small things that live on and in the ground so no level is an empty stage. Pure decoration (no collision, nothing
// gameplay-relevant): placed from the tile grid with hash(), so a level always looks the same; built once per area (L.props).
// Stones, mushrooms, flowers, sprouts, fallen logs and dinosaur ribs on jungle ground, crystals and stalagmites in caves, ice crystals
// on the fortress; vines hang over thawed cliffs, icicles under frozen ledges; butterflies visit the flowers. Fossils sit inside the dirt
// (paintGround, `fossilAt`).
const PROP_KITS = { // kind: weight, per look (level id); jungle ground falls back to `jungle`
  jungle: { rock: 0.3, flower: 0.3, shroom: 0.1, sprout: 0.25, rib: 0.05 },
  'w1-1': { shroom: 0.3, log: 0.15, rock: 0.2, sprout: 0.25, rib: 0.1 },
  'w1-2': { rock: 0.32, flower: 0.18, rib: 0.14, sprout: 0.16, log: 0.2 },
  'w1-3': { shroom: 0.3, sprout: 0.26, flower: 0.14, log: 0.12, rock: 0.18 },
  'w1-4': { flower: 0.55, rock: 0.14, rib: 0.1, sprout: 0.21 },
  cave: { crystal: 0.5, stalagmite: 0.5 },
  fort: { icecrystal: 0.6, rock: 0.4 },
};
const PROP_DENSITY = 0.5, FOSSIL_P = 0.07, AMBIENT_FLOWER_LOOKS = ['uebung', 'w1-2', 'w1-4'];
// Honest dressing: the game teaches "spikes hurt" (hedgehog, Zack's icicles) and has no spike tiles, so nothing pointy or bulky may
// stand on the line Rex walks. Those props go on a back plane: drawn before the tiles, smaller, a bit higher (they stand further back,
// the grass lip hides their foot) and hazed towards the backdrop. Only low, soft things (pebbles, flowers, sprouts, mushrooms) stay in front.
const BACK_PROPS = new Set(['rib', 'log', 'stalagmite', 'crystal', 'icecrystal']);
const BACKPROP = { scale: 0.78, lift: 7, haze: 0.42 };
const BLOSSOMS = ['#ff7a8a', '#ffd34d', '#ffffff', '#b78cff'];
function fossilAt(tx, ty, depth, look) { // 0 = none; 1 ammonite, 2 bone, 3 fish, 4 amber with a bug, 5 cave crystals
  if (depth < 1 || look === 'fort') return 0;
  if (hash(tx * 12.9898 + ty * 78.233) > (look.startsWith('cave') ? FOSSIL_P * 0.8 : FOSSIL_P)) return 0;
  return look.startsWith('cave') ? 5 : 1 + Math.floor(hash(tx * 3.3 + ty * 1.1) * 4);
}
// Fossils are imprints, not objects: drawn in a pale and a dark tone of the dirt itself (no ink outline, no shine), so they sit back in
// the wall and never read as something to pick up. The amber is a dull brown inlay, never the orange of the amber Rex collects.
function paintFossil(kind, base, glowRgb) { // drawn inside a ground tile (local 0..48), part of the clip of paintGround
  const INK = shade(base, 0.58), bone = shade(base, 1.42), line = (w, c) => { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; };
  ctx.save(); ctx.globalAlpha = 0.85;
  if (kind === 1) { // ammonite
    ctx.beginPath(); for (let a = 0; a < 12.5; a += 0.25) { const r = 1.5 + a * 0.82; ctx.lineTo(24 + Math.cos(a) * r, 26 + Math.sin(a) * r); } line(6.5, INK); ctx.stroke(); line(3.6, bone); ctx.stroke();
    ctx.beginPath(); for (let a = 0; a < 12.5; a += 0.25) { const r = 1.5 + a * 0.82; ctx.lineTo(24 + Math.cos(a) * r, 26 + Math.sin(a) * r); } line(1.2, shade(base, 0.7)); ctx.stroke();
  } else if (kind === 2) { // a bone with two knobs at each end
    ctx.save(); ctx.translate(24, 27); ctx.rotate(-0.28); ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); line(8, INK); ctx.stroke(); line(4.6, bone); ctx.stroke();
    for (const [x, y] of [[-16, -3.5], [-16, 3.5], [16, -3.5], [16, 3.5]]) { circle(x, y, 4.6, INK); circle(x, y, 3.1, bone); } ctx.restore();
  } else if (kind === 3) { // fish skeleton
    ctx.beginPath(); ctx.moveTo(12, 26); ctx.lineTo(36, 26); line(5, INK); ctx.stroke(); line(2.2, bone); ctx.stroke();
    for (let i = 0; i < 4; i++) { const x = 17 + i * 5.5; ctx.beginPath(); ctx.moveTo(x, 19); ctx.lineTo(x, 33); line(4.4, INK); ctx.stroke(); line(1.8, bone); ctx.stroke(); }
    circle(10, 26, 6.2, INK); circle(10, 26, 4.5, bone); circle(8.4, 25, 1.5, INK);
    ctx.beginPath(); ctx.moveTo(36, 26); ctx.lineTo(43, 20); ctx.lineTo(43, 32); ctx.closePath(); ctx.fillStyle = bone; ctx.fill(); line(1.8, INK); ctx.stroke();
  } else if (kind === 4) { // amber with a little bug inside
    ell(24, 26, 12.5, 9.5, 0.2, INK); ell(24, 26, 10.8, 7.8, 0.2, vgrad(18, 34, '#a2774a', '#7f5530', '#6a4526'));
    ell(26, 27, 3.2, 1.9, 0.3, '#3e2612'); circle(30, 26, 1.7, '#3e2612'); line(1, '#3e2612'); ctx.beginPath(); ctx.moveTo(24, 28); ctx.lineTo(22, 31); ctx.moveTo(27, 28); ctx.lineTo(28, 31); ctx.stroke();
  } else { // crystals in cave rock: a glowing cluster
    glow(24, 28, 22, glowRgb || '120,230,255', 0.45);
    for (const [x, h, w, a] of [[17, 15, 5, -0.25], [26, 20, 6, 0.05], [34, 13, 4.6, 0.3]]) { ctx.save(); ctx.translate(x, 36); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w * 0.75, -h * 0.75); ctx.lineTo(0, -h); ctx.lineTo(w * 0.75, -h * 0.75); ctx.lineTo(w, 0); ctx.closePath(); ctx.fillStyle = `rgb(${glowRgb || '120,230,255'})`; ctx.fill(); line(2, INK); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-w * 0.35, -3); ctx.lineTo(-w * 0.3, -h * 0.7); line(1.6, 'rgba(255,255,255,.7)'); ctx.stroke(); ctx.restore(); }
  }
  ctx.restore();
}
// ---------- placing ----------
function propKitFor(L) {
  if (L.theme === 'cave') return PROP_KITS.cave;
  if (L.theme === 'fort') return PROP_KITS.fort;
  return PROP_KITS[G.def && G.def.id] || PROP_KITS.jungle;
}
function buildProps(L) {
  const kit = Object.entries(propKitFor(L)), sum = kit.reduce((s, k) => s + k[1], 0), busy = new Set(), props = [];
  const mark = (x0, x1 = x0) => { for (let c = Math.floor(x0 / TILE) - 1; c <= Math.floor(x1 / TILE) + 1; c++) busy.add(c); };
  for (const list of [L.decor, L.signs, L.cps, L.springs, L.bowls, L.cannons, L.enemies, L.items, L.fgs, L.sparks]) for (const o of list) mark(o.x0 != null ? o.x0 : o.x);
  for (const wp of L.warps) mark(wp.x0, wp.x1);
  for (const o of [L.goal, L.exit2, L.start, L.bossSpot]) if (o) mark(o.x - 24, o.x + 24);
  for (const p of L.plats) mark(p.x0 - TILE, p.x0 + p.w + TILE);
  const cold = L.theme !== 'cave' && L.theme !== 'fort' && frostAmount(G.def) >= 0.3, solid = (tx, ty) => tileAt(L, tx, ty) === '#';
  const gx = L.gates.map(g => g.tx), arena = tx => gx.length > 0 && tx >= Math.min(...gx) && tx <= Math.max(...gx); // the boss arena: real icicles fall there, so no fake ones hang
  for (let ty = 1; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
    if (!solid(tx, ty)) continue;
    const seed = tx * 31.7 + ty * 17.3, x0 = tx * TILE, y0 = ty * TILE;
    const roofed = L.theme !== 'cave' || Array.from({ length: 14 }, (_, i) => i + 3).some(d => solid(tx, ty - d)); // a cave prop needs a ceiling above it (not on top of the roof slab)
    if (roofed && tileAt(L, tx, ty - 1) === ' ' && !busy.has(tx) && hash(seed) < PROP_DENSITY) { // on the ground
      let r = hash(seed + 0.5) * sum, kind = kit[0][0]; for (const [k, w] of kit) { if ((r -= w) <= 0) { kind = k; break; } }
      const back = BACK_PROPS.has(kind);
      props.push({ kind, back, x: x0 + 10 + hash(seed + 1.1) * 28, y: y0, s: (1.05 + hash(seed + 2.3) * 0.55) * (back ? BACKPROP.scale : 1), seed, cold, flip: hash(seed + 3.7) < 0.5 });
    }
    if (L.theme !== 'cave') { // over cliffs: vines hang from the grass edge (thawed jungle), icicles under ledges (frozen jungle and fortress)
      const fort = L.theme === 'fort';
      if (!fort && !cold && tileAt(L, tx, ty - 1) === ' ' && hash(seed + 9.1) < 0.4) for (const side of [-1, 1]) if (tileAt(L, tx + side, ty) === ' ' && hash(seed + 5.5 + side) < 0.5) {
        let len = 1; while (len < 3 && solid(tx, ty + len) && tileAt(L, tx + side, ty + len) === ' ') len++;
        props.push({ kind: 'vine', x: x0 + (side < 0 ? 3 : TILE - 3), y: y0 + 6, len: len * TILE - 8, s: 1, seed: seed + side, side });
      }
      const lowRoof = [2, 3].some(d => isSolid(L, tx, ty + d) || isOneWay(L, tx, ty + d)); // a floor 1-2 rows below: Rex walks right under it (a tunnel)
      if ((fort || cold) && !arena(tx) && !lowRoof && tileAt(L, tx, ty + 1) === ' ' && hash(seed + 7.7) < (fort ? 0.4 : 0.3)) props.push({ kind: 'icicle', x: x0 + 8 + hash(seed + 8.8) * 32, y: y0 + TILE - 3, len: 8 + hash(seed + 6.6) * 8, s: 1, seed });
    }
  }
  return props.sort((a, b) => a.x - b.x);
}
// ---------- drawing ----------
function drawProp(p, x, y, L) {
  const sw = Math.sin(T * 1.7 + p.seed), s = p.s, k = p.kind;
  ctx.save(); ctx.translate(x, y + 3); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; if (p.flip && k !== 'vine' && k !== 'icicle') ctx.scale(-1, 1);
  const snow = p.cold && k !== 'flower';
  if (k === 'rock') {
    for (const [dx, w, h, c] of [[-6, 11, 11, '#a39d90'], [8, 8, 8, '#8f897d']]) {
      ctx.beginPath(); ctx.moveTo(dx * s - w * s, 0); ctx.quadraticCurveTo(dx * s - w * s, -h * s, dx * s - w * 0.2 * s, -h * s); ctx.quadraticCurveTo(dx * s + w * s, -h * 0.9 * s, dx * s + w * s, 0); ctx.closePath();
      ctx.fillStyle = vgrad(-h * s, 0, shade(c, 1.15), shade(c, 0.82)); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
      ell(dx * s - w * 0.3 * s, -h * 0.65 * s, w * 0.25 * s, h * 0.12 * s, -0.5, 'rgba(255,255,255,.3)'); if (snow) ell(dx * s, -h * s + 1, w * 0.6 * s, 2.6 * s, 0, 'rgba(255,255,255,.92)');
    }
  } else if (k === 'shroom') {
    for (const [dx, h, r] of [[-7, 11, 7], [6, 8, 5.2]]) {
      const hh = h * s, rr_ = r * s; ctx.beginPath(); ctx.moveTo(dx * s - 2.4, 0); ctx.lineTo(dx * s - 1.8, -hh); ctx.lineTo(dx * s + 1.8, -hh); ctx.lineTo(dx * s + 2.4, 0); ctx.closePath(); ctx.fillStyle = '#f4ead0'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(dx * s, -hh, rr_, rr_ * 0.75, 0, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#e2453a'; ctx.fill(); ctx.stroke(); circle(dx * s - rr_ * 0.35, -hh - rr_ * 0.3, 1.5, '#fff'); circle(dx * s + rr_ * 0.4, -hh - rr_ * 0.25, 1.2, '#fff');
      if (snow) ell(dx * s, -hh - rr_ * 0.55, rr_ * 0.7, 2, 0, 'rgba(255,255,255,.9)');
    }
  } else if (k === 'flower') {
    const cols = (lookFor(G.def).ground.flowers) || BLOSSOMS;
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * 9 * s, h = (11 + (i % 2) * 5) * s, tx_ = dx + sw * 1.8, col = cols[(Math.floor(p.seed) + i) % cols.length];
      ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(dx, 0); ctx.quadraticCurveTo(dx, -h * 0.6, tx_, -h); ctx.stroke(); ctx.strokeStyle = '#3f9e48'; ctx.lineWidth = 1.7; ctx.stroke();
      circle(tx_, -h - 1, 4.9 * s, INK); for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283 + sw * 0.1; circle(tx_ + Math.cos(a) * 2.9 * s, -h - 1 + Math.sin(a) * 2.9 * s, 2.3 * s, col); } circle(tx_, -h - 1, 1.7 * s, '#ffd34d');
    }
  } else if (k === 'sprout') {
    for (const [dx, a] of [[-4, -0.9], [4, 0.9]]) { ctx.save(); ctx.translate(dx * s, 0); ctx.rotate(a + sw * 0.05); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5 * s, -9 * s, 0, -15 * s); ctx.quadraticCurveTo(6 * s, -9 * s, 0, 0); ctx.fillStyle = '#6fd05a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
  } else if (k === 'log') { // a fallen, mossy log
    const w = 20 * s, h = 8 * s; ctx.translate(0, -h * 0.6); rr(-w, -h, w * 2, h * 2, h * 0.9); ctx.fillStyle = vgrad(-h, h, '#b98550', '#7d5230'); ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.strokeStyle = 'rgba(50,28,10,.45)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-6 * s, -h * 0.4); ctx.lineTo(4 * s, -h * 0.5); ctx.moveTo(-2 * s, h * 0.5); ctx.lineTo(10 * s, h * 0.4); ctx.stroke();
    ell(-w + 1, 0, h * 0.5, h * 0.95, 0, INK); ell(-w + 1, 0, h * 0.34, h * 0.76, 0, '#e8c48a'); ell(2 * s, -h, 9 * s, 3 * s, 0, snow ? 'rgba(255,255,255,.92)' : '#5fc35a');
  } else if (k === 'rib') { // ribs of a dinosaur sticking out of the ground
    for (const [dx, h, c] of [[-10, 24, 0.5], [0, 31, 0.35], [10, 22, 0.55]]) { ctx.beginPath(); ctx.moveTo(dx * s, 2); ctx.quadraticCurveTo((dx + 2) * s, -h * s * 0.95, (dx + 18 * c * 2) * s, -h * s); ctx.strokeStyle = INK; ctx.lineWidth = 7.5; ctx.stroke(); ctx.strokeStyle = '#f1e7ca'; ctx.lineWidth = 4.2; ctx.stroke(); }
    if (snow) ell(0, -30 * s, 7, 2.2, 0, 'rgba(255,255,255,.9)');
  } else if (k === 'stalagmite') {
    const c = CAVES[G.def && G.def.id] || CAVES.default;
    for (const [dx, w, h] of [[-5, 9, 24], [8, 6, 15]]) { ctx.beginPath(); ctx.moveTo((dx - w) * s, 2); ctx.lineTo((dx - w * 0.2) * s, -h * s); ctx.lineTo((dx + w) * s, 2); ctx.closePath(); ctx.fillStyle = hgrad((dx - w) * s, (dx + w) * s, c.rock[0], c.rock[2]); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke(); }
  } else if (k === 'crystal' || k === 'icecrystal') {
    const rgb = k === 'icecrystal' ? '190,235,255' : (CAVES[G.def && G.def.id] || CAVES.default).glow, pulse = 0.35 + 0.15 * Math.sin(T * 2.4 + p.seed);
    glow(0, -12 * s, 26 * s, rgb, k === 'crystal' ? pulse : 0.18);
    for (const [dx, h, w, a] of [[-8, 16, 5, -0.28], [0, 24, 6.4, 0.04], [9, 14, 4.8, 0.3]]) {
      ctx.save(); ctx.translate(dx * s, 2); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-w * s, 0); ctx.lineTo(-w * 0.7 * s, -h * 0.75 * s); ctx.lineTo(0, -h * s); ctx.lineTo(w * 0.7 * s, -h * 0.75 * s); ctx.lineTo(w * s, 0); ctx.closePath();
      ctx.fillStyle = k === 'icecrystal' ? vgrad(-h * s, 0, '#f4fcff', '#8fd0f0') : `rgb(${rgb})`; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-w * 0.35 * s, -3); ctx.lineTo(-w * 0.3 * s, -h * 0.7 * s); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore();
    }
  } else if (k === 'vine') { // a vine over the cliff edge, swaying a little; leaves alternate along it
    ctx.translate(0, -3); const sx = sw * 3, n = Math.max(2, Math.round(p.len / 14));
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sx + p.side * 5, p.len * 0.5, sx * 1.6, p.len); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#3f8f44'; ctx.lineWidth = 2.4; ctx.stroke();
    for (let i = 1; i <= n; i++) { const t = i / n, vy = p.len * t, vx = sx * 1.6 * t * t + p.side * 5 * 2 * t * (1 - t) * 0.5, dir = i % 2 ? 1 : -1; ctx.save(); ctx.translate(vx, vy); ctx.rotate(dir * 0.9 + sw * 0.08); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(7, -5, 12, 0); ctx.quadraticCurveTo(7, 4, 0, 0); ctx.fillStyle = i % 3 ? '#5fc35a' : '#46a050'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
  } else if (k === 'icicle') { // decor: a frost fringe of short, round-tipped drips (the boss's falling icicles are long and sharp)
    ctx.translate(0, -3);
    for (const [dx, f] of [[-7, 0.6], [0, 1], [6, 0.75]]) {
      const l = p.len * f, w = 3.2 + f;
      ctx.beginPath(); ctx.moveTo(dx - w, 0); ctx.quadraticCurveTo(dx - w * 0.7, l * 0.7, dx, l); ctx.quadraticCurveTo(dx + w * 0.7, l * 0.7, dx + w, 0); ctx.closePath();
      ctx.fillStyle = vgrad(0, l, '#eefaff', '#b4def5'); ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-1.4, 2); ctx.lineTo(-0.6, p.len * 0.55); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.2; ctx.stroke();
    const k2 = (T * 0.5 + p.seed) % 1; if (k2 < 0.5) circle(0.5, p.len + 2 + k2 * 10, 1.8, `rgba(200,235,255,${1 - k2 * 2})`); // a melting drop now and then
  }
  ctx.restore();
}
function propsInView(L, cam, back) {
  if (!L.props) L.props = buildProps(L);
  const x0 = cam.x - 60, x1 = cam.x + W + 60, out = [];
  for (const p of L.props) {
    if (p.x < x0) continue; if (p.x > x1) break;
    if (!!p.back !== back) continue;
    if (p.kind !== 'vine' && p.kind !== 'icicle' && tileAt(L, Math.floor(p.x / TILE), Math.floor(p.y / TILE)) !== '#') continue; // the ground crumbled away
    out.push(p);
  }
  return out;
}
function drawProps(L, cam) { // the front plane: after the tiles
  for (const p of propsInView(L, cam, false)) drawProp(p, p.x - cam.x, p.y - cam.y, L);
  drawAmbient(L, cam);
}
let backBuf = null;
function backHaze(L) { // the colour the back plane fades towards: the sky in the jungle, the dark in a cave, the dusk on the fortress
  if (L.theme === 'cave') return { col: caveFor(G.def).bg[1], a: BACKPROP.haze - 0.07 };
  if (L.theme === 'fort') return { col: '#6f88ad', a: BACKPROP.haze };
  return { col: lookFor(G.def).sky[1], a: BACKPROP.haze };
}
function drawBackProps(L, cam) { // the back plane: before the tiles, drawn into a buffer and hazed as one layer
  const list = propsInView(L, cam, true); if (!list.length) return;
  if (!backBuf || backBuf.width !== canvas.width || backBuf.height !== canvas.height) { backBuf = document.createElement('canvas'); backBuf.width = canvas.width; backBuf.height = canvas.height; }
  const b = backBuf.getContext('2d'), main = ctx, hz = backHaze(L);
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1; b.clearRect(0, 0, backBuf.width, backBuf.height);
  b.setTransform(main.getTransform());
  ctx = b; try { for (const p of list) drawProp(p, p.x - cam.x, p.y - BACKPROP.lift - cam.y, L); } finally { ctx = main; }
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-atop'; b.globalAlpha = hz.a; b.fillStyle = hz.col; b.fillRect(0, 0, backBuf.width, backBuf.height);
  b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(backBuf, 0, 0); ctx.restore();
}
function drawAmbient(L, cam) { // butterflies over the flowers of sunny levels
  if (L.theme === 'cave' || L.theme === 'fort' || frostAmount(G.def) >= 0.3 || !AMBIENT_FLOWER_LOOKS.includes(G.def && G.def.id)) return;
  let n = 0;
  for (const p of L.props) {
    if (p.kind !== 'flower' || p.x < cam.x - 80 || p.x > cam.x + W + 80 || hash(p.seed * 1.3) > 0.35) continue;
    const t = T * 0.9 + p.seed, bx = p.x - cam.x + Math.sin(t) * 38 + Math.sin(t * 2.3) * 8, by = p.y - cam.y - 46 + Math.cos(t * 1.3) * 22, f = 2.5 + Math.abs(Math.sin(T * 13 + p.seed)) * 4.5, col = BLOSSOMS[Math.floor(p.seed) % 4];
    ell(bx - f * 0.7, by, f, 3.4, -0.4, col); ell(bx + f * 0.7, by, f, 3.4, 0.4, col); circle(bx, by, 1.4, INK);
    if (++n > 5) break;
  }
}
