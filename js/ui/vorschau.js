// Vorschaubilder in der Spielauswahl
import { mod } from '../kern/helfer.js';
import { band } from '../kern/zustand.js';
import { ellipse, roundRect, drawTextOn } from '../zeichnen/formen.js';
import { drawItem } from '../zeichnen/artikel.js';
import { drawChar } from '../zeichnen/figuren.js';
import { newRunState } from '../waegelirase/regeln.js';
import { renderRun } from '../waegelirase/bild.js';
import { country } from '../priisduell/laender.js';
import { drawPack } from '../priisduell/packungen.js';
import { newChampState } from '../chassechampf/spiel.js';
import { paintStage } from '../chassechampf/buehne.js';
import { drawWorld } from '../chassechampf/bild.js';

function previewBand(c, w, h) {
  const u = h / 3.2;
  const tile = u * 0.9;
  for (let y = 0; y < h; y += tile) {
    for (let x = 0; x < w; x += tile) {
      c.fillStyle = mod(Math.round(x / tile) + Math.round(y / tile), 2) ? '#e9e4da' : '#f4f0e8';
      c.fillRect(x, y, tile + 1, tile + 1);
    }
  }
  const rows = [h * 0.22, h * 0.84];
  rows.forEach((y, j) => {
    c.fillStyle = '#c3cad6';
    c.fillRect(0, y - u * 0.66, w, u * 1.32);
    c.fillStyle = '#8792a5';
    c.fillRect(0, y + u * 0.56, w, u * 0.1);
    c.fillStyle = '#2a2d34';
    c.fillRect(0, y - u * 0.5, w, u);
    c.strokeStyle = 'rgba(255,255,255,.08)';
    c.lineWidth = 1;
    c.beginPath();
    for (let x = j ? 4 : 12; x < w; x += u * 0.5) {
      c.moveTo(x, y - u * 0.5);
      c.lineTo(x, y + u * 0.5);
    }
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)';
    const ax = j ? w * 0.62 : w * 0.38;
    const dir = j ? 1 : -1;
    c.beginPath();
    c.moveTo(ax + dir * u * 0.22, y);
    c.lineTo(ax - dir * u * 0.08, y - u * 0.16);
    c.lineTo(ax - dir * u * 0.08, y + u * 0.16);
    c.closePath();
    c.fill();
  });
  const item = (t, x, y) => {
    c.save();
    c.translate(x, y);
    c.scale(u * 1.1, u * 1.1);
    c.fillStyle = 'rgba(0,0,0,.25)';
    ellipse(c, 0.03, 0.27, 0.26, 0.07);
    c.fill();
    drawItem(c, t);
    c.restore();
  };
  item('apfel', w * 0.12, rows[0]);
  item('kaese', w * 0.78, rows[0]);
  item('milch', w * 0.2, rows[1]);
  item('banane', w * 0.86, rows[1]);
  const nx = w * 0.5;
  const ny = h * 0.5;
  const R0 = 0.34 * u * 1.35;
  c.strokeStyle = 'rgba(20,33,61,.45)';
  c.lineWidth = 2;
  c.setLineDash([4, 4]);
  c.beginPath();
  c.moveTo(nx, rows[1] - u * 0.1);
  c.lineTo(nx, rows[0] + u * 0.2);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = 'rgba(0,0,0,.18)';
  ellipse(c, nx, ny + R0 * 1.25, R0 * 0.8, R0 * 0.25);
  c.fill();
  c.save();
  c.translate(nx, ny);
  c.scale(R0, R0);
  drawChar(c, band.char, false);
  c.restore();
}

function previewWagen(c, w, h) {
  const st = newRunState();
  st.t = 1.2;
  st.char = band.char;
  st.phase = 'play';
  st.obs = [
    {
      z: 6.5,
      l: 0,
      t: 'regal',
      len: 0.8,
      it: [
        'milch',
        'apfel',
        'kaffee',
        'joghurt',
        'kaese',
        'wasser',
        'banane',
        'schoggi',
        'brot',
        'ruebli',
        'eier',
        'wc',
      ],
    },
    { z: 9, l: 2, t: 'banner', len: 0.25 },
    { z: 15, l: 1, t: 'karton', len: 0.9, h: 0.8 },
    { z: 26, l: 0, t: 'wagen', len: 3.4 },
    { z: 24, l: 2, t: 'pfuetze', len: 2.2 },
  ];
  st.cns = [2.2, 3.4, 4.6, 5.8].map(z => ({ z, l: 1, y: 0.6 }));
  renderRun(c, w, h, st, h * 0.95, h * 0.27, 1.3, 1.9);
}

function previewDuel(c, w, h) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fff6e8');
  g.addColorStop(1, '#ffdcae');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const { products, price } = country();
  const card = (x, name, hidden) => {
    const p = products.find(q => q.n === name) || products[0];
    c.fillStyle = '#ffffff';
    roundRect(c, x - w * 0.2, h * 0.1, w * 0.4, h * 0.8, 8);
    c.fill();
    c.save();
    c.translate(x, h * 0.4);
    c.scale(h * 0.52, h * 0.52);
    drawPack(c, p.f, p.c, p);
    c.restore();
    drawTextOn(c, hidden ? '?' : price(p.p).replace('Fr. ', ''), x, h * 0.78, h * 0.15, hidden ? '#ff8c1a' : '#14213d');
  };
  card(w * 0.26, 'Nutella', false);
  card(w * 0.74, 'Coca-Cola', true);
  c.fillStyle = '#ff8c1a';
  c.beginPath();
  c.arc(w / 2, h * 0.5, h * 0.12, 0, 7);
  c.fill();
  drawTextOn(c, 'VS', w / 2, h * 0.5 + 1, h * 0.12, '#ffffff');
}

function previewKampf(c, w, h) {
  const st = newChampState();
  const v = { s: w / 10, ox: 0, gy: h * 0.86 };
  st.phase = 'flug';
  Object.assign(st.f[1], { char: band.char === 'brok' ? 'rueb' : 'brok', hat: 'krone' });
  const box = (kind, x, k) => ({ kind, x, y: 1.2 + k * 0.8, w: 0.8, h: 0.8, hp: 9, hp0: 9 });
  st.blocks = [box('karton', 4.2, 0), box('kiste', 5, 0), box('karton', 5, 1), box('karton', 5.8, 0)];
  st.shots = [{ art: 'melone', x: 6.6, y: 4.7, r: 0.62, vx: 1, vy: -1, age: 0.1 }];
  st.last = [];
  paintStage(c, w, h, v, false);
  c.fillStyle = 'rgba(255,255,255,.85)';
  for (let k = 0; k < 8; k++) {
    const x = 2.6 + k * 0.5;
    c.beginPath();
    c.arc(x * v.s, v.gy - (5.1 - (x - 5.4) ** 2 * 0.36) * v.s, v.s * 0.1, 0, 7);
    c.fill();
  }
  drawWorld(c, st, v);
}

function previewSoon(c, w, h) {
  c.fillStyle = '#e7eaf0';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#b8bfcc';
  c.lineWidth = 2;
  c.setLineDash([6, 5]);
  roundRect(c, 8, 8, w - 16, h - 16, 12);
  c.stroke();
  c.setLineDash([]);
  drawTextOn(c, '?', w / 2, h / 2 + 2, h * 0.5, '#a7afbd');
}

const PREVIEWS = { band: previewBand, wagen: previewWagen, duell: previewDuel, kampf: previewKampf };

export function drawModePreviews() {
  document.querySelectorAll('#mgrid .mode').forEach(b => {
    const cv2 = b.querySelector('canvas');
    const r = cv2.getBoundingClientRect();
    const w = Math.round(r.width) || 140;
    const h = Math.round(r.height) || 105;
    const k = Math.min(3, window.devicePixelRatio || 1);
    cv2.width = Math.round(w * k);
    cv2.height = Math.round(h * k);
    const c = cv2.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0);
    c.lineCap = 'butt';
    c.lineJoin = 'miter';
    try {
      (PREVIEWS[b.dataset.m] || previewSoon)(c, w, h);
    } catch (e) {}
  });
}
