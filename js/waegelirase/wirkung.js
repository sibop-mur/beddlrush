// Wägelirase: Was die Power-ups am Wägeli sichtbar machen
import { hash, mod } from '../kern/helfer.js';
import { circle, glow, linearGradient, poly, roundRect, shieldRing, drawTextOn } from '../zeichnen/formen.js';
import { drawPickup } from '../zeichnen/muenzen.js';
import { sparkle } from '../zeichnen/powerups.js';
import { LANE_W } from './regeln.js';
import { project } from './kamera.js';

const TAU = Math.PI * 2;

// Ring (oder ein Stück davon), der flach auf dem Boden liegt
function floorRing(c, x, y, z, r, col, width, from = 0, to = TAU) {
  const n = Math.max(6, Math.ceil(((to - from) / TAU) * 26));
  c.beginPath();
  for (let k = 0; k <= n; k++) {
    const a = from + ((to - from) * k) / n;
    const q = project(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
    if (!q) return;
    c.lineTo(q[0], q[1]);
  }
  c.strokeStyle = col;
  c.lineWidth = width;
  c.stroke();
}

function floorGlow(c, { ground }, r, col, al) {
  if (!ground) return;
  c.save();
  c.translate(ground[0], ground[1]);
  c.scale(ground[2], ground[2] * 0.42);
  glow(c, 0, 0, r, col, al);
  c.restore();
}

// Sprungfedern unter den Rädern
function drawSprings(c, { X, Y, bob, lw }) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [x, z] of [
    [-0.33, 0.42],
    [0.33, 0.42],
    [-0.36, -0.42],
    [0.36, -0.42],
  ]) {
    const a = project(X + x, Y, z);
    const b = project(X + x, Y + bob + 0.02, z);
    if (!a || !b) continue;
    const w = a[2] * 0.065;
    c.beginPath();
    c.moveTo(a[0] - w, a[1]);
    c.lineTo(a[0] + w, a[1]);
    for (let i = 1; i <= 6; i++) {
      const u = i / 7;
      c.lineTo(a[0] + (i % 2 ? -w : w), a[1] + (b[1] - a[1]) * u);
    }
    c.lineTo(b[0], b[1]);
    c.strokeStyle = '#0c3f86';
    c.lineWidth = lw(0.042);
    c.stroke();
    c.strokeStyle = '#8fe0ff';
    c.lineWidth = lw(0.02);
    c.stroke();
  }
}

// Magnet: Ringe ziehen sich auf dem Boden zum Wägeli zusammen
function drawPull(c, { t, X, floor }) {
  for (let k = 0; k < 3; k++) {
    const f = mod(t * 0.9 + k / 3, 1);
    c.globalAlpha = Math.sin(f * Math.PI) * 0.85;
    const r = 2.1 - 1.55 * f;
    floorRing(c, X, floor, 0.35, r, '#ff4d5a', 5);
    floorRing(c, X, floor, 0.35, r * 0.97, '#ffffff', 1.5);
  }
  c.globalAlpha = 1;
}

// Blitze, die von vorn zum Wägeli zucken
function drawSparks(c, { t, X, Y, p }) {
  const step = Math.floor(t * 14);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (let k = 0; k < 2; k++) {
    const side = hash(step + k * 7, 3) % 2 ? 1 : -1;
    const a = p(side * 0.42, 0.95, 0.4);
    const b = project(X + side * (0.9 + (hash(step, k + 5) % 10) * 0.09), Y + 0.7, 1.6 + (hash(step, k) % 10) * 0.12);
    if (!a || !b) continue;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    for (let i = 1; i < 5; i++) {
      const j = ((hash(step + i, k + 11) % 10) / 10 - 0.5) * a[2] * 0.14;
      c.lineTo(a[0] + ((b[0] - a[0]) * i) / 5 + j, a[1] + ((b[1] - a[1]) * i) / 5 - j);
    }
    c.lineTo(b[0], b[1]);
    c.strokeStyle = 'rgba(255,77,90,.55)';
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.stroke();
  }
}

// Doppelte Punkte: goldener Lichtkranz und aufsteigendes Funkeln
function drawGold(c, { t, X, floor }) {
  for (let k = 0; k < 3; k++) {
    const a = t * 2.4 + (k * TAU) / 3;
    floorRing(c, X, floor, 0, 0.98, '#ffc62e', 6, a, a + 1.4);
    floorRing(c, X, floor, 0, 0.98, '#fff6cf', 2, a + 0.5, a + 1.4);
  }
}

function drawGlitter(c, { t, p }) {
  for (let k = 0; k < 9; k++) {
    const u = mod(t * 0.8 + k * 0.29, 1);
    const side = k % 2 || k === 4 ? 1 : -1;
    const q = p(side * (0.5 + (hash(k, 4) % 10) * 0.035), 0.15 + u * 1.5, -0.2 + (hash(k, 9) % 10) * 0.06);
    const r = q[2] * 0.095 * Math.sin(u * Math.PI);
    if (k % 4) sparkle(c, q[0], q[1], r, k % 3 ? '#ffd23f' : '#ffffff');
    else {
      c.globalAlpha = Math.sin(u * Math.PI);
      drawTextOn(c, 'x2', q[0], q[1], q[2] * 0.2, '#ffd23f', '#8a4b00');
      c.globalAlpha = 1;
    }
  }
}

// Raketen links und rechts am Wägeli
function drawRockets(c, { t, p, grab }) {
  const x = Math.max(0.55, grab + 0.25);
  for (const sx of [-1, 1]) {
    const tp = p(sx * x, 1.05, -0.25);
    const bt = p(sx * x, 0.38, -0.25);
    if (!tp || !bt) continue;
    const w = bt[2] * 0.085;
    const fl = bt[2] * (0.42 + 0.1 * Math.sin(t * 47 + sx * 2));
    glow(c, bt[0], bt[1] + fl * 0.35, fl * 1.25, '#ff7a1a', 0.75);
    // Flamme von aussen nach innen: rot, gelb, weiss
    for (const [col, m, l] of [
      ['rgba(255,95,20,.9)', 1.15, 1.5],
      ['rgba(255,205,60,.95)', 0.75, 1.05],
      ['#ffffff', 0.38, 0.6],
    ]) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(bt[0] - w * m, bt[1]);
      c.quadraticCurveTo(bt[0] - w * m * 0.7, bt[1] + fl * l * 0.6, bt[0], bt[1] + fl * l);
      c.quadraticCurveTo(bt[0] + w * m * 0.7, bt[1] + fl * l * 0.6, bt[0] + w * m, bt[1]);
      c.fill();
    }
    // Funken
    for (let k = 0; k < 5; k++) {
      const u = mod(t * 2.6 + k * 0.23, 1);
      c.globalAlpha = 1 - u;
      c.fillStyle = k % 2 ? '#ffd23f' : '#ff8c1a';
      circle(
        c,
        bt[0] + Math.sin(k * 5 + sx) * w * (1 + 2.5 * u),
        bt[1] + fl * (0.6 + 1.3 * u),
        w * 0.24 * (1 - u * 0.6),
      );
    }
    c.globalAlpha = 1;
    c.fillStyle = '#c81d2b';
    for (const s of [-1, 1]) {
      poly(c, [
        [bt[0] + s * w, bt[1] - w * 0.2],
        [bt[0] + s * w * 1.9, bt[1] + w * 0.4],
        [bt[0] + s * w, bt[1] - w * 1.7],
      ]);
      c.fill();
    }
    c.fillStyle = linearGradient(c, bt[0] - w, 0, bt[0] + w, 0, [
      [0, '#aeb7c5'],
      [0.35, '#ffffff'],
      [1, '#97a1b2'],
    ]);
    roundRect(c, bt[0] - w, tp[1] + w, w * 2, bt[1] - tp[1] - w, w * 0.3);
    c.fill();
    c.fillStyle = '#e63946';
    c.beginPath();
    c.moveTo(bt[0] - w, tp[1] + w * 1.1);
    c.quadraticCurveTo(bt[0] - w * 0.7, tp[1] - w * 0.3, bt[0], tp[1] - w * 0.9);
    c.quadraticCurveTo(bt[0] + w * 0.7, tp[1] - w * 0.3, bt[0] + w, tp[1] + w * 1.1);
    c.closePath();
    c.fill();
    c.fillStyle = '#ff8c1a';
    c.fillRect(bt[0] - w, bt[1] - w * 0.9, w * 2, w * 0.45);
    c.fillStyle = '#1b69d1';
    circle(c, bt[0], tp[1] + w * 2.6, w * 0.42);
  }
}

// Alles unter dem Wägeli
export function drawBelow(c, cart) {
  const { st, lift } = cart;
  if (st.magnet > 0) {
    floorGlow(c, cart, 1.5, '#ff4d5a', 0.4);
    drawPull(c, cart);
  }
  if (st.x2 > 0) {
    floorGlow(c, cart, 1.4, '#ffc62e', 0.65);
    drawGold(c, cart);
  }
  if (lift) {
    floorGlow(c, cart, 1.1, '#38a8ff', 0.8);
    drawSprings(c, cart);
  }
}

// Alles über dem Wägeli
export function drawAbove(c, cart) {
  const { st, p, t } = cart;
  if (st.rakete > 0) drawRockets(c, cart);
  if (st.shield > 0 && (st.shield > 1.2 || Math.sin(t * 22) > 0)) {
    const q = p(0, 0.75, 0);
    shieldRing(c, q[0], q[1], q[2] * 0.78, t);
  }
  if (st.magnet > 0) drawSparks(c, cart);
  if (st.x2 > 0) drawGlitter(c, cart);
}

// Druckwelle am Boden beim Springen und Landen mit den Federn
const WAVE_TIME = 0.45;
export const updateWaves = (list, dt) => list.filter(w => (w.age += dt) < WAVE_TIME);
export function drawWaves(c, st) {
  for (const { x, y, z, age } of st.waves || []) {
    const u = age / WAVE_TIME;
    c.globalAlpha = 1 - u;
    floorRing(c, x, y + 0.02, z - st.dist, 0.4 + 1.5 * (1 - (1 - u) ** 2), '#8fe0ff', 9 * (1 - u) + 1);
    floorRing(c, x, y + 0.02, z - st.dist, 0.3 + 1.2 * (1 - (1 - u) ** 2), '#ffffff', 4 * (1 - u) + 1);
  }
  c.globalAlpha = 1;
}

// Rappen, die der Magnet gerade anzieht, fliegen in einem Bogen ins Wägeli
const FLY_TIME = 0.28;
export const updateFlying = (list, dt) => list.filter(k => (k.age += dt) < FLY_TIME);
export function drawFlying(c, st) {
  for (const k of st.fly || []) {
    const u = (k.age / FLY_TIME) ** 1.6;
    const x = (k.l - 1) * LANE_W * (1 - u) + st.x * u;
    const y = k.y * (1 - u) + (st.y + 0.95) * u + Math.sin(u * Math.PI) * 0.35;
    const q = project(x, y, k.zr * (1 - u) + 0.05);
    if (!q) continue;
    const s = q[2] * 1.35 * (1 - 0.45 * u);
    glow(c, q[0], q[1], s * 0.5, '#ff4d5a', 0.6);
    c.save();
    c.translate(q[0], q[1]);
    c.scale(s, s);
    drawPickup(c, 'coin', k.age * 22, k.w);
    c.restore();
  }
}

// Rakete: Fahrtwind über dem ganzen Bild
export function drawWind(c, w, h, t, strength) {
  c.save();
  c.globalAlpha = Math.min(1, strength);
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,255,255,.75)';
  for (let k = 0; k < 16; k++) {
    const u = mod(t * (1.5 + (hash(k, 2) % 10) * 0.08) + (hash(k, 6) % 100) / 100, 1);
    const a = (k / 16) * TAU + 0.2;
    const r0 = (0.42 + 0.62 * u) * Math.max(w * 0.75, h * 0.5);
    const r1 = r0 + (0.05 + 0.2 * u) * h * 0.5;
    c.globalAlpha = Math.min(1, strength) * Math.sin(u * Math.PI) * 0.8;
    c.lineWidth = 1 + 3 * u;
    c.beginPath();
    c.moveTo(w / 2 + Math.cos(a) * r0, h * 0.42 + Math.sin(a) * r0);
    c.lineTo(w / 2 + Math.cos(a) * r1, h * 0.42 + Math.sin(a) * r1);
    c.stroke();
  }
  c.restore();
}
