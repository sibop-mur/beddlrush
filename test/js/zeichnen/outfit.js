// Kleider, Schmuck, Gesicht und Haut aus dem Shop
import { clamp } from '../kern/helfer.js';
import { circle, ellipse, poly, roundRect, linearGradient, radialGradient, drawTextOn } from './formen.js';

// Wo sitzt was? (x, y) = Mitte des Ausschnitts unter dem Kinn, w = halbe Breite des Körpers, h = Höhe bis zu den Füssen,
// n = halbe Breite am Hals, ear = halbe Breite auf Höhe des Gesichts, fy = Höhe der Augen, clip = Kreis, in dem die Kleider bleiben
export const BODY = {
  nuss: { x: 0, y: 0.06, w: 0.74, h: 1.05, n: 0.52, ear: 0.6, fy: -0.42 },
  mand: { x: 0, y: 0.45, w: 0.92, h: 0.55, n: 0.88, ear: 0.97, fy: 0 },
  baum: { x: 0, y: 0.42, w: 0.92, h: 0.58, n: 0.9, ear: 0.97, fy: -0.05 },
  zitr: { x: 0, y: 0.42, w: 0.85, h: 0.44, n: 0.86, ear: 0.96, fy: 0.02 },
  rueb: { x: 0, y: 0.1, w: 0.58, h: 1, n: 0.52, ear: 0.6, fy: -0.32 },
  chri: { x: -0.28, y: 0.5, w: 0.68, h: 0.4, n: 0.68, ear: 0.78, fy: 0.12, clip: [-0.28, 0.1, 0.81] },
  brok: { x: 0, y: 0.72, w: 0.45, h: 0.34, n: 0.42, ear: 0.46, fy: 0.38 },
  avo: { x: 0, y: 0.08, w: 0.84, h: 1, n: 0.72, ear: 0.58, fy: -0.32 },
  zett: { x: 0, y: 0.1, w: 0.68, h: 0.88, n: 0.68, ear: 0.68, fy: -0.32 },
  gipf: { x: 0, y: 0.28, w: 0.78, h: 0.36, n: 0.8, ear: 0.92, fy: -0.14 },
  fond: { x: 0, y: 0.66, w: 0.72, h: 0.32, n: 0.78, ear: 0.92, fy: 0.28 },
  chil: { x: 0, y: 0.2, w: 0.56, h: 0.85, n: 0.52, ear: 0.6, fy: -0.18 },
  eili: { x: 0, y: 0.42, w: 0.82, h: 0.58, n: 0.82, ear: 0.84, fy: -0.02 },
};

const lines = (c, col, w, ...paths) => {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  for (const [a, ...rest] of paths) {
    c.moveTo(...a);
    rest.forEach(p => c.lineTo(...p));
  }
  c.stroke();
};

// Ausschnitt als Bogen: Höhe an der Stelle x
const sag = b => Math.min(0.2, b.h * 0.3);
const neckY = (b, x) => b.y + sag(b) * (1 - ((x - b.x) / b.n) ** 2) - 0.06;

// alles unterhalb des Ausschnitts färben; der Rest wird am Körper abgeschnitten
function shirt(c, b, col) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(b.x - 2, b.y - 0.4);
  for (let k = -10; k <= 10; k++) c.lineTo(b.x + (k / 10) * b.n * 1.05, neckY(b, b.x + (k / 10) * b.n * 1.05));
  c.lineTo(b.x + 2, b.y - 0.4);
  c.lineTo(b.x + 2, b.y + 2);
  c.lineTo(b.x - 2, b.y + 2);
  c.closePath();
  c.fill();
}

// Band entlang des Ausschnitts
function neckBand(c, b, col, width, dy = 0) {
  c.strokeStyle = col;
  c.lineWidth = width;
  c.beginPath();
  for (let k = -10; k <= 10; k++) {
    const x = b.x + (k / 10) * b.n * 0.97;
    c.lineTo(x, neckY(b, x) + dy);
  }
  c.stroke();
}

function bow(c, x, y, s, col, knot) {
  c.fillStyle = col;
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + d * 0.2 * s, y - 0.32 * s, x + d * 0.42 * s, y - 0.2 * s);
    c.quadraticCurveTo(x + d * 0.34 * s, y, x + d * 0.42 * s, y + 0.2 * s);
    c.quadraticCurveTo(x + d * 0.2 * s, y + 0.32 * s, x, y);
    c.fill();
  }
  c.fillStyle = knot;
  roundRect(c, x - 0.09 * s, y - 0.12 * s, 0.18 * s, 0.24 * s, 0.06 * s);
  c.fill();
}

// on = auf den Körper gemalt, back = hinter der Figur, over = liegt obendrauf
export const WEAR = {
  schal: {
    over(c, b) {
      const y = neckY(b, b.x) + 0.02;
      c.fillStyle = '#b3202f';
      poly(c, [
        [b.x + 0.12, y],
        [b.x + 0.38, y - 0.02],
        [b.x + 0.46, y + 0.5],
        [b.x + 0.18, y + 0.54],
      ]);
      c.fill();
      lines(c, '#fff', 0.06, [
        [b.x + 0.17, y + 0.3],
        [b.x + 0.42, y + 0.27],
      ]);
      lines(
        c,
        '#b3202f',
        0.035,
        ...[0.2, 0.27, 0.34, 0.41].map(d => [
          [b.x + d, y + 0.5],
          [b.x + d + 0.01, y + 0.62],
        ]),
      );
      neckBand(c, b, '#d62839', 0.22);
      c.save();
      c.setLineDash([0.07, 0.24]);
      c.lineCap = 'butt';
      neckBand(c, b, '#ffffff', 0.22);
      c.restore();
    },
  },

  fliege: { over: (c, b) => bow(c, b.x, neckY(b, b.x) + 0.05, 1, '#e63946', '#a81c28') },

  // blaues Hemd mit kleinen Edelweiss, nur in der Kiste
  edelweiss: {
    on(c, b) {
      shirt(c, b, '#7fb2e5');
      for (let k = -4; k <= 4; k++) {
        lines(c, 'rgba(255,255,255,.4)', 0.025, [
          [b.x + k * 0.22 + 0.11, b.y - 0.3],
          [b.x + k * 0.22 + 0.11, b.y + 1.4],
        ]);
        for (let r = 0; r < 5; r++) {
          const x = b.x + k * 0.22;
          const y = b.y + 0.14 + r * 0.24 + (k & 1 ? 0.12 : 0);
          c.fillStyle = '#ffffff';
          for (let q = 0; q < 6; q++) {
            ellipse(c, x + Math.cos(q * 1.047) * 0.048, y + Math.sin(q * 1.047) * 0.048, 0.038, 0.018, q * 1.047);
            c.fill();
          }
          c.fillStyle = '#e63946';
          circle(c, x, y, 0.024);
        }
      }
      neckBand(c, b, '#ffffff', 0.09);
      lines(c, '#2f5f96', 0.03, [
        [b.x, neckY(b, b.x) + 0.04],
        [b.x, b.y + 1.4],
      ]);
      c.fillStyle = '#ffffff';
      for (let r = 0; r < 4; r++) circle(c, b.x, neckY(b, b.x) + 0.12 + r * 0.22, 0.03);
    },
  },

  schuerze: {
    on(c, b) {
      const w = b.w * 0.62;
      const top = neckY(b, b.x) + 0.04;
      lines(
        c,
        '#c45f00',
        0.08,
        [
          [b.x - w, top],
          [b.x - b.n, top - 0.35],
        ],
        [
          [b.x + w, top],
          [b.x + b.n, top - 0.35],
        ],
      );
      lines(c, '#c45f00', 0.07, [
        [b.x - 2, top + b.h * 0.42],
        [b.x + 2, top + b.h * 0.42],
      ]);
      c.fillStyle = '#ff8c1a';
      roundRect(c, b.x - w, top, 2 * w, b.h + 0.3, 0.08);
      c.fill();
      c.fillStyle = '#fff';
      roundRect(c, b.x - 0.2, top + 0.07, 0.4, 0.2, 0.05);
      c.fill();
      c.save();
      c.translate(b.x, top + 0.18);
      c.scale(0.01, 0.01);
      drawTextOn(c, 'BR', 0, 0, 17, '#14213d');
      c.restore();
      if (b.h > 0.8) {
        c.strokeStyle = '#c45f00';
        c.lineWidth = 0.04;
        roundRect(c, b.x - w * 0.6, top + 0.44, w * 1.2, 0.3, 0.06);
        c.stroke();
      }
    },
  },

  hawaii: {
    on(c, b) {
      shirt(c, b, '#12a5a0');
      const cols = ['#ffd23f', '#ff6b9d', '#ffffff'];
      for (let k = 0; k < 14; k++) {
        const x = b.x + (((k * 37) % 20) / 10 - 0.95) * b.w;
        const y = b.y + 0.12 + ((k * 23) % 14) * 0.075;
        c.fillStyle = cols[k % 3];
        for (let p = 0; p < 5; p++) circle(c, x + Math.cos(p * 1.257) * 0.06, y + Math.sin(p * 1.257) * 0.06, 0.045);
        c.fillStyle = '#e85d04';
        circle(c, x, y, 0.03);
      }
      lines(c, '#0b7d79', 0.04, [
        [b.x, b.y],
        [b.x, b.y + 2],
      ]);
      neckBand(c, b, '#0b7d79', 0.09);
    },
  },

  trainer: {
    on(c, b) {
      shirt(c, b, '#1d4ed8');
      for (const d of [-1, 1]) {
        for (const k of [0.62, 0.76, 0.9]) {
          const x = b.x + d * k * b.w;
          const top = neckY(b, clamp(x, b.x - b.n, b.x + b.n));
          lines(c, '#ffffff', 0.05, [
            [x, top],
            [x, b.y + 2],
          ]);
        }
      }
      lines(c, '#ffffff', 0.06, [
        [b.x, neckY(b, b.x)],
        [b.x, b.y + 2],
      ]);
      neckBand(c, b, '#0f2f94', 0.14);
      c.fillStyle = '#ffd23f';
      roundRect(c, b.x - 0.035, neckY(b, b.x) + 0.12, 0.07, 0.13, 0.03);
      c.fill();
    },
  },

  umhang: {
    back(c, b) {
      const y = Math.min(b.y - 0.12, 0);
      const end = 1.12;
      c.fillStyle = linearGradient(c, 0, y, 0, end, [
        [0, '#8f1220'],
        [1, '#e63946'],
      ]);
      c.beginPath();
      c.moveTo(b.x - b.ear, y);
      c.quadraticCurveTo(b.x - 1.05, 0.3, b.x - 1.42, end - 0.05);
      for (let k = 0; k < 4; k++) {
        c.quadraticCurveTo(b.x - 1.07 + k * 0.71, end + (k % 2 ? -0.14 : 0.2), b.x - 0.71 + k * 0.71, end - 0.05);
      }
      c.quadraticCurveTo(b.x + 1.05, 0.3, b.x + b.ear, y);
      c.closePath();
      c.fill();
    },
    over(c, b) {
      neckBand(c, b, '#e63946', 0.13);
      const y = neckY(b, b.x);
      c.fillStyle = '#c99a00';
      circle(c, b.x, y + 0.02, 0.15);
      c.fillStyle = '#ffd23f';
      circle(c, b.x, y + 0.02, 0.115);
      lines(c, '#a81c28', 0.045, [
        [b.x + 0.03, y - 0.06],
        [b.x - 0.04, y + 0.03],
        [b.x + 0.04, y + 0.02],
        [b.x - 0.03, y + 0.1],
      ]);
    },
  },

  smoking: {
    on(c, b) {
      shirt(c, b, '#1b1f2a');
      const y = neckY(b, b.x) - 0.12;
      const v = Math.min(0.62, b.h * 0.72);
      c.fillStyle = '#ffffff';
      poly(c, [
        [b.x - 0.3, y - 0.12],
        [b.x + 0.3, y - 0.12],
        [b.x, y + v],
      ]);
      c.fill();
      c.fillStyle = '#3d4456';
      for (const d of [-1, 1]) {
        poly(c, [
          [b.x + d * 0.3, y - 0.14],
          [b.x + d * 0.5, y + v * 0.3],
          [b.x, y + v + 0.08],
          [b.x + d * 0.03, y + v - 0.08],
        ]);
        c.fill();
      }
      c.fillStyle = '#1b1f2a';
      circle(c, b.x, y + v * 0.55, 0.028);
      c.fillStyle = '#ffd23f';
      for (const k of [0.16, 0.32]) circle(c, b.x, y + v + k, 0.04);
      c.fillStyle = '#e63946';
      circle(c, b.x + b.w * 0.6, b.y + 0.2, 0.075);
      c.fillStyle = '#3f9b45';
      circle(c, b.x + b.w * 0.6 + 0.05, b.y + 0.28, 0.035);
    },
    over: (c, b) => bow(c, b.x, neckY(b, b.x) - 0.01, 0.75, '#14161d', '#3d4456'),
  },

  pelz: {
    on(c, b) {
      shirt(c, b, '#e3b066');
      for (let k = 0; k < 26; k++) {
        const x = b.x + (((k * 31) % 24) / 12 - 0.96) * b.w;
        const y = b.y + 0.1 + ((k * 17) % 19) * 0.055;
        c.fillStyle = '#6b3f1a';
        circle(c, x, y, 0.055);
        c.fillStyle = '#c98d43';
        circle(c, x + 0.012, y + 0.01, 0.026);
      }
    },
    over(c, b) {
      for (const [col, r] of [
        ['#d9d3c7', 0.135],
        ['#fffaf0', 0.11],
      ]) {
        c.fillStyle = col;
        for (let k = -5; k <= 5; k++) {
          const x = b.x + (k / 5) * b.n * 0.95;
          circle(c, x, neckY(b, x) + 0.01, r + (k % 2 ? 0.015 : 0));
        }
      }
    },
  },
};

// ---------- Gesicht: Augen bei x ± 0.28 s, Mund darunter ----------

// Lächeln im Bart, sonst verschwindet der Mund
function beardSmile(c, x, y, s, dead) {
  if (dead) return;
  c.strokeStyle = '#ffd9c2';
  c.lineWidth = 0.08 * s;
  c.beginPath();
  c.arc(x, y + 0.2 * s, 0.17 * s, 0.35, Math.PI - 0.35);
  c.stroke();
}

// Bärte liegen über den Kleidern, aber unter dem Schmuck. end = so weit darf der Bart hinunter
export const BEARDS = {
  // lang, dicht und gepflegt
  bart(c, x, y, s, end, dead) {
    const tip = Math.min(y + 1.42 * s, end + 0.24); // darf etwas über die Figur hinaushängen
    const at = k => y + (tip - y) * k;
    const shape = (w, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x - 0.6 * s * w, y - 0.04 * s);
      c.bezierCurveTo(x - 0.52 * s, y + 0.2 * s, x - 0.34 * s, y + 0.15 * s, x - 0.2 * s, y + 0.17 * s);
      c.quadraticCurveTo(x, y + 0.1 * s, x + 0.2 * s, y + 0.17 * s);
      c.bezierCurveTo(x + 0.34 * s, y + 0.15 * s, x + 0.52 * s, y + 0.2 * s, x + 0.6 * s * w, y - 0.04 * s);
      c.bezierCurveTo(x + 0.7 * s * w, at(0.42), x + 0.44 * s * w, at(0.84), x, tip - (1 - w) * 0.6 * s);
      c.bezierCurveTo(x - 0.44 * s * w, at(0.84), x - 0.7 * s * w, at(0.42), x - 0.6 * s * w, y - 0.04 * s);
      c.fill();
    };
    shape(1, '#170f0a');
    shape(0.91, '#34231a');
    c.strokeStyle = 'rgba(150,112,84,.55)';
    c.lineWidth = 0.028 * s;
    for (const k of [-0.36, -0.22, -0.08, 0.08, 0.22, 0.36]) {
      c.beginPath();
      c.moveTo(x + k * 1.15 * s, at(0.4));
      c.quadraticCurveTo(x + k * 1.1 * s, at(0.65), x + k * 0.42 * s, at(0.92 - Math.abs(k) * 0.35));
      c.stroke();
    }
    beardSmile(c, x, y, s, dead);
  },

  // weisser Rauschebart mit Löckchen
  chlaus(c, x, y, s, end, dead) {
    const len = Math.min(1.12 * s, end - y - 0.1 * s);
    const curls = [];
    for (let k = -4; k <= 4; k++) {
      const a = k / 4;
      curls.push([
        x + a * 0.56 * s,
        y + 0.1 * s + len * (1 - Math.abs(a) ** 1.6) * 0.86,
        (0.17 - Math.abs(a) * 0.03) * s,
      ]);
    }
    const blob = (grow, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x - 0.6 * s, y + 0.04 * s);
      c.quadraticCurveTo(x, y + 0.24 * s, x + 0.6 * s, y + 0.04 * s);
      c.quadraticCurveTo(x + 0.55 * s, y + len * 0.7, x, y + len);
      c.quadraticCurveTo(x - 0.55 * s, y + len * 0.7, x - 0.6 * s, y + 0.04 * s);
      c.fill();
      for (const [cx, cy, r] of curls) circle(c, cx, cy, r + grow * s);
    };
    blob(0.035, '#b9c4d4');
    blob(0, '#ffffff');
    c.strokeStyle = '#ccd6e4';
    c.lineWidth = 0.035 * s;
    for (const [cx, cy, r] of curls) {
      c.beginPath();
      c.arc(cx, cy, r * 0.5, 0.2, 3.6);
      c.stroke();
    }
    // Schnauz
    for (const d of [-1, 1]) {
      for (const [w, col] of [
        [1.12, '#b9c4d4'],
        [1, '#ffffff'],
      ]) {
        c.fillStyle = col;
        ellipse(c, x + d * 0.2 * s, y + 0.2 * s, 0.23 * w * s, 0.1 * w * s, d * 0.28);
        c.fill();
      }
    }
    if (dead) return;
    c.fillStyle = '#c1454f';
    ellipse(c, x, y + 0.36 * s, 0.1 * s, 0.06 * s);
    c.fill();
  },
};

export const FACES = {
  // nur in der Kiste
  laser(c, x, y, s) {
    for (const d of [-1, 1]) {
      const cx = x + d * 0.28 * s;
      c.save();
      c.translate(cx, y);
      c.scale(s, s);
      c.fillStyle = radialGradient(c, 0, 0, 0, 0.42, [
        [0, 'rgba(255,60,40,.95)'],
        [0.45, 'rgba(255,40,40,.5)'],
        [1, 'rgba(255,0,0,0)'],
      ]);
      circle(c, 0, 0, 0.42);
      for (const [w, col] of [
        [0.1, 'rgba(255,60,50,.65)'],
        [0.04, '#ffffff'],
      ]) {
        c.fillStyle = col;
        poly(c, [
          [-0.55, 0],
          [0, -w],
          [0.55, 0],
          [0, w],
        ]);
        c.fill();
      }
      c.fillStyle = '#ffffff';
      circle(c, 0, 0, 0.08);
      c.restore();
    }
  },

  clown(c, x, y, s) {
    c.fillStyle = '#c1121f';
    circle(c, x, y + 0.13 * s, 0.15 * s);
    c.fillStyle = '#ff3b4a';
    circle(c, x, y + 0.12 * s, 0.13 * s);
    c.fillStyle = 'rgba(255,255,255,.7)';
    circle(c, x - 0.05 * s, y + 0.07 * s, 0.035 * s);
  },

  schnauz(c, x, y, s) {
    c.fillStyle = '#2b1a10';
    for (const d of [-1, 1]) {
      c.beginPath();
      c.moveTo(x, y + 0.14 * s);
      c.quadraticCurveTo(x + d * 0.16 * s, y + 0.08 * s, x + d * 0.3 * s, y + 0.2 * s);
      c.quadraticCurveTo(x + d * 0.42 * s, y + 0.26 * s, x + d * 0.47 * s, y + 0.1 * s);
      c.quadraticCurveTo(x + d * 0.5 * s, y + 0.4 * s, x + d * 0.25 * s, y + 0.34 * s);
      c.quadraticCurveTo(x + d * 0.08 * s, y + 0.32 * s, x, y + 0.24 * s);
      c.fill();
    }
  },

  klappe(c, x, y, s, b) {
    // Band rund um den Kopf, nur auf der Figur
    c.save();
    c.beginPath();
    if (b.clip) c.arc(...b.clip, 0, 7);
    else c.rect(b.x - b.ear - 0.05, -2.5, 2 * b.ear + 0.1, 5);
    c.clip();
    c.globalCompositeOperation = 'source-atop';
    lines(c, '#14161d', 0.075 * s, [
      [x - 1.3 * s, y - 0.62 * s],
      [x + 0.28 * s, y - 0.12 * s],
      [x + 1.3 * s, y + 0.1 * s],
    ]);
    c.restore();
    const patch = (k, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x + (0.28 - 0.25 * k) * s, y - 0.17 * k * s);
      c.quadraticCurveTo(x + 0.28 * s, y - 0.27 * k * s, x + (0.28 + 0.25 * k) * s, y - 0.12 * k * s);
      c.quadraticCurveTo(x + (0.28 + 0.25 * k) * s, y + 0.27 * k * s, x + 0.27 * s, y + 0.27 * k * s);
      c.quadraticCurveTo(x + (0.28 - 0.27 * k) * s, y + 0.2 * k * s, x + (0.28 - 0.25 * k) * s, y - 0.17 * k * s);
      c.fill();
    };
    patch(1, '#14161d');
    patch(0.8, '#2b2f3a');
    lines(c, 'rgba(255,255,255,.35)', 0.035 * s, [
      [x + 0.16 * s, y - 0.04 * s],
      [x + 0.25 * s, y - 0.12 * s],
    ]);
  },

  gurke(c, x, y, s) {
    // Creme auf Stirn, Nase und Backen, dazu zwei Gurkenscheiben
    c.fillStyle = 'rgba(214,245,222,.85)';
    for (const d of [-1, 1]) {
      ellipse(c, x + d * 0.36 * s, y + 0.27 * s, 0.13 * s, 0.09 * s, d * -0.3);
      c.fill();
    }
    ellipse(c, x, y - 0.29 * s, 0.24 * s, 0.08 * s);
    c.fill();
    for (const d of [-1, 1]) {
      const cx = x + d * 0.28 * s;
      c.fillStyle = '#2f7d32';
      circle(c, cx, y, 0.235 * s);
      c.fillStyle = '#d3efa5';
      circle(c, cx, y, 0.195 * s);
      c.fillStyle = '#b5dd7b';
      circle(c, cx, y, 0.115 * s);
      c.fillStyle = '#f6fbe2';
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 + d * 0.2;
        ellipse(c, cx + Math.cos(a) * 0.09 * s, y + Math.sin(a) * 0.09 * s, 0.038 * s, 0.018 * s, a);
        c.fill();
      }
    }
  },

  nuggi(c, x, y, s) {
    const my = y + 0.32 * s;
    c.strokeStyle = '#f2a900';
    c.lineWidth = 0.055 * s;
    ellipse(c, x, my + 0.17 * s, 0.12 * s, 0.13 * s);
    c.stroke();
    for (const [k, col] of [
      [1, '#1f7fc4'],
      [0.84, '#5cc3f5'],
    ]) {
      c.fillStyle = col;
      ellipse(c, x - 0.1 * s, my, 0.2 * k * s, 0.15 * k * s);
      c.fill();
      ellipse(c, x + 0.1 * s, my, 0.2 * k * s, 0.15 * k * s);
      c.fill();
    }
    c.fillStyle = '#ffd23f';
    circle(c, x, my, 0.08 * s);
    c.fillStyle = 'rgba(255,255,255,.7)';
    ellipse(c, x - 0.16 * s, my - 0.06 * s, 0.06 * s, 0.025 * s, -0.4);
    c.fill();
  },

  kaugummi(c, x, y, s) {
    const cx = x + 0.03 * s;
    const cy = y + 0.4 * s;
    c.fillStyle = '#d6457f';
    circle(c, cx, cy, 0.29 * s);
    c.fillStyle = '#ff7fb2';
    circle(c, cx, cy, 0.255 * s);
    c.fillStyle = '#ffa9cc';
    circle(c, cx - 0.05 * s, cy - 0.05 * s, 0.17 * s);
    c.fillStyle = 'rgba(255,255,255,.85)';
    ellipse(c, cx - 0.1 * s, cy - 0.12 * s, 0.06 * s, 0.035 * s, -0.6);
    c.fill();
  },

  cervelat(c, x, y, s) {
    // quer im Mund, die Enden vom Grillieren aufgesprungen
    c.save();
    c.translate(x, y + 0.37 * s);
    c.rotate(-0.1);
    c.scale(s, s);
    for (const [w, col] of [
      [0.17, '#7d2f1c'],
      [0.1, '#c65f3b'],
    ]) {
      for (const d of [-1, 1]) {
        for (const k of [-1, 1]) {
          c.strokeStyle = col;
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(d * 0.34, k * 0.05);
          c.quadraticCurveTo(d * 0.5, k * 0.07, d * 0.53, k * 0.15);
          c.stroke();
        }
      }
      c.fillStyle = col;
      roundRect(c, -0.42, -0.08 - w / 2, 0.84, 0.16 + w, 0.13);
      c.fill();
    }
    // helles Innere zwischen den Spitzen, Glanz und Grillstreifen
    c.fillStyle = '#f3b596';
    for (const d of [-1, 1]) {
      ellipse(c, d * 0.45, 0, 0.045, 0.045);
      c.fill();
    }
    c.fillStyle = 'rgba(255,224,196,.7)';
    roundRect(c, -0.3, -0.095, 0.46, 0.045, 0.02);
    c.fill();
    lines(
      c,
      '#6d2716',
      0.035,
      ...[-0.2, 0, 0.2].map(k => [
        [k - 0.05, 0.09],
        [k + 0.05, -0.02],
      ]),
    );
    c.restore();
  },

  taucher(c, x, y, s) {
    // Schnorchel
    for (const [w, col] of [
      [0.17, '#b8500a'],
      [0.11, '#ff8c1a'],
    ]) {
      c.strokeStyle = col;
      c.lineWidth = w * s;
      c.beginPath();
      c.moveTo(x + 0.12 * s, y + 0.4 * s);
      c.quadraticCurveTo(x + 0.68 * s, y + 0.5 * s, x + 0.68 * s, y + 0.05 * s);
      c.lineTo(x + 0.68 * s, y - 0.78 * s);
      c.stroke();
    }
    lines(c, '#ffffff', 0.11 * s, [
      [x + 0.68 * s, y - 0.72 * s],
      [x + 0.68 * s, y - 0.78 * s],
    ]);
    // Brille
    c.fillStyle = '#12304f';
    roundRect(c, x - 0.6 * s, y - 0.27 * s, 1.2 * s, 0.52 * s, 0.2 * s);
    c.fill();
    for (const d of [-1, 1]) {
      c.fillStyle = '#c9f1ff';
      roundRect(c, x + d * 0.28 * s - 0.24 * s, y - 0.2 * s, 0.48 * s, 0.38 * s, 0.14 * s);
      c.fill();
      c.fillStyle = '#ffffff';
      circle(c, x + d * 0.28 * s, y, 0.15 * s);
      c.fillStyle = '#1d1d1d';
      circle(c, x + d * 0.28 * s + 0.03 * s, y - 0.02 * s, 0.085 * s);
      lines(c, 'rgba(255,255,255,.9)', 0.045 * s, [
        [x + d * 0.28 * s - 0.17 * s, y - 0.03 * s],
        [x + d * 0.28 * s - 0.08 * s, y - 0.14 * s],
      ]);
    }
  },

  herz(c, x, y, s) {
    lines(c, '#d6286b', 0.07 * s, [
      [x - 0.1 * s, y],
      [x + 0.1 * s, y],
    ]);
    for (const d of [-1, 1]) {
      const cx = x + d * 0.29 * s;
      const heart = (k, col) => {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(cx, y + 0.26 * k);
        c.bezierCurveTo(cx - 0.42 * k, y - 0.02 * k, cx - 0.22 * k, y - 0.34 * k, cx, y - 0.12 * k);
        c.bezierCurveTo(cx + 0.22 * k, y - 0.34 * k, cx + 0.42 * k, y - 0.02 * k, cx, y + 0.26 * k);
        c.fill();
      };
      heart(s, '#d6286b');
      heart(0.76 * s, '#ff7eb0');
      c.fillStyle = 'rgba(255,255,255,.6)';
      circle(c, cx - 0.09 * s, y - 0.08 * s, 0.035 * s);
    }
  },

  pixel(c, x, y, s) {
    const u = 0.075 * s;
    const px = (col, ...cells) => {
      c.fillStyle = col;
      for (const [a, b, w, h] of cells) c.fillRect(x + a * u, y + b * u, w * u, h * u);
    };
    px(
      '#101218',
      [-7.5, -2, 15, 1.1],
      [-7, -1, 6, 1.1],
      [-6, 0, 4.5, 1.1],
      [-5, 1, 2.5, 1],
      [1, -1, 6, 1.1],
      [2, 0, 4.5, 1.1],
      [3, 1, 2.5, 1],
    );
    px('#ffffff', [-6, -1, 1, 1], [-5, 0, 1, 1], [-4, -1, 1, 1], [2, -1, 1, 1], [3, 0, 1, 1], [4, -1, 1, 1]);
  },

  sonne(c, x, y, s) {
    lines(c, '#14161d', 0.07 * s, [
      [x - 0.62 * s, y - 0.1 * s],
      [x + 0.62 * s, y - 0.1 * s],
    ]);
    for (const d of [-1, 1]) {
      const cx = x + d * 0.3 * s;
      c.fillStyle = linearGradient(c, 0, y - 0.18 * s, 0, y + 0.2 * s, [
        [0, '#14161d'],
        [1, '#5b3a86'],
      ]);
      c.beginPath();
      c.moveTo(cx - 0.25 * s, y - 0.15 * s);
      c.lineTo(cx + 0.25 * s, y - 0.15 * s);
      c.quadraticCurveTo(cx + 0.27 * s, y + 0.21 * s, cx, y + 0.21 * s);
      c.quadraticCurveTo(cx - 0.27 * s, y + 0.21 * s, cx - 0.25 * s, y - 0.15 * s);
      c.fill();
      lines(c, 'rgba(255,255,255,.55)', 0.045 * s, [
        [cx - 0.14 * s, y + 0.02 * s],
        [cx - 0.04 * s, y - 0.09 * s],
      ]);
    }
  },

  monokel(c, x, y, s) {
    const cx = x + 0.29 * s;
    lines(c, '#c99a00', 0.03 * s, [
      [cx + 0.21 * s, y + 0.06 * s],
      [cx + 0.27 * s, y + 0.35 * s],
      [cx + 0.18 * s, y + 0.62 * s],
    ]);
    c.fillStyle = 'rgba(190,225,255,.35)';
    circle(c, cx, y, 0.23 * s);
    c.strokeStyle = '#f2c230';
    c.lineWidth = 0.06 * s;
    ellipse(c, cx, y, 0.23 * s, 0.23 * s);
    c.stroke();
    lines(c, 'rgba(255,255,255,.8)', 0.03 * s, [
      [cx - 0.13 * s, y - 0.02 * s],
      [cx - 0.03 * s, y - 0.14 * s],
    ]);
    lines(c, '#3b2412', 0.06 * s, [
      [cx - 0.17 * s, y - 0.33 * s],
      [cx + 0.2 * s, y - 0.4 * s],
    ]);
  },
};

// ---------- Schmuck ----------

// Kette vom Hals herunter; gibt die Stelle für den Anhänger zurück
function chain(c, b, r = 0.055) {
  const drop = Math.min(0.42, b.h * 0.42);
  const pts = [];
  for (let k = -9; k <= 9; k++) {
    const t = k / 9;
    pts.push([b.x + t * b.n * 0.8, b.y - 0.06 + drop * (1 - t * t)]);
  }
  c.fillStyle = '#a87900';
  for (const [x, y] of pts) circle(c, x, y, r);
  c.fillStyle = '#ffd23f';
  for (const [x, y] of pts) circle(c, x - 0.008, y - 0.01, r * 0.72);
  return [b.x, b.y - 0.06 + drop];
}

// breites Grinsen mit Zähnen
function grin(c, [x, y, s], cols, sparkle) {
  c.fillStyle = '#4a1016';
  c.beginPath();
  c.moveTo(x - 0.27 * s, y + 0.17 * s);
  c.quadraticCurveTo(x, y + 0.23 * s, x + 0.27 * s, y + 0.17 * s);
  c.quadraticCurveTo(x + 0.2 * s, y + 0.46 * s, x, y + 0.46 * s);
  c.quadraticCurveTo(x - 0.2 * s, y + 0.46 * s, x - 0.27 * s, y + 0.17 * s);
  c.fill();
  for (let k = -2; k <= 2; k++) {
    c.fillStyle = cols[Math.abs(k) % cols.length];
    roundRect(
      c,
      x + (k * 0.095 - 0.044) * s,
      y + (0.2 - Math.abs(k) * 0.008) * s,
      0.088 * s,
      (0.14 - Math.abs(k) * 0.018) * s,
      0.02 * s,
    );
    c.fill();
  }
  star(c, x + 0.2 * s, y + 0.2 * s, sparkle * s);
}

function star(c, x, y, r) {
  c.fillStyle = '#ffffff';
  c.beginPath();
  for (let k = 0; k < 8; k++) {
    const q = k % 2 ? r * 0.28 : r;
    c.lineTo(x + Math.cos((k * Math.PI) / 4) * q, y + Math.sin((k * Math.PI) / 4) * q);
  }
  c.fill();
}

export const GEMS = {
  // Glocke am breiten Lederriemen, nur in der Kiste
  glogge(c, b) {
    const drop = Math.min(0.42, b.h * 0.42);
    const strap = (w, col, dash) => {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.setLineDash(dash || []);
      c.beginPath();
      for (let k = -9; k <= 9; k++) c.lineTo(b.x + (k / 9) * b.n * 0.86, b.y - 0.08 + drop * (1 - (k / 9) ** 2));
      c.stroke();
      c.setLineDash([]);
    };
    strap(0.2, '#4a260f');
    strap(0.14, '#8a4a20');
    strap(0.05, '#ffe9bf', [0.02, 0.14]);
    c.save();
    c.translate(b.x, b.y - 0.02 + drop);
    c.fillStyle = '#5c3a00';
    circle(c, 0, 0.52, 0.08);
    for (const [g, col] of [
      [0.045, '#8a5f00'],
      [0, '#f2b92e'],
    ]) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(-0.16 - g, 0.02 - g);
      c.lineTo(0.16 + g, 0.02 - g);
      c.bezierCurveTo(0.24 + g, 0.22, 0.24 + g, 0.36, 0.34 + g, 0.5 + g);
      c.lineTo(-0.34 - g, 0.5 + g);
      c.bezierCurveTo(-0.24 - g, 0.36, -0.24 - g, 0.22, -0.16 - g, 0.02 - g);
      c.fill();
    }
    lines(c, '#b97a00', 0.035, [
      [-0.27, 0.39],
      [0.27, 0.39],
    ]);
    c.fillStyle = 'rgba(255,255,255,.65)';
    ellipse(c, -0.12, 0.2, 0.035, 0.12, 0.12);
    c.fill();
    c.restore();
  },

  ohrring(c, b) {
    const [x, y] = b.face;
    for (const d of [-1, 1]) {
      const ex = x + d * b.ear;
      c.strokeStyle = '#a87900';
      c.lineWidth = 0.09;
      ellipse(c, ex, y + 0.32, 0.13, 0.16);
      c.stroke();
      c.strokeStyle = '#ffd23f';
      c.lineWidth = 0.055;
      c.stroke();
      star(c, ex - 0.06, y + 0.22, 0.09);
    }
  },

  kette(c, b) {
    const [x, y] = chain(c, b);
    c.fillStyle = '#a87900';
    circle(c, x, y + 0.13, 0.2);
    c.fillStyle = '#ffd23f';
    circle(c, x, y + 0.13, 0.165);
    c.save();
    c.translate(x, y + 0.14);
    c.scale(0.01, 0.01);
    drawTextOn(c, 'BR', 0, 0, 20, '#7a5600');
    c.restore();
    star(c, x + 0.13, y + 0.02, 0.1);
  },

  goldzahn: (c, b) => b.dead || grin(c, b.face, ['#ffd23f', '#f2b705'], 0.11),

  uhr(c, b) {
    const [x, y0] = chain(c, b, 0.065);
    const y = y0 + 0.2;
    c.fillStyle = '#a87900';
    circle(c, x, y, 0.31);
    c.fillStyle = '#ffd23f';
    circle(c, x, y, 0.28);
    c.fillStyle = '#ffffff';
    circle(c, x, y, 0.22);
    c.fillStyle = '#14213d';
    for (let k = 0; k < 12; k++) {
      circle(c, x + Math.sin(k * 0.5236) * 0.18, y - Math.cos(k * 0.5236) * 0.18, k % 3 ? 0.012 : 0.024);
    }
    lines(c, '#14213d', 0.035, [
      [x, y],
      [x - 0.08, y - 0.07],
    ]);
    lines(c, '#14213d', 0.025, [
      [x, y],
      [x + 0.11, y - 0.1],
    ]);
  },

  filet(c, b) {
    const [x, y0] = chain(c, b);
    const y = y0 + 0.16;
    const steak = (k, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x - 0.34 * k, y - 0.02);
      c.bezierCurveTo(x - 0.36 * k, y - 0.3 * k, x + 0.1 * k, y - 0.24 * k, x + 0.28 * k, y - 0.12 * k);
      c.bezierCurveTo(x + 0.46 * k, y + 0.02 * k, x + 0.3 * k, y + 0.26 * k, x + 0.08 * k, y + 0.2 * k);
      c.bezierCurveTo(x - 0.1 * k, y + 0.16 * k, x - 0.32 * k, y + 0.26 * k, x - 0.34 * k, y - 0.02);
      c.fill();
    };
    steak(1.12, '#8a1c24');
    steak(1, '#fff3ea');
    steak(0.8, '#d8404b');
    lines(
      c,
      '#f7b5b0',
      0.025,
      [
        [x - 0.14, y - 0.08],
        [x - 0.02, y + 0.02],
        [x + 0.08, y - 0.04],
      ],
      [
        [x + 0.06, y + 0.09],
        [x + 0.18, y + 0.03],
      ],
    );
    c.fillStyle = '#ffffff';
    circle(c, x - 0.16, y + 0.04, 0.05);
  },

  brillant(c, b) {
    if (b.dead) return;
    grin(c, b.face, ['#ffffff', '#bfe9ff'], 0.15);
    const [x, y, s] = b.face;
    star(c, x - 0.24 * s, y + 0.34 * s, 0.09 * s);
  },
};

// ---------- Haut: wird über die ganze Figur gemalt; line = Farbe von Mund und Kreuzaugen ----------

const FULL = [-2, -2.6, 4, 4.4];
const cover = (c, mode, col) => {
  c.globalCompositeOperation = mode;
  c.fillStyle = col;
  c.fillRect(...FULL);
  c.globalCompositeOperation = 'source-atop';
};

const RAINBOW = ['#ff3b5c', '#ff8c1a', '#ffd23f', '#35c46a', '#2f9fe0', '#8f50d9'];

export const SKINS = {
  // nur in der Kiste
  regenbogen: {
    line: '#2b1a4a',
    draw(c) {
      cover(c, 'saturation', '#808080');
      cover(c, 'source-atop', 'rgba(255,255,255,.72)');
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = linearGradient(
        c,
        -0.7,
        -1.1,
        0.7,
        1.1,
        RAINBOW.map((col, k) => [k / (RAINBOW.length - 1), col]),
      );
      c.fillRect(...FULL);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = linearGradient(c, -1, -1, 1, 1, [
        [0.15, 'rgba(255,255,255,0)'],
        [0.27, 'rgba(255,255,255,.6)'],
        [0.36, 'rgba(255,255,255,0)'],
      ]);
      c.fillRect(...FULL);
      star(c, -0.45, -0.55, 0.16);
      star(c, 0.5, 0.45, 0.14);
    },
  },

  schoggi: {
    line: '#ffe3c2',
    draw(c) {
      c.globalCompositeOperation = 'source-atop';
      const drips = (dy, col) => {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(-1.6, -2);
        c.lineTo(-1.6, 0.3 + dy);
        for (let k = 0; k < 8; k++) {
          c.quadraticCurveTo(-1.4 + k * 0.4, (k % 2 ? 0.2 : 0.95) + dy, -1.2 + k * 0.4, (k % 2 ? 0.42 : 0.34) + dy);
        }
        c.lineTo(1.6, -2);
        c.fill();
      };
      drips(0.07, '#3a1c0c');
      drips(0, '#6a3a1c');
      c.fillStyle = 'rgba(255,255,255,.22)';
      ellipse(c, -0.42, -0.6, 0.1, 0.3, 0.5);
      c.fill();
    },
  },

  frost: {
    draw(c) {
      cover(c, 'source-atop', 'rgba(140,205,255,.6)');
      const cr = [
        [-0.5, -0.75],
        [0.55, -0.5],
        [-0.6, 0.35],
        [0.45, 0.6],
        [0, 0.85],
        [0.1, -0.95],
      ];
      for (const [x, y] of cr) {
        const arms = [0, 1, 2].map(k => {
          const dx = Math.cos((k * Math.PI) / 3) * 0.15;
          const dy = Math.sin((k * Math.PI) / 3) * 0.15;
          return [
            [x - dx, y - dy],
            [x + dx, y + dy],
          ];
        });
        lines(c, 'rgba(255,255,255,.9)', 0.035, ...arms);
      }
      c.fillStyle = linearGradient(c, 0, -1.2, 0, 1.1, [
        [0, 'rgba(255,255,255,.55)'],
        [0.35, 'rgba(255,255,255,0)'],
      ]);
      c.fillRect(...FULL);
    },
  },

  zebra: {
    draw(c) {
      cover(c, 'saturation', '#808080');
      cover(c, 'source-atop', 'rgba(255,255,255,.78)');
      for (let k = -4; k <= 4; k++) {
        c.fillStyle = '#1b1f2a';
        for (const d of [-1, 1]) {
          const y = k * 0.32;
          c.beginPath();
          c.moveTo(d * 1.3, y - 0.12);
          c.quadraticCurveTo(d * 0.6, y - 0.02, d * 0.2, y + 0.16);
          c.quadraticCurveTo(d * 0.6, y + 0.14, d * 1.3, y + 0.1);
          c.fill();
        }
      }
    },
  },

  galaxie: {
    line: '#ffffff',
    draw(c) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = linearGradient(c, -0.9, -1.1, 0.9, 1.1, [
        [0, '#1b1464'],
        [0.45, '#7b2cbf'],
        [0.75, '#e0559a'],
        [1, '#2a6fdb'],
      ]);
      c.fillRect(...FULL);
      for (let k = 0; k < 34; k++) {
        c.fillStyle = k % 5 ? 'rgba(255,255,255,.85)' : '#ffe58a';
        circle(c, ((k * 47) % 40) / 20 - 1, ((k * 29) % 46) / 20 - 1.2, 0.016 + (k % 4) * 0.008);
      }
      star(c, 0.5, -0.62, 0.15);
      star(c, -0.55, 0.45, 0.13);
      star(c, 0.35, 0.72, 0.1);
    },
  },

  gold: {
    line: '#6b4a00',
    draw(c) {
      // Farben wegnehmen, aufhellen, vergolden
      cover(c, 'saturation', '#808080');
      cover(c, 'source-atop', 'rgba(255,255,255,.35)');
      cover(c, 'multiply', '#ffc926');
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = linearGradient(c, -1, -1.1, 1, 1.1, [
        [0, 'rgba(255,255,255,.1)'],
        [0.3, 'rgba(255,255,230,.75)'],
        [0.42, 'rgba(255,255,255,0)'],
        [0.62, 'rgba(255,240,170,.5)'],
        [0.72, 'rgba(120,75,0,.12)'],
        [1, 'rgba(120,75,0,.4)'],
      ]);
      c.fillRect(...FULL);
      star(c, -0.45, -0.7, 0.2);
      star(c, 0.55, 0.5, 0.15);
    },
  },
};
