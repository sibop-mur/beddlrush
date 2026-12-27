// Wägelirase: Kamera und Perspektive
import { clamp } from '../kern/helfer.js';
import { CAM_DIST, AISLE_HALF } from './regeln.js';

// Kamera: n = nächste sichtbare Stelle, f = Brennweite, hor = Horizont, w/h = Bildgrösse
export const camera = { n: -CAM_DIST, f: 300, hor: 200, camY: 3, w: 390, h: 700, camX: 0 };

const CAM_MIN = 1.6; // m, tiefer kommt die Kamera nie
const fullWidth = w => (w * 1.02 * CAM_DIST) / (2 * AISLE_HALF); // damit ist der Gang beim Wägeli so breit wie das Bild

// Ein breites Bild ist zu niedrig für den Horizont. So stark darf man höchstens zoomen, damit er nicht über die Stelle top rutscht
export const zoomBelow = (top, w, cartY) => ((cartY - top) * CAM_DIST) / (CAM_MIN * fullWidth(w));

// dz: so viele Meter fährt die Kamera näher ans Wägeli heran (0 = weite Ansicht)
export function setCamera(w, h, cartY, horY, camX, zoom = 1, camMax = 3.1, dz = 0) {
  camera.w = w;
  camera.h = h;
  camera.f = fullWidth(w) * zoom;
  camera.camY = clamp(((cartY - horY) * CAM_DIST) / camera.f, CAM_MIN, camMax);
  camera.hor = cartY - (camera.camY * camera.f) / CAM_DIST;
  camera.camX = camX || 0;
  camera.n = dz - CAM_DIST;
}

export function project(x, y, z) {
  const zc = z - camera.n;
  if (zc < 0.2) return null;
  const s = camera.f / zc;
  return [camera.w / 2 + (x - camera.camX) * s, camera.hor + (camera.camY - y) * s, s];
}

// Viereck aus vier Bildpunkten; fehlt einer (hinter der Kamera), wird nichts gezeichnet
export function quad(c, pts, fill) {
  if (pts.some(p => !p)) return false;
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  return true;
}

// senkrechte Fläche entlang des Gangs
export function wallQuad(c, x, y0, y1, z0, z1, fill) {
  return quad(c, [project(x, y0, z0), project(x, y1, z0), project(x, y1, z1), project(x, y0, z1)], fill);
}

// waagrechte Fläche (Boden, Decke, Dach)
export function floorQuad(c, x0, x1, y, z0, z1, fill) {
  return quad(c, [project(x0, y, z0), project(x1, y, z0), project(x1, y, z1), project(x0, y, z1)], fill);
}
