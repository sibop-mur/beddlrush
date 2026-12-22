// Wägelirase: Decke, Lampen, Boden und Schilder
import { mod, clamp, hash } from '../kern/helfer.js';
import { toRgb } from '../kern/farben.js';
import { quality } from '../kern/leinwand.js';
import { roundRect, drawSignText } from '../zeichnen/formen.js';
import { VIEW_FAR, AISLE_HALF, CEILING_H, SHELF_LEN } from './regeln.js';
import { STAGES, segmentAt, stageAt } from './welten.js';
import { camera, project, quad, wallQuad, floorQuad } from './kamera.js';
import { drawShelf } from './regale.js';

// Bodenplatten: Länge in Metern, Anzahl nebeneinander
const TILE_LEN = 0.8;
const TILES = 6;

// Lampen im Boden: halbe Breite, Verlängerung, Deckkraft; mehrere übereinander ergeben einen weichen Rand
const LAMP_GLOW = [
  [0.9, 1, 0.1],
  [0.7, 0.6, 0.11],
  [0.5, 0.2, 0.13],
];

// Glänzender Boden: Fugen, Spiegelung von Lampen und Regalen, Schimmer Richtung Gangende
function drawFloorShine(c, st, spans, zN) {
  const d = st.dist;
  // Fugen
  for (let z = Math.ceil((d + zN) / TILE_LEN) * TILE_LEN - d; z < 14; z += TILE_LEN) {
    floorQuad(c, -AISLE_HALF, AISLE_HALF, 0, z - 0.012, z + 0.012, 'rgba(60,45,30,.16)');
  }
  for (let k = 1; k < TILES; k++) {
    const x = -AISLE_HALF + (k * 2 * AISLE_HALF) / TILES;
    floorQuad(c, x - 0.008, x + 0.008, 0, zN, 30, 'rgba(60,45,30,.14)');
  }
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
  const h = camera.h * 0.3;
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,255,255,.4)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  for (const [a, b] of spans) floorQuad(c, -AISLE_HALF, AISLE_HALF, 0, a, b, g);
}

export function drawSurroundings(c, st) {
  const d = st.dist;
  const zN = camera.n + 0.3;
  const zF = VIEW_FAR;
  const Sf = STAGES[stageAt(st, d + zF)];
  const at = z => STAGES[stageAt(st, d + z)];
  // Hintergrund (Ende des Gangs)
  c.fillStyle = Sf.bg;
  c.fillRect(0, 0, camera.w, camera.h);
  // Abschnitte: jede Welt hat eigene Decke und eigenen Boden
  const spans = [];
  for (let z = zN; z < zF - 0.001;) {
    const g = segmentAt(st, d + z);
    const e = Math.min(zF, g ? g.e - d : zF);
    spans.push([z, e, at(z)]);
    z = e;
  }
  for (const [a, b, S] of spans) {
    floorQuad(c, -AISLE_HALF, AISLE_HALF, CEILING_H, a, b, S.ceil);
    floorQuad(c, -AISLE_HALF, AISLE_HALF, 0, a, b, S.floor[0]);
  }
  for (let z = Math.ceil((d + zN) / 4) * 4 - d; z < zF; z += 4) {
    const a = Math.max(z, zN);
    const b = Math.min(z + 0.9, zF);
    if (b > a) {
      floorQuad(c, -0.55, 0.55, CEILING_H, a, b, at(z).lamp);
    }
  }
  // Rückwand
  const a = project(-AISLE_HALF, CEILING_H, zF);
  const b = project(AISLE_HALF, 0, zF);
  c.fillStyle = Sf.back;
  c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  // Boden mit Platten
  const TZ = TILE_LEN;
  const cols = TILES;
  const cw = (2 * AISLE_HALF) / cols;
  for (let z = Math.floor((d + zN) / TZ) * TZ - d; z < zF; z += TZ) {
    const zi = Math.round((z + d) / TZ);
    const za = Math.max(z, zN);
    const zb = Math.min(z + TZ, zF);
    if (zb <= za) continue;
    const fc = at(za).floor[1];
    for (let k = 0; k < cols; k++) {
      if (mod(zi + k, 2)) continue;
      const x0 = -AISLE_HALF + k * cw;
      const x1 = x0 + cw;
      floorQuad(c, x0, x1, 0, za, zb, fc);
    }
  }
  drawFloorShine(c, st, spans, zN);
  // Regale links und rechts, von fern nach nah
  const s0 = Math.floor((d + zF) / SHELF_LEN);
  const s1 = Math.floor((d + zN) / SHELF_LEN);
  for (let si = s0; si >= s1; si--) {
    const za = Math.max(si * SHELF_LEN - d, zN);
    const zb = Math.min((si + 1) * SHELF_LEN - d, zF);
    if (zb <= za) continue;
    const S = STAGES[stageAt(st, si * SHELF_LEN + SHELF_LEN / 2)];
    drawShelf(c, -1, si, za, zb, st, S);
    drawShelf(c, 1, si, za, zb, st, S);
  }
  // Tiefe: Dunst Richtung Gangende
  const [hr, hg, hb] = toRgb(Sf.bg);
  const g = c.createLinearGradient(0, camera.hor - camera.h * 0.09, 0, camera.hor + camera.h * 0.07);
  g.addColorStop(0, `rgba(${hr},${hg},${hb},0)`);
  g.addColorStop(0.55, `rgba(${hr},${hg},${hb},.8)`);
  g.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
  c.fillStyle = g;
  c.fillRect(0, camera.hor - camera.h * 0.09, camera.w, camera.h * 0.16);
}

// Torschild am Anfang jeder Welt, vor der Kühlecke zusätzlich ein Streifenvorhang
export function drawGate(c, s, zr) {
  const S = STAGES[s];
  const far = clamp((VIEW_FAR - zr) / 12, 0, 1);
  if (s === 'kuehl' && zr > 0.4) {
    c.globalAlpha = far * clamp((zr - 0.4) / 2.5, 0, 1);
    for (let x = -AISLE_HALF + 0.04; x < AISLE_HALF - 0.1; x += 0.22) {
      quad(
        c,
        [project(x, 0, zr), project(x, 3.55, zr), project(x + 0.18, 3.55, zr), project(x + 0.18, 0, zr)],
        'rgba(205,232,255,.35)',
      );
    }
    quad(
      c,
      [
        project(-AISLE_HALF, 3.5, zr),
        project(AISLE_HALF, 3.5, zr),
        project(AISLE_HALF, 3.62, zr),
        project(-AISLE_HALF, 3.62, zr),
      ],
      '#9fb6c8',
    );
  }
  const A = project(-1.9, 4.62, zr);
  const B = project(1.9, 4.02, zr);
  if (!A || !B) {
    c.globalAlpha = 1;
    return;
  }
  c.globalAlpha = Math.min(far, clamp((zr - 1) / 5, 0, 1));
  if (c.globalAlpha <= 0) {
    c.globalAlpha = 1;
    return;
  }
  const w = B[0] - A[0];
  const h = B[1] - A[1];
  const t1 = project(-1.5, CEILING_H, zr);
  c.strokeStyle = '#8a93a3';
  c.lineWidth = Math.max(1, A[2] * 0.014);
  c.beginPath();
  c.moveTo(t1[0], t1[1]);
  c.lineTo(t1[0], A[1]);
  c.moveTo(A[0] + w - (t1[0] - A[0]), t1[1]);
  c.lineTo(A[0] + w - (t1[0] - A[0]), A[1]);
  c.stroke();
  c.fillStyle = S.stripe;
  roundRect(c, A[0], A[1], w, h, h * 0.2);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.9)';
  c.fillRect(A[0] + h * 0.15, A[1] + h * 0.8, w - h * 0.3, h * 0.07);
  drawSignText(c, S.n, A[0] + w / 2, A[1] + h * 0.42, h * 0.36, w * 0.88, '#fff');
  c.globalAlpha = 1;
}

// persönliche Rekord-Linie: karierter Streifen am Boden und gelbes Banner
export function drawRecordLine(c, d, zr) {
  const a = Math.min(clamp((VIEW_FAR - zr) / 12, 0, 1), clamp((zr + 0.2) / 2.5, 0, 1));
  if (a <= 0) return;
  c.globalAlpha = a;
  const n = 10;
  const w = (2 * AISLE_HALF) / n;
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < 2; j++) {
      floorQuad(
        c,
        -AISLE_HALF + k * w,
        -AISLE_HALF + (k + 1) * w,
        0,
        zr + j * 0.35,
        zr + (j + 1) * 0.35,
        (k + j) % 2 ? '#14213d' : '#ffd23f',
      );
    }
  }
  const A = project(-1.6, 3.3, zr);
  const B = project(1.6, 2.75, zr);
  if (A && B && zr > 1) {
    const w2 = B[0] - A[0];
    const h = B[1] - A[1];
    const t1 = project(-AISLE_HALF + 0.05, 0, zr);
    const t2 = project(AISLE_HALF - 0.05, 0, zr);
    c.strokeStyle = '#b37800';
    c.lineWidth = Math.max(1, A[2] * 0.03);
    c.beginPath();
    c.moveTo(t1[0], t1[1]);
    c.lineTo(A[0] - w2 * 0.08, A[1] + h / 2);
    c.moveTo(t2[0], t2[1]);
    c.lineTo(B[0] + w2 * 0.08, A[1] + h / 2);
    c.stroke();
    c.fillStyle = '#ffd23f';
    roundRect(c, A[0], A[1], w2, h, h * 0.25);
    c.fill();
    drawSignText(c, `★ REKORD ${d} m`, A[0] + w2 / 2, A[1] + h * 0.5, h * 0.42, w2 * 0.88, '#14213d');
  }
  c.globalAlpha = 1;
}

// hängendes Gang-Schild (nur Dekoration, hoch oben)
export function drawAisleSign(c, name, zr) {
  const A = project(-1.25, 4.58, zr);
  const B = project(1.25, 4.12, zr);
  if (!A || !B) return;
  c.globalAlpha = Math.min(clamp((VIEW_FAR - zr) / 12, 0, 1), clamp((zr - 1) / 5, 0, 1));
  if (c.globalAlpha <= 0) {
    c.globalAlpha = 1;
    return;
  }
  const t1 = project(-0.9, CEILING_H, zr);
  const w = B[0] - A[0];
  const h = B[1] - A[1];
  c.strokeStyle = '#8a93a3';
  c.lineWidth = Math.max(1, A[2] * 0.014);
  c.beginPath();
  c.moveTo(t1[0], t1[1]);
  c.lineTo(t1[0], A[1]);
  c.moveTo(A[0] + w - (t1[0] - A[0]), t1[1]);
  c.lineTo(A[0] + w - (t1[0] - A[0]), A[1]);
  c.stroke();
  c.fillStyle = '#14213d';
  roundRect(c, A[0], A[1], w, h, h * 0.18);
  c.fill();
  c.fillStyle = '#ff8c1a';
  c.fillRect(A[0] + h * 0.12, A[1] + h * 0.78, w - h * 0.24, h * 0.08);
  drawSignText(c, name, A[0] + w / 2, A[1] + h * 0.41, h * 0.36, w * 0.88, '#fff');
  c.globalAlpha = 1;
}
