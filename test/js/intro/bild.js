// Intro: Ladentüren gehen auf, das Wägeli bremst, die Buchstaben fliegen heraus und bilden das Logo
import { clamp } from '../kern/helfer.js';
import { band } from '../kern/zustand.js';
import { cartColors } from '../fortschritt/shop.js';
import { profile } from '../fortschritt/profil.js';
import { drawChleber } from '../zeichnen/chleber.js';
import { circle, poly, roundRect, linearGradient, drawTextOn } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { paintDetective } from '../waegelirase/detektiv.js';
import { paintStage, drawCart } from '../chassechampf/buehne.js';
import { drawWare } from '../chassechampf/ware.js';

// Ablauf in Sekunden
const DOORS = [0.3, 0.9]; // Türen gehen auf
const CART = [0.6, 1.35]; // Wägeli kommt herein und bremst
const LETTERS = 1.22; // erster Buchstabe fliegt los
const GAP = 0.04; // Abstand zwischen zwei Buchstaben
const FLIGHT = 0.46;
const GUARD = [1.5, 2.05]; // Detektiv rennt herein
const ESCAPE = 2.4; // Wägeli haut ab
export const REVEAL = 2.5; // ab hier scheint die Spielauswahl durch
export const DURATION = 2.95;

const WORD = 'BeddlRush';
const ORDER = [4, 0, 7, 2, 8, 5, 1, 6, 3]; // Reihenfolge, in der die Buchstaben losfliegen
const FONT = '800 100px "Baloo 2",system-ui,sans-serif';
const letterColor = i => (i < 5 ? '#14213d' : '#ff8c1a');

// Anteil von a bis b, zwischen 0 und 1
const part = (t, [a, b]) => clamp((t - a) / (b - a), 0, 1);
const smooth = u => u * u * (3 - 2 * u);
const mix = (a, b, u) => a + (b - a) * u;

// s = Pixel pro Einheit, gy = Bodenlinie, ox = linker Rand der Ladenwand
function viewFor(w, h) {
  const s = Math.min(w / 5.5, h / 9);
  return { s, ox: w / 2 - s * 5, gy: h - clamp(h * 0.24, 70, 210) };
}

// Der Laden bewegt sich nicht und wird deshalb nur einmal gezeichnet
let shop = null;
let shopKey = '';

function drawShop(c, w, h, v, k) {
  const key = [w, h, k].join();
  if (key !== shopKey) {
    shopKey = key;
    shop = document.createElement('canvas');
    shop.width = Math.round(w * k);
    shop.height = Math.round(h * k);
    const g = shop.getContext('2d');
    g.scale(k, k);
    paintStage(g, w, h, v, false);
  }
  c.drawImage(shop, 0, 0, w, h);
}

// ---------- Ladentüren ----------

function drawSticker(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.12);
  c.fillStyle = '#ff8c1a';
  circle(c, 0, 0, r);
  c.strokeStyle = '#fff';
  c.lineWidth = r * 0.07;
  c.beginPath();
  c.arc(0, 0, r * 0.88, 0, 7);
  c.stroke();
  drawTextOn(c, 'Grüezi!', 0, r * 0.06, r * 0.46, '#fff');
  c.restore();
}

// Verbotstafel: Wägeli-Rasen nicht erlaubt
function drawNoRacing(c, x, y, r) {
  c.fillStyle = '#fff';
  circle(c, x, y, r);
  c.save();
  c.translate(x + r * 0.06, y + r * 0.42);
  c.scale(r * 0.52, r * 0.52);
  drawCart(c, 0, false, 0);
  drawCart(c, 0, true, 0);
  c.restore();
  c.strokeStyle = '#e02b35';
  c.lineWidth = r * 0.17;
  c.beginPath();
  c.arc(x, y, r * 0.9, 0, 7);
  c.moveTo(x - r * 0.62, y - r * 0.62);
  c.lineTo(x + r * 0.62, y + r * 0.62);
  c.stroke();
}

function drawDoor(c, x, y, w, h, side) {
  const f = clamp(w * 0.055, 6, 14); // Breite des Rahmens
  c.fillStyle = linearGradient(c, x, y, x + w, y + h, [
    [0, 'rgba(196,226,240,.62)'],
    [1, 'rgba(142,186,212,.62)'],
  ]);
  c.fillRect(x, y, w, h);
  // Spiegelungen
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = 'rgba(255,255,255,.28)';
  for (const [a, b] of [
    [0.1, 0.36],
    [0.46, 0.54],
  ]) {
    poly(c, [
      [x + w * (a + 0.5), y],
      [x + w * (b + 0.5), y],
      [x + w * (b - 0.4), y + h],
      [x + w * (a - 0.4), y + h],
    ]);
    c.fill();
  }
  c.restore();
  c.strokeStyle = '#8a93a5';
  c.lineWidth = f;
  c.strokeRect(x + f / 2, y + f / 2, w - f, h - f);
  c.strokeStyle = 'rgba(255,255,255,.5)';
  c.lineWidth = 1.5;
  c.strokeRect(x + f, y + f, w - f * 2, h - f * 2);
  // Griff an der Mitte
  c.fillStyle = '#14213d';
  roundRect(c, side < 0 ? x + w - f * 2.4 : x + f * 1.5, y + h * 0.46, f * 0.9, h * 0.16, f * 0.45);
  c.fill();
  const r = Math.min(w * 0.34, h * 0.13);
  (side < 0 ? drawSticker : drawNoRacing)(c, x + w / 2, y + h * 0.3, r);
}

function drawEntrance(c, w, h, t) {
  const open = smooth(part(t, DOORS));
  if (open >= 1) return;
  c.save();
  c.globalAlpha = clamp((1 - open) * 3, 0, 1);
  // man geht hinein: der Eingang wird grösser und verschwindet am Rand
  const zoom = 1 + open * open * 0.6;
  c.translate(w / 2, h * 0.55);
  c.scale(zoom, zoom);
  c.translate(-w / 2, -h * 0.55);
  const top = clamp(h * 0.17, 64, 150);
  const half = w / 2;
  const shift = open * half * 0.95;
  drawDoor(c, -shift, top, half, h - top, -1);
  drawDoor(c, half + shift, top, half, h - top, 1);
  // Balken mit Beschriftung und Storen
  c.fillStyle = '#14213d';
  c.fillRect(-w, -h, w * 3, h + top * 0.74);
  drawTextOn(c, 'Eingang', half, top * 0.5, top * 0.27, '#ffb35c');
  const n = 8;
  const sw = w / n;
  for (let i = -4; i < n + 4; i++) {
    c.fillStyle = i % 2 ? '#fffdf6' : '#ff8c1a';
    c.beginPath();
    c.moveTo(i * sw, top * 0.74);
    c.lineTo((i + 1) * sw, top * 0.74);
    c.lineTo((i + 1) * sw, top * 1.02);
    c.arc((i + 0.5) * sw, top * 1.02, sw / 2, 0, Math.PI);
    c.closePath();
    c.fill();
  }
  c.restore();
}

// ---------- Wägeli ----------

// Mitte des Wägelis; far = halbe Bildbreite in Einheiten plus Platz fürs Wägeli
function cartAt(t, far) {
  if (t < CART[1]) return -far * (1 - part(t, CART)) ** 1.8;
  return t > ESCAPE ? 26 * (t - ESCAPE) ** 2 : 0;
}

function drawSpeedLines(c, x, t) {
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,255,255,.85)';
  c.lineWidth = 0.06;
  c.beginPath();
  for (let k = 0; k < 6; k++) {
    const y = -0.35 - k * 0.38;
    const len = 1 + ((k * 7) % 4) * 0.45 + 0.3 * Math.sin(t * 40 + k * 2);
    const x0 = x - 1.6 - ((k * 5) % 3) * 0.25;
    c.moveTo(x0, y);
    c.lineTo(x0 - len, y);
  }
  c.stroke();
}

// Bremsspuren und Staub an den Rädern
function drawSkid(c, x, t, far) {
  const from = cartAt(mix(CART[0], CART[1], 0.45), far);
  const u = part(t, [mix(CART[0], CART[1], 0.45), CART[1] + 0.35]);
  if (!u) return;
  c.strokeStyle = 'rgba(30,34,44,.4)';
  c.lineWidth = 0.09;
  c.lineCap = 'round';
  c.beginPath();
  for (const wx of [-0.5, 0.6]) {
    c.moveTo(from + wx, 0.03);
    c.lineTo(Math.min(x, 0) + wx, 0.03);
  }
  c.stroke();
  if (u >= 1) return;
  for (let k = 0; k < 7; k++) {
    const v = clamp(u * 1.5 - k * 0.07, 0, 1);
    if (!v || v >= 1) continue;
    c.fillStyle = `rgba(255,255,255,${0.75 * (1 - v)})`;
    circle(c, Math.min(x, 0) + 0.75 - k * 0.3 + v * 0.35, -0.08 - v * 0.55, 0.12 + v * 0.3);
  }
}

// Hier warten die Buchstaben im Korb, bis sie fliegen
const inCart = i => [-0.78 + ((i * 4) % 9) * 0.19, -1.42 - (i % 3) * 0.13];

const launchOf = i => LETTERS + ORDER.indexOf(i) * GAP;

function drawLetter(c, i, size, outline) {
  c.save();
  c.scale(size / 100, size / 100);
  c.font = FONT;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  if (outline > 0.02) {
    c.globalAlpha *= outline;
    c.fillStyle = c.strokeStyle = 'rgba(20,33,61,.3)';
    c.lineWidth = 22;
    c.strokeText(WORD[i], 0, 7);
    c.strokeStyle = '#fff';
    c.strokeText(WORD[i], 0, 0);
    c.globalAlpha /= outline;
  }
  c.fillStyle = letterColor(i);
  c.fillText(WORD[i], 0, 0);
  c.restore();
}

function drawPlate(c) {
  const [light, dark] = cartColors();
  c.fillStyle = linearGradient(c, 0, -1.14, 0, -0.72, [
    [0, light],
    [1, dark],
  ]);
  roundRect(c, -0.36, -1.14, 0.74, 0.42, 0.08);
  c.fill();
  if (profile.stick) {
    drawChleber(c, profile.stick, 0.01, -0.93, 0.25);
    return;
  }
  c.save();
  c.translate(0.01, -0.92);
  c.scale(0.003, 0.003);
  drawTextOn(c, 'BR', 0, 0, 100, '#fff');
  c.restore();
}

// Figuren mit dem Gesicht weit unten sitzen höher, sonst verdeckt der Korbrand den Mund
const SEAT = { mand: 0.2, baum: 0.18, zitr: 0.24, chri: 0.26, brok: 0.42, gipf: 0.1, fond: 0.4, eili: 0.18 };

function drawRacer(c, t, x) {
  const brake = part(t, [mix(CART[0], CART[1], 0.5), CART[1] + 0.12]);
  const away = clamp((t - ESCAPE) / 0.15, 0, 1);
  const moving = t < CART[1] || t > ESCAPE;
  c.save();
  // beim Bremsen kippt das Wägeli über die Vorderräder, beim Abhauen auf die Hinterräder
  const tilt = Math.sin(brake * Math.PI) * 0.3 - away * 0.13;
  const pivot = tilt > 0 ? 0.6 : -0.5;
  c.translate(x + pivot, 0);
  c.rotate(tilt);
  c.translate(-pivot, moving ? -Math.abs(Math.sin(t * 32)) * 0.04 : 0);
  const [, , grip] = cartColors();
  drawCart(c, 0, false, x * 7, grip);
  for (let i = 0; i < WORD.length; i++) {
    if (t >= launchOf(i)) continue;
    c.save();
    c.translate(...inCart(i));
    c.rotate(Math.sin(i * 5) * 0.5 + (moving ? Math.sin(t * 30 + i) * 0.08 : 0));
    drawLetter(c, i, 0.72, 0.9);
    c.restore();
  }
  // die Figur jubelt mit einem Hüpfer, sobald das Logo steht
  const cheer = Math.sin(part(t, [2.02, 2.36]) * Math.PI) * 0.5;
  c.save();
  c.translate(-0.05, -1.62 - cheer - (SEAT[band.char] || 0));
  c.rotate(tilt * 0.5 + Math.sin(cheer * 6) * 0.06);
  c.scale(0.74, 0.74);
  drawChar(c, band.char, false);
  c.restore();
  drawCart(c, 0, true, x * 7, grip);
  drawPlate(c);
  c.restore();
}

// Einkäufe, die beim Bremsen aus dem Wägeli purzeln
const SPILL = [
  { id: 'apfel', vx: 2.6, vy: 6.2, r: 0.26 },
  { id: 'melone', vx: 3.7, vy: 5, r: 0.36 },
  { id: 'joghurt', vx: 1.7, vy: 7, r: 0.27 },
  { id: 'rueb', vx: 4.6, vy: 6.6, r: 0.34 },
];

function drawSpill(c, t) {
  const u = t - LETTERS + 0.08;
  if (u <= 0) return;
  for (const { id, vx, vy, r } of SPILL) {
    const y = Math.max(0, 1.3 + vy * u - 11 * u * u);
    drawWare(c, id, 0.5 + vx * u, -y - r, r, u * vx * 2);
  }
}

// ---------- Detektiv ----------

function drawGuard(c, t, far) {
  if (t < GUARD[0]) return;
  const u = part(t, GUARD);
  const chase = Math.max(0, t - ESCAPE - 0.06);
  const x = mix(-far, -2.25, 1 - (1 - u) ** 1.6) + 20 * chase ** 2;
  const running = u < 1 || chase > 0;
  c.save();
  c.translate(x, 0.12);
  c.scale(1.3, 1.3);
  paintDetective(c, running ? Math.sin(t * 24) : 0, 1);
  c.restore();
  const pop = part(t, [GUARD[1] - 0.12, GUARD[1] + 0.05]);
  if (!pop) return;
  c.save();
  c.translate(x + 0.1, -2.75);
  c.scale(pop, pop);
  c.fillStyle = '#fff';
  c.strokeStyle = '#14213d';
  c.lineWidth = 0.05;
  roundRect(c, -0.56, -0.62, 1.12, 0.56, 0.2);
  c.fill();
  c.stroke();
  poly(c, [
    [-0.12, -0.09],
    [0.14, -0.09],
    [0, 0.12],
  ]);
  c.fill();
  c.scale(0.0034, 0.0034);
  drawTextOn(c, 'Halt!', 0, -94, 100, '#e63946');
  c.restore();
}

// ---------- Logo ----------

// Platz jedes Buchstabens in einem Wort der Schriftgrösse 100, gemessen ab der Mitte
function letterSpots(c) {
  c.font = FONT;
  const width = s => c.measureText(s).width;
  const total = width(WORD);
  return {
    total,
    at: [...WORD].map((ch, i) => width(WORD.slice(0, i + 1)) - width(ch) / 2 - total / 2),
  };
}

// title: Titel der Spielauswahl { x, y, size }. Dort landet das Logo am Schluss, damit es nahtlos weitergeht
function drawLogo(c, w, v, t, title) {
  const { total, at } = letterSpots(c);
  const size = Math.min(((w * 0.88) / total) * 100, v.s * 1.35);
  const land = title ? smooth(part(t, [REVEAL, DURATION])) : 0;
  const big = { x: w / 2, y: Math.max(v.gy - v.s * 4.3, size * 1.05), size };
  const x = mix(big.x, title?.x ?? 0, land);
  const y = mix(big.y, title?.y ?? 0, land);
  const now = mix(big.size, title?.size ?? 0, land);
  for (const i of ORDER) {
    const u = (t - launchOf(i)) / FLIGHT;
    if (u <= 0) continue;
    const goal = [x + (at[i] / 100) * now, y];
    c.save();
    if (u < 1) {
      const from = inCart(i);
      const e = 1 - (1 - u) ** 2;
      const arc = Math.sin(u * Math.PI) * v.s * 1.1;
      c.translate(mix(w / 2 + from[0] * v.s, goal[0], e), mix(v.gy + from[1] * v.s, goal[1], e) - arc);
      c.rotate((1 - u) * (i % 2 ? 7 : -7));
      drawLetter(c, i, mix(v.s * 0.72, now, e), 1);
    } else {
      // kurz nachfedern
      const b = Math.max(0, 1 - (u - 1) * 2);
      const pop = Math.sin((1 - b) * 9) * b * 0.22;
      c.translate(...goal);
      c.scale(1 + pop, 1 - pop);
      drawLetter(c, i, now, 1 - land);
    }
    c.restore();
  }
}

function drawSqueal(c, v, t, w) {
  const u = part(t, [1.02, 1.62]);
  if (!u || u >= 1) return;
  c.save();
  c.globalAlpha = Math.min(1, (1 - u) * 4);
  c.translate(w / 2 + v.s * 1.15, v.gy + v.s * 0.62);
  c.rotate(-0.08 + Math.sin(t * 70) * 0.02);
  const k = Math.min(1, u * 6);
  c.scale(k, k);
  drawTextOn(c, 'Quiiietsch!', 0, 0, v.s * 0.5, '#e63946', '#fff');
  c.restore();
}

// ganzes Bild zum Zeitpunkt t; k = Schärfe der Leinwand
export function drawIntro(c, w, h, k, t, title) {
  const v = viewFor(w, h);
  const far = w / v.s / 2 + 1.8;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.clearRect(0, 0, w, h);
  c.save();
  c.globalAlpha = 1 - smooth(part(t, [REVEAL, DURATION - 0.1]));
  if (c.globalAlpha > 0) drawScene(c, w, h, v, k, t, far);
  c.restore();
  if (!title) c.globalAlpha = 1 - part(t, [REVEAL, DURATION]);
  drawLogo(c, w, v, t, title);
  c.globalAlpha = 1;
  drawEntrance(c, w, h, t);
}

function drawScene(c, w, h, v, k, t, far) {
  drawShop(c, w, h, v, k);
  const x = cartAt(t, far);
  const jolt = Math.max(0, 1 - Math.abs(t - CART[1]) / 0.16) * v.s * 0.05;
  c.save();
  c.translate(w / 2 + Math.sin(t * 90) * jolt, v.gy + v.s * 0.28);
  c.scale(v.s, v.s);
  drawSkid(c, x, t, far);
  drawGuard(c, t, far);
  if (t < mix(CART[0], CART[1], 0.6) || x > 1.5) drawSpeedLines(c, x, t);
  drawRacer(c, t, x);
  drawSpill(c, t);
  c.restore();
  drawSqueal(c, v, t, w);
}
