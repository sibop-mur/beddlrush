// BeddlBattle: Wägelischlange. Auf dem Parkplatz stehen leere Wägeli. Wer eines überfährt, hängt es an seine Schlange.
// Anhalten geht nicht. Wer in die andere Schlange fährt, verliert den Punkt, die eigene darf man kreuzen.
// Jedes Handy rechnet die eigene Schlange und sagt selber, ob sie in die andere gefahren ist, genau so, wie man es sieht.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { audio, beep, noiseHit } from '../ton/ton.js';
import { circle, drawSignText, ellipse, linearGradient, poly, radialGradient, roundRect } from '../zeichnen/formen.js';
import { TOP, drawFigure, drawNameTag, drawPill, isWide, nameOf } from './bild.js';
import {
  FIELD,
  STICK,
  drawDarkness,
  drawHud,
  drawStick,
  fieldSteer,
  fieldView,
  hear,
  inField,
  lag,
  newBackdrop,
  openField,
  resetLink,
  tell,
  toScreen,
  upright,
} from './arena.js';
import { drawBang } from './requisiten.js';
import { GOAL, newBout } from './durchgang.js';
import { asPoints, isHost, round2, send } from './runde.js';

const ROUNDS = 6; // so viele Durchgänge lost der Gastgeber aus
const ROOM = [42, 46, 348, 570]; // so weit kommt man, dahinter stehen Autos

const STEP = 9; // Abstand zwischen zwei Punkten auf dem gefahrenen Weg
const GAP = 18; // Abstand zwischen zwei Wägeli
const FIRST = 4; // so viele Wägeli am Anfang
const MOST = 44;
const SPEED = [112, 165]; // Einheiten pro Sekunde: am Anfang und nach RUSH Sekunden
const RUSH = 45;
const TURN = 3.8; // so schnell lenkt man
const GRIP = 2.3; // Glatteis: so schnell gehen die Räder dorthin, wo man hinlenkt
const TOUCH = 19; // so nah kracht es
const PICK = 27; // so nah hängt man ein Wägeli an
const FREE = 5; // so viele leere Wägeli stehen gleichzeitig da
const GROW = 3.2; // s, dann wird die Schlange von selber länger

let s = null;
const bout = newBout({
  open: newRound,
  onFall(len) {
    s.snakes[1].len = clamp(len || 1, 1, MOST);
    wreck(1);
  },
  tie: 0.25, // so knapp hintereinander heisst frontal zusammengestossen
  even: longest,
});

// ---------- Ablauf ----------

// Leere Wägeli: nicht am Rand, nicht zu nah beim vorherigen
function planSpots() {
  const list = [];
  for (let tries = 0; list.length < 60 && tries < 900; tries++) {
    const [x, y] = [72 + Math.random() * 246, 86 + Math.random() * 440];
    const near = list.slice(-4).some(p => Math.hypot(p[0] - x, p[1] - y) < 90);
    if (!near) list.push([Math.round(x), Math.round(y), Math.round(Math.random() * 62) / 10]);
  }
  return list;
}

// Parkfelder links und rechts, [Seite, Höhe]
const LOTS = [
  [0, 122],
  [1, 190],
  [0, 258],
  [1, 326],
  [0, 394],
  [1, 462],
  [0, 530],
];

// Feierabend: In welcher Reihenfolge die Autos wegfahren, [Parkfeld, Zeit]
function planLeaving() {
  const list = [...LOTS.keys()].sort(() => Math.random() - 0.5);
  return list.map((lot, k) => [lot, round2(3 + k * 2.9 + Math.random() * 0.8)]);
}

const plan = () => ({
  first: +(Math.random() < 0.5),
  spots: Array.from({ length: ROUNDS }, planSpots),
  leaving: Array.from({ length: ROUNDS }, planLeaving),
});

const CORNERS = [
  [96, 464, -Math.PI / 2],
  [294, 140, Math.PI / 2],
];

function newSnake(i) {
  const [x, y, a] = CORNERS[((i === 0) === isHost() ? battle.plan.first : 1 - battle.plan.first) ^ (bout.nr % 2)];
  const path = [];
  for (let k = FIRST * 2 + 1; k >= 0; k--) path.push([x - Math.cos(a) * k * STEP, y - Math.sin(a) * k * STEP]);
  return {
    x,
    y,
    a, // Fahrtrichtung
    vx: 0,
    vy: 0,
    ix: 0,
    iy: 0,
    path, // gefahrener Weg, alle STEP Einheiten ein Punkt
    known: path.length, // so viele Punkte stimmen sicher, der Rest ist vorausgerechnet
    len: FIRST,
    ex: 0,
    ey: 0,
    out: -1, // Sekunden seit dem Unfall
    pulse: 9, // Sekunden, seit ein Wägeli dazukam
  };
}

function newRound() {
  s = {
    snakes: [newSnake(0), newSnake(1)],
    taken: new Set(), // Nummern der Wägeli, die schon weg sind
    grown: 0,
    bang: null,
    honked: 0,
  };
}

// Frontal: Die längere Schlange gewinnt
function longest() {
  const [mine, theirs] = s.snakes.map(sn => sn.len);
  return mine === theirs ? 2 : +(mine < theirs);
}

function start() {
  bout.start();
  openField(0, FIELD.h, true);
  resetLink();
}

const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const speedAt = t => SPEED[0] + (SPEED[1] - SPEED[0]) * clamp(t / RUSH, 0, 1);

const turnTo = (sn, want, most) => (sn.a += clamp(angle(want - sn.a), -most, most));

function advance(sn, dt) {
  const v = speedAt(bout.t);
  if (Math.hypot(sn.ix, sn.iy) > 0.2) turnTo(sn, Math.atan2(sn.iy, sn.ix), TURN * dt);
  // An der Wand dreht man von selber ab
  const [x0, y0, x1, y1] = ROOM;
  const [dx, dy] = [Math.cos(sn.a), Math.sin(sn.a)];
  if ((sn.x <= x0 && dx < 0) || (sn.x >= x1 && dx > 0)) turnTo(sn, dy >= 0 ? Math.PI / 2 : -Math.PI / 2, 11 * dt);
  if ((sn.y <= y0 && dy < 0) || (sn.y >= y1 && dy > 0)) turnTo(sn, dx >= 0 ? 0 : Math.PI, 11 * dt);
  const hold = battle.rule === 'glatt' ? 1 - Math.exp(-GRIP * dt) : 1;
  sn.vx += (Math.cos(sn.a) * v - sn.vx) * hold;
  sn.vy += (Math.sin(sn.a) * v - sn.vy) * hold;
  sn.x = clamp(sn.x + sn.vx * dt, x0, x1);
  sn.y = clamp(sn.y + sn.vy * dt, y0, y1);
  const last = sn.path[sn.path.length - 1];
  const far = Math.hypot(sn.x - last[0], sn.y - last[1]);
  if (far >= STEP) {
    const u = STEP / far;
    sn.path.push([last[0] + (sn.x - last[0]) * u, last[1] + (sn.y - last[1]) * u]);
  }
}

// Ort auf dem gefahrenen Weg, d Einheiten hinter der Spitze: [x, y, Richtung]
function along(sn, d) {
  const last = sn.path.length - 1;
  const rest = Math.hypot(sn.x - sn.path[last][0], sn.y - sn.path[last][1]);
  let [p, q, u] = [[sn.x, sn.y], sn.path[last], rest ? d / rest : 0];
  if (d >= rest) {
    const k = (d - rest) / STEP;
    const i = clamp(last - Math.floor(k), 1, last);
    [p, q, u] = [sn.path[i], sn.path[i - 1], clamp(k % 1, 0, 1)];
  }
  // Wird das Gegenüber zurechtgerückt, gleitet vor allem der Kopf an den neuen Ort
  const pull = Math.exp(-d / 60);
  const a = p[0] === q[0] && p[1] === q[1] ? sn.a : Math.atan2(p[1] - q[1], p[0] - q[0]);
  return [p[0] + (q[0] - p[0]) * u + sn.ex * pull, p[1] + (q[1] - p[1]) * u + sn.ey * pull, a];
}

const bodyOf = sn => Array.from({ length: sn.len }, (_, k) => along(sn, k * GAP));

// Die leeren Wägeli, die gerade dastehen: [Nummer, x, y, Richtung]
function freeCarts() {
  const list = battle.plan.spots[bout.nr % ROUNDS];
  const open = [];
  for (let id = 0; id < list.length && open.length < FREE; id++) if (!s.taken.has(id)) open.push([id, ...list[id]]);
  return open;
}

function update(dt) {
  bout.tick(dt);
  const [me, foe] = s.snakes;
  if (s.bang) s.bang.t += dt;
  for (const sn of s.snakes) {
    sn.pulse += dt;
    if (sn.out >= 0) sn.out += dt;
    sn.ex *= Math.exp(-9 * dt);
    sn.ey *= Math.exp(-9 * dt);
  }
  if (!bout.live()) return;
  Object.assign(me, { ix: fieldSteer().x, iy: fieldSteer().y });
  const steps = Math.ceil(dt / 0.02);
  for (let k = 0; k < steps; k++) for (const sn of s.snakes) if (sn.out < 0) advance(sn, dt / steps);
  honk();
  if (me.out < 0) {
    grow();
    look();
    const tip = me.path.slice(-5).flat();
    tell([bout.nr, me.path.length, me.x, me.y, me.a, me.ix, me.iy, me.len, me.vx, me.vy, ...tip], dt);
  } else if (foe.out < 0) tell([bout.nr, 0], dt);
}

function grow() {
  const [me] = s.snakes;
  if (Math.floor(bout.t / GROW) > s.grown) {
    s.grown++;
    me.len = Math.min(MOST, me.len + 1);
  }
  for (const [id, x, y] of freeCarts()) {
    if (Math.hypot(me.x - x, me.y - y) > PICK) continue;
    s.taken.add(id);
    me.len = Math.min(MOST, me.len + 1);
    me.pulse = 0;
    send({ c: [bout.nr, id] });
    beep(520 + 14 * me.len, 0.08, 'triangle', 0.08, 780 + 14 * me.len);
    if (audio) noiseHit(audio.currentTime + 0.01, 3200, 0.05, 0.05);
  }
}

// Bin ich in etwas gefahren?
function look() {
  const [me, foe] = s.snakes;
  const [x, y] = nose(me);
  const part = cutBy(bodyOf(me));
  if (part > 0) cut(part);
  if (part === 0) return wreck(0);
  if (foe.out >= 0 || bout.t < 0.6) return;
  if (bodyOf(foe).some(([fx, fy]) => Math.hypot(fx - x, fy - y) < TOUCH)) wreck(0);
}

// Ganz vorne am Wägeli
const nose = sn => [sn.x + sn.ex + Math.cos(sn.a) * 9, sn.y + sn.ey + Math.sin(sn.a) * 9];

// Unfall: Die ganze Schlange fliegt auseinander
function wreck(i) {
  const sn = s.snakes[i];
  sn.parts = bodyOf(sn);
  sn.out = 0;
  const [x, y] = nose(sn);
  s.bang = { x, y, t: 0 };
  shakeBy(i ? 0.25 : 0.5);
  if (!i) {
    bout.fall(sn.len);
    buzz(140);
  }
  beep(140, 0.24, 'square', 0.08, 50);
  if (audio) for (const k of [0, 0.07, 0.16]) noiseHit(audio.currentTime + k, 1500, 0.09, 0.12, 'bandpass');
}

// ---------- Autos ----------

const CAR = [46, 21]; // halbe Länge und Breite
const PARKED = -24; // Mitte eines parkierten Autos, nur die Nase schaut hervor
const WARN = 1.4; // s, so lange blinkt es vor dem Losfahren

const leaving = () => (battle.rule === 'feierabend' ? battle.plan.leaving[bout.nr % ROUNDS] : []);

// Wo steht das Auto dieses Parkfelds zur Zeit t? u = Sekunden seit dem Losfahren
function carAt(lot, t) {
  const [side, y] = LOTS[lot];
  const [, from] = leaving().find(([l]) => l === lot) || [0, Infinity];
  const u = t - from;
  const x = PARKED + (u > 0 ? 40 * u + 165 * u * u : 0);
  return { x: side ? FIELD.w - x : x, y, dir: side ? -1 : 1, u };
}

// Fährt zur Zeit t ein Auto über diese Stelle?
const carHits = (x, y, r, t) =>
  leaving().some(([lot]) => {
    const c = carAt(lot, t);
    return c.u > 0 && Math.hypot(Math.max(0, Math.abs(c.x - x) - CAR[0]), Math.max(0, Math.abs(c.y - y) - CAR[1])) < r;
  });

// Das vorderste Wägeli, das ein Auto erwischt
const cutBy = body => body.findIndex(([x, y]) => carHits(x, y, 8, bout.t));

// Autos schneiden die Schlange ab
function cut(part) {
  const [me] = s.snakes;
  const lost = bodyOf(me).slice(part);
  me.len = part;
  for (const [x, y] of lost.slice(0, 6)) burst(...toScreen(x, y), ['#c9d2de', '#8a93a5', '#ffffff'], 4);
  shakeBy(0.3);
  buzz(60);
  beep(200, 0.16, 'square', 0.07, 80);
}

function honk() {
  const list = leaving();
  if (s.honked >= list.length || bout.t < list[s.honked][1] - WARN) return;
  s.honked++;
  for (const k of [0, 170]) setTimeout(() => beep(415, 0.13, 'sawtooth', 0.045), k);
}

function receive(d) {
  if (bout.hear(d)) return;
  const { o, z, c } = d;
  const [, foe] = s.snakes;
  if (c) {
    if (+c[0] !== bout.nr) return;
    s.taken.add(+c[1]);
    foe.pulse = 0;
    return;
  }
  if (o && hear(z) && +o[0] === bout.nr && +o[1] && foe.out < 0) follow(foe, o.slice(1).map(Number));
}

// Meldung vom anderen Handy: die letzten Punkte seines Wegs, dazu wohin es gerade lenkt.
// Von dort rechnet man so weit voraus, wie die Meldung gebraucht hat
function follow(foe, [n, x, y, a, ix, iy, len, vx, vy, ...tip]) {
  const [ox, oy] = [foe.x + foe.ex, foe.y + foe.ey];
  const { path } = foe;
  path.length = Math.min(path.length, foe.known);
  const from = n - tip.length / 2;
  const last = path[path.length - 1];
  // fehlen Punkte dazwischen, geht es dort geradeaus
  for (let k = path.length, gap = from - path.length + 1, j = 1; k < from; k++, j++) {
    path.push([last[0] + ((tip[0] - last[0]) * j) / gap, last[1] + ((tip[1] - last[1]) * j) / gap]);
  }
  for (let k = 0; k < tip.length / 2; k++) if (from + k >= 0) path[from + k] = [tip[2 * k], tip[2 * k + 1]];
  path.length = n;
  Object.assign(foe, { known: n, x, y, a, ix, iy, vx, vy, len: clamp(len, 1, MOST) });
  if (bout.state === 'laeuft') for (let t = lag() * battle.speed; t > 0; t -= 0.02) advance(foe, Math.min(t, 0.02));
  foe.ex = clamp(ox - foe.x, -50, 50);
  foe.ey = clamp(oy - foe.y, -50, 50);
}

// ---------- Zeichnen ----------

const GRIPS = [
  ['#2fcf74', '#0d5c30', '#1d5540'],
  ['#ff5b66', '#96101b', '#6b2733'],
  ['#eef2f8', '#7c879b', '#4a556b'],
];

// Wägeli von oben, fährt nach rechts
function paintCart(c, [grip, edge, floor]) {
  c.lineJoin = 'round';
  const basket = [
    [-19, -14],
    [21, -10.5],
    [21, 10.5],
    [-19, 14],
  ];
  c.fillStyle = 'rgba(8,12,24,.3)';
  roundRect(c, -28, -15, 54, 33, 7);
  c.fill();
  c.fillStyle = floor;
  poly(c, basket);
  c.fill();
  c.strokeStyle = '#c9d2de';
  c.lineWidth = 1.7;
  c.beginPath();
  for (const q of [-11, -3, 5, 13]) {
    const h = 14 - ((q + 19) / 40) * 3.5;
    c.moveTo(q, -h);
    c.lineTo(q, h);
  }
  for (const q of [-0.5, 0, 0.5]) {
    c.moveTo(-19, 14 * q);
    c.lineTo(21, 10.5 * q);
  }
  c.stroke();
  poly(c, basket);
  c.strokeStyle = '#5f6b80';
  c.lineWidth = 4.6;
  c.stroke();
  c.strokeStyle = '#f3f6fb';
  c.lineWidth = 2.8;
  c.stroke();
  c.fillStyle = grip;
  c.strokeStyle = edge;
  c.lineWidth = 1.8;
  roundRect(c, -28, -17, 9, 34, 4.5);
  c.fill();
  c.stroke();
}

// Fertige Bilder der Wägeli: Es fahren bis zu 90 davon herum
const sprites = [];
const SHARP = 4;
function cartSprite(kind) {
  if (!sprites[kind]) {
    const cv = document.createElement('canvas');
    [cv.width, cv.height] = [64 * SHARP, 44 * SHARP];
    const c = cv.getContext('2d');
    c.scale(SHARP, SHARP);
    c.translate(32, 22);
    paintCart(c, GRIPS[kind]);
    sprites[kind] = cv;
  }
  return sprites[kind];
}

function drawCart(kind, x, y, a, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(size, size);
  ctx.drawImage(cartSprite(kind), -32, -22, 64, 44);
  ctx.restore();
}

const PAINTS = [
  ['#ff6b72', '#b8202e'],
  ['#b18cff', '#6a3fc4'],
  ['#7ed957', '#3c8f22'],
  ['#ffd23f', '#d19300'],
  ['#ffffff', '#b9c3d3'],
  ['#5bc8f0', '#1f7fae'],
  ['#ff9d2e', '#b85a00'],
];

function drawCar(c, { x, y, dir, u }, [col, dark]) {
  c.save();
  c.translate(x, y);
  c.scale(dir, 1);
  c.fillStyle = 'rgba(8,12,24,.35)';
  roundRect(c, -45, -21, 92, 48, 14);
  c.fill();
  c.fillStyle = '#1b1f28';
  for (const [q, w] of [
    [-28, -23],
    [-28, 17],
    [24, -23],
    [24, 17],
  ]) {
    roundRect(c, q - 8, w, 16, 6, 2);
    c.fill();
  }
  c.fillStyle = linearGradient(c, 0, -21, 0, 21, [
    [0, col],
    [1, dark],
  ]);
  roundRect(c, -44, -21, 88, 42, 13);
  c.fill();
  c.strokeStyle = 'rgba(20,33,61,.55)';
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = '#22304d';
  roundRect(c, -26, -17, 46, 34, 9);
  c.fill();
  c.fillStyle = col;
  roundRect(c, -15, -15, 24, 30, 6);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.3)';
  roundRect(c, -13, -13, 20, 8, 4);
  c.fill();
  const blink = u > -WARN && u < 0 && Math.sin(bout.t * 26) > 0;
  c.fillStyle = blink ? '#ff9d1a' : '#fff3b0';
  for (const q of [-16, 9]) {
    roundRect(c, 39, q, blink ? 8 : 5, 8, 2);
    c.fill();
  }
  c.restore();
}

const drawAsphalt = newBackdrop();

// Parkplatz mit Randstein, rundherum Wiese
function paintAsphalt(c) {
  const rnd = (k, n) => Math.abs(Math.sin(k * 127.1 + n * 311.7) * 43758.5) % 1;
  c.fillStyle = '#69a84b';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(38,88,28,.5)';
  c.lineWidth = 2;
  c.beginPath();
  for (let k = 0; k < (W * H) / 700; k++) {
    const [x, y] = [rnd(k, 1) * W, rnd(k, 2) * H];
    c.moveTo(x, y);
    c.lineTo(x + 2, y - 6);
    c.moveTo(x + 3, y);
    c.lineTo(x + 6, y - 5);
  }
  c.stroke();
  inField(() => {
    for (const [grow, col] of [
      [9, '#7c879b'],
      [7, '#dfe4ec'],
      [0, '#626d82'],
    ]) {
      c.fillStyle = col;
      roundRect(c, -74 - grow, 17 - grow, FIELD.w + 148 + 2 * grow, 582 + 2 * grow, 14 + grow);
      c.fill();
    }
    for (let k = 0; k < 300; k++) {
      c.fillStyle = k % 2 ? 'rgba(255,255,255,.07)' : 'rgba(10,16,34,.1)';
      circle(c, rnd(k, 1) * 520 - 65, 26 + rnd(k, 2) * 564, 0.8 + 1.6 * rnd(k, 3));
    }
    c.fillStyle = 'rgba(20,28,48,.13)';
    for (const [x, y, r] of [
      [140, 220, 44],
      [262, 480, 38],
      [96, 420, 28],
      [226, 90, 26],
    ]) {
      ellipse(c, x, y, r, r * 0.6, 0.3);
      c.fill();
    }
    c.strokeStyle = 'rgba(255,255,255,.8)';
    c.lineWidth = 3.5;
    c.beginPath();
    for (let y = 88; y < 580; y += 68) {
      c.moveTo(-60, y);
      c.lineTo(26, y);
      c.moveTo(FIELD.w + 60, y);
      c.lineTo(FIELD.w - 26, y);
    }
    c.stroke();
    upright(
      195,
      300,
      () => {
        c.fillStyle = 'rgba(255,255,255,.13)';
        roundRect(c, -34, -34, 68, 68, 14);
        c.fill();
        drawSignText(c, 'P', 0, 0, 44, 60, 'rgba(255,255,255,.4)');
      },
      c,
    );
  }, c);
}

function drawFree() {
  for (const [id, x, y, a] of freeCarts()) {
    const pop = REDUCED_MOTION ? 1 : 1 + 0.05 * Math.sin(battle.t * 4 + id);
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.arc(x, y, 31, battle.t, battle.t + 7);
    ctx.stroke();
    ctx.setLineDash([]);
    drawCart(2, x, y, a, pop);
  }
}

function drawSnake(i) {
  const sn = s.snakes[i];
  if (sn.out >= 0) {
    drawWreck(i, sn);
    return;
  }
  const body = bodyOf(sn);
  for (let k = body.length - 1; k >= 0; k--) {
    const [x, y, a] = body[k];
    // ein neues Wägeli läuft als Welle durch die Schlange
    const wave = REDUCED_MOTION ? 0 : 0.24 * Math.exp(-(((sn.pulse * 24 - k) / 1.6) ** 2));
    // auf Glatteis schaut das Wägeli dorthin, wo man hinlenkt
    drawCart(i, x, y, k || battle.rule !== 'glatt' ? a : sn.a, 1 + wave);
  }
  const won = bout.state === 'punkt' && bout.last === i;
  const hop = won && !REDUCED_MOTION ? Math.abs(Math.sin(bout.t * 9)) * 9 : 0;
  upright(body[0][0], body[0][1], () => drawFigure(i, 0, -9 - hop, 21));
}

// Die Wägeli fliegen auseinander und bleiben liegen
function drawWreck(i, sn) {
  const u = 1 - Math.exp(-sn.out * 3.2);
  ctx.globalAlpha = 1 - 0.55 * clamp(sn.out - 0.8, 0, 1);
  sn.parts.forEach(([x, y, a], k) => {
    const way = a + (k % 2 ? 1.5 : -1.5) + Math.sin(k * 7.3) * 0.7;
    const far = u * (16 + 18 * Math.abs(Math.sin(k * 3.1)));
    drawCart(i, x + Math.cos(way) * far, y + Math.sin(way) * far, a + u * Math.sin(k * 5.7) * 2.6, 1);
  });
  ctx.globalAlpha = 1;
  const [x, y] = sn.parts[0];
  const up = REDUCED_MOTION ? 0 : Math.sin(Math.min(1, sn.out / 0.5) * Math.PI) * 34;
  upright(x, y, () => drawFigure(i, 0, -9 - up, 21, { sad: true, turn: Math.min(1, sn.out / 0.5) * 6.28 }));
}

function drawTags() {
  for (const i of [1, 0]) {
    const sn = s.snakes[i];
    if (sn.out >= 0) continue;
    // Bei Nacht sieht man das Gegenüber nur, wenn es im Licht steht
    if (i && battle.rule === 'nacht' && bout.state === 'laeuft' && !lit(sn)) continue;
    const [x, y] = [sn.x + sn.ex, sn.y + sn.ey];
    // ganz oben steht der Name unter der Figur, sonst verdecken ihn die Punkte
    const low = toScreen(x, y)[1] < TOP + 96;
    upright(x, y, () => drawNameTag(ctx, `${nameOf(i)} · ${sn.len}`, 0, low ? 30 : -44, 13));
  }
}

// ---------- Nacht ----------

const LIGHT = 74; // so weit sieht man rundherum
const BEAM = 215; // so weit reichen die Scheinwerfer
const HALF = 0.42; // halber Öffnungswinkel

function lit(sn) {
  const [me] = s.snakes;
  const [dx, dy] = [sn.x - me.x, sn.y - me.y];
  const d = Math.hypot(dx, dy);
  return d < LIGHT || (d < BEAM * 0.9 && Math.abs(angle(Math.atan2(dy, dx) - me.a)) < HALF);
}

function drawNight() {
  drawDarkness(0.94, c => {
    s.snakes.forEach((sn, i) => {
      if (sn.out >= 0) return;
      const [x, y] = [sn.x + sn.ex, sn.y + sn.ey];
      const power = i ? 0.3 : 0.97;
      const near = i ? 34 : LIGHT;
      c.fillStyle = radialGradient(c, x, y, 6, near, [
        [0, `rgba(0,0,0,${power})`],
        [0.6, `rgba(0,0,0,${power * 0.85})`],
        [1, 'rgba(0,0,0,0)'],
      ]);
      circle(c, x, y, near);
      c.fillStyle = radialGradient(c, x, y, 8, BEAM, [
        [0, `rgba(0,0,0,${power})`],
        [0.75, `rgba(0,0,0,${power * 0.85})`],
        [1, 'rgba(0,0,0,0)'],
      ]);
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, BEAM, sn.a - HALF, sn.a + HALF);
      c.closePath();
      c.fill();
    });
    // Der Unfall ist beleuchtet
    for (const sn of s.snakes) {
      if (sn.out < 0) continue;
      c.fillStyle = 'rgba(0,0,0,.8)';
      circle(c, sn.x, sn.y, 90);
    }
  });
  inField(() => {
    // Rückstrahler: Die eigene Schlange und die leeren Wägeli erkennt man auch im Dunkeln
    ctx.fillStyle = '#ffd23f';
    for (const [, x, y] of freeCarts()) circle(ctx, x, y, 3.4);
    ctx.fillStyle = '#2fcf74';
    if (s.snakes[0].out < 0) for (const [x, y] of bodyOf(s.snakes[0]).slice(1)) circle(ctx, x, y, 2.4);
    // vom Gegenüber nur das Schlusslicht
    const [, foe] = s.snakes;
    ctx.fillStyle = '#ff3b46';
    if (foe.out < 0) circle(ctx, ...bodyOf(foe)[foe.len - 1].slice(0, 2), 3.6);
  });
}

// ---------- Bild ----------

// Hier fährt gleich ein Auto durch
function drawLanes() {
  for (const [lot] of leaving()) {
    const c = carAt(lot, bout.t);
    if (c.u < -WARN || c.u > 0.1) continue;
    ctx.fillStyle = `rgba(255,157,26,${0.2 + 0.12 * Math.sin(bout.t * 26)})`;
    ctx.fillRect(0, c.y - CAR[1] - 3, FIELD.w, 2 * CAR[1] + 6);
  }
}

function draw() {
  drawAsphalt('', paintAsphalt);
  inField(() => {
    if (bout.state === 'laeuft') drawLanes();
    drawFree();
    // Wer verunfallt ist, liegt unten
    for (const i of s.snakes[0].out >= 0 ? [0, 1] : [1, 0]) drawSnake(i);
    LOTS.forEach((_, lot) => drawCar(ctx, carAt(lot, bout.t), PAINTS[(lot + bout.nr) % PAINTS.length]));
  });
  if (battle.rule === 'nacht' && bout.state === 'laeuft') drawNight();
  inField(() => {
    drawTags();
    const { bang } = s;
    if (bang && bang.t < 0.45) drawBang(ctx, bang.x, bang.y, 46, bang.t / 0.45);
  });
  drawHud(bout.points, GOAL, hint());
  drawNews();
  if (battle.phase === 'spiel' && bout.state === 'laeuft') drawStick();
}

function drawNews() {
  const { k } = fieldView();
  const [x, y] = toScreen(195, isWide() ? 195 : 170);
  bout.drawNews('Unentschieden! Nochmals', { x, y, size: 29 * Math.max(k, 0.8) });
  if (bout.state === 'punkt' && bout.both) drawPill('Frontal: Die längere Schlange gewinnt', y + 46, { x, size: 15 });
}

function hint() {
  if (bout.state !== 'laeuft' || bout.nr) return '';
  if (bout.t < 4) return 'Sammle die leeren Wägeli!';
  return bout.t < 8 ? `Fahr ${battle.foe.n} vor die Nase!` : '';
}

export const schlange = {
  name: 'Wägelischlange',
  goal: 'Wer fährt nicht in die andere Schlange?',
  how: [
    'Finger ziehen: lenken, Anhalten geht nicht',
    'Leere Wägeli machen dich länger',
    'Schneid der anderen Schlange den Weg ab!',
  ],
  rules: {
    glatt: { n: 'Glatteis', t: 'Die Schlangen rutschen in jeder Kurve' },
    feierabend: { n: 'Feierabend', t: 'Die parkierten Autos fahren plötzlich weg, quer über den Platz' },
    nacht: { n: 'Nachts', t: 'Man sieht nur, was im Licht der Scheinwerfer ist' },
  },
  icon(c) {
    c.save();
    c.scale(0.8, 0.8);
    for (const [x, y, a] of [
      [-24, 20, 0.1],
      [-6, 16, -0.5],
      [6, 2, -1.1],
      [18, -14, -0.6],
    ]) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.scale(0.72, 0.72);
      paintCart(c, GRIPS[0]);
      c.restore();
    }
    c.restore();
  },
  plan,
  start,
  go: bout.go,
  update,
  draw,
  receive,
  ...STICK,
  waiting: bout.waiting,
  peek: () => ({ s, bout, bodyOf, freeCarts, carHits, speedAt, ROOM, TURN }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => (battle.rule === 'nacht' ? 'nacht' : 'aktion'),
  musicLevel: () => clamp(2 + Math.floor(bout.t / 4), 2, 8),
};
