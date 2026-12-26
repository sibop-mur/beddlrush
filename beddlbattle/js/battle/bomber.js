// BeddlBattle: Popcorn-Bomber. Ein Lager voller Kartons von oben. Beide legen Popcorn-Säcke, nach zwei Sekunden platzen
// sie in alle vier Richtungen. Kartons gehen dabei kaputt, in manchen steckt ein Extra. Wer getroffen wird, verliert.
// Jedes Handy rechnet die eigene Figur und sagt selber, ob sie getroffen wurde. Beide Uhren starten im selben Moment,
// darum platzt ein Sack auf beiden Handys gleichzeitig: Verschickt wird nur, wo und wann er gelegt wurde.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, hash, pickSome } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { circle, drawSignText, ellipse, linearGradient, poly, radialGradient, roundRect } from '../zeichnen/formen.js';
import { GOLD, GREEN, NAVY, RED, TOP, drawFigure, drawNameTag, isWide, nameOf } from './bild.js';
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
  touching,
  upright,
} from './arena.js';
import { drawStar } from './requisiten.js';
import { GOAL, newBout } from './durchgang.js';
import { asPoints, clock, isHost, round2, send } from './runde.js';

const [COLS, ROWS] = [7, 9];
const CELLS = COLS * ROWS;
const CELL = 52;
const [GX, GY] = [13, 46]; // linke obere Ecke vom Lager
const ROUNDS = 6; // so viele Lager lost der Gastgeber aus

const FUSE = 2; // s bis zum Knall
const CHAIN = 0.09; // s, dann platzt auch ein Sack, den das Popcorn erreicht
const LIVE = 0.42; // s, so lange ist das Popcorn gefährlich
const WALK = 3.3; // Felder pro Sekunde
const SHOE = 0.45; // so viel schneller mit jedem Paar Schuhe
const REACH = 0.6; // so nah an einem Feld mit Popcorn wird man getroffen
const STICKY = 7; // s, so lange klebt das Caramel
const MOST = { sack: 4, gross: 5, schuh: 3 };

const CLOSING = 26; // s, dann gehen von aussen die Rollläden zu
const PACE = 0.62; // s zwischen zwei Rollläden
const WARN = 1.5; // s, so lange blinkt es vorher

let s = null;
const bout = newBout({ open: newRound, onFall: why => knock(1, why), tie: 0.35 });

// ---------- Lager ----------

const cellOf = i => [i % COLS, Math.floor(i / COLS)];
const at = (k, r) => r * COLS + k;
const inside = (k, r) => k >= 0 && k < COLS && r >= 0 && r < ROWS;
const isSteel = (k, r) => k % 2 === 1 && r % 2 === 1;
const twin = i => CELLS - 1 - i; // gegenüber, um die Mitte gedreht
const MIDDLE = (CELLS - 1) / 2;
const START = [at(0, ROWS - 1), at(COLS - 1, 0)];

// Von aussen nach innen, immer zwei Felder gleichzeitig, die sich gegenüber liegen
const ORDER = (() => {
  const list = [];
  for (let ring = 0; ring < 4; ring++) {
    const [x1, y1] = [COLS - 1 - ring, ROWS - 1 - ring];
    for (let k = ring; k < x1; k++) list.push(at(k, ring));
    for (let r = ring; r < y1; r++) list.push(at(x1, r));
    if (ring === 3) list.push(MIDDLE);
  }
  return list.filter(i => !isSteel(...cellOf(i)));
})();
const CLOSES = new Map(ORDER.flatMap((i, n) => [i, twin(i)].map(q => [q, CLOSING + n * PACE])));

// Beide Hälften sind gleich, so hat niemand die besseren Kartons
function planStore() {
  const near = new Set(START.flatMap(i => [i, i - COLS, i + COLS, i % COLS ? i - 1 : i + 1]));
  const half = Array.from({ length: MIDDLE }, (_, i) => i).filter(i => !isSteel(...cellOf(i)) && !near.has(i));
  const boxes = pickSome(half, 12);
  const kinds = ['gross', 'sack', 'schuh', ...pickSome(['gross', 'sack', 'schuh'], 2)];
  return { boxes, loot: boxes.slice(0, kinds.length).map((i, n) => [i, kinds[n]]) };
}

const plan = () => ({ stores: Array.from({ length: ROUNDS }, planStore) });

const isShut = i => bout.t >= CLOSES.get(i);
const sackAt = i => s.sacks.find(b => b.i === i);
// Kann man dieses Feld betreten?
const isOpen = (k, r) =>
  inside(k, r) && !isSteel(k, r) && !s.boxes.has(at(k, r)) && !isShut(at(k, r)) && !sackAt(at(k, r));

// ---------- Ablauf ----------

function newMan(i) {
  const [x, y] = cellOf(START[(i === 0) === isHost() ? 0 : 1]);
  return {
    x, // in Feldern, ganze Zahlen sind die Mitte
    y,
    ix: 0,
    iy: 0,
    ex: 0,
    ey: 0,
    walk: 0,
    dir: x ? -1 : 1,
    sack: 1, // so viele Säcke gleichzeitig
    gross: 2, // so weit fliegt das Popcorn
    schuh: 0,
    out: -1, // Sekunden seit dem Treffer
    why: 0, // 0 = Popcorn, 1 = Rollladen
    glad: 9, // Sekunden seit dem letzten Extra
  };
}

function newRound(nr) {
  const { boxes, loot } = battle.plan.stores[nr % ROUNDS];
  s = {
    men: [newMan(0), newMan(1)],
    boxes: new Set(boxes.flatMap(i => [i, twin(i)])),
    loot: new Map(loot.flatMap(([i, kind]) => [i, twin(i)].map(q => [q, kind]))), // steckt noch im Karton
    items: new Map([[MIDDLE, 'gross']]), // liegt offen da
    sacks: [],
    blasts: [],
    gum: new Map(), // Feld mit Caramel -> bis wann es klebt
    debris: [], // kaputte Kartons
    fixes: [], // Kartons, die beim Gastgeber weg sind
    shut: 0,
    beep: 0,
  };
}

function start() {
  bout.start();
  openField(0, FIELD.h, true);
  resetLink();
  Object.assign(tap, { button: null, id: null });
}

const speedOf = m => {
  const gum = s.gum.get(at(Math.round(m.x), Math.round(m.y))) > bout.t;
  return WALK * (1 + SHOE * 0.5 * m.schuh) * (gum ? 0.5 : 1);
};

// Schritt entlang einer Achse. Um Ecken hilft es: Steht man fast richtig, rückt man zuerst in die Reihe
function stepAlong(m, axis, dir, way) {
  const other = axis === 'x' ? 'y' : 'x';
  const [c, o] = [Math.round(m[axis]), Math.round(m[other])];
  const open = (d, q) => (axis === 'x' ? isOpen(c + d, o + q) : isOpen(o + q, c + d));
  const off = m[other] - o;
  const room = (c - m[axis]) * dir; // so weit ist es noch bis zur Mitte des Felds
  if (open(dir, 0) || room > 0.001) {
    const slide = Math.min(Math.abs(off), way);
    m[other] -= Math.sign(off) * slide;
    const go = open(dir, 0) ? way - slide : Math.min(way - slide, room);
    m[axis] += dir * go;
    return slide + go > 0.0005;
  }
  const q = Math.sign(off);
  if (Math.abs(off) < 0.14 || !open(dir, q) || !open(0, q)) return false;
  m[other] += q * way;
  return true;
}

function walk(m, dt) {
  const way = speedOf(m) * dt;
  const [ax, ay] = [Math.abs(m.ix), Math.abs(m.iy)];
  if (Math.max(ax, ay) < 0.25) return;
  const [x, y] = [m.x, m.y];
  const axes = ax > ay ? ['x', 'y'] : ['y', 'x'];
  for (const axis of axes) {
    const pull = axis === 'x' ? m.ix : m.iy;
    if (Math.abs(pull) > 0.3 && stepAlong(m, axis, Math.sign(pull), way)) break;
  }
  m.walk += Math.hypot(m.x - x, m.y - y);
  if (ax > 0.3) m.dir = Math.sign(m.ix);
}

function update(dt) {
  bout.tick(dt);
  const [me] = s.men;
  for (const m of s.men) {
    m.glad += dt;
    if (m.out >= 0) m.out += dt;
    m.ex *= Math.exp(-11 * dt);
    m.ey *= Math.exp(-11 * dt);
  }
  if (bout.state === 'bereit') return;
  const live = bout.live();
  explode();
  shutter();
  s.blasts = s.blasts.filter(b => bout.t - b.at < 1);
  s.debris = s.debris.filter(d => bout.t - d.at < 0.6);
  if (!live) return;
  const dir = fieldSteer();
  Object.assign(me, { ix: dir.x, iy: dir.y });
  const steps = Math.ceil(dt / 0.02);
  for (let k = 0; k < steps; k++) for (const m of s.men) if (m.out < 0) walk(m, dt / steps);
  if (me.out >= 0) return;
  collect();
  look();
  tell([bout.nr, me.x, me.y, me.ix, me.iy, me.schuh], dt);
}

// ---------- Säcke ----------

const rangeOf = m => m.gross * (battle.rule === 'kette' ? 2 : 1);

function drop() {
  const [me] = s.men;
  if (!bout.live() || me.out >= 0) return;
  const i = at(Math.round(me.x), Math.round(me.y));
  if (sackAt(i) || s.sacks.filter(b => !b.by).length >= me.sack) {
    beep(150, 0.06, 'square', 0.03);
    return;
  }
  const from = round2(bout.t);
  const range = rangeOf(me);
  s.sacks.push({ by: 0, i, from, at: spark(i, from), range });
  send({ b: [bout.nr, i, from, range] });
  beep(300, 0.09, 'triangle', 0.12, 150);
}

// Wann platzt ein Sack, der zur Zeit t gelegt wird? Mitten ins Popcorn gelegt sofort
function spark(i, t) {
  const hot = s.blasts.find(b => b.cells.includes(i) && b.at > t - LIVE);
  return hot ? Math.max(hot.at, t) + CHAIN : t + FUSE;
}

// So weit fliegt das Popcorn: vier Arme, jeder bis zum ersten Hindernis. Kartons und Säcke gehören noch dazu
function armsOf(i, range, { boxes, sacks } = s) {
  const [k, r] = cellOf(i);
  return [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ].map(([dk, dr]) => {
    const arm = [];
    for (let n = 1; n <= range; n++) {
      const q = at(k + dk * n, r + dr * n);
      if (!inside(k + dk * n, r + dr * n) || isSteel(k + dk * n, r + dr * n) || isShut(q)) break;
      arm.push(q);
      if (boxes.has(q) || sacks.some(b => b.i === q)) break;
    }
    return arm;
  });
}

// Was platzt wann, wenn niemand mehr etwas legt? Ist ein Karton weg, fliegt das Popcorn beim nächsten Knall weiter
function forecast(more = []) {
  const store = { boxes: new Set(s.boxes), sacks: [...s.sacks, ...more].map(b => ({ ...b })) };
  const list = [];
  while (store.sacks.length) {
    const next = store.sacks.sort((a, b) => a.at - b.at || a.i - b.i).shift();
    const cells = [next.i, ...armsOf(next.i, next.range, store).flat()];
    for (const b of store.sacks) if (cells.includes(b.i)) b.at = Math.min(b.at, next.at + CHAIN);
    cells.forEach(q => store.boxes.delete(q));
    list.push({ ...next, cells });
  }
  return list;
}

function explode() {
  for (;;) {
    const due = s.sacks.filter(b => b.at <= bout.t).sort((a, b) => a.at - b.at || a.i - b.i)[0];
    if (!due) break;
    s.sacks.splice(s.sacks.indexOf(due), 1);
    pop(due);
  }
  // Was beim Gastgeber kaputt ist, ist es auch hier. So bleibt das Lager auf beiden Handys gleich
  for (const f of s.fixes) if (bout.t > f.at) f.cells.forEach(smash);
  s.fixes = s.fixes.filter(f => bout.t <= f.at);
}

function pop({ i, at: when, range }) {
  const arms = armsOf(i, range);
  const cells = [i, ...arms.flat()];
  const broken = cells.filter(q => s.boxes.has(q));
  for (const q of cells) {
    const next = sackAt(q);
    if (next) next.at = Math.min(next.at, when + CHAIN);
    if (battle.rule === 'caramel') s.gum.set(q, when + STICKY);
  }
  broken.forEach(smash);
  if (broken.length && isHost()) send({ k: [bout.nr, ...broken] });
  s.blasts.push({ i, at: when, arms, cells });
  shakeBy(0.22);
  if (!audio) return;
  noiseHit(audio.currentTime + 0.005, 520, 0.24, 0.26, 'lowpass');
  for (let n = 0; n < 7; n++) {
    noiseHit(audio.currentTime + 0.03 + n * 0.045, 1700 + (n % 3) * 500, 0.03, 0.09, 'bandpass');
  }
}

function smash(i) {
  if (!s.boxes.delete(i)) return;
  s.debris.push({ i, at: bout.t });
  const kind = s.loot.get(i);
  if (kind) s.items.set(i, kind);
}

function collect() {
  const [me] = s.men;
  const i = at(Math.round(me.x), Math.round(me.y));
  if (!s.items.has(i)) return;
  take(0, i);
  send({ e: [bout.nr, i] });
}

function take(who, i) {
  const m = s.men[who];
  const kind = s.items.get(i);
  s.items.delete(i);
  if (!kind) return;
  m[kind] = Math.min(MOST[kind], m[kind] + 1);
  Object.assign(m, { glad: 0, got: kind });
  if (who) return;
  arpeggio([660, 990], 60, 0.05);
  buzz(20);
}

// ---------- Rollläden ----------

function shutter() {
  while (s.shut < ORDER.length && bout.t >= CLOSING + s.shut * PACE) {
    for (const i of [ORDER[s.shut], twin(ORDER[s.shut])]) {
      s.boxes.delete(i);
      s.items.delete(i);
      s.sacks = s.sacks.filter(b => b.i !== i);
    }
    s.shut++;
    if (audio) noiseHit(audio.currentTime + 0.005, 260, 0.12, 0.2, 'lowpass');
    beep(90, 0.1, 'square', 0.05, 60);
  }
  const alarm = Math.floor((bout.t - CLOSING + 3) / 0.5);
  if (alarm < 0 || alarm > 5 || alarm < s.beep) return;
  s.beep = alarm + 1;
  beep(alarm % 2 ? 620 : 820, 0.16, 'square', 0.035);
}

// ---------- Getroffen? ----------

const isHot = (x, y) =>
  s.blasts.some(
    b =>
      bout.t - b.at < LIVE &&
      b.cells.some(i => Math.abs((i % COLS) - x) < REACH && Math.abs(Math.floor(i / COLS) - y) < REACH),
  );

function look() {
  const [me] = s.men;
  const why = isShut(at(Math.round(me.x), Math.round(me.y))) ? 1 : 0;
  if (!why && !isHot(me.x, me.y)) return;
  bout.fall(why);
  knock(0, why);
}

function knock(i, why) {
  const m = s.men[i];
  if (m.out >= 0) return;
  Object.assign(m, { out: 0, why });
  const [x, y] = toScreen(mx(m.x), my(m.y));
  burst(x, y, why ? ['#c9d2de', '#8a93a5', '#ffffff'] : ['#fffaf0', '#ffdc85', '#ffffff'], 26);
  shakeBy(i ? 0.25 : 0.5);
  beep(330, 0.4, 'sawtooth', 0.06, 70);
  if (!i) buzz(140);
}

function receive(d) {
  if (bout.hear(d)) return;
  const [, foe] = s.men;
  const { o, z, b, e, k } = d;
  if (b) {
    const [nr, i, from, range] = b.map(Number);
    if (nr === bout.nr && !sackAt(i)) s.sacks.push({ by: 1, i, from, at: spark(i, from), range });
    return;
  }
  if (e) {
    if (+e[0] === bout.nr) take(1, +e[1]);
    return;
  }
  if (k) {
    // erst, wenn das Popcorn auch hier sicher geflogen ist
    if (+k[0] === bout.nr) s.fixes.push({ at: bout.t + 0.5, cells: k.slice(1).map(Number) });
    return;
  }
  if (!o || !hear(z) || +o[0] !== bout.nr || foe.out >= 0) return;
  const [, x, y, ix, iy, schuh] = o.map(Number);
  const [ox, oy] = [foe.x + foe.ex, foe.y + foe.ey];
  Object.assign(foe, { x, y, ix, iy, schuh });
  if (bout.state === 'laeuft') for (let t = lag() * battle.speed; t > 0; t -= 0.02) walk(foe, Math.min(t, 0.02));
  foe.ex = clamp(ox - foe.x, -1.2, 1.2);
  foe.ey = clamp(oy - foe.y, -1.2, 1.2);
}

// ---------- Eingabe: ziehen zum Laufen, Knopf oder kurz tippen zum Legen ----------

const tap = { button: null, id: null, t: 0, x: 0, y: 0, moved: false };

// Knopf unten rechts, für den zweiten Daumen
function buttonSpot() {
  if (isWide()) return { x: W - 39, y: H - 46, r: 34 }; // knapp neben dem Lager
  const r = clamp((H - toScreen(0, my(ROWS - 0.5))[1]) * 0.46, 34, 46);
  return { x: W - r - 14, y: H - r - 12, r };
}

const INPUT = {
  down(x, y, id) {
    const b = buttonSpot();
    if (Math.hypot(x - b.x, y - b.y) < b.r + 12) {
      tap.button = id;
      drop();
    } else if (touching()) drop();
    else {
      STICK.down(x, y, id);
      Object.assign(tap, { id, t: clock(), x, y, moved: false });
    }
  },
  move(x, y, id) {
    if (id === tap.button) return;
    STICK.move(x, y, id);
    if (id === tap.id && Math.hypot(x - tap.x, y - tap.y) > 12) tap.moved = true;
  },
  up(id) {
    if (id === tap.button) {
      tap.button = null;
      return;
    }
    STICK.up(id);
    if (id !== tap.id) return;
    tap.id = null;
    if (!tap.moved && clock() - tap.t < 0.25) drop();
  },
  key(e) {
    if (e.key !== ' ' && e.key !== 'Enter') return STICK.key(e);
    e.preventDefault();
    if (!e.repeat) drop();
  },
  keyUp: STICK.keyUp,
};

// ---------- Zeichnen ----------

const mx = k => GX + (k + 0.5) * CELL;
const my = r => GY + (r + 0.5) * CELL;
const rnd = (a, b) => (hash(a, b) % 1000) / 1000;

const drawFloor = newBackdrop();

function paintFloor(c) {
  c.fillStyle = '#46516a';
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.045)';
  for (let k = -H; k < W; k += 56) {
    poly(c, [
      [k, 0],
      [k + 24, 0],
      [k + 24 + H, H],
      [k + H, H],
    ]);
    c.fill();
  }
  inField(() => {
    c.fillStyle = 'rgba(8,12,24,.35)';
    roundRect(c, GX - 7, GY - 3, COLS * CELL + 16, ROWS * CELL + 16, 12);
    c.fill();
    c.fillStyle = '#2f3a50';
    roundRect(c, GX - 8, GY - 8, COLS * CELL + 16, ROWS * CELL + 16, 10);
    c.fill();
    for (let i = 0; i < CELLS; i++) {
      const [k, r] = cellOf(i);
      c.fillStyle = (k + r) % 2 ? '#cfc6b4' : '#dbd3c3';
      c.fillRect(GX + k * CELL, GY + r * CELL, CELL + 0.5, CELL + 0.5);
      if (isSteel(k, r)) upright(mx(k), my(r), paintSteel, c);
    }
  }, c);
}

// Stahlkiste, geht nie kaputt
function paintSteel(c) {
  c.fillStyle = 'rgba(20,33,61,.34)';
  roundRect(c, -23, -18, 51, 47, 7);
  c.fill();
  c.fillStyle = '#5c6880';
  roundRect(c, -25, -25, 50, 50, 7);
  c.fill();
  c.fillStyle = linearGradient(c, 0, -25, 0, 14, [
    [0, '#a9b6cb'],
    [1, '#8592a9'],
  ]);
  roundRect(c, -25, -25, 50, 38, 7);
  c.fill();
  c.strokeStyle = '#3b465c';
  c.lineWidth = 2;
  roundRect(c, -25, -25, 50, 50, 7);
  c.stroke();
  c.fillStyle = '#4c5870';
  for (const x of [-18, 18]) for (const y of [-18, 6]) circle(c, x, y, 2.4);
  c.strokeStyle = 'rgba(255,255,255,.45)';
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(-10, -13);
  c.lineTo(10, 1);
  c.moveTo(10, -13);
  c.lineTo(-10, 1);
  c.stroke();
}

function paintBox(c) {
  c.fillStyle = 'rgba(20,33,61,.28)';
  roundRect(c, -21, -15, 47, 42, 5);
  c.fill();
  c.fillStyle = '#c58c4c';
  roundRect(c, -23, -8, 46, 31, 4);
  c.fill();
  c.fillStyle = '#e4b777';
  roundRect(c, -23, -23, 46, 20, 4);
  c.fill();
  c.fillStyle = '#f5dfb6';
  c.fillRect(-5, -23, 10, 46);
  c.strokeStyle = '#7a4a22';
  c.lineWidth = 2;
  roundRect(c, -23, -23, 46, 46, 4);
  c.stroke();
  c.beginPath();
  c.moveTo(-23, -3);
  c.lineTo(23, -3);
  c.stroke();
  drawSignText(c, 'BR', -14, 11, 7, 12, '#7a4a22');
}

// Rollladen, der ein Feld zumacht. u = wie weit er unten ist
function paintShutter(c, u) {
  const h = CELL * u;
  c.fillStyle = '#6d7a92';
  c.fillRect(-CELL / 2, -CELL / 2, CELL + 0.5, h);
  c.fillStyle = '#8f9cb3';
  for (let y = 0; y < h - 3; y += 8.7) c.fillRect(-CELL / 2, -CELL / 2 + y, CELL + 0.5, 5.4);
  c.fillStyle = '#e63946';
  c.fillRect(-CELL / 2, -CELL / 2 + h - 4, CELL + 0.5, 4);
}

// Popcorn gibt es zu Dutzenden, darum fertig gemalt
let corn = null;
function cornSprite() {
  if (corn) return corn;
  corn = document.createElement('canvas');
  corn.width = corn.height = 96;
  const c = corn.getContext('2d');
  c.translate(48, 48);
  c.scale(38, 38);
  const lobes = [
    [0, -0.5, 0.52],
    [0.5, -0.05, 0.5],
    [0.2, 0.5, 0.48],
    [-0.45, 0.32, 0.5],
    [-0.5, -0.22, 0.44],
  ];
  c.fillStyle = '#c98a26';
  for (const [x, y, r] of lobes) circle(c, x, y, r + 0.17);
  c.fillStyle = '#fffaf0';
  for (const [x, y, r] of lobes) circle(c, x, y, r);
  c.fillStyle = '#ffdc85';
  circle(c, 0, 0, 0.4);
  c.fillStyle = '#e8a93a';
  ellipse(c, 0.05, 0.08, 0.2, 0.13, 0.5);
  c.fill();
  return corn;
}

function drawCorn(c, x, y, r, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.drawImage(cornSprite(), -1.26 * r, -1.26 * r, 2.52 * r, 2.52 * r);
  c.restore();
}

function paintSack(c, size, col, edge, count = '') {
  c.save();
  c.scale(size, size);
  const shape = [
    [-18, -11],
    [18, -11],
    [14, 21],
    [-14, 21],
  ];
  c.fillStyle = '#ffffff';
  poly(c, shape);
  c.fill();
  c.save();
  poly(c, shape);
  c.clip();
  c.fillStyle = col;
  for (const q of [-17, -4.5, 8]) {
    poly(c, [
      [q, -11],
      [q + 7.4, -11],
      [q + 6, 21],
      [q + 1.4, 21],
    ]);
    c.fill();
  }
  c.restore();
  poly(c, shape);
  c.strokeStyle = edge;
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.stroke();
  for (const [x, y, r] of [
    [-12, -14, 7],
    [0, -17, 8],
    [12, -14, 7],
    [-6, -21, 6],
    [7, -22, 6],
  ]) {
    drawCorn(c, x, y, r, x);
  }
  if (count) {
    c.fillStyle = NAVY;
    circle(c, 0, 6, 10);
    drawSignText(c, count, 0, 6.4, 11, 14, GOLD);
  }
  c.restore();
}

const SACKS = [
  ['#1f9d55', '#0d5c30'],
  [RED, '#8d1424'],
];

function drawSacks(soon) {
  for (const b of soon) {
    const [k, r] = cellOf(b.i);
    const left = Math.max(0, b.at - bout.t);
    const beat = REDUCED_MOTION ? 0 : 0.07 * Math.sin((FUSE - left) ** 2 * 6);
    upright(mx(k), my(r), () => {
      ctx.fillStyle = 'rgba(20,33,61,.3)';
      ellipse(ctx, 0, 21, 21, 6);
      ctx.fill();
      paintSack(ctx, 1.02 + beat, ...SACKS[b.by], String(Math.ceil(left) || 1));
    });
  }
}

// In der letzten Sekunde sieht man, wohin das Popcorn fliegt
function drawWarning(soon) {
  for (const b of soon) {
    const u = 1 - (b.at - bout.t) / 1.1;
    if (u <= 0) continue;
    ctx.fillStyle = `rgba(255,140,30,${0.1 + 0.26 * u})`;
    for (const i of b.cells) {
      const [k, r] = cellOf(i);
      if (!s.boxes.has(i)) ctx.fillRect(GX + k * CELL + 3, GY + r * CELL + 3, CELL - 6, CELL - 6);
    }
  }
}

function drawBlast({ i, at: when, arms, cells }) {
  const t = bout.t - when;
  const u = t / LIVE;
  if (u > 1.5) return;
  const [k, r] = cellOf(i);
  const grow = REDUCED_MOTION ? 1 : Math.min(1, t / 0.09);
  ctx.globalAlpha = clamp((1.15 - u) * 3, 0, 1);
  arms.forEach((arm, n) => {
    const far = (0.4 + arm.length) * CELL * grow + CELL * 0.05;
    ctx.save();
    ctx.translate(mx(k), my(r));
    ctx.rotate((n * Math.PI) / 2);
    ctx.fillStyle = linearGradient(ctx, 0, -21, 0, 21, [
      [0, '#ffb13b'],
      [0.5, '#fff3b8'],
      [1, '#ffb13b'],
    ]);
    roundRect(ctx, -10, -21, far + 10, 42, 18);
    ctx.fill();
    ctx.restore();
  });
  drawStar(ctx, mx(k), my(r), 42 * (0.6 + 0.4 * grow), 12, '#ffffff', 0.62, 0.1);
  ctx.globalAlpha = 1;
  // Das Popcorn fliegt weiter, bis es liegen bleibt
  ctx.globalAlpha = clamp((1.5 - u) * 3, 0, 1);
  cells.forEach((q, n) => {
    const [ck, cr] = cellOf(q);
    const far = Math.max(Math.abs(ck - k), Math.abs(cr - r));
    if (far * 0.02 > t) return;
    for (let p = 0; p < 4; p++) {
      const [a, b] = [rnd(q * 9 + p, n), rnd(q * 5 + p, n + 40)];
      const hop = Math.sin(Math.min(1, u) * Math.PI) * 9 * a;
      const x = GX + ck * CELL + 6 + a * 40;
      const y = GY + cr * CELL + 6 + b * 40;
      drawCorn(
        ctx,
        x + (mx(k) - x) * 0.4 * (1 - grow),
        y + (my(r) - y) * 0.4 * (1 - grow) - hop,
        6 + 4 * b,
        a * 6 + t * 5,
      );
    }
  });
  ctx.globalAlpha = 1;
}

// Was ein Extra bringt, als kleines Bild um 0/0
const GOODIES = {
  sack(c) {
    c.translate(0, 3);
    paintSack(c, 0.52, RED, '#8d1424');
  },
  gross(c) {
    drawStar(c, 0, 0, 13, 8, '#ff9d2e', 0.55, 0.2);
    drawCorn(c, 0, 0, 7.5, 1);
  },
  schuh(c) {
    c.fillStyle = GOLD;
    poly(c, [
      [3, -12],
      [-8, 2],
      [-1, 2],
      [-4, 12],
      [8, -3],
      [1, -3],
    ]);
    c.fill();
  },
};

function drawItems() {
  for (const [i, kind] of s.items) {
    const [k, r] = cellOf(i);
    const bob = REDUCED_MOTION ? 0 : Math.sin(battle.t * 4 + i) * 2;
    upright(mx(k), my(r) + bob, () => {
      ctx.fillStyle = radialGradient(ctx, 0, 0, 4, 31, [
        [0, 'rgba(255,246,176,.95)'],
        [1, 'rgba(255,246,176,0)'],
      ]);
      circle(ctx, 0, 0, 31);
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, -18, -18, 36, 36, 9);
      ctx.fill();
      ctx.fillStyle = GREEN;
      roundRect(ctx, -15, -15, 30, 30, 7);
      ctx.fill();
      GOODIES[kind](ctx);
    });
  }
}

function drawBoxes() {
  for (const i of s.boxes) {
    const [k, r] = cellOf(i);
    upright(mx(k), my(r), paintBox);
  }
  // kaputte fliegen auseinander
  for (const d of s.debris) {
    const [k, r] = cellOf(d.i);
    const u = (bout.t - d.at) / 0.6;
    ctx.globalAlpha = 1 - u;
    ctx.fillStyle = '#e4b777';
    for (let n = 0; n < 6; n++) {
      const a = n + rnd(d.i, n) * 2;
      ctx.save();
      ctx.translate(mx(k) + Math.cos(a) * 34 * u, my(r) + Math.sin(a) * 34 * u);
      ctx.rotate(a + u * 4);
      ctx.fillRect(-7, -5, 14, 10);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

function drawGum() {
  for (const [i, until] of s.gum) {
    const left = until - bout.t;
    if (left <= 0) continue;
    const [k, r] = cellOf(i);
    ctx.globalAlpha = 0.85 * Math.min(1, left);
    ctx.fillStyle = '#c9771b';
    for (let n = 0; n < 5; n++) {
      circle(ctx, mx(k) + (rnd(i, n) - 0.5) * 26, my(r) + (rnd(i, n + 9) - 0.5) * 26, 9 + rnd(i, n + 20) * 5);
    }
    ctx.fillStyle = 'rgba(255,214,140,.8)';
    ellipse(ctx, mx(k) - 6, my(r) - 7, 6, 3);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawShutters() {
  for (const [i, when] of CLOSES) {
    const left = when - bout.t;
    if (left > WARN) continue;
    const [k, r] = cellOf(i);
    if (left > 0) {
      ctx.fillStyle = `rgba(230,57,70,${0.24 + 0.2 * Math.sin(bout.t * 16)})`;
      ctx.fillRect(GX + k * CELL, GY + r * CELL, CELL, CELL);
    } else upright(mx(k), my(r), c => paintShutter(c, Math.min(1, -left / 0.12)));
  }
}

function drawMan(i) {
  const m = s.men[i];
  const [x, y] = [mx(m.x + m.ex), my(m.y + m.ey)];
  if (m.out >= 0) {
    const up = m.why || REDUCED_MOTION ? 0 : Math.sin(Math.min(1, m.out / 0.5) * Math.PI) * 30;
    upright(x, y, () => {
      drawFigure(i, 0, -5 - up, 22, { sad: true, sy: m.why ? 0.55 : 1, turn: m.why ? 0 : Math.sin(m.out * 7) * 0.2 });
      if (m.why) return;
      for (const [a, b, r] of [
        [-15, -18, 7],
        [5, -27, 8],
        [19, -12, 7],
        [-20, 6, 6],
        [20, 12, 7],
        [1, 20, 7],
      ]) {
        drawCorn(ctx, a, b - up, r, a);
      }
    });
    return;
  }
  const won = bout.state === 'punkt' && bout.last === i;
  const step = REDUCED_MOTION ? 0 : won ? Math.abs(Math.sin(bout.t * 9)) * 9 : Math.abs(Math.sin(m.walk * 5)) * 3.5;
  upright(x, y, () => {
    ctx.fillStyle = 'rgba(20,33,61,.28)';
    ellipse(ctx, 0, 18, 17, 5);
    ctx.fill();
    drawFigure(i, 0, -5 - step, 22, { turn: Math.sin(m.walk * 5) * 0.08 });
  });
}

const PLUS = { sack: '+1 Sack', gross: 'Fliegt weiter', schuh: 'Schneller' };

function drawTags() {
  for (const i of [1, 0]) {
    const m = s.men[i];
    if (m.out >= 0) continue;
    if (i && battle.rule === 'dunkel' && bout.state === 'laeuft' && !inSight(m)) continue;
    const [x, y] = [mx(m.x + m.ex), my(m.y + m.ey)];
    const low = toScreen(x, y)[1] < TOP + 96;
    const txt = m.glad < 1.1 ? PLUS[m.got] : nameOf(i);
    upright(x, y, () => drawNameTag(ctx, txt, 0, low ? 32 : -40, 13));
  }
}

// ---------- Stromausfall ----------

const SIGHT = 2.6; // so viele Felder weit sieht man

const inSight = m => Math.hypot(m.x - s.men[0].x, m.y - s.men[0].y) < SIGHT;

function drawNight() {
  drawDarkness(0.95, c => {
    const spot = (x, y, r, power) => {
      c.fillStyle = radialGradient(c, x, y, r * 0.35, r, [
        [0, `rgba(0,0,0,${power})`],
        [1, 'rgba(0,0,0,0)'],
      ]);
      circle(c, x, y, r);
    };
    const [me] = s.men;
    spot(mx(me.x), my(me.y), (SIGHT + 0.3) * CELL, 1);
    // Säcke glimmen, und ein Knall macht hell
    for (const b of s.sacks) spot(mx(cellOf(b.i)[0]), my(cellOf(b.i)[1]), 40, 0.5);
    for (const b of s.blasts) {
      if (bout.t - b.at < 0.6) for (const i of b.cells) spot(mx(cellOf(i)[0]), my(cellOf(i)[1]), 62, 0.9);
    }
    for (const m of s.men) if (m.out >= 0) spot(mx(m.x), my(m.y), 90, 0.9);
  });
}

// ---------- Bild ----------

function drawKnob() {
  const [me] = s.men;
  const { x, y, r } = buttonSpot();
  const left = me.sack - s.sacks.filter(b => !b.by).length;
  const down = tap.button !== null;
  ctx.fillStyle = 'rgba(8,12,24,.35)';
  circle(ctx, x, y + 5, r);
  ctx.fillStyle = left > 0 ? '#ffffff' : '#c3cbd8';
  circle(ctx, x, y + (down ? 3 : 0), r);
  ctx.fillStyle = left > 0 ? GOLD : '#7c879b';
  circle(ctx, x, y + (down ? 3 : 0), r - 4);
  ctx.save();
  ctx.translate(x, y + (down ? 5 : 2));
  if (left <= 0) ctx.globalAlpha = 0.45;
  paintSack(ctx, r / 38, ...SACKS[0]);
  ctx.restore();
  if (me.sack < 2) return;
  ctx.fillStyle = NAVY;
  circle(ctx, x + r * 0.72, y - r * 0.68, 12);
  drawSignText(ctx, String(Math.max(0, left)), x + r * 0.72, y - r * 0.68, 11, 16, '#ffffff');
}

function draw() {
  drawFloor('', paintFloor);
  const soon = forecast();
  inField(() => {
    drawGum();
    drawWarning(soon);
    drawItems();
    drawBoxes();
    drawSacks(soon);
    for (const b of s.blasts) drawBlast(b);
    for (const i of s.men[0].out >= 0 ? [0, 1] : [1, 0]) drawMan(i);
    drawShutters();
  });
  if (battle.rule === 'dunkel' && bout.state === 'laeuft') drawNight();
  inField(drawTags);
  drawHud(bout.points, GOAL, hint(), s.men[0].y < 3);
  const { k } = fieldView();
  const [x, y] = toScreen(195, isWide() ? 280 : 170);
  bout.drawNews('Beide voll Popcorn! Nochmals', { x, y, size: 29 * Math.max(k, 0.8) });
  if (battle.phase !== 'spiel' || bout.state !== 'laeuft') return;
  drawStick();
  drawKnob();
}

function hint() {
  if (bout.state !== 'laeuft') return '';
  if (bout.t > CLOSING - 3 && bout.t < CLOSING + 2.5) return 'Achtung, die Rollläden gehen zu!';
  if (bout.nr) return '';
  if (bout.t < 3.5) return 'Ziehen = laufen, Knopf = Popcorn legen';
  return bout.t < 7 ? 'Leg es neben die Kartons und geh um die Ecke!' : '';
}

export const bomber = {
  name: 'Popcorn-Bomber',
  goal: 'Wer wird nicht vom Popcorn getroffen?',
  how: [
    'Ziehen zum Laufen, Knopf zum Legen',
    'Nach zwei Sekunden knallt es in alle vier Richtungen',
    'In den Kartons stecken Extras',
  ],
  rules: {
    kette: { n: 'Kettenreaktion', t: 'Das Popcorn fliegt doppelt so weit und zündet die nächsten Säcke' },
    caramel: { n: 'Caramel', t: 'Nach dem Knall klebt der Boden, dort läuft man langsamer' },
    dunkel: { n: 'Stromausfall', t: 'Man sieht nur die nächste Umgebung' },
  },
  icon(c) {
    c.save();
    c.translate(0, 5);
    paintSack(c, 1.12, RED, '#8d1424');
    c.restore();
  },
  plan,
  start,
  go: bout.go,
  update,
  draw,
  receive,
  ...INPUT,
  waiting: bout.waiting,
  peek: () => ({ s, bout, LIVE, FUSE, CLOSES, cellOf, at, isOpen, isShut, armsOf, forecast, rangeOf, speedOf }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'gang',
  musicLevel: () => clamp(2 + Math.floor(bout.t / 5), 2, 8),
};
