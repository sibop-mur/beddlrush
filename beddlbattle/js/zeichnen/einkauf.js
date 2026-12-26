// Einkäufe, die durch die Luft fliegen (Mitte 0/0, Grösse ca. ±1)
import { circle, ellipse, radialGradient, linearGradient } from './formen.js';
import { drawItem } from './artikel.js';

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

// Eine Zeichnung je Produkt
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
};

// Produkt bei (x, y) mit Radius r zeichnen, turn = Drehung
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
