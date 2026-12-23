// Chassechampf: Schauplatz mit Ladenwand, Boden, Kasse, Kartons und Einkaufswagen
import { hash, clamp } from '../kern/helfer.js';
import { circle, ellipse, poly, roundRect, linearGradient, drawTextOn } from '../zeichnen/formen.js';
import { goodsSize, drawGoods } from '../waegelirase/ware.js';
import { WORLD_W } from './regeln.js';
import { COUNTER } from './physik.js';

// s = Pixel pro Einheit, ox = linker Rand der Welt, gy = Bodenlinie in Pixeln
export function viewOf(w, h, floor = clamp(h * 0.25, 140, 200)) {
  const s = Math.min(w / WORLD_W, h / 13);
  return { s, ox: (w - WORLD_W * s) / 2, gy: h - floor };
}

const GOODS_ROW = ['flasche', 'dose', 'glas', 'milch', 'beutel', 'spray', 'flacon', 'blech'];
const GOODS_COLORS = ['#e63946', '#3a86ff', '#ffc233', '#2fb36d', '#8f4fe0', '#ff8c1a', '#f7f3ea', '#e0559a'];

function paintShelf(c, x, y, w, s, row) {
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

function paintBunting(c, w, y, s) {
  c.strokeStyle = '#8a5a2b';
  c.lineWidth = Math.max(1, s * 0.05);
  const span = w / 2;
  for (let k = 0; k < 2; k++) {
    const sag = t => y + Math.sin(t * Math.PI) * s * 0.6;
    c.beginPath();
    for (let t = 0; t <= 1.001; t += 0.1) c[t ? 'lineTo' : 'moveTo'](span * (k + t), sag(t));
    c.stroke();
    for (let j = 0; j < 7; j++) {
      const t = (j + 0.5) / 7;
      const x = span * (k + t);
      c.fillStyle = ['#e63946', '#fffdf6', '#ff8c1a', '#3a86ff'][(j + k * 7) % 4];
      poly(c, [
        [x - s * 0.24, sag(t) - s * 0.01],
        [x + s * 0.24, sag(t) - s * 0.01],
        [x, sag(t) + s * 0.52],
      ]);
      c.fill();
    }
  }
}

export function paintStage(c, w, h, v, signs = true) {
  const { s, ox, gy } = v;
  c.fillStyle = linearGradient(c, 0, 0, 0, gy, [
    [0, '#ffcf8a'],
    [1, '#ffe9c6'],
  ]);
  c.fillRect(0, 0, w, gy);
  // Regale an der Wand, mit etwas Dunst davor, damit die Figuren besser auffallen
  for (let k = 0; k < 4; k++) {
    const y = gy - s * (1.9 + k * 1.75);
    paintShelf(c, 0, y, ox + s * 3.6, s, k);
    paintShelf(c, ox + s * 6.4, y, w, s, k + 20);
  }
  c.fillStyle = 'rgba(255,233,200,.55)';
  c.fillRect(0, 0, w, gy);
  // auf niedrigen Bildschirmen liegen dort schon die Energie-Anzeigen
  if (signs && gy - s * 10.7 > 66) paintBunting(c, w, gy - s * 10.7, s);
  if (signs && gy - s * 7.9 > 70) {
    const x = ox + s * 5;
    const y = gy - s * 7.9;
    c.strokeStyle = '#8a93a5';
    c.lineWidth = s * 0.06;
    c.beginPath();
    c.moveTo(x - s * 0.9, y);
    c.lineTo(x - s * 0.9, 0);
    c.moveTo(x + s * 0.9, y);
    c.lineTo(x + s * 0.9, 0);
    c.stroke();
    c.fillStyle = '#14213d';
    roundRect(c, x - s * 1.35, y, s * 2.7, s * 1.1, s * 0.2);
    c.fill();
    drawTextOn(c, 'Kasse 4', x, y + s * 0.6, s * 0.62, '#ffb35c');
  }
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

// Schauplatz als Bild behalten, solange Grösse und Schärfe gleich bleiben
let stageCanvas = null;
let stageKey = '';

export function drawStage(c, w, h, v, k) {
  const key = [w, h, k].join();
  if (key !== stageKey) {
    stageKey = key;
    stageCanvas = document.createElement('canvas');
    stageCanvas.width = Math.round(w * k);
    stageCanvas.height = Math.round(h * k);
    const g = stageCanvas.getContext('2d');
    g.scale(k, k);
    paintStage(g, w, h, v);
  }
  c.drawImage(stageCanvas, 0, 0, w, h);
}

// nach dem Laden der Schrift neu zeichnen
document.fonts?.addEventListener?.('loadingdone', () => (stageKey = ''));

// Ab hier in Welt-Einheiten: x nach rechts, y nach unten, Boden bei 0

export function drawCounter(c, belt = 0) {
  const { x, w, h } = COUNTER;
  c.fillStyle = 'rgba(20,33,61,.18)';
  ellipse(c, x, 0.06, w * 0.56, 0.16);
  c.fill();
  c.fillStyle = '#e3e7ee';
  roundRect(c, x - w / 2 + 0.08, -h + 0.1, w - 0.16, h - 0.1, 0.1);
  c.fill();
  c.fillStyle = '#ff8c1a';
  c.fillRect(x - w / 2 + 0.08, -h * 0.62, w - 0.16, 0.3);
  c.fillStyle = 'rgba(20,33,61,.12)';
  c.fillRect(x - w / 2 + 0.08, -0.16, w - 0.16, 0.16);
  c.fillStyle = '#9aa3b4';
  roundRect(c, x - w / 2, -h, w, 0.3, 0.12);
  c.fill();
  c.fillStyle = '#2a2d34';
  roundRect(c, x - w / 2 + 0.06, -h, w - 0.12, 0.16, 0.08);
  c.fill();
  // Rippen zeigen, dass das Band läuft
  c.strokeStyle = 'rgba(255,255,255,.3)';
  c.lineWidth = 0.035;
  c.beginPath();
  for (let k = -3; k <= 3; k++) {
    const rx = x + k * 0.42 + (((belt % 0.42) + 0.42) % 0.42);
    if (Math.abs(rx - x) > w / 2 - 0.12) continue;
    c.moveTo(rx, -h + 0.02);
    c.lineTo(rx, -h + 0.14);
  }
  c.stroke();
}

// Rolli, auf dem der Chef herumfährt
export function drawTrolley(c, x, t) {
  c.fillStyle = '#3b4451';
  roundRect(c, x - 0.75, -0.36, 1.5, 0.15, 0.06);
  c.fill();
  c.fillStyle = '#ff8c1a';
  c.fillRect(x - 0.68, -0.33, 1.36, 0.05);
  for (const dx of [-0.5, 0.5]) {
    c.fillStyle = '#2a2d34';
    circle(c, x + dx, -0.12, 0.13);
    c.fillStyle = '#c3cad6';
    circle(c, x + dx + Math.cos(t * 6) * 0.05, -0.12 + Math.sin(t * 6) * 0.05, 0.045);
  }
}

// Eine Zeichnung je Art; w/h = Grösse, Ursprung unten in der Mitte
const BLOCKS = {
  karton(c, w, h) {
    c.fillStyle = '#9b6a37';
    roundRect(c, -w / 2, -h, w, h, 0.05);
    c.fill();
    c.fillStyle = '#d6a066';
    roundRect(c, -w / 2 + 0.035, -h + 0.035, w - 0.07, h - 0.07, 0.04);
    c.fill();
    c.fillStyle = '#f0d3a4';
    c.fillRect(-0.09, -h + 0.035, 0.18, h - 0.07);
    c.fillStyle = '#9b6a37';
    c.fillRect(-w * 0.38, -h * 0.3, w * 0.2, 0.05);
    c.fillRect(-w * 0.38, -h * 0.2, w * 0.14, 0.05);
  },
  kiste(c, w, h) {
    c.fillStyle = '#ff8c1a';
    for (const x of [-0.22, 0.02, 0.24]) circle(c, x, -h + 0.13, 0.13);
    c.fillStyle = '#5e3a17';
    roundRect(c, -w / 2, -h + 0.12, w, h - 0.12, 0.04);
    c.fill();
    c.fillStyle = '#a8713a';
    for (let k = 0; k < 3; k++) c.fillRect(-w / 2 + 0.04, -h + 0.16 + k * 0.215, w - 0.08, 0.175);
    c.fillStyle = '#7d4f23';
    c.fillRect(-w / 2 + 0.04, -h + 0.16, 0.1, h - 0.2);
    c.fillRect(w / 2 - 0.14, -h + 0.16, 0.1, h - 0.2);
  },
  wc(c, w, h) {
    c.fillStyle = '#aab3c4';
    roundRect(c, -w / 2, -h, w, h, 0.12);
    c.fill();
    c.fillStyle = linearGradient(c, -w / 2, 0, w / 2, 0, [
      [0, '#e6eaf2'],
      [0.35, '#ffffff'],
      [1, '#d3d9e6'],
    ]);
    roundRect(c, -w / 2 + 0.03, -h + 0.03, w - 0.06, h - 0.06, 0.1);
    c.fill();
    c.strokeStyle = '#b9c2d3';
    c.lineWidth = 0.035;
    c.setLineDash([0.07, 0.06]);
    c.beginPath();
    c.moveTo(w * 0.2, -h + 0.05);
    c.lineTo(w * 0.2, -0.05);
    c.stroke();
    c.setLineDash([]);
  },
};

export function drawBlock(c, b, shift = 0) {
  c.save();
  c.translate(b.x + shift, -b.y);
  BLOCKS[b.kind](c, b.w, b.h);
  // angeschlagen: Risse
  if (b.hp < b.hp0 * 0.6) {
    c.strokeStyle = 'rgba(60,30,10,.65)';
    c.lineWidth = 0.045;
    c.beginPath();
    c.moveTo(-0.25, -b.h + 0.06);
    c.lineTo(-0.06, -b.h * 0.62);
    c.lineTo(-0.18, -b.h * 0.4);
    c.lineTo(0.05, -b.h * 0.12);
    c.stroke();
  }
  c.restore();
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
