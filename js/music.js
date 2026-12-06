'use strict';
// Music: a small Web Audio sequencer. Every plate has its own theme (key, tempo, instruments, drums, motif); the themes are composed
// from a few hand-written motifs over a chord loop and a pentatonic scale, so any melody note fits any chord.
// The island's cold shows in the music: until the first Glutstein is back the tunes are slower, duller, with icy bells and the
// darker levels in minor; after the thaw the same tunes play warm and full. Zack's theme builds up with every hit he takes.
// =====================================================================
// Themes
// =====================================================================
const PENT = { maj: [0, 2, 4, 7, 9], min: [0, 3, 5, 7, 10] }; // pentatonic scales, semitones above the key note
const COLD_PROG = [[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj'], [0, 'min'], [8, 'maj'], [10, 'maj'], [7, 'maj']]; // the minor loop used when it is cold
// prog: 8 bars of [root semitone, 'maj' | 'min']. motif X and Y: [step (16 per bar), length, pentatonic steps above the bar's anchor].
// bars play X Y X cadence | X' Y' X' cadence; bass and drums name patterns in BASS and DRUMS; lead: waveform, volume, length of a note (legato), pluck.
const THEMES = {
  map: { key: 60, mode: 'maj', bpm: 92, prog: [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj'], [0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']],
    X: [[0, 4, 0], [4, 2, 1], [6, 2, 2], [8, 6, 1]], Y: [[0, 2, 2], [2, 2, 1], [4, 4, 0], [8, 4, -1], [12, 4, 0]],
    lead: { wave: 'triangle', vol: 0.07, legato: 0.95, pluck: 0.35 }, bass: 'pulse', drums: 'none', pad: 1, sparseCold: true },
  uebung: { key: 60, mode: 'maj', bpm: 104, prog: [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj'], [0, 'maj'], [7, 'maj'], [5, 'maj'], [7, 'maj']],
    X: [[0, 4, 0], [4, 4, 1], [8, 4, 2], [12, 4, 1]], Y: [[0, 4, 2], [4, 4, 1], [8, 4, 0], [12, 4, 1]],
    lead: { wave: 'triangle', vol: 0.07, legato: 0.8, pluck: 0.3 }, bass: 'walk', drums: 'shaker', pad: 1 },
  'w1-1': { key: 62, mode: 'maj', bpm: 110, prog: [[0, 'maj'], [5, 'maj'], [7, 'maj'], [5, 'maj'], [0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']],
    X: [[0, 2, 0], [3, 1, 1], [4, 2, 2], [7, 1, 1], [8, 2, 0], [10, 2, 2], [12, 4, 1]], Y: [[0, 2, 2], [2, 2, 3], [4, 2, 2], [6, 2, 1], [8, 4, 0], [12, 2, 1], [14, 2, 0]],
    lead: { wave: 'triangle', vol: 0.08, legato: 0.7, pluck: 0.25 }, bass: 'bounce', drums: 'bouncy', pad: 1 }, // ferns: bouncy
  'w1-2': { key: 55, mode: 'maj', bpm: 116, prog: [[0, 'maj'], [10, 'maj'], [5, 'maj'], [0, 'maj'], [0, 'maj'], [10, 'maj'], [5, 'maj'], [7, 'maj']],
    X: [[0, 3, 0], [3, 3, 0], [6, 2, 1], [8, 4, 2], [12, 2, 1], [14, 2, 0]], Y: [[0, 3, 2], [3, 3, 2], [6, 2, 3], [8, 4, 2], [12, 4, 0]],
    lead: { wave: 'square', vol: 0.045, legato: 0.75, pluck: 0.3 }, bass: 'eighth', drums: 'march', pad: 1, bells: true }, // snowballs: sleigh bells
  'w1-3': { key: 57, mode: 'maj', bpm: 100, prog: [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj'], [0, 'maj'], [5, 'maj'], [9, 'min'], [7, 'maj']],
    X: [[0, 6, 2], [6, 2, 1], [8, 4, 0], [12, 4, 1]], Y: [[0, 4, 3], [4, 4, 2], [8, 6, 1], [14, 2, 0]],
    lead: { wave: 'sine', vol: 0.09, legato: 0.95, pluck: 0.5 }, bass: 'pulse', drums: 'light', pad: 1, arp: true }, // canopy: airy arpeggios
  'w1-4': { key: 53, mode: 'maj', bpm: 122, prog: [[0, 'maj'], [0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']],
    X: [[0, 1, 0], [2, 1, 2], [4, 1, 1], [6, 1, 3], [8, 2, 2], [12, 1, 1], [14, 1, 0]], Y: [[0, 1, 3], [2, 1, 2], [4, 1, 3], [6, 1, 1], [8, 1, 2], [10, 1, 0], [12, 4, 1]],
    lead: { wave: 'square', vol: 0.04, legato: 0.5, pluck: 0.2 }, bass: 'bounce', drums: 'bouncy', pad: 0 }, // weka: sneaky staccato
  bonus2: { key: 57, mode: 'maj', bpm: 118, prog: [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj'], [0, 'maj'], [9, 'min'], [7, 'maj'], [0, 'maj']],
    X: [[0, 2, 2], [2, 1, 3], [4, 2, 2], [7, 1, 1], [8, 2, 2], [10, 2, 1], [12, 4, 0]], Y: [[0, 2, 1], [2, 2, 2], [4, 2, 3], [6, 2, 2], [8, 4, 1], [12, 2, 2], [14, 2, 0]],
    lead: { wave: 'triangle', vol: 0.075, legato: 0.5, pluck: 0.45 }, bass: 'walk', drums: 'bouncy', pad: 1, arp: true, bells: true }, // the weka treasure room: bouncy and cheeky
  bonus3: { key: 64, mode: 'maj', bpm: 124, prog: [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj'], [0, 'maj'], [7, 'maj'], [5, 'maj'], [0, 'maj']],
    X: [[0, 2, 2], [2, 1, 3], [4, 2, 2], [6, 2, 1], [8, 2, 3], [10, 2, 2], [12, 4, 1]], Y: [[0, 2, 3], [2, 2, 2], [4, 2, 1], [6, 2, 2], [8, 4, 3], [12, 2, 2], [14, 2, 0]],
    lead: { wave: 'triangle', vol: 0.075, legato: 0.45, pluck: 0.5 }, bass: 'bounce', drums: 'bouncy', pad: 1, arp: true, bells: true }, // the fern cave: bouncy
  bonus4: { key: 55, mode: 'maj', bpm: 112, prog: [[0, 'maj'], [5, 'maj'], [0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj'], [0, 'maj']],
    X: [[0, 4, 1], [4, 2, 2], [6, 2, 3], [8, 4, 2], [12, 2, 1], [14, 2, 0]], Y: [[0, 2, 2], [2, 2, 3], [4, 4, 1], [8, 2, 2], [10, 2, 1], [12, 4, 0]],
    lead: { wave: 'sine', vol: 0.085, legato: 0.9, pluck: 0.4 }, bass: 'walk', drums: 'light', pad: 1, arp: true, bells: true }, // the liana cave: swaying
  bonus1: { key: 60, mode: 'maj', bpm: 126, prog: [[0, 'maj'], [5, 'maj'], [9, 'min'], [7, 'maj'], [0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj']],
    X: [[0, 2, 1], [2, 1, 2], [4, 2, 3], [7, 1, 2], [8, 2, 1], [10, 2, 0], [12, 4, 2]], Y: [[0, 2, 3], [2, 2, 2], [4, 2, 1], [6, 2, 2], [8, 4, 3], [12, 2, 1], [14, 2, 0]],
    lead: { wave: 'triangle', vol: 0.075, legato: 0.55, pluck: 0.4 }, bass: 'bounce', drums: 'bouncy', pad: 1, arp: true, bells: true }, // the secret cave: sparkling and happy
  'w1-f': { key: 50, mode: 'min', fixed: true, frost: 0.8, bpm: 92, prog: COLD_PROG,
    X: [[0, 4, 0], [4, 4, 0], [8, 2, 1], [10, 2, 0], [12, 4, -1]], Y: [[0, 6, 2], [6, 2, 1], [8, 4, 0], [12, 4, -1]],
    lead: { wave: 'sawtooth', vol: 0.035, legato: 0.9, pluck: 0.5 }, bass: 'eighth', drums: 'march', pad: 1 }, // the fortress: brooding
  boss: { key: 52, mode: 'min', fixed: true, frost: 0.3, bpm: 140, prog: [[0, 'min'], [8, 'maj'], [0, 'min'], [10, 'maj'], [0, 'min'], [8, 'maj'], [3, 'maj'], [7, 'maj']],
    X: [[0, 2, 0], [2, 2, 0], [4, 2, 2], [6, 2, 1], [8, 2, 0], [10, 2, 0], [12, 2, 2], [14, 2, 3]], Y: [[0, 2, 3], [2, 2, 3], [4, 2, 2], [6, 2, 1], [8, 4, 0], [12, 4, -1]],
    lead: { wave: 'sawtooth', vol: 0.04, legato: 0.6, pluck: 0.3 }, bass: 'drive', drums: 'drive', pad: 1, boss: true }, // Zack: hits make it denser
};
// bass: [step, 0 root | 1 fifth | 2 octave, length]
const BASS = {
  pulse: [[0, 0, 14]],
  walk: [[0, 0, 3], [4, 1, 3], [8, 0, 3], [12, 2, 3]],
  bounce: [[0, 0, 2], [3, 0, 1], [6, 2, 2], [8, 0, 2], [11, 1, 1], [14, 2, 2]],
  eighth: [[0, 0, 2], [2, 0, 2], [4, 1, 2], [6, 0, 2], [8, 0, 2], [10, 0, 2], [12, 1, 2], [14, 2, 2]],
  drive: [0, 2, 4, 6, 8, 10, 12, 14].map(s => [s, s === 6 || s === 14 ? 2 : 0, 2]),
};
// drums: 16 steps per bar; k kick, s snare, h hat (an upper-case letter is an accent)
const DRUMS = {
  none: { k: '', s: '', h: '' },
  shaker: { k: '', s: '', h: 'x.x.x.x.x.x.x.x.' },
  light: { k: 'x.......x.......', s: '', h: '..x...x...x...x.' },
  bouncy: { k: 'x..x....x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  march: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' },
  drive: { k: 'x.x.x.x.x.x.x.x.', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx' },
};
const MUSIC = { bus: 1.0, duck: 0.4, steps: 128, look: 0.35 }; // bus level, level under dialogs and menus, steps per loop (8 bars), seconds scheduled ahead
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

// Builds one 8-bar loop: ev[step] = { lead, bass, pad, arp, bell: notes [{ m (midi), d (steps), lvl }], k, s, h }.
function composeTheme(def, cold) {
  const mode = def.fixed ? def.mode : cold ? 'min' : def.mode, prog = def.fixed ? def.prog : cold ? COLD_PROG : def.prog;
  const pent = PENT[mode], pitches = []; for (let o = 0; o < 3; o++) for (const d of pent) pitches.push(d + 12 * o); // 15 steps over three octaves
  const ev = Array.from({ length: MUSIC.steps }, () => ({ lead: [], bass: [], pad: [], arp: [], bell: [], k: 0, s: 0, h: 0 }));
  const drums = DRUMS[def.drums];
  for (let bar = 0; bar < 8; bar++) {
    const [r, q] = prog[bar], tri = q === 'min' ? [0, 3, 7] : [0, 4, 7], s0 = bar * 16, phase = bar % 4, second = bar >= 4;
    const mid = Math.abs(r + 12 - 13) < Math.abs(r - 13) ? r + 12 : r; // keep the melody in one compact register: high chords sit an octave lower
    let anchor = 0; for (let i = 0; i < pitches.length; i++) if (Math.abs(pitches[i] - mid) < Math.abs(pitches[anchor] - mid)) anchor = i;
    const lead = i => def.key + pitches[clamp(i, 0, 11)];
    // melody: X Y X cadence, the second round a step higher; every other bar rests when it is cold and the theme asks for it
    if (!(cold && def.sparseCold && phase % 2 === 1)) {
      if (phase === 3) { // cadence: walk down to the key note and hold it
        for (const [st, d, off] of [[0, 4, 1], [4, 4, 0], [8, 8, null]]) ev[s0 + st].lead.push({ m: lead(off === null ? 5 : anchor + off), d });
      } else for (const [st, d, off] of phase === 1 ? def.Y : def.X) ev[s0 + st].lead.push({ m: lead(anchor + off + (second ? 1 : 0)), d });
    }
    // bass
    let bb = def.key + r - 12; if (bb < 36) bb += 12;
    for (const [st, kind, d] of BASS[def.bass]) ev[s0 + st].bass.push({ m: bb + [0, 7, 12][kind], d });
    // pad: the chord, held for the bar
    if (def.pad) ev[s0].pad = tri.map(t => ({ m: def.key + r + t, d: 16 }));
    // arpeggio (airy levels; the boss adds it when he is hurt twice)
    if (def.arp || def.boss) for (let i = 0; i < 8; i++) ev[s0 + i * 2].arp.push({ m: def.key + r + 12 + tri[[0, 1, 2, 1][i % 4]], d: 2, lvl: def.boss ? 2 : 0 });
    // icy bells on the first beat of every other bar (heard in proportion to the frost)
    if (bar % 2 === 0) { ev[s0].bell.push({ m: def.key + 24 + pent[bar % 5], d: 8 }); ev[s0 + 8].bell.push({ m: def.key + 24 + pent[(bar + 2) % 5], d: 8 }); }
    for (let i = 0; i < 16; i++) {
      const e = ev[s0 + i];
      if (drums.k[i] && drums.k[i] !== '.') e.k = 1;
      if (drums.s[i] && drums.s[i] !== '.') e.s = 1;
      if (drums.h[i] && drums.h[i] !== '.') e.h = def.boss && i % 2 ? 2 : 1; // the boss's off-beat hats come with his second phase
    }
  }
  return ev;
}

// =====================================================================
// Voices
// =====================================================================
const MUS = { cur: null, want: null, wantKey: null, started: false, bus: null, vol: 4, scheduled: 0, prevVol: 4 };
let musicNoise = null;
function musicBus() {
  if (MUS.bus) return MUS.bus;
  MUS.bus = AC.createGain(); MUS.bus.gain.value = 0; MUS.bus.connect(master);
  return MUS.bus;
}
// one theme's rig: voices -> tone filter -> out, with a tempo-synced echo for space; drums go straight to out
function musicRig(stepDur) {
  const out = AC.createGain(), tone = AC.createBiquadFilter(), delay = AC.createDelay(1), fb = AC.createGain(), wet = AC.createGain(), dlp = AC.createBiquadFilter();
  out.gain.value = 0; tone.type = 'lowpass'; tone.frequency.value = 6000; tone.Q.value = 0.4;
  delay.delayTime.value = stepDur * 3; fb.gain.value = 0.3; wet.gain.value = 0.24; dlp.type = 'lowpass'; dlp.frequency.value = 2400;
  tone.connect(out); tone.connect(delay); delay.connect(dlp); dlp.connect(fb); fb.connect(delay); dlp.connect(wet); wet.connect(out); out.connect(musicBus());
  return { out, tone };
}
function mVoice(rig, wave, f, t, dur, vol, o = {}) {
  const osc = AC.createOscillator(), g = AC.createGain(), a = o.a || 0.006, rel = o.rel || 0.08;
  osc.type = wave; osc.frequency.value = f; if (o.detune) osc.detune.value = o.detune;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a);
  if (o.pluck) g.gain.exponentialRampToValueAtTime(Math.max(vol * o.pluck, 0.0002), t + Math.max(a + 0.01, dur)); else g.gain.setValueAtTime(vol, t + Math.max(a, dur - rel));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
  osc.connect(g); g.connect(o.dest || rig.tone); osc.start(t); osc.stop(t + dur + rel + 0.03);
}
function mDrum(rig, kind, t, vol) {
  if (kind === 'k') {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(rig.out); o.start(t); o.stop(t + 0.22); return;
  }
  if (!musicNoise) { musicNoise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = musicNoise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), dur = kind === 's' ? 0.13 : 0.045;
  src.buffer = musicNoise; f.type = kind === 's' ? 'bandpass' : 'highpass'; f.frequency.value = kind === 's' ? 1900 : 7500; f.Q.value = kind === 's' ? 0.8 : 0.5;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.connect(f); f.connect(g); g.connect(rig.out); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  if (kind === 's') mVoice(rig, 'triangle', 200, t, 0.08, vol * 0.7, { dest: rig.out, pluck: 0.1 });
}
// everything that sounds on one step of the loop
function musicStep(th, i, t) {
  const e = th.ev[i], def = th.def, L = def.lead, sd = th.stepDur, fr = th.frost, int = MUS.int || 0, hot = 1 - fr;
  for (const n of e.lead) mVoice(th.rig, L.wave, midiHz(n.m), t, Math.max(0.05, n.d * sd * L.legato), L.vol * (0.7 + 0.3 * hot), { pluck: L.pluck });
  for (const n of e.bass) mVoice(th.rig, 'triangle', midiHz(n.m), t, Math.max(0.05, n.d * sd * 0.85), 0.11, { pluck: 0.5 });
  for (const n of e.pad) { const v = 0.022 * (1 - 0.75 * fr); if (v > 0.002) { mVoice(th.rig, 'triangle', midiHz(n.m), t, n.d * sd, v, { a: 0.35, rel: 0.5 }); mVoice(th.rig, 'sine', midiHz(n.m), t, n.d * sd, v * 0.8, { a: 0.35, rel: 0.5, detune: 7 }); } }
  for (const n of e.arp) if (n.lvl <= int) mVoice(th.rig, 'triangle', midiHz(n.m), t, n.d * sd * 0.8, def.boss ? 0.03 : 0.026 * (0.6 + 0.4 * hot), { pluck: 0.3 });
  if (fr > 0.15) for (const n of e.bell) mVoice(th.rig, 'sine', midiHz(n.m), t, n.d * sd, 0.045 * fr, { pluck: 0.05, rel: 0.4 });
  else if (def.bells && e.h && (i % 16) % 4 === 2) mVoice(th.rig, 'sine', midiHz(def.key + 48), t, 0.08, 0.02, { pluck: 0.2 }); // sleigh-bell ticks
  const dv = def.boss ? 1.1 : 1;
  if (e.k) mDrum(th.rig, 'k', t, 0.2 * dv * (0.85 + 0.15 * hot));
  if (e.s) mDrum(th.rig, 's', t, 0.07 * dv);
  if (e.h && (!def.boss || e.h === 1 || int >= 1)) mDrum(th.rig, 'h', t, 0.022 * (0.55 + 0.45 * hot));
  MUS.scheduled++;
}

// =====================================================================
// What plays when
// =====================================================================
// null = silence. { key, id, cold, frost, int }; the key changes when a different theme has to start.
function musicWant() {
  if (!(save.volMusic ?? 4)) return null;
  if (scene === 'map') {
    const th = mapS.thaw, warm = islandThawed() || (th && (th.phase === 'wave' || th.phase === 'talk2'));
    if (th && (th.phase === 'talk1' || th.phase === 'fly')) return null; // the quiet before the thaw
    return { id: 'map', cold: !warm, frost: warm ? 0 : 1, int: 0, key: `map|${warm ? 'w' : 'c'}` };
  }
  if (scene === 'play' && G) {
    if (G.done) return null; // the goal jingle plays alone
    const b = G.boss;
    if (b && b.dead) return null; // Zack is down: a moment of quiet for the Glutstein
    if (b && b.state !== 'wait' && G.area === 0) return { id: 'boss', cold: true, frost: THEMES.boss.frost, int: clamp(ZACK.hp - b.hp, 0, 2), key: 'boss' };
    const id = THEMES[G.def.id] ? G.def.id : 'w1-1', def = THEMES[id], frost = def.fixed ? def.frost : frostAmount(G.def), cold = !def.fixed && frost >= 0.6;
    return { id, cold, frost, int: 0, key: `${id}|${cold ? 'c' : 'w'}` };
  }
  return null;
}
function musicStart(w) {
  const def = THEMES[w.id], now = AC.currentTime, bpm = def.bpm * (1 - 0.1 * w.frost), stepDur = 60 / bpm / 4, rig = musicRig(stepDur);
  rig.tone.frequency.value = 6200 - 3800 * w.frost;
  rig.out.gain.setValueAtTime(0, now); rig.out.gain.setTargetAtTime(1, now, 0.25);
  MUS.cur = { key: w.key, def, ev: composeTheme(def, w.cold), rig, stepDur, frost: w.frost, i: 0, next: now + 0.1 };
}
function musicStop() {
  const th = MUS.cur; if (!th) return; MUS.cur = null;
  th.rig.out.gain.cancelScheduledValues(AC.currentTime); th.rig.out.gain.setTargetAtTime(0, AC.currentTime, 0.12);
  setTimeout(() => { try { th.rig.out.disconnect(); } catch (e) { /* already gone */ } }, 1500);
}
function musicPump() { // every 40 ms: follow the game, keep the next 350 ms scheduled
  MUS.vol = save.volMusic ?? 4;
  const w = musicWant(); MUS.want = w; MUS.wantKey = w ? w.key : null;
  if (!AC) return;
  if (AC.state !== 'running') { if (!document.hidden) AC.resume().catch(() => {}); return; } // a call or the app switcher can interrupt it: try again
  const now = AC.currentTime, bus = musicBus(), duck = dlg || menu || (G && G.freeze > 0) ? MUSIC.duck : 1;
  bus.gain.setTargetAtTime(MUSIC.bus * Math.pow(MUS.vol / 4, 2) * duck, now, 0.15);
  if (MUS.cur && (!w || MUS.cur.key !== w.key)) musicStop();
  if (w && !MUS.cur) musicStart(w);
  const th = MUS.cur; if (!th) return;
  MUS.int = w.int;
  th.rig.tone.frequency.setTargetAtTime(6200 - 3800 * w.frost, now, 0.3);
  while (th.next < now + MUSIC.look) { musicStep(th, th.i, Math.max(th.next, now)); th.next += th.stepDur; th.i = (th.i + 1) % MUSIC.steps; }
}
function setMusicVol(v) { // 0 (off) to 4
  save.volMusic = clamp(Math.round(v), 0, 4); if (save.volMusic) MUS.prevVol = save.volMusic; writeSave(); MUS.vol = save.volMusic;
}
function toggleMusic() { setMusicVol(save.volMusic ? 0 : MUS.prevVol || 4); }
function startMusic() { // from main.js once everything is loaded
  if (MUS.started) return; MUS.started = true;
  setInterval(musicPump, 40);
  document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) AC.suspend(); else AC.resume(); });
}
