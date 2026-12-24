// Die Szene beim Auspacken: dunkler Laden, Kassenband, Anzeige, Harass und was herauskommt
import { clamp, hash } from '../kern/helfer.js';
import { band } from '../kern/zustand.js';
import { cartColors, myLook } from '../fortschritt/shop.js';
import { circle, ellipse, linearGradient, poly, radialGradient, roundRect, drawTextOn } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { drawPickup } from '../zeichnen/muenzen.js';
import { drawChleber } from '../zeichnen/chleber.js';
import { SPUR, drawBit } from '../zeichnen/spur.js';
import { paintStage, drawCart } from '../chassechampf/buehne.js';
import { INNER_LEVEL, LEVELS } from './inhalt.js';
import { ENTRANCES, applyPose, idlePose } from './auftritt.js';
import { CRATE_H, drawCrate, drawLid, drawSplinter } from './kiste.js';

export const ARRIVE = 0.85; // so lange fährt der Harass herein (s)
export const BUILD_UP = 0.85; // vom letzten Schlag bis er aufspringt
const SCAN = [0.3, 0.68]; // Laser und Piep
export const INNER_HOP = 0.62; // Kiste in der Kiste: hüpft heraus und landet
export const INNER_TIME = 1.5; // bis man sie öffnen kann
export const HOLD = 0.4; // so lange bleibt der Schatten nach dem Auftritt noch stehen
const SLOT = 1.12; // Schlitz für den Kassenzettel, so weit unter der Oberkante
const FIGURE = 1.62; // Grösse der Figur auf dem Band

const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const spring = u => (u >= 1 ? 1 : 1 - Math.cos(u * Math.PI * 2.5) * (1 - u) ** 2);

// s = Pixel pro Einheit, gy = Oberkante des Bands. Unten bleibt Platz für Kassenzettel und Knöpfe
export function viewFor(w, h) {
  const room = Math.min(280, h * 0.5);
  const s = Math.min(w / 5.2, (h - room) / 6.6);
  return { s, gy: Math.round(Math.min(h * 0.55, h - room - s * SLOT)) };
}

// Laden im Dunkeln, nur einmal gezeichnet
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
    paintStage(g, w, h, { s: v.s * 0.8, ox: w / 2 - v.s * 4, gy: v.gy }, false);
    g.fillStyle = 'rgba(9,14,34,.86)';
    g.fillRect(0, 0, w, h);
  }
  c.drawImage(shop, 0, 0, w, h);
}

// Lichtstrahlen, die sich langsam drehen
function drawRays(c, x, y, r, col, alpha, t) {
  if (alpha <= 0) return;
  c.save();
  c.globalAlpha = alpha;
  c.globalCompositeOperation = 'lighter';
  c.translate(x, y);
  c.fillStyle = radialGradient(c, 0, 0, r * 0.05, r, [
    [0, col],
    [1, 'rgba(0,0,0,0)'],
  ]);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + t * 0.25;
    const half = k % 2 ? 0.07 : 0.13;
    poly(c, [
      [0, 0],
      [Math.cos(a - half) * r, Math.sin(a - half) * r],
      [Math.cos(a + half) * r, Math.sin(a + half) * r],
    ]);
    c.fill();
  }
  c.restore();
}

function drawGlow(c, x, y, r, col, alpha) {
  if (alpha <= 0) return;
  c.save();
  c.globalAlpha = alpha;
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = radialGradient(c, x, y, 0, r, [
    [0, col],
    [1, 'rgba(0,0,0,0)'],
  ]);
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}

function drawBelt(c, w, h, v, move, logo) {
  const { s, gy } = v;
  // Oberseite
  const top = gy - s * 0.32;
  const front = gy + s * 0.34;
  c.fillStyle = linearGradient(c, 0, top, 0, front, [
    [0, '#1a1e28'],
    [1, '#333947'],
  ]);
  c.fillRect(0, top, w, front - top);
  c.strokeStyle = 'rgba(255,255,255,.09)';
  c.lineWidth = Math.max(1, s * 0.035);
  c.beginPath();
  const step = s * 0.62;
  for (let x = (((move * s) % step) + step) % step; x < w + step; x += step) {
    c.moveTo(x, top);
    c.lineTo(w / 2 + (x - w / 2) * 1.08, front);
  }
  c.stroke();
  c.fillStyle = '#c3cad7';
  c.fillRect(0, top - s * 0.07, w, s * 0.07);
  // Vorderseite der Kasse
  c.fillStyle = linearGradient(c, 0, front, 0, front + s * 0.4, [
    [0, '#eef1f6'],
    [1, '#9aa3b5'],
  ]);
  c.fillRect(0, front, w, s * 0.4);
  c.fillStyle = '#ff8c1a';
  c.fillRect(0, front + s * 0.4, w, s * 0.13);
  c.fillStyle = linearGradient(c, 0, front + s * 0.5, 0, h, [
    [0, '#22315a'],
    [1, '#14213d'],
  ]);
  c.fillRect(0, front + s * 0.53, w, h);
  if (logo) drawTextOn(c, 'BeddlRush', w / 2, h - Math.max(34, s * 0.7), s * 0.62, 'rgba(255,255,255,.08)');
}

// Schlitz, aus dem der Kassenzettel kommt; das Fenster setzt den Zettel genau darunter
export const slotY = v => v.gy + v.s * SLOT;

function drawSlot(c, w, v) {
  c.fillStyle = '#0b1224';
  roundRect(c, w / 2 - 152, slotY(v) - 7, 304, 13, 6);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,.18)';
  c.lineWidth = 1.5;
  c.stroke();
}

// Kassenanzeige über dem Band
function drawDisplay(c, w, v, text, col, t) {
  const { s } = v;
  const bw = Math.min(w - 40, s * 4.9);
  const bh = s * 0.92;
  const y = Math.max(14, s * 0.35);
  c.strokeStyle = '#8a93a5';
  c.lineWidth = s * 0.07;
  c.beginPath();
  for (const x of [-0.36, 0.36]) {
    c.moveTo(w / 2 + bw * x, 0);
    c.lineTo(w / 2 + bw * x, y);
  }
  c.stroke();
  c.fillStyle = '#c3cad7';
  roundRect(c, w / 2 - bw / 2, y, bw, bh, s * 0.2);
  c.fill();
  c.fillStyle = '#08130f';
  roundRect(c, w / 2 - bw / 2 + s * 0.08, y + s * 0.08, bw - s * 0.16, bh - s * 0.16, s * 0.14);
  c.fill();
  c.save();
  c.shadowColor = col;
  c.shadowBlur = 12 + 4 * Math.sin(t * 5);
  drawTextOn(c, text, w / 2, y + bh * 0.54, s * 0.5, col);
  c.restore();
}

// ---------- was drin ist ----------

const shadows = new Map();

// Figur ganz dunkel, mit einem Rand im Licht der Kiste
function shadowOf(k, light) {
  const key = k + light;
  if (!shadows.has(key)) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const c = cv.getContext('2d');
    c.translate(256, 256);
    c.scale(150, 150);
    drawChar(c, k, false, {});
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#070c1c';
    c.fillRect(0, 0, 512, 512);
    const rim = document.createElement('canvas');
    rim.width = rim.height = 512;
    const g = rim.getContext('2d');
    g.shadowColor = light;
    g.shadowBlur = 26;
    g.drawImage(cv, 0, 0);
    g.drawImage(cv, 0, 0);
    shadows.set(key, rim);
  }
  return shadows.get(key);
}

const drawShadow = (c, k, light) => c.drawImage(shadowOf(k, light), -256 / 150, -256 / 150, 512 / 150, 512 / 150);

// wer oben viel herausschaut, hat sonst unter der Anzeige keinen Platz
const SMALLER = { fond: 0.84, chil: 0.92 };

function drawFigure(c, st, light) {
  const { k } = st.gift;
  const act = ENTRANCES[k];
  const hidden = st.phase === 'schatten';
  const u = hidden ? clamp(st.t / act.time, 0, 1) : 1;
  const pose = hidden ? act.pose(u) : idlePose(k, st.t);
  c.save();
  // wer von unten kommt, taucht aus dem Licht im Band auf
  c.beginPath();
  c.rect(-20, -20, 40, 20.12);
  c.clip();
  const size = FIGURE * (SMALLER[k] || 1);
  c.translate(0, -1.04 * size);
  const pop = hidden ? 1 : 0.7 + 0.3 * spring(part(st.t, 0, 0.55));
  c.scale(size * pop, size * pop);
  c.save();
  applyPose(c, pose);
  if (hidden) drawShadow(c, k, light);
  else drawChar(c, k, false, {});
  c.restore();
  if (hidden) act.extra?.(c, u);
  c.restore();
}

// Einkaufswagen mit der eigenen Figur drin; plate malt das Schild
function drawMyCart(c, [light, dark, grip], stick) {
  c.scale(1.35, 1.35);
  drawCart(c, 0, false, 0, grip);
  c.save();
  c.translate(-0.05, -1.75);
  c.scale(0.74, 0.74);
  drawChar(c, band.char, false);
  c.restore();
  drawCart(c, 0, true, 0, grip);
  c.fillStyle = linearGradient(c, 0, -1.14, 0, -0.72, [
    [0, light],
    [1, dark],
  ]);
  roundRect(c, -0.4, -1.16, 0.82, 0.46, 0.08);
  c.fill();
  if (stick) drawChleber(c, stick, 0.01, -0.93, 0.36);
}

// Figur hüpft, und bei jedem Sprung fliegt die neue Spur
function drawTrail(c, st, spur) {
  const { cols } = SPUR[spur];
  const HOP = 0.85;
  const u = (st.t % HOP) / HOP;
  for (let k = 0; k < 14; k++) {
    const a = -Math.PI * (0.06 + 0.068 * k);
    const far = 0.9 + 1.9 * (1 - (1 - u) ** 2) * (0.7 + (hash(k, 5) % 10) * 0.05);
    c.save();
    c.globalAlpha = clamp((1 - u) * 2.5, 0, 1);
    c.translate(Math.cos(a) * far, -0.5 + Math.sin(a) * far * 1.25 + u * u * 1.4);
    c.rotate((k - 7) * 0.2 + u * 2);
    drawBit(c, spur, cols[k % cols.length], 0.24 + (hash(k, 9) % 10) * 0.014);
    c.restore();
  }
  const size = FIGURE * 0.66;
  c.translate(0, -1.04 * size - Math.sin(u * Math.PI) * 0.8);
  c.scale(size, size);
  drawChar(c, band.char, false, myLook());
}

function drawWare(c, st) {
  const { slot, it } = st.gift;
  const pop = spring(part(st.t, 0, 0.6));
  const sway = Math.sin(st.t * 2.2) * 0.05;
  c.save();
  c.scale(pop, pop);
  if (slot === 'cart') drawMyCart(c, it.c, '');
  else if (slot === 'stick') drawMyCart(c, cartColors(), it.k);
  else if (slot === 'spur') drawTrail(c, st, it.k);
  else {
    const size = slot === 'hat' ? FIGURE * 0.8 : FIGURE;
    c.translate(0, -1.04 * size);
    c.rotate(sway);
    c.scale(size, size);
    drawChar(c, band.char, false, { ...myLook(), [slot]: it.k });
  }
  c.restore();
}

function drawCoins(c, st) {
  const { n, level } = st.gift;
  const count = clamp(Math.round(n / 6), 5, 16);
  for (let k = 0; k < count; k++) {
    const u = part(st.t, k * 0.035, 0.45 + k * 0.035);
    if (!u) continue;
    // Haufen: unten breit, oben schmal
    const row = k < 6 ? 0 : k < 11 ? 1 : 2;
    const col = k - [0, 6, 11][row];
    const x = (col - [2.5, 2, 2][row]) * 0.62 + (hash(k, 3) % 10) * 0.012;
    const y = -0.24 - row * 0.34;
    c.save();
    c.translate(x * u, y - Math.sin(u * Math.PI) * (2.2 + (hash(k, 7) % 10) * 0.1));
    c.scale(1.7, 1.7);
    drawPickup(c, 'coin', u < 1 ? st.t * 14 + k : 0);
    c.restore();
  }
  c.save();
  c.translate(0, -2.45 - Math.sin(st.t * 2.4) * 0.1);
  const pop = spring(part(st.t, 0.15, 0.7)) * (level ? 5.6 : 4.8);
  c.scale(pop, pop);
  drawPickup(c, 'coin', Math.sin(st.t * 1.6) * 0.7);
  c.restore();
}

// Märkli kleben eins nach dem anderen auf eine Karte
function drawStamps(c, st) {
  const { n } = st.gift;
  const pop = spring(part(st.t, 0, 0.5));
  c.save();
  c.translate(0, -1.75 + Math.sin(st.t * 2) * 0.06);
  c.rotate(-0.06 + Math.sin(st.t * 1.6) * 0.02);
  c.scale(pop, pop);
  c.fillStyle = '#c98f55';
  roundRect(c, -2.06, -0.86, 4.12, 1.78, 0.16);
  c.fill();
  c.fillStyle = '#fffdf6';
  roundRect(c, -2, -0.86, 4, 1.7, 0.14);
  c.fill();
  c.strokeStyle = '#cfd4e0';
  c.lineWidth = 0.05;
  c.setLineDash([0.13, 0.1]);
  for (const x of [-1.24, 0, 1.24]) {
    roundRect(c, x - 0.52, -0.54, 1.04, 1.04, 0.1);
    c.stroke();
  }
  c.setLineDash([]);
  for (let k = 0; k < n; k++) {
    const u = part(st.t, 0.4 + k * 0.24, 0.62 + k * 0.24);
    if (!u) continue;
    c.save();
    c.globalAlpha = Math.min(1, u * 2);
    c.translate((k - 1) * 1.24, -0.02);
    c.rotate((k - 1) * 0.07 - (1 - u) * 0.5);
    c.scale(3 - 2 * u, 3 - 2 * u);
    drawStamp(c, 0.54);
    c.restore();
  }
  c.restore();
}

// ein Märkli mit gezacktem Rand, r = halbe Breite
function drawStamp(c, r) {
  c.fillStyle = linearGradient(c, 0, -r, 0, r, [
    [0, '#ff9d3c'],
    [1, '#ef6c00'],
  ]);
  c.beginPath();
  const teeth = 7;
  const step = (2 * r) / teeth;
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < teeth; k++) {
      for (const [along, deep] of [
        [k * step - r, r],
        [(k + 0.5) * step - r, r * 0.88],
      ]) {
        const a = (side * Math.PI) / 2;
        c.lineTo(along * Math.cos(a) + deep * Math.sin(a), along * Math.sin(a) - deep * Math.cos(a));
      }
    }
  }
  c.closePath();
  c.fill();
  c.fillStyle = '#e63946';
  circle(c, 0, 0, r * 0.62);
  c.save();
  c.scale(0.01, 0.01);
  drawTextOn(c, 'BR', 0, r * 6, r * 62, '#ffffff');
  c.restore();
}

function drawShield(c, st) {
  const pop = spring(part(st.t, 0, 0.6)) * 5.6;
  c.save();
  c.translate(0, -1.85 + Math.sin(st.t * 2.2) * 0.12);
  c.rotate(Math.sin(st.t * 1.6) * 0.08);
  c.scale(pop, pop);
  drawPickup(c, 'schild', 0);
  c.restore();
}

// Kiste, die aus einer Kiste hüpft; u = 0 bis 1, danach steht sie da
function drawHopper(c, u, size, look, light, glow) {
  const land = Math.sin(part(u, 0.8, 1) * Math.PI) * 0.16;
  c.save();
  c.translate(0, -Math.sin(Math.min(1, u / 0.8) * Math.PI) * 2.6);
  c.rotate((1 - Math.min(1, u / 0.8)) * -0.7);
  c.scale(size * (1 + land), size * (1 - land));
  drawCrate(c, { light, glow, cracks: 0, look });
  c.translate(0, -CRATE_H);
  drawLid(c, look);
  c.restore();
}

function drawAgain(c, st) {
  // landet und hüpft dann ab und zu ungeduldig
  const wait = st.calm ? 0 : Math.max(0, st.t - 1.1) % 1.3;
  c.save();
  c.translate(0, -Math.abs(Math.sin(part(wait, 0, 0.36) * Math.PI)) * 0.35);
  drawHopper(c, st.calm ? 1 : part(st.t, 0, 0.7), 0.72, '', '#ffffff', 0.3);
  c.restore();
}

// die violette Kiste landet klein und wächst dann auf volle Grösse
function drawInner(c, st, light) {
  const t = st.calm ? INNER_TIME : st.t;
  const size = 0.45 + 0.55 * spring(part(t, INNER_HOP + 0.25, INNER_TIME));
  drawHopper(c, part(t, 0, INNER_HOP), size, 'violett', light, 0.5);
}

const GIFTS = {
  figur: drawFigure,
  ware: drawWare,
  rappen: drawCoins,
  maerkli: drawStamps,
  schild: drawShield,
  nomol: drawAgain,
  kiste: drawInner,
};

// ---------- Kiste ----------

function cratePose(st) {
  const { phase, t } = st;
  if (phase === 'herein') {
    const u = part(t, 0, ARRIVE - 0.12);
    const brake = part(t, ARRIVE - 0.25, ARRIVE);
    return { x: -5.6 * (1 - u) ** 2, rot: Math.sin(brake * Math.PI) * 0.07 };
  }
  if (phase === 'auf') {
    const u = t / BUILD_UP;
    const a = 0.02 + u * 0.09;
    return { x: Math.sin(t * 95) * a, y: -Math.abs(Math.sin(t * 60)) * a, sx: 1 + u * 0.07, sy: 1 + u * 0.07 };
  }
  // Schlag: kurz zusammengestaucht, sonst rumpelt es ab und zu von innen
  const k = Math.max(0, 1 - st.since / 0.34);
  if (k) {
    const q = Math.sin(k * Math.PI * 2.5) * k;
    return { rot: q * 0.11 * (st.hits % 2 ? 1 : -1), sx: 1 + q * 0.13, sy: 1 - q * 0.17, y: -Math.max(0, -q) * 0.3 };
  }
  const beat = (st.since % 1.5) / 0.3;
  if (st.calm || beat >= 1) return {};
  return { y: -Math.sin(beat * Math.PI) * 0.13 * (1 + st.hits * 0.5), rot: Math.sin(beat * Math.PI * 2) * 0.025 };
}

function drawBits(c, bits) {
  for (const b of bits) {
    c.save();
    c.globalAlpha = clamp((b.life - b.age) * 3, 0, 1);
    c.translate(b.x, b.y);
    c.rotate(b.r);
    if (b.kind === 'latte') drawSplinter(c, b.size, b.look, b.seed);
    else if (b.kind === 'deckel') drawLid(c, b.look);
    else if (b.kind === 'span') {
      c.fillStyle = b.col;
      c.fillRect(-b.size / 2, -b.size / 6, b.size, b.size / 3);
    } else {
      c.fillStyle = b.col;
      if (b.kind === 'punkt') circle(c, 0, 0, b.size);
      else c.fillRect(-b.size, -b.size * 0.6, b.size * 2, b.size * 1.2);
    }
    c.restore();
  }
}

const TEXTS = ['Tipp drauf!', 'Nochmal!', 'Und auf!'];

function displayText(st) {
  if (st.phase === 'herein') return ['Nächster bitte!', '#8dff9a'];
  if (st.phase === 'warten') {
    const { n, col } = LEVELS[st.level];
    return st.upgraded && st.since < 0.9 ? [`${n}!`, col] : [TEXTS[st.hits] || TEXTS[2], '#8dff9a'];
  }
  if (st.phase === 'auf') return st.t < SCAN[0] ? ['…', '#8dff9a'] : ['PIEP!', '#ff6b6b'];
  if (st.phase === 'schatten') return ['Wer isch das?', '#8dff9a'];
  if (st.phase === 'kiste') return ['No e Kiste!', LEVELS[INNER_LEVEL].col];
  if (st.gift.type === 'nomol') return ['Nomol!', '#ffd23f'];
  return [LEVELS[st.gift.level].n, LEVELS[st.gift.level].col];
}

export function drawScene(c, w, h, k, st) {
  const v = viewFor(w, h);
  const { s, gy } = v;
  const light = LEVELS[st.phase === 'kiste' ? INNER_LEVEL : st.level].col;
  const open = ['schatten', 'kiste', 'da'].includes(st.phase);
  c.setTransform(k, 0, 0, k, 0, 0);
  drawShop(c, w, h, v, k);

  // die violette Kiste leuchtet schon, bevor man klopft
  const base = st.look === 'violett' ? 0.35 : 0;
  const glow = open
    ? 1
    : st.phase === 'auf'
      ? 0.65 + 0.35 * (st.t / BUILD_UP)
      : Math.max(base, [0, 0.3, 0.55, 0.8][st.hits]);
  const mid = gy - s * (open ? 1.9 : 1.2);
  drawRays(c, w / 2, mid, Math.max(w, gy) * 1.05, light, open ? 0.42 : glow * 0.22, st.calm ? 0 : st.clock);
  drawGlow(c, w / 2, mid, s * (open ? 4.6 : 3.4), light, glow * 0.4 + (st.look === 'gold' ? 0.12 : 0));

  c.save();
  if (st.shake > 0) c.translate(Math.sin(st.clock * 83) * st.shake * 14, Math.cos(st.clock * 71) * st.shake * 10);
  drawBelt(c, w, h, v, st.phase === 'herein' ? cratePose(st).x : 0, st.phase !== 'da');
  drawSlot(c, w, v);

  c.save();
  c.translate(w / 2, gy + s * 0.12);
  c.scale(s, s);
  if (open) {
    // Lichtfleck auf dem Band
    c.save();
    c.scale(1, 0.2);
    drawGlow(c, 0, 0, 3, light, 0.9);
    c.restore();
    c.fillStyle = 'rgba(0,0,0,.35)';
    ellipse(c, 0, 0.02, 1.35, 0.15);
    c.fill();
    GIFTS[st.gift.type](c, st, light);
  } else {
    const pose = cratePose(st);
    c.fillStyle = 'rgba(0,0,0,.45)';
    ellipse(c, pose.x || 0, 0.03, 2, 0.17);
    c.fill();
    c.save();
    applyPose(c, pose);
    drawCrate(c, { light: st.look === 'gold' ? '#fffbe0' : light, glow, cracks: st.hits, look: st.look });
    c.translate(0, -CRATE_H - (st.phase === 'auf' ? Math.abs(Math.sin(st.t * 40)) * 0.14 * (st.t / BUILD_UP) : 0));
    drawLid(c, st.look);
    c.restore();
    if (st.phase === 'auf') drawLaser(c, st.t);
  }
  drawBits(c, st.bits);
  c.restore();
  c.restore();

  for (const ring of st.rings) {
    if (ring.age < 0) continue;
    c.save();
    c.globalAlpha = 1 - ring.age / 0.6;
    c.strokeStyle = ring.col;
    c.lineWidth = s * 0.3 * (1 - ring.age / 0.6);
    c.beginPath();
    c.arc(w / 2, gy - s * 1.2, s * (1.2 + ring.age * 11), 0, 7);
    c.stroke();
    c.restore();
  }
  const [text, col] = displayText(st);
  drawDisplay(c, w, v, text, col, st.clock);
  if (st.flash > 0) {
    c.fillStyle = `rgba(255,255,255,${Math.min(1, st.flash)})`;
    c.fillRect(0, 0, w, h);
  }
}

// Scanner fährt über die Kiste
function drawLaser(c, t) {
  const u = part(t, ...SCAN);
  if (!u || u >= 1) return;
  const y = -CRATE_H * (1 - u) - 0.1;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = 'rgba(255,50,50,.35)';
  c.lineWidth = 0.32;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-2.4, y);
  c.lineTo(2.4, y);
  c.stroke();
  c.strokeStyle = '#ff5a5a';
  c.lineWidth = 0.07;
  c.stroke();
  c.restore();
}
