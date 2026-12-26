// Wägelirase: Rappen, Umschläge, Stempel und Power-ups zeichnen
import { clamp } from '../kern/helfer.js';
import { quality } from '../kern/leinwand.js';
import { circle, ellipse, glow, linearGradient, poly, roundRect } from '../zeichnen/formen.js';
import { drawPickup } from '../zeichnen/muenzen.js';
import { powerCol } from '../zeichnen/powerups.js';
import { LANE_W, VIEW_FAR } from './regeln.js';
import { stageAt } from './welten.js';
import { project } from './kamera.js';

// Bayram-Laterne (Fener): Kappe, buntes Glas, warmes Licht
export function drawLantern(c, col, t) {
  if (quality > 0) {
    c.fillStyle = `rgba(255,200,90,${0.16 + 0.06 * Math.sin(t * 3)})`;
    circle(c, 0, 0.42, 0.55);
  }
  c.fillStyle = '#b8860b';
  poly(c, [
    [-0.16, 0],
    [0.16, 0],
    [0.26, 0.14],
    [-0.26, 0.14],
  ]);
  c.fill();
  circle(c, 0, -0.04, 0.05);
  c.fillStyle = col;
  poly(c, [
    [-0.26, 0.14],
    [0.26, 0.14],
    [0.32, 0.42],
    [0.22, 0.72],
    [-0.22, 0.72],
    [-0.32, 0.42],
  ]);
  c.fill();
  c.fillStyle = 'rgba(255,236,170,.75)';
  poly(c, [
    [-0.1, 0.2],
    [0.1, 0.2],
    [0.13, 0.42],
    [0.08, 0.64],
    [-0.08, 0.64],
    [-0.13, 0.42],
  ]);
  c.fill();
  c.strokeStyle = '#b8860b';
  c.lineWidth = 0.035;
  c.beginPath();
  c.moveTo(-0.32, 0.42);
  c.lineTo(0.32, 0.42);
  c.moveTo(0, 0.14);
  c.lineTo(0, 0.72);
  c.stroke();
  c.fillStyle = '#b8860b';
  poly(c, [
    [-0.22, 0.72],
    [0.22, 0.72],
    [0.12, 0.82],
    [-0.12, 0.82],
  ]);
  c.fill();
  c.fillRect(-0.02, 0.82, 0.04, 0.12);
  circle(c, 0, 0.97, 0.035);
}

// Treue-Stempel der Drogerie
function drawStamp(c, t) {
  c.save();
  c.rotate(Math.sin(t * 2) * 0.15);
  c.fillStyle = '#ffffff';
  roundRect(c, -0.19, -0.14, 0.38, 0.28, 0.04);
  c.fill();
  c.strokeStyle = '#2fb38a';
  c.lineWidth = 0.025;
  c.stroke();
  c.strokeStyle = '#e0559a';
  c.lineWidth = 0.022;
  c.beginPath();
  c.arc(0, 0, 0.095, 0, 7);
  c.stroke();
  c.fillStyle = '#e0559a';
  c.beginPath();
  c.moveTo(0, 0.05);
  c.bezierCurveTo(-0.08, 0, -0.055, -0.07, 0, -0.03);
  c.bezierCurveTo(0.055, -0.07, 0.08, 0, 0, 0.05);
  c.fill();
  c.restore();
}

// Bayram-Harçlık: Umschlag mit Geld, +5 Rp
function drawEnvelope(c) {
  c.fillStyle = '#fff7e6';
  roundRect(c, -0.2, -0.13, 0.4, 0.27, 0.03);
  c.fill();
  c.strokeStyle = '#c8102e';
  c.lineWidth = 0.025;
  c.stroke();
  c.fillStyle = '#c8102e';
  poly(c, [
    [-0.2, -0.13],
    [0.2, -0.13],
    [0, 0.03],
  ]);
  c.fill();
  c.fillStyle = '#ffd23f';
  circle(c, 0, 0.03, 0.05);
  c.fillStyle = '#b8860b';
  circle(c, 0, 0.03, 0.022);
  c.fillStyle = '#2e9b4a';
  c.fillRect(0.06, -0.2, 0.11, 0.08);
  c.fillStyle = 'rgba(255,255,255,.6)';
  c.fillRect(0.08, -0.18, 0.07, 0.012);
}

function drawGrittibaenz(c) {
  c.fillStyle = '#a0521b';
  circle(c, 0, -0.13, 0.085);
  ellipse(c, 0, 0.03, 0.09, 0.12);
  c.fill();
  c.lineCap = 'round';
  c.strokeStyle = '#a0521b';
  c.lineWidth = 0.06;
  c.beginPath();
  c.moveTo(-0.07, -0.02);
  c.lineTo(-0.16, -0.08);
  c.moveTo(0.07, -0.02);
  c.lineTo(0.16, -0.08);
  c.moveTo(-0.04, 0.12);
  c.lineTo(-0.07, 0.2);
  c.moveTo(0.04, 0.12);
  c.lineTo(0.07, 0.2);
  c.stroke();
  c.fillStyle = '#3b2412';
  circle(c, -0.03, -0.14, 0.014);
  circle(c, 0.03, -0.14, 0.014);
  circle(c, 0, 0, 0.014);
  circle(c, 0, 0.06, 0.014);
  c.fillStyle = 'rgba(255,255,255,.85)';
  for (const [x, y] of [
    [-0.05, -0.2],
    [0.04, -0.06],
    [-0.04, 0.08],
    [0.06, 0.1],
  ]) {
    circle(c, x, y, 0.01);
  }
}

export function drawCoin(c, k, zr, t, st) {
  const p = project((k.l - 1) * LANE_W, k.y, zr);
  if (!p) return;
  const a = Math.min(clamp((VIEW_FAR - zr) / 12, 0, 1), clamp((zr + 1.5) / 1, 0, 1));
  if (a <= 0) return;
  c.save();
  c.globalAlpha = a;
  c.translate(p[0], p[1]);
  const s = p[2] * 1.35;
  c.scale(s, s);
  if (k.b) {
    c.scale(1.3, 1.3);
    if (k.b === 'h') drawEnvelope(c);
    else if (k.b === 's') drawStamp(c, t + k.z);
    else drawGrittibaenz(c);
  } else {
    if (!k.w && st) k.w = st.segs ? stageAt(st, k.z) : 'gang';
    drawPickup(c, 'coin', t * 4 + k.z, k.w);
  }
  c.restore();
}

// Lichtsäule mit Ring am Boden, damit man Power-ups schon von weitem sieht
function drawBeam(c, k, zr, t) {
  const y = (k.y || 0.7) - 0.67;
  const b = project((k.l - 1) * LANE_W, y, zr);
  const top = project((k.l - 1) * LANE_W, y + 1.9, zr);
  if (!b || !top) return;
  const col = powerCol(k.t);
  const w = b[2] * 0.36;
  c.fillStyle = linearGradient(c, 0, b[1], 0, top[1], [
    [0, col + 'b0'],
    [1, col + '00'],
  ]);
  c.fillRect(b[0] - w, top[1], 2 * w, b[1] - top[1]);
  c.save();
  c.translate(b[0], b[1]);
  c.scale(b[2], b[2] * 0.4);
  glow(c, 0, 0, 0.75, col, 0.8);
  c.strokeStyle = '#ffffff';
  c.lineWidth = 0.05;
  c.beginPath();
  c.arc(0, 0, 0.42 + 0.05 * Math.sin(t * 5), 0, 7);
  c.stroke();
  c.restore();
}

export function drawPowerup(c, k, zr, t) {
  const p = project((k.l - 1) * LANE_W, (k.y || 0.7) + 0.08 * Math.sin(t * 3), zr);
  if (!p) return;
  const a = Math.min(clamp((VIEW_FAR - zr) / 12, 0, 1), clamp((zr + 1.5) / 1, 0, 1));
  if (a <= 0) return;
  c.save();
  c.globalAlpha = a;
  drawBeam(c, k, zr, t);
  c.translate(p[0], p[1]);
  const s = p[2] * 1.25;
  c.scale(s, s);
  drawPickup(c, k.t, t * 3);
  c.restore();
}
