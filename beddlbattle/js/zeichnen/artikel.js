// Artikel auf Band und Regal (Einheit: 1 = Bandhöhe, Mitte 0/0, Grösse ca. ±0.38).
// Jeder wird einmal pro Grösse vorgezeichnet und dann als Bild verwendet.
import { randomOf } from '../kern/helfer.js';
import { U, dpr } from '../kern/leinwand.js';
import { circle, ellipse, poly, roundRect, linearGradient, radialGradient } from './formen.js';

const ITEM_TYPES = [
  'apfel',
  'milch',
  'brot',
  'kaese',
  'schoggi',
  'wasser',
  'ruebli',
  'wc',
  'kaffee',
  'banane',
  'eier',
  'joghurt',
];

let genRecent = [];

export function clearRecent() {
  genRecent = [];
}

// Produkt wählen, das nicht unter den letzten 4 war (damit nicht ständig dieselben nebeneinander stehen)
export function pickType() {
  const t = randomOf(ITEM_TYPES.filter(x => !genRecent.includes(x)));
  genRecent.push(t);
  if (genRecent.length > 4) genRecent.shift();
  return t;
}

// Eine Zeichnung je Artikel
const ITEM_PAINTERS = {
  apfel({ c, shine }) {
    c.save();
    c.scale(0.8, 0.8);
    c.translate(0, 0.03);
    c.beginPath();
    c.moveTo(0, -0.17);
    c.bezierCurveTo(0.12, -0.28, 0.32, -0.2, 0.3, 0.03);
    c.bezierCurveTo(0.29, 0.21, 0.16, 0.31, 0.06, 0.28);
    c.quadraticCurveTo(0, 0.26, -0.06, 0.28);
    c.bezierCurveTo(-0.16, 0.31, -0.29, 0.21, -0.3, 0.03);
    c.bezierCurveTo(-0.32, -0.2, -0.12, -0.28, 0, -0.17);
    c.closePath();
    c.fillStyle = radialGradient(
      c,
      -0.1,
      -0.08,
      0.02,
      0.36,
      [
        [0, '#ff7a6b'],
        [0.45, '#e0302b'],
        [1, '#8f1313'],
      ],
      0,
      0.04,
    );
    c.fill();
    c.strokeStyle = 'rgba(80,8,8,.6)';
    c.lineWidth = 0.022;
    c.stroke();
    c.fillStyle = 'rgba(120,10,10,.35)';
    ellipse(c, 0, -0.16, 0.07, 0.035);
    c.fill();
    shine(-0.15, -0.06, 0.05, 0.1, 0.45, 0.65);
    shine(-0.08, -0.15, 0.025, 0.018, 0, 0.8);
    c.strokeStyle = '#4e3217';
    c.lineWidth = 0.04;
    c.beginPath();
    c.moveTo(0, -0.15);
    c.quadraticCurveTo(-0.01, -0.27, 0.04, -0.33);
    c.stroke();
    c.beginPath();
    c.moveTo(0.03, -0.25);
    c.quadraticCurveTo(0.12, -0.39, 0.25, -0.31);
    c.quadraticCurveTo(0.14, -0.2, 0.03, -0.25);
    c.closePath();
    c.fillStyle = linearGradient(c, 0.03, -0.25, 0.25, -0.31, [
      [0, '#2e8b3a'],
      [1, '#7bd36a'],
    ]);
    c.fill();
    c.strokeStyle = 'rgba(20,80,30,.7)';
    c.lineWidth = 0.012;
    c.beginPath();
    c.moveTo(0.05, -0.25);
    c.quadraticCurveTo(0.14, -0.29, 0.22, -0.3);
    c.stroke();
    c.restore();
  },

  milch({ c }) {
    // Tetrapack: Front, Seite, Giebel
    c.fillStyle = '#c9d2df';
    poly(c, [
      [0.12, -0.13],
      [0.2, -0.18],
      [0.2, 0.24],
      [0.12, 0.3],
    ]);
    c.fill();
    c.fillStyle = '#e3e9f1';
    poly(c, [
      [-0.17, -0.13],
      [-0.03, -0.29],
      [0.05, -0.34],
      [0.2, -0.18],
      [0.12, -0.13],
    ]);
    c.fill();
    c.fillStyle = linearGradient(c, -0.17, 0, 0.12, 0, [
      [0, '#ffffff'],
      [1, '#e8edf4'],
    ]);
    c.fillRect(-0.17, -0.13, 0.29, 0.43);
    c.fillStyle = linearGradient(c, 0, 0.08, 0, 0.3, [
      [0, '#4f97ff'],
      [1, '#1f5fd1'],
    ]);
    c.fillRect(-0.17, 0.08, 0.29, 0.22);
    c.fillStyle = '#2a6fe0';
    poly(c, [
      [0.12, 0.08],
      [0.2, 0.03],
      [0.2, 0.24],
      [0.12, 0.3],
    ]);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(-0.17, 0.1);
    c.quadraticCurveTo(-0.09, 0.05, -0.02, 0.1);
    c.quadraticCurveTo(0.05, 0.15, 0.12, 0.1);
    c.lineTo(0.12, 0.08);
    c.lineTo(-0.17, 0.08);
    c.closePath();
    c.fill();
    c.fillStyle = '#1f5fd1';
    c.beginPath();
    c.moveTo(-0.025, -0.07);
    c.quadraticCurveTo(0.035, 0.01, -0.025, 0.03);
    c.quadraticCurveTo(-0.085, 0.01, -0.025, -0.07);
    c.fill();
    c.fillStyle = '#aab4c3';
    poly(c, [
      [-0.05, -0.31],
      [0.03, -0.36],
      [0.07, -0.33],
      [-0.01, -0.28],
    ]);
    c.fill();
    c.strokeStyle = '#7d889a';
    c.lineWidth = 0.02;
    poly(c, [
      [-0.17, -0.13],
      [-0.03, -0.29],
      [0.05, -0.34],
      [0.2, -0.18],
      [0.2, 0.24],
      [0.12, 0.3],
      [-0.17, 0.3],
    ]);
    c.stroke();
    c.beginPath();
    c.moveTo(0.12, -0.13);
    c.lineTo(0.12, 0.3);
    c.moveTo(-0.17, -0.13);
    c.lineTo(0.12, -0.13);
    c.lineTo(0.2, -0.18);
    c.stroke();
  },

  brot({ c, shine }) {
    // Gipfeli
    c.fillStyle = 'rgba(90,45,10,.3)';
    ellipse(c, 0, 0.1, 0.32, 0.12);
    c.fill();
    const seg = [
      [-0.25, 0.1, 0.07, 0.09, -0.9],
      [-0.15, 0.01, 0.09, 0.12, -0.5],
      [0, -0.03, 0.11, 0.15, 0],
      [0.15, 0.01, 0.09, 0.12, 0.5],
      [0.25, 0.1, 0.07, 0.09, 0.9],
    ];
    [0, 4, 1, 3, 2].forEach(k => {
      const [x, y, rx, ry, a] = seg[k];
      c.fillStyle = radialGradient(c, x - 0.02, y - 0.05, 0.01, ry * 1.2, [
        [0, '#ffd99a'],
        [0.5, '#e09a3e'],
        [1, '#a35f1c'],
      ]);
      ellipse(c, x, y, rx, ry, a);
      c.fill();
      c.strokeStyle = 'rgba(110,55,10,.6)';
      c.lineWidth = 0.016;
      c.stroke();
      c.strokeStyle = 'rgba(255,230,180,.5)';
      c.lineWidth = 0.012;
      c.beginPath();
      c.ellipse(x, y, rx * 0.6, ry * 0.75, a, Math.PI * 1.1, Math.PI * 1.6);
      c.stroke();
    });
    shine(-0.02, -0.1, 0.04, 0.02, 0, 0.5);
  },

  kaese({ c }) {
    // Käsestück mit Löchern
    const top = [
      [-0.29, 0.04],
      [0.29, 0.04],
      [0.25, -0.22],
    ];
    c.fillStyle = linearGradient(c, 0, 0.04, 0, 0.22, [
      [0, '#f3c22e'],
      [1, '#d9a20c'],
    ]);
    poly(c, [
      [-0.29, 0.04],
      [0.29, 0.04],
      [0.29, 0.22],
      [-0.29, 0.22],
    ]);
    c.fill();
    c.fillStyle = linearGradient(c, -0.29, 0.04, 0.25, -0.22, [
      [0, '#ffe27a'],
      [1, '#ffd23f'],
    ]);
    poly(c, top);
    c.fill();
    c.fillStyle = '#c98a00';
    [
      [0.12, -0.04, 0.05, 0.03],
      [0.2, -0.14, 0.03, 0.02],
      [-0.05, 0.0, 0.035, 0.02],
    ].forEach(([x, y, rx, ry]) => {
      ellipse(c, x, y, rx, ry);
      c.fill();
    });
    c.fillStyle = '#b77c00';
    [
      [-0.18, 0.13, 0.045],
      [0.02, 0.16, 0.035],
      [0.2, 0.11, 0.04],
    ].forEach(([x, y, r]) => {
      ellipse(c, x, y, r, r * 0.85);
      c.fill();
    });
    c.fillStyle = 'rgba(255,255,255,.35)';
    [
      [-0.18, 0.11, 0.02],
      [0.2, 0.09, 0.018],
    ].forEach(([x, y, r]) => {
      ellipse(c, x, y, r, r * 0.5);
      c.fill();
    });
    c.strokeStyle = '#b07a00';
    c.lineWidth = 0.02;
    poly(c, [
      [-0.29, 0.04],
      [0.25, -0.22],
      [0.29, 0.04],
      [0.29, 0.22],
      [-0.29, 0.22],
    ]);
    c.stroke();
    c.beginPath();
    c.moveTo(-0.29, 0.04);
    c.lineTo(0.29, 0.04);
    c.stroke();
  },

  schoggi({ c }) {
    // Schoggitafel, halb ausgepackt
    c.fillStyle = 'rgba(0,0,0,.2)';
    c.fillRect(-0.27, -0.15, 0.57, 0.34);
    c.fillStyle = '#3b1f10';
    c.fillRect(-0.3, -0.18, 0.32, 0.34);
    for (let r = 0; r < 2; r++) {
      for (let q = 0; q < 3; q++) {
        const x = -0.29 + q * 0.1;
        const y = -0.17 + r * 0.165;
        c.fillStyle = linearGradient(c, x, y, x + 0.09, y + 0.15, [
          [0, '#8a5634'],
          [1, '#5a3019'],
        ]);
        c.fillRect(x + 0.008, y + 0.008, 0.084, 0.148);
        c.fillStyle = 'rgba(255,220,190,.25)';
        c.fillRect(x + 0.008, y + 0.008, 0.084, 0.02);
        c.fillRect(x + 0.008, y + 0.008, 0.016, 0.148);
      }
    }
    c.fillStyle = '#cfd6df';
    c.beginPath();
    c.moveTo(0.0, -0.18);
    for (let k = 0; k <= 6; k++) c.lineTo(k % 2 ? -0.025 : 0.0, -0.18 + k * 0.0567);
    c.lineTo(0.04, 0.16);
    c.lineTo(0.04, -0.18);
    c.closePath();
    c.fill();
    c.fillStyle = linearGradient(c, 0, -0.19, 0, 0.17, [
      [0, '#f04a52'],
      [1, '#b81d2a'],
    ]);
    c.fillRect(0.03, -0.19, 0.28, 0.36);
    c.fillStyle = 'rgba(255,255,255,.25)';
    c.fillRect(0.03, -0.19, 0.28, 0.05);
    c.fillStyle = '#7a5230';
    poly(c, [
      [0.05, 0.09],
      [0.13, -0.06],
      [0.17, -0.01],
      [0.21, -0.1],
      [0.29, 0.09],
    ]);
    c.fill();
    c.fillStyle = '#fff';
    poly(c, [
      [0.13, -0.06],
      [0.155, -0.02],
      [0.14, -0.01],
      [0.17, -0.01],
    ]);
    c.fill();
    poly(c, [
      [0.21, -0.1],
      [0.24, -0.03],
      [0.22, -0.04],
      [0.19, -0.04],
    ]);
    c.fill();
    c.fillStyle = '#f2c94c';
    c.fillRect(0.03, 0.1, 0.28, 0.035);
    c.strokeStyle = 'rgba(60,10,10,.5)';
    c.lineWidth = 0.015;
    c.strokeRect(0.03, -0.19, 0.28, 0.36);
  },

  wasser({ c, shine }) {
    // PET-Flasche
    c.beginPath();
    c.moveTo(-0.06, -0.24);
    c.lineTo(0.06, -0.24);
    c.quadraticCurveTo(0.07, -0.16, 0.13, -0.12);
    c.lineTo(0.13, 0.25);
    c.quadraticCurveTo(0.13, 0.3, 0.08, 0.3);
    c.lineTo(-0.08, 0.3);
    c.quadraticCurveTo(-0.13, 0.3, -0.13, 0.25);
    c.lineTo(-0.13, -0.12);
    c.quadraticCurveTo(-0.07, -0.16, -0.06, -0.24);
    c.closePath();
    c.fillStyle = linearGradient(c, -0.13, 0, 0.13, 0, [
      [0, '#7cc6e6'],
      [0.35, '#d9f2fb'],
      [0.6, '#a9def2'],
      [1, '#5fb2d8'],
    ]);
    c.fill();
    c.strokeStyle = '#2b86b0';
    c.lineWidth = 0.018;
    c.stroke();
    c.strokeStyle = 'rgba(43,134,176,.35)';
    c.lineWidth = 0.012;
    c.beginPath();
    c.moveTo(-0.13, -0.06);
    c.lineTo(0.13, -0.06);
    c.moveTo(-0.13, 0.2);
    c.lineTo(0.13, 0.2);
    c.stroke();
    c.fillStyle = linearGradient(c, 0, -0.01, 0, 0.15, [
      [0, '#2563eb'],
      [1, '#1e40af'],
    ]);
    c.fillRect(-0.13, -0.01, 0.26, 0.16);
    c.strokeStyle = '#bfe8ff';
    c.lineWidth = 0.022;
    c.beginPath();
    c.moveTo(-0.11, 0.08);
    c.quadraticCurveTo(-0.06, 0.03, 0, 0.08);
    c.quadraticCurveTo(0.06, 0.13, 0.11, 0.08);
    c.stroke();
    c.fillStyle = linearGradient(c, -0.07, 0, 0.07, 0, [
      [0, '#1d4ed8'],
      [0.5, '#60a5fa'],
      [1, '#1d4ed8'],
    ]);
    roundRect(c, -0.07, -0.34, 0.14, 0.1, 0.02);
    c.fill();
    c.strokeStyle = 'rgba(15,40,120,.6)';
    c.lineWidth = 0.01;
    c.beginPath();
    for (let x = -0.05; x < 0.06; x += 0.025) {
      c.moveTo(x, -0.33);
      c.lineTo(x, -0.25);
    }
    c.stroke();
    shine(-0.08, -0.08, 0.018, 0.05, 0, 0.7);
    shine(-0.085, 0.22, 0.015, 0.03, 0, 0.6);
  },

  ruebli({ c, shine }) {
    c.beginPath();
    c.moveTo(-0.12, -0.15);
    c.quadraticCurveTo(0, -0.2, 0.12, -0.15);
    c.quadraticCurveTo(0.1, 0.12, 0.01, 0.33);
    c.quadraticCurveTo(-0.01, 0.34, -0.02, 0.32);
    c.quadraticCurveTo(-0.1, 0.12, -0.12, -0.15);
    c.closePath();
    c.fillStyle = linearGradient(c, -0.12, 0, 0.12, 0, [
      [0, '#ffa53a'],
      [0.5, '#f77f00'],
      [1, '#c75a00'],
    ]);
    c.fill();
    c.strokeStyle = 'rgba(140,60,0,.6)';
    c.lineWidth = 0.016;
    c.stroke();
    c.strokeStyle = 'rgba(150,70,0,.55)';
    c.lineWidth = 0.014;
    [
      [-0.07, -0.06, 0.05],
      [0.03, 0.02, 0.06],
      [-0.05, 0.1, 0.045],
      [0.02, 0.18, 0.04],
      [-0.03, 0.25, 0.03],
    ].forEach(([x, y, w]) => {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w, y + 0.01);
      c.stroke();
    });
    shine(-0.06, -0.06, 0.018, 0.07, 0, 0.4);
    [
      [-0.11, -0.3],
      [0, -0.34],
      [0.11, -0.3],
    ].forEach(([x, y]) => {
      c.fillStyle = linearGradient(c, 0, -0.15, x, y, [
        [0, '#237a2c'],
        [1, '#5cc04f'],
      ]);
      c.beginPath();
      c.moveTo(0, -0.16);
      c.quadraticCurveTo(x - 0.05, (y - 0.16) / 2, x, y);
      c.quadraticCurveTo(x + 0.05, (y - 0.16) / 2, 0, -0.16);
      c.fill();
    });
  },

  wc({ c, shine }) {
    // WC-Rolle von oben
    c.fillStyle = '#e9edf3';
    c.beginPath();
    c.moveTo(0.18, -0.08);
    c.lineTo(0.33, -0.06);
    c.lineTo(0.33, 0.12);
    c.lineTo(0.22, 0.13);
    c.closePath();
    c.fill();
    c.strokeStyle = '#b4bcc8';
    c.lineWidth = 0.012;
    c.setLineDash([0.02, 0.02]);
    c.beginPath();
    c.moveTo(0.33, -0.06);
    c.lineTo(0.33, 0.12);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = radialGradient(c, 0, 0, 0.08, 0.28, [
      [0, '#ffffff'],
      [0.75, '#f3f5f9'],
      [1, '#cfd6e0'],
    ]);
    c.beginPath();
    c.arc(0, 0, 0.27, 0, 7);
    c.fill();
    c.strokeStyle = '#a9b2bf';
    c.lineWidth = 0.016;
    c.stroke();
    c.strokeStyle = 'rgba(160,170,185,.45)';
    c.lineWidth = 0.008;
    [0.15, 0.19, 0.23].forEach(r => {
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.stroke();
    });
    c.fillStyle = radialGradient(c, 0, 0, 0.04, 0.1, [
      [0, '#a07a4c'],
      [1, '#d1b089'],
    ]);
    c.beginPath();
    c.arc(0, 0, 0.1, 0, 7);
    c.fill();
    c.fillStyle = '#4a3520';
    c.beginPath();
    c.arc(0, 0, 0.075, 0, 7);
    c.fill();
    c.fillStyle = '#2a1c10';
    c.beginPath();
    c.arc(0.01, 0.01, 0.05, 0, 7);
    c.fill();
    shine(-0.13, -0.15, 0.07, 0.03, -0.7, 0.7);
  },

  kaffee({ c, shine }) {
    // Kaffeepackung (Vakuum-Ziegel) mit Bohne
    c.fillStyle = 'rgba(0,0,0,.25)';
    roundRect(c, -0.16, -0.25, 0.36, 0.55, 0.03);
    c.fill();
    c.fillStyle = linearGradient(c, -0.18, 0, 0.18, 0, [
      [0, '#3a2418'],
      [0.35, '#6b4430'],
      [1, '#2b1a10'],
    ]);
    roundRect(c, -0.18, -0.28, 0.36, 0.55, 0.03);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.12)';
    [
      [-0.16, -0.2],
      [0.05, -0.12],
      [-0.1, 0.12],
      [0.08, 0.2],
    ].forEach(([x, y]) => {
      c.fillRect(x, y, 0.08, 0.012);
    });
    c.fillStyle = linearGradient(c, 0, -0.08, 0, 0.14, [
      [0, '#e9c27a'],
      [1, '#c99a4b'],
    ]);
    c.fillRect(-0.18, -0.08, 0.36, 0.2);
    c.save();
    c.translate(0, 0.02);
    c.rotate(-0.5);
    c.fillStyle = linearGradient(c, -0.07, 0, 0.07, 0, [
      [0, '#7a4a26'],
      [1, '#3e2212'],
    ]);
    ellipse(c, 0, 0, 0.065, 0.085);
    c.fill();
    c.strokeStyle = '#e9c27a';
    c.lineWidth = 0.016;
    c.beginPath();
    c.moveTo(0, -0.07);
    c.quadraticCurveTo(0.025, 0, 0, 0.07);
    c.stroke();
    c.restore();
    c.fillStyle = '#8a5a36';
    c.fillRect(-0.18, -0.28, 0.36, 0.04);
    c.strokeStyle = '#1e120a';
    c.lineWidth = 0.016;
    roundRect(c, -0.18, -0.28, 0.36, 0.55, 0.03);
    c.stroke();
    shine(-0.12, -0.18, 0.015, 0.06, 0, 0.35);
  },

  // Karton: steht nie von selber auf dem Band, den schickt im BeddlBattle das Gegenüber
  karton({ c }) {
    c.fillStyle = '#c99359';
    roundRect(c, -0.3, -0.24, 0.6, 0.52, 0.03);
    c.fill();
    c.fillStyle = '#dcab74';
    roundRect(c, -0.33, -0.3, 0.66, 0.15, 0.03);
    c.fill();
    c.fillStyle = 'rgba(255,238,196,.9)';
    c.fillRect(-0.06, -0.3, 0.12, 0.58);
    c.strokeStyle = '#83562a';
    c.lineWidth = 0.028;
    roundRect(c, -0.3, -0.16, 0.6, 0.44, 0.03);
    c.stroke();
    roundRect(c, -0.33, -0.3, 0.66, 0.15, 0.03);
    c.stroke();
    // Pfeile nach oben
    c.lineWidth = 0.032;
    c.beginPath();
    for (const x of [-0.19, 0.18]) {
      c.moveTo(x, 0.18);
      c.lineTo(x, 0.0);
      c.moveTo(x - 0.05, 0.05);
      c.lineTo(x, 0);
      c.lineTo(x + 0.05, 0.05);
    }
    c.stroke();
  },
  banane({ c, shine }) {
    // Banane
    c.beginPath();
    c.moveTo(-0.3, -0.12);
    c.quadraticCurveTo(-0.12, 0.26, 0.28, 0.05);
    c.quadraticCurveTo(0.31, 0.0, 0.27, -0.02);
    c.quadraticCurveTo(-0.06, 0.05, -0.23, -0.18);
    c.closePath();
    c.fillStyle = linearGradient(c, 0, -0.1, 0, 0.2, [
      [0, '#fff07a'],
      [0.5, '#ffd60a'],
      [1, '#d9a400'],
    ]);
    c.fill();
    c.strokeStyle = '#a87d00';
    c.lineWidth = 0.018;
    c.stroke();
    c.strokeStyle = 'rgba(168,125,0,.5)';
    c.lineWidth = 0.012;
    c.beginPath();
    c.moveTo(-0.25, -0.12);
    c.quadraticCurveTo(-0.06, 0.16, 0.26, 0.02);
    c.stroke();
    c.fillStyle = '#5a3d10';
    c.beginPath();
    c.moveTo(-0.31, -0.13);
    c.lineTo(-0.25, -0.19);
    c.lineTo(-0.22, -0.15);
    c.lineTo(-0.27, -0.1);
    c.closePath();
    c.fill();
    c.fillStyle = '#3a2a10';
    circle(c, 0.285, 0.015, 0.018);
    c.fillStyle = 'rgba(120,85,10,.5)';
    [
      [-0.08, 0.08],
      [0.05, 0.1],
      [0.15, 0.06],
    ].forEach(([x, y]) => circle(c, x, y, 0.012));
    shine(-0.1, 0.02, 0.06, 0.012, 0.5, 0.5);
  },

  eier({ c, shine }) {
    // Eierschachtel (zu), 2x3 Mulden
    c.fillStyle = 'rgba(0,0,0,.22)';
    roundRect(c, -0.3, -0.16, 0.62, 0.38, 0.05);
    c.fill();
    c.fillStyle = linearGradient(c, 0, -0.19, 0, 0.19, [
      [0, '#d9c7a6'],
      [1, '#b59c74'],
    ]);
    roundRect(c, -0.32, -0.19, 0.62, 0.38, 0.05);
    c.fill();
    c.strokeStyle = '#8f7752';
    c.lineWidth = 0.016;
    roundRect(c, -0.32, -0.19, 0.62, 0.38, 0.05);
    c.stroke();
    for (let r = 0; r < 2; r++) {
      for (let q = 0; q < 3; q++) {
        const x = -0.21 + q * 0.2;
        const y = -0.08 + r * 0.17;
        c.fillStyle = 'rgba(90,70,40,.3)';
        ellipse(c, x + 0.012, y + 0.018, 0.08, 0.07);
        c.fill();
        c.fillStyle = radialGradient(c, x - 0.03, y - 0.035, 0.005, 0.09, [
          [0, '#eadcc2'],
          [0.6, '#cdb790'],
          [1, '#a88e66'],
        ]);
        ellipse(c, x, y, 0.075, 0.065);
        c.fill();
        c.strokeStyle = 'rgba(120,98,66,.5)';
        c.lineWidth = 0.01;
        c.stroke();
        shine(x - 0.03, y - 0.03, 0.02, 0.011, -0.5, 0.35);
      }
    }
    c.strokeStyle = 'rgba(120,98,66,.55)';
    c.lineWidth = 0.012;
    c.beginPath();
    c.moveTo(-0.31, 0.005);
    c.lineTo(0.29, 0.005);
    c.stroke();
  },

  joghurt({ c }) {
    // Joghurtbecher von oben mit Deckel
    c.fillStyle = 'rgba(0,0,0,.22)';
    circle(c, 0.02, 0.03, 0.25);
    c.fillStyle = linearGradient(c, -0.25, 0, 0.25, 0, [
      [0, '#e7ebf2'],
      [0.5, '#ffffff'],
      [1, '#d3d9e3'],
    ]);
    circle(c, 0, 0, 0.25);
    c.strokeStyle = '#a7b0bd';
    c.lineWidth = 0.016;
    c.beginPath();
    c.arc(0, 0, 0.25, 0, 7);
    c.stroke();
    c.fillStyle = linearGradient(c, -0.2, -0.2, 0.2, 0.2, [
      [0, '#ff9ec1'],
      [1, '#e0457b'],
    ]);
    circle(c, 0, 0, 0.2);
    c.fillStyle = '#fff';
    ellipse(c, 0, 0.0, 0.13, 0.06);
    c.fill();
    c.fillStyle = '#e0457b';
    circle(c, -0.06, 0, 0.03);
    circle(c, 0.0, 0, 0.03);
    circle(c, 0.06, 0, 0.03);
    c.fillStyle = '#2f9e44';
    ellipse(c, -0.07, -0.12, 0.04, 0.02, -0.5);
    c.fill();
    ellipse(c, -0.02, -0.135, 0.035, 0.018, 0.4);
    c.fill();
    c.fillStyle = '#d6336c';
    circle(c, 0.06, -0.12, 0.04);
    c.fillStyle = 'rgba(255,255,255,.6)';
    circle(c, 0.05, -0.13, 0.012);
    c.fillStyle = 'rgba(255,255,255,.45)';
    c.beginPath();
    c.arc(0, 0, 0.2, Math.PI * 1.05, Math.PI * 1.45);
    c.arc(0, 0, 0.16, Math.PI * 1.45, Math.PI * 1.05, true);
    c.fill();
    c.fillStyle = '#d3d9e3';
    c.beginPath();
    c.moveTo(0.17, 0.15);
    c.lineTo(0.27, 0.2);
    c.lineTo(0.22, 0.25);
    c.closePath();
    c.fill();
  },
};

export function paintItem(c, type) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const shine = (x, y, rx, ry, a, al = 0.6) => {
    c.fillStyle = `rgba(255,255,255,${al})`;
    ellipse(c, x, y, rx, ry, a);
    c.fill();
  };
  ITEM_PAINTERS[type]?.({ c, shine });
}

const itemSprites = {};
let itemSpriteSize = 0;

export function drawItem(c, t) {
  const n = Math.max(16, Math.round(U * dpr * 1.2 * 0.8));
  if (n !== itemSpriteSize) {
    for (const k in itemSprites) delete itemSprites[k];
    itemSpriteSize = n;
  }
  let sp = itemSprites[t];
  if (!sp) {
    sp = document.createElement('canvas');
    sp.width = sp.height = n;
    const g = sp.getContext('2d');
    g.scale(n / 0.8, n / 0.8);
    g.translate(0.4, 0.4);
    paintItem(g, t);
    itemSprites[t] = sp;
  }
  c.drawImage(sp, -0.4, -0.4, 0.8, 0.8);
}

// Warentrenner: sichere Landestelle, beschriftet mit "BM". Einmal pro Grösse als Bild vorgezeichnet (Schrift in Pixeln, damit sie scharf ist).
const dividerSprites = {};

export function drawDivider(c, w) {
  const k = Math.max(20, Math.round(U * dpr));
  const key = k + '|' + w + '|' + (document.fonts ? document.fonts.status : '');
  let sp = dividerSprites[key];
  if (!sp) {
    for (const x in dividerSprites) if (!x.startsWith(k + '|' + w + '|')) delete dividerSprites[x];
    sp = document.createElement('canvas');
    sp.width = Math.ceil((w + 0.2) * k);
    sp.height = Math.ceil(0.5 * k);
    const g = sp.getContext('2d');
    g.scale(k, k);
    g.translate(0.05, 0.25);
    g.fillStyle = 'rgba(0,0,0,.28)';
    roundRect(g, 0.04, -0.12, w, 0.3, 0.08);
    g.fill();
    g.fillStyle = linearGradient(g, 0, -0.17, 0, 0.13, [
      [0, '#e4e8ef'],
      [0.45, '#b3bcc9'],
      [1, '#7f8a9b'],
    ]);
    roundRect(g, 0, -0.17, w, 0.3, 0.08);
    g.fill();
    g.strokeStyle = '#6b7687';
    g.lineWidth = 0.018;
    roundRect(g, 0, -0.17, w, 0.3, 0.08);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)';
    roundRect(g, 0.05, -0.155, w - 0.1, 0.04, 0.02);
    g.fill();
    g.fillStyle = linearGradient(g, 0, -0.12, 0, 0.08, [
      [0, '#ffa53a'],
      [1, '#e8730a'],
    ]);
    roundRect(g, w / 2 - 0.21, -0.12, 0.42, 0.2, 0.04);
    g.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${Math.round(0.17 * k)}px "Baloo 2",system-ui,sans-serif`;
    g.fillText('BM', (0.05 + w / 2) * k, (0.25 - 0.015) * k);
    dividerSprites[key] = sp;
  }
  c.drawImage(sp, -0.05, -0.25, w + 0.2, 0.5);
}
