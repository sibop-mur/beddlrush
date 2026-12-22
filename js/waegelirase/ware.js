// Wägelirase: Produkte in den Regalen (Flaschen, Dosen, Gläser …). Jedes wird einmal pro Farbe vorgezeichnet.
// Sie sind rund oder schauen zum Gang, darum genügt ein Bild, das immer zur Kamera zeigt.
import { shade, luminance } from '../kern/farben.js';
import { linearGradient, roundRect, circle, ellipse, poly } from '../zeichnen/formen.js';

// Licht und Schatten auf runden Dingen: links dunkel, Glanz, rechts dunkler
function roundLight(c, x, y, w, h, r = 0) {
  c.fillStyle = linearGradient(c, x, 0, x + w, 0, [
    [0, 'rgba(0,0,0,.2)'],
    [0.2, 'rgba(255,255,255,.1)'],
    [0.34, 'rgba(255,255,255,.36)'],
    [0.5, 'rgba(255,255,255,.04)'],
    [1, 'rgba(0,0,0,.24)'],
  ]);
  roundRect(c, x, y, w, h, r);
  c.fill();
}

function block(c, col, x, y, w, h, r = 0) {
  c.fillStyle = col;
  roundRect(c, x, y, w, h, r);
  c.fill();
}

// Etikett mit farbigem Streifen und angedeuteter Schrift
function label(c, x, y, w, h, ink) {
  block(c, 'rgba(255,253,246,.8)', x, y, w, h);
  block(c, ink, x + w * 0.18, y + h * 0.22, w * 0.64, h * 0.26);
  block(c, 'rgba(20,33,61,.35)', x + w * 0.26, y + h * 0.64, w * 0.48, h * 0.1);
}

// w/h: Grösse im Regal in Metern. draw zeichnet auf eine Fläche von w × h Hundertstelmetern, ink = kräftige Farbe fürs Etikett
const GOODS = {
  flasche: {
    w: 0.21,
    h: 0.53,
    draw(c, w, h, col, ink) {
      block(c, shade(col, 0.6), w * 0.36, 0, w * 0.28, 5, 1);
      block(c, col, w * 0.38, 4, w * 0.24, 13);
      poly(c, [
        [w * 0.38, 12],
        [w * 0.62, 12],
        [w * 0.94, 24],
        [w * 0.06, 24],
      ]);
      c.fill();
      block(c, col, w * 0.06, 23, w * 0.88, h - 23, 2);
      label(c, w * 0.06, 28, w * 0.88, 14, ink);
      roundLight(c, w * 0.06, 23, w * 0.88, h - 23, 2);
      block(c, 'rgba(255,255,255,.45)', w * 0.43, 5, w * 0.07, 9);
    },
  },
  dose: {
    w: 0.22,
    h: 0.3,
    stack: 0.27,
    draw(c, w, h, col, ink) {
      block(c, col, 1, 2, w - 2, h - 3, 1.5);
      label(c, 1, h * 0.36, w - 2, h * 0.36, ink);
      block(c, '#d9dee6', 1, h - 3, w - 2, 2.4, 1);
      roundLight(c, 1, 2, w - 2, h - 2.6, 1.5);
      c.fillStyle = '#e9edf2';
      ellipse(c, w / 2, 2.6, w / 2 - 1, 2.2);
      c.fill();
      c.fillStyle = '#aeb6c3';
      ellipse(c, w / 2, 2.8, w / 2 - 3, 1.3);
      c.fill();
    },
  },
  glas: {
    w: 0.24,
    h: 0.34,
    draw(c, w, h, col, ink) {
      block(c, col, 1, 6, w - 2, h - 6, 4);
      label(c, 1, h * 0.42, w - 2, h * 0.36, ink);
      roundLight(c, 1, 6, w - 2, h - 6, 4);
      block(c, '#d4a017', 2, 1, w - 4, 6, 1.5);
      roundLight(c, 2, 1, w - 4, 6, 1.5);
    },
  },
  milch: {
    w: 0.21,
    h: 0.5,
    draw(c, w, h, col, ink) {
      block(c, '#e8edf4', w * 0.12, 0, w * 0.76, 5);
      poly(c, [
        [w * 0.12, 5],
        [w * 0.88, 5],
        [w - 0.6, 13],
        [0.6, 13],
      ]);
      c.fillStyle = '#d3dbe6';
      c.fill();
      block(c, '#fbfcfe', 0.6, 13, w - 1.2, h - 13);
      block(c, ink, 0.6, h * 0.5, w - 1.2, h * 0.5);
      block(c, 'rgba(255,255,255,.9)', w * 0.2, h * 0.62, w * 0.6, h * 0.12, 1);
      c.fillStyle = ink;
      circle(c, w / 2, h * 0.38, w * 0.2);
      block(c, 'rgba(0,0,0,.14)', w * 0.8, 13, w * 0.2 - 0.6, h - 13);
    },
  },
  beutel: {
    w: 0.31,
    h: 0.46,
    draw(c, w, h, col, ink) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(2, 1);
      c.lineTo(w - 2, 1);
      c.quadraticCurveTo(w - 4, h * 0.2, w - 0.6, h * 0.5);
      c.quadraticCurveTo(w - 1, h * 0.85, w - 2, h);
      c.lineTo(2, h);
      c.quadraticCurveTo(1, h * 0.85, 0.6, h * 0.5);
      c.quadraticCurveTo(4, h * 0.2, 2, 1);
      c.fill();
      block(c, shade(col, 0.75), 2, 1, w - 4, 3.4);
      c.fillStyle = '#fffdf6';
      ellipse(c, w / 2, h * 0.38, w * 0.36, h * 0.15);
      c.fill();
      block(c, ink, w * 0.26, h * 0.34, w * 0.48, h * 0.08, 1);
      c.fillStyle = '#f2b544';
      circle(c, w * 0.38, h * 0.74, w * 0.14);
      circle(c, w * 0.62, h * 0.78, w * 0.13);
      c.fillStyle = 'rgba(255,255,255,.35)';
      ellipse(c, w * 0.24, h * 0.45, w * 0.06, h * 0.28, 0.08);
      c.fill();
    },
  },
  spray: {
    w: 0.15,
    h: 0.5,
    draw(c, w, h, col, ink) {
      block(c, '#f4f6fa', w * 0.22, 0, w * 0.56, 9, 2);
      block(c, col, 1, 10, w - 2, h - 10, 3);
      label(c, 1, h * 0.42, w - 2, h * 0.32, ink);
      roundLight(c, 1, 10, w - 2, h - 10, 3);
      roundLight(c, w * 0.22, 0, w * 0.56, 9, 2);
    },
  },
  flacon: {
    w: 0.25,
    h: 0.36,
    draw(c, w, h, col, ink) {
      block(c, '#d4a017', w * 0.36, 0, w * 0.28, 8, 1.5);
      block(c, '#b8860b', w * 0.42, 8, w * 0.16, 3);
      block(c, col, 1, 11, w - 2, h - 11, 4);
      block(c, 'rgba(255,255,255,.4)', 3.5, 13.5, w - 7, h - 16, 3);
      block(c, ink, w * 0.28, h * 0.56, w * 0.44, h * 0.12, 1);
      block(c, 'rgba(255,255,255,.6)', 3, 13, 2, h - 17, 1);
    },
  },
  blech: {
    w: 0.27,
    h: 0.4,
    draw(c, w, h, col, ink) {
      block(c, col, 1, 5, w - 2, h - 5, 2);
      block(c, '#e0a526', 1, h * 0.26, w - 2, 1.8);
      block(c, '#e0a526', 1, h * 0.84, w - 2, 1.8);
      c.fillStyle = '#fff6df';
      ellipse(c, w / 2, h * 0.56, w * 0.3, h * 0.18);
      c.fill();
      c.fillStyle = ink;
      poly(c, [
        [w / 2, h * 0.44],
        [w * 0.66, h * 0.56],
        [w / 2, h * 0.68],
        [w * 0.34, h * 0.56],
      ]);
      c.fill();
      roundLight(c, 1, 5, w - 2, h - 5, 2);
      block(c, shade(col, 0.8), 0.4, 1, w - 0.8, 5, 2);
      roundLight(c, 0.4, 1, w - 0.8, 5, 2);
    },
  },
};

// Bildhöhen in Pixeln: Für ferne Produkte ein kleineres Bild nehmen, sonst flimmern sie
const SIZES = [176, 88, 44, 22];
const pictures = new Map();

function picture(kind, col, size) {
  const key = kind + col + size;
  let cv = pictures.get(key);
  if (!cv) {
    const g = GOODS[kind];
    cv = document.createElement('canvas');
    cv.height = size;
    cv.width = Math.max(2, Math.round((size * g.w) / g.h));
    const c = cv.getContext('2d');
    c.scale(cv.width / (g.w * 100), size / (g.h * 100));
    // helle Produkte bekommen ein farbiges Etikett, damit sie nicht verschwinden
    g.draw(c, g.w * 100, g.h * 100, col, luminance(col) > 0.72 ? '#c8102e' : shade(col, 0.8));
    pictures.set(key, cv);
  }
  return cv;
}

export const goodsSize = kind => GOODS[kind];

// Produkt mit der Mitte unten bei (x, y); s = Pixel pro Meter, k = Schärfe der Leinwand
export function drawGoods(c, kind, col, x, y, s, k) {
  const g = GOODS[kind];
  const h = g.h * s;
  let i = 0;
  while (i < SIZES.length - 1 && SIZES[i + 1] >= h * k * 0.9) i++;
  const cv = picture(kind, col, SIZES[i]);
  c.drawImage(cv, x - (g.w * s) / 2, y - h, g.w * s, h);
  if (g.stack) c.drawImage(cv, x - (g.w * s) / 2, y - h - g.stack * s, g.w * s, h);
}
