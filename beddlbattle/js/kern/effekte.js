// Effekte über dem Spiel: Konfetti, Banner und Wackeln
import { REDUCED_MOTION } from './dom.js';
import { randomOf } from './helfer.js';
import { ctx, U, W, H, dpr } from './leinwand.js';
import { drawText, textWidth } from '../zeichnen/formen.js';
import { drawBit } from '../zeichnen/spur.js';
import { drawPop } from '../zeichnen/powerups.js';

// Effekte ausserhalb des Spielstands
let confettiBits = [];
let banner = null;
let shake = 0;
let pops = []; // eingesammelte Power-ups, die gerade aufblitzen
const POP_TIME = 0.6;

export function clearFx() {
  confettiBits = [];
  pops = [];
  banner = null;
}

export function clearConfetti() {
  confettiBits = [];
}

export function updateConfetti(dt) {
  for (const c of confettiBits) {
    c.vy += 700 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= 0.99 ** (dt * 60);
    c.r += c.vr * dt;
    c.age += dt;
  }
  confettiBits = confettiBits.filter(c => c.age < 2.4 && c.y < H + 20);
}

export function updateFx(dt) {
  updateConfetti(dt);
  if (banner) {
    banner.age += dt;
    if (banner.age > 1.9) banner = null;
  }
  for (const p of pops) p.age += dt;
  pops = pops.filter(p => p.age < POP_TIME);
  shake = Math.max(0, shake - dt);
}

// Leinwand für ein neues Bild vorbereiten, bei einem Rempler wackelt sie
export function shakeCanvas() {
  const sx = shake > 0 ? (Math.random() - 0.5) * 16 * shake : 0;
  const sy = shake > 0 ? (Math.random() - 0.5) * 16 * shake : 0;
  ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
}

export function drawBanner(y) {
  if (!banner) return;
  const a = banner.age;
  const pop = a < 0.2 ? 0.5 + (a / 0.2) * 0.5 : 1;
  ctx.globalAlpha = a > 1.5 ? Math.max(0, 1 - (a - 1.5) / 0.4) : 1;
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.scale(pop, pop);
  ctx.lineWidth = 6;
  // lange Texte werden kleiner, damit sie ins Bild passen
  const size = Math.min(U * 0.62, (W - 24) / textWidth(banner.txt, 1));
  drawText(banner.txt, 0, 0, size, '#ff8c1a', '#14213d');
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function drawConfetti() {
  for (const c of confettiBits) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - c.age / 2.4);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.r);
    if (c.shape) drawBit(ctx, c.shape, c.c, 9);
    else {
      ctx.fillStyle = c.c;
      ctx.fillRect(-4, -2.5, 8, 5);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// Power-up eingesammelt: Lichtring an dieser Stelle, size = Pixel pro Meter
export function popAt(x, y, size, type) {
  if (!REDUCED_MOTION) pops.push({ x, y, size, type, age: 0 });
}

export function drawPops() {
  for (const { x, y, size, type, age } of pops) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    drawPop(ctx, type, age / POP_TIME);
    ctx.restore();
  }
}

export function confetti() {
  if (REDUCED_MOTION) return;
  for (let k = 0; k < 70; k++) {
    confettiBits.push({
      x: W * (0.2 + Math.random() * 0.6),
      y: H * 0.35,
      vx: (Math.random() - 0.5) * 420,
      vy: -200 - Math.random() * 380,
      r: Math.random() * 6,
      vr: (Math.random() - 0.5) * 12,
      c: randomOf(['#ff8c1a', '#ffd23f', '#3a86ff', '#e63946', '#06d6a0', '#ffffff']),
      age: 0,
    });
  }
}

// Kleine Spur beim Springen: n Teilchen in diesen Farben, x/y in CSS-Pixeln, shape = Form aus spur.js
export function burst(x, y, cols, n = 7, shape = '') {
  if (REDUCED_MOTION) return;
  for (let k = 0; k < n; k++) {
    confettiBits.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 260,
      vy: -40 - Math.random() * 190,
      r: Math.random() * 6,
      vr: (Math.random() - 0.5) * 14,
      c: randomOf(cols),
      shape,
      age: shape ? 1.2 : 1.5, // so sind sie schon nach etwa einer Sekunde weg
    });
  }
}

export function showBanner(t) {
  banner = { txt: t, age: 0 };
}

export function shakeBy(a) {
  if (!REDUCED_MOTION) shake = Math.max(shake, a);
}
