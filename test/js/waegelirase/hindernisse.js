// Wägelirase: Hindernisse zeichnen
import { clamp } from '../kern/helfer.js';
import { shade } from '../kern/farben.js';
import { run } from '../kern/zustand.js';
import { circle, ellipse, poly, roundRect, linearGradient, glow, drawSignText } from '../zeichnen/formen.js';
import { drawItem } from '../zeichnen/artikel.js';
import { LANE_W, VIEW_FAR, AISLE_HALF, CEILING_H, obstacleX, ROOF_H } from './regeln.js';
import { camera, project, quad, floorQuad } from './kamera.js';

// Kasten mit sichtbaren Flächen, gibt das Bildschirm-Rechteck der Vorderseite zurück
function drawBox(c, x0, x1, y0, y1, z0, z1, cf, ct, cs) {
  const A = project(x0, y1, z0);
  const B = project(x1, y1, z0);
  const C = project(x1, y0, z0);
  const D = project(x0, y0, z0);
  if (!A || !C) return null;
  const A2 = project(x0, y1, z1);
  const B2 = project(x1, y1, z1);
  const C2 = project(x1, y0, z1);
  const D2 = project(x0, y0, z1);
  if (x1 < camera.camX) quad(c, [B, B2, C2, C], cs);
  else if (x0 > camera.camX) quad(c, [A, A2, D2, D], cs);
  if (y1 < camera.camY) quad(c, [A, B, B2, A2], ct);
  quad(c, [A, B, C, D], cf);
  return { x: A[0], y: A[1], w: B[0] - A[0], h: D[1] - A[1], s: A[2] };
}

function drawShadow(c, x0, x1, z0, z1) {
  floorQuad(c, x0 - 0.08, x1 + 0.08, 0, z0 - 0.08, z1 + 0.08, 'rgba(0,0,0,.13)');
}

// Eine Zeichnung je Hindernis; box = { c, o, cx: Mitte, hw: halbe Breite, z0/z1: vorne/hinten }
const OBSTACLES = {
  regal({ c, o, cx, hw, z0, z1 }) {
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    const r = drawBox(c, cx - hw, cx + hw, 0, 2.05, z0, z1, '#8e98a8', '#6f7a8b', '#7b8697');
    if (r) {
      const ins = r.s * 0.06;
      c.fillStyle = '#e9edf2';
      c.fillRect(r.x + ins, r.y + ins, r.w - 2 * ins, r.h - ins * 2.4);
      [0.12, 0.6, 1.08, 1.56].forEach((y, j) => {
        const by = project(cx, y, z0)[1];
        c.fillStyle = '#b7bfcb';
        c.fillRect(r.x + ins, by - r.s * 0.045, r.w - 2 * ins, r.s * 0.06);
        c.fillStyle = '#ff8c1a';
        c.fillRect(r.x + ins, by - r.s * 0.005, r.w - 2 * ins, r.s * 0.022);
        for (let k = 0; k < 3; k++) {
          const px = r.x + ins + ((k + 0.5) * (r.w - 2 * ins)) / 3;
          c.save();
          c.translate(px, by - r.s * 0.19);
          const sc = r.s * 0.4;
          c.scale(sc, sc);
          drawItem(c, o.it[j * 3 + k]);
          c.restore();
        }
      });
    }
  },

  wagen({ c, cx, hw, z0, z1 }) {
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    for (const [wx, wz] of [
      [cx - hw + 0.1, z1 - 0.2],
      [cx + hw - 0.1, z1 - 0.2],
    ]) {
      const p = project(wx, 0.07, wz);
      if (p) {
        c.fillStyle = '#2b2f36';
        circle(c, p[0], p[1], p[2] * 0.07);
      }
    }
    const r = drawBox(
      c,
      cx - hw,
      cx + hw,
      0.14,
      1.1,
      z0,
      z1,
      'rgba(200,207,218,.93)',
      '#5a6372',
      'rgba(176,185,198,.95)',
    );
    const sx = cx + hw < camera.camX ? cx + hw : cx - hw > camera.camX ? cx - hw : null;
    c.strokeStyle = 'rgba(85,95,110,.55)';
    c.lineWidth = 1;
    c.beginPath();
    if (sx !== null) {
      for (let z = z0 + 0.2; z < z1; z += 0.24) {
        const a = project(sx, 0.14, z);
        const b = project(sx, 1.1, z);
        if (a && b) {
          c.moveTo(a[0], a[1]);
          c.lineTo(b[0], b[1]);
        }
      }
      for (const y of [0.45, 0.78]) {
        const a = project(sx, y, z0);
        const b = project(sx, y, z1);
        if (a && b) {
          c.moveTo(a[0], a[1]);
          c.lineTo(b[0], b[1]);
        }
      }
    }
    // Griffe der ineinandergeschobenen Wägeli auf dem Deckel
    c.stroke();
    for (let z = z0 + 0.9; z < z1; z += 0.85) {
      const a = project(cx - hw, 1.13, z);
      const b = project(cx + hw, 1.13, z);
      if (a && b) {
        c.strokeStyle = '#e8730a';
        c.lineWidth = Math.max(1.5, a[2] * 0.05);
        c.beginPath();
        c.moveTo(a[0], a[1]);
        c.lineTo(b[0], b[1]);
        c.stroke();
      }
    }
    if (r) {
      c.strokeStyle = 'rgba(85,95,110,.7)';
      c.lineWidth = Math.max(1, r.s * 0.014);
      c.beginPath();
      for (let k = 1; k < 8; k++) {
        const x = r.x + (r.w * k) / 8;
        c.moveTo(x, r.y);
        c.lineTo(x, r.y + r.h);
      }
      for (let k = 1; k < 5; k++) {
        const y = r.y + (r.h * k) / 5;
        c.moveTo(r.x, y);
        c.lineTo(r.x + r.w, y);
      }
      c.stroke();
      c.fillStyle = '#ff8c1a';
      roundRect(c, r.x - r.s * 0.04, r.y - r.s * 0.09, r.w + r.s * 0.08, r.s * 0.08, r.s * 0.04);
      c.fill();
      for (const wx of [cx - hw + 0.1, cx + hw - 0.1]) {
        const p = project(wx, 0.07, z0);
        if (p) {
          c.fillStyle = '#2b2f36';
          circle(c, p[0], p[1], p[2] * 0.075);
          c.fillStyle = '#9aa3b2';
          circle(c, p[0], p[1], p[2] * 0.03);
        }
      }
    }
  },

  karton({ c, cx, hw, z0, z1 }) {
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    const pr = drawBox(c, cx - hw - 0.03, cx + hw + 0.03, 0, 0.14, z0, z1, '#c8a165', '#dcb87c', '#a98547');
    if (pr) {
      c.fillStyle = 'rgba(70,45,15,.55)';
      for (const f of [0.18, 0.62]) c.fillRect(pr.x + pr.w * f, pr.y + pr.h * 0.35, pr.w * 0.2, pr.h * 0.65);
    }
    const r = drawBox(c, cx - hw, cx + hw, 0.14, 0.8, z0 + 0.03, z1 - 0.03, '#c98f52', '#e0b077', '#aa7440');
    if (r) {
      c.fillStyle = 'rgba(90,50,20,.4)';
      c.fillRect(r.x, r.y + r.h * 0.5, r.w, Math.max(1, r.s * 0.014));
      c.fillRect(r.x + r.w * 0.5, r.y, Math.max(1, r.s * 0.014), r.h);
      c.fillStyle = 'rgba(240,210,160,.85)';
      c.fillRect(r.x + r.w * 0.22, r.y, r.w * 0.07, r.h * 0.5);
      c.fillRect(r.x + r.w * 0.72, r.y, r.w * 0.07, r.h * 0.5);
      c.strokeStyle = 'rgba(70,40,15,.7)';
      c.lineWidth = Math.max(1, r.s * 0.016);
      c.beginPath();
      for (const bx of [0.06, 0.13]) {
        const x = r.x + r.w * bx;
        const y = r.y + r.h * 0.62;
        c.moveTo(x, y + r.h * 0.22);
        c.lineTo(x, y);
        c.moveTo(x - r.w * 0.025, y + r.h * 0.07);
        c.lineTo(x, y);
        c.lineTo(x + r.w * 0.025, y + r.h * 0.07);
      }
      c.stroke();
    }
  },

  rampe({ c, o, zr, cx, hw, z0, z1 }) {
    // gelbe Auffahrtsrampe, führt auf das Dach der Wägeli-Schlange
    const x0 = cx - hw;
    const x1 = cx + hw;
    const ya = (ROOF_H * (z0 - zr)) / o.len;
    const sx = x1 < camera.camX ? x1 : x0 > camera.camX ? x0 : null;
    if (sx !== null) {
      quad(c, [project(sx, 0, z0), project(sx, ya, z0), project(sx, ROOF_H, z1), project(sx, 0, z1)], '#c99a12');
    }
    if (
      quad(c, [project(x0, ya, z0), project(x1, ya, z0), project(x1, ROOF_H, z1), project(x0, ROOF_H, z1)], '#ffd23f')
    ) {
      for (let k = 1; k < 7; k++) {
        const z = zr + (o.len * k) / 7;
        if (z <= z0) continue;
        const y = (ROOF_H * k) / 7;
        const a = project(x0 + 0.05, y, z);
        const b = project(cx, y + 0.07, z + 0.25);
        const d2 = project(x1 - 0.05, y, z);
        if (a && b && d2) {
          c.strokeStyle = 'rgba(20,33,61,.55)';
          c.lineWidth = Math.max(1.5, b[2] * 0.06);
          c.beginPath();
          c.moveTo(a[0], a[1]);
          c.lineTo(b[0], b[1]);
          c.lineTo(d2[0], d2[1]);
          c.stroke();
        }
      }
      for (const x of [x0, x1]) {
        const a = project(x, ya, z0);
        const b = project(x, ROOF_H, z1);
        if (a && b) {
          c.strokeStyle = '#ff8c1a';
          c.lineWidth = Math.max(1.5, b[2] * 0.05);
          c.beginPath();
          c.moveTo(a[0], a[1]);
          c.lineTo(b[0], b[1]);
          c.stroke();
        }
      }
    }
  },

  pizza({ c, cx, hw, z0, z1 }) {
    // Turm aus tiefgekühlten Pizzaschachteln
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    for (let k = 0; k < 9; k++) {
      const col = ['#e63946', '#f4f1ea', '#ffd23f'][k % 3];
      const off = k % 2 ? 0.03 : -0.03;
      const r = drawBox(
        c,
        cx - hw + off + 0.02,
        cx + hw + off - 0.02,
        k * 0.21,
        k * 0.21 + 0.19,
        z0 + 0.03,
        z1 - 0.03,
        col,
        shade(col, 1.08),
        shade(col, 0.78),
      );
      if (r && k % 3 === 0 && r.h > 5) {
        drawSignText(c, 'PIZZA', r.x + r.w / 2, r.y + r.h * 0.5, r.h * 0.58, r.w * 0.7, '#fff');
      }
    }
    const t = project(cx - hw, 1.89, z0);
    const bm = project(cx + hw, 0, z0);
    if (t && bm) {
      c.fillStyle = 'rgba(235,247,255,.22)';
      c.fillRect(t[0], t[1], bm[0] - t[0], bm[1] - t[1]);
    }
  },

  truhe({ c, o, zr, cx, hw, z0, z1 }) {
    // Glacé-Truhe mit Glasdeckel
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    const r = drawBox(c, cx - hw, cx + hw, 0, 0.85, z0, z1, '#f4f7fb', '#cfe6f7', '#dfe6ee');
    for (let k = 5; k >= 0; k--) {
      const zz = zr + 0.2 + (k * (o.len - 0.4)) / 5;
      if (zz < z0) continue;
      for (const dx of [-0.2, 0.18]) {
        const q = project(cx + dx, 0.86, zz);
        if (q) {
          c.fillStyle = ['#f4a6c8', '#ffd23f', '#8b5a2b', '#a7c957', '#ffffff', '#e63946'][
            (k * 2 + (dx > 0 ? 1 : 0)) % 6
          ];
          roundRect(c, q[0] - q[2] * 0.1, q[1] - q[2] * 0.04, q[2] * 0.2, q[2] * 0.08, q[2] * 0.02);
          c.fill();
        }
      }
    }
    if (r) {
      c.fillStyle = '#2f9fe0';
      c.fillRect(r.x, r.y + r.h * 0.16, r.w, r.h * 0.14);
      drawSignText(c, 'GLACÉ', r.x + r.w / 2, r.y + r.h * 0.6, r.h * 0.24, r.w * 0.76, '#1f6fb8');
      c.fillStyle = '#9aa3b2';
      c.fillRect(r.x, r.y + r.h * 0.9, r.w, r.h * 0.1);
    }
  },

  kisten({ c, o, zr, cx, hw, z0, z1 }) {
    // gestapelte Gemüsekisten, oben Früchte
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    for (let k = 0; k < 3; k++) {
      const off = [0, 0.05, -0.04][k];
      const y0 = k * 0.63;
      const r = drawBox(
        c,
        cx - hw + off,
        cx + hw + off,
        y0,
        y0 + 0.6,
        z0 + 0.02,
        z1 - 0.02,
        '#c99a62',
        '#b9864f',
        '#a8794a',
      );
      if (r) {
        c.fillStyle = 'rgba(90,55,20,.45)';
        for (const f of [0.33, 0.66]) c.fillRect(r.x, r.y + r.h * f, r.w, Math.max(1, r.h * 0.06));
        c.fillRect(r.x + r.w * 0.04, r.y, Math.max(1, r.w * 0.05), r.h);
        c.fillRect(r.x + r.w * 0.91, r.y, Math.max(1, r.w * 0.05), r.h);
      }
    }
    for (let k = 4; k >= 0; k--) {
      const zz = zr + 0.15 + (k * (o.len - 0.3)) / 4;
      if (zz < z0) continue;
      for (const dx of [-0.25, 0, 0.25]) {
        const q = project(cx + dx - 0.04, 1.92, zz);
        if (q) {
          c.fillStyle = o.fc || '#e63946';
          circle(c, q[0], q[1], q[2] * 0.11);
          c.fillStyle = 'rgba(255,255,255,.4)';
          circle(c, q[0] - q[2] * 0.03, q[1] - q[2] * 0.03, q[2] * 0.035);
        }
      }
    }
  },

  melone({ c, o, zr, cx }) {
    // Wassermelone rollt quer über die Spuren
    const zc = zr + o.len / 2;
    const q = project(cx, 0.42, zc);
    const g = project(cx, 0, zc);
    if (q && g) {
      const r = q[2] * 0.42;
      c.fillStyle = 'rgba(0,0,0,.2)';
      ellipse(c, g[0], g[1], r * 1.1, r * 0.28);
      c.fill();
      c.fillStyle = '#4caf50';
      circle(c, q[0], q[1], r);
      c.save();
      c.translate(q[0], q[1]);
      c.rotate(o.rot || 0);
      c.strokeStyle = '#1b5e20';
      c.lineWidth = r * 0.12;
      for (const a of [0.22, 0.58, 0.88]) {
        c.beginPath();
        c.ellipse(0, 0, r * a, r * 0.97, 0, 0, 7);
        c.stroke();
      }
      c.restore();
      c.fillStyle = 'rgba(255,255,255,.3)';
      ellipse(c, q[0] - r * 0.35, q[1] - r * 0.4, r * 0.28, r * 0.16, -0.6);
      c.fill();
    }
  },

  palette({ c, cx, hw, z0, z1 }) {
    // Palettenberg mit Aktionsschild
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    drawBox(c, cx - hw - 0.03, cx + hw + 0.03, 0, 0.14, z0, z1, '#c8a165', '#dcb87c', '#a98547');
    const pcs = ['#c98f52', '#d9a066', '#b97b42'];
    for (let k = 0; k < 3; k++) {
      const r = drawBox(
        c,
        cx - hw + 0.02,
        cx + hw - 0.02,
        0.14 + k * 0.6,
        0.72 + k * 0.6,
        z0 + 0.03,
        z1 - 0.03,
        pcs[k],
        shade(pcs[k], 1.12),
        shade(pcs[k], 0.8),
      );
      if (r) {
        c.fillStyle = 'rgba(90,50,20,.35)';
        c.fillRect(r.x, r.y + r.h * 0.48, r.w, Math.max(1, r.h * 0.05));
      }
    }
    const A = project(cx - hw * 0.75, 1.62, z0);
    const B = project(cx + hw * 0.75, 0.98, z0);
    if (A && B) {
      const h = B[1] - A[1];
      c.fillStyle = '#e63946';
      roundRect(c, A[0], A[1], B[0] - A[0], h, h * 0.15);
      c.fill();
      drawSignText(c, '%', (A[0] + B[0]) / 2, A[1] + h * 0.5, h * 0.52, (B[0] - A[0]) * 0.8, '#ffd23f');
    }
  },

  // Putzmaschine von hinten: Tank, gelbe Rundumleuchte, darunter die nasse Spur
  putzer({ c, cx, hw, z0, z1 }) {
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    drawBox(c, cx - hw, cx + hw, 0.03, 0.2, z0 + 0.1, z1, '#2b2f36', '#3a404a', '#1f2329');
    const r = drawBox(
      c,
      cx - hw + 0.05,
      cx + hw - 0.05,
      0.2,
      1.15,
      z0 + 0.12,
      z1 - 0.25,
      '#1f8fd6',
      '#5bb9f0',
      '#1669a3',
    );
    if (r) {
      c.fillStyle = '#f4f7fb';
      c.fillRect(r.x, r.y + r.h * 0.36, r.w, r.h * 0.34);
      drawSignText(c, 'BLITZBLANK', r.x + r.w / 2, r.y + r.h * 0.53, r.h * 0.17, r.w * 0.86, '#1669a3');
      // Warnstreifen
      const n = 8;
      for (let k = 0; k < n; k++) {
        c.fillStyle = k % 2 ? '#14213d' : '#ffd23f';
        c.fillRect(r.x + (r.w * k) / n, r.y + r.h * 0.88, r.w / n + 0.5, r.h * 0.12);
      }
      c.fillStyle = '#ff5a4d';
      for (const f of [0.1, 0.9]) circle(c, r.x + r.w * f, r.y + r.h * 0.19, r.s * 0.055);
    }
    // Abzieher und Räder
    drawBox(c, cx - hw - 0.04, cx + hw + 0.04, 0.02, 0.11, z0, z0 + 0.08, '#14213d', '#2c3a5c', '#0d1628');
    // Lehne und Lenksäule
    drawBox(c, cx - 0.24, cx + 0.24, 1.15, 1.62, z0 + 0.35, z0 + 0.47, '#2b2f36', '#454c58', '#1f2329');
    const a = project(cx + 0.33, 1.15, z0 + 0.3);
    const b = project(cx + 0.33, 1.9, z0 + 0.3);
    if (!a || !b) return;
    c.strokeStyle = '#8a93a3';
    c.lineWidth = Math.max(1, a[2] * 0.035);
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
    const light = 0.5 + 0.5 * Math.sin(run.t * 9);
    glow(c, b[0], b[1], b[2] * 0.5, '#ffb01f', 0.35 + 0.5 * light);
    c.fillStyle = light > 0.5 ? '#ffd76a' : '#ff9c1a';
    roundRect(c, b[0] - b[2] * 0.08, b[1] - b[2] * 0.09, b[2] * 0.16, b[2] * 0.16, b[2] * 0.05);
    c.fill();
  },

  // Rollgitter: senkt sich, während man darauf zufährt, unten bleibt ein Spalt zum Durchducken
  gitter({ c, zr, z0 }) {
    // mit der Rakete ist es noch offen, ganz nah wird es durchsichtig
    const open = run.rakete > 0 ? 1 : clamp((zr - 15) / 26, 0, 1);
    const y0 = 1.25 + 2.3 * open;
    const a = project(-AISLE_HALF + 0.3, CEILING_H, z0);
    const b = project(AISLE_HALF - 0.3, y0, z0);
    if (!a || !b) return;
    const s = a[2];
    const w = b[0] - a[0];
    const near = clamp((zr - 0.3) / 3, 0, 1);
    const al = c.globalAlpha;
    c.globalAlpha = al * near;
    c.fillStyle = 'rgba(70,80,98,.16)';
    c.fillRect(a[0], a[1], w, b[1] - a[1]);
    c.strokeStyle = 'rgba(62,72,90,.75)';
    c.lineWidth = Math.max(0.8, s * 0.018);
    c.beginPath();
    for (let y = b[1] - s * 0.24; y > a[1]; y -= s * 0.24) {
      c.moveTo(a[0], y);
      c.lineTo(b[0], y);
    }
    for (let k = 0; k <= 14; k++) {
      const x = a[0] + (w * k) / 14;
      c.moveTo(x, a[1]);
      c.lineTo(x, b[1]);
    }
    c.stroke();
    // Unterkante mit Warnstreifen, daran das Schild
    c.globalAlpha = al * Math.max(near, 0.45 * clamp((zr + 0.8) / 0.8, 0, 1));
    const h = s * 0.17;
    const n = 18;
    for (let k = 0; k < n; k++) {
      c.fillStyle = k % 2 ? '#14213d' : '#ffd23f';
      c.fillRect(a[0] + (w * k) / n, b[1] - h, w / n + 0.6, h);
    }
    c.globalAlpha = al * near;
    c.fillStyle = '#c81d2b';
    roundRect(c, a[0] + w * 0.29, b[1] - h - s * 0.5, w * 0.42, s * 0.42, s * 0.05);
    c.fill();
    drawSignText(c, 'GESCHLOSSEN', a[0] + w / 2, b[1] - h - s * 0.29, s * 0.16, w * 0.37, '#fff');
    c.globalAlpha = al;
  },

  // Absperrband quer über den Gang
  sperre({ c, z0 }) {
    const xs = [-1.72, -0.575, 0.575, 1.72];
    floorQuad(c, -1.8, 1.8, 0, z0 - 0.05, z0 + 0.12, 'rgba(0,0,0,.12)');
    for (let k = 0; k < 3; k++) {
      const a = project(xs[k], 0.66, z0);
      const b = project(xs[k + 1], 0.66, z0);
      if (!a || !b) return;
      const h = a[2] * 0.15;
      const n = 7;
      for (let i = 0; i < n; i++) {
        c.fillStyle = i % 2 ? '#ffffff' : '#e63946';
        const x = a[0] + ((b[0] - a[0]) * i) / n;
        c.fillRect(x, a[1], (b[0] - a[0]) / n + 0.6, h);
      }
    }
    for (const x of xs) {
      const p = project(x, 0, z0);
      const q = project(x, 0.76, z0);
      const w = p[2] * 0.045;
      c.fillStyle = '#2b2f36';
      ellipse(c, p[0], p[1], p[2] * 0.15, p[2] * 0.045);
      c.fill();
      c.fillRect(p[0] - w, q[1], w * 2, p[1] - q[1]);
      c.fillStyle = '#ffd23f';
      circle(c, q[0], q[1], w * 1.5);
    }
  },

  // gelbes Aufstellschild «Achtung, rutschig»
  warnschild({ c, cx, z0, z1 }) {
    const w = 0.34;
    const zm = (z0 + z1) / 2;
    floorQuad(c, cx - w - 0.05, cx + w + 0.05, 0, z0, z1, 'rgba(0,0,0,.16)');
    quad(
      c,
      [
        project(cx - w, 0, z1),
        project(cx - w * 0.6, 0.78, zm),
        project(cx + w * 0.6, 0.78, zm),
        project(cx + w, 0, z1),
      ],
      '#c99a12',
    );
    const A = [
      project(cx - w, 0, z0),
      project(cx - w * 0.6, 0.8, zm),
      project(cx + w * 0.6, 0.8, zm),
      project(cx + w, 0, z0),
    ];
    if (!quad(c, A, '#ffd23f')) return;
    c.strokeStyle = '#b37800';
    c.lineWidth = Math.max(1, A[0][2] * 0.018);
    c.stroke();
    const p = project(cx, 0.4, (z0 + zm) / 2);
    c.save();
    c.translate(p[0], p[1]);
    c.scale(p[2], p[2]);
    // rutschendes Männchen
    c.fillStyle = c.strokeStyle = '#14213d';
    c.lineWidth = 0.055;
    c.lineCap = 'round';
    circle(c, -0.07, -0.2, 0.055);
    c.beginPath();
    c.moveTo(-0.05, -0.12);
    c.lineTo(0.02, 0.03);
    c.lineTo(0.17, -0.02);
    c.moveTo(0.02, 0.03);
    c.lineTo(0.13, 0.13);
    c.moveTo(-0.03, -0.08);
    c.lineTo(0.12, -0.13);
    c.moveTo(-0.03, -0.08);
    c.lineTo(-0.16, 0);
    c.stroke();
    c.lineWidth = 0.03;
    c.beginPath();
    c.moveTo(-0.18, 0.2);
    c.quadraticCurveTo(-0.08, 0.15, 0, 0.2);
    c.quadraticCurveTo(0.09, 0.25, 0.18, 0.2);
    c.stroke();
    c.restore();
  },

  kunde({ c, o, zr, cx }) {
    // anderer Kunde: sein Wägeli (weiter weg) und er selbst (näher)
    const cz0 = Math.max(zr + 0.5, camera.n + 0.35);
    if (zr + o.len > cz0) {
      drawShadow(c, cx - 0.38, cx + 0.38, cz0, zr + o.len);
      const r = drawBox(
        c,
        cx - 0.36,
        cx + 0.36,
        0.2,
        0.95,
        cz0,
        zr + o.len,
        'rgba(200,207,218,.92)',
        '#5a6372',
        'rgba(176,185,198,.92)',
      );
      if (r) {
        c.strokeStyle = 'rgba(85,95,110,.7)';
        c.lineWidth = 1;
        c.beginPath();
        for (let k = 1; k < 6; k++) {
          const x = r.x + (r.w * k) / 6;
          c.moveTo(x, r.y);
          c.lineTo(x, r.y + r.h);
        }
        c.stroke();
      }
      for (const [dx, col] of [
        [-0.15, '#ffd23f'],
        [0.13, '#e63946'],
        [0, '#3a86ff'],
      ]) {
        const q = project(cx + dx, 0.98, zr + 0.9);
        if (q) {
          c.fillStyle = col;
          roundRect(c, q[0] - q[2] * 0.08, q[1] - q[2] * 0.17, q[2] * 0.16, q[2] * 0.19, q[2] * 0.03);
          c.fill();
        }
      }
    }
    drawShopper(c, o, cx, Math.max(zr + 0.15, camera.n + 0.5));
  },

  baum({ c, o, zr, cx }) {
    // Christbaum im Topf
    const f = project(cx, 0, zr + o.len / 2);
    if (f) {
      const s = f[2];
      c.save();
      c.translate(f[0], f[1]);
      c.scale(s, s);
      c.fillStyle = 'rgba(0,0,0,.18)';
      ellipse(c, 0, 0, 0.52, 0.1);
      c.fill();
      c.fillStyle = '#b5442c';
      poly(c, [
        [-0.24, 0],
        [0.24, 0],
        [0.3, -0.32],
        [-0.3, -0.32],
      ]);
      c.fill();
      c.fillStyle = '#6b4423';
      c.fillRect(-0.07, -0.48, 0.14, 0.17);
      const tri = (y, w, h, col) => {
        c.fillStyle = col;
        poly(c, [
          [-w, y],
          [w, y],
          [0, y - h],
        ]);
        c.fill();
      };
      tri(-0.42, 0.62, 0.78, '#1d6b33');
      tri(-0.95, 0.5, 0.72, '#23803d');
      tri(-1.42, 0.36, 0.62, '#2e9b4a');
      for (const [x, y, col] of [
        [-0.3, -0.55, '#e63946'],
        [0.28, -0.62, '#ffd23f'],
        [-0.05, -0.85, '#3a86ff'],
        [0.2, -1.1, '#e63946'],
        [-0.2, -1.18, '#ffd23f'],
        [0.05, -1.5, '#e63946'],
      ]) {
        c.fillStyle = col;
        circle(c, x, y, 0.065);
      }
      c.fillStyle = '#ffd23f';
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const rr2 = k % 2 ? 0.07 : 0.17;
        c.lineTo(Math.cos(a) * rr2, -2.04 + Math.sin(a) * rr2);
      }
      c.closePath();
      c.fill();
      c.restore();
    }
  },

  baklava({ c, o, zr, cx, hw, z0, z1 }) {
    // Turm aus Baklava-Blechen auf einem Ständer
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    drawBox(
      c,
      cx - 0.08,
      cx + 0.08,
      0,
      1.9,
      zr + o.len / 2 - 0.08,
      zr + o.len / 2 + 0.08,
      '#9a7b3c',
      '#b8963f',
      '#7d6230',
    );
    for (let k = 0; k < 4; k++) {
      const y = 0.15 + k * 0.48;
      const w = hw * (1 - k * 0.09);
      const r = drawBox(
        c,
        cx - w,
        cx + w,
        y,
        y + 0.16,
        z0 + 0.02 + k * 0.03,
        z1 - 0.02 - k * 0.03,
        '#c27c3a',
        '#e3a857',
        '#9c5f2a',
      );
      if (r && r.h > 3) {
        c.fillStyle = '#e9b44c';
        c.fillRect(r.x + r.w * 0.05, r.y + r.h * 0.25, r.w * 0.9, r.h * 0.5);
        c.fillStyle = '#7cb518';
        for (let q = 0; q < 5; q++) {
          circle(c, r.x + r.w * (0.15 + q * 0.175), r.y + r.h * 0.3, Math.max(0.8, r.h * 0.12));
        }
      }
      const tp = project(cx, y + 0.16, zr + o.len / 2);
      if (tp && k === 3) {
        c.fillStyle = '#ffd23f';
        circle(c, tp[0], tp[1] - tp[2] * 0.1, tp[2] * 0.07);
      }
    }
  },

  schwein({ c, o, zr, cx }) {
    // Schwein von der Seite, mit HARAM-Aufkleber
    const f = project(cx, 0, zr + o.len / 2);
    if (f) {
      const s2 = f[2] * 1.3;
      c.save();
      c.translate(f[0], f[1]);
      c.scale(s2 * (o.dir || 1), s2);
      c.fillStyle = 'rgba(0,0,0,.16)';
      ellipse(c, 0, 0, 0.46, 0.08);
      c.fill();
      c.fillStyle = '#e58fa3';
      for (const x of [-0.25, -0.12, 0.14, 0.27]) c.fillRect(x - 0.04, -0.2, 0.08, 0.2);
      c.fillStyle = '#f4a6b8';
      ellipse(c, -0.02, -0.4, 0.38, 0.24);
      c.fill();
      c.strokeStyle = '#e58fa3';
      c.lineWidth = 0.035;
      c.beginPath();
      c.moveTo(-0.38, -0.45);
      c.quadraticCurveTo(-0.52, -0.58, -0.45, -0.66);
      c.quadraticCurveTo(-0.36, -0.62, -0.44, -0.54);
      c.stroke();
      circle(c, 0.36, -0.5, 0.17);
      c.fillStyle = '#e58fa3';
      poly(c, [
        [0.27, -0.63],
        [0.33, -0.78],
        [0.4, -0.64],
      ]);
      c.fill();
      ellipse(c, 0.5, -0.47, 0.07, 0.08);
      c.fill();
      c.fillStyle = '#b05a70';
      circle(c, 0.49, -0.5, 0.017);
      circle(c, 0.51, -0.44, 0.017);
      c.fillStyle = '#14213d';
      circle(c, 0.38, -0.56, 0.025);
      c.save();
      c.rotate(-0.1);
      c.fillStyle = '#c8102e';
      roundRect(c, -0.33, -0.53, 0.5, 0.2, 0.05);
      c.fill();
      c.strokeStyle = '#fff';
      c.lineWidth = 0.02;
      c.stroke();
      c.scale(o.dir || 1, 1);
      drawSignText(c, 'HARAM', -0.08 * (o.dir || 1), -0.43, 0.095, 0.42, '#fff');
      c.restore();
      c.restore();
    }
  },

  lokum({ c, zr, cx, hw, z0, z1 }) {
    // Stapel Lokum-Schachteln mit Puderzucker
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    const r = drawBox(c, cx - hw, cx + hw, 0, 0.38, z0, z1, '#c8102e', '#e04a5a', '#8e0e1d');
    if (r && r.h > 4) {
      c.fillStyle = '#ffd23f';
      c.fillRect(r.x, r.y + r.h * 0.3, r.w, r.h * 0.4);
      drawSignText(c, 'LOKUM', r.x + r.w / 2, r.y + r.h * 0.5, r.h * 0.24, r.w * 0.76, '#8e0e1d');
    }
    const r2 = drawBox(
      c,
      cx - hw * 0.8,
      cx + hw * 0.75,
      0.38,
      0.62,
      Math.max(z0, zr + 0.12),
      z1 - 0.12,
      '#14918c',
      '#2fb3ad',
      '#0d6e6a',
    );
    if (r2 && r2.h > 3) {
      c.fillStyle = '#ffd23f';
      c.fillRect(r2.x + r2.w * 0.46, r2.y, r2.w * 0.08, r2.h);
    }
    for (const [dx, dz, col] of [
      [-0.18, 0.3, '#f4a6c8'],
      [0.1, 0.25, '#a7c957'],
      [0.2, 0.55, '#f4a6c8'],
      [-0.05, 0.6, '#fff1b8'],
    ]) {
      const q = project(cx + dx, 0.7, zr + dz);
      if (q) {
        const s2 = q[2] * 0.07;
        c.fillStyle = col;
        roundRect(c, q[0] - s2, q[1] - s2, s2 * 2, s2 * 1.7, s2 * 0.3);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,.7)';
        c.fillRect(q[0] - s2, q[1] - s2, s2 * 2, s2 * 0.4);
      }
    }
  },

  geschenk({ c, o, zr, cx, hw, z0, z1 }) {
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    const gift = (x0, x1, y0, y1, za, zb, col, rib) => {
      if (zb <= za) return;
      const r = drawBox(c, x0, x1, y0, y1, za, zb, col, shade(col, 1.15), shade(col, 0.78));
      if (r) {
        c.fillStyle = rib;
        c.fillRect(r.x + r.w * 0.44, r.y, r.w * 0.12, r.h);
        c.fillRect(r.x, r.y + r.h * 0.42, r.w, r.h * 0.16);
      }
      const t1 = project((x0 + x1) / 2, y1, za);
      const t2 = project((x0 + x1) / 2, y1, zb);
      if (t1 && t2) {
        c.strokeStyle = rib;
        c.lineWidth = Math.max(1, t1[2] * 0.05);
        c.beginPath();
        c.moveTo(t1[0], t1[1]);
        c.lineTo(t2[0], t2[1]);
        c.stroke();
      }
    };
    gift(cx - hw, cx + hw, 0, 0.5, z0, z1, o.col || '#c81d2b', '#ffd23f');
    gift(cx - hw * 0.55, cx + hw * 0.5, 0.5, 0.82, Math.max(z0, zr + 0.15), z1 - 0.15, o.col2 || '#2e9b4a', '#ffffff');
  },

  pfuetze({ c, o, zr, cx }) {
    const zc = zr + o.len / 2;
    const pts = [];
    const hi = [];
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const wob = 1 + 0.13 * Math.sin(a * 3 + o.z);
      const x = Math.cos(a) * LANE_W * 0.46 * wob;
      const z = Math.sin(a) * o.len * 0.5 * wob;
      pts.push(project(cx + x, 0.01, zc + z));
      hi.push(project(cx + x * 0.5 - 0.1, 0.012, zc + z * 0.45 - 0.15));
    }
    if (quad(c, pts, 'rgba(255,255,255,.96)')) {
      c.strokeStyle = '#c6d8e6';
      c.lineWidth = 1.5;
      c.stroke();
      quad(c, hi, 'rgba(214,233,248,.8)');
    }
    for (const [dx, dz] of [
      [0.62, 0.1],
      [-0.58, 0.5],
      [0.5, 1.05],
    ]) {
      const p = project(cx + dx * LANE_W * 0.6, 0.01, zc + dz - 0.5);
      if (p) {
        c.fillStyle = 'rgba(255,255,255,.95)';
        ellipse(c, p[0], p[1], p[2] * 0.07, p[2] * 0.025);
        c.fill();
      }
    }
    const m = project(cx + LANE_W * 0.16, 0.15, zr + o.len * 0.9);
    if (m) {
      c.save();
      c.translate(m[0], m[1]);
      c.rotate(-1.4);
      const k = m[2] * 0.62;
      c.scale(k, k);
      drawItem(c, 'milch');
      c.restore();
    }
  },

  shampoo({ c, o, zr, cx }) {
    // ausgelaufenes Shampoo mit Seifenblasen
    const zc = zr + o.len / 2;
    const pts = [];
    const hi = [];
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const wob = 1 + 0.13 * Math.sin(a * 3 + o.z);
      const x = Math.cos(a) * LANE_W * 0.46 * wob;
      const z = Math.sin(a) * o.len * 0.5 * wob;
      pts.push(project(cx + x, 0.01, zc + z));
      hi.push(project(cx + x * 0.5 - 0.1, 0.012, zc + z * 0.45 - 0.15));
    }
    if (quad(c, pts, 'rgba(244,166,200,.92)')) {
      c.strokeStyle = '#e0559a';
      c.lineWidth = 1.5;
      c.stroke();
      quad(c, hi, 'rgba(255,224,236,.85)');
    }
    for (const [dx, dy, dz, r] of [
      [0.5, 0.25, 0.2, 0.09],
      [-0.45, 0.4, 0.6, 0.12],
      [0.2, 0.6, 1, 0.07],
      [-0.15, 0.2, 0.1, 0.06],
    ]) {
      const p = project(cx + dx * LANE_W * 0.6, dy + 0.05 * Math.sin(run ? run.t * 3 + dz * 5 : 0), zc + dz - 0.5);
      if (p) {
        c.strokeStyle = 'rgba(255,255,255,.9)';
        c.lineWidth = Math.max(1, p[2] * 0.012);
        c.beginPath();
        c.arc(p[0], p[1], p[2] * r, 0, 7);
        c.stroke();
        c.fillStyle = 'rgba(200,230,255,.25)';
        c.fill();
      }
    }
    const m = project(cx + LANE_W * 0.16, 0.12, zr + o.len * 0.9);
    if (m) {
      c.save();
      c.translate(m[0], m[1]);
      c.rotate(-1.45);
      const k = m[2] * 0.5;
      c.scale(k, k);
      c.fillStyle = '#e0559a';
      roundRect(c, -0.16, -0.2, 0.32, 0.5, 0.07);
      c.fill();
      c.fillStyle = '#ffffff';
      roundRect(c, -0.08, -0.33, 0.16, 0.14, 0.03);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.85)';
      roundRect(c, -0.1, -0.05, 0.2, 0.18, 0.03);
      c.fill();
      c.restore();
    }
  },

  parfum({ c, cx, hw, z0, z1 }) {
    // Tester-Stand mit Parfum-Pyramide
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    const r = drawBox(c, cx - hw, cx + hw, 0, 0.75, z0, z1, '#ffffff', '#f3f5f8', '#dfe3ea');
    if (r && r.h > 4) {
      c.fillStyle = '#e0559a';
      c.fillRect(r.x, r.y + r.h * 0.1, r.w, r.h * 0.12);
      drawSignText(c, 'TESTER', r.x + r.w / 2, r.y + r.h * 0.6, r.h * 0.22, r.w * 0.76, '#b8336a');
    }
    const gl = [
      ['rgba(244,166,200,.92)', 'rgba(255,214,229,.95)', 'rgba(214,120,166,.92)'],
      ['rgba(199,184,234,.92)', 'rgba(228,220,248,.95)', 'rgba(160,140,210,.92)'],
      ['rgba(143,211,193,.92)', 'rgba(200,238,226,.95)', 'rgba(100,180,160,.92)'],
    ];
    for (let k = 0; k < 3; k++) {
      const y = 0.75 + k * 0.4;
      const w = hw * (0.92 - k * 0.22);
      const za = z0 + 0.05 + k * 0.07;
      const zb = z1 - 0.05 - k * 0.07;
      if (zb <= za) continue;
      const b = drawBox(c, cx - w, cx + w, y, y + 0.32, za, zb, gl[k][0], gl[k][1], gl[k][2]);
      if (b && b.h > 3) {
        c.fillStyle = 'rgba(255,255,255,.55)';
        c.fillRect(b.x + b.w * 0.1, b.y + b.h * 0.15, Math.max(1, b.w * 0.06), b.h * 0.7);
      }
      drawBox(
        c,
        cx - w * 0.35,
        cx + w * 0.35,
        y + 0.32,
        y + 0.4,
        za + 0.05,
        Math.max(za + 0.06, zb - 0.05),
        '#d4a017',
        '#f2c94c',
        '#b8860b',
      );
    }
  },

  watte({ c, zr, cx, hw, z0, z1 }) {
    // Kartons mit Wattepads und Pflaster
    drawShadow(c, cx - hw, cx + hw, z0, z1);
    const r = drawBox(c, cx - hw, cx + hw, 0, 0.42, z0, z1, '#ffffff', '#f6f8fb', '#dfe3ea');
    if (r && r.h > 4) {
      c.fillStyle = '#8fd3c1';
      c.fillRect(r.x, r.y + r.h * 0.78, r.w, r.h * 0.14);
      drawSignText(c, 'WATTE', r.x + r.w / 2, r.y + r.h * 0.42, r.h * 0.32, r.w * 0.76, '#2fb38a');
    }
    const r2 = drawBox(
      c,
      cx - hw * 0.8,
      cx + hw * 0.7,
      0.42,
      0.66,
      Math.max(z0, zr + 0.12),
      z1 - 0.12,
      '#f4a6c8',
      '#ffd6e5',
      '#e0559a',
    );
    if (r2 && r2.h > 4) {
      drawSignText(c, 'PFLASTER', r2.x + r2.w / 2, r2.y + r2.h * 0.5, r2.h * 0.36, r2.w * 0.8, '#ffffff');
    }
  },

  banner({ c, o, zr, cx, hw }) {
    const A = project(cx - hw, 1.9, zr);
    const B = project(cx + hw, 1.18, zr);
    if (A && B) {
      const t1 = project(cx - hw * 0.7, CEILING_H, zr);
      const t2 = project(cx + hw * 0.7, CEILING_H, zr);
      c.strokeStyle = '#7b8494';
      c.lineWidth = Math.max(1, A[2] * 0.016);
      c.beginPath();
      c.moveTo(t1[0], t1[1]);
      c.lineTo(t1[0], A[1]);
      c.moveTo(t2[0], t2[1]);
      c.lineTo(t2[0], A[1]);
      c.stroke();
      const w = B[0] - A[0];
      const h = B[1] - A[1];
      c.fillStyle = 'rgba(0,0,0,.18)';
      roundRect(c, A[0] + h * 0.06, A[1] + h * 0.1, w, h, h * 0.14);
      c.fill();
      c.fillStyle = '#ffd23f';
      roundRect(c, A[0], A[1], w, h, h * 0.14);
      c.fill();
      const bc = o.bc || ['#f04a52', '#c81d2b'];
      c.fillStyle = linearGradient(c, 0, A[1], 0, B[1], [
        [0, bc[0]],
        [1, bc[1]],
      ]);
      roundRect(c, A[0] + h * 0.08, A[1] + h * 0.08, w - h * 0.16, h - h * 0.16, h * 0.1);
      c.fill();
      // eine oder zwei Zeilen
      const lines = (o.txt || 'AKTION').split('\n');
      const capH = lines.length > 1 ? 0.25 : 0.4;
      lines.forEach((line, i) => {
        const y = A[1] + h * (0.5 + (i - (lines.length - 1) / 2) * 0.35);
        drawSignText(c, line, A[0] + w / 2, y, h * capH, w - h * 0.4, o.btc || '#fff');
      });
    }
  },
};

// Hindernisse mit Schatten am Boden: so heben sie sich auch vom Holz ab
const WITH_SHADOW = new Set([
  'regal',
  'wagen',
  'karton',
  'pizza',
  'truhe',
  'kisten',
  'palette',
  'geschenk',
  'baklava',
  'lokum',
  'parfum',
]);

export function drawObstacle(c, o, zr) {
  const cx = obstacleX(o);
  const hw = LANE_W * 0.45;
  const z0 = Math.max(zr, camera.n + 0.35);
  const z1 = zr + o.len;
  if (z1 <= camera.n + 0.35) return;
  c.globalAlpha = clamp((VIEW_FAR - zr) / 12, 0, 1);
  if (WITH_SHADOW.has(o.t)) {
    for (const [side, front] of [
      [0.16, 0.42],
      [0.07, 0.22],
    ]) {
      const near = Math.max(zr - front, camera.n + 0.35);
      floorQuad(c, cx - hw - side, cx + hw + side, 0, near, z1, 'rgba(35,22,10,.2)');
    }
  }
  OBSTACLES[o.t]?.({ c, o, zr, cx, hw, z0, z1 });
  c.globalAlpha = 1;
}

// anderer Kunde von hinten; vor einem Spurwechsel blinkt ein Pfeil über dem Kopf
function drawShopper(c, o, x, z) {
  const f = project(x, 0, z);
  if (!f) return;
  const s = f[2];
  const sw = Math.sin((o.wk || 0) * 9);
  c.save();
  c.translate(f[0], f[1]);
  c.scale(s, s);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.fillStyle = 'rgba(0,0,0,.18)';
  ellipse(c, 0, 0, 0.3, 0.07);
  c.fill();
  // Beine in Jeans, mit Schuhen
  for (const k of [-1, 1]) {
    const q = k * sw * 0.05;
    c.strokeStyle = '#34405a';
    c.lineWidth = 0.17;
    c.beginPath();
    c.moveTo(k * 0.1, -0.82);
    c.lineTo(k * 0.1 + q, -0.12);
    c.stroke();
    c.fillStyle = '#1d1d1d';
    ellipse(c, k * 0.1 + q, -0.06, 0.1, 0.055);
    c.fill();
  }
  // Oberkörper
  c.fillStyle = o.col || '#3a86ff';
  roundRect(c, -0.25, -1.46, 0.5, 0.72, 0.12);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,.12)';
  c.fillRect(-0.25, -0.86, 0.5, 0.06);
  // kurze Arme mit Händen
  for (const k of [-1, 1]) {
    c.strokeStyle = o.col || '#3a86ff';
    c.lineWidth = 0.12;
    c.beginPath();
    c.moveTo(k * 0.23, -1.37);
    c.lineTo(k * 0.28, -1.18);
    c.stroke();
    c.fillStyle = '#f1c27d';
    circle(c, k * 0.285, -1.12, 0.055);
  }
  // Kopf von hinten
  c.fillStyle = '#f1c27d';
  circle(c, 0, -1.63, 0.19);
  ellipse(c, -0.19, -1.62, 0.04, 0.06);
  c.fill();
  ellipse(c, 0.19, -1.62, 0.04, 0.06);
  c.fill();
  c.fillStyle = o.hair || '#3b2412';
  ellipse(c, 0, -1.68, 0.195, 0.16);
  c.fill();
  if (o.warn > 0 && Math.sin(o.warn * 25) > -0.3) {
    const dir = o.tl < o.l ? -1 : 1;
    c.fillStyle = '#ff8c1a';
    poly(c, [
      [dir * 0.34, -2.12],
      [-dir * 0.1, -2.34],
      [-dir * 0.1, -1.9],
    ]);
    c.fill();
  }
  c.restore();
}

// rosa Parfumwolke über einer Spur, hoch genug zum Drunterducken
export function drawCloud(c, k, zr, t) {
  const p = project((k.l - 1) * LANE_W, 1.4 + 0.06 * Math.sin(t * 1.7 + k.ph), zr);
  if (!p) return;
  const a = Math.min(clamp((VIEW_FAR - zr) / 12, 0, 1), clamp((zr + 0.5) / 1.5, 0, 1));
  if (a <= 0) return;
  c.save();
  c.translate(p[0], p[1]);
  const s = p[2];
  c.globalAlpha = a * 0.55;
  for (const [x, y, r] of [
    [-0.38, 0.05, 0.3],
    [-0.1, -0.14, 0.36],
    [0.25, -0.06, 0.32],
    [0.42, 0.1, 0.24],
    [0, 0.14, 0.3],
    [-0.25, 0.18, 0.22],
  ]) {
    c.fillStyle = y < 0 ? '#ffc2dd' : '#f79cc8';
    circle(c, (x + 0.04 * Math.sin(t * 2 + k.ph + x * 4)) * s, y * s, r * s);
  }
  c.globalAlpha = a * 0.9;
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) {
    const an = t * 1.5 + i * 1.6 + k.ph;
    circle(c, Math.cos(an) * 0.45 * s, Math.sin(an * 1.3) * 0.22 * s, Math.max(1, 0.03 * s));
  }
  c.restore();
  c.globalAlpha = 1;
}
