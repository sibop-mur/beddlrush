// BeddlBattle: Schäri, Stei, Pfanne! Beide wählen geheim ein Zeichen. Wer gewinnt, haut mit der Salami zu. Wer verliert,
// hält die Pfanne über den Kopf. Sind beide Zeichen gleich, darf niemand drücken. Zuerst drei Punkte gewinnt.
// Jedes Handy misst selber, wie lange man seit dem Aufdecken gebraucht hat. Eine langsame Verbindung zählt so nicht mit.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import {
  circle,
  drawSignText,
  drawText,
  drawTextOn,
  ellipse,
  linearGradient,
  poly,
  radialGradient,
  roundRect,
} from '../zeichnen/formen.js';
import {
  BLUE,
  GOLD,
  GREEN,
  NAVY,
  RED,
  TOP,
  drawFigure,
  drawNameTag,
  drawNote,
  drawPill,
  drawPoints,
  drawRibbon,
  drawShop,
  drawTimeBar,
  fitText,
  inside,
  isWide,
  nameOf,
  shopView,
} from './bild.js';
import { drawBang, drawDrop, drawRoll, drawStar } from './requisiten.js';
import { asPoints, clock, decide, isHost, seconds, send } from './runde.js';

const GOAL = 3;
const PICK = 4; // s zum Wählen, sind beide bereit, geht es sofort weiter
const COUNT = 0.9; // s «Schäri, Stei …» bis zum Aufdecken, dazu kommt etwas Zufall
const LIMIT = 2.2; // s zum Drücken, bei jedem Mal etwas weniger
const LIMIT_LESS = 0.12;
const LIMIT_MIN = 1.2;
const CALM = 1.15; // s, so lange darf bei Gleichstand niemand zucken
const TOGETHER = 100; // ms, so nah beieinander haben beide gezuckt
const LOCK = 0.55; // s Pause nach dem falschen Knopf
const SHOW = 1.9; // s, so lange sieht man, was passiert ist, ohne Punkt etwas kürzer
const SHOW_CALM = 1.35;
const SWAP_FROM = 2; // ab dem dritten Mal können die Knöpfe den Platz tauschen
const BLINK = 0.4; // s, so lange sieht man die Zeichen bei «Nur kurz»
const ROUNDS = 24; // so viele verschiedene Durchgänge lost der Gastgeber aus

const SIGNS = ['Schäri', 'Stei', 'Papier']; // jedes schlägt das davor
const ORANGE = '#ff8c1a';

let s = null;

// ---------- Ablauf ----------

const plan = () => ({
  waits: Array.from({ length: ROUNDS }, () => Math.round(Math.random() * 80) / 100),
  swaps: Array.from({ length: ROUNDS }, () => +(Math.random() < 0.5)),
  fish: Array.from({ length: ROUNDS }, () => Math.floor(Math.random() * 3)),
});

const newTurn = nr => ({
  nr,
  state: 'waehlt', // waehlt, zaehlt, zeigt (Knopf drücken), folge
  t: 0, // seit Beginn dieses Zustands
  left: PICK,
  picks: [-1, -1],
  from: 0, // eigene Uhr beim Aufdecken
  mine: 0, // eigene Zeit in Millisekunden, 0 = noch nicht gedrückt, Infinity = gar nicht
  lock: 0,
  wrong: '', // zuletzt falsch gedrückter Knopf
  out: null, // { kind, who, by } was passiert ist, who = wer den Punkt holt (-1 = niemand), by = wer zuschlägt
  beats: 0,
});

function start() {
  s = {
    points: [0, 0],
    bumps: [0, 0], // Beulen am Kopf
    signs: {}, // Durchgang -> Zeichen vom anderen Handy
    acts: {}, // Durchgang -> Zeit vom anderen Handy, Infinity = nicht gedrückt
    ...newTurn(0),
  };
}

function set(state) {
  s.state = state;
  s.t = 0;
}

const elapsed = () => Math.round((clock() - s.from) * 1000);
const limit = () => Math.max(LIMIT_MIN, LIMIT - LIMIT_LESS * s.nr);
const pause = () => COUNT + battle.plan.waits[s.nr % ROUNDS];

// Wer schlägt zu? 0 = ich, 1 = das Gegenüber, -1 = Gleichstand
function hitter() {
  const gap = (s.picks[0] - s.picks[1] + 3) % 3;
  if (!gap) return -1;
  const winner = gap === 1 ? 0 : 1;
  return battle.rule === 'verkehrt' ? 1 - winner : winner;
}

// Der richtige Knopf für mich, leer = nicht drücken
const right = () => ['hau', 'schutz', ''].at(hitter());

function pick(sign) {
  if (battle.phase !== 'spiel' || s.state !== 'waehlt' || s.picks[0] >= 0) return;
  s.picks[0] = sign;
  send({ w: [s.nr, sign] });
  beep(420 + 120 * sign, 0.08, 'triangle', 0.09);
}

function update(dt) {
  s.t += dt;
  s.lock -= dt;
  if (battle.phase !== 'spiel') return;
  if (s.state === 'waehlt') {
    s.left -= dt / battle.speed; // überlegen darf man auch im schnelleren Finale gleich lang
    if (s.left <= 0) pick(Math.floor(Math.random() * 3));
    s.picks[1] = s.signs[s.nr] ?? -1;
    if (s.picks[0] >= 0 && s.picks[1] >= 0) set('zaehlt');
  } else if (s.state === 'zaehlt') {
    countBeats();
    if (s.t >= pause()) reveal();
  } else if (s.state === 'zeigt') judge();
  else if (s.t >= (s.out.who < 0 ? SHOW_CALM : SHOW)) next();
}

// «Schäri, Stei …» im Takt
function countBeats() {
  const n = Math.min(3, 1 + Math.floor((s.t / COUNT) * 3));
  if (n === s.beats) return;
  s.beats = n;
  beep([330, 392, 262][n - 1], 0.09, 'square', 0.05);
}

function reveal() {
  set('zeigt');
  s.from = clock();
  s.lock = 0;
  arpeggio([988, 1319], 45, 0.07);
}

// Eigene Zeit steht fest: dem anderen Handy sagen. 0 = nicht gedrückt
function settle(ms) {
  s.mine = ms || Infinity;
  send({ a: [s.nr, ms] });
}

function act(what) {
  if (battle.phase !== 'spiel' || s.state !== 'zeigt' || s.mine || s.lock > 0) return;
  if (right() && right() !== what) {
    s.lock = LOCK;
    s.wrong = what;
    beep(170, 0.22, 'sawtooth', 0.06, 90);
    buzz(50);
    return;
  }
  settle(Math.max(1, elapsed()));
  beep(right() ? 880 : 240, 0.07, 'triangle', 0.08);
  judge();
}

// Beide Handys kennen beide Zeiten und kommen zum gleichen Schluss
function judge() {
  const theirs = s.acts[s.nr];
  if (!s.mine) {
    const late = elapsed() > 1000 * (right() ? limit() : CALM);
    if (late || elapsed() > theirs) settle(0);
  }
  if (!s.mine || !theirs) return;
  const times = [s.mine, theirs];
  const by = hitter();
  const slept = times.every(ms => ms === Infinity);
  if (by < 0) {
    if (slept) result('ruhig', -1, by);
    else if (Math.abs(times[0] - times[1]) < TOGETHER) result('beide', -1, by);
    else result('zuckt', times[0] < times[1] ? 1 : 0, by);
  } else if (slept) result('schlaf', -1, by);
  else if (times[by] < times[1 - by]) result('treffer', by, by);
  else result('dong', -1, by);
}

const HIT_AT = 0.16; // s, dann landet die Salami

function result(kind, who, by) {
  set('folge');
  s.out = { kind, who, by };
  if (who >= 0) s.points[who]++;
  if (kind === 'treffer') {
    s.bumps[1 - by]++;
    setTimeout(() => land(1 - by), HIT_AT * 1000);
  } else if (kind === 'dong') setTimeout(() => dong(1 - by), HIT_AT * 1000);
  else if (who === 0) arpeggio([660, 880, 1175], 70, 0.05);
  else if (who === 1) beep(260, 0.3, 'triangle', 0.08, 150);
}

function land(i) {
  const { x, top } = placeOf(i);
  burst(x, top, ['#d9605c', '#ffd9c7', '#ffffff'], 14);
  shakeBy(0.4);
  beep(150, 0.22, 'square', 0.09, 55);
  if (audio) noiseHit(audio.currentTime + 0.005, 800, 0.13, 0.18, 'lowpass');
  if (i) setTimeout(() => arpeggio([784, 1047], 60, 0.05), 140);
  else buzz(140);
}

function dong(i) {
  shakeBy(0.15);
  beep(740, 0.7, 'triangle', 0.13, 722);
  beep(1118, 0.5, 'sine', 0.08, 1100);
  buzz(i ? 40 : 70);
}

const isOver = () => Math.max(...s.points) >= GOAL;

function next() {
  if (!isOver()) Object.assign(s, newTurn(s.nr + 1));
  else if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
}

function receive({ w, a }) {
  if (w) s.signs[w[0]] = clamp(Math.floor(+w[1]) || 0, 0, 2);
  if (a) s.acts[a[0]] = +a[1] > 0 ? +a[1] : Infinity;
}

// ---------- Knöpfe ----------

// Die drei Zeichen. Quer stehen sie unten in der Mitte
function signBoxes() {
  const { k, gy } = shopView();
  const wide = isWide();
  const gap = 10;
  const w = wide ? 108 : (Math.min(W, 460) - 28 - 2 * gap) / 3;
  const h = wide ? Math.min(84, H - gy - 24) : Math.min(116 * k, 128);
  const x = W / 2 - (3 * w + 2 * gap) / 2;
  const y = wide ? H - h - 5 : gy + 70 * k;
  return SIGNS.map((txt, sign) => ({ x: x + sign * (w + gap), y, w, h, sign, txt }));
}

// «Zuschlagen» und «Schützen», quer links und rechts beim Daumen
function actionBoxes() {
  const { k, gy } = shopView();
  const wide = isWide();
  const list = ['hau', 'schutz'];
  if (s.nr >= SWAP_FROM && battle.plan.swaps[s.nr % ROUNDS]) list.reverse();
  if (battle.rule === 'fisch') list.splice(battle.plan.fish[s.nr % ROUNDS], 0, 'fisch');
  const n = list.length;
  const gap = 10;
  if (wide) {
    const w = Math.min(190, W * 0.23);
    const h = n > 2 ? H - gy - 42 : Math.min(118, H - gy + 20);
    const xs = n > 2 ? [10, (W - w) / 2, W - w - 10] : [10, W - w - 10];
    return list.map((what, i) => ({ what, x: xs[i], y: H - h - 10, w, h }));
  }
  const all = Math.min(W, 460) - 24;
  const w = (all - (n - 1) * gap) / n;
  const h = Math.min(116 * k, 128);
  return list.map((what, i) => ({ what, x: (W - all) / 2 + i * (w + gap), y: gy + 70 * k, w, h }));
}

function down(x, y) {
  if (s.state === 'waehlt') for (const b of signBoxes()) if (inside(b, x, y)) pick(b.sign);
  if (s.state === 'zeigt') for (const b of actionBoxes()) if (inside(b, x, y)) act(b.what);
}

function key(e) {
  const n = ['1', '2', '3'].indexOf(e.key);
  const side = { ArrowLeft: 0, ArrowRight: -1 }[e.key];
  if (s.state === 'waehlt' && n >= 0) pick(n);
  else if (s.state === 'zeigt' && (n >= 0 || side !== undefined)) act(actionBoxes().at(side ?? n)?.what);
}

// ---------- Sachen zeichnen ----------

function outline(c, w, col) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineJoin = c.lineCap = 'round';
  c.stroke();
}

// Salami von links nach rechts, der Griff liegt bei 0/0. flip = spiegelverkehrt gezeichnet, nur die Schrift nicht
function drawSalami(c, len, th, flip = false) {
  const body = () => roundRect(c, 0, -th / 2, len, th, th * 0.48);
  c.save();
  c.strokeStyle = '#efe0c0';
  c.lineWidth = th * 0.1;
  c.beginPath();
  c.moveTo(len - 2, 0);
  c.bezierCurveTo(len + th * 0.5, -th * 0.5, len + th * 0.8, th * 0.2, len, 0);
  c.stroke();
  c.fillStyle = linearGradient(c, 0, -th / 2, 0, th / 2, [
    [0, '#d9605c'],
    [0.45, '#b7383d'],
    [1, '#7f1f27'],
  ]);
  body();
  c.fill();
  c.save();
  body();
  c.clip();
  // Fettstückli und Schnur
  for (let k = 0; k < 26; k++) {
    c.fillStyle = `rgba(255,236,214,${0.45 + (k % 5) * 0.09})`;
    const [x, y] = [((k * 37) % 100) / 100, ((k * 61) % 100) / 100];
    ellipse(c, x * len, (y - 0.5) * th, th * (0.03 + (k % 3) * 0.02), th * 0.035, k);
    c.fill();
  }
  c.strokeStyle = 'rgba(255,244,224,.6)';
  c.lineWidth = th * 0.05;
  c.beginPath();
  for (let q = th * 0.3; q < len; q += th * 0.62) {
    c.moveTo(q, -th / 2);
    c.quadraticCurveTo(q + th * 0.16, 0, q, th / 2);
  }
  c.stroke();
  c.fillStyle = '#fff6e2';
  c.fillRect(len / 2 - th * 0.95, -th / 2, th * 1.9, th);
  c.restore();
  body();
  outline(c, th * 0.085, '#5e131a');
  c.translate(len / 2, 1);
  if (flip) c.scale(-1, 1);
  drawSignText(c, 'SALAMI', 0, 0, th * 0.29, th * 1.7, '#a02a31');
  c.restore();
}

// Pfanne umgedreht, der Rand liegt bei 0/0. r = halbe Breite
function drawHelmet(c, r) {
  c.fillStyle = '#5a3218';
  roundRect(c, r * 1.2, -r * 0.2, r * 0.95, r * 0.24, r * 0.12);
  c.fill();
  outline(c, r * 0.05, '#2a1508');
  c.fillStyle = '#8a93a5';
  roundRect(c, r * 0.92, -r * 0.15, r * 0.38, r * 0.14, r * 0.04);
  c.fill();
  c.fillStyle = linearGradient(c, -r, 0, r, 0, [
    [0, '#4d5667'],
    [0.35, '#6d778b'],
    [1, '#262b36'],
  ]);
  c.beginPath();
  c.moveTo(-r, 0);
  c.quadraticCurveTo(-r * 0.92, -r * 0.62, -r * 0.62, -r * 0.62);
  c.lineTo(r * 0.62, -r * 0.62);
  c.quadraticCurveTo(r * 0.92, -r * 0.62, r, 0);
  c.closePath();
  c.fill();
  outline(c, r * 0.055, '#151922');
  c.fillStyle = '#8792a6';
  roundRect(c, -r * 1.06, -r * 0.09, r * 2.12, r * 0.17, r * 0.08);
  c.fill();
  outline(c, r * 0.045, '#151922');
  c.strokeStyle = 'rgba(255,255,255,.55)';
  c.lineWidth = r * 0.075;
  c.beginPath();
  c.moveTo(-r * 0.72, -r * 0.2);
  c.quadraticCurveTo(-r * 0.68, -r * 0.44, -r * 0.5, -r * 0.48);
  c.stroke();
}

// Pfanne von oben mit Spiegelei
function drawPan(c, x, y, r, a = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.fillStyle = '#6b3d1e';
  roundRect(c, r * 1.08, -r * 0.17, r * 1.2, r * 0.34, r * 0.16);
  c.fill();
  outline(c, r * 0.08, '#2a1508');
  c.fillStyle = '#9aa4b6';
  c.fillRect(r * 0.86, -r * 0.12, r * 0.34, r * 0.24);
  c.fillStyle = '#151922';
  circle(c, 0, 0, r * 1.04);
  c.fillStyle = '#39414f';
  circle(c, 0, 0, r * 0.96);
  c.fillStyle = radialGradient(c, -r * 0.3, -r * 0.3, r * 0.1, r, [
    [0, '#717c91'],
    [1, '#343b48'],
  ]);
  circle(c, 0, 0, r * 0.78);
  c.rotate(-a);
  c.fillStyle = '#ffffff';
  ellipse(c, r * 0.04, r * 0.04, r * 0.48, r * 0.4, 0.4);
  c.fill();
  ellipse(c, -r * 0.2, r * 0.18, r * 0.26, r * 0.24);
  c.fill();
  c.fillStyle = '#ffb21a';
  circle(c, r * 0.08, 0, r * 0.2);
  c.fillStyle = 'rgba(255,255,255,.7)';
  circle(c, r * 0.02, -r * 0.07, r * 0.055);
  c.restore();
}

// Der Fisch, der nie stimmt, r = halbe Länge
function drawFish(c, r) {
  c.fillStyle = '#6d8a4d';
  poly(c, [
    [r * 0.5, 0],
    [r * 1.05, -r * 0.45],
    [r * 0.95, r * 0.45],
  ]);
  c.fill();
  c.fillStyle = '#8fae63';
  ellipse(c, -r * 0.1, 0, r * 0.8, r * 0.44);
  c.fill();
  outline(c, r * 0.07, '#4a6130');
  c.strokeStyle = '#4a6130';
  c.lineWidth = r * 0.07;
  c.beginPath();
  c.arc(-r * 0.3, 0, r * 0.34, -0.9, 0.9);
  for (const [dx, dy] of [
    [-1, -1],
    [1, -1],
  ]) {
    c.moveTo(-r * 0.62 - dx * r * 0.08, -r * 0.1 - dy * r * 0.08);
    c.lineTo(-r * 0.62 + dx * r * 0.08, -r * 0.1 + dy * r * 0.08);
  }
  c.stroke();
  // so stinkt er
  c.strokeStyle = 'rgba(110,190,70,.95)';
  c.lineWidth = r * 0.08;
  c.beginPath();
  for (const x of [-0.45, 0, 0.45]) {
    c.moveTo(x * r, -r * 0.6);
    c.quadraticCurveTo((x + 0.14) * r, -r * 0.75, x * r, -r * 0.9);
    c.quadraticCurveTo((x - 0.14) * r, -r * 1.05, x * r, -r * 1.2);
  }
  c.stroke();
}

function drawScissors(c, s0) {
  c.save();
  c.rotate(0.12);
  c.scale(s0, s0);
  for (const q of [-1, 1]) {
    c.save();
    c.scale(q, 1);
    c.rotate(0.36);
    c.fillStyle = q < 0 ? '#eef2f8' : '#cfd6e2';
    poly(c, [
      [-0.13, 0.14],
      [-0.15, -0.9],
      [0.02, -1.3],
      [0.15, 0.14],
    ]);
    c.fill();
    outline(c, 0.07, '#5b6475');
    ellipse(c, -0.06, 0.66, 0.29, 0.4);
    outline(c, 0.26, '#9d1424');
    outline(c, 0.17, RED);
    c.restore();
  }
  c.fillStyle = '#5b6475';
  circle(c, 0, 0.02, 0.11);
  c.fillStyle = '#c3cad6';
  circle(c, 0, 0.02, 0.05);
  c.restore();
}

function drawStone(c, r) {
  const shape = [
    [-0.95, 0.2],
    [-0.72, -0.5],
    [-0.1, -0.82],
    [0.6, -0.62],
    [0.98, 0.02],
    [0.78, 0.6],
    [0.1, 0.78],
    [-0.66, 0.66],
  ].map(p => p.map(v => v * r));
  c.fillStyle = linearGradient(c, 0, -r, 0, r, [
    [0, '#c3cad6'],
    [1, '#727d92'],
  ]);
  poly(c, shape);
  c.fill();
  outline(c, r * 0.12, '#4a5469');
  c.strokeStyle = 'rgba(74,84,105,.6)';
  c.lineWidth = r * 0.09;
  c.beginPath();
  c.moveTo(-r * 0.1, -r * 0.7);
  c.lineTo(r * 0.12, -r * 0.2);
  c.lineTo(r * 0.7, r * 0.06);
  c.moveTo(r * 0.12, -r * 0.2);
  c.lineTo(-r * 0.24, r * 0.3);
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,.55)';
  ellipse(c, -r * 0.42, -r * 0.34, r * 0.22, r * 0.12, -0.7);
  c.fill();
}

function drawSheet(c, r) {
  c.fillStyle = '#ffffff';
  poly(c, [
    [r * 0.4, -r * 0.5],
    [r * 1.08, -r * 0.5],
    [r * 1.08, r * 1.08],
    [r * 0.84, r * 0.92],
    [r * 0.6, r * 1.1],
    [r * 0.4, r * 0.96],
  ]);
  c.fill();
  outline(c, r * 0.08, '#98a3b6');
  drawRoll(c, -r * 0.12, -r * 0.14, r);
}

// Zeichen in der Mitte, r = etwa halbe Höhe
function drawSign(c, sign, r) {
  if (sign === 0) drawScissors(c, r * 0.86);
  else if (sign === 1) drawStone(c, r);
  else drawSheet(c, r * 0.88);
}

// ---------- Szene ----------

// Wo steht jemand? x, Mitte y, Grösse u, oberster Punkt des Kopfs
function placeOf(i) {
  const { k, gy } = shopView();
  const u = (isWide() ? 46 : 54) * k;
  const x = W / 2 + (i ? 1 : -1) * 92 * k;
  const y = gy + 10 * k - u * 1.1;
  return { x, y, u, top: y - u * 1.05 };
}

// Karte mit dem Zeichen über dem Kopf. open von 0 (verdeckt) bis 1
function cardBox(i) {
  const { k } = shopView();
  const { x, top } = placeOf(i);
  const size = isWide() ? Math.min(62, top - TOP - 14) : Math.min(94 * k, top - TOP - 110 * k);
  // Quer bleibt dazwischen Platz für «Jetzt!»
  if (isWide()) return { x: W / 2 + (i ? 1 : -1) * (size / 2 + 66), y: top - size * 0.5 - 6, size };
  return { x: x + (i ? 1 : -1) * 6 * k, y: top - size * 0.5 - 40 * k, size };
}

function drawCard(i, open, txt = '') {
  const { x, y, size } = cardBox(i);
  const out = s.state === 'folge' ? s.out : null;
  const by = out?.by ?? -1;
  const winner = by < 0 ? -1 : battle.rule === 'verkehrt' ? 1 - by : by;
  const col = winner < 0 ? BLUE : winner === i ? GREEN : RED;
  const u = REDUCED_MOTION ? Math.round(open) : open;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.max(0.06, Math.abs(1 - 2 * u)), 1);
  ctx.fillStyle = 'rgba(20,33,61,.28)';
  roundRect(ctx, -size / 2, -size / 2 + 5, size, size, size * 0.2);
  ctx.fill();
  const face = u > 0.5;
  ctx.fillStyle = face ? '#ffffff' : NAVY;
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.2);
  ctx.fill();
  outline(ctx, size * 0.055, face ? col : '#ffffff');
  if (face) drawSign(ctx, s.picks[i], size * 0.32);
  else drawTextOn(ctx, txt || '?', 0, size * 0.04, size * 0.56, GOLD);
  ctx.restore();
}

// So weit sind die Karten aufgedeckt
function opened() {
  if (s.state === 'folge') return 1;
  if (s.state !== 'zeigt') return 0;
  const t = clock() - s.from;
  if (battle.rule === 'kurz' && t > BLINK) return clamp(1 - (t - BLINK) / 0.12, 0, 1);
  return clamp(t / 0.1, 0, 1);
}

const BUMPS = [
  [0.32, -0.98, 0.24, 0.3],
  [-0.34, -0.96, 0.21, -0.35],
  [0, -1.12, 0.26, 0],
];

function drawBumps(i, x, y, u) {
  const n = Math.min(BUMPS.length, s.bumps[i]);
  for (let k = 0; k < n; k++) {
    const fresh = k === n - 1 && s.state === 'folge' && s.out.kind === 'treffer' && s.out.who !== i;
    const pop = fresh ? clamp((s.t - HIT_AT) / 0.25, 0, 1) : 1;
    if (!pop) continue;
    const [bx, by, r, a] = BUMPS[k];
    ctx.save();
    ctx.translate(x + bx * u, y + by * u);
    ctx.rotate(a);
    const size = r * u * pop * (fresh && !REDUCED_MOTION ? 1 + 0.18 * Math.sin(s.t * 14) * (1 - pop * 0.5) : 1);
    ctx.fillStyle = '#c9344f';
    ellipse(ctx, 0, 0, size * 1.05, size * 1.35);
    ctx.fill();
    ctx.fillStyle = '#ff7d90';
    ellipse(ctx, 0, -size * 0.04, size * 0.86, size * 1.16);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ellipse(ctx, -size * 0.3, -size * 0.6, size * 0.2, size * 0.3, 0.4);
    ctx.fill();
    // Pflaster
    ctx.fillStyle = '#ffe3c2';
    for (const q of [-0.7, 0.7]) {
      ctx.save();
      ctx.rotate(q);
      roundRect(ctx, -size * 0.62, -size * 0.16, size * 1.24, size * 0.32, size * 0.14);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}

// Kiste zwischen den beiden, darauf liegen Salami und Pfanne bereit
function drawTable() {
  const { k, gy } = shopView();
  const [x, y] = [W / 2, gy + 14 * k];
  const [w, h] = [62 * k, 40 * k];
  ctx.fillStyle = 'rgba(20,33,61,.2)';
  ellipse(ctx, x, y + 2 * k, w * 0.62, 6 * k);
  ctx.fill();
  ctx.fillStyle = '#9a622c';
  roundRect(ctx, x - w / 2, y - h, w, h, 4 * k);
  ctx.fill();
  for (let q = 0; q < 2; q++) {
    ctx.fillStyle = q ? '#cf9550' : '#dba860';
    roundRect(ctx, x - w / 2 + 3 * k, y - h + (3 + q * 18.5) * k, w - 6 * k, 15 * k, 2 * k);
    ctx.fill();
  }
  const by = s.state === 'folge' && ['treffer', 'dong'].includes(s.out.kind) ? s.out : null;
  if (!by) {
    ctx.save();
    ctx.translate(x - 32 * k, y - h - 8 * k);
    ctx.rotate(-0.08);
    drawSalami(ctx, 64 * k, 15 * k);
    ctx.restore();
  }
  if (by?.kind !== 'dong') {
    ctx.save();
    ctx.translate(x - 3 * k, y - h - (by ? 0 : 15) * k);
    drawHelmet(ctx, 21 * k);
    ctx.restore();
  }
}

function drawPerson(i) {
  const { x, y, u } = placeOf(i);
  const dir = i ? -1 : 1;
  const out = s.state === 'folge' ? s.out : null;
  const hurt = out?.kind === 'treffer' && out.by !== i && s.t > HIT_AT;
  const hits = out && out.by === i && ['treffer', 'dong'].includes(out.kind);
  const guards = out?.kind === 'dong' && out.by !== i;
  let hop = 0;
  if (s.state === 'zaehlt' && !REDUCED_MOTION && s.t < COUNT) {
    hop = Math.abs(Math.sin((s.t / COUNT) * 3 * Math.PI)) * 0.22;
  }
  const squash = hurt ? 0.3 * Math.exp(-(s.t - HIT_AT) * 5) * Math.cos((s.t - HIT_AT) * 22) : 0;
  const lean = hits ? 0.2 * dir * Math.min(1, s.t / HIT_AT) : 0;
  const shiver =
    out?.kind === 'zuckt' && out.who !== i && !REDUCED_MOTION ? Math.sin(s.t * 60) * 0.05 * Math.exp(-s.t * 2) : 0;
  const by = y - hop * u + squash * u;
  drawFigure(i, x, by, u, {
    turn: lean + shiver,
    sx: 1 + squash * 0.6,
    sy: 1 - squash,
    sad: hurt || (out?.kind === 'zuckt' && out.who !== i),
    shadow: y + u * 1.12,
  });
  drawBumps(i, x, by, u * (1 - squash * 0.4));
  if (guards) {
    const u0 = clamp(s.t / 0.1, 0, 1);
    const ring = s.t > HIT_AT && !REDUCED_MOTION ? Math.sin(s.t * 70) * 0.05 * Math.exp(-(s.t - HIT_AT) * 4) : 0;
    ctx.save();
    ctx.translate(x, by - u * (0.62 + 0.8 * (1 - u0)));
    ctx.rotate(ring - 0.06 * dir);
    ctx.scale(dir, 1);
    drawHelmet(ctx, u * 0.98);
    ctx.restore();
    if (s.t > HIT_AT) {
      for (const q of [0, 1]) drawDrop(ctx, x - dir * (1.15 + 0.2 * q) * u, by - (0.1 - 0.5 * q) * u, u * 0.1);
    }
  }
  if (hurt) drawDizzy(x, by - u * 1.35, u);
}

function drawDizzy(x, y, u) {
  for (let k = 0; k < 4; k++) {
    const a = s.t * 5 + (k * Math.PI) / 2;
    drawStar(
      ctx,
      x + Math.cos(a) * u * 0.9,
      y + Math.sin(a) * u * 0.24,
      u * 0.15,
      5,
      k % 2 ? GOLD : '#ffffff',
      0.45,
      a,
    );
  }
}

// Salami in der Luft: Der Schlag geht von hinten über den Kopf auf den anderen
function drawBlow() {
  const { out } = s;
  if (s.state !== 'folge' || !['treffer', 'dong'].includes(out.kind)) return;
  const me = placeOf(out.by);
  const to = placeOf(1 - out.by);
  const dir = out.by ? -1 : 1;
  const { u } = me;
  const len = Math.abs(to.x - me.x) * 0.92;
  const q = clamp(s.t / HIT_AT, 0, 1);
  const rest = out.kind === 'dong' ? -0.5 : -0.26;
  const back = s.t > HIT_AT ? (out.kind === 'dong' ? 0.5 : 0.12) * (1 - Math.exp(-(s.t - HIT_AT) * 9)) : 0;
  const angle = -2.1 + (2.1 + rest) * q * q - back;
  ctx.save();
  ctx.translate(me.x + dir * u * 0.3, me.y - u * 0.35);
  ctx.scale(dir, 1);
  if (q < 1 && !REDUCED_MOTION) {
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineCap = 'round';
    for (const [r, w] of [
      [len * 0.96, u * 0.12],
      [len * 0.8, u * 0.08],
    ]) {
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(0, 0, r, angle - 0.9, angle - 0.15);
      ctx.stroke();
    }
  }
  ctx.rotate(angle);
  drawSalami(ctx, len, u * 0.62, dir < 0);
  ctx.restore();
  const t = s.t - HIT_AT;
  if (t < 0) return;
  const hitY = out.kind === 'dong' ? to.top - u * 0.32 : to.top + u * 0.1;
  if (t < 0.45) drawBang(ctx, to.x - dir * u * 0.35, hitY, u * 0.95, t / 0.45);
  if (t > 1.2) return;
  ctx.save();
  ctx.translate(to.x + dir * u * 0.1, hitY - u * 0.95);
  ctx.rotate(0.1 * dir);
  const pop = REDUCED_MOTION ? 1 : 1 + 0.5 * Math.max(0, 1 - t / 0.12);
  ctx.scale(pop, pop);
  drawTextOn(ctx, out.kind === 'dong' ? 'DONG!' : 'Zack!', 0, 0, u * 0.72, '#ffffff', NAVY);
  ctx.restore();
}

// ---------- Anzeigen ----------

const PADS = {
  hau: { txt: 'Zuschlagen', col: ORANGE, edge: '#b85a00' },
  schutz: { txt: 'Schützen', col: '#2f7fe0', edge: '#174a90' },
  fisch: { txt: 'Fisch', col: '#5f9e46', edge: '#3a6928' },
};

// Knopf mit Bild. on = gedrückt, dim = blass
function drawPad({ x, y, w, h }, txt, col, edge, paint, { on = false, dim = false, ink = '#ffffff' } = {}) {
  const d = on ? 5 : 0;
  ctx.save();
  if (dim) ctx.globalAlpha = 0.4;
  ctx.fillStyle = edge;
  roundRect(ctx, x, y + 6, w, h, 18);
  ctx.fill();
  ctx.fillStyle = col;
  roundRect(ctx, x, y + d, w, h, 18);
  ctx.fill();
  ctx.save();
  ctx.translate(x + w / 2, y + d + h * 0.62);
  paint(h);
  ctx.restore();
  fitText(txt, x + w / 2, y + d + h * 0.18, Math.min(21, h * 0.2), w - 16, ink);
  ctx.restore();
}

function drawPads() {
  if (s.state === 'waehlt') {
    const mine = s.picks[0];
    for (const b of signBoxes()) {
      drawPad(b, b.txt, '#ffffff', '#b9c3d3', h => drawSign(ctx, b.sign, h * 0.26), {
        ink: NAVY,
        on: mine === b.sign,
        dim: mine >= 0 && mine !== b.sign,
      });
    }
    return;
  }
  const live = s.state === 'zeigt';
  for (const b of actionBoxes()) {
    // Vor dem Aufdecken bleibt offen, welcher Knopf wo ist
    if (s.state === 'zaehlt') {
      drawPad(b, '', '#c5ccd8', '#a3adbd', h => drawTextOn(ctx, '?', 0, -h * 0.1, h * 0.5, '#ffffff'), { dim: true });
      continue;
    }
    const { txt, col, edge } = PADS[b.what];
    const wrong = live && s.lock > 0;
    const paint = h => {
      const r = Math.min(h * 0.24, b.w * 0.16);
      if (b.what === 'hau') {
        ctx.rotate(-0.12);
        ctx.translate(-r * 2.2, 0);
        drawSalami(ctx, r * 4.4, r * 1.15);
      } else if (b.what === 'schutz') drawPan(ctx, -r * 0.5, 0, r, -0.12);
      else drawFish(ctx, r * 1.25);
    };
    drawPad(b, txt, col, edge, paint, { on: wrong && b.what === s.wrong, dim: !live || !!s.mine || wrong });
    if (wrong && b.what === s.wrong) {
      drawTextOn(ctx, 'Falsch!', b.x + b.w / 2, b.y + b.h / 2, Math.min(34, b.w * 0.22), '#ffffff', RED);
    }
  }
}

function drawTags() {
  for (const i of [0, 1]) {
    const { x, y, u } = placeOf(i);
    const done = s.state === 'waehlt' && (i ? s.signs[s.nr] !== undefined : s.picks[0] >= 0);
    let txt = nameOf(i) + (done ? ' ✓' : '');
    // Am Schluss sieht man, wer wie schnell war
    const ms = i ? s.acts[s.nr] : s.mine;
    if (s.state === 'folge' && s.out.by >= 0 && ms < Infinity) txt += `: ${seconds(ms / 1000)}`;
    drawNameTag(ctx, txt, x, y + u * (isWide() ? 1.2 : 1.34), isWide() ? 13 : 15);
  }
}

const REMIND = 'Gewonnen? Zuschlagen! Verloren? Schützen!';
const RULE_REMIND = {
  verkehrt: 'Verkehrt: Wer verliert, haut zu!',
  fisch: 'Der Fisch ist immer falsch',
  kurz: 'Schau gut hin, die Zeichen verschwinden',
};

// In den ersten beiden Durchgängen steht da, was zu tun ist
function drawReminder() {
  const reversed = battle.rule === 'verkehrt';
  if (s.state === 'folge' || (s.nr > 1 && !reversed)) return;
  const txt = (s.nr % 2 || reversed) && battle.rule ? RULE_REMIND[battle.rule] : REMIND;
  const { k, gy } = shopView();
  if (isWide()) {
    const { x, size } = cardBox(0);
    const room = x - size / 2; // links neben den Karten
    drawNote(txt, room / 2, TOP + 4, Math.min(190, room - 16), 14);
  } else drawPill(txt, gy + 52 * k, { size: Math.min(15, W / 27) });
}

function drawNews() {
  const { k } = shopView();
  const wide = isWide();
  const card = cardBox(0);
  const y = wide ? TOP + 50 : card.y;
  if (s.state === 'waehlt') {
    const n = Math.ceil(s.left);
    if (s.picks[0] >= 0) drawText(`${battle.foe.n} wählt noch …`, W / 2, wide ? y : TOP + 66 * k, 23, '#ffffff', NAVY);
    else {
      drawText('Wähl geheim!', W / 2, wide ? y : TOP + 66 * k, wide ? 24 : 29, '#ffffff', NAVY);
      drawTimeBar(W / 2, (wide ? y : TOP + 66 * k) + 20, 130, s.left / PICK, { h: 8, bg: NAVY });
      if (n <= 0) return;
    }
  } else if (s.state === 'zaehlt') {
    const txt = ['Schäri …', 'Schäri, Stei …', 'Schäri, Stei …'][Math.max(0, s.beats - 1)];
    drawText(txt, W / 2, wide ? y : TOP + 66 * k, wide ? 19 : 30 * Math.max(0.8, k), '#ffffff', NAVY);
  } else if (s.state === 'zeigt') {
    if (s.t < 0.5 && opened() > 0.5) drawText('Jetzt!', W / 2, y, 34 * Math.max(0.8, k), GOLD, NAVY);
  } else {
    const [txt, col] = newsText();
    drawRibbon(txt, wide ? TOP + 48 : TOP + 70 * k, col, { size: wide ? 22 : 25, age: s.t });
  }
  drawReminder();
}

function newsText() {
  const { kind, who, by } = s.out;
  const { n } = battle.foe;
  if (kind === 'treffer') return who ? ['Autsch! Punkt für ' + n, RED] : ['Treffer! Punkt für dich', GREEN];
  if (kind === 'dong') return by ? ['Gut geschützt!', BLUE] : [`${n} hat die Pfanne!`, BLUE];
  if (kind === 'zuckt') return who ? [`Gezuckt! Punkt für ${n}`, RED] : [`${n} hat gezuckt! Punkt für dich`, GREEN];
  if (kind === 'ruhig') return ['Gleich! Beide sind ruhig', BLUE];
  if (kind === 'beide') return ['Gleich, und beide gezuckt!', '#69738a'];
  return ['Beide eingeschlafen …', '#69738a'];
}

function draw() {
  drawShop(shopView());
  drawPoints(s.points, GOAL);
  drawTable();
  const last = s.state === 'folge' && s.out.by >= 0 ? s.out.by : 0;
  drawPerson(1 - last);
  drawPerson(last);
  const open = opened();
  if (s.state !== 'waehlt') for (const i of [0, 1]) drawCard(i, open);
  else {
    // das eigene Zeichen sieht man schon, vom anderen nur, dass es bereit ist
    if (s.picks[0] >= 0 && !isWide()) drawCard(0, 1);
    if (s.signs[s.nr] !== undefined) drawCard(1, 0);
  }
  drawTags();
  drawBlow();
  drawPads();
  drawNews();
}

export const pfanne = {
  name: 'Schäri, Stei, Pfanne!',
  goal: 'Wer holt zuerst drei Punkte?',
  how: [
    'Wähl geheim: Schäri, Stei oder Papier',
    'Gewonnen: Zuschlagen! Verloren: Schützen!',
    'Gleiches Zeichen? Finger weg!',
  ],
  rules: {
    verkehrt: { n: 'Verkehrte Welt', t: 'Wer verliert, haut zu. Wer gewinnt, muss sich schützen' },
    fisch: { n: 'Fauler Fisch', t: 'Ein dritter Knopf ist dabei, der immer falsch ist' },
    kurz: { n: 'Nur kurz', t: 'Die Zeichen sind nur einen Augenblick zu sehen' },
  },
  icon(c) {
    drawPan(c, -6, 6, 17, 0.5);
    c.save();
    c.translate(-22, -8);
    c.rotate(-0.42);
    drawSalami(c, 52, 13);
    c.restore();
  },
  plan,
  start,
  update,
  draw,
  receive,
  down,
  key,
  waiting: () =>
    (s.state === 'waehlt' && s.picks[0] >= 0 && s.left < -1.5) ||
    (s.state === 'zeigt' && !!s.mine && elapsed() > 1000 * (limit() + 1.5)),
  peek: () => ({ s, signBoxes, actionBoxes, right }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'battle',
  musicLevel: () => clamp(3 + s.points[0] + s.points[1], 3, 8),
};
