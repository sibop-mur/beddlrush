// BeddlBattle: Baguette-Ritter. Beide wählen geheim, wohin sie mit dem Baguette zielen und wo sie den Pfannendeckel halten.
// Dann rasen sie aufeinander los. Wer dort trifft, wo kein Deckel ist, holt einen Punkt. Zuerst drei Treffer gewinnt.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { circle, linearGradient, poly, radialGradient, roundRect, drawText, textWidth } from '../zeichnen/formen.js';
import {
  GREEN,
  NAVY,
  RED,
  TOP,
  drawButton,
  drawNameTag,
  drawPoints,
  drawRibbon,
  drawRider,
  drawShop,
  drawTimeBar,
  inside,
  isWide,
  nameOf,
  shopView,
} from './bild.js';
import { drawBang, drawSpeedLines } from './requisiten.js';
import { asPoints, decide, isHost, send } from './runde.js';

const GOAL = { '': 3, kopf: 5, hast: 3 };
const TIME = { '': 8, kopf: 8, hast: 5 }; // s zum Wählen, sind beide bereit, geht es sofort los
const RIDE = 1.1; // s bis zum Zusammenstoss
const SHOW = 1.7;
const HEIGHTS = [-2.15, -0.95]; // Oben (Kopf) und unten (Korb), in Einheiten der Figur

let s = null;

// ---------- Ablauf ----------

const newRun = nr => ({
  nr,
  state: 'waehlt', // waehlt, reitet, kracht
  t: 0, // seit Beginn dieses Zustands
  left: TIME[battle.rule],
  picks: [
    [-1, -1],
    [-1, -1],
  ], // je Person: Baguette, Deckel. 0 = oben, 1 = unten
  hits: [false, false], // wer hat getroffen?
  steps: 0,
});

function start() {
  // aim: wie weit das Baguette schon gesenkt ist, je Person
  s = { points: [0, 0], news: {}, aim: [0, 0], ...newRun(0) };
}

const chosen = i => s.picks[i].every(v => v >= 0);

function set(state) {
  s.state = state;
  s.t = 0;
}

function pick(what, v) {
  if (battle.phase !== 'spiel' || s.state !== 'waehlt' || chosen(0)) return;
  s.picks[0][what] = v;
  beep(v ? 420 : 620, 0.07, 'triangle', 0.08);
  if (chosen(0)) send({ w: [s.nr, ...s.picks[0]] });
}

function update(dt) {
  s.t += dt;
  for (const i of [0, 1]) s.aim[i] = clamp(s.aim[i] + (isShown(i) ? dt : -dt) * 5, 0, 1);
  if (battle.phase !== 'spiel') return;
  if (s.state === 'waehlt') {
    s.left -= dt / battle.speed; // überlegen darf man auch im schnelleren Finale gleich lang
    // Zeit um: Was fehlt, entscheidet der Zufall
    if (s.left <= 0) for (const k of [0, 1]) if (s.picks[0][k] < 0) pick(k, Math.random() < 0.5 ? 0 : 1);
    if (s.news[s.nr]) s.picks[1] = s.news[s.nr];
    if (chosen(0) && chosen(1)) {
      set('reitet');
      beep(330, 0.3, 'sawtooth', 0.05, 660);
    }
  } else if (s.state === 'reitet') {
    gallop();
    if (s.t >= RIDE) crash();
  } else if (s.t >= SHOW) next();
}

// Das eigene Baguette zeigt gleich, wohin es zielt. Beim anderen sieht man es erst im letzten Moment
function isShown(i) {
  if (s.state === 'waehlt') return i === 0 && s.picks[0][0] >= 0;
  return i === 0 || s.state === 'kracht' || s.t > RIDE * 0.55;
}

function gallop() {
  const n = Math.floor(s.t / 0.11);
  if (n === s.steps || !audio) return;
  s.steps = n;
  noiseHit(audio.currentTime, n % 2 ? 500 : 340, 0.06, 0.1, 'bandpass');
}

// Kopfnuss: Ein Treffer oben zählt doppelt
const isDouble = i => battle.rule === 'kopf' && s.hits[i] && s.picks[i][0] === 0;

// Treffer: Das Baguette kommt dort an, wo der andere den Deckel nicht hat
function crash() {
  set('kracht');
  const [mine, theirs] = s.picks;
  s.hits = [mine[0] !== theirs[1], theirs[0] !== mine[1]];
  for (const i of [0, 1]) {
    if (s.hits[i]) s.points[i] += isDouble(i) ? 2 : 1;
    const [x, y] = contact(i);
    burst(x, y, ['#f0b45e', '#c67a2c', '#ffe3ae'], s.hits[i] ? 12 : 16);
  }
  const [good, bad] = s.hits;
  if (good || bad) {
    shakeBy(0.35);
    if (audio) noiseHit(audio.currentTime + 0.005, 900, 0.12, 0.16, 'lowpass');
    beep(150, 0.2, 'square', 0.08, 60);
  }
  if (!good || !bad) beep(1250, 0.25, 'triangle', 0.08, 1180);
  if (good) setTimeout(() => arpeggio([784, 1047], 60, 0.05), 140);
  if (bad) buzz(120);
}

const goal = () => GOAL[battle.rule];
const isOver = () => Math.max(...s.points) >= goal() && s.points[0] !== s.points[1];

function next() {
  if (!isOver()) Object.assign(s, newRun(s.nr + 1));
  else if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
}

function receive({ w }) {
  if (Array.isArray(w)) s.news[w[0]] = [w[1] ? 1 : 0, w[2] ? 1 : 0];
}

function down(x, y) {
  for (const b of buttons()) if (inside(b, x, y)) pick(b.what, b.v);
}

// ---------- Zeichnen ----------

// Vier Knöpfe: Baguette und Deckel, je oben und unten. Quer stehen sie in einer Reihe
function buttons() {
  const { k, gy } = shopView();
  const names = ['Oben', 'Unten'];
  if (isWide()) {
    const w = (W - 50) / 4;
    const at = n => 10 + n * (w + 6) + (n > 1 ? 12 : 0);
    return [0, 1, 2, 3].map(n => ({ x: at(n), y: H - 48, w, h: 42, what: n >> 1, v: n % 2, txt: names[n % 2] }));
  }
  const h = Math.min(52 * k, 64);
  const w = Math.min((W - 126 * k - 34) / 2, 170);
  const left = W / 2 - (118 * k + 2 * w + 10) / 2 + 118 * k;
  const top = gy + 50 * k;
  return [0, 1, 2, 3].map(n => ({
    x: left + (n % 2) * (w + 10),
    y: top + (n >> 1) * (h + 10 * k),
    w,
    h,
    what: n >> 1,
    v: n % 2,
    txt: names[n % 2],
  }));
}

const ease = u => u * u * (3 - 2 * u);

// Wo stehen die beiden? Boden und Pixel pro Einheit
function riderAt(i) {
  const { k, gy } = shopView();
  const y = gy + 30 * k;
  const u = Math.min(W / 8.6, (y - TOP - 50) / 3.7);
  const far = Math.min(W / 2 - 1.5 * u, (isWide() ? 5.6 : 4.6) * u); // Abstand von der Mitte beim Start
  const near = 1.62 * u; // beim Zusammenstoss
  const hurt = s.state === 'kracht' && s.hits[1 - i];
  let d = far;
  let tilt = 0;
  if (s.state === 'waehlt' && s.nr) d = far + (near - far) * 0.6 * (1 - ease(clamp(s.t / 0.5, 0, 1)));
  else if (s.state === 'reitet') {
    const q = clamp(s.t / RIDE, 0, 1);
    d = far + 0.3 * u * Math.sin(Math.min(1, q * 5) * Math.PI) + (near - far) * q ** 2.4;
  } else if (s.state === 'kracht') {
    const back = 1 - Math.exp(-6 * s.t);
    d = near + (far - near) * (hurt ? 0.72 : 0.32) * back;
    if (hurt) tilt = -0.42 * Math.sin(clamp(s.t / 0.55, 0, 1) * Math.PI);
  }
  const dir = i ? -1 : 1;
  return { x: W / 2 - dir * d, y, u, dir, tilt, hurt };
}

// Punkt, an dem das Baguette von i ankommt
function contact(i) {
  const to = riderAt(1 - i);
  return [to.x + to.dir * 0.75 * to.u, to.y + HEIGHTS[Math.max(0, s.picks[i][0])] * to.u];
}

function drawBaguette(c, len, r) {
  c.fillStyle = '#8a4f1d';
  roundRect(c, 0, -r * 1.15, len, r * 2.3, r * 1.2);
  c.fill();
  c.fillStyle = linearGradient(c, 0, -r, 0, r, [
    [0, '#f4bd69'],
    [1, '#c67a2c'],
  ]);
  roundRect(c, r * 0.18, -r * 0.95, len - r * 0.36, r * 1.9, r);
  c.fill();
  c.strokeStyle = '#ffe9bd';
  c.lineWidth = r * 0.42;
  c.lineCap = 'round';
  c.beginPath();
  for (let q = r * 1.6; q < len - r * 1.8; q += r * 2.1) {
    c.moveTo(q, r * 0.42);
    c.lineTo(q + r * 1.05, -r * 0.5);
  }
  c.stroke();
}

function drawLid(c, x, y, r) {
  c.fillStyle = '#6b7687';
  circle(c, x, y, r);
  c.fillStyle = radialGradient(c, x - r * 0.3, y - r * 0.3, r * 0.05, r * 1.1, [
    [0, '#ffffff'],
    [1, '#a3afc0'],
  ]);
  circle(c, x, y, r * 0.87);
  c.strokeStyle = '#8a94a6';
  c.lineWidth = r * 0.09;
  c.beginPath();
  c.arc(x, y, r * 0.6, 0, 7);
  c.stroke();
  c.fillStyle = '#23262d';
  circle(c, x, y, r * 0.23);
}

function drawKnight(i) {
  const { x, y, u, dir, tilt, hurt } = riderAt(i);
  const riding = s.state === 'reitet';
  const fast = riding ? clamp(s.t / RIDE, 0, 1) ** 1.4 : 0;
  if (fast > 0.3) {
    const col = 'rgba(255,255,255,.95)';
    drawSpeedLines(ctx, x - dir * 1.5 * u, y - 1.5 * u, u * 1.3 * fast, 4, col, u * 0.44, i ? Math.PI : 0);
  }
  const bob = riding && !REDUCED_MOTION ? Math.abs(Math.sin(s.t * 26)) * 0.05 * u : 0;
  drawRider(i, x, y - bob, u, { dir, tilt, lean: fast * 0.12, sad: hurt, turn: (dir * x) / (u * 0.3) });
  const aim = ease(s.aim[i]);
  const level = what => HEIGHTS[Math.max(0, s.picks[i][what])];
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(dir * u, u);
  ctx.rotate(tilt);
  // Baguette: zuerst steil in der Luft, dann von der Hand zum Ziel. Hat der Deckel gehalten, ist es abgebrochen
  const hand = [0.32, -1.5];
  const goal = Math.atan2(level(0) - hand[1], 2.75 - hand[0]);
  const broken = s.state === 'kracht' && !s.hits[i];
  ctx.save();
  ctx.translate(...hand);
  ctx.rotate(-1.15 + (goal + 1.15) * aim);
  drawBaguette(ctx, broken ? 1.35 : 2.45, 0.21);
  ctx.restore();
  const lid = i === 0 && s.picks[0][1] >= 0 ? 1 : aim;
  drawLid(ctx, 0.98, -1.35 + (level(1) + 1.35) * lid, 0.52);
  ctx.restore();
}

function drawArena() {
  const view = shopView();
  const { k, gy } = view;
  drawShop(view);
  if (!isWide()) drawFlags();
  // Teppich
  ctx.fillStyle = '#b3202d';
  ctx.fillRect(0, gy + 14 * k, W, 32 * k);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, gy + 14 * k, W, 3.5 * k);
  ctx.fillRect(0, gy + 42 * k, W, 3.5 * k);
}

// Wimpel
function drawFlags() {
  const y = TOP + 46;
  const sag = 34;
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-6, y);
  ctx.quadraticCurveTo(W / 2, y + sag * 2, W + 6, y);
  ctx.stroke();
  const n = Math.round(W / 36);
  for (let q = 0; q < n; q++) {
    const u = (q + 0.5) / n;
    const py = y + 4 * sag * u * (1 - u);
    ctx.fillStyle = ['#e63946', '#ffd23f', '#1f6fd1', '#ffffff', '#1f9d55'][q % 5];
    poly(ctx, [
      [u * W - 13, py - 1],
      [u * W + 13, py - 1],
      [u * W, py + 26],
    ]);
    ctx.fill();
  }
}

function drawButtons() {
  const { k } = shopView();
  const all = buttons();
  const wide = isWide();
  const done = chosen(0);
  if (s.state !== 'waehlt') ctx.globalAlpha = 0.45;
  for (const b of all) {
    const on = s.picks[0][b.what] === b.v;
    const [col, edge] = on ? [GREEN, '#13683a'] : ['#ffffff', '#8a93a5'];
    if (done && !on) ctx.globalAlpha = 0.45;
    drawButton(b, b.txt, col, edge, { size: Math.min(24, b.h * 0.46), ink: on ? '#ffffff' : NAVY, down: on });
    ctx.globalAlpha = s.state === 'waehlt' ? 1 : 0.45;
  }
  for (const [what, name] of ['Baguette', 'Deckel'].entries()) {
    const b = all[what * 2];
    if (wide) {
      drawText(name, b.x + b.w + 3, b.y - 12, 16, NAVY, '#ffffff');
    } else {
      const x = b.x - 62 * k;
      drawText(name, x, b.y + b.h * 0.76, 17 * k, NAVY);
      ctx.save();
      ctx.translate(x, b.y + b.h * 0.3);
      ctx.scale(15 * k, 15 * k);
      if (what) drawLid(ctx, 0, 0, 0.92);
      else {
        ctx.rotate(-0.25);
        ctx.translate(-2, 0);
        drawBaguette(ctx, 4, 0.52);
      }
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

// Namen, mit Häkchen, sobald jemand gewählt hat
function drawTags() {
  for (const i of [0, 1]) {
    const { x, y, u } = riderAt(i);
    const done = s.state === 'waehlt' && (i ? !!s.news[s.nr] : chosen(0));
    const txt = nameOf(i) + (done ? ' ✓' : '');
    // lange Namen rücken nach aussen, damit das Baguette sie nicht verdeckt
    const half = textWidth(txt, 15) / 2 + 8;
    const out = Math.max(0, half - 0.7 * u) * (i ? 1 : -1);
    drawNameTag(ctx, txt, clamp(x + out, half + 6, W - half - 6), y - 3.3 * u, 15);
  }
}

// Was gerade los ist, gross in der Mitte
function drawNews() {
  const { y: ground, u } = riderAt(0);
  const y = isWide() ? ground - 3.3 * u : (TOP + 110 + ground - 3.8 * u) / 2;
  const { points } = s;
  if (s.state === 'waehlt') {
    const { foe } = battle;
    if (chosen(0)) drawText(`${foe.n} überlegt noch …`, W / 2, y, 25, '#ffffff', NAVY);
    else if (s.nr && s.t < 1.1 && points[0] === points[1] && points[0] >= goal()) {
      drawRibbon('Der nächste Treffer gewinnt!', y, '#1f6fd1', { size: 23, age: s.t });
    } else {
      const n = Math.ceil(s.left);
      const beat = 1 + 0.15 * Math.max(0, 1 - (n - s.left) / 0.2);
      const big = isWide() ? Math.min(32, 1.6 * u) : 32; // quer steht es zwischen den Namen
      drawText(n > 3 ? 'Wähl geheim!' : `Noch ${n} …`, W / 2, y, n > 3 ? big : 1.2 * big * beat, '#ffffff', NAVY);
      drawTimeBar(W / 2, y + 0.8 * big, 5 * big, s.left / TIME[battle.rule], { h: 0.3 * big, bg: NAVY });
    }
  }
  if (s.state !== 'kracht') return;
  const [good, bad] = s.hits;
  let news = ['Beide gehalten!', '#1f6fd1'];
  if (good && bad) news = ['Beide getroffen!', '#ff8c1a'];
  else if (good) news = [isDouble(0) ? 'Kopfnuss: +2!' : 'Treffer!', GREEN];
  else if (bad) news = [isDouble(1) ? 'Autsch, Kopfnuss!' : 'Autsch!', RED];
  drawRibbon(news[0], y, news[1], { size: 32, age: s.t });
}

function draw() {
  drawArena();
  drawPoints(s.points, goal());
  drawTags();
  drawKnight(1);
  drawKnight(0);
  if (s.state === 'kracht' && s.t < 0.5) {
    for (const i of [0, 1]) if (s.hits[i]) drawBang(ctx, ...contact(i), 1.25 * riderAt(i).u, s.t / 0.5);
  }
  drawButtons();
  drawNews();
}

export const ritter = {
  name: 'Baguette-Ritter',
  goal: 'Wer trifft zuerst dreimal?',
  how: ['Wähl geheim: Baguette oben oder unten?', 'Und wohin mit dem Deckel?', 'Treffer, wo kein Deckel ist'],
  rules: {
    kopf: { n: 'Kopfnuss', t: 'Treffer oben zählen doppelt, 5 Punkte gewinnen' },
    hast: { n: 'Keine Zeit', t: 'Du hast nur fünf Sekunden zum Wählen' },
  },
  icon(c) {
    for (const a of [-0.75, 0.75 - Math.PI]) {
      c.save();
      c.rotate(a);
      c.translate(-29, 0);
      drawBaguette(c, 58, 6.2);
      c.restore();
    }
    drawLid(c, 0, 1, 14);
  },
  plan: () => ({}),
  start,
  update,
  draw,
  receive,
  down,
  waiting: () => s.state === 'waehlt' && chosen(0) && s.left < -1.5,
  peek: () => ({ s, buttons }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'battle',
  musicLevel: () => clamp(3 + s.points[0] + s.points[1], 3, 8),
};
