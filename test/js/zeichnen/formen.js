// Grundformen und Text. c ist immer die Zeichenfläche.
import { ctx } from '../kern/leinwand.js';

export function circle(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

export function ellipse(c, x, y, rx, ry, a = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
}

export function poly(c, pts) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

export function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
}

// Vieleck mit runden Ecken, r = Radius
export function roundPoly(c, pts, r) {
  const n = pts.length;
  const [a, b] = [pts[n - 1], pts[0]];
  c.beginPath();
  c.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % n];
    const o = pts[(i + n - 1) % n];
    const [ux, uy, vx, vy] = [q[0] - p[0], q[1] - p[1], o[0] - p[0], o[1] - p[1]];
    // Die Rundung darf höchstens bis zur Mitte der kürzeren Kante reichen. Je spitzer die Ecke, desto weiter
    // reicht sie, darum muss der Radius dort kleiner sein. Sonst schiessen Zacken aus der Form heraus.
    const half = Math.min(Math.hypot(ux, uy), Math.hypot(vx, vy)) / 2;
    const angle = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy));
    c.arcTo(p[0], p[1], q[0], q[1], Math.min(r, half * Math.tan(angle / 2)));
  });
  c.closePath();
}

// weicher Lichtschein; al = wie hell in der Mitte
export function glow(c, x, y, r, col, al = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, col + '00');
  c.save();
  c.globalAlpha *= al;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}

export function linearGradient(c, x0, y0, x1, y1, st) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  st.forEach(([o, col]) => g.addColorStop(o, col));
  return g;
}

export function radialGradient(c, x, y, r0, r1, st, x1 = x, y1 = y) {
  const g = c.createRadialGradient(x, y, r0, x1, y1, r1);
  st.forEach(([o, col]) => g.addColorStop(o, col));
  return g;
}

// Breite eines Textes in dieser Schriftgrösse
export function textWidth(s, size) {
  ctx.font = '800 100px "Baloo 2",sans-serif';
  return (ctx.measureText(s).width * size) / 100;
}

export function drawText(s, x, y, size, col, stroke, align = 'center') {
  ctx.font = `800 ${Math.round(size)}px "Baloo 2",sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineWidth = 4;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = col;
  ctx.fillText(s, x, y);
}

export function drawTextOn(c, s, x, y, size, col, stroke) {
  c.font = `800 ${Math.max(6, Math.round(size))}px "Baloo 2",system-ui,sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (stroke) {
    c.lineWidth = Math.max(2, size * 0.2);
    c.strokeStyle = stroke;
    c.lineJoin = 'round';
    c.strokeText(s, x, y);
  }
  c.fillStyle = col;
  c.fillText(s, x, y);
}

// Beschriftung von Schildern: Die Schrift wird immer gleich gross gesetzt und dann stufenlos verkleinert.
// So wächst sie beim Näherkommen ruhig mit, bleibt im Schild und sitzt in jedem Browser genau in der Mitte.
// (x, y) = Mitte, capH = Höhe der Grossbuchstaben, maxW = grösste erlaubte Breite
const signSizes = new Map();
document.fonts?.addEventListener?.('loadingdone', () => signSizes.clear());

export function drawSignText(c, s, x, y, capH, maxW, col) {
  c.save();
  c.font = '800 100px "Baloo 2",system-ui,sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  let m = signSizes.get(s);
  if (!m) {
    m = { w: c.measureText(s).width, cap: c.measureText('H').actualBoundingBoxAscent || 62 };
    signSizes.set(s, m);
  }
  const k = Math.min(capH / m.cap, maxW / m.w);
  c.translate(x, y + (k * m.cap) / 2);
  c.scale(k, k);
  c.fillStyle = col;
  c.fillText(s, 0, 0);
  c.restore();
}

// Schutzschild: leuchtende Energiekuppel mit Waben um Figur oder Wägeli
const HEX = Array.from({ length: 7 }, (_, k) => [
  Math.cos((k * Math.PI) / 3 + 0.5236),
  Math.sin((k * Math.PI) / 3 + 0.5236),
]);
const CELLS = [];
for (let q = -4; q <= 4; q++) {
  for (let k = -4; k <= 4; k++) {
    const x = (q + k / 2) * 0.33;
    const y = k * 0.286;
    const d = Math.hypot(x, y);
    if (d > 0.4 && d < 0.93) CELLS.push([x, y, d]);
  }
}

export function shieldRing(c, x, y, r, t) {
  c.save();
  c.translate(x, y);
  c.fillStyle = radialGradient(c, 0, 0, r * 0.35, r, [
    [0, 'rgba(94,234,212,0)'],
    [0.7, 'rgba(45,212,191,.13)'],
    [1, 'rgba(13,180,160,.42)'],
  ]);
  circle(c, 0, 0, r);
  // Waben leuchten in Wellen von der Mitte nach aussen
  c.lineWidth = Math.max(1, r * 0.018);
  for (const [cx, cy, d] of CELLS) {
    const glow = 0.5 + 0.5 * Math.sin(t * 3.2 - d * 7);
    c.strokeStyle = `rgba(225,255,248,${(0.1 + 0.4 * glow) * d})`;
    c.beginPath();
    for (const [hx, hy] of HEX) c.lineTo((cx + hx * 0.165) * r, (cy + hy * 0.165) * r);
    c.stroke();
  }
  // Rand: weicher Schein, helle Linie und zwei kreisende Lichter
  const ring = (col, w, from = 0, to = 7) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.arc(0, 0, r, from, to);
    c.stroke();
  };
  c.lineCap = 'round';
  ring('rgba(45,212,191,.28)', Math.max(5, r * 0.13));
  ring('#2dd4bf', Math.max(2, r * 0.04));
  for (const a of [t * 1.8, t * 1.8 + Math.PI]) ring('#ffffff', Math.max(2, r * 0.045), a, a + 0.7);
  // Glanz oben links
  c.strokeStyle = 'rgba(255,255,255,.6)';
  c.lineWidth = Math.max(2, r * 0.06);
  c.beginPath();
  c.arc(0, 0, r * 0.83, 3.6, 4.35);
  c.stroke();
  c.restore();
}
