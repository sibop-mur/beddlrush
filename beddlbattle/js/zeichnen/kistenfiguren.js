// Körper der Figuren, die es nur in der Kiste gibt (das Gesicht kommt in figuren.js dazu)
import { circle, ellipse, linearGradient, poly, roundRect } from './formen.js';

// ---------- Gipfeli ----------

function crescent(c, g, col) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(0, -0.88 - g);
  c.bezierCurveTo(0.62, -0.88 - g, 1.02 + g, -0.3, 1.02 + g, 0.62);
  c.bezierCurveTo(1.02 + g, 0.98 + g, 0.72, 1 + g, 0.62 - g * 0.4, 0.76 + g * 0.6);
  c.bezierCurveTo(0.5, 0.6 + g, 0.28, 0.56 + g, 0, 0.56 + g);
  c.bezierCurveTo(-0.28, 0.56 + g, -0.5, 0.6 + g, -0.62 + g * 0.4, 0.76 + g * 0.6);
  c.bezierCurveTo(-0.72, 1 + g, -1.02 - g, 0.98 + g, -1.02 - g, 0.62);
  c.bezierCurveTo(-1.02 - g, -0.3, -0.62, -0.88 - g, 0, -0.88 - g);
  c.fill();
}

export function gipfeliBody(c) {
  crescent(c, 0.08, '#8a4a12');
  crescent(
    c,
    0,
    linearGradient(c, 0, -0.9, 0, 0.9, [
      [0, '#f6b955'],
      [0.55, '#e2923a'],
      [1, '#c46f1f'],
    ]),
  );
  // Teiglagen: dunkle Falte, daneben ein heller Streifen
  for (const d of [-1, 1]) {
    for (const [x0, y0, x1, y1, b] of [
      [0.42, -0.8, 0.46, 0.6, 0.18],
      [0.78, -0.5, 0.7, 0.72, 0.12],
      [0.98, 0.1, 0.8, 0.88, 0.06],
    ]) {
      for (const [dx, w, col] of [
        [0, 0.075, '#a9591a'],
        [0.07, 0.05, 'rgba(255,226,160,.75)'],
      ]) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(d * (x0 + dx), y0 + dx * 0.6);
        c.quadraticCurveTo(d * (x0 + b + dx), (y0 + y1) / 2, d * (x1 + dx * 0.6), y1 - dx * 0.4);
        c.stroke();
      }
    }
  }
  c.fillStyle = 'rgba(255,255,255,.45)';
  ellipse(c, -0.12, -0.68, 0.22, 0.07, -0.08);
  c.fill();
}

// ---------- Fonduechäsli ----------

function pot(c, g, col) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(-0.88 - g, -0.38 - g * 0.5);
  c.bezierCurveTo(-1.02 - g, 0.4, -0.72 - g, 0.98 + g, -0.4, 0.98 + g);
  c.lineTo(0.4, 0.98 + g);
  c.bezierCurveTo(0.72 + g, 0.98 + g, 1.02 + g, 0.4, 0.88 + g, -0.38 - g * 0.5);
  c.closePath();
  c.fill();
}

function cheese(c, g, col) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(-0.9 - g, -0.42);
  c.bezierCurveTo(-0.8, -0.78 - g, 0.8, -0.78 - g, 0.9 + g, -0.42);
  // Käse läuft über den Rand
  c.bezierCurveTo(0.95 + g, -0.05, 0.92 + g, 0.12 + g, 0.8, 0.12 + g);
  c.bezierCurveTo(0.67 - g, 0.12 + g, 0.72 - g, -0.16 + g, 0.56, -0.17 + g);
  c.bezierCurveTo(0.42, -0.18 + g, 0.2, -0.2 + g, 0, -0.2 + g);
  c.bezierCurveTo(-0.2, -0.2 + g, -0.3, -0.2 + g, -0.42, -0.17 + g);
  c.bezierCurveTo(-0.55, -0.12, -0.46 + g, 0.4 + g, -0.62, 0.42 + g);
  c.bezierCurveTo(-0.78 - g, 0.42 + g, -0.7 - g, 0.02, -0.8, -0.02);
  c.bezierCurveTo(-0.92 - g, -0.08, -0.92 - g, -0.25, -0.9 - g, -0.42);
  c.fill();
}

export function fondueBody(c) {
  // Gabel mit Brotwürfel
  c.strokeStyle = '#8a93a5';
  c.lineWidth = 0.07;
  c.beginPath();
  c.moveTo(0.34, -0.5);
  c.lineTo(0.78, -1.32);
  c.stroke();
  c.save();
  c.translate(0.46, -0.76);
  c.rotate(0.5);
  c.fillStyle = '#8a4a12';
  roundRect(c, -0.2, -0.2, 0.4, 0.4, 0.07);
  c.fill();
  c.fillStyle = '#ffe9bf';
  roundRect(c, -0.14, -0.14, 0.28, 0.28, 0.05);
  c.fill();
  c.restore();
  c.strokeStyle = '#7b1016';
  c.lineWidth = 0.13;
  c.beginPath();
  c.moveTo(0.78, -1.32);
  c.lineTo(0.92, -1.58);
  c.stroke();
  // Henkel
  c.strokeStyle = '#7b1016';
  c.lineWidth = 0.3;
  c.beginPath();
  c.moveTo(0.9, 0.05);
  c.lineTo(1.22, -0.08);
  c.stroke();
  c.strokeStyle = '#c9222b';
  c.lineWidth = 0.17;
  c.stroke();
  pot(c, 0.07, '#7b1016');
  pot(
    c,
    0,
    linearGradient(c, -0.9, 0, 0.9, 0, [
      [0, '#ea3d45'],
      [0.6, '#d3242d'],
      [1, '#a8161e'],
    ]),
  );
  cheese(c, 0.06, '#b97a00');
  cheese(c, 0, '#ffd447');
  c.fillStyle = '#ffe88f';
  ellipse(c, -0.05, -0.5, 0.66, 0.13);
  c.fill();
  c.fillStyle = '#eab41e';
  for (const [x, y, r] of [
    [-0.4, -0.5, 0.07],
    [0.05, -0.55, 0.05],
    [0.12, -0.44, 0.08],
    [-0.62, 0.22, 0.045],
  ]) {
    circle(c, x, y, r);
  }
  c.fillStyle = 'rgba(255,255,255,.4)';
  ellipse(c, -0.7, 0.66, 0.06, 0.16, -0.5);
  c.fill();
}

// ---------- Chili ----------

function pod(c, g, col) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(-0.6 - g, -0.62);
  c.bezierCurveTo(-0.66 - g, -0.95 - g, 0.6 + g, -0.98 - g, 0.62 + g, -0.6);
  c.bezierCurveTo(0.66 + g, 0.12, 0.42 + g, 0.66 + g, -0.42, 1.12 + g);
  c.quadraticCurveTo(-0.62 - g, 1.16 + g, -0.56 - g, 1.0);
  c.bezierCurveTo(-0.2 - g, 0.62, -0.56 - g, 0.08, -0.6 - g, -0.62);
  c.fill();
}

export function chiliBody(c) {
  c.strokeStyle = '#2d7a33';
  c.lineWidth = 0.17;
  c.beginPath();
  c.moveTo(0, -0.92);
  c.quadraticCurveTo(0.02, -1.24, 0.3, -1.32);
  c.stroke();
  pod(c, 0.08, '#7d0b10');
  pod(
    c,
    0,
    linearGradient(c, -0.6, 0, 0.6, 0, [
      [0, '#ff4a3d'],
      [0.6, '#e3211f'],
      [1, '#b01218'],
    ]),
  );
  // Kelch
  c.fillStyle = '#2d7a33';
  poly(c, [
    [-0.56, -0.62],
    [-0.44, -0.94],
    [0, -1.04],
    [0.44, -0.94],
    [0.58, -0.62],
    [0.32, -0.76],
    [0.16, -0.6],
    [0, -0.76],
    [-0.18, -0.6],
    [-0.32, -0.76],
  ]);
  c.fill();
  c.fillStyle = '#4fae52';
  ellipse(c, -0.05, -0.88, 0.34, 0.06);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.4)';
  ellipse(c, -0.42, 0.02, 0.055, 0.26, -0.08);
  c.fill();
  // freche Augenbrauen
  c.strokeStyle = '#5a0a0c';
  c.lineWidth = 0.09;
  c.beginPath();
  c.moveTo(-0.44, -0.5);
  c.lineTo(-0.12, -0.38);
  c.moveTo(0.46, -0.5);
  c.lineTo(0.14, -0.38);
  c.stroke();
}

// ---------- Goldigs Eili ----------

function egg(c, g, col) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(0, -1.12 - g);
  c.bezierCurveTo(0.52 + g, -1.12 - g, 0.86 + g, -0.32, 0.86 + g, 0.2);
  c.bezierCurveTo(0.86 + g, 0.72 + g, 0.5, 1.02 + g, 0, 1.02 + g);
  c.bezierCurveTo(-0.5, 1.02 + g, -0.86 - g, 0.72 + g, -0.86 - g, 0.2);
  c.bezierCurveTo(-0.86 - g, -0.32, -0.52 - g, -1.12 - g, 0, -1.12 - g);
  c.fill();
}

function sparkle(c, x, y, r) {
  c.fillStyle = '#ffffff';
  c.beginPath();
  for (let k = 0; k < 8; k++) {
    const q = k % 2 ? r * 0.26 : r;
    c.lineTo(x + Math.cos((k * Math.PI) / 4) * q, y + Math.sin((k * Math.PI) / 4) * q);
  }
  c.fill();
}

export function eiliBody(c) {
  egg(c, 0.08, '#9b6700');
  egg(
    c,
    0,
    linearGradient(c, -0.8, -1, 0.8, 1, [
      [0, '#ffe979'],
      [0.35, '#ffd23f'],
      [0.7, '#eda80a'],
      [1, '#b97a00'],
    ]),
  );
  // schräger Glanz über die ganze Schale
  c.fillStyle = 'rgba(255,255,240,.55)';
  c.beginPath();
  c.moveTo(-0.62, -0.42);
  c.quadraticCurveTo(-0.5, -0.86, -0.16, -1);
  c.quadraticCurveTo(-0.36, -0.7, -0.46, -0.3);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(255,248,205,.6)';
  c.lineWidth = 0.09;
  c.beginPath();
  c.arc(0, 0.14, 0.68, 0.35, 1.25);
  c.stroke();
  sparkle(c, 0.46, -0.6, 0.2);
  sparkle(c, -0.56, 0.52, 0.14);
}
