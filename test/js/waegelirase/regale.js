// Wägelirase: Regalwände links und rechts mit Ware, Preisschildern und Schmuck je Themenbereich
import { clamp, hash } from '../kern/helfer.js';
import { quality, dpr } from '../kern/leinwand.js';
import { circle, ellipse } from '../zeichnen/formen.js';
import { AISLE_HALF, SHELF_H, CEILING_H, SHELF_LEN } from './regeln.js';
import { camera, project, quad, wallQuad, floorQuad } from './kamera.js';
import { drawLantern } from './sammeln.js';
import { drawGoods, goodsSize } from './ware.js';

// Höhe der Regalböden
const SHELF_LEVELS = [0.13, 0.8, 1.47, 2.14, 2.81, 3.48];

// bis zu dieser Entfernung (m) sieht man einzelne Produkte, je nach Grafikqualität
const DETAIL_FAR = [5, 8, 12];

// Zwei Kartons nebeneinander mit Etikett, dazu die Stirnseite, die man von vorn sieht
function drawBoxes(c, { X, Xp }, { pz0, pz1, a, b, y0, y1, ci, S }) {
  const n = 2;
  const step = (pz1 - pz0) / n;
  const h = y1 - y0;
  for (let k = n - 1; k >= 0; k--) {
    const z0 = Math.max(pz0 + k * step, a);
    const z1 = Math.min(pz0 + (k + 1) * step - 0.03, b);
    if (z1 <= z0) continue;
    quad(c, [project(X, y0, z0), project(X, y1, z0), project(Xp, y1, z0), project(Xp, y0, z0)], S.pcold[ci]);
    wallQuad(c, Xp, y0, y1, z0, z1, S.pcol[ci]);
    if (z1 - z0 < step * 0.6) continue;
    wallQuad(c, Xp, y0 + h * 0.32, y0 + h * 0.72, z0 + 0.06, z1 - 0.06, S.pcoll[ci]);
    wallQuad(c, Xp, y0 + h * 0.46, y0 + h * 0.58, z0 + 0.12, z1 - 0.12, S.pcold[ci]);
    wallQuad(c, Xp, y0, y0 + h * 0.1, z0, z1, 'rgba(0,0,0,.14)');
  }
}

// Flaschen, Dosen usw. in einer Reihe, von hinten nach vorn
function drawGoodsRow(c, { side }, { kind, pz0, pz1, a, b, y0, ci, S }) {
  const g = goodsSize(kind);
  const x = side * (AISLE_HALF - 0.45 + g.w / 2);
  const n = Math.floor((pz1 - pz0) / (g.w + 0.02));
  const step = (pz1 - pz0) / n;
  for (let k = n - 1; k >= 0; k--) {
    const z = pz0 + (k + 0.5) * step;
    if (z < a || z > b) continue;
    const p = project(x, y0, z);
    if (!p || Math.abs(p[0] - camera.w / 2) > camera.w / 2 + g.w * p[2]) continue;
    drawGoods(c, kind, S.pcol[ci], p[0], p[1], p[2], dpr);
  }
}

// Gemüse in Holzkisten: runde Früchte obendrauf. Sie hängen fest an ihrer Kiste (pz0) und haben pro Kiste
// eine Farbe, sonst flackern die Regale beim Fahren.
function drawFruits(c, { Xp, blur }, { pz0, pz1, a, b, y0, y1, ci, S, detail }) {
  wallQuad(c, Xp, y0, y1 + 0.02, a, b, S.pcol[ci]);
  const n = Math.floor((pz1 - pz0) / 0.3);
  const step = (pz1 - pz0) / n;
  for (let k = n - 1; k >= 0; k--) {
    const q = pz0 + (k + 0.5) * step;
    const f = q > a && q < b && project(Xp, y1, q);
    if (!f) continue;
    c.fillStyle = S.pcol[ci];
    circle(c, f[0], f[1], f[2] * 0.15);
    if (detail) {
      c.fillStyle = `rgba(255,255,255,${0.26 * (1 - blur)})`;
      circle(c, f[0] - f[2] * 0.045, f[1] - f[2] * 0.055, f[2] * 0.045);
    }
  }
}

// Ware auf den fünf Regalböden: nah einzelne Produkte, weiter weg Blöcke, in der Ferne nur ein Streifen
function drawShelfGoods(c, shelf) {
  const { side, si, za, zb, d, S, Xp, near } = shelf;
  const far = DETAIL_FAR[quality];
  const detail = za < far;
  // Produkte blenden in der Ferne weich ein
  const blur = Math.max(shelf.blur, clamp((za - far + 3) / 3, 0, 1));
  for (let j = 0; j < 5; j++) {
    const y0 = SHELF_LEVELS[j] + 0.03;
    const top = SHELF_LEVELS[j + 1] - 0.1;
    if (near) {
      for (let k = 1; k >= 0; k--) {
        const h = hash(si * 13 + k * 5 + (side > 0 ? 101 : 0), j);
        const ci = h % S.pcol.length;
        const pz0 = si * SHELF_LEN - d + 0.1 + k * 1.27;
        const pz1 = pz0 + 1.02 + ((h >> 8) % 20) / 100;
        const a = Math.max(pz0, za);
        const b = Math.min(pz1, zb);
        if (b <= a) continue;
        const kind = S.crate ? '' : S.goods[(h >> 12) % S.goods.length];
        const tall = kind ? goodsSize(kind).h + (goodsSize(kind).stack || 0) : 0;
        let y1 = y0 + (tall || (top - y0) * (0.66 + ((h >> 4) % 30) / 100));
        if (S.crate) y1 = y0 + (top - y0) * (0.5 + ((h >> 4) % 16) / 100);
        const goods = { kind, pz0, pz1, a, b, y0, y1, ci, S, detail };
        if (S.crate) drawFruits(c, shelf, goods);
        else {
          // bei Tempo verschwimmen die Einzelheiten zu einer ruhigen Fläche
          if (!detail || blur > 0) wallQuad(c, Xp, y0, y1, a, b, S.pcol[ci]);
          if (!detail) continue;
          const alpha = c.globalAlpha;
          c.globalAlpha = alpha * (1 - blur);
          if (kind) drawGoodsRow(c, shelf, goods);
          else drawBoxes(c, shelf, goods);
          c.globalAlpha = alpha;
        }
      }
    } else {
      const h = hash(si * 13 + (side > 0 ? 101 : 0), j);
      wallQuad(c, Xp, y0, S.crate ? y0 + (top - y0) * 0.5 : top - 0.12, za, zb, S.pcol[h % S.pcol.length]);
    }
    if (S.crate) {
      wallQuad(c, Xp, y0 - 0.02, y0 + 0.24, za, zb, j % 2 ? '#b9864f' : '#c99a62');
      if (detail) wallQuad(c, Xp, y0 + 0.09, y0 + 0.115, za, zb, 'rgba(80,45,15,.35)');
    }
  }
}

// Rückwand mit Schatten unter jedem Boden und die Böden selbst: das gibt den Regalen Tiefe
function drawShelfBoards(c, { za, zb, S, X, Xb }) {
  for (let j = 0; j < 5; j++) {
    const y = SHELF_LEVELS[j];
    const top = SHELF_LEVELS[j + 1];
    wallQuad(c, X, top - 0.2, top, za, zb, 'rgba(20,28,50,.28)');
    if (y < camera.camY) floorQuad(c, X, Xb, y + 0.02, za, zb, S.board);
  }
}

// Preisschilder an den Regalkanten, viele weiss, einige gelb
function drawPriceTags(c, { side, za, zb, d, Xb }) {
  const gap = 1.3;
  for (let j = 1; j < 6; j++) {
    const y = SHELF_LEVELS[j];
    for (let n = Math.ceil((za + d) / gap); n * gap - d < zb - 0.2; n++) {
      const q = n * gap - d;
      const h = hash(n, j + (side > 0 ? 9 : 0));
      const promo = h % 3 === 0;
      wallQuad(c, Xb, y - 0.085, y + 0.045, q, q + 0.26, promo ? '#ffe08a' : '#fbfaf5');
      if (q < 7) wallQuad(c, Xb, y - 0.045, y - 0.005, q + 0.05, q + 0.21, promo ? '#d9605f' : '#8089a0');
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
    c.fillStyle = `rgba(255,255,255,${0.14 + 0.03 * Math.sin(t + si)})`;
    ellipse(c, f[0], f[1], f[2] * 0.75, f[2] * 0.3);
    c.fill();
  }
}

// Ein Stück Regalwand. side: -1 links, 1 rechts; si: Nummer; za/zb: Anfang und Ende; st: Spielstand; S: Themenbereich
export function drawShelf(c, side, si, za, zb, st, S) {
  const d = st.dist;
  const t = st.t;
  // Bewegungsunschärfe: 0 = scharf, wächst mit dem Tempo (m/s)
  const blur = clamp(((st.v || 0) - 5) * 0.055, 0, 0.65);
  const X = side * AISLE_HALF;
  const Xb = side * (AISLE_HALF - 0.5);
  const Xp = side * (AISLE_HALF - 0.44);
  const near = za < 30; // nah genug für Einzelheiten
  const shelf = { side, si, za, zb, d, S, t, X, Xb, Xp, near, blur };
  wallQuad(c, X, 0, SHELF_H, za, zb, S.wall);
  wallQuad(c, X, SHELF_H, CEILING_H, za, zb, S.upper);
  wallQuad(c, X, SHELF_H + 0.25, SHELF_H + 0.4, za, zb, S.stripe);
  wallQuad(c, Xb, 0, 0.13, za, zb, '#7f8a9c');
  if (za < DETAIL_FAR[quality] + 4) drawShelfBoards(c, shelf);
  drawShelfGoods(c, shelf);
  drawShelfEdges(c, shelf);
  if (za < DETAIL_FAR[quality] && !S.glass && !S.crate) drawPriceTags(c, shelf);
  if (S.kreuz && za < 40 && (si + (side > 0 ? 2 : 0)) % 4 === 0) drawPharmacyCross(c, shelf);
  if (S.fener && za < 44 && (si + (side > 0 ? 1 : 0)) % 3 === 0) drawShelfLantern(c, shelf);
  if (S.glass) drawGlassDoors(c, shelf);
  if (S.mist && quality > 1 && near && si % 3 === 0) drawMist(c, shelf);
}
