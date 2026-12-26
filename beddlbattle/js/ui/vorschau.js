// Vorschaubilder in der Spielauswahl
import { mod } from '../kern/helfer.js';
import { band } from '../kern/zustand.js';
import { circle, ellipse, roundRect, drawTextOn } from '../zeichnen/formen.js';
import { drawItem } from '../zeichnen/artikel.js';
import { drawChar } from '../zeichnen/figuren.js';
import { newRunState } from '../waegelirase/regeln.js';
import { renderRun } from '../waegelirase/bild.js';
import { country } from '../priisduell/laender.js';
import { drawPack } from '../priisduell/packungen.js';
import { GAMES } from '../battle/spiele.js';
import { drawRays } from '../battle/requisiten.js';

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

// Glücksrad in der Mitte, die eigene Figur gegen eine andere. So klein haben nur sechs der Spiele Platz
const ON_WHEEL = ['wagen', 'putsch', 'paerli', 'ritter', 'undercover', 'lampe'];
function previewBattle(c, w, h) {
  const x = w / 2;
  const y = h * 0.5;
  const r = h * 0.42;
  c.fillStyle = '#ffd76a';
  c.fillRect(0, 0, w, h);
  drawRays(c, x, y, w, 'rgba(245,181,30,.5)', 0.13);
  c.fillStyle = '#14213d';
  circle(c, x, y, r + h * 0.045);
  const cols = ['#ff8c1a', '#1f6fd1', '#ffffff', '#e2483d', '#ffd23f', '#1f9d55'];
  ON_WHEEL.forEach((key, k) => {
    const mid = -Math.PI / 2 + (k * Math.PI) / 3;
    c.fillStyle = cols[k];
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, r, mid - Math.PI / 6, mid + Math.PI / 6);
    c.fill();
    c.save();
    c.translate(x + Math.cos(mid) * r * 0.64, y + Math.sin(mid) * r * 0.64);
    c.scale(r / 118, r / 118);
    GAMES[key].icon(c);
    c.restore();
  });
  c.fillStyle = '#14213d';
  circle(c, x, y, r * 0.2);
  c.fillStyle = '#ffd23f';
  circle(c, x, y, r * 0.15);
  const other = band.char === 'mand' ? 'nuss' : 'mand';
  [band.char, other].forEach((k, i) => {
    const side = i ? 1 : -1;
    const fx = x + side * (w * 0.5 - h * 0.2);
    c.fillStyle = 'rgba(20,33,61,.22)';
    ellipse(c, fx, h * 0.92, h * 0.17, h * 0.04);
    c.fill();
    c.save();
    c.translate(fx, h * 0.68);
    c.rotate(-side * 0.12);
    c.scale(h * 0.17, h * 0.17);
    drawChar(c, k, false, i ? {} : undefined);
    c.restore();
  });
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

const PREVIEWS = { band: previewBand, wagen: previewWagen, duell: previewDuel, battle: previewBattle };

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
