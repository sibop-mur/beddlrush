// BeddlBattle: 3-2-1, Ergebnis der Runde und die Schlussszene
import { REDUCED_MOTION } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { roundRect, drawText, textWidth } from '../zeichnen/formen.js';
import { drawCart } from '../zeichnen/buehne.js';
import {
  GOLD,
  GREEN,
  NAVY,
  RED,
  drawFigure,
  drawMummy,
  drawPill,
  drawRibbon,
  fitText,
  iconOf,
  nameOf,
} from './bild.js';
import { drawDrop, drawSpeech } from './requisiten.js';
import { drawSunny } from './rad.js';
import { TIMES, game } from './partie.js';

export function drawCountdown() {
  const step = TIMES.los / 3;
  const n = 3 - Math.floor(battle.t / step);
  const u = (battle.t % step) / step;
  ctx.fillStyle = 'rgba(12,20,45,.35)';
  ctx.fillRect(0, 0, W, H);
  drawPill(game().goal, H * 0.3, { size: 20 });
  if (n < 1) return;
  const size = Math.min(190, H * 0.3) * (REDUCED_MOTION ? 1 : 1.35 - 0.35 * Math.min(1, u / 0.25));
  ctx.globalAlpha = 1 - Math.max(0, u - 0.75) * 3;
  ctx.save();
  ctx.translate(W / 2, H * 0.52);
  ctx.scale(size / 100, size / 100);
  ctx.shadowColor = 'rgba(0,0,0,.4)';
  ctx.shadowBlur = 20;
  drawText(String(n), 0, 0, 100, '#ffffff', NAVY);
  ctx.restore();
  ctx.globalAlpha = 1;
}

// Kurz nach dem Start gross «Los!»
export function drawGo(age) {
  if (age > 0.7) return;
  ctx.globalAlpha = 1 - Math.max(0, age - 0.35) / 0.35;
  drawRibbon('Los!', H * 0.4, GREEN, { size: 54, age });
  ctx.globalAlpha = 1;
}

// Schleife und kleine Tafel mit beiden Ergebnissen
export function drawRoundResult() {
  const { won, mine, theirs } = battle.rounds[battle.rounds.length - 1];
  const { describe, team, summary } = game();
  const u = REDUCED_MOTION ? 1 : clamp(battle.t / 0.25, 0, 1);
  ctx.fillStyle = `rgba(12,20,45,${0.4 * u})`;
  ctx.fillRect(0, 0, W, H);
  const w = Math.min(W - 40, 380);
  const x = (W - w) / 2;
  const y = H * 0.36;
  ctx.save();
  ctx.globalAlpha = u;
  ctx.translate(0, (1 - u) * 30);
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, x, y, w, 148, 22);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  [mine, theirs].forEach((d, i) => {
    const ry = y + 48 + i * 50;
    const best = team || won === (i === 0);
    if (best) {
      ctx.fillStyle = 'rgba(31,157,85,.14)';
      roundRect(ctx, x + 10, ry - 21, w - 20, 44, 14);
      ctx.fill();
    }
    ctx.drawImage(iconOf(i), x + 16, ry - 20, 40, 40);
    const txt = describe(d);
    const room = w - 94;
    const right = Math.min(textWidth(txt, 20), room * 0.6);
    fitText(nameOf(i), x + 64, ry + 2, 21, room - right, NAVY, { align: 'left' });
    fitText(txt, x + w - 20, ry + 2, 20, right, best ? GREEN : '#5b6475', { align: 'right' });
  });
  ctx.restore();
  const title = team ? summary(battle).title : won ? 'Punkt für dich!' : `Punkt für ${battle.foe.n}!`;
  drawRibbon(title, y - 14, won || team ? GREEN : RED, {
    size: 30,
    age: battle.t,
  });
}

// Schluss: Wer gewinnt, steht auf dem Podest. Wer verliert, räumt die Wägeli auf oder wird in WC-Papier gewickelt
export const tidiesUp = () => battle.nr % 2 === 1;

export function drawEnd() {
  const { won, wins, t } = battle;
  const k = Math.min(W / 390, H / 620);
  const x = W / 2;
  const floor = H - 170 * k;
  // ohne richtiges Ende gibt es auch niemanden auf dem Podest
  if (battle.reason === 'weg' || !battle.rounds.length) {
    drawSunny(x, H * 0.4);
    return;
  }
  if (game().team) {
    drawTeam(x, floor, k);
    return;
  }
  const winner = won ? 0 : 1;
  const wiggle = REDUCED_MOTION ? 0 : 1;
  drawSunny(x, floor - 190 * k, t * 0.15);
  ctx.fillStyle = 'rgba(180,120,10,.32)';
  ctx.fillRect(0, floor, W, H - floor);
  fitText(won ? 'Du gewinnst!' : `${battle.foe.n} gewinnt!`, x, 58 * k, 46 * k, W - 30, NAVY);
  drawText(`${wins[0]} : ${wins[1]}`, x, 116 * k, 52 * k, '#ffffff', NAVY);
  // Podest
  const pw = 150 * k;
  const ph = 96 * k;
  ctx.fillStyle = '#134a90';
  roundRect(ctx, x - pw / 2 - 12 * k, floor - ph - 10 * k, pw + 24 * k, 26 * k, 8 * k);
  ctx.fill();
  ctx.fillStyle = '#1f6fd1';
  ctx.fillRect(x - pw / 2, floor - ph + 8 * k, pw, ph - 8 * k);
  drawText('1', x, floor - ph / 2 + 8 * k, 56 * k, '#ffffff');
  const hop = wiggle * Math.abs(Math.sin(t * 5)) * 22 * k;
  drawFigure(winner, x, floor - ph - 82 * k - hop, 58 * k, { turn: wiggle * Math.sin(t * 5) * 0.08 });
  drawCrown(x, floor - ph - 172 * k - hop, 30 * k);
  if (tidiesUp()) drawTidyUp(1 - winner, floor + 92 * k, 34 * k);
  else drawWrapped(1 - winner, floor + 84 * k, k);
}

// Zusammen gespielt: Beide hüpfen nebeneinander
function drawTeam(x, floor, k) {
  const { t } = battle;
  const wiggle = REDUCED_MOTION ? 0 : 1;
  drawSunny(x, floor - 150 * k, t * 0.15);
  ctx.fillStyle = 'rgba(180,120,10,.32)';
  ctx.fillRect(0, floor, W, H - floor);
  fitText(game().summary(battle).title, x, 70 * k, 44 * k, W - 30, NAVY);
  for (const i of [0, 1]) {
    const hop = wiggle * Math.abs(Math.sin(t * 5 + i * 0.8)) * 26 * k;
    const at = x + (i ? 1 : -1) * 78 * k;
    drawFigure(i, at, floor - 74 * k - hop, 58 * k, {
      turn: wiggle * Math.sin(t * 5 + i) * 0.08,
      shadow: floor + 6 * k,
    });
  }
}

function drawCrown(x, y, s) {
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = '#a87400';
  ctx.lineWidth = s * 0.1;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s, y + s * 0.5);
  for (const [dx, dy] of [
    [-1.1, -0.5],
    [-0.5, 0],
    [0, -0.8],
    [0.5, 0],
    [1.1, -0.5],
    [1, 0.5],
  ]) {
    ctx.lineTo(x + dx * s, y + dy * s);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// schiebt eine lange Reihe Wägeli durchs Bild
function drawTidyUp(i, y, s) {
  const run = REDUCED_MOTION ? 0.55 : clamp(battle.t / TIMES.ende, 0, 1);
  const x = -2.6 * s + run * (W + 1.5 * s);
  const carts = 4;
  for (const front of [false, true]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    for (let n = carts - 1; n >= 0; n--) drawCart(ctx, 2.5 + n * 0.85, front, battle.t * 9);
    ctx.restore();
  }
  const push = REDUCED_MOTION ? 0 : Math.sin(battle.t * 14) * 0.06;
  drawFigure(i, x + s * 0.2, y - s * 1.05, s * 0.95, { turn: 0.3 + push, sad: true, shadow: y + s * 0.05 });
  for (let n = 0; n < 3; n++) {
    const a = (battle.t * 1.3 + n / 3) % 1;
    ctx.globalAlpha = 1 - a;
    drawDrop(ctx, x - s * (0.5 + n * 0.28), y - s * (2 + a), s * 0.13);
  }
  ctx.globalAlpha = 1;
}

function drawWrapped(i, y, k) {
  const x = W / 2 + 118 * k;
  const wob = REDUCED_MOTION ? 0 : Math.sin(battle.t * 7) * 0.07;
  drawMummy(i, x, y - 44 * k, 44 * k, wob);
  drawSpeech(ctx, 'Mmpf!', x + 16 * k, y - 150 * k, 24 * k, x + 4 * k, y - 96 * k);
}
