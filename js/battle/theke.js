// BeddlBattle: Sachen auf dem Schneidebrett von «Bitzeli meh». Jede hat eine Form, nach der sich auch richtet, was ein Stück wiegt.
// Masse in Einheiten, Ursprung = links unten auf dem Brett, u = Stelle von links (0) bis rechts (1)
import { clamp, hash } from '../kern/helfer.js';
import { circle, ellipse, linearGradient, poly, roundRect } from '../zeichnen/formen.js';

const DEPTH = 34; // so tief sind die eckigen Sachen
const SLANT = 0.62;

// Zufall, der auf jedem Handy gleich ist, 0 bis 1
const some = (k, n) => hash(k, n) / 2 ** 32;

// Halbe Höhe an den runden Enden, r = Radius, e = wie weit die Rundung reicht
const capped = (u, w, r, e) => {
  const x = Math.min(u, 1 - u) * w;
  return x >= e ? r : r * Math.sqrt(1 - (1 - x / e) ** 2);
};

const blend = (a, b, u) => a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * clamp(u, 0, 1)));

// w = Länge, edge(u) = [unten, oben], paint malt die ganze Sache (wird auf die Form zugeschnitten), inner = Schnittfläche
export const WARES = {
  chaes: {
    n: 'Käse',
    w: 250,
    edge: () => [0, 92],
    block: { front: ['#ffd95a', '#f6c02f'], top: '#ffe99a', side: '#e0a92c', line: '#8a5a00' },
    paint: paintHoles,
  },
  keil: {
    n: 'Käse',
    w: 282,
    edge: u => [0, 118 - 100 * u],
    block: { front: ['#ffcf6b', '#eda932'], top: '#ffe2a0', side: '#d3922a', line: '#8a5a00' },
    paint: paintHoles,
  },
  schoggi: {
    n: 'Schoggi',
    w: 272,
    edge: () => [0, 90],
    block: { front: ['#7a4424', '#5f3218'], top: '#97603a', side: '#452210', line: '#331706', depth: 14 },
    paint(c, w) {
      const [cols, rows] = [8, 3];
      for (let q = 0; q < cols; q++) {
        for (let r = 0; r < rows; r++) {
          const [x, y] = [(q * w) / cols + 3, -90 + r * 30 + 3];
          c.fillStyle = 'rgba(0,0,0,.25)';
          roundRect(c, x + 1.5, y + 1.5, w / cols - 6, 24, 4);
          c.fill();
          c.fillStyle = '#85502c';
          roundRect(c, x, y, w / cols - 7, 23, 4);
          c.fill();
          c.fillStyle = 'rgba(255,255,255,.16)';
          c.fillRect(x + 3, y + 3, w / cols - 13, 4);
        }
      }
    },
  },
  salami: {
    n: 'Salami',
    w: 300,
    edge: u => [40 - capped(u, 300, 38, 34), 40 + capped(u, 300, 38, 34)],
    line: '#5d1712',
    paint(c, w) {
      c.fillStyle = linearGradient(c, 0, -80, 0, 0, [
        [0, '#c4574b'],
        [0.35, '#a8362f'],
        [1, '#741d1a'],
      ]);
      c.fillRect(0, -80, w, 80);
      // Netz und Staub
      c.strokeStyle = 'rgba(255,236,220,.5)';
      c.lineWidth = 1.6;
      c.beginPath();
      for (let x = -60; x < w + 60; x += 17) {
        c.moveTo(x, -80);
        c.lineTo(x + 40, 0);
        c.moveTo(x + 40, -80);
        c.lineTo(x, 0);
      }
      c.stroke();
      c.fillStyle = 'rgba(255,248,240,.55)';
      for (let k = 0; k < 26; k++) {
        ellipse(c, some(k, 3) * w, -74 + some(k, 4) * 40, 5 + some(k, 5) * 12, 2 + some(k, 6) * 3);
        c.fill();
      }
    },
    inner(c, rx, ry) {
      c.fillStyle = '#8d2a26';
      ellipse(c, 0, 0, rx, ry);
      c.fill();
      c.fillStyle = '#c84f49';
      ellipse(c, 0, 0, rx * 0.86, ry * 0.92);
      c.fill();
      c.fillStyle = '#f8dccf';
      for (let k = 0; k < 15; k++) {
        const [a, r] = [k * 2.4, Math.sqrt((k + 0.5) / 15) * 0.8];
        ellipse(c, Math.cos(a) * r * rx, Math.sin(a) * r * ry, 1.6 + (k % 3) * 0.6, 2.8 + (k % 3));
        c.fill();
      }
    },
  },
  brot: {
    n: 'Brot',
    w: 286,
    edge: u => [0, 104 * (1 - Math.abs(2 * u - 1) ** 2.7) ** 0.55],
    line: '#6b3a10',
    paint(c, w) {
      c.fillStyle = linearGradient(c, 0, -104, 0, 0, [
        [0, '#e2a054'],
        [0.6, '#c57a34'],
        [1, '#9c5a20'],
      ]);
      c.fillRect(0, -110, w, 110);
      c.lineCap = 'round';
      for (const [col, size] of [
        ['#8f5019', 15],
        ['#f5d49c', 9],
      ]) {
        c.strokeStyle = col;
        c.lineWidth = size;
        c.beginPath();
        for (const x of [50, 106, 162, 218]) {
          c.moveTo(x, -52);
          c.quadraticCurveTo(x + 8, -76, x + 28, -90);
        }
        c.stroke();
      }
      c.fillStyle = 'rgba(255,250,235,.65)';
      for (let k = 0; k < 40; k++) circle(c, some(k, 8) * w, -100 + some(k, 9) * 60, 1 + some(k, 10) * 2);
    },
    inner(c, rx, ry) {
      c.fillStyle = '#a5611f';
      ellipse(c, 0, 0, rx, ry);
      c.fill();
      c.fillStyle = '#f8e6c3';
      ellipse(c, 0, 0, rx * 0.82, ry * 0.91);
      c.fill();
      c.fillStyle = '#e8cb98';
      for (let k = 0; k < 14; k++) {
        const [a, r] = [k * 2.4 + 1, Math.sqrt((k + 0.5) / 14) * 0.75];
        ellipse(c, Math.cos(a) * r * rx, Math.sin(a) * r * ry, 1.4 + (k % 3) * 0.5, 2.4 + (k % 3) * 0.9);
        c.fill();
      }
    },
  },
  melone: {
    n: 'Melone',
    w: 158,
    edge: u => [79 - capped(u, 158, 79, 79), 79 + capped(u, 158, 79, 79)],
    line: '#134d22',
    paint(c, w) {
      c.fillStyle = '#43a852';
      c.fillRect(0, -w, w, w);
      c.strokeStyle = '#1d6b33';
      c.lineWidth = 9;
      for (const q of [-1.1, -0.66, -0.22, 0.22, 0.66, 1.1]) {
        c.beginPath();
        for (let k = 0; k <= 16; k++) {
          const a = (k / 16 - 0.5) * Math.PI;
          c.lineTo(w / 2 + Math.sin(a) * w * 0.52, -w / 2 + Math.cos(a) * q * w * 0.42 + (k % 2) * 4);
        }
        c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,.28)';
      ellipse(c, w * 0.32, -w * 0.8, w * 0.17, w * 0.07, -0.5);
      c.fill();
    },
    inner(c, rx, ry) {
      for (const [col, f, g] of [
        ['#1d6b33', 1, 1],
        ['#e9f7d5', 0.88, 0.94],
        ['#f2545b', 0.76, 0.88],
      ]) {
        c.fillStyle = col;
        ellipse(c, 0, 0, rx * f, ry * g);
        c.fill();
      }
      c.fillStyle = '#2a1416';
      for (let k = 0; k < 11; k++) {
        const a = k * 0.571;
        ellipse(c, Math.cos(a) * rx * 0.45, Math.sin(a) * ry * 0.58, 1.6, 3.4, 0.2);
        c.fill();
      }
    },
  },
  lachs: {
    n: 'Lachs',
    w: 318,
    edge(u) {
      const body = 45 * Math.sin(Math.PI * clamp(u / 0.88, 0, 1) ** 0.72) ** 0.8;
      const tail = u > 0.76 ? 9 + 34 * ((u - 0.76) / 0.24) ** 1.5 : 0;
      const half = Math.max(body, tail, 1);
      return [46 - half, 46 + half];
    },
    line: '#3d4f5f',
    paint(c, w) {
      c.fillStyle = linearGradient(c, 0, -92, 0, -2, [
        [0, '#5f7d93'],
        [0.42, '#9db4c4'],
        [0.6, '#f3b3a4'],
        [1, '#f4f7fa'],
      ]);
      c.fillRect(0, -100, w, 100);
      c.strokeStyle = 'rgba(61,79,95,.28)';
      c.lineWidth = 1.6;
      c.beginPath();
      for (let x = 66; x < 236; x += 13) {
        for (let y = -78; y < -14; y += 13) {
          c.moveTo(x + 5, y);
          c.arc(x, y, 6, 0, 1.6);
        }
      }
      c.stroke();
      c.fillStyle = 'rgba(40,58,74,.55)';
      for (let k = 0; k < 16; k++) circle(c, 58 + some(k, 13) * 180, -84 + some(k, 14) * 24, 1.6 + some(k, 15) * 1.6);
      // Kiemen, Auge, Schwanzflosse
      c.strokeStyle = '#3d4f5f';
      c.lineWidth = 2.6;
      c.beginPath();
      c.arc(36, -46, 24, -1.1, 1.1);
      c.stroke();
      c.fillStyle = '#ffffff';
      circle(c, 27, -56, 7.5);
      c.fillStyle = '#16202b';
      circle(c, 26, -56, 4);
      c.lineWidth = 1.8;
      c.beginPath();
      for (let k = -3; k <= 3; k++) {
        c.moveTo(w * 0.84, -46 + k * 3);
        c.lineTo(w, -46 + k * 13);
      }
      c.stroke();
    },
    inner(c, rx, ry) {
      c.fillStyle = '#7f98aa';
      ellipse(c, 0, 0, rx, ry);
      c.fill();
      c.fillStyle = '#ff8f6b';
      ellipse(c, 0, 0, rx * 0.84, ry * 0.93);
      c.fill();
      c.strokeStyle = '#ffd5c4';
      c.lineWidth = 1.6;
      for (const f of [0.35, 0.65]) {
        ellipse(c, 0, 0, rx * f, ry * f * 1.05);
        c.stroke();
      }
    },
  },
  birne: {
    n: 'Birne',
    w: 214,
    edge(u) {
      const big = capped(clamp(u / 0.64, 0, 1), 137, 66, 68.5);
      const small = u > 0.62 ? 31 * Math.sqrt(Math.max(0, 1 - ((u - 0.79) / 0.21) ** 2)) : 0;
      const neck = u > 0.32 && u < 0.79 ? blend(66, 31, (u - 0.32) / 0.47) : 0;
      const half = Math.max(big, small, neck, 0);
      return [66 - half, 66 + half];
    },
    line: '#5f6f12',
    paint(c, w) {
      c.fillStyle = linearGradient(c, 0, -132, 0, 0, [
        [0, '#dfe968'],
        [0.5, '#c2d342'],
        [1, '#93a827'],
      ]);
      c.fillRect(0, -140, w, 140);
      c.fillStyle = 'rgba(110,96,20,.45)';
      for (let k = 0; k < 34; k++) circle(c, some(k, 21) * w, -128 + some(k, 22) * 120, 1.1 + some(k, 23) * 1.2);
      c.fillStyle = 'rgba(255,120,60,.22)';
      ellipse(c, 60, -34, 46, 26, 0.2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.4)';
      ellipse(c, 48, -106, 24, 9, -0.35);
      c.fill();
    },
    inner(c, rx, ry) {
      c.fillStyle = '#a9bc33';
      ellipse(c, 0, 0, rx, ry);
      c.fill();
      c.fillStyle = '#fbf8dc';
      ellipse(c, 0, 0, rx * 0.86, ry * 0.94);
      c.fill();
      c.fillStyle = '#e8dfae';
      ellipse(c, 0, 0, rx * 0.4, ry * 0.36);
      c.fill();
      c.fillStyle = '#4a3216';
      ellipse(c, -1.5, -ry * 0.12, 1.6, 4);
      c.fill();
      ellipse(c, 1.5, ry * 0.12, 1.6, 4);
      c.fill();
    },
  },
};

function paintHoles(c, w) {
  for (let k = 0; k < 13; k++) {
    const [x, y, r] = [12 + (k + some(k, 31)) * (w / 13), -14 - some(k, 32) * 72, 5 + some(k, 33) * 11];
    c.fillStyle = '#d99a1c';
    ellipse(c, x, y, r, r * 0.9);
    c.fill();
    c.fillStyle = '#bd8210';
    ellipse(c, x - r * 0.15, y - r * 0.2, r * 0.74, r * 0.58);
    c.fill();
  }
  c.fillStyle = '#c9762a';
  c.fillRect(0, -8, w, 8);
}

// ---------- Gewicht ----------

const STEPS = 240;
const tables = {};

// Fläche von links bis zu jeder Stelle, die ganze Sache = 1
function tableOf(key) {
  if (!tables[key]) {
    const sums = [0];
    for (let k = 0; k < STEPS; k++) {
      const [lo, hi] = WARES[key].edge((k + 0.5) / STEPS);
      sums.push(sums[k] + hi - lo);
    }
    tables[key] = sums.map(v => v / sums[STEPS]);
  }
  return tables[key];
}

// Anteil rechts vom Messer. flip = spiegelverkehrt auf dem Brett
export function shareRight(key, flip, u) {
  const at = clamp(flip ? 1 - u : u, 0, 1) * STEPS;
  const k = Math.min(STEPS - 1, Math.floor(at));
  const table = tableOf(key);
  const left = table[k] + (table[k + 1] - table[k]) * (at - k);
  return flip ? left : 1 - left;
}

export const heightAt = (key, flip, u) => WARES[key].edge(flip ? 1 - u : u)[1];

// ---------- Zeichnen ----------

// Der Teil von from bis to, 0 = links, 1 = rechts. Rechts sieht man die Schnittfläche
export function drawSlice(c, key, flip, from, to) {
  const ware = WARES[key];
  const { w } = ware;
  const edge = u => ware.edge(flip ? 1 - u : u);
  const n = Math.max(2, Math.ceil((to - from) * 60));
  const us = Array.from({ length: n + 1 }, (_, k) => from + ((to - from) * k) / n);
  const tops = us.map(u => [u * w, -edge(u)[1]]);
  const lows = us.map(u => [u * w, -edge(u)[0]]).reverse();
  const paint = () => {
    c.save();
    poly(c, [...tops, ...lows]);
    c.clip();
    if (flip) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    ware.paint(c, w);
    c.restore();
  };
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (ware.block) drawBlock(c, ware.block, tops, paint);
  else {
    paint();
    c.strokeStyle = ware.line;
    c.lineWidth = 3;
    poly(c, [...tops, ...lows]);
    c.stroke();
    if (to < 1) {
      const [lo, hi] = edge(to);
      const ry = (hi - lo) / 2;
      c.save();
      c.translate(to * w, -(lo + hi) / 2);
      const rx = Math.min(ry * 0.34, 20);
      ware.inner(c, rx, ry);
      ellipse(c, 0, 0, rx, ry);
      c.stroke();
      c.restore();
    }
  }
  if (key === 'birne') drawStem(c, w, flip, from, to);
  c.restore();
}

// Eckige Sachen: vorn, oben und die rechte Seite
function drawBlock(c, { front, top, side, line, depth = DEPTH }, tops, paint) {
  const [a, b] = [tops[0], tops[tops.length - 1]];
  const back = ([x, y]) => [x + depth, y - depth * SLANT];
  const [low, high] = [
    [a[0], 0],
    [b[0], 0],
  ];
  c.fillStyle = top;
  poly(c, [a, back(a), back(b), b]);
  c.fill();
  c.fillStyle = side;
  poly(c, [b, back(b), back(high), high]);
  c.fill();
  c.fillStyle = linearGradient(c, 0, Math.min(a[1], b[1]), 0, 0, [
    [0, front[0]],
    [1, front[1]],
  ]);
  poly(c, [a, b, high, low]);
  c.fill();
  paint();
  c.strokeStyle = line;
  c.lineWidth = 3;
  poly(c, [a, back(a), back(b), back(high), high, low]);
  c.stroke();
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(...b);
  c.lineTo(...high);
  c.moveTo(...b);
  c.lineTo(...back(b));
  c.stroke();
}

function drawStem(c, w, flip, from, to) {
  if (flip ? from > 0 : to < 1) return;
  const dir = flip ? -1 : 1;
  c.translate(flip ? 0 : w, -66);
  c.scale(dir, 1);
  c.strokeStyle = '#6b4a1c';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(-3, 0);
  c.quadraticCurveTo(12, -2, 20, -12);
  c.stroke();
}
