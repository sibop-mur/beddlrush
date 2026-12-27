// BeddlBattle: Anzeigen, die in allen Spielen gleich aussehen (Punktestand, Fortschritt, Schleifen, Namen)
import { clamp } from '../kern/helfer.js';
import { battle, band } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { REDUCED_MOTION } from '../kern/dom.js';
import { myCart, myLook } from '../fortschritt/shop.js';
import { profile } from '../fortschritt/profil.js';
import { ellipse, roundRect, drawText, drawTextOn, textWidth } from '../zeichnen/formen.js';
import { drawChar, drawCharIcon } from '../zeichnen/figuren.js';
import { paintStage } from '../zeichnen/buehne.js';
import { SEAT, drawSideCart } from '../zeichnen/wagenseite.js';
import { drawPaper } from './requisiten.js';

export const NAVY = '#14213d';
export const GREEN = '#1f9d55';
export const RED = '#e63946';
export const BLUE = '#1f6fd1';
export const PINK = '#e0448f';
export const GOLD = '#ffd23f';
export const TOP = 64; // so hoch ist der Punktestand samt Rand
export const isWide = () => W > H * 1.3; // Handy quer gehalten: Dinge kommen nebeneinander statt untereinander
export const newsY = part => Math.max(H * part, TOP + 54); // Meldungen in den Rennen, immer unter der Rennleiste

// 0 = ich, 1 = das Gegenüber
export const nameOf = i => (i ? battle.foe.n : 'Du');
export const lookOf = i => (i ? battle.foe.l : myLook());
export const charOf = i => (i ? battle.foe.c : (battle?.me?.c ?? band.char));
export const cartOfPlayer = i => (i ? battle.foe.w : { item: myCart(), stick: profile.stick });

// Text, der höchstens maxW breit wird
export function fitText(txt, x, y, size, maxW, col, { stroke = '', align = 'center' } = {}) {
  const w = textWidth(txt, size);
  drawText(txt, x, y, w > maxW ? Math.max(8, (size * maxW) / w) : size, col, stroke, align);
}

// Text mit Umbruch, y = Mitte der ersten Zeile. Gibt die Anzahl Zeilen zurück
function splitText(txt, size, maxW) {
  const lines = [''];
  for (const word of txt.split(' ')) {
    const last = lines[lines.length - 1];
    const longer = `${last} ${word}`.trim();
    if (last && textWidth(longer, size) > maxW) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}

export function wrapText(txt, x, y, size, maxW, col, leading = 1.2) {
  const lines = splitText(txt, size, maxW);
  lines.forEach((line, i) => drawText(line, x, y + i * size * leading, size, col));
  return lines.length;
}

// Köpfe der beiden als fertiges Bild
const icons = new Map();
export function iconOf(i) {
  const look = lookOf(i);
  const key = JSON.stringify([charOf(i), look]);
  if (!icons.has(key)) {
    if (icons.size > 8) icons.clear();
    const cv = document.createElement('canvas');
    cv.width = cv.height = 144;
    drawCharIcon(cv, charOf(i), false, look);
    icons.set(key, cv);
  }
  return icons.get(key);
}

// Figur an der Stelle (x, y), s = Pixel pro Einheit (die Figur ist etwa 2 Einheiten gross)
export function drawFigure(i, x, y, s, { turn = 0, sx = 1, sy = 1, sad = false, shadow = 0 } = {}) {
  if (shadow) {
    ctx.fillStyle = 'rgba(20,33,61,.2)';
    ellipse(ctx, x, shadow, s * 0.95, s * 0.2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(s * sx, s * sy);
  drawChar(ctx, charOf(i), sad, lookOf(i));
  ctx.restore();
}

// Figur im eigenen Wägeli von der Seite. (x, y) = Boden, dir -1 = fährt nach links, tilt kippt alles, lean nur die Figur.
// hold zeichnet etwas zwischen Figur und Korbrand (gleiche Einheiten, x zeigt in Fahrtrichtung)
export function drawRider(i, x, y, s, { dir = 1, tilt = 0, lean = 0, sad = false, turn = 0, hold } = {}) {
  const { item, stick } = cartOfPlayer(i);
  const how = { turn, stick, t: battle.t, mirror: dir < 0 };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * s, s);
  ctx.rotate(tilt);
  drawSideCart(ctx, item, false, how);
  ctx.save();
  ctx.translate(-0.05, -1.62 - (SEAT[charOf(i)] || 0));
  ctx.rotate(lean);
  ctx.scale(dir * 0.76, 0.76);
  drawChar(ctx, charOf(i), sad, lookOf(i));
  ctx.restore();
  hold?.();
  drawSideCart(ctx, item, true, how);
  ctx.restore();
}

// Figur, eingewickelt in WC-Papier. Die Streifen liegen nur auf der Figur, deshalb ein Zwischenbild
let mummyCanvas = null;
export function drawMummy(i, x, y, s, turn = 0) {
  mummyCanvas ||= document.createElement('canvas');
  const px = Math.max(8, Math.round(s * dpr));
  const size = px * 4;
  mummyCanvas.width = mummyCanvas.height = size;
  const c = mummyCanvas.getContext('2d');
  c.translate(size / 2, size / 2 + px * 0.2);
  c.scale(px, px);
  drawChar(c, charOf(i), true, lookOf(i));
  c.globalCompositeOperation = 'source-atop';
  for (const [dy, a, h] of [
    [-0.78, 0.1, 0.2],
    [0.14, -0.12, 0.25],
    [0.36, 0.1, 0.26],
    [0.58, -0.08, 0.26],
    [0.8, 0.09, 0.25],
    [1.02, -0.05, 0.26],
  ]) {
    c.save();
    c.translate(0, dy);
    c.rotate(a);
    c.fillStyle = '#ffffff';
    c.fillRect(-2, -h / 2, 4, h);
    c.fillStyle = '#aab4c4';
    c.fillRect(-2, h / 2 - 0.03, 4, 0.03);
    c.fillStyle = '#d5dbe6';
    for (let q = -8; q < 8; q++) c.fillRect(q * 0.24 + dy * 0.3, -h / 2, 0.018, h - 0.03);
    c.restore();
  }
  c.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(20,33,61,.2)';
  ellipse(ctx, x, y + s * 1.12, s, s * 0.2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.drawImage(mummyCanvas, -2 * s, -2.2 * s, 4 * s, 4 * s);
  ctx.restore();
  // loses Ende
  drawPaper(
    ctx,
    [
      [x + s * 0.72, y + s * 0.75],
      [x + s * 1.2, y + s * 0.95],
      [x + s * 1.1, y + s * 1.25],
      [x + s * 1.6, y + s * 1.3],
    ],
    s * 0.24,
  );
}

function drawPips(x, y, n, dir) {
  for (let k = 0; k < 3; k++) {
    const on = k < n;
    ctx.fillStyle = on ? GOLD : 'rgba(255,255,255,.22)';
    // der neueste Punkt hüpft kurz
    const fresh = on && k === n - 1 && battle.phase === 'fazit' && battle.won === dir > 0;
    const r = 5 + (fresh ? 5 * Math.max(0, 1 - battle.t / 0.6) : 0);
    ctx.beginPath();
    ctx.arc(x + dir * k * 14, y, r, 0, 7);
    ctx.fill();
  }
}

// Punktestand ganz oben: links ich, rechts das Gegenüber, je drei Siegpunkte
export function drawScore() {
  const w = Math.min(W - 16, 520);
  const x = (W - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(20,33,61,.94)';
  roundRect(ctx, x, y, w, 50, 16);
  ctx.fill();
  ctx.drawImage(iconOf(0), x + 4, y + 4, 42, 42);
  ctx.drawImage(iconOf(1), x + w - 46, y + 4, 42, 42);
  const room = w / 2 - 50 - 44;
  fitText('Du', x + 50, y + 18, 17, room, '#ffffff', { align: 'left' });
  fitText(battle.foe.n, x + w - 50, y + 18, 17, room, '#ffffff', { align: 'right' });
  drawPips(x + 56, y + 36, battle.wins[0], 1);
  drawPips(x + w - 56, y + 36, battle.wins[1], -1);
  drawText(battle.final ? 'Finale' : `Runde ${battle.nr}`, W / 2, y + 26, 17, '#ffb35c');
}

// Spiele, die in mehreren Durchgängen auf Punkte gehen: Köpfe und so viele Punkte, wie es braucht
export function drawPoints(points, goal, y = TOP + 19, x = W / 2) {
  const gap = goal > 3 ? 13 : 17;
  const w = 2 * (goal * gap + 44);
  const z = Math.min(1, (2 * Math.min(x, W - x) - 8) / w); // kleiner, wenn der Platz nicht reicht
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  roundRect(ctx, -w / 2, -17, w, 34, 17);
  ctx.fill();
  for (const i of [0, 1]) {
    const dir = i ? 1 : -1;
    ctx.drawImage(iconOf(i), dir * (w / 2 - 17) - 15, -15, 30, 30);
    for (let n = 0; n < goal; n++) {
      ctx.fillStyle = n < points[i] ? (i ? RED : GREEN) : '#cbd3df';
      ctx.beginPath();
      ctx.arc(dir * (w / 2 - 42 - n * gap), 0, goal > 3 ? 5 : 6.5, 0, 7);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#cbd3df';
  ctx.fillRect(-1, -9, 2, 18);
  ctx.restore();
}

// dasselbe mit Zahlen, wenn es viele Punkte gibt
export function drawCount([mine, theirs], y = TOP + 19, x = W / 2) {
  const half = Math.max(74, textWidth(String(Math.max(mine, theirs)), 18) + 62);
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  roundRect(ctx, x - half, y - 17, 2 * half, 34, 17);
  ctx.fill();
  ctx.drawImage(iconOf(0), x - half + 2, y - 15, 30, 30);
  ctx.drawImage(iconOf(1), x + half - 32, y - 15, 30, 30);
  drawText(String(mine), x - half / 2 + 11, y + 1, 18, GREEN);
  drawText(String(theirs), x + half / 2 - 11, y + 1, 18, RED);
  ctx.fillStyle = '#cbd3df';
  ctx.fillRect(x - 1, y - 9, 2, 18);
}

// Rennen: wie weit sind beide? u von 0 bis 1, goal = Beschriftung am Ziel
export function drawRaceBar(mine, theirs, goal) {
  const tag = textWidth(goal, 14) + 18;
  const x = 26;
  const w = W - 2 * x - tag - 8;
  const y = TOP + 18;
  ctx.fillStyle = 'rgba(20,33,61,.55)';
  roundRect(ctx, x - 14, y - 6, w + 28, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, x - 11, y - 3, w + 22, 6, 3);
  ctx.fill();
  ctx.fillStyle = NAVY;
  roundRect(ctx, x + w + 14, y - 12, tag, 24, 8);
  ctx.fill();
  drawText(goal, x + w + 14 + tag / 2, y + 1, 14, '#ffb35c');
  for (const [i, u] of [
    [1, theirs],
    [0, mine],
  ]) {
    ctx.drawImage(iconOf(i), x + clamp(u, 0, 1) * w - 16, y - 18, 32, 32);
  }
}

// Schleife quer über dem Bild
export function drawRibbon(txt, y, col, { x = W / 2, size = 30, turn = -0.04, age = 9 } = {}) {
  const pop = REDUCED_MOTION ? 1 : age < 0.22 ? 0.5 + (age / 0.22) * 0.58 : age < 0.32 ? 1.08 - (age - 0.22) * 0.8 : 1;
  const w = Math.min(textWidth(txt, size) + 44, W - 16);
  const h = size * 1.7;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(pop, pop);
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 20);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = col;
  roundRect(ctx, -w / 2, -h / 2, w, h, 16);
  ctx.fill();
  fitText(txt, 0, 2, size, w - 24, '#ffffff');
  ctx.restore();
}

// dunkle Tafel mit einer Zeile, z. B. für Hinweise
export function drawPill(txt, y, { x = W / 2, size = 16, col = '#ffffff', bg = 'rgba(20,33,61,.86)' } = {}) {
  const w = Math.min(textWidth(txt, size) + 30, 2 * Math.min(x, W - x) - 20);
  ctx.fillStyle = bg;
  roundRect(ctx, x - w / 2, y - size, w, size * 2, size);
  ctx.fill();
  fitText(txt, x, y + 1, size, w - 22, col);
}

// Balken für die restliche Zeit: u läuft von 1 bis 0
export function drawTimeBar(x, y, w, u, { h = 5, bg = 'rgba(255,255,255,.3)' } = {}) {
  ctx.fillStyle = bg;
  roundRect(ctx, x - w / 2, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = GOLD;
  roundRect(ctx, x - w / 2, y, Math.max(h, w * clamp(u, 0, 1)), h, h / 2);
  ctx.fill();
}

// dasselbe wie drawPill auf mehreren Zeilen, y = oben
export function drawNote(txt, x, y, w, size = 15) {
  const lines = splitText(txt, size, w - 22);
  ctx.fillStyle = 'rgba(20,33,61,.86)';
  roundRect(ctx, x - w / 2, y, w, lines.length * size * 1.25 + 14, 14);
  ctx.fill();
  lines.forEach((line, i) => drawText(line, x, y + 8 + (i + 0.55) * size * 1.25, size, '#ffffff'));
}

// Name über der Figur des Gegenübers
export function drawNameTag(c, name, x, y, size) {
  const w = textWidth(name, size) + size * 1.1;
  c.fillStyle = 'rgba(20,33,61,.86)';
  roundRect(c, x - w / 2, y - size * 0.8, w, size * 1.6, size * 0.8);
  c.fill();
  drawTextOn(c, name, x, y + size * 0.06, size, '#ffffff');
}

// In den Rennen durch den Gang steht der Name nur beim Start über dem anderen Wägeli: Später wäre er genau dort im Weg,
// wo die Strecke herkommt. Oben im Bild steht er ohnehin
const NAME_TIME = 2.5; // s nach dem «Los!»
export function drawStartName(c, x, y, size) {
  const left = battle.phase === 'spiel' ? NAME_TIME - battle.t : battle.phase === 'los' ? 1 : 0;
  if (left <= 0) return;
  const { n } = battle.foe;
  const half = textWidth(n, size) / 2 + 6;
  c.save();
  c.globalAlpha = Math.min(1, left / 0.5);
  drawTextOn(c, n, clamp(x, half, W - half), y, size, '#ffffff', 'rgba(20,33,61,.8)');
  c.restore();
}

// grosser Knopf auf der Leinwand
export function drawButton({ x, y, w, h }, txt, col, edge, { size = 25, down = false, ink = '#ffffff' } = {}) {
  const dy = down ? 4 : 0;
  ctx.fillStyle = edge;
  roundRect(ctx, x, y + 5, w, h, 18);
  ctx.fill();
  ctx.fillStyle = col;
  roundRect(ctx, x, y + dy, w, h, 18);
  ctx.fill();
  fitText(txt, x + w / 2, y + h / 2 + 2 + dy, size, w - 16, ink);
}
export const inside = ({ x, y, w, h }, px, py) => px >= x && px <= x + w && py >= y && py <= y + h;

// ---------- Laden als Hintergrund ----------

// Bühne für gezeichnete Spiele: gy = Bodenlinie, k = Massstab (390 Einheiten breit)
export function shopView() {
  const k = Math.min(W / 390, (H - TOP) / 540);
  return { k, gy: H - 196 * k };
}

let shopCanvas = null;
let shopKey = '';

export function drawShop({ k, gy }) {
  const key = [W, H, dpr, k, gy].join();
  if (key !== shopKey) {
    shopKey = key;
    shopCanvas = document.createElement('canvas');
    shopCanvas.width = Math.round(W * dpr);
    shopCanvas.height = Math.round(H * dpr);
    const c = shopCanvas.getContext('2d');
    c.scale(dpr, dpr);
    const s = 39 * k;
    paintStage(c, W, H, { s, ox: W / 2 - s * 5, gy });
  }
  ctx.drawImage(shopCanvas, 0, 0, W, H);
}
