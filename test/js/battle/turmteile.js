// BeddlBattle, Wackelturm: Sachen zum Stapeln. w = Breite, h = Höhe, m = Gewicht. paint zeichnet mit der Mitte unten im Nullpunkt
import { circle, drawSignText, ellipse, linearGradient, poly, roundRect } from '../zeichnen/formen.js';
import { drawRoll } from './requisiten.js';

const EDGE = 'rgba(20,33,61,.6)';

function crate(c, w, h) {
  c.fillStyle = '#cf9a5b';
  c.fillRect(-w / 2, -h, w, h);
  c.fillStyle = '#e3b678';
  c.fillRect(-w / 2, -h, w, h * 0.3);
  c.fillStyle = '#f3dcb0';
  c.fillRect(-w * 0.085, -h, w * 0.17, h);
  c.strokeStyle = '#7a4a22';
  c.lineWidth = 2.4;
  c.lineJoin = 'round';
  c.strokeRect(-w / 2, -h, w, h);
  c.beginPath();
  c.moveTo(-w / 2, -h * 0.7);
  c.lineTo(w / 2, -h * 0.7);
  c.stroke();
  drawSignText(c, 'BR', -w * 0.29, -h * 0.34, h * 0.22, w * 0.3, '#7a4a22');
}

const can = (txt, col, dark) => (c, w, h) => {
  c.fillStyle = '#c3cad6';
  roundRect(c, -w / 2, -h, w, h, 5);
  c.fill();
  c.fillStyle = linearGradient(c, -w / 2, 0, w / 2, 0, [
    [0, dark],
    [0.35, col],
    [1, dark],
  ]);
  c.fillRect(-w / 2, -h + 5, w, h - 10);
  c.fillStyle = 'rgba(255,255,255,.92)';
  roundRect(c, -w * 0.36, -h * 0.72, w * 0.72, h * 0.44, 4);
  c.fill();
  drawSignText(c, txt, 0, -h / 2, h * 0.22, w * 0.64, dark);
  c.strokeStyle = EDGE;
  c.lineWidth = 2;
  roundRect(c, -w / 2, -h, w, h, 5);
  c.stroke();
};

function wheel(c, w, h) {
  c.fillStyle = '#c51f30';
  roundRect(c, -w / 2, -h, w, h, h * 0.42);
  c.fill();
  c.fillStyle = '#ff6b72';
  roundRect(c, -w / 2 + 6, -h + 3, w - 12, h * 0.28, 5);
  c.fill();
  c.strokeStyle = '#7d101d';
  c.lineWidth = 2.2;
  roundRect(c, -w / 2, -h, w, h, h * 0.42);
  c.stroke();
  drawSignText(c, 'CHÄS', 0, -h * 0.4, h * 0.32, w * 0.5, '#ffffff');
}

function rolls(c, w, h) {
  c.fillStyle = '#d6e8fb';
  roundRect(c, -w / 2, -h, w, h, 9);
  c.fill();
  const r = h * 0.36;
  for (const x of [-w * 0.31, 0, w * 0.31]) drawRoll(c, x, -h * 0.56, Math.min(r, w * 0.15));
  c.fillStyle = '#1f6fd1';
  c.fillRect(-w / 2, -h * 0.26, w, h * 0.2);
  drawSignText(c, '3-lagig', 0, -h * 0.16, h * 0.13, w * 0.5, '#ffffff');
  c.strokeStyle = '#1f5fae';
  c.lineWidth = 2.2;
  roundRect(c, -w / 2, -h, w, h, 9);
  c.stroke();
}

function milk(c, w, h) {
  const roof = h * 0.24;
  c.lineJoin = 'round';
  c.fillStyle = '#ffffff';
  c.fillRect(-w / 2, -h + roof, w, h - roof);
  c.fillStyle = '#3a86ff';
  c.fillRect(-w / 2, -h * 0.42, w, h * 0.42);
  c.fillStyle = '#dfe8f5';
  // oben flach zugeklebt, damit man darauf weiterbauen kann
  poly(c, [
    [-w / 2, -h + roof],
    [-w * 0.42, -h],
    [w * 0.42, -h],
    [w / 2, -h + roof],
  ]);
  c.fill();
  drawSignText(c, 'MILCH', 0, -h * 0.58, h * 0.13, w * 0.84, '#1f5fae');
  c.fillStyle = '#ffffff';
  for (const [x, y, r] of [
    [-0.24, 0.24, 0.13],
    [0.2, 0.3, 0.1],
    [0.12, 0.13, 0.14],
  ]) {
    ellipse(c, x * w, -y * h, r * w * 1.2, r * w);
    c.fill();
  }
  c.strokeStyle = '#33507e';
  c.lineWidth = 2.2;
  poly(c, [
    [-w / 2, 0],
    [-w / 2, -h + roof],
    [-w * 0.42, -h],
    [w * 0.42, -h],
    [w / 2, -h + roof],
    [w / 2, 0],
  ]);
  c.stroke();
}

function loaf(c, w, h) {
  c.fillStyle = linearGradient(c, 0, -h, 0, 0, [
    [0, '#d98a3f'],
    [1, '#a8571b'],
  ]);
  const shape = () => {
    c.beginPath();
    c.moveTo(-w / 2, -h * 0.12);
    c.quadraticCurveTo(-w / 2, -h, -w * 0.3, -h);
    c.lineTo(w * 0.3, -h);
    c.quadraticCurveTo(w / 2, -h, w / 2, -h * 0.12);
    c.quadraticCurveTo(w / 2, 0, w * 0.44, 0);
    c.lineTo(-w * 0.44, 0);
    c.quadraticCurveTo(-w / 2, 0, -w / 2, -h * 0.12);
    c.closePath();
  };
  shape();
  c.fill();
  c.strokeStyle = '#ffdfa6';
  c.lineWidth = h * 0.12;
  c.lineCap = 'round';
  c.beginPath();
  for (const x of [-0.26, -0.04, 0.18]) {
    c.moveTo(x * w, -h * 0.46);
    c.lineTo((x + 0.09) * w, -h * 0.8);
  }
  c.stroke();
  c.strokeStyle = '#6b3410';
  c.lineWidth = 2.2;
  shape();
  c.stroke();
}

function eggs(c, w, h) {
  c.fillStyle = '#c9a27a';
  for (let k = 0; k < 5; k++) circle(c, (k - 2) * w * 0.19, -h * 0.68, h * 0.32);
  c.fillStyle = '#d8b48d';
  roundRect(c, -w / 2, -h * 0.72, w, h * 0.72, 6);
  c.fill();
  c.fillStyle = '#7ed957';
  roundRect(c, -w * 0.3, -h * 0.56, w * 0.6, h * 0.38, 4);
  c.fill();
  drawSignText(c, 'EILI', 0, -h * 0.37, h * 0.22, w * 0.5, '#1f5b1f');
  c.strokeStyle = '#7a5530';
  c.lineWidth = 2;
  roundRect(c, -w / 2, -h * 0.72, w, h * 0.72, 6);
  c.stroke();
}

function choco(c, w, h) {
  c.fillStyle = '#6a2bb0';
  roundRect(c, -w / 2, -h, w, h, 4);
  c.fill();
  c.fillStyle = '#ffd23f';
  c.fillRect(-w / 2, -h * 0.24, w, h * 0.12);
  c.fillStyle = '#e8edf5';
  c.fillRect(w / 2 - 9, -h, 9, h);
  drawSignText(c, 'SCHOGGI', -4, -h * 0.6, h * 0.36, w * 0.7, '#ffffff');
  c.strokeStyle = '#3d1470';
  c.lineWidth = 2;
  roundRect(c, -w / 2, -h, w, h, 4);
  c.stroke();
}

const PIECES = {
  kiste: { w: 106, h: 48, m: 3, paint: crate },
  karton: { w: 84, h: 42, m: 2, paint: crate },
  chaes: { w: 96, h: 32, m: 3, paint: wheel },
  wc: { w: 92, h: 44, m: 1, paint: rolls },
  brot: { w: 98, h: 36, m: 1.5, paint: loaf },
  eier: { w: 94, h: 31, m: 1.5, paint: eggs },
  schoggi: { w: 82, h: 24, m: 1, paint: choco },
  milch: { w: 46, h: 58, m: 2, paint: milk },
  erbsli: { w: 64, h: 50, m: 2, paint: can('ERBSLI', '#3fa34d', '#1f6b2c') },
  tomaten: { w: 60, h: 46, m: 2, paint: can('TOMATEN', '#e2483d', '#a01f19') },
  mais: { w: 58, h: 42, m: 2, paint: can('MAIS', '#ffb52e', '#a86200') },
  thon: { w: 68, h: 26, m: 2, paint: can('THON', '#4da3ff', '#1f5fae') },
};

export const pieceOf = key => PIECES[key];
export const CANS = ['erbsli', 'tomaten', 'mais', 'thon'];
export const ALL_PIECES = Object.keys(PIECES);

export function drawPiece(c, key) {
  const { w, h, paint } = PIECES[key];
  paint(c, w, h);
}
