// BeddlBattle: Wackelturm. Beide bauen abwechselnd am gleichen Turm: Der Kran schwingt, ein Tipp lässt das Stück fallen.
// Wer am Zug ist, schickt nur, wo losgelassen wurde. Ob der Turm hält, rechnen beide Handys gleich aus.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, hash, randomOf } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { circle, ellipse, roundRect } from '../zeichnen/formen.js';
import {
  GOLD,
  GREEN,
  NAVY,
  RED,
  TOP,
  drawFigure,
  drawNameTag,
  drawPill,
  drawPoints,
  drawRibbon,
  drawShop,
  drawTimeBar,
  isWide,
  nameOf,
} from './bild.js';
import { drawDrop, drawSpeedLines } from './requisiten.js';
import { decide, isHost, round2, send } from './runde.js';
import { ALL_PIECES, CANS, drawPiece, pieceOf } from './turmteile.js';

const GOAL = 2; // so viele Türme braucht es
const TURN = 7; // s pro Zug, danach lässt der Kran von selber los
const FALL = 0.36; // s, so lange fällt ein Stück
const SETTLE = 0.55; // s, bis der andere dran ist
const CRASH = 2.3; // s, so lange sieht man die Trümmer
const LIST = 26; // so viele verschiedene Stücke pro Turm, danach wieder von vorn

const PALLET = 164; // so breit ist die Palette zuunterst
const REACH = 122; // so weit schwingt der Kran nach beiden Seiten
const LEAST = 5; // so viel muss ein Stück auf dem unteren liegen, sonst rutscht es ab
const FLOOR = 68; // Boden über dem unteren Bildrand
const PULL = 1500; // Erdanziehung für die Trümmer
const LEAN = 0.13; // so schief stellt der Durchzug den Turm

let s = null;

// ---------- Ablauf ----------

function plan({ rule }) {
  const pick = (n, before) => {
    if (rule === 'dosen') return randomOf(CANS.filter(k => k !== before));
    if (!n) return 'kiste';
    // unten etwas Breites, sonst ist der Turm sofort weg, und weit oben nur noch Schmales
    const [least, most] = n < 3 ? [70, 200] : n > 7 ? [0, 85] : [0, 200];
    return randomOf(ALL_PIECES.filter(k => k !== before && pieceOf(k).w > least && pieceOf(k).w < most));
  };
  const tower = () => {
    const list = [];
    for (let n = 0; n < LIST; n++) list.push(pick(n, list.at(-1)));
    return list;
  };
  return { first: +(Math.random() < 0.5), towers: [tower(), tower(), tower()] };
}

function start() {
  s = {
    points: [0, 0],
    tower: 0, // der wievielte Turm
    first: (battle.plan.first === 0) === isHost() ? 0 : 1, // wer ihn angefangen hat, 0 = ich
    stack: [], // { key, x, y, w, h, m, t } von unten nach oben, x ab Turmmitte, y = Höhe der Unterkante
    drops: 0, // so viele Stücke sind in dieser Runde schon gefallen
    news: {}, // Züge des Gegenübers
    state: 'schwingt', // schwingt, faellt, steht, kippt
    t: 0,
    at: 0, // hier hängt oder fällt das Stück
    rubble: [],
    loser: -1,
    why: '',
    cam: 0,
  };
}

const enter = state => Object.assign(s, { state, t: 0 });
const whose = () => (s.stack.length + s.first) % 2; // 0 = ich bin dran
const nextKey = () => battle.plan.towers[s.tower][s.stack.length % LIST];
const heightOf = stack => stack.reduce((sum, p) => sum + p.h, 0);

function update(dt) {
  s.t += dt;
  for (const p of s.stack) p.t += dt;
  s.cam += (cameraGoal() - s.cam) * (1 - Math.exp(-4 * dt));
  if (s.state === 'kippt') moveRubble(dt);
  if (battle.phase !== 'spiel') return;
  if (s.state === 'schwingt') swing(dt);
  else if (s.state === 'faellt' && s.t >= FALL) land();
  else if (s.state === 'steht' && s.t >= SETTLE) enter('schwingt');
  else if (s.state === 'kippt' && s.t >= CRASH) next();
}

// Wo das Stück am Kran gerade hängt. Je höher der Turm, desto schneller
function hookAt(t) {
  const n = s.stack.length;
  const start = (hash(s.tower, n) % 628) / 100;
  const a = start + t * Math.min(8, 2.1 + 0.21 * n) * (hash(n, 5) % 2 ? 1 : -1);
  if (battle.rule !== 'kran') return REACH * Math.sin(a);
  return REACH * Math.sin(a * 1.25 + 1.1 * Math.sin(a * 0.83));
}

// Durchzug: Der ganze Turm neigt sich hin und her. t = Zeit in diesem Zug
const leaning = t => (battle.rule === 'wind' ? LEAN * Math.sin(1.7 * t + s.stack.length) : 0);
const sway = (y, t) => y * Math.tan(leaning(t));

function swing(dt) {
  s.at = hookAt(s.t);
  if (whose()) {
    const news = s.news[s.drops];
    if (news) release(...news);
    return;
  }
  const left = TURN - s.t;
  if (left < 3 && Math.ceil(left) < Math.ceil(left + dt)) beep(880, 0.06, 'square', 0.04);
  if (left <= 0) drop();
}

// loslassen: hier hängt es, und dort liegt es dann auf dem Turm
function drop() {
  if (battle.phase !== 'spiel' || s.state !== 'schwingt' || whose()) return;
  const x = round2(s.at);
  const on = round2(x - sway(heightOf(s.stack), s.t + FALL));
  send({ d: [s.drops, x, on] });
  release(x, on);
}

function release(x, on) {
  s.from = s.t;
  enter('faellt');
  Object.assign(s, { at: x, on });
  s.drops++;
  beep(620, 0.1, 'triangle', 0.06, 300);
}

function land() {
  const key = nextKey();
  const { w, h, m } = pieceOf(key);
  const who = whose();
  s.lean = leaning(s.from + FALL);
  s.stack.push({ key, x: s.on, y: heightOf(s.stack), w, h, m, t: 0 });
  const { u, level, side, miss } = weakest(s.stack);
  if (audio) noiseHit(audio.currentTime + 0.003, 320, 0.09, 0.3, 'lowpass');
  beep(150, 0.12, 'triangle', 0.12, 80);
  if (u <= 1) {
    enter('steht');
    if (u > 0.72) beep(260, 0.3, 'sawtooth', 0.03, 190); // knarrt
    return;
  }
  enter('kippt');
  topple(level, side);
  Object.assign(s, { loser: who, why: miss ? 'daneben' : 'kippt' });
  s.points[1 - who]++;
  shakeBy(0.5);
  if (audio) {
    for (const [at, f] of [
      [0.45, 900],
      [0.6, 500],
      [0.8, 700],
      [0.95, 350],
    ]) {
      noiseHit(audio.currentTime + at, f, 0.16, 0.22, 'lowpass');
    }
  }
  if (who) arpeggio([659, 784, 988, 1319], 70, 0.06);
  else {
    beep(280, 0.4, 'sawtooth', 0.06, 110);
    buzz(120);
  }
}

// Die schwächste Fuge: Der Schwerpunkt von allem darüber muss über der Auflage liegen. u über 1 = kippt
function weakest(stack) {
  let worst = { u: 0, level: 0, side: 1, miss: false };
  let [mass, sum] = [0, 0];
  for (let i = stack.length - 1; i >= 0; i--) {
    const p = stack[i];
    mass += p.m;
    sum += p.m * p.x;
    const q = i ? stack[i - 1] : { x: 0, w: PALLET };
    const from = Math.max(p.x - p.w / 2, q.x - q.w / 2);
    const to = Math.min(p.x + p.w / 2, q.x + q.w / 2);
    const off = sum / mass - (from + to) / 2;
    const miss = to - from < LEAST;
    const u = miss ? 9 : Math.abs(off) / ((to - from) / 2);
    if (u > worst.u) {
      worst = { u, level: i, side: miss ? Math.sign(p.x - q.x) : Math.sign(off) || 1, miss, edge: off > 0 ? to : from };
    }
  }
  return worst;
}

// Alles ab dieser Fuge dreht sich um die Kante und fliegt dann einzeln herunter. Der Rest darunter kracht gleich mit
function topple(level, side) {
  const { edge } = weakest(s.stack);
  const low = s.stack[level].y;
  s.rubble = s.stack.splice(0).map((p, i) => ({
    ...p,
    side,
    hinge: i >= level,
    wait: i >= level ? HINGE : 0.35 + (level - i) * 0.07,
    pivot: [edge, low],
    from: [p.x - edge, p.y - low],
    turn: 0,
    free: false,
  }));
}

const HINGE = 0.5; // s, so lange dreht sich alles zusammen

function moveRubble(dt) {
  for (const p of s.rubble) {
    const [dx, dy] = p.from;
    if (s.t < p.wait) {
      if (!p.hinge) continue;
      const a = p.side * 1.5 * s.t ** 2;
      const [sin, cos] = [Math.sin(a), Math.cos(a)];
      Object.assign(p, { x: p.pivot[0] + dx * cos + dy * sin, y: p.pivot[1] + dy * cos - dx * sin, turn: a });
      continue;
    }
    if (!p.free) {
      const wild = Math.random() - 0.5;
      const turning = p.side * 3 * HINGE;
      const start = p.hinge
        ? { vx: turning * dy + p.side * 60 + wild * 60, vy: -turning * dx, spin: turning + wild }
        : { vx: wild * 260, vy: 120 + Math.random() * 120, spin: wild * 7 };
      Object.assign(p, { free: true, ...start });
    }
    p.vy -= PULL * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.turn += p.spin * dt;
    if (p.y > 0 || p.vy > 0) continue;
    // aufgeschlagen
    if (p.vy < -200) burst(...toScreen(p.x, 0), ['#d9dde6', '#c9a27a', '#ffffff'], 5);
    Object.assign(p, { y: 0, vy: p.vy < -200 ? p.vy * -0.28 : 0, vx: p.vx * 0.5, spin: p.spin * 0.45 });
  }
}

function next() {
  if (Math.max(...s.points) >= GOAL) {
    if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
    return;
  }
  // Wer ihn umgeworfen hat, fängt den nächsten an
  Object.assign(s, { tower: s.tower + 1, first: s.loser, stack: [], rubble: [], loser: -1 });
  enter('schwingt');
}

function receive({ d }) {
  if (!d) return;
  const [nr, x, on] = d.map(Number);
  s.news[nr] = [clamp(x, -REACH, REACH), clamp(on, -400, 400)];
}

// ---------- Ansicht ----------

// Einheiten: x ab Turmmitte, y = Höhe über der Palette. rail = Kranschiene unter dem Punktestand
function view() {
  if (isWide()) return { k: Math.min((H - TOP) / 400, W / 620), mid: W / 2, rail: TOP + 10, rope: 34 };
  return { k: Math.min(W / 390, (H - TOP) / 470), mid: W / 2, rail: TOP + 50, rope: 44 };
}

function toScreen(x, y) {
  const { k, mid } = view();
  return [mid + x * k, H - (FLOOR + y - s.cam) * k];
}

// Höhe, auf der die Unterkante des hängenden Stücks ist
function hangAt(h) {
  const { k, rail, rope } = view();
  return (H - rail) / k - FLOOR + s.cam - rope - 14 - h;
}

function cameraGoal() {
  const { k, rail, rope } = view();
  const room = (H - rail) / k - FLOOR - rope - 14 - 58 - 62; // Platz für das grösste Stück und einen Abstand
  return Math.max(0, heightOf(s.stack) - room);
}

const inTower = paint => {
  const { k } = view();
  ctx.save();
  ctx.translate(...toScreen(0, 0));
  ctx.scale(k, k);
  paint();
  ctx.restore();
};

function placePiece(p, x, y, turn, sy = 1) {
  ctx.save();
  ctx.translate(x, -y);
  if (turn) {
    // um die eigene Mitte drehen
    ctx.translate(0, -p.h / 2);
    ctx.rotate(turn);
    ctx.translate(0, p.h / 2);
  }
  if (sy !== 1) ctx.scale(2 - sy, sy);
  drawPiece(ctx, p.key);
  ctx.restore();
}

function drawRoom() {
  const { k } = view();
  const down = s.cam * k;
  const gy = H - (FLOOR + 16) * k;
  if (down > 0) {
    ctx.fillStyle = '#ffdca6';
    ctx.fillRect(0, 0, W, down + 1);
  }
  ctx.save();
  ctx.translate(0, down);
  drawShop({ k, gy });
  ctx.restore();
  // Höhe an der Wand
  ctx.strokeStyle = 'rgba(141,90,40,.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 8]);
  for (let m = 1; m < 12; m++) {
    const [, y] = toScreen(0, m * 100);
    if (y < TOP || y > H) continue;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    drawNameTag(ctx, `${m} m`, isWide() ? W * 0.2 : 22 * k, y, 12 * k);
  }
  ctx.setLineDash([]);
}

function drawPallet() {
  ctx.fillStyle = 'rgba(20,33,61,.22)';
  ellipse(ctx, 0, 24, 100, 12);
  ctx.fill();
  ctx.fillStyle = '#8d5a28';
  for (const x of [-72, -11, 50]) ctx.fillRect(x, 6, 22, 14);
  ctx.fillRect(-PALLET / 2 + 4, 18, PALLET - 8, 6);
  ctx.fillStyle = '#b9824a';
  roundRect(ctx, -PALLET / 2, 0, PALLET, 10, 4);
  ctx.fill();
}

function drawTower() {
  const { u, side } = weakest(s.stack);
  const calm = REDUCED_MOTION || s.state === 'kippt';
  s.stack.forEach((p, i) => {
    // je wackliger, desto mehr zittert es, oben am meisten
    const shaky = calm ? 0 : Math.max(0, u - 0.45) * 0.035 * Math.sin(battle.t * 11 + i) * ((i + 1) / s.stack.length);
    const lean = side * Math.max(0, u - 0.3) * 0.07 * (i / s.stack.length);
    const press = REDUCED_MOTION || p.t > 0.25 ? 1 : 1 - 0.14 * Math.sin((p.t / 0.25) * Math.PI);
    placePiece(p, p.x, p.y, shaky + lean, press);
  });
  for (const p of s.rubble) placePiece(p, p.x, p.y, p.turn);
  if (!calm && u > 0.6 && s.state !== 'faellt') {
    // Wackel-Striche neben dem Turm
    const top = heightOf(s.stack);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const [dir, y] of [
      [-1, top * 0.9],
      [1, top * 0.78],
      [-1, top * 0.62],
      [1, top * 0.5],
    ]) {
      const near = s.stack.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
      const x = near.x + dir * (near.w / 2 + 4 + 3 * Math.sin(battle.t * 14));
      ctx.beginPath();
      ctx.arc(x, -y, 13, dir > 0 ? -0.7 : Math.PI - 0.7, dir > 0 ? 0.7 : Math.PI + 0.7);
      ctx.stroke();
    }
  }
}

// Neigung beim Zeichnen: Nach der Landung richtet er sich ohne Sprung wieder auf und neigt sich dann im nächsten Zug
function tilt() {
  if (s.state === 'schwingt') return leaning(s.t) * clamp(s.t / 0.4, 0, 1);
  if (s.state === 'faellt') return leaning(s.from + s.t);
  return s.state === 'steht' ? s.lean * Math.max(0, 1 - s.t / SETTLE) : 0;
}

function drawWind() {
  const a = leaning(s.state === 'schwingt' ? s.t : (s.from || 0) + s.t);
  if (REDUCED_MOTION || Math.abs(a) < 0.03) return;
  const { k } = view();
  for (let q = 0; q < 5; q++) {
    const u = (battle.t * 0.7 + q * 0.37) % 1;
    const x = a > 0 ? u * (W + 160) - 80 : W + 80 - u * (W + 160);
    const y = TOP + 70 + ((hash(q, 7) % 100) / 100) * (H - TOP - 200);
    drawSpeedLines(ctx, x, y, 46 * k, 3, 'rgba(255,255,255,.75)', 9 * k, a > 0 ? Math.PI : 0);
  }
}

function drawCrane() {
  const { k, mid, rail, rope } = view();
  const falling = s.state === 'faellt';
  const x = s.state === 'schwingt' || falling ? s.at : hookAt(0);
  const cart = mid + x * 0.62 * k;
  // Schiene
  ctx.fillStyle = '#39445a';
  roundRect(ctx, mid - 140 * k, rail - 5, 280 * k, 9, 4);
  ctx.fill();
  ctx.fillStyle = GOLD;
  roundRect(ctx, cart - 24 * k, rail - 8, 48 * k, 15, 6);
  ctx.fill();
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 2;
  ctx.stroke();
  const [hx, hy] = [mid + x * k, rail + rope * k];
  ctx.strokeStyle = '#39445a';
  ctx.lineWidth = 4 * k;
  ctx.beginPath();
  ctx.moveTo(cart, rail + 7);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#39445a';
  circle(ctx, hx, hy, 7 * k);
  if (s.state === 'kippt') return;
  // nach dem Loslassen hängt schon das nächste Stück bereit, aber noch blass
  const waits = s.state === 'steht';
  if (falling) {
    const p = pieceOf(nextKey());
    const from = hangAt(p.h);
    const u = Math.min(1, s.t / FALL) ** 2;
    const to = heightOf(s.stack);
    inTower(() => placePiece({ key: nextKey(), h: p.h }, s.at, from + (to - from) * u, 0));
    return;
  }
  const { h } = pieceOf(nextKey());
  ctx.globalAlpha = waits ? clamp(s.t / SETTLE, 0, 1) : 1;
  inTower(() => {
    const y = hangAt(h);
    ctx.strokeStyle = '#6b7690';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 20, -y - h);
    ctx.lineTo(x, -y - h - 12);
    ctx.lineTo(x + 20, -y - h);
    ctx.stroke();
    placePiece({ key: nextKey(), h }, x, y, 0);
    if (waits || whose()) return;
    // dorthin fällt es
    ctx.strokeStyle = 'rgba(20,33,61,.4)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    ctx.moveTo(x, -y + 8);
    ctx.lineTo(x, -heightOf(s.stack) - 4);
    ctx.stroke();
    ctx.setLineDash([]);
  });
  ctx.globalAlpha = 1;
}

function drawPeople() {
  const { k } = view();
  const risky = weakest(s.stack).u > 0.7;
  for (const i of [0, 1]) {
    const [x, y] = toScreen((i ? 1 : -1) * (isWide() ? 190 : 146), 12);
    const lost = s.loser === i;
    const won = s.loser === 1 - i;
    const hop = REDUCED_MOTION || !won ? 0 : Math.abs(Math.sin(s.t * 8)) * 12 * k;
    drawFigure(i, x, y - hop, 38 * k, { sad: lost, shadow: y + 42 * k });
    if (risky && !won && s.state !== 'kippt') drawDrop(ctx, x + (i ? 30 : -30) * k, y - 34 * k, 5 * k);
  }
}

function draw() {
  drawRoom();
  drawPeople();
  inTower(() => {
    ctx.rotate(tilt());
    drawPallet();
    drawTower();
  });
  drawWind();
  drawCrane();
  drawNews();
}

function drawNews() {
  const wide = isWide();
  const side = W * 0.15;
  if (wide) drawPoints(s.points, GOAL, TOP + 26, Math.max(80, side));
  else drawPoints(s.points, GOAL);
  const x = wide ? W - Math.max(90, side) : W / 2;
  const y = wide ? TOP + 26 : H - 32;
  if (s.state === 'kippt') {
    const mine = s.loser === 0;
    const txt =
      s.why === 'daneben'
        ? mine
          ? 'Daneben!'
          : `${nameOf(1)} hat daneben gezielt!`
        : mine
          ? 'Umgeworfen!'
          : `${nameOf(1)} wirft ihn um!`;
    if (s.t > 0.4) drawRibbon(txt, TOP + (H - TOP) * 0.36, mine ? RED : GREEN, { size: 30, age: s.t - 0.4 });
    return;
  }
  const n = s.stack.length;
  if (whose() || s.state !== 'schwingt') {
    const text = s.state === 'schwingt' ? `${nameOf(1)} ist dran` : `${n} Stück hoch`;
    drawPill(text, y, { x, size: 16 });
    return;
  }
  const left = Math.ceil(TURN - s.t);
  if (left <= 3) drawPill(`Noch ${left} …`, y, { x, size: 18, bg: RED });
  else drawPill(n < 2 ? 'Du bist dran! Tippen = loslassen' : 'Du bist dran!', y, { x, size: 17, bg: GREEN });
  drawTimeBar(x, y + 21, 150, 1 - s.t / TURN, { h: 5, bg: 'rgba(20,33,61,.35)' });
}

const towers = ({ n }) => `${n} ${n === 1 ? 'Turm' : 'Türme'}`;

export const turm = {
  name: 'Wackelturm',
  goal: 'Wer wirft den Turm um?',
  how: [
    'Ihr baut abwechselnd am gleichen Turm',
    'Tipp, wenn das Stück am Kran richtig hängt',
    'Bei wem er umfällt, der verliert den Turm',
  ],
  rules: {
    wind: { n: 'Durchzug', t: 'Der Turm schwankt hin und her, je höher desto mehr' },
    kran: { n: 'Kran spinnt', t: 'Der Kran wird mal schneller und mal langsamer' },
    dosen: { n: 'Büchsenturm', t: 'Es gibt nur schmale Büchsen' },
  },
  icon(c) {
    c.save();
    c.scale(0.42, 0.42);
    c.translate(0, 62);
    for (const [key, x, turn] of [
      ['kiste', -2, 0],
      ['erbsli', 6, 0.03],
      ['chaes', -4, -0.04],
    ]) {
      c.save();
      c.translate(x, 0);
      c.rotate(turn);
      drawPiece(c, key);
      c.restore();
      c.translate(0, -pieceOf(key).h);
    }
    c.restore();
  },
  plan,
  start,
  update,
  draw,
  receive,
  down: drop,
  key: e => (e.key === ' ' || e.key === 'Enter') && !e.repeat && drop(),
  waiting: () => s.state === 'schwingt' && !!whose() && s.t > TURN + 2,
  peek: () => ({ s, whose, weakest, pieceOf, nextKey, heightOf, hookAt, sway, FALL }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: towers,
  brief: d => d.n,
  track: () => 'gang',
  musicLevel: () => clamp(1 + s.stack.length, 1, 9),
};
