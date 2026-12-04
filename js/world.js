'use strict';
// Tile world: parses a level map into a grid plus entities and resolves collisions against it.
// =====================================================================
// Tile world
// =====================================================================
const SOLID = { '#': 1, 'S': 1, 'A': 1, 'E': 1, 'F': 1, 'B': 1, 'U': 1, 'I': 1, 'O': 1, 'K': 1, 'D': 1, 'X': 1 }; // N / n (switch tiles) are solid depending on L.sw
const ONEWAY = { '=': 1 };
const BLOCKS = { 'A': 1, 'E': 1, 'F': 1, 'B': 1, 'U': 1, 'I': 1, 'X': 1, 'Y': 1 }; // blocks react to a bump from below (see hitBlock); Y is a hidden block, solid only for Rex's head
const DECOR = { b: 'bush', f: 'fern', t: 'tree', m: 'shroom' };
const ENEMY_CHARS = { w: 'weta', r: 'raptor', v: 'ptero', y: 'weka' };
const SIGN_WHO = { i: null, u: 'tua', q: 'kiwi' }; // signposts and helper animals that talk like one

// A level has areas: area 0 is the main map (def.map), more areas (def.areas[i].map, e.g. a cave) are reached through
// hollow tree stumps. Stump tops are digits in the map ("11" = a 2-wide stump with the number 1, 'O' below for a taller trunk);
// standing on a stump and pressing down leads to the stump with the same number in another area.
function parseLevel(def) {
  const areas = [parseArea(def.map, def.theme || 'jungle', def.signs || [])];
  for (const a of def.areas || []) areas.push(parseArea(a.map, a.theme || 'cave', a.signs || []));
  let si = 0; for (const L of areas) for (const s of L.sparks) s.i = si++; // Glutfunken are numbered over the whole level
  return { def, areas, amberTotal: areas.reduce((n, L) => n + L.amberTotal, 0), sparkTotal: si };
}
// One area: the tile grid (entities removed) and lists of amber, enemies, items, decoration, signs, stumps, checkpoints, start and goal.
function parseArea(rows, theme, signTexts) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const L = { theme, w, h, pw: w * TILE, ph: h * TILE, grid: [], amber: [], decor: [], signs: [], warps: [], cps: [], enemies: [], items: [], bumps: [], gates: [], bossSpot: null, plats: [], stops: new Set(), appear: [], springs: [], sparks: [], cannons: [], hidden: [], sw: false, start: { x: 2 * TILE, y: (h - 3) * TILE }, goal: null };
  for (let ty = 0; ty < h; ty++) {
    const row = [];
    for (let tx = 0; tx < w; tx++) {
      const c = rows[ty][tx] || ' ', cx = tx * TILE + TILE / 2, by = (ty + 1) * TILE; // centre x, bottom y of the cell
      if (c === 'D') { row.push('D'); L.gates.push({ tx, ty }); continue; } // boss gate: sorted into entry (open) and exit (shut) below
      if (SOLID[c] || ONEWAY[c] || c === 'N' || c === 'n' || c === 'W') { row.push(c); continue; } // W: looks like ground, walk through it
      if (c === 'Y') { row.push('Y'); L.hidden.push({ tx, ty }); continue; }
      if (c === 'H' || c === 'V' || c === 'L') { row.push(' '); addPlat(L, c, tx, ty); continue; }
      if (c >= '1' && c <= '9') { // stump top: extend the stump started on the left, or start a new one
        row.push('O');
        const last = L.warps[L.warps.length - 1];
        if (last && last.n === c && last.ty === ty && last.x1 === tx * TILE) last.x1 += TILE;
        else L.warps.push({ n: c, ty, top: ty * TILE, x0: tx * TILE, x1: (tx + 1) * TILE });
        continue;
      }
      row.push(' ');
      if (c === 'o') L.amber.push({ x: cx, y: ty * TILE + TILE / 2, got: false, ph: tx * 0.7 });
      else if (c === 'P') L.start = { x: cx, y: by };
      else if (c === 'C') L.cps.push({ x: cx, y: by, on: false });
      else if (c === 'G') L.goal = { x: cx, y: by };
      else if (c === 'h') L.items.push(newItem('heart', cx, ty * TILE + TILE / 2, { float: true }));
      else if (c === 'k') L.items.push(newItem('feather', cx, ty * TILE + TILE / 2 + 10, { float: true }));
      else if (c in SIGN_WHO) L.signs.push({ x: cx, y: by, text: '', who: SIGN_WHO[c] });
      else if (c === 'Z') L.bossSpot = { x: cx, y: by };
      else if (c === 'x') L.stops.add(tx + ',' + ty); // invisible: a moving platform turns here
      else if (c === 'e') L.appear.push({ tx, ty }); // a bridge piece that appears in the boss's second phase
      else if (c === 'j') L.springs.push({ x: cx, y: by, sq: 0 });
      else if (c === 'g') L.sparks.push({ x: cx, y: ty * TILE + TILE / 2, got: false, i: 0 });
      else if (c === 's') L.cannons.push({ x: cx, y: by, t: 1.2, kick: 0 });
      else if (ENEMY_CHARS[c]) L.enemies.push(newEnemy(ENEMY_CHARS[c], cx, by, L.enemies.length));
      else if (DECOR[c]) L.decor.push({ kind: DECOR[c], x: cx, y: by, seed: tx * 13 + ty });
    }
    L.grid.push(row);
  }
  for (const wp of L.warps) wp.cx = (wp.x0 + wp.x1) / 2;
  for (const gt of L.gates) { gt.entry = !!L.bossSpot && gt.tx * TILE < L.bossSpot.x; if (gt.entry) L.grid[gt.ty][gt.tx] = ' '; } // the gate behind Rex closes when the fight starts
  L.signs.sort((a, b) => a.x - b.x).forEach((sg, i) => { sg.text = signTexts[i] || ''; }); // texts in order from left to right
  const n = ch => rows.join('').split(ch).length - 1;
  L.amberTotal = L.amber.length + n('A') + n('I') + n('Y') + TREE_AMBER * L.decor.filter(d => d.kind === 'tree').length; // loose amber, amber blocks, amber frozen in ice, amber a roar shakes out of trees
  return L;
}
// The level is walled at its left and right edges; above and below it is open (falling out = pit).
function tileAt(L, tx, ty) {
  if (tx < 0 || tx >= L.w) return '#';
  if (ty < 0 || ty >= L.h) return ' ';
  return L.grid[ty][tx];
}
const isSolid = (L, tx, ty) => { const c = tileAt(L, tx, ty); return !!SOLID[c] || (c === 'N' && !L.sw) || (c === 'n' && !!L.sw); };
const isOneWay = (L, tx, ty) => !!ONEWAY[tileAt(L, tx, ty)];

// Body b: { x: centre, y: feet, w, h, vx, vy }. Moves along x, then y, and stops at tiles.
// Returns { ground, wall, head } flags for this step.
const CORNER_NUDGE = 14; // px: a jump that clips a ceiling corner by less than this slides past it
function moveBody(L, b, dt, dropThrough = false) {
  const res = { ground: false, wall: 0, head: false };
  // horizontal
  b.x += b.vx * dt;
  let top = b.y - b.h, bot = b.y - 0.01;
  const r0 = Math.floor(top / TILE), r1 = Math.floor(bot / TILE);
  if (b.vx > 0) {
    const tx = Math.floor((b.x + b.w / 2) / TILE);
    for (let ty = r0; ty <= r1; ty++) if (isSolid(L, tx, ty)) { b.x = tx * TILE - b.w / 2; b.vx = 0; res.wall = 1; break; }
  } else if (b.vx < 0) {
    const tx = Math.floor((b.x - b.w / 2) / TILE);
    for (let ty = r0; ty <= r1; ty++) if (isSolid(L, tx, ty)) { b.x = (tx + 1) * TILE + b.w / 2; b.vx = 0; res.wall = -1; break; }
  }
  // vertical
  const prevBot = b.y;
  b.y += b.vy * dt;
  const left = b.x - b.w / 2, right = b.x + b.w / 2 - 0.01;
  const c0 = Math.floor(left / TILE), c1 = Math.floor(right / TILE);
  if (b.vy >= 0) {
    const ty = Math.floor(b.y / TILE), surf = ty * TILE;
    for (let tx = c0; tx <= c1; tx++) {
      if (isSolid(L, tx, ty) || (!dropThrough && isOneWay(L, tx, ty) && prevBot <= surf + 0.5)) { b.y = surf; b.vy = 0; res.ground = true; break; }
    }
  } else {
    top = b.y - b.h;
    const ty = Math.floor(top / TILE);
    // a body can be wider than a tile, so check every column the head spans
    const hits = []; for (let tx = c0; tx <= c1; tx++) if (isSolid(L, tx, ty) || (b.player && tileAt(L, tx, ty) === 'Y')) hits.push(tx); // hidden blocks stop only Rex's head
    if (hits.length) {
      // corner forgiveness: only an outer column clips, and only a little, so push sideways instead of bonking
      const overL = (c0 + 1) * TILE - left, overR = right - c1 * TILE;
      if (hits.length === 1 && hits[0] === c0 && c1 > c0 && overL < CORNER_NUDGE) b.x += overL + 0.1;
      else if (hits.length === 1 && hits[0] === c1 && c1 > c0 && overR < CORNER_NUDGE) b.x -= overR + 0.1;
      else {
        b.y = (ty + 1) * TILE + b.h; b.vy = 0; res.head = true; res.headTy = ty;
        res.headTx = hits.reduce((best, tx) => Math.abs((tx + 0.5) * TILE - b.x) < Math.abs((best + 0.5) * TILE - b.x) ? tx : best); // the block under the middle of the head
      }
    }
  }
  return res;
}
