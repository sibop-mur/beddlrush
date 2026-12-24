// Menümusik: lockerer Swing zum Schlendern durch die Regale
// 16 Takte zu 8 Achteln, beim zweiten Durchgang spielt eine andere Stimme
import { tone, noiseHit } from './ton.js';

const hz = m => 440 * Math.pow(2, (m - 69) / 12);

// je Takt: Akkord, laufender Bass (4 Viertel), Melodie (8 Achtel, 0 = Pause)
const BARS = [
  [
    [64, 67, 71],
    [48, 52, 55, 57],
    [76, 0, 79, 81, 0, 79, 76, 0],
  ],
  [
    [61, 64, 67],
    [57, 55, 52, 49],
    [73, 0, 0, 76, 0, 0, 0, 0],
  ],
  [
    [60, 65, 69],
    [50, 53, 57, 53],
    [74, 0, 77, 79, 0, 77, 74, 0],
  ],
  [
    [59, 65, 67],
    [55, 53, 50, 47],
    [71, 0, 0, 74, 0, 0, 0, 0],
  ],
  [
    [59, 62, 67],
    [52, 55, 59, 55],
    [76, 0, 79, 83, 0, 81, 79, 0],
  ],
  [
    [61, 64, 67],
    [57, 55, 52, 49],
    [81, 79, 76, 0, 73, 0, 0, 0],
  ],
  [
    [60, 65, 69],
    [50, 57, 53, 50],
    [77, 0, 76, 74, 0, 72, 74, 0],
  ],
  [
    [59, 65, 67],
    [43, 47, 50, 47],
    [0, 0, 71, 72, 74, 0, 79, 0],
  ],
  [
    [60, 64, 69],
    [53, 57, 60, 57],
    [81, 0, 0, 81, 0, 79, 81, 0],
  ],
  [
    [60, 63, 69],
    [54, 57, 60, 57],
    [84, 0, 81, 0, 78, 0, 0, 0],
  ],
  [
    [60, 64, 67],
    [55, 52, 48, 52],
    [79, 0, 0, 79, 0, 76, 79, 0],
  ],
  [
    [61, 64, 67],
    [57, 55, 52, 49],
    [81, 0, 79, 0, 76, 0, 73, 0],
  ],
  [
    [60, 65, 69],
    [50, 53, 57, 60],
    [74, 77, 81, 0, 77, 0, 74, 0],
  ],
  [
    [59, 65, 67],
    [55, 53, 50, 47],
    [79, 0, 77, 0, 74, 0, 71, 0],
  ],
  [
    [60, 64, 69],
    [48, 52, 55, 57],
    [72, 0, 76, 79, 0, 84, 0, 0],
  ],
  [
    [59, 65, 67],
    [55, 50, 47, 43],
    [0, 0, 0, 79, 0, 83, 0, 0],
  ],
];

// Vibraphon: Grundton mit einem leisen Oberton, der schneller verklingt
function vibes(m, t, d) {
  tone(hz(m), t, d * 3, 'sine', 0.017);
  tone(hz(m) * 4, t, d * 0.7, 'sine', 0.0035);
}

// Klarinette: kürzer und runder, eine Oktave tiefer
function reed(m, t, d) {
  tone(hz(m - 12), t, d * 1.9, 'triangle', 0.02);
  tone(hz(m), t, d * 1.2, 'sine', 0.004);
}

function play(step, t, d) {
  const bar = (step >> 3) % BARS.length;
  const at = step % 8;
  const second = Math.floor(step / (BARS.length * 8)) % 2 === 1;
  const [chord, bass, lead] = BARS[bar];
  if (lead[at]) (second ? reed : vibes)(lead[at], t, d);
  if (at % 2 === 0) tone(hz(bass[at / 2]), t, d * 1.9, 'triangle', at ? 0.026 : 0.031);
  // Orgel auf der Eins und kurz vor der Drei, in jedem vierten Takt zusätzlich vor der nächsten Eins
  if (at === 0 || at === 3 || (at === 7 && bar % 4 === 3)) {
    for (const k of chord) tone(hz(k), t, d * (at ? 1.1 : 1.8), 'sine', 0.0065);
  }
  // Fingerschnippen auf zwei und vier, dazu leise Besen
  if (at === 2 || at === 6) noiseHit(t, 2300, 0.06, 0.03, 'bandpass');
  noiseHit(t, 7500, at % 2 ? 0.03 : 0.045, at % 4 === 2 ? 0.007 : 0.004);
  // Kasse im Hintergrund: piep-piep
  if (bar % 8 === 7 && at < 2) tone(1245, t, 0.07, 'sine', 0.008);
}

// tempo: Vielfaches von 112 Schlägen pro Minute, swing: So viel später kommt jede zweite Achtel
export const MENU = { tempo: 1.08, swing: 0.3, play };
