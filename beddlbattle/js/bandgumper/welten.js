// Bandgumper: Farben der Ladenwelten
import { mod } from '../kern/helfer.js';
import { toRgb } from '../kern/farben.js';

// Ladenwelten, alle 25 Bänder eine neue
export const THEMES = [
  { n: 'Laden', fa: '#f4f0e8', fb: '#e9e4da', ct: '#c3cad6', ed: '#8792a5', bl: '#2a2d34' },
  { n: 'Frischmarkt', fa: '#eef5e4', fb: '#dcebcb', ct: '#c99d66', ed: '#8a6238', bl: '#2f2a26' },
  { n: 'Weihnachtszeit', fa: '#f7ebe7', fb: '#ecd5cf', ct: '#cfd8dc', ed: '#b3262f', bl: '#26302b' },
  { n: 'Nacht-Shopping', fa: '#2b3150', fb: '#232945', ct: '#3b4268', ed: '#00d8f0', bl: '#13151e' },
];

THEMES.forEach(t => {
  for (const k of ['fa', 'fb', 'ct', 'ed', 'bl']) t[k + 'R'] = toRgb(t[k]);
});

// aktuelle Farben und wie stark jede Welt gerade zählt (beim Übergang zwei gemischt)
export let theme = {};
export let themeWeights = [1, 0, 0, 0];

export function setTheme(f) {
  const a = Math.floor(f);
  const k = f - a;
  const A = THEMES[mod(a, 4)];
  const B = THEMES[mod(a + 1, 4)];
  const o = {};
  for (const key of ['fa', 'fb', 'ct', 'ed', 'bl']) {
    const x = A[key + 'R'];
    const y = B[key + 'R'];
    o[key] = `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
  }
  themeWeights = [0, 0, 0, 0];
  themeWeights[mod(a, 4)] += 1 - k;
  themeWeights[mod(a + 1, 4)] += k;
  theme = o;
}
