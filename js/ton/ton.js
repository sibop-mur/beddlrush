// Soundeffekte, alle direkt im Browser erzeugt

export let audio = null;

export function unlockAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch (e) {}
  try {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      const b = audio.createBuffer(1, 1, 22050);
      const s = audio.createBufferSource();
      s.buffer = b;
      s.connect(audio.destination);
      s.start(0);
    }
    if (audio.state !== 'running') audio.resume();
  } catch (e) {}
}

export function jumpSound() {
  beep(260, 0.18, 'sine', 0.18, 820);
  setTimeout(() => beep(820, 0.08, 'triangle', 0.06, 1100), 60);
}

// kleines "Huiii!" beim Springen im Wägelirase: gehauchtes h, Vokal gleitet von u nach i, Tonhöhe steigt vor Freude
let breathNoise = null;

export function huii() {
  if (!audio) return;
  try {
    const t = audio.currentTime + 0.005;
    const k = 0.95 + Math.random() * 0.1;
    const v = 0.5;
    const D = 0.42;
    const out = audio.createGain();
    out.connect(audio.destination);
    const o = audio.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(420 * k, t);
    o.frequency.exponentialRampToValueAtTime(560 * k, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(880 * k, t + D);
    const vib = audio.createOscillator();
    const vg = audio.createGain();
    vib.frequency.value = 9;
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(14 * k, t + D);
    vib.connect(vg).connect(o.frequency);
    const f1 = audio.createBiquadFilter();
    const f2 = audio.createBiquadFilter();
    f1.type = f2.type = 'bandpass';
    f1.Q.value = 4;
    f2.Q.value = 6;
    f1.frequency.setValueAtTime(330, t);
    f1.frequency.linearRampToValueAtTime(300, t + 0.16);
    f2.frequency.setValueAtTime(820, t);
    f2.frequency.setValueAtTime(820, t + 0.07);
    f2.frequency.exponentialRampToValueAtTime(2300, t + 0.17);
    const g2 = audio.createGain();
    g2.gain.value = 0.75;
    o.connect(f1).connect(out);
    o.connect(f2).connect(g2).connect(out);
    const g = out.gain;
    g.setValueAtTime(0.0001, t);
    g.setValueAtTime(0.0001, t + 0.035);
    g.linearRampToValueAtTime(v, t + 0.07);
    g.setValueAtTime(v, t + D - 0.14);
    g.exponentialRampToValueAtTime(0.0001, t + D);
    o.start(t);
    vib.start(t);
    o.stop(t + D + 0.02);
    vib.stop(t + D + 0.02);
    if (!breathNoise) {
      breathNoise = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.08), audio.sampleRate);
      const d = breathNoise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const n = audio.createBufferSource();
    const nf = audio.createBiquadFilter();
    const ng = audio.createGain();
    n.buffer = breathNoise;
    nf.type = 'bandpass';
    nf.frequency.value = 1500;
    nf.Q.value = 0.9;
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(0.06, t + 0.02);
    ng.gain.linearRampToValueAtTime(0.0001, t + 0.07);
    n.connect(nf).connect(ng).connect(audio.destination);
    n.start(t);
    n.stop(t + 0.08);
  } catch (e) {}
}

export function beep(f, d = 0.08, type = 'square', v = 0.05, f2) {
  if (!audio) return;
  try {
    const o = audio.createOscillator();
    const g = audio.createGain();
    const t = audio.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(t + d);
  } catch (e) {}
}

export const arpeggio = (fs, gap = 70, v = 0.05) =>
  fs.forEach((f, i) => setTimeout(() => beep(f, 0.1, 'triangle', v), i * gap));

export function tone(f, t, d, type, v) {
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + d + 0.02);
}

let hitNoise = null;

export function noiseHit(t, freq, d, v, type = 'highpass') {
  if (!hitNoise) {
    hitNoise = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.2), audio.sampleRate);
    const x = hitNoise.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  }
  const n = audio.createBufferSource();
  const f = audio.createBiquadFilter();
  const g = audio.createGain();
  n.buffer = hitNoise;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  n.connect(f).connect(g).connect(audio.destination);
  n.start(t);
  n.stop(t + d + 0.02);
}

// Trillerpfeife des Detektivs
export function whistle() {
  if (!audio) return;
  try {
    const t = audio.currentTime + 0.01;
    for (const [a, d] of [
      [0, 0.12],
      [0.18, 0.32],
    ]) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      const lf = audio.createOscillator();
      const lg2 = audio.createGain();
      o.type = 'sine';
      o.frequency.value = 2650;
      lf.frequency.value = 27;
      lg2.gain.value = 160;
      lf.connect(lg2).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t + a);
      g.gain.linearRampToValueAtTime(0.07, t + a + 0.015);
      g.gain.setValueAtTime(0.07, t + a + d - 0.03);
      g.gain.linearRampToValueAtTime(0.0001, t + a + d);
      o.connect(g).connect(audio.destination);
      o.start(t + a);
      lf.start(t + a);
      o.stop(t + a + d + 0.02);
      lf.stop(t + a + d + 0.02);
    }
  } catch (e) {}
}
