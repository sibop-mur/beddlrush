// BeddlBattle: Undercover. Im Laden sehen alle genau gleich aus, zwei davon sind die Spieler. Hol dir unauffällig drei Sachen
// und geh zur Kasse, oder finde heraus, wer der andere ist. Die übrigen Kunden laufen auf beiden Handys nach demselben Plan.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, hash, randomOf } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { confetti, shakeBy } from '../kern/effekte.js';
import { arpeggio, beep } from '../ton/ton.js';
import { CHARS } from '../fortschritt/profil.js';
import { ellipse, poly, roundRect, drawText, drawTextOn } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { drawItem } from '../zeichnen/artikel.js';
import {
  GREEN,
  NAVY,
  PINK,
  RED,
  TOP,
  drawButton,
  drawNameTag,
  drawPill,
  drawRibbon,
  iconOf,
  inside,
  isWide,
  nameOf,
  wrapText,
} from './bild.js';
import { FIELD, fieldView, inField, newBackdrop, openField, toField } from './arena.js';
import { along, lengthOf, newFloor, paintStand, paintTiles, paintTill } from './laden.js';
import { drawRays, drawSpeech } from './requisiten.js';
import { decide, gameTime, isHost, round2, send } from './runde.js';

const NEED = 3; // so viele Sachen stehen auf der Liste
const SPEED = 64; // Einheiten pro s, alle gehen gleich schnell
const TAKE = 0.9; // s vor dem richtigen Stand, bis man etwas hat
const PAY = 1.2; // s an der Kasse
const TRIES = 2; // so oft darf man jemanden verdächtigen
const COOL = 2; // s Pause nach einem falschen Verdacht
const PEOPLE = { '': 16, voll: 23, schluss: 16 };
const CLOSING = { '': 45, voll: 45, schluss: 16 }; // ab dann gehen die anderen nach Hause (s)
const LEAVE = 1.9; // s zwischen zweien, die gehen
const LATE = 0.9; // s, bis der andere erfährt, dass etwas fehlt
const MAX_TIME = 85;
const DEAL = 10; // s, so lange ist irgendwo Aktion und zieht Leute an

// Stände, je drei Sorten links und rechts, die Kasse oben
const [SW, SH] = [120, 58];
const STANDS = [
  [27, 178],
  [243, 178],
  [27, 313],
  [243, 313],
  [27, 448],
  [243, 448],
].map(([x, y]) => [x, y, SW, SH]);
const TILL = [118, 60, 154, 42];
const PAYING = STANDS.length; // Nummer der Kasse
const floor = newFloor([...STANDS, TILL], [14, 74, FIELD.w - 14, 552], 9);
const EXIT = [FIELD.w / 2, 640];

const TYPES = [
  'apfel',
  'milch',
  'brot',
  'kaese',
  'schoggi',
  'wasser',
  'ruebli',
  'wc',
  'kaffee',
  'banane',
  'eier',
  'joghurt',
];
const WORDS = {
  apfel: 'Äpfel',
  milch: 'Milch',
  brot: 'Brot',
  kaese: 'Käse',
  schoggi: 'Schoggi',
  wasser: 'Wasser',
  ruebli: 'Rüebli',
  wc: 'WC-Papier',
  kaffee: 'Kaffee',
  banane: 'Bananen',
  eier: 'Eier',
  joghurt: 'Joghurt',
};
const COLORS = ['#e2483d', '#1f6fd1', '#1f9d55', '#ff8c1a', '#8f4fe0', '#e0448f'];

let s = null;

// ---------- Auslosen (Gastgeber) ----------

const pickSome = (list, n) => {
  const rest = [...list];
  return Array.from({ length: n }, () => rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
};

function plan({ rule }) {
  return {
    look: randomOf(Object.keys(CHARS)), // so sehen alle aus
    stands: pickSome(TYPES, STANDS.length),
    lists: [0, 1].map(() => pickSome(STANDS.keys(), NEED)), // Gastgeber, Gast
    seats: pickSome(Array(PEOPLE[rule]).keys(), 2), // wer in der Menge sie sind
    deals: pickSome(STANDS.keys(), STANDS.length), // hier ist der Reihe nach Aktion
    seed: Math.floor(Math.random() * 1e6),
  };
}

// ---------- Kunden, die nach Plan laufen ----------

// Hier steht man, wenn man an einem Stand etwas holt
const zoneOf = k => {
  const [x, y, w, h] = k === PAYING ? TILL : STANDS[k];
  return [x - 2, y + h + 9, x + w + 2, y + h + 44];
};

const zoneAt = (x, y) =>
  [...STANDS.keys(), PAYING].findIndex(k => {
    const [x0, y0, x1, y1] = zoneOf(k);
    return x >= x0 && x <= x1 && y >= y0 - 2 && y <= y1;
  });

// Wo ist gerade viel los? Zuerst drei Stände, dann die Kasse, dann die anderen drei und wieder die Kasse
function dealAt(t) {
  if (t > CLOSING[battle.rule]) return -1;
  const n = Math.floor(t / DEAL) % 8;
  return n % 4 === 3 ? PAYING : battle.plan.deals[n > 3 ? n - 1 : n];
}

// Ein Kunde: Er geht irgendwohin, bleibt stehen, geht weiter. Dieselbe Zahl gibt auf beiden Handys dieselben Wege
function newShopper(k, leaving) {
  let n = 0;
  const rnd = () => hash(battle.plan.seed + k * 977, n++) / 2 ** 32;
  let last = -1;
  const stop = t => {
    // Etwas früher losgehen als das Schild erscheint, dann ist die Menge schon da. Wer dort steht, bleibt oft noch
    const deal = dealAt(t + 3);
    const u = rnd();
    let to = u > 0.88 ? PAYING : Math.floor(rnd() * STANDS.length);
    if (u < 0.6 && deal >= 0) to = deal;
    else if (u < 0.68) {
      last = -1;
      return floor.nearest(20 + rnd() * (FIELD.w - 40), 120 + rnd() * 425);
    } else if (to === last) to = (to + 1) % STANDS.length;
    last = to;
    const [x0, y0, x1, y1] = zoneOf(to);
    return [x0 + 6 + rnd() * (x1 - x0 - 12), y0 + rnd() * (y1 - y0 - 4)];
  };
  const home = stop(0);
  const legs = [{ from: 0, path: [home, home], len: 0, till: rnd() * 2.6 }];
  return {
    home,
    at(t) {
      let leg = legs[legs.length - 1];
      while (t >= leg.till && !leg.out) {
        const here = leg.path[leg.path.length - 1];
        const out = leg.till >= leaving;
        const path = out ? [...floor.route(here, [EXIT[0], 552]), EXIT] : floor.route(here, stop(leg.till));
        const len = lengthOf(path);
        leg = { from: leg.till, path, len, out, till: leg.till + len / SPEED + 1 + rnd() ** 1.3 * 4.8 };
        legs.push(leg);
      }
      for (let i = legs.length - 1; i > 0 && t < leg.from; i--) leg = legs[i - 1];
      const p = along(leg.path, (t - leg.from) * SPEED);
      return { ...p, d: Math.min(leg.len, (t - leg.from) * SPEED), gone: leg.out && p.done };
    },
  };
}

// ---------- Ablauf ----------

function start(p, rule) {
  openField(48, 566);
  let order = 0;
  const people = Array.from({ length: PEOPLE[rule] }, (_, k) => {
    const who = p.seats.indexOf(k); // 0 = Gastgeber, 1 = Gast, -1 = Kunde nach Plan
    const walker = newShopper(k, who < 0 ? CLOSING[rule] + order++ * LEAVE : Infinity);
    const [x, y] = walker.home;
    return { walker, x, y, d: 0, dir: k % 2 ? 1 : -1, path: null, from: 0, gone: false };
  });
  const me = isHost() ? 0 : 1;
  s = {
    t: 0,
    people,
    me: p.seats[me],
    foe: p.seats[1 - me],
    list: p.lists[me],
    got: [], // Nummern der Stände, von denen man etwas hat
    gotT: 0,
    hold: 0, // so lange steht man schon am richtigen Ort
    theirs: { n: 0, k: -1, t: 9 }, // was der andere hat und woher das Letzte kam
    soon: null, // dasselbe, aber noch nicht bemerkt
    aim: -1, // verdächtigte Person
    tries: TRIES,
    cool: 0,
    wrong: { k: -1, t: 9, by: 0 },
    tap: { x: 0, y: 0, t: 9 },
    end: null, // { won, how }
    endT: 0,
    sprite: null,
  };
}

const theirCount = () => s.soon?.n ?? s.theirs.n;
const goal = () => (s.got.length < NEED ? s.list.filter(k => !s.got.includes(k)) : [PAYING]);

function walk(p, x, y) {
  p.path = floor.route([p.x, p.y], [x, y]);
  p.from = s.t;
}

function moveAll() {
  s.people.forEach((p, k) => {
    let now;
    if (k !== s.me && k !== s.foe) now = p.walker.at(s.t);
    else if (p.path) now = { ...along(p.path, (s.t - p.from) * SPEED), d: (s.t - p.from) * SPEED };
    if (!now) return;
    p.x = now.x;
    p.y = now.y;
    p.d = now.done ? 0 : now.d;
    p.gone = !!now.gone;
    if (Math.abs(now.dx) > 0.2) p.dir = Math.sign(now.dx);
    if (now.done && p.path) p.path = null;
  });
}

function update(dt) {
  if (s.end) {
    s.endT += dt;
    if (s.endT > 1.7 && battle.phase === 'spiel' && isHost()) tellResult();
    return;
  }
  // Die anderen laufen nach der Uhr, damit beide Handys dasselbe zeigen, auch wenn eines kurz stockt
  s.t = Math.max(s.t + dt, gameTime());
  s.cool -= dt;
  s.theirs.t += dt;
  s.wrong.t += dt;
  s.tap.t += dt;
  moveAll();
  if (battle.phase !== 'spiel') return;
  if (s.soon && (s.soon.wait -= dt) <= 0) notice();
  if (s.aim >= 0 && s.people[s.aim].gone) s.aim = -1;
  shop(dt);
  if (isHost() && s.t > MAX_TIME) {
    const [a, b] = [s.got.length, theirCount()];
    finish(a > b || (a === b && Math.random() < 0.5), 'zeit');
    send({ z: ['zeit', +!s.end.won] });
  }
}

// Jetzt fällt auf, dass der andere etwas geholt hat
function notice() {
  s.theirs = { n: s.soon.n, k: s.soon.k, t: 0 };
  s.soon = null;
  beep(988, 0.12, 'triangle', 0.07, 740);
  if (s.theirs.n >= NEED) arpeggio([988, 740, 988, 740], 110, 0.06);
}

// Vor dem richtigen Stand kurz stehen bleiben: Dann ist es im Korb
function shop(dt) {
  const me = s.people[s.me];
  const at = zoneAt(me.x, me.y);
  if (me.path || !goal().includes(at)) {
    s.hold = 0;
    return;
  }
  s.hold += dt;
  if (s.hold < (at === PAYING ? PAY : TAKE)) return;
  s.hold = 0;
  if (at === PAYING) {
    finish(true, 'kasse');
    send({ z: ['kasse', 0] });
    return;
  }
  s.got.push(at);
  s.gotT = s.t;
  send({ n: [s.got.length, at] });
  arpeggio([659, 880], 60, 0.06);
}

function finish(won, how) {
  if (s.end) return;
  s.end = { won, how };
  s.aim = -1;
  if (won) {
    confetti();
    arpeggio([659, 880, 1175], 70, 0.07);
  } else {
    beep(200, 0.4, 'sawtooth', 0.06, 90);
    shakeBy(0.3);
    buzz(140);
  }
}

// x = 1: ist aufgeflogen, z = 1: hat alles bezahlt
function tellResult() {
  const { won, how } = s.end;
  const caught = how === 'blick';
  const paid = how === 'kasse';
  decide(
    won,
    { n: s.got.length, x: +(caught && !won), z: +(paid && won) },
    { n: theirCount(), x: +(caught && won), z: +(paid && !won) },
  );
}

// «Das ist Beat!»
function accuse() {
  if (s.aim < 0 || !s.tries || s.cool > 0) return;
  if (s.aim === s.foe) {
    finish(true, 'blick');
    send({ z: ['blick', 0] });
    return;
  }
  s.tries--;
  s.cool = COOL;
  s.wrong = { k: s.aim, t: 0, by: 0 };
  send({ f: s.aim });
  s.aim = -1;
  beep(230, 0.3, 'triangle', 0.09, 130);
  buzz(60);
}

function receive({ g, n, f, z }) {
  if (s.end) return;
  if (g) walk(s.people[s.foe], ...floor.nearest(+g[0] || 0, +g[1] || 0));
  else if (n) s.soon = { n: +n[0], k: +n[1], wait: LATE };
  else if (s.people[f]) s.wrong = { k: f, t: 0, by: 1 };
  else if (z) finish(!!z[1], z[0]);
}

// ---------- Tippen ----------

// Knopf unten, quer rechts neben dem Laden
function buttonBox() {
  const { k, x, y } = fieldView();
  if (isWide()) return { x: x + FIELD.w * k + 10, y: H - 62, w: x - 20, h: 48 };
  const w = Math.min(W - 40, 330);
  const h = Math.max(38, 42 * k);
  return { x: (W - w) / 2, y: Math.min(y + 552 * k, H - h - 8), w, h };
}

function down(px, py) {
  if (battle.phase !== 'spiel' || s.end) return;
  if (s.aim >= 0 && s.tries && inside(buttonBox(), px, py)) {
    accuse();
    return;
  }
  const [x, y] = toField(px, py);
  // jemanden antippen: verdächtig
  let best = -1;
  let far = Math.max(22, 18 / fieldView().k);
  s.people.forEach((p, k) => {
    const d = Math.hypot(p.x - x, p.y - 19 - y);
    if (k !== s.me && !p.gone && d < far) [best, far] = [k, d];
  });
  if (best >= 0 && s.tries) {
    s.aim = best === s.aim ? -1 : best;
    beep(740, 0.05, 'square', 0.03);
    return;
  }
  // sonst dorthin gehen, auf einen Stand getippt heisst davor
  let to = [x, y];
  for (const [k, [sx, sy, w, h]] of [...STANDS, TILL].entries()) {
    if (!inside({ x: sx - 4, y: sy - 6, w: w + 8, h: h + 14 }, x, y)) continue;
    const [, y0] = zoneOf(k);
    to = [clamp(x, sx + 4, sx + w - 4), y0 + 9];
  }
  to = floor.nearest(...to).map(round2);
  walk(s.people[s.me], ...to);
  s.tap = { x: to[0], y: to[1], t: 0 };
  send({ g: to });
}

// ---------- Zeichnen ----------

const SIZE = 19; // Einheiten pro halbe Figur
const drawFloor = newBackdrop();

function paintFloor(c) {
  c.fillStyle = '#dfe5ee';
  c.fillRect(0, 0, W, H);
  inField(() => {
    const { k, x, y } = fieldView();
    paintTiles(c, [-x / k, -y / k, (W - x) / k, (H - y) / k], '#eef1f6', '#e2e7ef', 'rgba(255,255,255,.9)');
    // Eingang unten
    c.fillStyle = '#b9c3d2';
    roundRect(c, 125, 566, 140, 60, 8);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)';
    for (let q = 0; q < 6; q++) c.fillRect(133 + q * 22, 572, 14, 60);
    paintTill(c, TILL);
    STANDS.forEach((b, i) => paintStand(c, b, battle.plan.stands[i], COLORS[i]));
  }, c);
}

// Alle sehen gleich aus: einmal als Bild
function spriteOf() {
  const px = Math.ceil(SIZE * 4 * fieldView().k * dpr);
  if (s.sprite?.width !== px) {
    s.sprite = document.createElement('canvas');
    s.sprite.width = s.sprite.height = px;
    const c = s.sprite.getContext('2d');
    c.translate(px / 2, px / 2);
    c.scale(px / 4, px / 4);
    drawChar(c, battle.plan.look, false, {});
    // Korb
    c.translate(0.8, 0.45);
    c.strokeStyle = '#7a1420';
    c.lineWidth = 0.1;
    c.beginPath();
    c.arc(0, 0, 0.3, Math.PI, 0);
    c.stroke();
    c.fillStyle = '#e63946';
    poly(c, [
      [-0.4, 0],
      [0.4, 0],
      [0.3, 0.44],
      [-0.3, 0.44],
    ]);
    c.fill();
  }
  return s.sprite;
}

function drawPerson(p) {
  const step = REDUCED_MOTION ? 0 : p.d * 0.17;
  ctx.fillStyle = 'rgba(20,33,61,.2)';
  ellipse(ctx, p.x, p.y, SIZE * 0.8, SIZE * 0.2);
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y - SIZE * 1.02 - Math.abs(Math.sin(step)) * 2.6);
  ctx.rotate(Math.sin(step) * 0.1);
  ctx.scale(p.dir, 1);
  ctx.drawImage(spriteOf(), -2 * SIZE, -2 * SIZE, 4 * SIZE, 4 * SIZE);
  ctx.restore();
}

function drawMe() {
  const { x, y } = s.people[s.me];
  const top = y - SIZE * 2.5 - Math.abs(Math.sin(battle.t * 3.4)) * 3;
  ctx.fillStyle = '#1f6fd1';
  poly(ctx, [
    [x, top + 5],
    [x - 9, top - 7],
    [x + 9, top - 7],
  ]);
  ctx.fill();
  roundRect(ctx, x - 15, top - 24, 30, 18, 9);
  ctx.fill();
  drawTextOn(ctx, 'Du', x, top - 14.5, 13, '#ffffff');
  if (s.hold <= 0) return;
  const whole = goal()[0] === PAYING ? PAY : TAKE;
  ctx.lineCap = 'round';
  for (const [col, u] of [
    ['rgba(20,33,61,.25)', 1],
    [GREEN, clamp(s.hold / whole, 0, 1)],
  ]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y - SIZE, SIZE * 1.35, -Math.PI / 2, -Math.PI / 2 + u * 2 * Math.PI);
    ctx.stroke();
  }
}

function drawAim() {
  const p = s.people[s.aim];
  const r = SIZE * 1.5;
  ctx.fillStyle = 'rgba(224,68,143,.16)';
  ctx.beginPath();
  ctx.arc(p.x, p.y - SIZE, r, 0, 7);
  ctx.fill();
  ctx.strokeStyle = PINK;
  ctx.lineWidth = 3.5;
  ctx.setLineDash([13, 7]);
  ctx.lineDashOffset = REDUCED_MOTION ? 0 : -battle.t * 22;
  ctx.stroke();
  ctx.setLineDash([]);
}

// roter Rahmen: Hier hat der andere gerade etwas geholt
function drawAlarm() {
  const { k, t } = s.theirs;
  if (k < 0 || t > 2.6) return;
  const [x, y, w, h] = STANDS[k];
  const grow = 5 + (REDUCED_MOTION ? 0 : 3 * Math.sin(t * 9));
  ctx.globalAlpha = clamp((2.6 - t) * 2, 0, 1);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 5;
  roundRect(ctx, x - grow, y - grow, w + 2 * grow, h + 2 * grow, 10);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Schild am Stand, wo es gerade viele Leute hat
function drawDeal() {
  const k = dealAt(s.t);
  if (k < 0 || s.end) return;
  const [x, y, w] = k === PAYING ? TILL : STANDS[k];
  const t = s.t % DEAL;
  const pop = Math.min(1, t * 5, (DEAL - t) * 5) * (1 + 0.25 * Math.exp(-6 * t) * Math.sin(t * 22));
  ctx.save();
  ctx.translate(x + w - 14, y + 1);
  ctx.rotate(0.09);
  ctx.scale(pop, pop);
  ctx.fillStyle = '#a8202b';
  roundRect(ctx, -31, -8, 62, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  roundRect(ctx, -31, -10, 62, 20, 6);
  ctx.fill();
  drawTextOn(ctx, k === PAYING ? 'FREI' : 'AKTION', 0, 0.5, 13, '#b3202d');
  ctx.restore();
}

// Schild über einem Stand: hierhin muss ich
function drawGoals() {
  for (const k of goal()) {
    const [x, y, w] = k === PAYING ? TILL : STANDS[k];
    const mid = x + w / 2;
    const top = y - 7 - Math.abs(Math.sin(battle.t * 2.6)) * 4;
    ctx.fillStyle = GREEN;
    poly(ctx, [
      [mid, top + 6],
      [mid - 9, top - 6],
      [mid + 9, top - 6],
    ]);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// Einkaufsliste oben, quer links neben dem Laden. Dazu, wie weit der andere ist
function drawList() {
  const { k, x: side } = fieldView();
  const wide = isWide();
  const q = wide ? 1 : clamp(k, 0.8, 1.15);
  const w = wide ? side - 20 : Math.min(W - 24, 366 * q);
  const h = wide ? 128 : 44 * q;
  const x = wide ? 10 : (W - w) / 2;
  const y = TOP + (wide ? 12 : 4);
  const round = wide ? 14 : h * 0.36;
  ctx.fillStyle = 'rgba(20,33,61,.18)';
  roundRect(ctx, x, y + 3, w, h, round);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, x, y, w, h, round);
  ctx.fill();
  const mid = y + (wide ? 54 : h / 2);
  if (wide) drawText('Deine Liste', x + w / 2, y + 20, 16, NAVY);
  else drawText('Deine Liste', x + 14 * q, mid + 1, 16 * q, NAVY, '', 'left');
  s.list.forEach((stand, n) => {
    const ix = wide ? x + w / 2 + (n - 1) * 46 : x + (124 + n * 44) * q;
    ctx.save();
    ctx.translate(ix, mid);
    ctx.scale(42 * q, 42 * q);
    drawItem(ctx, battle.plan.stands[stand]);
    ctx.restore();
    if (!s.got.includes(stand)) return;
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 5 * q;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ix - 1 * q, mid + 5 * q);
    ctx.lineTo(ix + 6 * q, mid + 12 * q);
    ctx.lineTo(ix + 17 * q, mid - 7 * q);
    ctx.stroke();
  });
  ctx.fillStyle = '#d5dbe6';
  if (wide) ctx.fillRect(x + 14, y + 80, w - 28, 2);
  else ctx.fillRect(x + w - 104 * q, y + 9 * q, 2, h - 18 * q);
  const [fx, fy] = wide ? [x + w / 2 - 47, y + 105] : [x + w - 95 * q, mid];
  ctx.drawImage(iconOf(1), fx, fy - 16 * q, 32 * q, 32 * q);
  drawText(`${s.theirs.n} von ${NEED}`, fx + 61 * q, fy + 1, 15 * q, s.theirs.n >= NEED ? RED : '#5b6475');
}

// Was gerade los ist
function drawNews() {
  const { k, y } = fieldView();
  const at = y + 286 * k;
  const { theirs, wrong } = s;
  const { n } = battle.foe;
  if (s.end) return;
  if (theirs.k >= 0 && theirs.t < 1.9) {
    drawRibbon(`${n} hat ${WORDS[battle.plan.stands[theirs.k]]} geholt!`, at, RED, { size: 23, age: theirs.t });
  } else if (theirs.n >= NEED && theirs.t < 4.2) {
    drawRibbon(`${n} hat alles! Wer geht zur Kasse?`, at, RED, { size: 21, age: theirs.t - 1.9 });
  } else if (wrong.t < 1.5) {
    drawRibbon(wrong.by ? `${n} hat danebengetippt!` : 'Falsche Person!', at, NAVY, { size: 23, age: wrong.t });
  } else if (s.got.length && s.t - s.gotT < 1.4) {
    drawRibbon(s.got.length < NEED ? 'Hast du!' : 'Alles da! Ab zur Kasse', at, GREEN, { size: 25, age: s.t - s.gotT });
  } else if (s.t > CLOSING[battle.rule] && s.t < CLOSING[battle.rule] + 2.4) {
    drawRibbon('Der Laden schliesst bald!', at, '#1f6fd1', { size: 24, age: s.t - CLOSING[battle.rule] });
  }
}

function drawEndScene() {
  const p = s.people[s.end.won ? s.foe : s.me];
  const { how, won } = s.end;
  const caught = how === 'blick';
  ctx.fillStyle = 'rgba(12,20,45,.5)';
  ctx.fillRect(0, 0, W, H);
  inField(() => {
    const who = caught ? p : s.people[won ? s.me : s.foe];
    drawRays(ctx, who.x, who.y - SIZE, SIZE * 2.4, caught ? 'rgba(255,107,107,.8)' : 'rgba(255,210,63,.85)', battle.t);
    drawPerson(who);
    drawNameTag(ctx, nameOf(who === s.people[s.me] ? 0 : 1), who.x, who.y + 16, 15);
  });
  const { k, y } = fieldView();
  const { n } = battle.foe;
  const txt = {
    blick: won ? `${n} ist aufgeflogen!` : `${n} hat dich entlarvt!`,
    kasse: won ? 'Alles bezahlt!' : `${n} ist durch die Kasse!`,
    zeit: 'Ladenschluss!',
  };
  drawRibbon(txt[how], y + 286 * k, won ? GREEN : RED, { size: 25, age: s.endT });
}

function draw() {
  drawFloor(battle.draw + battle.plan.look, paintFloor);
  inField(() => {
    drawAlarm();
    drawDeal();
    drawGoals();
    if (s.tap.t < 0.5 && s.people[s.me].path) {
      ctx.strokeStyle = `rgba(31,111,209,${1 - s.tap.t * 2})`;
      ctx.lineWidth = 3;
      ellipse(ctx, s.tap.x, s.tap.y, 10 + s.tap.t * 26, 4 + s.tap.t * 10);
      ctx.stroke();
    }
    const list = s.people.filter(p => !p.gone).sort((a, b) => a.y - b.y);
    for (const p of list) drawPerson(p);
    if (!s.end) drawMe();
    if (s.aim >= 0) drawAim();
    const w = s.people[s.wrong.k];
    if (w && !w.gone && s.wrong.t < 1.6) {
      drawSpeech(ctx, 'Ich? Nein!', clamp(w.x, 60, 330), w.y - 66, 17, w.x, w.y - 40);
    }
  });
  drawList();
  if (s.end) drawEndScene();
  else {
    drawNews();
    drawFooter();
  }
}

function drawFooter() {
  const b = buttonBox();
  if (battle.phase !== 'spiel') return;
  if (s.aim >= 0 && s.tries) {
    const txt = s.cool > 0 ? 'Moment …' : `Das ist ${battle.foe.n}! (noch ${s.tries}×)`;
    drawButton(b, txt, PINK, '#a02463', { size: 21 });
    return;
  }
  let txt = `Tipp ${battle.foe.n} an, wenn du weisst, wer es ist`;
  if (s.t < 5) txt = 'Tippen: hingehen. Fall nicht auf!';
  else if (s.t < 11) txt = 'Wo viele stehen, fällst du nicht auf';
  else if (!s.tries) txt = 'Keine Versuche mehr: Hol deine Sachen';
  else if (s.got.length >= NEED) txt = 'Geh unauffällig zur Kasse';
  if (!isWide()) {
    drawPill(txt, b.y + b.h / 2, { size: Math.min(15, W / 26) });
    return;
  }
  wrapText(txt, b.x + b.w / 2, b.y - 8, 16, b.w, NAVY);
}

export const undercover = {
  name: 'Undercover',
  goal: 'Alle sehen gleich aus. Wer fliegt auf?',
  how: [
    'Tippen: hingehen. Hol drei Sachen, dann zur Kasse',
    'Bei «Aktion» hat es viele Leute: Dort fällst du nicht auf',
    'Finde heraus, wer der andere ist',
  ],
  rules: {
    voll: { n: 'Grossandrang', t: 'Es sind viel mehr Leute im Laden' },
    schluss: { n: 'Ladenschluss', t: 'Die anderen gehen bald nach Hause' },
  },
  icon(c) {
    // Figur mit Hut, Schnauz und Sonnenbrille
    c.save();
    c.translate(0, 5);
    c.scale(23, 23);
    drawChar(c, 'mand', false, { hat: 'zylinder', face: 'sonne' });
    c.restore();
  },
  plan,
  start,
  update,
  draw,
  receive,
  down,
  compare: () => 0,
  nothing: { n: 0 },
  describe: d => (d.x ? 'aufgeflogen' : d.z ? 'alles bezahlt' : `${d.n} von ${NEED} Sachen`),
  brief: d => (d.x ? '✗' : d.n),
  track: () => 'gang',
  musicLevel: () => clamp(2 + s.got.length + s.theirs.n, 2, 8),
};
