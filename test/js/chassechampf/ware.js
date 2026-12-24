// Chassechampf: Produkte und Geschosse zeichnen (Mitte 0/0, Grösse ca. ±1)
import { eiliBody, fondueBody, gipfeliBody } from '../zeichnen/kistenfiguren.js';
import { circle, ellipse, poly, roundRect, radialGradient, linearGradient } from '../zeichnen/formen.js';
import { drawItem } from '../zeichnen/artikel.js';

// vorhandene Zeichnung vom Kassenband verwenden
const shared =
  (type, size = 2.5) =>
  c => {
    c.scale(size, size);
    drawItem(c, type);
  };

function shine(c, x, y, rx, ry, a = -0.6) {
  c.fillStyle = 'rgba(255,255,255,.45)';
  ellipse(c, x, y, rx, ry, a);
  c.fill();
}

function ball(c, light, dark, edge) {
  c.fillStyle = edge;
  circle(c, 0, 0, 1);
  c.fillStyle = radialGradient(
    c,
    -0.3,
    -0.35,
    0.1,
    1,
    [
      [0, light],
      [1, dark],
    ],
    0,
    0,
  );
  circle(c, 0, 0, 0.9);
}

// Eine Zeichnung je Geschoss
const WARES = {
  apfel: shared('apfel', 3.2),
  joghurt: shared('joghurt', 3.7),
  eier: shared('eier', 3.1),
  wc: shared('wc', 3),

  melone(c) {
    ball(c, '#63c05a', '#2c7a34', '#1d5424');
    c.strokeStyle = '#1f5f2a';
    c.lineWidth = 0.13;
    for (const w of [-0.62, 0, 0.62]) {
      c.beginPath();
      for (let k = 0; k <= 8; k++) {
        const y = -0.86 + k * 0.215;
        const x = w * Math.sqrt(1 - (y * y) / 0.85) + (k % 2 ? 0.07 : -0.07);
        c[k ? 'lineTo' : 'moveTo'](x, y);
      }
      c.stroke();
    }
    shine(c, -0.4, -0.5, 0.24, 0.12);
  },

  chili(c) {
    c.rotate(-0.5);
    c.fillStyle = '#8f0f12';
    c.beginPath();
    c.moveTo(-0.95, -0.4);
    c.bezierCurveTo(-0.3, -0.75, 0.75, -0.6, 1.2, 0.55);
    c.bezierCurveTo(0.5, 0.35, -0.5, 0.75, -0.95, 0.25);
    c.closePath();
    c.fill();
    c.fillStyle = '#e8262a';
    c.beginPath();
    c.moveTo(-0.88, -0.32);
    c.bezierCurveTo(-0.3, -0.62, 0.65, -0.5, 1.05, 0.38);
    c.bezierCurveTo(0.45, 0.2, -0.45, 0.6, -0.88, 0.17);
    c.closePath();
    c.fill();
    c.fillStyle = '#3f9b45';
    ellipse(c, -0.92, -0.07, 0.2, 0.34);
    c.fill();
    c.strokeStyle = '#2d7a33';
    c.lineWidth = 0.17;
    c.beginPath();
    c.moveTo(-1, -0.08);
    c.quadraticCurveTo(-1.25, -0.1, -1.3, -0.42);
    c.stroke();
    shine(c, -0.1, -0.27, 0.36, 0.07, 0.12);
  },

  // Teile einer Eierschachtel
  ei(c) {
    c.fillStyle = '#b98a58';
    ellipse(c, 0, 0, 0.8, 1);
    c.fill();
    c.fillStyle = '#f0cfa2';
    ellipse(c, 0, 0, 0.7, 0.9);
    c.fill();
    shine(c, -0.22, -0.4, 0.17, 0.25, 0.3);
  },

  nuss(c) {
    c.fillStyle = '#8a5a2b';
    circle(c, 0, -0.48, 0.58);
    circle(c, 0, 0.44, 0.64);
    c.fillStyle = '#dcab68';
    circle(c, 0, -0.48, 0.48);
    circle(c, 0, 0.44, 0.54);
    c.fillRect(-0.36, -0.3, 0.72, 0.5);
    c.fillStyle = '#b98246';
    for (const [x, y] of [
      [-0.2, -0.55],
      [0.2, -0.35],
      [-0.22, 0.3],
      [0.22, 0.45],
      [0, 0.68],
      [0, 0],
    ]) {
      circle(c, x, y, 0.07);
    }
  },

  mand(c) {
    ball(c, '#ffb04d', '#f5790b', '#c95a05');
    c.fillStyle = '#3f9b45';
    ellipse(c, 0.3, -0.95, 0.34, 0.14, -0.35);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)';
    c.lineWidth = 0.1;
    c.beginPath();
    c.arc(0, 0, 0.6, 2.6, 4.2);
    c.stroke();
  },

  baum(c) {
    ball(c, '#c48e50', '#8d5c2c', '#5e3a17');
    c.strokeStyle = '#5e3a17';
    c.lineWidth = 0.11;
    c.beginPath();
    c.moveTo(0, -0.9);
    c.bezierCurveTo(0.2, -0.4, -0.2, 0.4, 0, 0.9);
    c.moveTo(-0.6, -0.4);
    c.quadraticCurveTo(-0.4, 0, -0.6, 0.4);
    c.moveTo(0.6, -0.4);
    c.quadraticCurveTo(0.4, 0, 0.6, 0.4);
    c.stroke();
  },

  zitr(c) {
    // halbe Zitrone mit Schnitzen
    c.fillStyle = '#d4ad00';
    circle(c, 0, 0, 1);
    c.fillStyle = '#fffbe0';
    circle(c, 0, 0, 0.88);
    c.fillStyle = '#ffe14d';
    for (let k = 0; k < 8; k++) {
      c.beginPath();
      c.moveTo(Math.cos((k * Math.PI) / 4 + 0.39) * 0.1, Math.sin((k * Math.PI) / 4 + 0.39) * 0.1);
      c.arc(0, 0, 0.76, (k * Math.PI) / 4 + 0.07, ((k + 1) * Math.PI) / 4 - 0.07);
      c.closePath();
      c.fill();
    }
  },

  rueb(c) {
    c.fillStyle = '#3f9b45';
    for (const a of [-0.35, 0, 0.35]) {
      ellipse(c, -1.35, a * 0.7, 0.42, 0.13, a);
      c.fill();
    }
    c.fillStyle = linearGradient(c, 0, -0.5, 0, 0.5, [
      [0, '#ffa03a'],
      [1, '#d96400'],
    ]);
    c.beginPath();
    c.moveTo(-1.1, -0.5);
    c.quadraticCurveTo(0.4, -0.45, 1.7, 0);
    c.quadraticCurveTo(0.4, 0.45, -1.1, 0.5);
    c.quadraticCurveTo(-1.35, 0, -1.1, -0.5);
    c.fill();
    c.strokeStyle = '#c25700';
    c.lineWidth = 0.08;
    c.beginPath();
    for (const x of [-0.7, -0.2, 0.35]) {
      c.moveTo(x, -0.36);
      c.lineTo(x + 0.05, -0.08);
    }
    c.stroke();
  },

  chri(c) {
    ball(c, '#ff5a6e', '#b8142c', '#8e0e1d');
    shine(c, -0.35, -0.4, 0.24, 0.14);
  },

  brok(c) {
    // Vitamin-Tablette
    c.fillStyle = '#2e6b1f';
    circle(c, 0, 0, 1);
    c.fillStyle = '#6cc24a';
    circle(c, 0, 0, 0.88);
    c.fillStyle = '#fff';
    c.fillRect(-0.17, -0.55, 0.34, 1.1);
    c.fillRect(-0.55, -0.17, 1.1, 0.34);
  },

  avo(c) {
    ball(c, '#b06e38', '#6b3c16', '#4a270c');
    shine(c, -0.35, -0.4, 0.26, 0.14);
  },

  zett(c) {
    c.fillStyle = '#8d95a5';
    roundRect(c, -0.78, -0.98, 1.56, 1.96, 0.1);
    c.fill();
    c.fillStyle = '#fffdf6';
    poly(c, [
      [-0.7, -0.9],
      [0.7, -0.9],
      [0.7, 0.75],
      [0.42, 0.9],
      [0.14, 0.75],
      [-0.14, 0.9],
      [-0.42, 0.75],
      [-0.7, 0.9],
    ]);
    c.fill();
    c.fillStyle = '#ff8c1a';
    c.fillRect(-0.55, -0.72, 1.1, 0.25);
    c.fillStyle = '#8d95a5';
    for (const y of [-0.28, 0, 0.28]) c.fillRect(-0.5, y, 1, 0.11);
  },

  gipf(c) {
    c.translate(0, 0.1);
    gipfeliBody(c);
  },

  fond(c) {
    c.scale(0.85, 0.85);
    fondueBody(c);
  },

  chil(c) {
    // Feuerball
    for (const [r, col] of [
      [1.15, 'rgba(255,90,31,.45)'],
      [0.95, '#e8301c'],
      [0.7, '#ff8c1a'],
      [0.4, '#ffe45c'],
    ]) {
      c.fillStyle = col;
      c.beginPath();
      for (let k = 0; k < 14; k++) {
        const q = k % 2 ? r * 0.8 : r;
        c.lineTo(Math.cos(k * 0.4488) * q, Math.sin(k * 0.4488) * q);
      }
      c.fill();
    }
  },

  eili(c) {
    c.scale(0.95, 0.95);
    eiliBody(c);
  },
};

// Produkt oder Spezialattacke (id = Produkt, 'ei' oder Figur) bei (x, y) mit Radius r zeichnen
export function drawWare(c, id, x, y, r, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(r, r);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  (WARES[id] || WARES.apfel)(c);
  c.restore();
}
