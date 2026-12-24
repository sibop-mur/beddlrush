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

// Lautstärkeregler, der stumm beginnt. Ohne das spielt Safari den ersten Moment eines geplanten Tons
// manchmal in voller Lautstärke, das knackt.
function quietGain() {
  const g = audio.createGain();
  g.gain.value = 0;
  return g;
}

// voice = Tonhöhe der Figur
export function jumpSound(voice = 1) {
  beep(260 * voice, 0.18, 'sine', 0.18, 820 * voice);
  setTimeout(() => beep(820 * voice, 0.08, 'triangle', 0.06, 1100 * voice), 60);
}

// Fröhliches "Uiii!" beim Springen im Wägelirase: Der Stimmton läuft durch vier Filter (Formanten),
// die von der Mundform u nach i gleiten. Die Tonhöhe steigt schnell und kippt am Schluss leicht ab.
const UIII_TIME = 0.42;
const UIII_PITCH = [
  520, 541, 561, 583, 609, 640, 679, 724, 775, 832, 893, 956, 1020, 1081, 1135, 1180, 1202, 1195, 1170, 1136, 1103,
  1080,
];
// je Formant: Hertz bei u, Hertz bei i, Güte, Lautstärke
const UIII_FORMANTS = [
  [390, 360, 3.5, 1.6],
  [980, 2850, 5.6, 0.96],
  [2750, 3600, 6.3, 0.61],
  [3900, 4600, 7, 0.32],
];

export function uiii(pitch = 1) {
  if (!audio) return;
  try {
    const t = audio.currentTime + 0.01;
    const end = t + UIII_TIME;
    const k = pitch * (0.96 + Math.random() * 0.08); // jeder Sprung klingt ein wenig anders
    const out = quietGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(0.3, t + 0.054);
    out.gain.linearRampToValueAtTime(0.255, t + UIII_TIME * 0.72);
    out.gain.exponentialRampToValueAtTime(0.0003, end);
    out.connect(audio.destination);

    const voice = audio.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueCurveAtTime(
      UIII_PITCH.map(f => f * k),
      t,
      UIII_TIME,
    );
    const vibrato = audio.createOscillator();
    const depth = audio.createGain();
    vibrato.frequency.value = 8;
    depth.gain.setValueAtTime(0, t + UIII_TIME * 0.3);
    depth.gain.linearRampToValueAtTime(12, t + UIII_TIME * 0.75);
    vibrato.connect(depth).connect(voice.frequency);

    const soft = audio.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 3200;
    soft.Q.value = 0.3;
    voice.connect(soft);
    for (const [u, i, q, level] of UIII_FORMANTS) {
      const f = audio.createBiquadFilter();
      const g = audio.createGain();
      f.type = 'bandpass';
      f.Q.value = q;
      f.frequency.setValueAtTime(u, t);
      f.frequency.setValueAtTime(u, t + 0.05);
      f.frequency.exponentialRampToValueAtTime(i, t + 0.15);
      g.gain.value = level;
      soft.connect(f).connect(g).connect(out);
    }
    // etwas Grundton, damit die Stimme nicht dünn klingt
    const body = audio.createBiquadFilter();
    const bodyLevel = audio.createGain();
    body.type = 'lowpass';
    body.frequency.value = 900;
    bodyLevel.gain.value = 0.3;
    soft.connect(body).connect(bodyLevel).connect(out);

    for (const o of [voice, vibrato]) {
      o.start(t);
      o.stop(end + 0.02);
    }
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
  const g = quietGain();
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
  const g = quietGain();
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
      const g = quietGain();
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
