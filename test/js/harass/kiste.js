// Der Harass: Holzkiste mit Latten, durch deren Ritzen das Licht dringt.
// Masse in Einheiten, (0, 0) = Mitte der Unterkante vorn
import { circle, linearGradient, poly, roundRect, drawTextOn } from '../zeichnen/formen.js';

export const CRATE_W = 3.6;
export const CRATE_H = 2.35;
const BACK_W = 3.05; // hintere Kante, wegen der Perspektive schmaler
const DEPTH = 0.55;
const POST = 0.36;

const WOOD = { light: '#e9b877', mid: '#cf9450', dark: '#9a6530', line: '#7c4d20', ink: '#5a3412' };
const GOLD = { light: '#fff0a8', mid: '#f7c531', dark: '#c98a00', line: '#9b6700', ink: '#7a4d00' };
const VIOLET = { light: '#d9a8ff', mid: '#a865ea', dark: '#6d35b0', line: '#47207a', ink: '#fff0a8' };
// look: '' aus Holz, 'gold' oder 'violett'
const MATERIAL = { gold: GOLD, violett: VIOLET };

function board(c, x, y, w, h, m, seed) {
  c.fillStyle = linearGradient(c, 0, y, 0, y + h, [
    [0, m.light],
    [0.18, m.mid],
    [1, m.dark],
  ]);
  roundRect(c, x, y, w, h, 0.06);
  c.fill();
  c.strokeStyle = m.line;
  c.lineWidth = 0.035;
  c.stroke();
  // Maserung
  c.globalAlpha = 0.35;
  c.lineWidth = 0.022;
  c.beginPath();
  for (let k = 0; k < 3; k++) {
    const yy = y + h * (0.3 + k * 0.22);
    const bend = Math.sin(seed * 3 + k * 2) * h * 0.12;
    c.moveTo(x + w * (0.04 + 0.03 * k), yy);
    c.bezierCurveTo(x + w * 0.3, yy + bend, x + w * 0.6, yy - bend, x + w * (0.96 - 0.04 * k), yy);
  }
  c.stroke();
  c.globalAlpha = 1;
}

function nails(c, x, y, h) {
  c.fillStyle = '#5b6475';
  circle(c, x, y + h * 0.3, 0.05);
  circle(c, x, y + h * 0.72, 0.05);
  c.fillStyle = 'rgba(255,255,255,.75)';
  circle(c, x - 0.015, y + h * 0.3 - 0.015, 0.018);
  circle(c, x - 0.015, y + h * 0.72 - 0.015, 0.018);
}

function drawBarcode(c, x, y) {
  c.fillStyle = '#fffdf6';
  roundRect(c, x - 0.36, y - 0.22, 0.72, 0.44, 0.04);
  c.fill();
  c.fillStyle = '#14213d';
  for (let k = 0, xx = x - 0.29; xx < x + 0.27; k++) {
    const w = [0.02, 0.05, 0.03, 0.02, 0.06][(k * 7) % 5];
    c.fillRect(xx, y - 0.15, w, 0.3);
    xx += w + [0.03, 0.02, 0.045][k % 3];
  }
}

function drawCrown(c, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = '#fff6cf';
  c.strokeStyle = GOLD.ink;
  c.lineWidth = 0.09;
  c.lineJoin = 'round';
  poly(c, [
    [-0.7, 0.42],
    [-0.8, -0.35],
    [-0.36, 0],
    [0, -0.6],
    [0.36, 0],
    [0.8, -0.35],
    [0.7, 0.42],
  ]);
  c.fill();
  c.stroke();
  c.fillStyle = '#e63946';
  circle(c, 0, 0.14, 0.13);
  c.restore();
}

// feste Risse, damit sie beim Wackeln nicht springen
const CRACKS = [
  [
    [-0.9, -1.98],
    [-0.62, -1.8],
    [-0.7, -1.66],
    [-0.42, -1.5],
  ],
  [
    [1.05, -0.62],
    [0.8, -0.44],
    [0.92, -0.3],
    [0.62, -0.12],
  ],
  [
    [0.35, -1.98],
    [0.52, -1.78],
    [0.4, -1.68],
    [0.66, -1.5],
  ],
];

// light = Farbe des Lichts, glow 0–1 = wie stark, cracks = Anzahl Risse, look = Holz
export function drawCrate(c, { light, glow, cracks, look }) {
  const m = MATERIAL[look] || WOOD;
  const hw = CRATE_W / 2;
  c.lineJoin = 'round';
  // hinter den Latten
  c.fillStyle = '#241206';
  c.fillRect(-hw + 0.05, -CRATE_H + 0.03, CRATE_W - 0.1, CRATE_H - 0.06);
  if (glow > 0) {
    c.save();
    c.globalAlpha = Math.min(1, glow * 1.1);
    c.fillStyle = light;
    c.shadowColor = light;
    c.shadowBlur = 30 * glow;
    c.fillRect(-hw + 0.05, -CRATE_H + 0.03, CRATE_W - 0.1, CRATE_H - 0.06);
    c.restore();
  }
  // drei Latten mit Ritzen dazwischen
  const slat = 0.62;
  const gap = (CRATE_H - 3 * slat) / 2;
  for (let k = 0; k < 3; k++) board(c, -hw + 0.08, -CRATE_H + k * (slat + gap), CRATE_W - 0.16, slat, m, k + 1);
  // Griff in der obersten Latte
  c.fillStyle = '#241206';
  roundRect(c, -0.48, -CRATE_H + 0.2, 0.96, 0.25, 0.125);
  c.fill();
  if (glow > 0) {
    c.save();
    c.globalAlpha = glow;
    c.fillStyle = light;
    c.fill();
    c.restore();
  }
  if (look === 'gold') drawCrown(c, 0, -CRATE_H / 2, 0.46);
  else {
    c.save();
    c.translate(-0.42, -CRATE_H / 2 + 0.02);
    c.scale(0.01, 0.01);
    drawTextOn(c, 'BeddlRush', 0, 0, 38, m.ink);
    c.restore();
    drawBarcode(c, 0.98, -CRATE_H / 2);
  }
  // Eckpfosten
  for (const x of [-hw, hw - POST]) {
    c.fillStyle = linearGradient(c, x, 0, x + POST, 0, [
      [0, m.light],
      [0.35, m.mid],
      [1, m.dark],
    ]);
    roundRect(c, x, -CRATE_H - 0.02, POST, CRATE_H + 0.04, 0.05);
    c.fill();
    c.strokeStyle = m.line;
    c.lineWidth = 0.035;
    c.stroke();
    for (let k = 0; k < 3; k++) nails(c, x + POST / 2, -CRATE_H + k * (slat + gap), slat);
  }
  // Risse, durch die es leuchtet
  c.lineCap = 'round';
  for (const pts of CRACKS.slice(0, cracks)) {
    for (const [col, w] of [
      ['#2a1608', 0.12],
      [light, 0.05],
    ]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    }
  }
}

// Deckel: drei Bretter, (0, 0) = Mitte der Vorderkante
export function drawLid(c, look) {
  const m = MATERIAL[look] || WOOD;
  const hw = CRATE_W / 2 + 0.1;
  const bw = BACK_W / 2 + 0.06;
  poly(c, [
    [-hw, 0],
    [-bw, -DEPTH - 0.04],
    [bw, -DEPTH - 0.04],
    [hw, 0],
  ]);
  c.fillStyle = linearGradient(c, 0, -DEPTH, 0, 0, [
    [0, m.mid],
    [1, m.light],
  ]);
  c.fill();
  c.strokeStyle = m.line;
  c.lineWidth = 0.04;
  c.lineJoin = 'round';
  c.stroke();
  c.beginPath();
  for (const f of [0.34, 0.67]) {
    const x = hw + (bw - hw) * f;
    c.moveTo(-x, -(DEPTH + 0.04) * f);
    c.lineTo(x, -(DEPTH + 0.04) * f);
  }
  c.stroke();
  board(c, -hw, -0.02, hw * 2, 0.24, m, 5);
  for (const x of [-hw + 0.2, hw - 0.2]) {
    c.fillStyle = '#5b6475';
    circle(c, x, 0.1, 0.055);
  }
}

// ein Stück Latte, das beim Öffnen wegfliegt; (0, 0) = Mitte
export function drawSplinter(c, w, look, seed) {
  board(c, -w / 2, -0.2, w, 0.4, MATERIAL[look] || WOOD, seed);
}
