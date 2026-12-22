// Hüte aus dem Shop
import { circle, ellipse, poly, roundRect } from './formen.js';

// Ein Hut sitzt je nach Figur an einer anderen Stelle
const HAT_POS = {
  nuss: [0, -1.02, 1],
  baum: [0, -0.93, 1],
  zitr: [0, -0.78, 1],
  rueb: [0, -0.86, 0.9],
  chri: [-0.28, -0.62, 0.85],
  brok: [0, -1.3, 0.88],
  avo: [0, -0.93, 0.85],
  zett: [0, -0.95, 0.95],
};

// Eine Zeichnung je Hut
const HATS = {
  cap({ c }) {
    c.fillStyle = '#e63946';
    c.beginPath();
    c.ellipse(0, 0, 0.5, 0.42, 0, Math.PI, 0);
    c.closePath();
    c.fill();
    c.fillStyle = '#b81d2b';
    ellipse(c, 0.34, 0.01, 0.4, 0.09);
    c.fill();
    c.fillStyle = '#fff';
    c.fillRect(-0.06, -0.41, 0.12, 0.36);
    c.fillStyle = '#b81d2b';
    circle(c, 0, -0.42, 0.06);
  },

  zipfel({ c }) {
    c.fillStyle = '#c81d2b';
    c.beginPath();
    c.moveTo(-0.5, 0);
    c.quadraticCurveTo(-0.25, -0.95, 0.52, -0.8);
    c.quadraticCurveTo(0.2, -0.55, 0.5, 0);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)';
    c.beginPath();
    c.moveTo(-0.35, -0.05);
    c.quadraticCurveTo(-0.15, -0.7, 0.35, -0.72);
    c.quadraticCurveTo(-0.05, -0.5, -0.1, -0.05);
    c.fill();
    c.fillStyle = '#fff';
    roundRect(c, -0.58, -0.13, 1.16, 0.24, 0.12);
    c.fill();
    circle(c, 0.55, -0.8, 0.15);
  },

  party({ c }) {
    const cols = ['#3a86ff', '#ffd23f', '#e63946'];
    c.save();
    c.beginPath();
    c.moveTo(-0.4, 0.02);
    c.lineTo(0, -0.95);
    c.lineTo(0.4, 0.02);
    c.closePath();
    c.clip();
    c.fillStyle = '#8f50d9';
    c.fillRect(-0.5, -1, 1, 1.1);
    for (let k = 0; k < 4; k++) {
      c.fillStyle = cols[k % 3];
      c.save();
      c.translate(0, -0.2 - k * 0.22);
      c.rotate(-0.5);
      c.fillRect(-0.6, -0.05, 1.2, 0.08);
      c.restore();
    }
    c.restore();
    c.fillStyle = '#ffd23f';
    circle(c, 0, -0.95, 0.11);
    c.fillStyle = '#fff';
    circle(c, -0.04, -0.99, 0.04);
  },

  koch({ c }) {
    c.fillStyle = '#fff';
    c.strokeStyle = '#d8dde6';
    c.lineWidth = 0.04;
    for (const [a, b, r] of [
      [-0.24, -0.5, 0.24],
      [0.24, -0.5, 0.24],
      [0, -0.66, 0.28],
    ]) {
      circle(c, a, b, r);
      c.beginPath();
      c.arc(a, b, r, 0, 7);
      c.stroke();
    }
    roundRect(c, -0.4, -0.48, 0.8, 0.5, 0.06);
    c.fill();
    c.stroke();
    c.strokeStyle = '#e3e6ee';
    c.beginPath();
    for (const x of [-0.15, 0.15]) {
      c.moveTo(x, -0.4);
      c.lineTo(x, -0.04);
    }
    c.stroke();
  },

  krone({ c }) {
    c.fillStyle = '#f2c230';
    c.strokeStyle = '#c99a00';
    c.lineWidth = 0.05;
    poly(c, [
      [-0.46, 0.08],
      [-0.46, -0.38],
      [-0.22, -0.14],
      [0, -0.5],
      [0.22, -0.14],
      [0.46, -0.38],
      [0.46, 0.08],
    ]);
    c.fill();
    c.stroke();
    c.fillStyle = '#e63946';
    circle(c, 0, -0.08, 0.08);
    c.fillStyle = '#3a86ff';
    circle(c, -0.28, -0.04, 0.06);
    circle(c, 0.28, -0.04, 0.06);
    c.fillStyle = '#fff6c8';
    for (const [a, b] of [
      [-0.46, -0.38],
      [0, -0.5],
      [0.46, -0.38],
    ]) {
      circle(c, a, b, 0.06);
    }
  },

  cowboy({ c }) {
    c.fillStyle = '#7a4a22';
    ellipse(c, 0, 0.02, 0.86, 0.17);
    c.fill();
    c.fillStyle = '#a2662f';
    c.beginPath();
    c.moveTo(-0.44, 0);
    c.quadraticCurveTo(-0.4, -0.62, -0.18, -0.58);
    c.quadraticCurveTo(0, -0.46, 0.18, -0.58);
    c.quadraticCurveTo(0.4, -0.62, 0.44, 0);
    c.closePath();
    c.fill();
    c.fillStyle = '#4a2a10';
    c.fillRect(-0.43, -0.15, 0.86, 0.12);
    c.fillStyle = '#ffd23f';
    circle(c, 0, -0.09, 0.07);
  },

  zylinder({ c }) {
    c.fillStyle = '#1b1f2a';
    roundRect(c, -0.4, -0.86, 0.8, 0.9, 0.06);
    c.fill();
    ellipse(c, 0, 0.03, 0.66, 0.11);
    c.fill();
    c.fillStyle = '#c1121f';
    c.fillRect(-0.4, -0.2, 0.8, 0.15);
    c.fillStyle = 'rgba(255,255,255,.2)';
    c.fillRect(-0.3, -0.8, 0.09, 0.58);
  },

  heilig({ c }) {
    c.strokeStyle = 'rgba(255,226,110,.45)';
    c.lineWidth = 0.24;
    ellipse(c, 0, -0.3, 0.5, 0.15);
    c.stroke();
    c.strokeStyle = '#ffd23f';
    c.lineWidth = 0.1;
    c.stroke();
    c.strokeStyle = '#fff6c8';
    c.lineWidth = 0.03;
    c.stroke();
  },

  wcrolle({ c }) {
    // steht aufrecht, das letzte Blatt hängt herunter
    c.fillStyle = '#e4e7ee';
    c.fillRect(-0.4, -0.56, 0.8, 0.56);
    ellipse(c, 0, 0, 0.4, 0.13);
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillRect(-0.4, -0.56, 0.62, 0.56);
    ellipse(c, 0, -0.56, 0.4, 0.13);
    c.fill();
    c.fillStyle = '#b08d62';
    ellipse(c, 0, -0.56, 0.15, 0.05);
    c.fill();
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#c3c9d6';
    c.lineWidth = 0.025;
    poly(c, [
      [0.1, -0.44],
      [0.4, -0.5],
      [0.47, 0.32],
      [0.17, 0.36],
    ]);
    c.fill();
    c.stroke();
  },
};

export function drawHat(c, type, hat) {
  const [x, y, k] = HAT_POS[type] || [0, -0.9, 1];
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.lineJoin = 'round';
  HATS[hat]?.({ c });
  c.restore();
}
