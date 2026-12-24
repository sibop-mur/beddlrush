// Chläber fürs Wägeli aus dem Harass: sitzen statt «BR» auf dem Schild
import { circle, ellipse, poly, drawTextOn } from './formen.js';

// Jeder Chläber passt in einen Kreis mit Radius 1
const STICKERS = {
  smile(c) {
    c.fillStyle = '#ffd23f';
    circle(c, 0, 0, 0.86);
    c.fillStyle = '#14213d';
    ellipse(c, -0.28, -0.18, 0.1, 0.18);
    c.fill();
    ellipse(c, 0.28, -0.18, 0.1, 0.18);
    c.fill();
    c.strokeStyle = '#14213d';
    c.lineWidth = 0.13;
    c.beginPath();
    c.arc(0, 0.06, 0.46, 0.3, Math.PI - 0.3);
    c.stroke();
  },
  flamme(c) {
    for (const [k, col] of [
      [1, '#e8301c'],
      [0.68, '#ff9a1f'],
      [0.38, '#ffe45c'],
    ]) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, 0.8);
      c.bezierCurveTo(-0.85 * k, 0.8, -0.75 * k, 0.8 - 0.95 * k, -0.42 * k, 0.8 - 1.3 * k);
      c.quadraticCurveTo(-0.25 * k, 0.8 - 0.95 * k, -0.12 * k, 0.8 - k);
      c.quadraticCurveTo(-0.15 * k, 0.8 - 1.45 * k, 0.15 * k, 0.8 - 1.7 * k);
      c.bezierCurveTo(0.12 * k, 0.8 - 1.25 * k, 0.85 * k, 0.8 - k, 0.6 * k, 0.8 - 0.35 * k);
      c.quadraticCurveTo(0.45 * k, 0.8, 0, 0.8);
      c.fill();
    }
  },
  edelweiss(c) {
    c.fillStyle = '#3f9b45';
    circle(c, 0, 0, 0.86);
    c.fillStyle = '#ffffff';
    for (let k = 0; k < 7; k++) {
      const a = k * 0.8976;
      ellipse(c, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.36, 0.15, a);
      c.fill();
    }
    c.fillStyle = '#f2c230';
    for (let k = 0; k < 5; k++) circle(c, Math.cos(k * 1.257) * 0.14, Math.sin(k * 1.257) * 0.14, 0.1);
  },
  chue(c) {
    c.fillStyle = '#e8d6b8';
    for (const d of [-1, 1]) {
      poly(c, [
        [d * 0.3, -0.5],
        [d * 0.62, -0.85],
        [d * 0.5, -0.4],
      ]);
      c.fill();
    }
    c.fillStyle = '#1b1f2a';
    for (const d of [-1, 1]) {
      ellipse(c, d * 0.68, -0.28, 0.26, 0.14, d * 0.35);
      c.fill();
    }
    c.fillStyle = '#fdfdfb';
    c.strokeStyle = '#1b1f2a';
    c.lineWidth = 0.06;
    ellipse(c, 0, 0, 0.55, 0.66);
    c.fill();
    c.stroke();
    c.fillStyle = '#1b1f2a';
    ellipse(c, 0.27, -0.25, 0.22, 0.28, 0.3);
    c.fill();
    c.fillStyle = '#ff9fb4';
    ellipse(c, 0, 0.42, 0.5, 0.3);
    c.fill();
    c.fillStyle = '#b0405c';
    circle(c, -0.17, 0.42, 0.07);
    circle(c, 0.17, 0.42, 0.07);
    c.fillStyle = '#1b1f2a';
    circle(c, -0.22, -0.16, 0.09);
    c.fillStyle = '#ffffff';
    circle(c, 0.24, -0.16, 0.1);
    c.fillStyle = '#1b1f2a';
    circle(c, 0.24, -0.15, 0.055);
  },
  prozent(c) {
    c.fillStyle = '#e63946';
    c.beginPath();
    for (let k = 0; k < 24; k++) {
      const r = k % 2 ? 0.74 : 0.92;
      c.lineTo(Math.cos((k * Math.PI) / 12) * r, Math.sin((k * Math.PI) / 12) * r);
    }
    c.fill();
    c.save();
    c.rotate(-0.16);
    c.scale(0.01, 0.01);
    drawTextOn(c, '-50%', 0, 3, 62, '#ffffff');
    c.restore();
  },
};

// Chläber k bei (x, y), r = Radius
export function drawChleber(c, k, x, y, r) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#ffffff';
  circle(c, 0, 0, 1);
  STICKERS[k]?.(c);
  c.restore();
}
