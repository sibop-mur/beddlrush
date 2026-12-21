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

// grünes Sechseck um Figur oder Wägeli, solange der Schutzschild hält
export function shieldRing(c, x, y, r, t, alpha) {
  c.fillStyle = `rgba(46,204,113,${alpha})`;
  circle(c, x, y, r);
  c.strokeStyle = `rgba(31,157,85,${0.6 + 0.25 * Math.sin(t * 4)})`;
  c.lineWidth = 3;
  c.beginPath();
  for (let k = 0; k <= 6; k++) {
    const a = (k * Math.PI) / 3 + t * 0.6;
    c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.stroke();
}
