// BeddlBattle: Glücksrad. Es dreht sich und bleibt beim ausgelosten Spiel stehen, gespielte Spiele sind grau.
import { REDUCED_MOTION } from '../kern/dom.js';
import { clamp, mod } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { arpeggio, beep } from '../ton/ton.js';
import { circle, poly, radialGradient, roundRect, drawText } from '../zeichnen/formen.js';
import { GREEN, NAVY, RED, TOP, drawRibbon, fitText, isWide } from './bild.js';
import { drawRays } from './requisiten.js';
import { GAMES } from './spiele.js';

const KEYS = Object.keys(GAMES);
const COLORS = ['#ff8c1a', '#1f6fd1', '#ffffff', '#e2483d', '#ffd23f', '#1f9d55'];
const PART = (2 * Math.PI) / KEYS.length;
// Das letzte Feld liegt neben dem ersten und soll nicht gleich gefärbt sein
export const colorOf = k => COLORS[k && k === KEYS.length - 1 && k % COLORS.length === 0 ? 2 : k % COLORS.length];
// Die Bilder sitzen abwechselnd aussen und innen, so dürfen sie grösser sein als ihr Feld breit ist
const seat = k => (k % 2 ? 0.555 : 0.815);
const SPIN = 2.3; // s, danach steht das Rad
const TURNS = 3;

const ease = u => 1 - (1 - u) ** 3;
const time = () => (battle.phase === 'rad' ? battle.t : SPIN + 1); // hinter der Karte steht es still
const chosen = () => (battle.phase === 'veto' ? battle.refused : battle); // auf dieses Spiel zeigt es
let ticked = 0;

// Winkel des Rads: am Schluss steht das Spiel oben beim Zeiger, nicht immer genau in der Mitte
function angle() {
  const off = Math.sin(battle.nr * 7.3) * PART * 0.32;
  const end = -KEYS.indexOf(chosen().key) * PART + off;
  const u = REDUCED_MOTION ? 1 : clamp(time() / SPIN, 0, 1);
  return end - (1 - ease(u)) * TURNS * 2 * Math.PI;
}

// Spiel, das gerade unter dem Zeiger durchläuft
const passing = () => GAMES[KEYS[mod(Math.round(-angle() / PART), KEYS.length)]];

// Klicken des Zeigers und der Gong am Schluss
export function wheelSound(dt) {
  const at = battle.t < dt ? NaN : Math.floor(angle() / PART + 0.5);
  if (battle.t < SPIN && at !== ticked && !Number.isNaN(at)) beep(1500, 0.02, 'square', 0.03);
  ticked = at;
  if (battle.t >= SPIN && battle.t - dt < SPIN) arpeggio([659, 880, 1319], 70, 0.06);
}

// Ein Feld des Rads. used: dieses Spiel war schon dran
function drawPart(c, k, r, used) {
  const mid = -Math.PI / 2 + k * PART;
  c.fillStyle = used ? '#c3cad6' : colorOf(k);
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, r, mid - PART / 2, mid + PART / 2);
  c.fill();
  c.strokeStyle = 'rgba(20,33,61,.25)';
  c.lineWidth = 2;
  c.stroke();
}

// Die Bilder sind etwa 60 breit
function drawIcon(c, k, r, used) {
  c.save();
  c.rotate(k * PART);
  c.globalAlpha = used ? 0.35 : 1;
  c.translate(0, -r * seat(k));
  c.scale(r / 242, r / 242);
  GAMES[KEYS[k]].icon(c);
  c.restore();
}

// Alle Felder einmal als Bild, danach dreht sich nur noch das Bild
let disc = null;
let discKey = '';
function drawDisc(r) {
  const used = KEYS.map(k => k !== chosen().key && battle.played.includes(k));
  const half = r + 2;
  const px = Math.ceil(2 * half * dpr);
  const key = [px, ...used].join();
  if (key !== discKey) {
    discKey = key;
    disc ||= document.createElement('canvas');
    disc.width = disc.height = px;
    const c = disc.getContext('2d');
    c.translate(px / 2, px / 2);
    c.scale(px / (2 * half), px / (2 * half));
    used.forEach((u, k) => drawPart(c, k, r, u));
    used.forEach((u, k) => drawIcon(c, k, r, u));
  }
  ctx.drawImage(disc, -half, -half, 2 * half, 2 * half);
}

// Sonnenstrahlen, auch hinter dem Warteraum
export function drawSunny(x, y, turn = 0) {
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(0, 0, W, H);
  drawRays(ctx, x, y, W + H, 'rgba(245,181,30,.45)', REDUCED_MOTION ? 0 : turn);
}

// Rad und Tafel stehen untereinander, auf einem quer gehaltenen Handy nebeneinander
function layout() {
  const h = 92;
  if (isWide()) {
    const r = Math.min(W * 0.21, (H - TOP - 66) / 2);
    const y = TOP + 44 + r;
    return { r, x: W * 0.25, y, sign: { x: W * 0.47, y: y - h / 2, w: W * 0.5, h } };
  }
  const r = Math.min(W * 0.41, (H - TOP - 190) / 2, 210);
  const y = TOP + 44 + r;
  const w = Math.min(W - 40, 380);
  return { r, x: W / 2, y, sign: { x: (W - w) / 2, y: Math.min(y + r + 34, H - h - 14), w, h } };
}

export function drawWheel() {
  const { r, x, y, sign } = layout();
  const stands = time() >= SPIN;
  drawSunny(x, y, battle.t * 0.12);
  ctx.save();
  ctx.translate(x, y);
  // weicher Schatten als Verlauf, das ist viel schneller als shadowBlur
  ctx.fillStyle = radialGradient(ctx, 0, 10, r, r + 36, [
    [0, 'rgba(90,50,0,.42)'],
    [1, 'rgba(90,50,0,0)'],
  ]);
  circle(ctx, 0, 10, r + 36);
  ctx.fillStyle = NAVY;
  circle(ctx, 0, 0, r + 15);
  ctx.save();
  ctx.rotate(angle());
  drawDisc(r);
  ctx.restore();
  // Lämpchen am Rand
  for (let k = 0; k < 24; k++) {
    const on = (k + Math.floor(battle.t * (stands ? 6 : 12))) % 2;
    ctx.fillStyle = on ? '#ffd23f' : '#ffffff';
    const a = (k * Math.PI) / 12;
    circle(ctx, Math.cos(a) * (r + 7.5), Math.sin(a) * (r + 7.5), 3.4);
  }
  ctx.fillStyle = NAVY;
  circle(ctx, 0, 0, r * 0.19);
  ctx.fillStyle = '#ffd23f';
  circle(ctx, 0, 0, r * 0.15);
  drawText('BR', 0, 2, r * 0.15, NAVY);
  // Zeiger
  ctx.save();
  ctx.translate(0, -r - 30);
  if (!stands && !REDUCED_MOTION) ctx.rotate(Math.sin(battle.t * 40) * 0.09);
  poly(ctx, [
    [-18, -2],
    [18, -2],
    [0, 33],
  ]);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = '#e63946';
  ctx.fill();
  ctx.restore();
  ctx.restore();
  drawChoice(sign, stands);
  if (battle.phase === 'veto') drawVeto(sign, y);
}

// Jemand will dieses Spiel nicht: Stempel auf die Tafel
function drawVeto({ x, y, w, h }, wheelY) {
  const { by } = battle.refused;
  const u = REDUCED_MOTION ? 1 : clamp(battle.t / 0.2, 0, 1);
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(-0.11);
  ctx.scale(2.4 - 1.4 * ease(u), 2.4 - 1.4 * ease(u));
  ctx.globalAlpha = u;
  ctx.fillStyle = 'rgba(255,255,255,.88)';
  roundRect(ctx, -92, -31, 184, 62, 12);
  ctx.fill();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 6;
  ctx.stroke();
  drawText('VETO!', 0, 3, 46, RED);
  ctx.restore();
  drawRibbon(by ? `${battle.foe.n} will ein anderes Spiel!` : 'Dein Veto: anderes Spiel!', wheelY, by ? RED : GREEN, {
    size: 25,
    age: battle.t,
  });
}

// Tafel zum Rad: welches Spiel es ist und ob eine Sonderregel gilt. Auf dem Rad sind die Bilder klein, hier steht es gross
function drawChoice({ x, y, w, h }, stands) {
  ctx.save();
  ctx.shadowColor = 'rgba(90,50,0,.3)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.restore();
  // Bis das Rad steht, laufen Bild und Name mit
  const game = stands ? GAMES[chosen().key] : passing();
  const pop = stands ? 1 + 0.12 * Math.max(0, 1 - (time() - SPIN) / 0.25) : 1;
  ctx.save();
  ctx.globalAlpha *= stands ? 1 : 0.4;
  ctx.translate(x + 47, y + h / 2);
  ctx.scale(1.1 * pop, 1.1 * pop);
  game.icon(ctx);
  ctx.restore();
  const room = w - 104;
  const mid = x + 88 + room / 2;
  if (!stands) {
    const small = battle.final ? 'Finale! Alles läuft schneller' : `Runde ${battle.nr}`;
    fitText(small, mid, y + 25, 19, room, battle.final ? '#e2483d' : '#5b6475');
    fitText(game.name, mid, y + 60, 29, room, '#9aa4b5');
    return;
  }
  const rule = game.rules[chosen().rule];
  fitText(game.name, mid, y + (rule ? 29 : h / 2 + 2), 31 * pop, room, NAVY);
  if (!rule) return;
  ctx.fillStyle = '#1f6fd1';
  roundRect(ctx, x + 88, y + 52, room, 29, 15);
  ctx.fill();
  fitText(rule.n, mid, y + 68, 18, room - 16, '#ffffff');
}
