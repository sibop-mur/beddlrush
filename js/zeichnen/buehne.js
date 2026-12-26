// Schauplatz im Laden (Wand mit Regalen und Boden) und Einkaufswagen von der Seite
import { hash } from '../kern/helfer.js';
import { circle, ellipse, poly, linearGradient } from './formen.js';
import { goodsSize, drawGoods } from '../waegelirase/ware.js';

const GOODS_ROW = ['flasche', 'dose', 'glas', 'milch', 'beutel', 'spray', 'flacon', 'blech'];
const GOODS_COLORS = ['#e63946', '#3a86ff', '#ffc233', '#2fb36d', '#8f4fe0', '#ff8c1a', '#f7f3ea', '#e0559a'];

// Ein Regalbrett voller Ware an der Wand. y = Oberkante vom Brett, s = Pixel pro Meter
export function paintRack(c, x, y, w, s, row) {
  const m = s * 1.7; // Pixel pro Meter für die Ware
  c.fillStyle = '#e8bf87';
  c.fillRect(x, y - s * 1.35, w, s * 1.35);
  for (let px = x + s * 0.2, k = 0; px < x + w - s * 0.3; k++) {
    const group = Math.floor(k / 3);
    const kind = GOODS_ROW[hash(row, group) % GOODS_ROW.length];
    const gw = goodsSize(kind).w * m;
    drawGoods(c, kind, GOODS_COLORS[hash(row + 9, group) % GOODS_COLORS.length], px + gw / 2, y, m, 1.5);
    px += gw * 1.12;
  }
  c.fillStyle = '#b9824a';
  c.fillRect(x, y, w, s * 0.16);
  c.fillStyle = '#fffdf6';
  for (let px = x + s * 0.5; px < x + w - s * 0.4; px += s * 1.15) c.fillRect(px, y + s * 0.02, s * 0.42, s * 0.12);
}

// s = Pixel pro Meter, ox = linker Rand der zehn Meter breiten Bühne, gy = Bodenlinie in Pixeln
export function paintStage(c, w, h, { s, ox, gy }) {
  c.fillStyle = linearGradient(c, 0, 0, 0, gy, [
    [0, '#ffcf8a'],
    [1, '#ffe9c6'],
  ]);
  c.fillRect(0, 0, w, gy);
  // Regale an der Wand, mit etwas Dunst davor, damit die Figuren besser auffallen
  for (let k = 0; k < 4; k++) {
    const y = gy - s * (1.9 + k * 1.75);
    paintRack(c, 0, y, ox + s * 3.6, s, k);
    paintRack(c, ox + s * 6.4, y, w, s, k + 20);
  }
  c.fillStyle = 'rgba(255,233,200,.55)';
  c.fillRect(0, 0, w, gy);
  // Boden mit Platten, die nach vorn breiter werden
  c.fillStyle = linearGradient(c, 0, gy, 0, h, [
    [0, '#d9dde6'],
    [1, '#b8c0ce'],
  ]);
  c.fillRect(0, gy, w, h - gy);
  c.strokeStyle = 'rgba(255,255,255,.6)';
  c.lineWidth = 1.5;
  c.beginPath();
  for (let k = -9; k <= 9; k++) {
    c.moveTo(w / 2 + k * s * 1.1, gy);
    c.lineTo(w / 2 + k * s * 2.2, h);
  }
  for (const f of [0.14, 0.38, 0.72]) {
    c.moveTo(0, gy + (h - gy) * f);
    c.lineTo(w, gy + (h - gy) * f);
  }
  c.stroke();
  c.fillStyle = '#8a93a5';
  c.fillRect(0, gy - s * 0.12, w, s * 0.12);
}

// Einkaufswagen von der Seite: hinterer Teil hinter der Figur, vorderer davor
export function drawCart(c, x, front, turn, grip = '#ff8c1a') {
  c.save();
  c.translate(x, 0);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const basket = [
    [-0.95, -1.35],
    [1.0, -1.35],
    [0.78, -0.5],
    [-0.7, -0.5],
  ];
  if (!front) {
    c.fillStyle = 'rgba(20,33,61,.2)';
    ellipse(c, 0, 0.05, 1, 0.13);
    c.fill();
    c.fillStyle = 'rgba(120,132,152,.5)';
    poly(c, basket);
    c.fill();
    c.strokeStyle = '#5b6475';
    c.lineWidth = 0.09;
    c.beginPath();
    c.moveTo(-0.95, -1.35);
    c.lineTo(-1.3, -1.6);
    c.stroke();
  } else {
    c.strokeStyle = '#8a93a5';
    c.lineWidth = 0.05;
    c.beginPath();
    for (let k = 1; k < 7; k++) {
      c.moveTo(-0.95 + k * 0.28, -1.35);
      c.lineTo(-0.7 + k * 0.212, -0.5);
    }
    for (const f of [0.33, 0.66]) {
      c.moveTo(-0.95 + 0.25 * f, -1.35 + 0.85 * f);
      c.lineTo(1.0 - 0.22 * f, -1.35 + 0.85 * f);
    }
    c.stroke();
    c.strokeStyle = '#5b6475';
    c.lineWidth = 0.08;
    poly(c, basket);
    c.stroke();
    c.beginPath();
    c.moveTo(-0.7, -0.5);
    c.lineTo(-0.62, -0.25);
    c.lineTo(0.72, -0.25);
    c.stroke();
    c.strokeStyle = grip;
    c.lineWidth = 0.13;
    c.beginPath();
    c.moveTo(-1.42, -1.62);
    c.lineTo(-1.18, -1.62);
    c.stroke();
    for (const wx of [-0.5, 0.6]) {
      c.fillStyle = '#2a2d34';
      circle(c, wx, -0.13, 0.15);
      c.fillStyle = '#c3cad6';
      circle(c, wx + Math.cos(turn) * 0.06, -0.13 + Math.sin(turn) * 0.06, 0.05);
    }
  }
  c.restore();
}
