'use strict';
// Sound: small Web Audio synth for the prototype. The full song engine from Dino-Advent comes over in a later phase.
// =====================================================================
// Sound
// =====================================================================
let AC = null, master = null;
function audioUnlock() { // browsers only start audio after a user gesture (iOS: a finished tap, so this also runs on pointerup / touchend / click)
  if (!AC) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older browsers */ } // iOS 17+: play even when the ringer switch is on silent
    AC = new C(); master = AC.createGain(); master.gain.value = 0.5;
    const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
    try { const b = AC.createBuffer(1, 1, 22050), s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.start(0); } catch (e) { /* the silent blip that wakes old iOS */ }
  }
  if (AC.state !== 'running') AC.resume().catch(() => {}); // 'suspended', or 'interrupted' after a call or the app switcher
}
function sfxVol() { return (save.volSfx ?? 4) / 4; }
// one synth note: frequency slides from f0 to f1 over dur
function tone(f0, f1, dur, type = 'square', vol = 0.2, at = 0) {
  if (!AC || !sfxVol()) return;
  const t0 = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol * sfxVol(), t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
let noiseBuf = null;
function noise(dur, vol = 0.2, freq = 800, at = 0) {
  if (!AC || !sfxVol()) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t0 = AC.currentTime + at, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol * sfxVol(), t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + 0.02);
}
// Fabio's roar: a growl (sawtooth through a closing low-pass, chopped by a fast tremolo), a breath of noise and a sub thump.
function roarSound() {
  if (!AC || !sfxVol()) return;
  const t0 = AC.currentTime, v = sfxVol();
  const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(), am = AC.createOscillator(), amG = AC.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t0); o.frequency.linearRampToValueAtTime(190, t0 + 0.2); o.frequency.linearRampToValueAtTime(150, t0 + 0.6); o.frequency.exponentialRampToValueAtTime(55, t0 + 1.1);
  f.type = 'lowpass'; f.frequency.setValueAtTime(1300, t0); f.frequency.exponentialRampToValueAtTime(280, t0 + 1.1);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.32 * v, t0 + 0.03); g.gain.setValueAtTime(0.32 * v, t0 + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15);
  am.frequency.value = 32; amG.gain.value = 0.5; am.connect(amG); amG.connect(g.gain); // growl
  o.connect(f); f.connect(g); g.connect(master); o.start(t0); am.start(t0); o.stop(t0 + 1.2); am.stop(t0 + 1.2);
  noise(0.9, 0.3, 1100); noise(0.15, 0.4, 2600);
  tone(60, 38, 0.5, 'sine', 0.35);
}
const SFX = {
  click() { tone(660, 880, 0.06, 'triangle', 0.15); },
  jump(big) { tone(big ? 300 : 340, big ? 760 : 680, 0.16, 'square', 0.09); tone(big ? 150 : 170, big ? 380 : 340, 0.16, 'triangle', 0.1); },
  land(hard) { noise(hard ? 0.12 : 0.06, hard ? 0.22 : 0.1, hard ? 500 : 900); },
  skid() { noise(0.14, 0.08, 2400); },
  amber(n = 0) { const f = 988 * Math.pow(2, (n % 5) * 2 / 12); tone(f, f, 0.07, 'square', 0.07); tone(f * 1.5, f * 1.5, 0.14, 'triangle', 0.09, 0.05); },
  checkpoint() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.14, i * 0.08)); },
  fall() { tone(700, 120, 0.7, 'triangle', 0.16); },
  bump() { tone(180, 120, 0.08, 'square', 0.1); noise(0.05, 0.12, 700); },
  kick() { tone(220, 520, 0.1, 'square', 0.1); noise(0.07, 0.14, 1500); tone(660, 880, 0.08, 'triangle', 0.08, 0.06); },
  snap() { tone(420, 160, 0.06, 'square', 0.09); noise(0.04, 0.1, 2600); },
  sprout() { [392, 523, 659, 784].forEach((f, i) => tone(f, f * 1.02, 0.1, 'triangle', 0.12, i * 0.06)); },
  crumble() { noise(0.25, 0.28, 1200); tone(140, 60, 0.2, 'square', 0.08); },
  grow() { [0, 1, 2, 3, 4, 5].forEach(i => { const f = 262 * Math.pow(2, (i * 2 + (i % 2) * 3) / 12); tone(f, f, 0.08, 'square', 0.08, i * 0.07); }); tone(523, 1047, 0.4, 'triangle', 0.1, 0.42); },
  shrink() { [5, 4, 3, 2, 1, 0].forEach((n, i) => { const f = 262 * Math.pow(2, n * 2 / 12); tone(f, f, 0.07, 'square', 0.07, i * 0.06); }); },
  hurt() { tone(520, 180, 0.22, 'sawtooth', 0.08); noise(0.1, 0.15, 900); },
  oof() { tone(300, 140, 0.15, 'triangle', 0.14); },
  stomp(chain = 1) { const f = 330 * Math.pow(2, Math.min(chain - 1, 7) * 2 / 12); noise(0.06, 0.18, 1500); tone(f, f * 2, 0.12, 'square', 0.09, 0.02); }, // the bounce climbs with the chain
  heart() { tone(659, 659, 0.08, 'triangle', 0.14); tone(988, 988, 0.2, 'triangle', 0.14, 0.08); },
  fire() { noise(0.18, 0.25, 1800); tone(220, 90, 0.18, 'sawtooth', 0.07); },
  melt() { noise(0.45, 0.2, 3000); tone(1200, 400, 0.3, 'sine', 0.06); },
  roar() { roarSound(); },
  dash() { tone(260, 1040, 0.22, 'square', 0.06); tone(520, 1560, 0.18, 'triangle', 0.06, 0.08); noise(0.15, 0.1, 3200); }, // Volldampf: the meter is full
  grab() { tone(300, 200, 0.06, 'square', 0.1); tone(180, 240, 0.08, 'triangle', 0.12, 0.04); }, // Rex snaps something up
  toss() { tone(260, 700, 0.12, 'triangle', 0.12); noise(0.08, 0.12, 2000); },
  jump2() { tone(520, 980, 0.14, 'square', 0.07); tone(780, 1400, 0.1, 'triangle', 0.06, 0.03); },
  poundStart() { tone(600, 900, 0.1, 'triangle', 0.08); },
  pound() { noise(0.2, 0.35, 600); tone(110, 45, 0.25, 'sine', 0.3); },
  drop() { tone(500, 250, 0.12, 'triangle', 0.08); },
  warpIn() { [784, 659, 523, 392, 262].forEach((f, i) => tone(f, f * 0.98, 0.09, 'square', 0.06, i * 0.07)); },
  warpOut() { [262, 392, 523, 659, 784].forEach((f, i) => tone(f, f * 1.02, 0.09, 'square', 0.06, i * 0.07)); },
  steal() { [1320, 990, 1480].forEach((f, i) => tone(f, f * 0.9, 0.07, 'square', 0.06, i * 0.06)); noise(0.08, 0.1, 3000, 0.02); }, // a cheeky triple chirp
  charge() { tone(300, 760, 0.28, 'sawtooth', 0.07); noise(0.2, 0.16, 2200); },
  swoop() { tone(900, 200, 0.4, 'sawtooth', 0.06); noise(0.3, 0.12, 2800); },
  spit() { tone(500, 1100, 0.1, 'square', 0.07); noise(0.1, 0.14, 3000); },
  clonk() { tone(1200, 700, 0.1, 'square', 0.08); tone(300, 200, 0.12, 'triangle', 0.12); noise(0.05, 0.15, 3500); },
  warn() { tone(880, 880, 0.08, 'square', 0.08); tone(880, 880, 0.08, 'square', 0.08, 0.14); },
  bossHit() { tone(220, 90, 0.3, 'sawtooth', 0.12); noise(0.2, 0.3, 900); tone(660, 990, 0.15, 'triangle', 0.1, 0.12); },
  crash() { noise(0.35, 0.4, 500); tone(90, 40, 0.35, 'sine', 0.35); },
  gate() { noise(0.4, 0.2, 400); for (let i = 0; i < 5; i++) tone(140 - i * 10, 120 - i * 10, 0.05, 'square', 0.06, i * 0.07); },
  icicle() { tone(2400, 1800, 0.12, 'triangle', 0.06); noise(0.1, 0.15, 5000, 0.05); },
  bossStart() { [196, 233, 262, 311].forEach((f, i) => tone(f, f, 0.22, 'sawtooth', 0.07, i * 0.14)); noise(0.5, 0.15, 300, 0.5); },
  glut() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.12, i * 0.09)); },
  crack() { noise(0.18, 0.3, 1600); tone(300, 120, 0.15, 'square', 0.06); },
  creak() { tone(180, 140, 0.25, 'sawtooth', 0.04); tone(220, 160, 0.2, 'sawtooth', 0.03, 0.12); },
  boing(big) { tone(big ? 160 : 200, big ? 900 : 760, 0.22, 'triangle', 0.14); tone(big ? 320 : 400, big ? 1400 : 1200, 0.18, 'sine', 0.06, 0.03); },
  tick(fast) { tone(fast ? 1760 : 1320, fast ? 1760 : 1320, 0.035, 'square', 0.05); }, // a timed switch running down
  switch() { tone(660, 660, 0.06, 'square', 0.08); tone(990, 990, 0.1, 'square', 0.08, 0.07); noise(0.08, 0.15, 1200); },
  spark(n = 1) { [784, 988, 1175, 1568].forEach((f, i) => tone(f * (1 + (n - 1) * 0.06), f * 1.01, 0.16, 'triangle', 0.12, i * 0.06)); },
  puff() { noise(0.2, 0.25, 900); tone(160, 90, 0.15, 'sine', 0.2); },
  rumble() { noise(1.2, 0.3, 220); tone(70, 45, 1.0, 'sine', 0.25); },
  splash() { noise(0.4, 0.3, 2400); tone(500, 180, 0.3, 'sine', 0.1); },
  laugh() { [523, 494, 523, 440].forEach((f, i) => tone(f, f * 0.94, 0.11, 'sawtooth', 0.06, i * 0.13)); },
  blip(p = 1) { tone(360 * p, 400 * p, 0.04, 'square', 0.035); }, // one letter of a speech line; p = the speaker's pitch
  thaw() { noise(1.4, 0.18, 500); tone(70, 50, 1.2, 'sine', 0.25); [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f * 1.01, 0.5, 'triangle', 0.1, 0.3 + i * 0.16)); },
  goal() { [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, f, i === 5 ? 0.6 : 0.14, 'square', 0.08, i * 0.12)); [262, 330, 392, 523].forEach((f, i) => tone(f, f, 0.5, 'triangle', 0.12, 0.36 + i * 0.12)); },
};
