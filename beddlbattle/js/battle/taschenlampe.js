// BeddlBattle: Taschenlampe. Im Laden ist der Strom weg. Wer zieht, läuft und leuchtet. Wer loslässt, steht im Dunkeln.
// Regale verdecken die Sicht: Vom anderen sieht man nur, was von hier aus wirklich zu sehen ist.
// Wer den anderen kurz im Licht hält, holt einen Punkt. Jedes Handy misst das für sich, der Gastgeber vergleicht die Zeiten.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, pickSome } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { circle, ellipse, poly, radialGradient, roundRect, drawText } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { GREEN, NAVY, RED, charOf, drawFigure, drawNameTag, drawRibbon, lookOf, nameOf } from './bild.js';
import {
  FIELD,
  STICK,
  drawHud,
  drawStick,
  fieldView,
  hear,
  inField,
  lag,
  newBackdrop,
  openField,
  resetLink,
  silence,
  steer,
  tell,
} from './arena.js';
import { newFloor, paintShelf, paintTiles, reach, sight } from './laden.js';
import { drawSpeech } from './requisiten.js';
import { asPoints, clock, decide, isHost, round2, send } from './runde.js';

const POINTS = 2;
const SPEED = 104; // Einheiten pro s
const TURN = 7; // so schnell dreht man sich mit Licht (rad/s)
const OFF = 0.3; // s nach dem Loslassen geht die Lampe aus
const RANGE = { '': 180, batterie: 105, karton: 180 };
const HALF = 0.36; // halber Winkel des Lichts
const NEED = 0.32; // s, so lange muss man den anderen im Licht haben
const TIE = 0.12; // s, so knapp hintereinander heisst beide gleichzeitig
const LIGHT = 1.5; // s hell vor jeder Runde: Man sieht den Laden, aber nicht, wo der andere steckt
const SHOW = 2; // s hell nach einem Punkt
const DAWN = [16, 27]; // s: Dann kommt der Strom langsam zurück
const MAX_TIME = 42;
const SNEEZE = 4; // s: Wer so lange stillsteht, muss niesen
const DOLLS = { '': 3, batterie: 3, karton: 9 };
const SIZE = 17; // halbe Figur

// Laden, von beiden Seiten gleich: um die Mitte gedreht passt er auf sich selbst
const [MX, MY] = [195, 305];
const turned = ([x, y, w, h]) => [2 * MX - x - w, 2 * MY - y - h, w, h];
const HALVES = [
  [40, 132, 118, 54],
  [236, 112, 52, 108],
  [322, 252, 50, 106],
];
const SHELVES = [...HALVES, ...HALVES.map(turned), [MX - 60, MY - 27, 120, 54]];
const floor = newFloor(SHELVES, [16, 66, FIELD.w - 16, 548], 15);
// Plätze für die Figuren aus Karton
const PLACES = [
  [196, 82],
  [30, 215],
  [196, 214],
  [96, 330],
  [30, 400],
  [196, 396],
  [330, 392],
  [345, 210],
  [294, 330],
  [360, 500],
  [28, 100],
  [210, 520],
  [50, 530],
  [340, 82],
  [120, 238],
  [270, 372],
];

const APART = 340; // so weit auseinander fängt man mindestens an

let s = null;

const dist = ([a, b], [c, d]) => Math.hypot(a - c, b - d);

// Freie Sicht von einem Ort zum anderen? Es genügt, wenn man eine Schulter sieht
function inView(x0, y0, x, y) {
  const d = Math.hypot(x - x0, y - y0);
  const a = Math.atan2(y - y0, x - x0);
  return d < SIZE || [0, 0.6, -0.6].some(q => reach(SHELVES, x0, y0, a + (q * SIZE) / d, d) > d - 3);
}

// ---------- Auslosen (Gastgeber) ----------

const ROUNDS = 5; // so viele verschiedene Runden im Plan, danach wieder von vorn

// Irgendwo, wo kein Regal steht
function anywhere() {
  const [x0, y0, x1, y1] = floor.room;
  for (;;) {
    const p = [x0 + Math.random() * (x1 - x0), y0 + Math.random() * (y1 - y0)].map(Math.round);
    if (floor.free(...p)) return p;
  }
}

function plan({ rule }) {
  // Startplätze weit auseinander und ohne Sicht aufeinander
  const starts = Array.from({ length: ROUNDS }, () => {
    for (;;) {
      const [a, b] = [anywhere(), anywhere()];
      if (dist(a, b) > APART && !inView(...a, ...b)) return [a, b];
    }
  });
  const dolls = starts.map(two => {
    const free = PLACES.filter(p => two.every(q => dist(p, q) > 90));
    return pickSome(free, Math.min(DOLLS[rule], free.length)).map(p => [...p, +(Math.random() < 0.5)]);
  });
  return { starts, dolls };
}

// ---------- Ablauf ----------

function newMan(i) {
  const [x, y] = battle.plan.starts[s.nr % ROUNDS][(i === 0) === isHost() ? 0 : 1];
  return {
    x,
    y,
    a: Math.atan2(MY - y, MX - x), // dorthin leuchtet die Lampe
    ix: 0,
    iy: 0,
    on: false,
    still: 0,
    walk: 0,
    ex: 0, // Abstand zwischen gezeichnetem und gerechnetem Ort, geht schnell gegen null
    ey: 0,
  };
}

function newRun(nr) {
  s.nr = nr;
  s.state = 'licht'; // licht, sucht, punkt
  s.wait = LIGHT;
  s.t = 0;
  s.men = [newMan(0), newMan(1)];
  s.top = s.men[0].y < 160; // oben gestartet: Dort würde der Hinweis die eigene Figur verdecken
  s.hold = [0, 0]; // so lange hat man den anderen schon im Licht
  s.hit = [0, 0]; // dann hatte man ihn lange genug
  s.hitT = 0;
  s.beat = 0;
  // Figuren aus Karton: who = wer der Gastgeber und wer der Gast ist
  const host = isHost() ? 0 : 1;
  s.dolls = battle.plan.dolls[nr % ROUNDS].map(([x, y, who]) => ({
    x,
    y,
    i: who ? 1 - host : host,
    lit: 0,
    said: 9,
    fall: 0,
  }));
}

function start() {
  s = { points: [0, 0], last: -1, over: false, flash: 9 };
  newRun(0);
  openField(50, 562);
  resetLink();
}

const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

function step(m, dt) {
  const pull = Math.hypot(m.ix, m.iy);
  if (pull < 0.05) {
    m.still += dt;
    if (m.still > OFF) m.on = false;
    return;
  }
  const want = Math.atan2(m.iy, m.ix);
  // Wer im Dunkeln stand, leuchtet sofort in die neue Richtung
  m.a = m.on ? m.a + clamp(angle(want - m.a), -TURN * dt, TURN * dt) : want;
  m.on = true;
  m.still = 0;
  const [x, y] = floor.slide(m.x, m.y, m.ix * SPEED * dt, m.iy * SPEED * dt);
  m.walk += Math.hypot(x - m.x, y - m.y);
  [m.x, m.y] = [x, y];
}

const range = () => RANGE[battle.rule];

// Steht jemand im Licht von m?
function lights(m, { x, y }) {
  if (!m.on) return false;
  const d = Math.hypot(x - m.x, y - m.y);
  if (d > range()) return false;
  if (d < SIZE) return true;
  const a = Math.atan2(y - m.y, x - m.x);
  return Math.abs(angle(a - m.a)) <= HALF + 5 / d && inView(m.x, m.y, x, y);
}

const frozen = () => s.state !== 'sucht' || !!(s.hit[0] || s.hit[1]);

function update(dt) {
  const [me] = s.men;
  s.flash += dt;
  for (const m of s.men) {
    m.ex *= Math.exp(-11 * dt);
    m.ey *= Math.exp(-11 * dt);
  }
  for (const d of s.dolls) {
    d.said += dt;
    if (d.fall) d.fall += dt;
  }
  if (s.state !== 'sucht') {
    s.wait -= dt;
    if (s.wait <= 0 && battle.phase === 'spiel') {
      if (s.state === 'punkt') next();
      else darken();
    }
    return;
  }
  s.t += dt;
  const busy = battle.phase === 'spiel' && !frozen();
  me.ix = busy ? steer.x : 0;
  me.iy = busy ? steer.y : 0;
  if (busy) {
    for (let t = dt; t > 0; t -= 0.02) for (const m of s.men) step(m, Math.min(t, 0.02));
    nudge(dt);
    heartbeat(dt);
    aim(dt);
  }
  if (battle.phase !== 'spiel') return;
  tell([s.nr, me.x, me.y, me.ix, me.iy, me.a], dt);
  if (isHost()) judge();
}

function darken() {
  s.state = 'sucht';
  beep(160, 0.25, 'square', 0.06, 60);
  if (audio) noiseHit(audio.currentTime + 0.02, 2400, 0.05, 0.08);
}

// Kartonfiguren: umrennen oder anleuchten
function nudge(dt) {
  for (const d of s.dolls) {
    if (!d.fall && s.men.some(m => Math.hypot(m.x - d.x, m.y - d.y) < 25)) {
      d.fall = dt;
      if (audio) noiseHit(audio.currentTime + 0.005, 420, 0.14, 0.14, 'lowpass');
    }
    d.lit = !d.fall && lights(s.men[0], d) ? d.lit + dt : 0;
    if (d.lit > 0.25 && d.lit - dt <= 0.25 && d.said > 4) d.said = 0;
  }
}

// Je näher der andere ist, desto schneller klopft das Herz
const NEAR = 175;
function heartbeat(dt) {
  const [me, foe] = s.men;
  const d = Math.hypot(me.x - foe.x, me.y - foe.y);
  s.close = d < NEAR ? 1 - d / NEAR : 0;
  if (!s.close) return;
  s.beat += dt / (0.95 - 0.6 * s.close);
  if (s.beat < 1) return;
  s.beat = 0;
  beep(64, 0.11, 'sine', 0.1 + 0.08 * s.close, 48);
}

function aim(dt) {
  const [me, foe] = s.men;
  for (const [i, from, to] of [
    [0, me, foe],
    [1, foe, me],
  ]) {
    const before = s.hold[i];
    s.hold[i] = lights(from, to) ? before + dt : Math.max(0, before - 2 * dt);
    if (!before && s.hold[i]) {
      beep(i ? 330 : 990, 0.07, 'square', 0.05);
      if (i) buzz(30);
    }
  }
  if (s.hold[0] < NEED || silence() > 1) return;
  s.hit[0] = clock();
  s.flash = 0;
  send({ h: [s.nr, round2(clock())] });
  beep(1400, 0.12, 'square', 0.06, 700);
}

// ---------- Punkte (der Gastgeber vergleicht, wer zuerst war) ----------

function judge() {
  if (s.t > MAX_TIME && !frozen()) {
    // Niemand gefunden: Der Punkt geht an den, der mehr gesucht hat
    const who = s.men[0].walk > s.men[1].walk ? 0 : 1;
    send({ p: [s.nr, who, 1] });
    score(who, true);
    return;
  }
  if (!s.hit[0] && !s.hit[1]) return;
  if (!s.hitT) s.hitT = clock();
  if (clock() - s.hitT < 0.35) return;
  const [a, b] = s.hit;
  const who = a && b && Math.abs(a - b) < TIE ? 2 : !b || (a && a < b) ? 0 : 1;
  send({ p: [s.nr, who, 0] });
  score(who);
}

// who: 0 = Punkt für mich, 1 = für das Gegenüber, 2 = beide gleichzeitig
function score(who, late = false) {
  if (s.state === 'punkt') return;
  Object.assign(s, { state: 'punkt', wait: SHOW, last: who, late });
  if (who < 2) s.points[who]++;
  if (who === 0) arpeggio([660, 880, 1175], 70, 0.05);
  else {
    shakeBy(0.25);
    beep(210, 0.35, 'sawtooth', 0.05, 90);
    if (who === 1) buzz(120);
  }
  s.over = Math.max(...s.points) >= POINTS;
  if (s.over && isHost()) s.wait = 1.4;
}

function next() {
  if (!s.over) newRun(s.nr + 1);
  else if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
}

function receive({ o, z, h, p }) {
  const foe = s.men[1];
  if (p) {
    if (+p[0] === s.nr) score(+p[1] === 2 ? 2 : 1 - p[1], !!p[2]);
    return;
  }
  if (h) {
    if (+h[0] !== s.nr || s.hit[1] || s.state !== 'sucht') return;
    // die Uhr des Gasts läuft um einen Weg hinterher
    s.hit[1] = +h[1] + lag();
    s.flash = 0;
    return;
  }
  if (!o || !hear(z) || +o[0] !== s.nr || frozen()) return;
  // dort war es vor kurzem: mit derselben Rechnung bis jetzt weitergehen
  const [ox, oy] = [foe.x + foe.ex, foe.y + foe.ey];
  const [, x, y, ix, iy, a] = o.map(Number);
  if (ix || iy) Object.assign(foe, { on: true, a });
  Object.assign(foe, { x, y, ix, iy });
  for (let t = lag() * battle.speed; t > 0; t -= 0.02) step(foe, Math.min(t, 0.02));
  foe.ex = clamp(ox - foe.x, -50, 50);
  foe.ey = clamp(oy - foe.y, -50, 50);
}

// ---------- Zeichnen ----------

const drawFloor = newBackdrop();

function paintFloor(c) {
  inField(() => {
    const { k, x, y } = fieldView();
    paintTiles(c, [-x / k, -y / k, (W - x) / k, (H - y) / k], '#a9b8d8', '#9aaacd', 'rgba(255,255,255,.4)');
    // Wände
    c.fillStyle = '#4a5675';
    for (const box of [
      [-600, -400, 1600, 442],
      [-600, 568, 1600, 500],
      [-600, 0, 600, 600],
      [FIELD.w, 0, 600, 600],
    ]) {
      c.fillRect(...box);
    }
    c.fillStyle = '#6b7899';
    c.fillRect(0, 36, FIELD.w, 12);
    SHELVES.map((b, i) => [b, i])
      .sort((a, b) => a[0][1] - b[0][1])
      .forEach(([b, i]) => paintShelf(c, b, 40 + i));
  }, c);
}

// Fläche, die eine Lampe beleuchtet. Das Licht reicht noch ein wenig ins Regal hinein
function beamPath(c, { x, y, a }, half) {
  const n = 34;
  c.beginPath();
  c.moveTo(x, y);
  for (let q = 0; q <= n; q++) {
    const b = a - half + (2 * half * q) / n;
    const d = Math.min(range(), reach(SHELVES, x, y, b, range()) + 13);
    c.lineTo(x + Math.cos(b) * d, y + Math.sin(b) * d);
  }
  c.closePath();
}

const drawn = m => ({ ...m, x: m.x + m.ex, y: m.y + m.ey });

// Das Licht von beiden. Vom anderen sieht man nur, was nicht hinter einem Regal liegt.
// Dreimal schwach aus leicht versetzten Augen geschaut gibt weiche Kanten
const EYES = [
  [0, 0],
  [6, 3],
  [-6, -3],
];
function eachLight(c, paint) {
  const [me, foe] = s.men.map(drawn);
  paint(me, 0);
  if (!foe.on) return;
  for (const [dx, dy] of EYES) {
    c.save();
    poly(c, sight(SHELVES, me.x + dx, me.y + dy, 700, 13));
    c.clip();
    paint(foe, 1);
    c.restore();
  }
}

let night = null;
const SOFT = 0.6; // die Dunkelheit in kleinerer Auflösung, das gibt weiche Ränder

function drawNight(dark) {
  night ||= document.createElement('canvas');
  const [w, h] = [Math.ceil(W * SOFT), Math.ceil(H * SOFT)];
  if (night.width !== w || night.height !== h) [night.width, night.height] = [w, h];
  const c = night.getContext('2d');
  c.setTransform(SOFT, 0, 0, SOFT, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, W, H);
  c.fillStyle = `rgba(6,9,28,${dark})`;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'destination-out';
  inField(() => {
    eachLight(c, (m, i) => {
      const glow = i ? 0.2 : 0.94;
      const r = i ? 30 : 54;
      c.fillStyle = radialGradient(c, m.x, m.y, 4, r, [
        [0, `rgba(0,0,0,${glow})`],
        [0.45, `rgba(0,0,0,${glow * 0.8})`],
        [1, 'rgba(0,0,0,0)'],
      ]);
      circle(c, m.x, m.y, r);
      if (!m.on) return;
      const power = i ? 0.26 : 1;
      for (const [half, a] of [
        [HALF + 0.09, 0.4],
        [HALF, 0.96],
      ]) {
        c.fillStyle = radialGradient(c, m.x, m.y, 6, range(), [
          [0, `rgba(0,0,0,${a * power})`],
          [0.72, `rgba(0,0,0,${a * power * 0.9})`],
          [1, 'rgba(0,0,0,0)'],
        ]);
        beamPath(c, m, half);
        c.fill();
      }
    });
  }, c);
  ctx.drawImage(night, 0, 0, W, H);
  // Farbe des Lichts: meins warm, das andere rot
  inField(() => {
    eachLight(ctx, (m, i) => {
      if (!m.on) return;
      const rgb = i ? '255,84,84' : '255,226,130';
      ctx.fillStyle = radialGradient(ctx, m.x, m.y, 6, range(), [
        [0, `rgba(${rgb},${i ? 0.17 : 0.46})`],
        [1, `rgba(${rgb},0)`],
      ]);
      beamPath(ctx, m, HALF);
      ctx.fill();
    });
  });
}

function drawLamp({ x, y, a, on }) {
  ctx.save();
  ctx.translate(x + Math.cos(a) * SIZE * 0.95, y + Math.sin(a) * SIZE * 0.95 + 3);
  ctx.rotate(a);
  ctx.fillStyle = '#23262d';
  roundRect(ctx, -9, -3.5, 14, 7, 2);
  ctx.fill();
  ctx.fillStyle = on ? '#ffd23f' : '#8a93a5';
  poly(ctx, [
    [4, -4],
    [11, -6.5],
    [11, 6.5],
    [4, 4],
  ]);
  ctx.fill();
  if (on) {
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, 11.5, 0, 2.4, 6);
    ctx.fill();
  }
  ctx.restore();
}

function drawMan(i) {
  const m = drawn(s.men[i]);
  const caught = s.state === 'punkt' && (s.last === 2 || s.last === 1 - i);
  const swing = REDUCED_MOTION ? 0 : Math.sin(m.walk * 0.16);
  drawFigure(i, m.x, m.y - Math.abs(swing) * 2.4, SIZE, { turn: swing * 0.1, sad: caught, shadow: m.y + SIZE });
  drawLamp(m);
}

// Pappaufsteller: Figur mit hellem Rand und Fuss, einmal als Bild
let cards = {};
function cardOf(i) {
  const px = Math.ceil(SIZE * 4 * fieldView().k * dpr);
  const key = [charOf(i), JSON.stringify(lookOf(i)), px].join();
  if (cards[i]?.key === key) return cards[i].cv;
  const paint = () => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = px;
    const c = cv.getContext('2d');
    c.translate(px / 2, px / 2);
    c.scale(px / 4, px / 4);
    return [cv, c];
  };
  const [fig, f] = paint();
  drawChar(f, charOf(i), false, lookOf(i));
  const [edge, e] = paint();
  for (let q = 0; q < 12; q++) {
    const a = (q / 12) * 2 * Math.PI;
    e.drawImage(fig, -2 + Math.cos(a) * 0.13, -2 + Math.sin(a) * 0.13, 4, 4);
  }
  e.globalCompositeOperation = 'source-in';
  e.fillStyle = '#e6cfa6';
  e.fillRect(-2, -2, 4, 4);
  const [cv, c] = paint();
  c.fillStyle = '#8a5a28';
  poly(c, [
    [-0.45, 0.95],
    [0.45, 0.95],
    [0.8, 1.34],
    [-0.8, 1.34],
  ]);
  c.fill();
  c.drawImage(edge, -2, -2, 4, 4);
  c.drawImage(fig, -2, -2, 4, 4);
  cards = { ...cards, [i]: { key, cv } };
  return cv;
}

function drawDoll(d) {
  const lie = Math.min(1, d.fall * 5);
  ctx.fillStyle = 'rgba(20,33,61,.22)';
  ellipse(ctx, d.x + lie * 14, d.y + SIZE * 1.2, SIZE * (0.9 + lie * 0.5), SIZE * 0.24);
  ctx.fill();
  ctx.save();
  ctx.translate(d.x, d.y + SIZE * 1.2);
  ctx.rotate(lie * 1.45);
  ctx.scale(1, 1 - lie * 0.25);
  ctx.drawImage(cardOf(d.i), -2 * SIZE, -3.2 * SIZE, 4 * SIZE, 4 * SIZE);
  ctx.restore();
}

// Augen im Dunkeln: mit Lampe immer, sonst blinzelt man ab und zu
function drawEyes() {
  const foe = drawn(s.men[1]);
  const blink = (foe.still - 1) % 2.3;
  if (!foe.on && !(foe.still > 1 && blink < 0.42)) return;
  const me = s.men[0];
  if (!inView(me.x, me.y, foe.x, foe.y)) return;
  const a = Math.atan2(me.y - foe.y, me.x - foe.x);
  const open = foe.on ? 1 : clamp(Math.min(blink, 0.42 - blink) * 12, 0, 1);
  for (const dx of [-6, 6]) {
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, foe.x + dx, foe.y - 4, 5, 5 * open);
    ctx.fill();
    ctx.fillStyle = NAVY;
    ellipse(ctx, foe.x + dx + Math.cos(a) * 1.9, foe.y - 4 + Math.sin(a) * 1.9, 2.4, 2.4 * open);
    ctx.fill();
  }
}

function drawSneeze(i) {
  const m = drawn(s.men[i]);
  const t = m.still % SNEEZE;
  if (m.still > SNEEZE && t < 1.1) drawSpeech(ctx, 'Hatschi!', clamp(m.x, 50, 340), m.y - 60, 16, m.x, m.y - 24);
}

// Lärm hört man auch durch Regale: Wer im Dunkeln eine Kartonfigur umrennt, verrät sich
function drawNoise() {
  for (const { x, y, fall } of s.dolls) {
    if (!fall || fall > 0.9) continue;
    ctx.lineWidth = 3;
    for (const late of [0, 0.16, 0.32]) {
      const u = (fall - late) / 0.55;
      if (u <= 0 || u >= 1) continue;
      ctx.strokeStyle = `rgba(255,255,255,${0.75 * (1 - u)})`;
      ctx.beginPath();
      ctx.arc(x, y, 14 + 44 * u, 0, 7);
      ctx.stroke();
    }
  }
}

function drawHeart() {
  if (!s.close) return;
  const { x, y } = s.men[0];
  const r = 5.5 * (1 + 0.45 * Math.max(0, 1 - s.beat * 3));
  ctx.save();
  ctx.translate(x, y - SIZE - 13);
  ctx.scale(r, r);
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(0, 1.05);
  ctx.bezierCurveTo(-1.7, -0.1, -1, -1.25, 0, -0.45);
  ctx.bezierCurveTo(1, -1.25, 1.7, -0.1, 0, 1.05);
  ctx.fill();
  ctx.restore();
}

// Ring um den, der gerade im Licht steht
function drawRing(i) {
  if (!s.hold[i]) return;
  const { x, y } = drawn(s.men[1 - i]);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const [col, u] of [
    ['rgba(255,255,255,.35)', 1],
    [i ? RED : GREEN, clamp(s.hold[i] / NEED, 0, 1)],
  ]) {
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, SIZE * 1.6, -Math.PI / 2, -Math.PI / 2 + u * 2 * Math.PI);
    ctx.stroke();
  }
}

// So gut sieht man, was hier steht. Im Dunkeln und hinter Regalen soll man wirklich nichts ahnen
function shows(o) {
  const [me, foe] = s.men;
  if (s.state === 'licht') return +(o !== foe);
  if (s.state === 'punkt' || Math.hypot(o.x - me.x, o.y - me.y) < 58 || lights(me, o)) return 1;
  if ((o === foe ? foe.on : lights(foe, o)) && inView(me.x, me.y, o.x, o.y)) return 1;
  return dawn();
}

function drawPeople() {
  const [me, foe] = s.men;
  const list = [
    ...s.dolls.map(d => [d.y - (d.fall ? 30 : 0), d, () => drawDoll(d)]),
    [foe.y, foe, () => drawMan(1)],
    [me.y, me, () => drawMan(0)],
  ];
  for (const [, o, paint] of list.sort((a, b) => a[0] - b[0])) {
    ctx.globalAlpha = shows(o);
    if (ctx.globalAlpha > 0.02) paint();
  }
  ctx.globalAlpha = 1;
}

// Wie dunkel ist es?
const dawn = () => clamp((s.t - DAWN[0]) / (DAWN[1] - DAWN[0]), 0, 1);
function darkness() {
  if (s.state === 'licht') return 0;
  const dark = 0.94 - 0.5 * dawn();
  if (s.state === 'punkt') return dark * clamp(1 - (SHOW - s.wait) * 5, 0, 1);
  return dark * clamp(s.t * 9, 0, 1);
}

function draw() {
  const dark = darkness();
  const [me, foe] = s.men;
  drawFloor('nacht', paintFloor);
  inField(drawPeople);
  if (dark > 0.02) drawNight(dark);
  inField(() => {
    if (s.state === 'sucht') {
      if (!lights(me, foe)) drawEyes();
      drawNoise();
      drawSneeze(0);
      drawSneeze(1);
      drawRing(0);
      drawRing(1);
      drawHeart();
    } else {
      for (const i of s.state === 'punkt' ? [1, 0] : [0]) {
        const m = drawn(s.men[i]);
        drawNameTag(ctx, nameOf(i), m.x, m.y - SIZE - 14, 14);
      }
    }
    for (const d of s.dolls) {
      if (d.said < 1.3) drawSpeech(ctx, 'Nur aus Karton!', clamp(d.x, 74, 316), d.y - 60, 15, d.x, d.y - 24);
    }
  });
  if (s.flash < 0.25) {
    ctx.fillStyle = `rgba(255,255,255,${0.75 * (1 - s.flash * 4)})`;
    ctx.fillRect(0, 0, W, H);
  }
  drawHud(s.points, POINTS, hint(), s.top);
  drawNews();
  if (s.state === 'sucht' && battle.phase === 'spiel') drawStick('rgba(255,255,255,.16)');
}

// Was gerade los ist
function drawNews() {
  const { k, y } = fieldView();
  const at = y + 172 * k;
  const ribbon = (txt, col, age) => drawRibbon(txt, at, col, { size: 27 * Math.max(k, 0.8), age });
  const { n } = battle.foe;
  if (s.state === 'punkt') {
    const txt = s.late
      ? ['Zeit um! Punkt für dich', `Zeit um! Punkt für ${n}`]
      : [`${n} erwischt!`, `${n} hat dich erwischt!`, 'Beide geblendet! Nochmals'];
    ribbon(txt[s.last], [GREEN, RED, '#69738a'][s.last], SHOW - s.wait);
  } else if (s.state === 'licht') {
    ribbon(s.nr ? 'Nächste Runde!' : `Wo steckt ${n}?`, '#1f6fd1', LIGHT - s.wait);
  } else if (s.hold[1] > 0.04) {
    drawText('Weg hier!', W / 2, at, 34, RED, '#ffffff');
  } else if (s.t < 1) {
    drawText('Licht aus!', W / 2, at, 34, '#ffffff', NAVY);
  }
}

function hint() {
  if (s.state !== 'sucht') return '';
  if (s.t < 6 && !s.nr) return 'Loslassen: Lampe aus, man sieht dich nicht';
  return s.t > DAWN[0] && s.t < DAWN[0] + 3 ? 'Der Strom kommt langsam zurück …' : '';
}

export const taschenlampe = {
  name: 'Taschenlampe',
  goal: 'Wer findet den anderen im Dunkeln?',
  how: [
    'Finger ziehen: laufen und leuchten. Loslassen: Lampe aus',
    'Regale verdecken die Sicht: Achte auf rotes Licht in den Gängen',
    'Halte den anderen kurz im Licht',
  ],
  rules: {
    batterie: { n: 'Schwache Batterie', t: 'Die Lampen leuchten nur halb so weit' },
    karton: { n: 'Kartonparty', t: 'Überall stehen Figuren aus Karton' },
  },
  icon(c) {
    c.save();
    c.rotate(-0.6);
    c.fillStyle = 'rgba(255,214,70,.95)';
    poly(c, [
      [0, -7],
      [33, -21],
      [33, 21],
      [0, 7],
    ]);
    c.fill();
    c.fillStyle = '#23262d';
    roundRect(c, -31, -6.5, 25, 13, 4);
    c.fill();
    c.fillStyle = '#e63946';
    poly(c, [
      [-8, -7],
      [4, -12],
      [4, 12],
      [-8, 7],
    ]);
    c.fill();
    c.fillStyle = '#ffffff';
    ellipse(c, 4, 0, 4, 11.5);
    c.fill();
    c.restore();
  },
  plan,
  start,
  update,
  draw,
  receive,
  ...STICK,
  peek: () => ({ s, floor, lights, range, visible: () => shows(s.men[1]) > 0.5 }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'nacht',
  musicLevel: () => clamp(1 + s.points[0] + s.points[1] + (s.t > DAWN[0] ? 2 : 0), 1, 6),
};
