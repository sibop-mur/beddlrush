// Wägelirase: Böden. Jeder Themenbereich hat seinen eigenen (floorKind in welten.js).
import { clamp, hash } from '../kern/helfer.js';
import { shade, mixColor } from '../kern/farben.js';
import { quality } from '../kern/leinwand.js';
import { AISLE_HALF, CEILING_H, SHELF_LEN, VIEW_FAR } from './regeln.js';
import { STAGES, stageAt } from './welten.js';
import { camera, project, quad, wallQuad, floorQuad } from './kamera.js';

const WIDTH = 2 * AISLE_HALF;

// bis zu dieser Entfernung (m) sieht man Fugen und Maserung, dahinter nur die Grundfarbe
const DETAIL_FAR = [9, 13, 18];

const OAK = ['#d9b98c', '#cfab7b', '#e0c39a', '#c9a372', '#d4b283'];
const OAK_JOINT = 'rgba(90,60,25,.34)';
const STONE_JOINT = 'rgba(90,85,80,.32)';

// Farbtöne je Themenbereich einmal ausrechnen: base = Grundfarbe, tones = Abstufungen einzelner Bretter oder Platten
const toneCache = new Map();
function tones(S) {
  let t = toneCache.get(S);
  if (!t) {
    if (S.floorKind === 'platten') {
      t = [0.945, 0.957, 0.969, 0.981, 0.993].map(f => shade(S.floor, f));
    } else if (S.floorKind === 'beton') {
      const grey = mixColor('#c6cad0', S.floor, 0.35);
      t = [0, 0.03, 0.06].map(f => mixColor(grey, '#ffffff', f));
    } else {
      t = OAK.map(o => shade(mixColor(o, S.floor, S.oak || 0.45), 1.02));
    }
    t = { base: t[t.length - 1], list: t };
    toneCache.set(S, t);
  }
  return t;
}

const crossJoint = (c, z, w, fill) => floorQuad(c, -AISLE_HALF, AISLE_HALF, 0, z - w, z + w, fill);
const longJoint = (c, x, w, a, b, fill) => floorQuad(c, x - w, x + w, 0, a, b, fill);

// Alle Böden zeichnen den Abschnitt von a bis b (Meter vor dem Wägeli); d = gefahrene Strecke, far = Sicht für Einzelheiten
const FLOORS = {
  // grosse Steinplatten mit feinen Adern
  platten(c, d, a, b, far, list) {
    const len = 1.45;
    const n = 3;
    const w = WIDTH / n;
    for (let i = Math.floor((d + b) / len); i >= Math.floor((d + a) / len); i--) {
      const z0 = i * len - d;
      const za = Math.max(z0, a);
      const zb = Math.min(z0 + len, b);
      for (let k = 0; k < n; k++) {
        const h = hash(i, k);
        const x = -AISLE_HALF + k * w;
        floorQuad(c, x, x + w, 0, za, zb, list[h % list.length]);
        if (z0 < a || z0 + len > b || z0 > far * 0.6) continue;
        const p = project(x + w * (0.1 + (h % 7) / 12), 0, z0);
        const q = project(x + w * (0.3 + (h % 5) / 10), 0, z0 + len * 0.5);
        const e = project(x + w * (0.25 + (h % 9) / 13), 0, z0 + len);
        c.strokeStyle = 'rgba(120,110,100,.13)';
        c.lineWidth = Math.max(0.6, p[2] * 0.012);
        c.beginPath();
        c.moveTo(p[0], p[1]);
        c.quadraticCurveTo(q[0], q[1], e[0], e[1]);
        c.stroke();
      }
      if (z0 > a && z0 < far) crossJoint(c, z0, 0.012, STONE_JOINT);
    }
    for (let k = 1; k < n; k++) longJoint(c, -AISLE_HALF + k * w, 0.01, a, b, STONE_JOINT);
  },

  // lange Eichenbretter, versetzt verlegt
  eiche(c, d, a, b, far, list) {
    const len = 2.6;
    const n = 12;
    const w = WIDTH / n;
    const end = Math.min(b, far * 1.6);
    for (let k = 0; k < n; k++) {
      const x = -AISLE_HALF + k * w;
      const off = ((hash(k, 3) % 100) / 100) * len;
      for (let i = Math.floor((d + end - off) / len); i >= Math.floor((d + a - off) / len); i--) {
        const z0 = i * len + off - d;
        const za = Math.max(z0, a);
        const zb = Math.min(z0 + len, end);
        const h = hash(i, k);
        if (zb <= za) continue;
        floorQuad(c, x, x + w, 0, za, zb, list[h % list.length]);
        if (z0 > a && z0 < far) floorQuad(c, x, x + w, 0, z0 - 0.01, z0 + 0.01, OAK_JOINT);
        if (quality > 0 && z0 > a && zb < far * 0.6) {
          longJoint(c, x + w * (0.3 + (h % 9) / 22), 0.006, z0 + 0.3, zb - 0.5, 'rgba(120,80,35,.18)');
        }
      }
      if (k) longJoint(c, x, 0.007, a, Math.min(b, 30), OAK_JOINT);
    }
  },

  // Fischgrät: schräge Bretter, die sich in der Mitte jeder zweiten Reihe treffen
  fisch(c, d, a, b, far, list) {
    const len = 0.42;
    const n = 6;
    const w = WIDTH / n;
    const end = Math.min(b, far);
    const at = (x, z) => project(x, 0, clamp(z, a, end));
    c.lineWidth = 1;
    for (let i = Math.floor((d + end) / len); i >= Math.floor((d + a - w) / len) - 1; i--) {
      const z = i * len - d;
      for (let k = 0; k < n; k++) {
        const x = -AISLE_HALF + k * w;
        const left = z + (k % 2 ? w : 0);
        const right = z + (k % 2 ? 0 : w);
        if (z >= end || z + w + len <= a) continue;
        const fill = list[hash(i, k) % list.length];
        quad(c, [at(x, left), at(x + w, right), at(x + w, right + len), at(x, left + len)], fill);
        if (z < a || z + w > end || z > far * 0.7) continue;
        const p = at(x, left);
        const q = at(x + w, right);
        c.strokeStyle = OAK_JOINT;
        c.beginPath();
        c.moveTo(p[0], p[1]);
        c.lineTo(q[0], q[1]);
        c.stroke();
      }
    }
  },

  // polierter Beton mit Streifen in der Farbe des Bereichs und Linien zwischen den Spuren
  beton(c, d, a, b, far, list, S) {
    const len = 4.35;
    for (let i = Math.floor((d + b) / len); i >= Math.floor((d + a) / len); i--) {
      const z0 = i * len - d;
      floorQuad(c, -AISLE_HALF, AISLE_HALF, 0, Math.max(z0, a), Math.min(z0 + len, b), list[hash(i, 1) % list.length]);
      if (z0 > a && z0 < far) crossJoint(c, z0, 0.01, 'rgba(60,65,75,.28)');
    }
    for (const side of [-1, 1]) longJoint(c, side * 1.56, 0.06, a, b, S.stripe);
    const gap = 1.6;
    for (let z = Math.floor((d + a) / gap) * gap - d; z < Math.min(b, far * 1.6); z += gap) {
      const za = Math.max(z, a);
      const zb = Math.min(z + 0.8, b);
      if (zb <= za) continue;
      longJoint(c, -0.575, 0.022, za, zb, 'rgba(255,255,255,.75)');
      longJoint(c, 0.575, 0.022, za, zb, 'rgba(255,255,255,.75)');
    }
  },
};

// Lampen im Boden: halbe Breite, Verlängerung, Deckkraft; mehrere übereinander ergeben einen weichen Rand
const LAMP_GLOW = [
  [0.9, 1, 0.1],
  [0.7, 0.6, 0.11],
  [0.5, 0.2, 0.13],
];

// Glanz: Spiegelung von Regalen und Lampen, Schimmer Richtung Gangende
function drawShine(c, st, spans, zN) {
  const d = st.dist;
  // Spiegelbild der untersten Regalreihe und Schatten am Regalfuss
  for (let si = Math.floor((d + 14) / SHELF_LEN); si >= Math.floor((d + zN) / SHELF_LEN); si--) {
    const za = Math.max(si * SHELF_LEN - d, zN);
    const zb = (si + 1) * SHELF_LEN - d;
    const S = STAGES[stageAt(st, si * SHELF_LEN + SHELF_LEN / 2)];
    for (const side of [-1, 1]) {
      const col = S.pcol[hash(si * 13 + (side > 0 ? 101 : 0), 0) % S.pcol.length];
      c.globalAlpha = 0.08;
      wallQuad(c, side * (AISLE_HALF - 0.44), -0.62, -0.13, za, zb, col);
      c.globalAlpha = 1;
      const x = side * (AISLE_HALF - 0.5);
      floorQuad(c, x, x - side * 0.16, 0, za, zb, 'rgba(30,25,40,.18)');
    }
  }
  // Lampen spiegeln sich: gleiche Stelle, nur unter dem Boden
  for (let z = Math.ceil((d + zN) / 4) * 4 - d; z < 34; z += 4) {
    for (const [w, l, a] of quality > 0 ? LAMP_GLOW : LAMP_GLOW.slice(1, 2)) {
      floorQuad(c, -w, w, -CEILING_H, Math.max(zN, z - l), z + 0.9 + l, `rgba(255,255,255,${a})`);
    }
  }
  const y = camera.hor;
  const g = c.createLinearGradient(0, y, 0, y + camera.h * 0.3);
  g.addColorStop(0, 'rgba(255,255,255,.4)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  for (const [a, b] of spans) floorQuad(c, -AISLE_HALF, AISLE_HALF, 0, a, b, g);
}

// Frisch geputzt oder Seifenboden: nasser Glanz, Wischspuren und Seifenblasen auf diesem Abschnitt
function drawWet(c, st, zN) {
  const { dist: d } = st;
  const ev = st.ev?.k === 'putz' ? st.ev : st.soap;
  if (!ev) return;
  const a = Math.max(ev.s - d, zN);
  const b = Math.min(ev.e - d, VIEW_FAR);
  if (b <= a) return;
  const half = AISLE_HALF - 0.5;
  c.save();
  floorQuad(c, -AISLE_HALF, AISLE_HALF, 0, a, b, 'rgba(70,160,240,.38)');
  c.clip(); // Spiegelungen nur dort, wo es nass ist
  // Regale und Lampen spiegeln sich auf dem Wasser viel stärker als auf trockenem Boden
  for (let si = Math.floor((d + Math.min(b, 22)) / SHELF_LEN); si >= Math.floor((d + a) / SHELF_LEN); si--) {
    const za = Math.max(si * SHELF_LEN - d, a);
    const zb = Math.min((si + 1) * SHELF_LEN - d, b);
    const S = STAGES[stageAt(st, si * SHELF_LEN + SHELF_LEN / 2)];
    if (zb <= za) continue;
    for (const side of [-1, 1]) {
      for (const [y0, y1, k] of [
        [-0.7, -0.15, 0],
        [-1.45, -0.85, 1],
      ]) {
        c.globalAlpha = 0.26 - 0.1 * k;
        const col = S.pcol[hash(si * 13 + (side > 0 ? 101 : 0), k) % S.pcol.length];
        wallQuad(c, side * (AISLE_HALF - 0.44), y0, y1, za, zb, col);
      }
    }
  }
  c.globalAlpha = 1;
  for (let z = Math.ceil((d + a) / 4) * 4 - d; z < Math.min(b, 34); z += 4) {
    floorQuad(c, -0.62, 0.62, -CEILING_H, Math.max(a, z), z + 1.1, 'rgba(255,255,255,.42)');
  }
  // geschwungene Wischspuren
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,255,255,.34)';
  for (let i = Math.floor((d + Math.min(b, 26)) / 2.2); i >= Math.ceil((d + a) / 2.2); i--) {
    const z = i * 2.2 - d;
    const side = i % 2 ? 1 : -1;
    const p = project(-half * 0.85 * side, 0, z);
    const q = project(0, 0, z + 1.7);
    const e = project(half * 0.85 * side, 0, z);
    if (!p || !q || !e || z + 1.7 > b) continue;
    c.lineWidth = Math.max(1, p[2] * 0.03);
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.quadraticCurveTo(q[0], q[1], e[0], e[1]);
    c.stroke();
  }
  // Schaum und Blasen
  for (let i = Math.floor((d + Math.min(b, 30)) / 1.3); i >= Math.ceil((d + a) / 1.3); i--) {
    const h = hash(i, 17);
    const p = project(((h % 100) / 50 - 1) * half, 0.03 + ((h >>> 8) % 10) * 0.012, i * 1.3 - d);
    if (!p) continue;
    const r = p[2] * (0.035 + ((h >>> 5) % 5) * 0.012);
    c.fillStyle = 'rgba(255,255,255,.45)';
    c.beginPath();
    c.arc(p[0], p[1], r, 0, 7);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(p[0] - r * 0.35, p[1] - r * 0.35, r * 0.28, 0, 7);
    c.fill();
  }
  c.restore();
}

// spans: sichtbare Abschnitte [von, bis, Themenbereich]
export function drawFloor(c, st, spans, zN) {
  const far = DETAIL_FAR[quality];
  // bei Tempo verschwimmt das Muster etwas, sonst flimmert es
  const blur = clamp(((st.v || 0) - 5) * 0.035, 0, 0.5);
  for (const [a, b, S] of spans) {
    const { base, list } = tones(S);
    floorQuad(c, -AISLE_HALF, AISLE_HALF, 0, a, b, base);
    FLOORS[S.floorKind](c, st.dist, a, b, far, list, S);
    if (blur > 0 && S.floorKind !== 'beton') {
      c.globalAlpha = blur;
      floorQuad(c, -AISLE_HALF, AISLE_HALF, 0, a, b, base);
      c.globalAlpha = 1;
    }
  }
  drawShine(c, st, spans, zN);
  drawWet(c, st, zN);
}
