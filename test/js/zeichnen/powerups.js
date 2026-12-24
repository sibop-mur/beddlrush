// Power-ups: leuchtende Waben mit Symbol (Einheit: 1 = Bandhöhe bzw. Meter)
import { mod } from '../kern/helfer.js';
import { circle, glow, linearGradient, poly, roundPoly, roundRect, drawSignText } from './formen.js';

// Farben je Power-up: oben, unten, Leuchten
const COLS = {
  magnet: ['#ff8a80', '#cf1f2e', '#ff4d5a'],
  schild: ['#6ff0dc', '#0b8a7d', '#2dd4bf'],
  rakete: ['#ffc04d', '#e6400c', '#ff7a1a'],
  feder: ['#7fdcff', '#1b69d1', '#38a8ff'],
  x2: ['#ffe678', '#e08c00', '#ffc62e'],
  lupe: ['#8fe9f7', '#157a9e', '#38c6e8'],
  uhr: ['#cfa9ff', '#6230c9', '#a56bff'],
  pflaster: ['#ffabd1', '#d1387f', '#ff6fb0'],
  box: ['#b98aff', '#4a1f8c', '#ffd23f'],
};
export const powerCol = type => COLS[type][2];

const HEX = Array.from({ length: 6 }, (_, k) => {
  const a = (k * Math.PI) / 3 - Math.PI / 2;
  return [Math.cos(a), Math.sin(a)];
});
const hexPath = (c, r, round = 0.22) =>
  roundPoly(
    c,
    HEX.map(([x, y]) => [x * r, y * r]),
    r * round,
  );

// vierzackiges Funkeln
export function sparkle(c, x, y, r, col = '#ffffff') {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y);
  c.quadraticCurveTo(x, y, x, y - r);
  c.fill();
}

// Das Symbol je Power-up, weiss auf der farbigen Wabe; t bewegt Flamme, Feder und Zeiger
const SYMBOLS = {
  magnet(c, t) {
    c.save();
    c.translate(0, 0.015);
    c.rotate(0.5);
    c.lineCap = 'butt';
    c.strokeStyle = '#ffffff';
    c.lineWidth = 0.075;
    c.beginPath();
    c.moveTo(-0.085, -0.07);
    c.lineTo(-0.085, 0.01);
    c.arc(0, 0.01, 0.085, Math.PI, 0, true);
    c.lineTo(0.085, -0.07);
    c.stroke();
    c.strokeStyle = '#7d0f1a';
    c.beginPath();
    for (const x of [-0.085, 0.085]) {
      c.moveTo(x, -0.065);
      c.lineTo(x, -0.115);
    }
    c.stroke();
    // Funken zwischen den Polen
    c.lineCap = 'round';
    c.strokeStyle = '#fff3b0';
    c.lineWidth = 0.02;
    const z = 0.012 * Math.sin(t * 9);
    c.beginPath();
    c.moveTo(-0.07, -0.155);
    c.lineTo(-0.025, -0.175 + z);
    c.lineTo(0.02, -0.145 - z);
    c.lineTo(0.07, -0.165);
    c.stroke();
    c.restore();
  },

  schild(c) {
    const shape = k => {
      c.beginPath();
      c.moveTo(0, -0.19 * k);
      c.quadraticCurveTo(0.07 * k, -0.13 * k, 0.16 * k, -0.13 * k);
      c.quadraticCurveTo(0.18 * k, 0.1 * k, 0, 0.2 * k);
      c.quadraticCurveTo(-0.18 * k, 0.1 * k, -0.16 * k, -0.13 * k);
      c.quadraticCurveTo(-0.07 * k, -0.13 * k, 0, -0.19 * k);
      c.closePath();
    };
    c.lineJoin = 'round';
    c.fillStyle = '#ffffff';
    shape(0.9);
    c.fill();
    c.fillStyle = linearGradient(c, -0.12, -0.15, 0.12, 0.15, [
      [0, '#5eead4'],
      [1, '#0d9488'],
    ]);
    shape(0.72);
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 0.036;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-0.054, -0.005);
    c.lineTo(-0.013, 0.04);
    c.lineTo(0.058, -0.05);
    c.stroke();
  },

  rakete(c, t) {
    c.save();
    c.rotate(0.785);
    c.translate(0, -0.015);
    const f = 0.055 + 0.02 * Math.sin(t * 13);
    for (const [col, w, l] of [
      ['#fff3b0', 0.05, f + 0.05],
      ['#ffffff', 0.026, f + 0.015],
    ]) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(-w, 0.095);
      c.quadraticCurveTo(-w * 0.8, 0.1 + l * 0.7, 0, 0.1 + l);
      c.quadraticCurveTo(w * 0.8, 0.1 + l * 0.7, w, 0.095);
      c.fill();
    }
    c.fillStyle = '#7a1a05';
    for (const s of [-1, 1]) {
      poly(c, [
        [s * 0.05, 0.01],
        [s * 0.115, 0.105],
        [s * 0.045, 0.09],
      ]);
      c.fill();
    }
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-0.055, 0.1);
    c.quadraticCurveTo(-0.08, -0.06, 0, -0.18);
    c.quadraticCurveTo(0.08, -0.06, 0.055, 0.1);
    c.closePath();
    c.fill();
    c.fillStyle = '#e6400c';
    c.beginPath();
    c.moveTo(-0.043, -0.098);
    c.quadraticCurveTo(-0.025, -0.145, 0, -0.18);
    c.quadraticCurveTo(0.025, -0.145, 0.043, -0.098);
    c.closePath();
    c.fill();
    c.fillStyle = '#1b69d1';
    circle(c, 0, -0.03, 0.028);
    c.restore();
  },

  feder(c, t) {
    const up = 0.018 * Math.sin(t * 6);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 0.034;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-0.085, 0.13);
    for (let k = 1; k <= 5; k++) c.lineTo(k % 2 ? 0.085 : -0.085, 0.13 - (k * (0.13 + up)) / 5);
    c.stroke();
    c.fillStyle = '#0c3f86';
    roundRect(c, -0.12, 0.125, 0.24, 0.036, 0.015);
    c.fill();
    c.fillStyle = '#ffffff';
    roundRect(c, -0.12, -0.04 - up, 0.24, 0.036, 0.015);
    c.fill();
    c.lineWidth = 0.036;
    c.beginPath();
    c.moveTo(-0.07, -0.085 - up * 2);
    c.lineTo(0, -0.15 - up * 2);
    c.lineTo(0.07, -0.085 - up * 2);
    c.stroke();
  },

  x2(c) {
    c.save();
    c.scale(0.01, 0.01);
    c.font = '800 25px "Baloo 2",system-ui,sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 6;
    c.strokeStyle = '#8a4b00';
    c.strokeText('x2', 0, 1.5);
    c.fillStyle = '#ffffff';
    c.fillText('x2', 0, 1.5);
    c.restore();
  },

  lupe(c, t) {
    c.lineCap = 'round';
    c.strokeStyle = '#ffffff';
    c.lineWidth = 0.055;
    c.beginPath();
    c.moveTo(0.055, 0.055);
    c.lineTo(0.13, 0.13);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,.28)';
    c.lineWidth = 0.036;
    c.beginPath();
    c.arc(-0.03, -0.03, 0.095, 0, 7);
    c.fill();
    c.stroke();
    // Glanz wandert über das Glas
    c.lineWidth = 0.022;
    c.beginPath();
    c.arc(-0.03, -0.03, 0.058, 3.4 + Math.sin(t) * 0.4, 4.5 + Math.sin(t) * 0.4);
    c.stroke();
  },

  uhr(c, t) {
    c.fillStyle = '#ffffff';
    roundRect(c, -0.03, -0.175, 0.06, 0.05, 0.012);
    c.fill();
    circle(c, 0, 0.015, 0.135);
    c.fillStyle = '#6230c9';
    circle(c, 0, 0.015, 0.1);
    c.save();
    c.translate(0, 0.015);
    c.rotate(t * 0.8);
    c.fillStyle = 'rgba(255,255,255,.4)';
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 0.1, -Math.PI / 2 - 1.3, -Math.PI / 2);
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 0.028;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -0.07);
    c.stroke();
    c.restore();
  },

  pflaster(c, t) {
    c.save();
    c.rotate(-0.6 + Math.sin(t) * 0.06);
    c.fillStyle = '#ffffff';
    roundRect(c, -0.18, -0.062, 0.36, 0.124, 0.062);
    c.fill();
    c.fillStyle = '#ffd3e6';
    roundRect(c, -0.06, -0.062, 0.12, 0.124, 0.012);
    c.fill();
    c.fillStyle = '#d1387f';
    c.fillRect(-0.011, -0.038, 0.022, 0.076);
    c.fillRect(-0.038, -0.011, 0.076, 0.022);
    c.fillStyle = '#f0a5c6';
    for (const s of [-1, 1]) for (const y of [-0.022, 0.022]) circle(c, s * 0.115, y, 0.01);
    c.restore();
  },
};

// Mystery-Box: Würfel, dessen Umriss dieselbe Wabe ist
function drawCube(c, t) {
  const r = 0.3;
  const w = r * 0.866;
  const face = (pts, col) => {
    c.fillStyle = col;
    poly(c, pts);
    c.fill();
  };
  c.save();
  c.lineJoin = 'round';
  c.strokeStyle = '#ffffff';
  c.lineWidth = 0.06;
  hexPath(c, r, 0.08);
  c.stroke();
  face(
    [
      [0, -r],
      [w, -r / 2],
      [0, 0],
      [-w, -r / 2],
    ],
    '#c39bff',
  );
  face(
    [
      [-w, -r / 2],
      [0, 0],
      [0, r],
      [-w, r / 2],
    ],
    '#7a3fd0',
  );
  face(
    [
      [w, -r / 2],
      [0, 0],
      [0, r],
      [w, r / 2],
    ],
    '#54249e',
  );
  // goldenes Band über den Deckel
  c.strokeStyle = '#ffd23f';
  c.lineWidth = 0.045;
  c.beginPath();
  c.moveTo(-w / 2, -r * 0.75);
  c.lineTo(w / 2, -r * 0.25);
  c.moveTo(w / 2, -r * 0.75);
  c.lineTo(-w / 2, -r * 0.25);
  c.stroke();
  for (const s of [-1, 1]) {
    c.save();
    c.transform(1, s * -0.5, 0, 1, s * w * 0.5, r * 0.27);
    glow(c, 0, 0, 0.14, '#ffd23f', 0.45 + 0.3 * Math.sin(t * 2 + s));
    drawSignText(c, '?', 0, 0, 0.15, 0.2, '#ffffff');
    c.restore();
  }
  c.restore();
}

// Wabe mit Symbol, ohne Effekte drumherum (Anzeige oben, Shop, Kiste)
export function drawBadge(c, type, t = 0) {
  if (type === 'box') return drawCube(c, t);
  const [light, dark] = COLS[type];
  c.fillStyle = '#ffffff';
  hexPath(c, 0.3);
  c.fill();
  c.fillStyle = linearGradient(c, 0, -0.26, 0, 0.26, [
    [0, light],
    [1, dark],
  ]);
  hexPath(c, 0.263);
  c.fill();
  // Glanz auf der oberen Hälfte
  c.save();
  c.clip();
  c.fillStyle = 'rgba(255,255,255,.2)';
  c.beginPath();
  c.ellipse(-0.05, -0.2, 0.3, 0.2, -0.15, 0, 7);
  c.fill();
  c.restore();
  SYMBOLS[type](c, t);
}

// Auf Band oder Boden: schwebt, leuchtet und wird von Licht umkreist
export function drawOrb(c, type, t) {
  const col = powerCol(type);
  glow(c, 0, 0, 0.62 + 0.05 * Math.sin(t * 2), col, 0.75);
  // kreisender Rahmen aus Licht
  c.save();
  c.rotate(t * 0.45);
  c.lineCap = 'round';
  c.strokeStyle = col;
  c.lineWidth = 0.03;
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3;
    c.beginPath();
    c.arc(0, 0, 0.4, a, a + 1.15);
    c.stroke();
  }
  c.fillStyle = '#ffffff';
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3 + 1.15;
    circle(c, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.032);
  }
  c.restore();
  // dreht sich leicht hin und her
  const k = 1 + 0.05 * Math.sin(t * 2);
  c.save();
  c.scale(k * (0.86 + 0.14 * Math.cos(t * 0.9)), k);
  drawBadge(c, type, t);
  c.restore();
  for (let i = 0; i < 3; i++) {
    const u = mod(t * 0.22 + i / 3, 1);
    sparkle(c, Math.sin(i * 2.4 + 1) * 0.36, 0.3 - u * 0.75, 0.075 * Math.sin(u * Math.PI));
  }
}

// Beim Einsammeln: u läuft von 0 bis 1
export function drawPop(c, type, u) {
  const col = powerCol(type);
  const out = 1 - (1 - u) ** 3;
  glow(c, 0, 0, 1.1 + out * 0.8, col, 0.65 * (1 - u));
  for (const [stroke, k, w] of [
    [col, 1, 0.13],
    ['#ffffff', 0.86, 0.06],
  ]) {
    c.strokeStyle = stroke;
    c.lineWidth = Math.max(0.005, w * (1 - u));
    hexPath(c, (0.35 + out * 1.35) * k, 0.1);
    c.stroke();
  }
  c.lineCap = 'round';
  c.lineWidth = Math.max(0.005, 0.07 * (1 - u));
  c.strokeStyle = '#ffffff';
  c.beginPath();
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6 + 0.2;
    const r0 = 0.45 + out * (k % 2 ? 1.1 : 1.5);
    const r1 = r0 + 0.34 * (1 - u);
    c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
  }
  c.stroke();
  c.save();
  c.globalAlpha *= Math.min(1, (1 - u) * 1.6);
  c.translate(0, -out * 0.9);
  c.scale(1 + out * 1.1, 1 + out * 1.1);
  drawBadge(c, type);
  c.restore();
}

// Anzeige oben links: Wabe mit Ring, der abläuft; blinkt, wenn es knapp wird
export const TIMER_R = 21;
export function drawTimer(c, x, y, type, left, soon, t) {
  const col = powerCol(type);
  const beat = soon ? 1 + 0.07 * Math.sin(t * 14) : 1;
  c.save();
  c.translate(x, y);
  c.scale(beat, beat);
  c.fillStyle = 'rgba(16,24,46,.62)';
  circle(c, 0, 0, TIMER_R);
  c.lineWidth = 3.5;
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,255,255,.22)';
  c.beginPath();
  c.arc(0, 0, TIMER_R - 2, 0, 7);
  c.stroke();
  c.strokeStyle = soon && Math.sin(t * 14) > 0 ? '#ffffff' : col;
  c.beginPath();
  c.arc(0, 0, TIMER_R - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left));
  c.stroke();
  c.scale(49, 49);
  drawBadge(c, type, t);
  c.restore();
}
