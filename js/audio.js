'use strict';
// Sound: small Web Audio synth for the prototype. The full song engine from Dino-Advent comes over in a later phase.
// =====================================================================
// Sound
// =====================================================================
let AC = null, master = null;
function audioUnlock() { // browsers only start audio after a user gesture
  if (!AC) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    AC = new C(); master = AC.createGain(); master.gain.value = 0.5;
    const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
  }
  if (AC.state === 'suspended') AC.resume();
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
const SFX = {
  click() { tone(660, 880, 0.06, 'triangle', 0.15); },
  jump(big) { tone(big ? 300 : 340, big ? 760 : 680, 0.16, 'square', 0.09); tone(big ? 150 : 170, big ? 380 : 340, 0.16, 'triangle', 0.1); },
  land(hard) { noise(hard ? 0.12 : 0.06, hard ? 0.22 : 0.1, hard ? 500 : 900); },
  skid() { noise(0.14, 0.08, 2400); },
  amber(n = 0) { const f = 988 * Math.pow(2, (n % 5) * 2 / 12); tone(f, f, 0.07, 'square', 0.07); tone(f * 1.5, f * 1.5, 0.14, 'triangle', 0.09, 0.05); },
  checkpoint() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.14, i * 0.08)); },
  fall() { tone(700, 120, 0.7, 'triangle', 0.16); },
  goal() { [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, f, i === 5 ? 0.6 : 0.14, 'square', 0.08, i * 0.12)); [262, 330, 392, 523].forEach((f, i) => tone(f, f, 0.5, 'triangle', 0.12, 0.36 + i * 0.12)); },
};
