// Spielfläche: Grösse, Schärfe und automatische Grafikqualität
import { $, stage } from './dom.js';
import { clamp } from './helfer.js';
import { load, store } from './speicher.js';
import { mode, games } from './zustand.js';
import { BELT_W } from '../bandgumper/baender.js';

const canvas = $('c');
export const ctx = canvas.getContext('2d');

// Grösse der Leinwand: U = eine Bandhöhe, W/H = Breite und Höhe (alles in CSS-Pixeln), dpr = Schärfe
export let U = 50;
export let W = 350;
export let H = 600;
export let dpr = 1;

// Grafikqualität: 2 = volle Schärfe und alle Effekte, 1 = weniger Effekte, 0 = sparsam. Wird automatisch gesenkt, wenn das Spiel ruckelt.
export let quality = clamp(+load('beddlrush-q', 2) || 0, 0, 2);

export function resize() {
  const r = stage.getBoundingClientRect();
  W = r.width;
  H = r.height;
  U = W / BELT_W;
  dpr = Math.min([1.5, 2, 3][quality], window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
}

export function watchSize() {
  new ResizeObserver(resize).observe(stage);
}

// misst beim Spielen die Bildrate: unter 40 fps wird die Qualität eine Stufe gesenkt (gemerkt fürs nächste Mal)
let fpsTime = 0;
let fpsFrames = 0;
let fpsGood = 0;

export function watchQuality(raw) {
  const g = games[mode];
  if (!g.watchFps || !g.playing() || !(raw > 0) || raw > 0.25) return;
  fpsTime += raw;
  fpsFrames++;
  if (fpsTime < 3) return;
  const fps = fpsFrames / fpsTime;
  fpsTime = fpsFrames = 0;
  if (fps < 40 && quality > 0) {
    quality--;
    fpsGood = -99;
  } else if (fps > 57 && quality < 2 && ++fpsGood >= 4) {
    quality++;
    fpsGood = -99;
  } else return;
  store('beddlrush-q', quality);
  resize();
}
