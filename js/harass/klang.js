// Geräusche beim Auspacken
import { audio, beep, arpeggio, noiseHit } from '../ton/ton.js';

const noise = (freq, d, v, type, wait = 0) => {
  if (!audio) return;
  try {
    noiseHit(audio.currentTime + 0.01 + wait, freq, d, v, type);
  } catch (e) {}
};

const SOUNDS = {
  // Auftritte
  knack: () => noise(2600, 0.05, 0.2, 'bandpass'),
  krach() {
    noise(1800, 0.16, 0.22, 'bandpass');
    noise(500, 0.2, 0.25, 'lowpass');
  },
  roll: () => beep(110, 0.75, 'triangle', 0.09, 190),
  pop: () => beep(300, 0.14, 'sine', 0.16, 900),
  fall: () => beep(1300, 0.42, 'sine', 0.06, 180),
  donner() {
    beep(110, 0.4, 'sine', 0.3, 38);
    noise(260, 0.2, 0.4, 'lowpass');
  },
  sauer: () => beep(900, 0.13, 'sawtooth', 0.03, 520),
  bohr: () => beep(70, 0.95, 'sawtooth', 0.05, 340),
  hopp: () => beep(420, 0.13, 'sine', 0.14, 980),
  pump: () => beep(140, 0.24, 'triangle', 0.14, 330),
  druck() {
    for (let k = 0; k < 9; k++) noise(3200, 0.045, 0.07, 'bandpass', k * 0.09);
  },
  segeln: () => beep(760, 0.55, 'sine', 0.05, 330),
  blubb() {
    for (let k = 0; k < 4; k++) setTimeout(() => beep(170 + k * 45, 0.09, 'sine', 0.13, 320 + k * 60), k * 85);
  },
  zieh: () => beep(180, 0.6, 'triangle', 0.07, 520),
  zisch() {
    noise(1500, 0.55, 0.22, 'bandpass');
    beep(180, 0.5, 'sawtooth', 0.05, 1100);
  },
  glanz: () => arpeggio([784, 988, 1175, 1568, 1976, 2349], 110, 0.05),
  // Kiste
  herein: () => beep(85, 0.7, 'triangle', 0.07, 60),
  stopp() {
    noise(300, 0.12, 0.25, 'lowpass');
    beep(120, 0.12, 'sine', 0.16, 60);
  },
  aufbau: () => beep(130, 0.75, 'sawtooth', 0.035, 760),
  piep: () => beep(1850, 0.13, 'square', 0.06),
  auf() {
    noise(900, 0.2, 0.35, 'bandpass');
    noise(220, 0.2, 0.4, 'lowpass');
    beep(150, 0.35, 'sine', 0.22, 45);
  },
};

export const play = name => SOUNDS[name]();

// jeder Schlag klingt etwas höher
export function knock(n) {
  noise(420, 0.1, 0.4, 'lowpass');
  noise(2200, 0.05, 0.14, 'bandpass');
  beep(150 + n * 45, 0.13, 'sine', 0.16, 80 + n * 20);
}

// das Licht springt eine Stufe höher
export const levelUp = level =>
  arpeggio(
    [523, 659, 784, 1047].map(f => f * 2 ** ((level - 1) / 4)),
    55,
    0.06,
  );

const FANFARES = [
  [523, 784],
  [523, 659, 784],
  [523, 659, 784, 1047],
  [523, 659, 784, 1047, 1319, 1568],
];
export const fanfare = level => arpeggio(FANFARES[level], 95, 0.07);
