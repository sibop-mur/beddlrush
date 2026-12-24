// Jedes besondere Wägeli hat seine eigene Hupe: beim Start und beim Antippen im Shop
import { beep } from './ton.js';

// [nach wie vielen ms, Tonhöhe, Dauer in s, Klang, Lautstärke, Tonhöhe am Schluss]
const HORNS = {
  rost: [
    [0, 95, 0.12, 'sawtooth', 0.045, 60],
    [170, 90, 0.12, 'sawtooth', 0.04, 55],
    [330, 100, 0.16, 'sawtooth', 0.045, 48],
    [560, 240, 0.09, 'square', 0.03, 90],
  ],
  turbo: [
    [0, 110, 0.35, 'sawtooth', 0.04, 340],
    [360, 1500, 0.22, 'sine', 0.025, 500],
  ],
  taxi: [
    [0, 440, 0.13, 'square', 0.03],
    [0, 554, 0.13, 'square', 0.02],
    [200, 440, 0.24, 'square', 0.03],
    [200, 554, 0.24, 'square', 0.02],
  ],
  wanne: [
    [0, 900, 0.1, 'square', 0.022, 520],
    [170, 960, 0.12, 'square', 0.022, 500],
    [380, 420, 0.1, 'sine', 0.05, 900],
    [480, 520, 0.1, 'sine', 0.05, 1100],
  ],
  // drei Töne wie auf der Passstrasse
  poschti: [
    [0, 554, 0.26, 'triangle', 0.075],
    [230, 330, 0.24, 'triangle', 0.075],
    [450, 440, 0.55, 'triangle', 0.075],
  ],
  porschti: [
    [0, 130, 0.3, 'sawtooth', 0.04, 300],
    [260, 170, 0.45, 'sawtooth', 0.04, 460],
  ],
  // Glacewagen
  formel: [
    [0, 1047, 0.14, 'sine', 0.05],
    [130, 1319, 0.14, 'sine', 0.05],
    [260, 1568, 0.14, 'sine', 0.05],
    [390, 1319, 0.14, 'sine', 0.05],
    [520, 2093, 0.3, 'sine', 0.045],
  ],
  rapperari: [
    [0, 190, 0.2, 'sawtooth', 0.04, 520],
    [200, 240, 0.2, 'sawtooth', 0.04, 640],
    [400, 300, 0.5, 'sawtooth', 0.04, 880],
  ],
  traktor: [0, 130, 260, 390, 520, 650].map(ms => [ms, 72, 0.08, 'sawtooth', 0.06, 50]),
  // Cis-Gis-Horn
  blaulicht: [0, 280, 560].flatMap(ms => [
    [ms, 554, 0.16, 'triangle', 0.06],
    [ms + 140, 831, 0.16, 'triangle', 0.06],
  ]),
  lambo: [
    [0, 90, 0.7, 'sawtooth', 0.045, 620],
    [90, 135, 0.6, 'square', 0.014, 930],
  ],
  ufo: [0, 160, 320, 480].map((ms, i) => [ms, i % 2 ? 1300 : 420, 0.2, 'sine', 0.045, i % 2 ? 420 : 1300]),
};

export function honk(kind) {
  for (const [ms, ...sound] of HORNS[kind] || []) setTimeout(() => beep(...sound), ms);
}
