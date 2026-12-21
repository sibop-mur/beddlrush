// Wägelirase: Decke, Lampen, Boden, Regale, Teppiche und Schilder
import { mod, clamp, hash } from '../kern/helfer.js';
import { toRgb } from '../kern/farben.js';
import { quality } from '../kern/leinwand.js';
import { circle, ellipse, roundRect, drawTextOn } from '../zeichnen/formen.js';
import { VIEW_FAR, AISLE_HALF, SHELF_H, CEILING_H, SHELF_LEN } from './regeln.js';
import { STAGES, segmentAt, stageAt } from './welten.js';
import { camera, project, quad, wallQuad, floorQuad } from './kamera.js';
import { drawLantern } from './sammeln.js';

// Höhe der Regalböden
const SHELF_LEVELS = [0.13, 0.8, 1.47, 2.14, 2.81, 3.48];

// Ware auf den fünf Regalböden: nah einzelne Packungen oder Kisten, in der Ferne nur ein Streifen
function drawShelfGoods(c, { side, si, za, zb, d, S, X, Xp, near }) {
  for (let j = 0; j < 5; j++) {
    const y0 = SHELF_LEVELS[j] + 0.03;
    const top = SHELF_LEVELS[j + 1] - 0.1;
    if (near) {
      for (let k = 0; k < 2; k++) {
        const h = hash(si * 13 + k * 5 + (side > 0 ? 101 : 0), j);
        const ci = h % S.pcol.length;
        const pz0 = si * SHELF_LEN - d + 0.1 + k * 1.27;
        const pz1 = pz0 + 1.02 + ((h >> 8) % 20) / 100;
        const a = Math.max(pz0, za);
        const b = Math.min(pz1, zb);
        if (b <= a) continue;
        const y1 = y0 + (top - y0) * (S.crate ? 0.45 + ((h >> 4) % 20) / 100 : 0.62 + ((h >> 4) % 35) / 100);
        if (a === pz0) {
          quad(c, [project(X, y0, a), project(X, y1, a), project(Xp, y1, a), project(Xp, y0, a)], S.pcold[ci]);
        }
        wallQuad(c, Xp, y0, y1, a, b, S.pcol[ci]);
        if (S.crate) {
          // Gemüse liegt in Holzkisten: runde Früchte obendrauf
          for (let q = a + 0.15; q < b - 0.1; q += 0.28) {
            const f = project(Xp, y1, q);
            if (f) {
              c.fillStyle = S.pcol[(ci + ((q * 7) | 0)) % S.pcol.length];
              ellipse(c, f[0], f[1], f[2] * 0.13, f[2] * 0.1);
              c.fill();
            }
          }
        } else if (za < 13 && b - a > 0.3) {
          const ym = y0 + (y1 - y0) * 0.38;
          const yn = y0 + (y1 - y0) * 0.62;
          wallQuad(c, Xp, ym, yn, a + 0.12, b - 0.12, 'rgba(255,255,255,.55)');
        }
      }
    } else {
      const h = hash(si * 13 + (side > 0 ? 101 : 0), j);
      wallQuad(c, Xp, y0, S.crate ? y0 + (top - y0) * 0.5 : top - 0.12, za, zb, S.pcol[h % S.pcol.length]);
    }
    if (S.crate) {
      wallQuad(c, Xp, y0 - 0.02, y0 + 0.24, za, zb, j % 2 ? '#b9864f' : '#c99a62');
    }
  }
}

// Regalkanten mit Preisschildern (Aktionstag) und Lichterketten (Weihnachten)
function drawShelfEdges(c, { za, zb, d, S, t, X, Xb, near }) {
  for (let j = 1; j < 6; j++) {
    const y = SHELF_LEVELS[j];
    wallQuad(c, Xb, y - 0.06, y + 0.02, za, zb, S.edge);
    if (near) wallQuad(c, Xb, y - 0.06, y - 0.025, za, zb, S.stripe);
    // Aktionstag: rote Preisschilder
    if (S.tags && near) {
      for (let q = Math.ceil((za + d) / 0.9) * 0.9 - d; q < zb - 0.2; q += 0.9) {
        if (hash(Math.round((q + d) * 10), j) % 3 === 0) {
          wallQuad(c, Xb, y - 0.04, y + 0.16, q, q + 0.22, '#e63946');
        }
      }
    }
    // Weihnachten: Lichterketten
    if (S.lights && za < 40) {
      for (let q = Math.ceil((za + d) / 0.55) * 0.55 - d; q < zb; q += 0.55) {
        const f = project(Xb, y + 0.03, q);
        if (!f) continue;
        const n = Math.round((q + d) / 0.55) + j;
        const lc = Array.isArray(S.lights) ? S.lights : ['#ff4d4d', '#ffd23f', '#4dd2ff', '#7dff7a'];
        c.fillStyle = lc[n % lc.length];
        const a0 = c.globalAlpha;
        c.globalAlpha = a0 * (0.55 + 0.45 * Math.sin(t * 4 + n));
        circle(c, f[0], f[1], Math.max(1.2, f[2] * 0.035));
        c.globalAlpha = a0;
      }
    }
  }
  if (S.lights) {
    wallQuad(c, X, SHELF_H - 0.02, SHELF_H + 0.14, za, zb, S.lstrip || '#ffffff');
  }
}

// Drogerie: leuchtende grüne Apothekenkreuze an der Wand über den Regalen
function drawPharmacyCross(c, { si, d, X }) {
  const zc = si * SHELF_LEN - d + SHELF_LEN / 2;
  if (zc > camera.n + 0.5) {
    const q = (y0, y1, z0, z1, col) => wallQuad(c, X, y0, y1, z0, z1, col);
    q(4.06, 4.54, zc - 0.3, zc + 0.3, 'rgba(47,179,138,.18)');
    q(4.12, 4.48, zc - 0.07, zc + 0.07, '#2fb38a');
    q(4.25, 4.35, zc - 0.19, zc + 0.19, '#2fb38a');
  }
}

// Bayram: farbige Laternen hängen über den Regalen
function drawShelfLantern(c, { side, si, d, t }) {
  const z = si * SHELF_LEN - d + SHELF_LEN / 2;
  const x = side * (AISLE_HALF - 0.85);
  const top = project(x, CEILING_H, z);
  const f = project(x, 3.95, z);
  if (top && f && z > camera.n + 0.5) {
    c.strokeStyle = '#8a6d2f';
    c.lineWidth = Math.max(1, f[2] * 0.012);
    c.beginPath();
    c.moveTo(top[0], top[1]);
    c.lineTo(f[0], f[1]);
    c.stroke();
    c.save();
    c.translate(f[0], f[1]);
    const k = f[2] * 0.42;
    c.scale(k, k);
    drawLantern(c, ['#c8102e', '#14918c', '#d4a017', '#8f50d9'][(si >> 1) % 4], t + si);
    c.restore();
  }
}

// Kühlecke: Glastüren mit Rahmen und Frost
function drawGlassDoors(c, { side, si, za, zb, d, near }) {
  const Xg = side * (AISLE_HALF - 0.47);
  wallQuad(c, Xg, 0.13, 3.5, za, zb, 'rgba(225,242,255,.3)');
  wallQuad(c, Xg, 0.13, 0.55, za, zb, 'rgba(255,255,255,.35)');
  if (near) {
    for (const fz of [si * SHELF_LEN - d, si * SHELF_LEN - d + SHELF_LEN / 2]) {
      const a = Math.max(fz, za);
      const b = Math.min(fz + 0.07, zb);
      if (b > a) wallQuad(c, Xg, 0.13, 3.5, a, b, '#9fb6c8');
    }
  }
}

// Gemüse-Markt: feiner Sprühnebel über den Kisten
function drawMist(c, { side, si, d, t, Xp }) {
  const f = project(Xp - side * 0.1, 3.0, si * SHELF_LEN - d + SHELF_LEN / 2);
  if (f) {
    c.fillStyle = `rgba(255,255,255,${0.16 + 0.1 * Math.sin(t * 2 + si)})`;
    ellipse(c, f[0], f[1], f[2] * 0.75, f[2] * 0.3);
    c.fill();
  }
}

// Ein Stück Regalwand. side: -1 links, 1 rechts; si: Nummer; za/zb: Anfang und Ende; d: gefahrene Strecke; S: Themenbereich
function drawShelf(c, side, si, za, zb, d, S, t) {
  const X = side * AISLE_HALF;
  const Xb = side * (AISLE_HALF - 0.5);
  const Xp = side * (AISLE_HALF - 0.44);
  const near = za < 30; // nah genug für Einzelheiten
  const shelf = { side, si, za, zb, d, S, t, X, Xb, Xp, near };
  wallQuad(c, X, 0, SHELF_H, za, zb, S.wall);
  wallQuad(c, X, SHELF_H, CEILING_H, za, zb, S.upper);
  wallQuad(c, X, SHELF_H + 0.25, SHELF_H + 0.4, za, zb, S.stripe);
  wallQuad(c, Xb, 0, 0.13, za, zb, '#7f8a9c');
  drawShelfGoods(c, shelf);
  drawShelfEdges(c, shelf);
  if (S.kreuz && za < 40 && (si + (side > 0 ? 2 : 0)) % 4 === 0) drawPharmacyCross(c, shelf);
  if (S.fener && za < 44 && (si + (side > 0 ? 1 : 0)) % 3 === 0) drawShelfLantern(c, shelf);
  if (S.glass) drawGlassDoors(c, shelf);
  if (S.mist && quality > 1 && near && si % 3 === 0) drawMist(c, shelf);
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
  const TZ = 1.6;
  const cols = 6;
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
  // Bayram-Basar: rote Orientteppiche im Gang
  for (const [a, b, S] of spans) {
    if (S.teppich) {
      const g = segmentAt(st, d + a);
      drawCarpets(c, d, zN, zF, g ? g.s - d : a, g ? g.e - d : b);
    }
  }
  // Regale links und rechts, von fern nach nah
  const s0 = Math.floor((d + zF) / SHELF_LEN);
  const s1 = Math.floor((d + zN) / SHELF_LEN);
  for (let si = s0; si >= s1; si--) {
    const za = Math.max(si * SHELF_LEN - d, zN);
    const zb = Math.min((si + 1) * SHELF_LEN - d, zF);
    if (zb <= za) continue;
    const S = STAGES[stageAt(st, si * SHELF_LEN + SHELF_LEN / 2)];
    drawShelf(c, -1, si, za, zb, d, S, st.t);
    drawShelf(c, 1, si, za, zb, d, S, st.t);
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

// roter Orientteppich: Bordüre mit Goldlinien, Medaillon in der Mitte, Fransen an den Enden
function drawCarpets(c, d, zN, zF, gs, ge) {
  const TL = 9;
  const TP = 10.5;
  const W0 = 1.55;
  const Y = 0.006;
  const q = (x0, x1, z0, z1, col) => {
    z0 = Math.max(z0, zN);
    z1 = Math.min(z1, zF);
    if (z1 > z0) floorQuad(c, x0, x1, Y, z0, z1, col);
  };
  const dia = (x, z, hx, hz, col) => {
    if (z - hz < zN || z + hz > zF) return;
    quad(c, [project(x, Y, z - hz), project(x + hx, Y, z), project(x, Y, z + hz), project(x - hx, Y, z)], col);
  };
  for (let s0 = Math.ceil((d + Math.max(gs + 1, zN - TL)) / TP) * TP - d; s0 < Math.min(zF, ge - 1 - TL); s0 += TP) {
    const e0 = s0 + TL;
    const zc = s0 + TL / 2;
    q(-W0, W0, s0, e0, '#a4161a');
    // Bordüre aussen und an den Enden
    for (const sg of [-1, 1]) {
      q(sg * W0, sg * (W0 - 0.28), s0, e0, '#1d2a5b');
      q(sg * (W0 - 0.06), sg * (W0 - 0.1), s0 + 0.06, e0 - 0.06, '#e0a526');
      q(sg * (W0 - 0.32), sg * (W0 - 0.36), s0 + 0.32, e0 - 0.32, '#e0a526');
    }
    q(-W0, W0, s0, s0 + 0.28, '#1d2a5b');
    q(-W0, W0, e0 - 0.28, e0, '#1d2a5b');
    q(-W0 + 0.32, W0 - 0.32, s0 + 0.32, s0 + 0.36, '#e0a526');
    q(-W0 + 0.32, W0 - 0.32, e0 - 0.36, e0 - 0.32, '#e0a526');
    // Fransen
    if (quality > 1 && s0 < 24) {
      for (const [z0, z1] of [
        [s0 - 0.2, s0],
        [e0, e0 + 0.2],
      ]) {
        for (let k = 0; k < 10; k++) {
          const x = -W0 + 0.08 + (k * (2 * W0 - 0.16)) / 9;
          q(x - 0.04, x + 0.04, z0, z1, '#f3e6c4');
        }
      }
    } else {
      q(-W0 + 0.05, W0 - 0.05, s0 - 0.18, s0, '#f3e6c4');
      q(-W0 + 0.05, W0 - 0.05, e0, e0 + 0.18, '#f3e6c4');
    }
    // Medaillon
    dia(0, zc, 1, 2.7, '#1d2a5b');
    dia(0, zc, 0.84, 2.25, '#e0a526');
    dia(0, zc, 0.74, 2.02, '#7a1216');
    dia(0, zc, 0.46, 1.25, '#1d2a5b');
    dia(0, zc, 0.3, 0.8, '#e0a526');
    dia(0, zc, 0.12, 0.32, '#f3e6c4');
    // kleine Motive an den Enden und in den Ecken
    for (const z of [s0 + 1.15, e0 - 1.15]) {
      dia(0, z, 0.34, 0.5, '#1d2a5b');
      dia(0, z, 0.13, 0.2, '#e0a526');
      for (const x of [-0.82, 0.82]) dia(x, z + (z < zc ? 0.55 : -0.55), 0.16, 0.34, '#e0a526');
    }
  }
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
  drawTextOn(c, S.n, A[0] + w / 2, A[1] + h * 0.45, Math.min(h * 0.5, (w * 1.6) / Math.max(8, S.n.length)), '#fff');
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
    drawTextOn(c, `★ REKORD ${d} m`, A[0] + w2 / 2, A[1] + h * 0.52, Math.min(h * 0.55, w2 / 7), '#14213d');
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
  drawTextOn(c, name, A[0] + w / 2, A[1] + h * 0.44, Math.min(h * 0.46, (w * 1.6) / Math.max(6, name.length)), '#fff');
  c.globalAlpha = 1;
}
