// BeddlBattle: gezeichnete Sachen, die in mehreren Spielen und auf dem Glücksrad vorkommen
import { circle, ellipse, poly, roundRect, linearGradient, drawTextOn, textWidth } from '../zeichnen/formen.js';

const TAU = Math.PI * 2;
const NAVY = '#14213d';

// Käsewürfel, s = Kantenlänge. flag = Farbe des Fähnlis am Zahnstocher, gold = zählt fünffach
export function drawCheese(c, x, y, s, turn = 0, { flag = '', gold = false } = {}) {
  const d = s * 0.42; // Tiefe
  const h = s / 2;
  const top = [
    [-h, -h],
    [-h + d, -h - d * 0.7],
    [h + d, -h - d * 0.7],
    [h, -h],
  ];
  const side = [
    [h, -h],
    [h + d, -h - d * 0.7],
    [h + d, h - d * 0.7],
    [h, h],
  ];
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  if (flag) {
    c.strokeStyle = '#c79a5b';
    c.lineWidth = s * 0.09;
    c.beginPath();
    c.moveTo(d * 0.5, -s * 0.6);
    c.lineTo(d * 0.5 + s * 0.12, -s * 1.75);
    c.stroke();
    c.fillStyle = flag;
    poly(c, [
      [d * 0.5 + s * 0.12, -s * 1.8],
      [d * 0.5 + s * 0.78, -s * 1.6],
      [d * 0.5 + s * 0.09, -s * 1.35],
    ]);
    c.fill();
  }
  c.fillStyle = gold ? '#ffb300' : '#ffd23f';
  c.fillRect(-h, -h, s, s);
  c.fillStyle = gold ? '#fff3a6' : '#ffe88f';
  poly(c, top);
  c.fill();
  c.fillStyle = gold ? '#d98600' : '#dfa400';
  poly(c, side);
  c.fill();
  if (gold) {
    // Glanzstern statt Löcher
    c.fillStyle = '#ffffff';
    poly(
      c,
      Array.from({ length: 8 }, (_, k) => {
        const r = (k % 2 ? 0.1 : 0.32) * s;
        return [Math.cos((k * Math.PI) / 4) * r, Math.sin((k * Math.PI) / 4) * r];
      }),
    );
    c.fill();
  } else {
    c.fillStyle = '#d99a00';
    circle(c, -s * 0.16, s * 0.12, s * 0.13);
    circle(c, s * 0.2, -s * 0.18, s * 0.09);
    circle(c, s * 0.22, s * 0.27, s * 0.07);
  }
  c.strokeStyle = gold ? '#a85f00' : '#8a5a00';
  c.lineWidth = Math.max(1, s * 0.07);
  c.lineJoin = 'round';
  poly(c, [[-h, h], top[0], top[1], top[2], side[2], side[3]]);
  c.stroke();
  c.restore();
}

// WC-Rolle von vorn
export function drawRoll(c, x, y, r) {
  c.fillStyle = '#f4f6fa';
  circle(c, x, y, r);
  c.strokeStyle = '#cfd6e2';
  c.lineWidth = r * 0.05;
  for (const q of [0.84, 0.68, 0.53]) {
    c.beginPath();
    c.arc(x, y, r * q, 0, TAU);
    c.stroke();
  }
  c.strokeStyle = '#98a3b6';
  c.lineWidth = r * 0.08;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
  c.fillStyle = '#b98a5a';
  circle(c, x, y, r * 0.34);
  c.fillStyle = '#5c3a1c';
  circle(c, x, y, r * 0.24);
}

// Päckli mit vier Rollen, etwa 108 × 120 Einheiten gross
export function drawPackage(c, x, y, s, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(s, s);
  c.strokeStyle = '#4d9be8';
  c.lineWidth = 7;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-20, -48);
  c.quadraticCurveTo(0, -74, 20, -48);
  c.stroke();
  c.fillStyle = '#d6e8fb';
  roundRect(c, -54, -50, 108, 100, 16);
  c.fill();
  for (const dx of [-25, 25]) for (const dy of [-23, 25]) drawRoll(c, dx, dy, 23);
  c.fillStyle = '#1f6fd1';
  c.fillRect(-54, -13, 108, 27);
  drawTextOn(c, '3-lagig', 0, 2, 20, '#ffffff');
  c.strokeStyle = '#1f5fae';
  c.lineWidth = 4;
  roundRect(c, -54, -50, 108, 100, 16);
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,.45)';
  poly(c, [
    [-44, -46],
    [-26, -46],
    [-42, 46],
    [-50, 46],
  ]);
  c.fill();
  c.restore();
}

// Papierstreifen entlang von Punkten, w = Breite
export function drawPaper(c, pts, w = 17) {
  const path = () => {
    c.beginPath();
    c.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) {
      const [p, q] = [pts[i], pts[i + 1]];
      const end = i === pts.length - 2 ? q : [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      c.quadraticCurveTo(...p, ...end);
    }
  };
  c.save();
  c.lineCap = 'butt';
  c.lineJoin = 'round';
  for (const [col, width] of [
    ['#a5afc0', w + 3],
    ['#ffffff', w],
  ]) {
    c.strokeStyle = col;
    c.lineWidth = width;
    path();
    c.stroke();
  }
  // Perforation
  c.strokeStyle = '#bcc5d3';
  c.setLineDash([1.6, 18]);
  path();
  c.stroke();
  c.restore();
}

export function drawNote(c, x, y, s, turn = 0, col = NAVY) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.fillStyle = col;
  ellipse(c, 0, 0, s * 0.34, s * 0.26, -0.35);
  c.fill();
  c.fillRect(s * 0.2, -s * 1.05, s * 0.13, s * 1.05);
  poly(c, [
    [s * 0.2, -s * 1.05],
    [s * 0.78, -s * 0.8],
    [s * 0.78, -s * 0.5],
    [s * 0.33, -s * 0.74],
  ]);
  c.fill();
  c.restore();
}

// Sprechblase mit Spitze bei (px, py); at = wo die Spitze an der Blase ansetzt (0 bis 1)
export function drawBubble(c, x, y, w, h, px, py, at = 0.5) {
  c.save();
  c.shadowColor = 'rgba(20,33,61,.3)';
  c.shadowBlur = 7;
  c.shadowOffsetY = 3;
  c.fillStyle = '#ffffff';
  poly(c, [
    [px, py],
    [x + w * at - 9, y + h - 3],
    [x + w * at + 13, y + h - 3],
  ]);
  c.fill();
  roundRect(c, x, y, w, h, h * 0.42);
  c.fill();
  c.restore();
  c.fillStyle = '#ffffff';
  c.fillRect(x + w * at - 8, y + h - 8, 19, 6);
}

export function drawSpeech(c, txt, x, y, size, px, py, col = NAVY, at = 0.5) {
  const w = textWidth(txt, size) + 26;
  drawBubble(c, x - w / 2, y, w, size * 1.5, px, py, at);
  drawTextOn(c, txt, x, y + size * 0.8, size, col);
}

// tippender Finger, die Spitze ist bei (x, y)
export function drawFinger(c, x, y, s, rings = false) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  if (rings) {
    c.strokeStyle = 'rgba(255,255,255,.75)';
    c.lineWidth = 0.09;
    for (const r of [0.42, 0.7]) {
      c.beginPath();
      c.arc(0, 0, r, Math.PI * 0.95, Math.PI * 2.05);
      c.stroke();
    }
  }
  c.fillStyle = '#ffffff';
  c.strokeStyle = 'rgba(20,33,61,.55)';
  c.lineWidth = 0.07;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-0.16, 0.95);
  c.lineTo(-0.16, 0);
  c.arc(0, 0, 0.16, Math.PI, 0);
  c.lineTo(0.16, 0.62);
  c.quadraticCurveTo(0.62, 0.62, 0.72, 0.95);
  c.lineTo(0.62, 1.5);
  c.lineTo(-0.28, 1.5);
  c.lineTo(-0.6, 1);
  c.quadraticCurveTo(-0.55, 0.72, -0.16, 0.95);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

// Lichtstrahlen aus einem Punkt
export function drawRays(c, x, y, r, col, turn = 0, n = 12) {
  c.fillStyle = col;
  const w = Math.PI / n;
  for (let k = 0; k < n; k++) {
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, r, turn + 2 * k * w, turn + (2 * k + 1) * w);
    c.fill();
  }
}

export function drawDrop(c, x, y, r) {
  c.fillStyle = '#4da3ff';
  c.beginPath();
  c.moveTo(x, y - r * 1.7);
  c.quadraticCurveTo(x + r * 1.2, y, x, y + r);
  c.quadraticCurveTo(x - r * 1.2, y, x, y - r * 1.7);
  c.fill();
}

// Zackenstern, z. B. für einen Knall. inner = wie tief die Zacken sind
export function drawStar(c, x, y, r, n, col, inner = 0.55, turn = 0) {
  c.fillStyle = col;
  poly(
    c,
    Array.from({ length: 2 * n }, (_, k) => {
      const q = (k % 2 ? inner : 1) * r;
      const a = turn + (k * Math.PI) / n;
      return [x + Math.cos(a) * q, y + Math.sin(a) * q];
    }),
  );
  c.fill();
}

// Knall wie im Comic, u von 0 bis 1 = so weit ist er schon
export function drawBang(c, x, y, r, u) {
  const size = r * (0.55 + 0.45 * Math.min(1, u * 4));
  c.globalAlpha = Math.min(1, (1 - u) * 2.5);
  drawStar(c, x, y, size, 11, '#ff8c1a', 0.58, 0.1);
  drawStar(c, x, y, size * 0.76, 11, '#ffd23f', 0.56, 0.25);
  drawStar(c, x, y, size * 0.45, 9, '#ffffff', 0.55, 0.1);
  c.globalAlpha = 1;
}

// Streifen hinter etwas, das schnell nach a (Winkel) unterwegs ist
export function drawSpeedLines(c, x, y, len, n, col, gap = 13, a = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.strokeStyle = col;
  c.lineCap = 'round';
  c.lineWidth = gap * 0.3;
  c.beginPath();
  for (let k = 0; k < n; k++) {
    const q = (k % 2) * gap * 0.8;
    c.moveTo(-q, (k - (n - 1) / 2) * gap);
    c.lineTo(-q - len * (k % 2 ? 0.7 : 1), (k - (n - 1) / 2) * gap);
  }
  c.stroke();
  c.restore();
}

// Säckli mit einer Gemeinheit: freches Gesicht auf einer rosa Einkaufstasche, etwa 1 Einheit hoch, Mitte 0/0
export function drawBag(c, t) {
  c.save();
  c.rotate(Math.sin(t * 4) * 0.08);
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = '#8d1450';
  c.lineWidth = 0.07;
  c.beginPath();
  c.arc(0, -0.27, 0.17, Math.PI, 0);
  c.stroke();
  c.fillStyle = linearGradient(c, 0, -0.3, 0, 0.45, [
    [0, '#ff7ec0'],
    [1, '#e0308a'],
  ]);
  poly(c, [
    [-0.33, -0.28],
    [0.33, -0.28],
    [0.4, 0.44],
    [-0.4, 0.44],
  ]);
  c.fill();
  c.lineWidth = 0.045;
  c.stroke();
  // Augen und Grinsen
  c.fillStyle = '#ffffff';
  for (const s of [-1, 1]) {
    poly(c, [
      [s * 0.06, -0.02],
      [s * 0.25, -0.13],
      [s * 0.24, 0.04],
      [s * 0.1, 0.07],
    ]);
    c.fill();
  }
  c.fillStyle = '#3d0a26';
  circle(c, -0.14, 0.01, 0.035);
  circle(c, 0.14, 0.01, 0.035);
  c.beginPath();
  c.moveTo(-0.21, 0.15);
  c.quadraticCurveTo(0, 0.24, 0.21, 0.15);
  c.quadraticCurveTo(0.12, 0.38, 0, 0.38);
  c.quadraticCurveTo(-0.12, 0.38, -0.21, 0.15);
  c.fill();
  c.fillStyle = '#ffffff';
  poly(c, [
    [-0.1, 0.185],
    [-0.02, 0.195],
    [-0.06, 0.265],
  ]);
  c.fill();
  c.restore();
}
