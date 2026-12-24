// Wägelirase: Decke, Lampen und Schilder
import { clamp } from '../kern/helfer.js';
import { toRgb } from '../kern/farben.js';
import { roundRect, drawSignText } from '../zeichnen/formen.js';
import { VIEW_FAR, AISLE_HALF, CEILING_H, SHELF_LEN } from './regeln.js';
import { STAGES, segmentAt, stageAt } from './welten.js';
import { camera, project, quad, floorQuad } from './kamera.js';
import { drawFloor } from './boden.js';
import { drawShelf } from './regale.js';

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
  drawFloor(c, st, spans, zN);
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

// Ausverkauf: rot-gelbe Wimpelkette mit Prozentzeichen quer über dem Gang
export function drawPennants(c, nr, zr) {
  c.globalAlpha = Math.min(clamp((VIEW_FAR - zr) / 12, 0, 1), clamp((zr - 0.5) / 3, 0, 1));
  if (c.globalAlpha <= 0) return;
  const n = 7;
  const sag = x => 3.95 - 0.35 * (1 - (x / AISLE_HALF) ** 2);
  const at = x => project(x, sag(x), zr);
  c.strokeStyle = '#8e1220';
  c.beginPath();
  for (let k = 0; k <= 12; k++) {
    const p = at(-AISLE_HALF + (k * 2 * AISLE_HALF) / 12);
    c.lineWidth = Math.max(1, p[2] * 0.02);
    c.lineTo(p[0], p[1]);
  }
  c.stroke();
  for (let k = 0; k < n; k++) {
    const [x, y, s] = at(-AISLE_HALF + ((k + 0.5) * 2 * AISLE_HALF) / n);
    const red = (k + nr) % 2 === 0;
    const w = s * 0.24;
    c.fillStyle = red ? '#e63946' : '#ffd23f';
    c.beginPath();
    c.moveTo(x - w, y);
    c.lineTo(x + w, y);
    c.lineTo(x, y + s * 0.62);
    c.closePath();
    c.fill();
    drawSignText(c, '%', x, y + s * 0.19, s * 0.2, w * 1.3, red ? '#ffffff' : '#c81d2b');
  }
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
