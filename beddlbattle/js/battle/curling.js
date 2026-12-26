// BeddlBattle: Käse-Curling. Beide schieben gleichzeitig einen Käselaib übers Eis, dann wird gewischt.
// Nach drei Laiben pro Person zählt, wessen Laib am nächsten bei der Mitte liegt.
// Jedes Handy sieht den eigenen Laib links und den anderen rechts, gespiegelt. Der Gastgeber rechnet, was gilt.
// Der Gast rechnet dasselbe mit und wird laufend berichtigt, so gleitet bei ihm alles ohne Ruckeln.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { circle, ellipse, linearGradient, poly, radialGradient, roundRect } from '../zeichnen/formen.js';
import {
  GOLD,
  GREEN,
  NAVY,
  RED,
  TOP,
  drawFigure,
  drawNameTag,
  drawPill,
  drawRibbon,
  drawTimeBar,
  iconOf,
  isWide,
  nameOf,
} from './bild.js';
import {
  FIELD,
  drawHud,
  fieldView,
  hear,
  inField,
  newBackdrop,
  openField,
  resetLink,
  silence,
  tell,
  toField,
  toScreen,
  upright,
} from './arena.js';
import { drawDrop, drawFinger, drawSpeedLines } from './requisiten.js';
import { asPoints, decide, isHost, round2, send } from './runde.js';

const GOAL = 2; // so viele Durchgänge muss man gewinnen
const SHOTS = 3; // Laibe pro Person und Durchgang
const AIM = 10; // s zum Zielen
const REST = 1; // s, nachdem alles steht
const SHOW = 3.4; // s zum Messen

const [LEFT, RIGHT] = [22, 368]; // Banden
const HOUSE = [195, 188]; // Mitte vom Ziel
const RINGS = [
  [114, '#3f93ef'],
  [80, '#ffffff'],
  [47, '#ee5a63'],
  [17, '#ffffff'],
];
const BACK = 66; // dahinter ist der Laib weg
const LINE = 374; // davor zählt er nicht
const LAUNCH = [130, 482]; // dort startet der eigene, der andere gegenüber
const WAIT_Y = 541; // dort warten die Figuren
const SIZE = 25;

const DRAG = 78; // so stark bremst das Eis, Einheiten pro s²
const WET = 0.55; // nasses Eis bremst weniger
const SWEEP = 0.3; // Wischen auch
const PULL = 105; // so weit kann man zurückziehen
const FAR = 500; // so weit rutscht der Laib dann
const RUBBING = 700; // Pixel pro Sekunde: So schnell muss der Finger reiben
const STEP = 1 / 120;

let s = null;

// ---------- Ablauf ----------

const isLast = () => s.nr % SHOTS === SHOTS - 1;
const isOver = () => Math.max(...s.points) >= GOAL;
const mirror = x => FIELD.w - x;

function newStone(i, nr) {
  const big = battle.rule === 'riese' && nr % SHOTS === SHOTS - 1;
  return {
    i,
    nr,
    r: big ? SIZE * 1.5 : SIZE,
    m: big ? 2.6 : 1,
    x: i ? mirror(LAUNCH[0]) : LAUNCH[0],
    y: LAUNCH[1],
    vx: 0,
    vy: 0,
    ex: 0, // Abstand zum gezeichneten Ort, geht weich gegen null
    ey: 0,
    turn: 0,
    hit: false, // hat in diesem Stoss etwas berührt
    out: 0, // Sekunden, seit er weg ist
    path: [],
  };
}

function start() {
  s = {
    state: 'zielt', // zielt, gleitet, steht, misst
    t: 0, // Sekunden in diesem Zustand
    nr: 0, // Stoss, zählt über alle Durchgänge
    points: [0, 0],
    stones: [], // der Reihe nach, je einer von mir und einer vom Gegenüber
    mine: null, // [vx, vy], sobald losgelassen
    theirs: null, // [nr, vx, vy]
    drag: null, // { id, x, y, dx, dy } in Feld-Einheiten
    before: null, // so habe ich beim letzten Mal gezogen
    rub: [0, 0], // wie fest beide wischen, 0 bis 1
    rubbed: 0, // Pixel seit dem letzten Bild
    told: 0,
    rest: 0, // Zeit, die für den nächsten Rechenschritt übrig ist
    calm: 0, // Sekunden, seit alles steht
    bang: false,
    who: -1, // wer den letzten Durchgang gewann, 2 = niemand
    men: [
      [LAUNCH[0], WAIT_Y],
      [mirror(LAUNCH[0]), WAIT_Y],
    ],
    used: false, // hat schon einmal gewischt
  };
  openField(0, FIELD.h, true);
  resetLink();
  prepare();
}

function enter(state) {
  s.state = state;
  s.t = 0;
}

function prepare() {
  if (s.nr % SHOTS === 0) s.stones = [];
  for (const q of s.stones) q.path = [];
  s.stones.push(newStone(0, s.nr), newStone(1, s.nr));
  Object.assign(s, { mine: null, drag: null, rub: [0, 0], calm: 0, rest: 0 });
  enter('zielt');
}

const current = i => s.stones.at(i - 2);
const foeReady = () => !!s.theirs && s.theirs[0] === s.nr;
const isMoving = q => !q.out && (q.vx || q.vy);

function update(dt) {
  s.t += dt;
  for (const q of s.stones) {
    q.ex *= Math.exp(-9 * dt);
    q.ey *= Math.exp(-9 * dt);
    if (q.out) q.out += dt;
  }
  for (const i of [0, 1]) followStone(i, dt);
  if (battle.phase === 'spiel') TICK[s.state](dt);
  s.rubbed = 0;
}

const TICK = {
  zielt() {
    if (!s.mine && s.t > AIM) release(true);
    if (!isHost() || !s.mine || !foeReady()) return;
    const [, vx, vy] = s.theirs;
    send({ l: [s.nr, ...s.mine, vx, vy] });
    roll(s.mine, [vx, vy]);
  },

  gleitet(dt) {
    sweep(dt);
    s.rest += dt;
    for (; s.rest >= STEP; s.rest -= STEP) step(STEP);
    for (const i of [0, 1]) {
      const q = current(i);
      if (isMoving(q) && Math.hypot(q.x - (q.path.at(-1)?.[0] ?? -99), q.y - (q.path.at(-1)?.[1] ?? 0)) > 9) {
        q.path.push([q.x, q.y]);
      }
    }
    const soon = s.bang || Math.abs(s.rub[0] - s.told) > 0.2;
    if (soon) s.told = s.rub[0];
    s.bang = false;
    const now = s.stones.flatMap((q, n) => (isMoving(q) ? [n, q.x, q.y, q.vx, q.vy] : []));
    tell([s.nr, s.rub[0], ...(isHost() ? now : [])], dt, soon);
    s.calm = s.stones.some(isMoving) ? 0 : s.calm + dt;
    if (!isHost() || s.calm < 0.35) return;
    for (const q of s.stones) {
      if (!q.out && q.y > LINE) q.out = 0.001;
      [q.x, q.y] = [round2(q.x), round2(q.y)];
    }
    const who = isLast() ? judge() : -1;
    send({ r: [s.nr, who, ...s.stones.flatMap(q => (q.out ? [-1, 0] : [q.x, q.y]))] });
    settle(who);
  },

  steht() {
    if (s.t < REST) return;
    if (isLast()) measure();
    else advance();
  },

  misst() {
    if (s.t < SHOW) return;
    if (!isOver()) advance();
    else if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
  },
};

function advance() {
  s.nr++;
  prepare();
}

// Beide Laibe gleiten los
function roll(mine, theirs) {
  for (const [i, [vx, vy]] of [mine, theirs].entries()) Object.assign(current(i), { vx, vy });
  for (const q of s.stones) q.hit = false;
  enter('gleitet');
  if (audio) noiseHit(audio.currentTime + 0.005, 700, 0.3, 0.16, 'lowpass');
  beep(200, 0.16, 'triangle', 0.08, 340);
}

function settle(who) {
  s.who = who;
  enter('steht');
}

// ---------- Eis ----------

const drag = () => DRAG * (battle.rule === 'nass' ? WET : 1);

// Ein Laib gleitet ein kleines Stück. rub = wie fest er gewischt wird
function glide(q, dt, rub) {
  const v = Math.hypot(q.vx, q.vy);
  const next = v - drag() * (1 - SWEEP * rub) * dt;
  if (next <= 0) {
    q.vx = q.vy = 0;
    return;
  }
  // Emmentaler: Der Laib dreht sich und zieht zur Mitte hin, je langsamer, desto mehr
  const bend = battle.rule === 'kurve' && !q.hit ? (q.i ? -1 : 1) * Math.min(1.1, 27 / v) * dt : 0;
  const [cos, sin] = [Math.cos(bend) * (next / v), Math.sin(bend) * (next / v)];
  [q.vx, q.vy] = [q.vx * cos - q.vy * sin, q.vx * sin + q.vy * cos];
  q.x += q.vx * dt;
  q.y += q.vy * dt;
  if ((q.x < LEFT + q.r && q.vx < 0) || (q.x > RIGHT - q.r && q.vx > 0)) {
    q.vx *= -0.7;
    q.hit = true;
  }
}

function step(dt) {
  for (const q of s.stones) {
    if (!isMoving(q)) continue;
    const { hit, vx } = q;
    glide(q, dt, q.nr === s.nr ? s.rub[q.i] : 0);
    q.turn += (battle.rule === 'kurve' ? (q.i ? -2.4 : 2.4) : 0.35) * dt;
    if (q.hit && !hit && vx * q.vx < 0) knock(q, 0.4);
    if (q.y < BACK) {
      Object.assign(q, { out: 0.001, vx: 0, vy: 0 });
      beep(240, 0.2, 'sawtooth', 0.035, 130);
    }
  }
  s.stones.forEach((a, n) => s.stones.slice(n + 1).forEach(b => clash(a, b)));
}

// Zwei Laibe stossen zusammen
function clash(a, b) {
  if (a.out || b.out) return;
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const d = Math.hypot(dx, dy) || 0.01;
  const over = a.r + b.r - d;
  if (over <= 0) return;
  const [nx, ny] = [dx / d, dy / d];
  const all = a.m + b.m;
  a.x -= (nx * over * b.m) / all;
  a.y -= (ny * over * b.m) / all;
  b.x += (nx * over * a.m) / all;
  b.y += (ny * over * a.m) / all;
  const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (v <= 0) return;
  const push = (1.9 * v) / all;
  a.vx -= push * b.m * nx;
  a.vy -= push * b.m * ny;
  b.vx += push * a.m * nx;
  b.vy += push * a.m * ny;
  a.hit = b.hit = true;
  s.bang = true;
  knock({ x: a.x + nx * a.r, y: a.y + ny * a.r }, clamp(v / 180, 0.2, 1));
}

function knock({ x, y }, loud) {
  if (audio) noiseHit(audio.currentTime + 0.003, 900, 0.07, 0.3 * loud, 'bandpass');
  beep(190, 0.09, 'triangle', 0.14 * loud, 110);
  if (loud < 0.5) return;
  burst(...toScreen(x, y), ['#ffd34d', '#ffffff', '#fff0a8'], 9);
  shakeBy(0.16 * loud);
}

// Wo bleibt ein Laib liegen, wenn nichts dazwischenkommt?
function foresee(q, rub = 0) {
  const p = { ...q, hit: false };
  for (let k = 0; k < 2400 && (p.vx || p.vy) && p.y > BACK; k++) glide(p, STEP, rub);
  return p;
}

// ---------- Messen ----------

const distance = q => Math.hypot(q.x - HOUSE[0], q.y - HOUSE[1]);
const nearest = i =>
  s.stones
    .filter(q => q.i === i && !q.out && (s.state !== 'zielt' || q.nr < s.nr))
    .sort((a, b) => distance(a) - distance(b))[0];

function judge() {
  const [a, b] = [0, 1].map(i => (nearest(i) ? distance(nearest(i)) : Infinity));
  if (Math.abs(a - b) < 0.4 || a === b) return 2;
  return a < b ? 0 : 1;
}

function measure() {
  enter('misst');
  if (s.who < 2) s.points[s.who]++;
  if (s.who === 0) arpeggio([660, 880, 1175], 70, 0.05);
  else beep(300, 0.3, 'triangle', 0.08, 190);
}

// ---------- Nachrichten: Jeder schickt seine eigene Sicht, der andere spiegelt sie ----------

function receive({ s: shot, l, r, o, z }) {
  if (shot) {
    const [nr, vx, vy] = shot.map(Number);
    s.theirs = [nr, -vx, vy];
  }
  if (l && +l[0] === s.nr && s.state === 'zielt') {
    const [, ax, ay, bx, by] = l.map(Number);
    roll([-bx, by], [-ax, ay]);
  }
  if (r && +r[0] === s.nr) {
    const [, who, ...spots] = r.map(Number);
    s.stones.forEach((_, n) => {
      const q = s.stones[n ^ 1];
      if (spots[2 * n] < 0) q.out ||= 0.001;
      else place(q, mirror(spots[2 * n]), spots[2 * n + 1], 0, 0);
    });
    settle(who === 0 || who === 1 ? 1 - who : who);
  }
  if (!o || !hear(z) || +o[0] !== s.nr || s.state !== 'gleitet') return;
  const [, rub, ...list] = o.map(Number);
  s.rub[1] = rub;
  for (let k = 0; k + 4 < list.length; k += 5) {
    const q = s.stones[list[k] ^ 1];
    if (q) place(q, mirror(list[k + 1]), list[k + 2], -list[k + 3], list[k + 4]);
  }
}

// an einen gemeldeten Ort, gezeichnet wird ein weicher Übergang
function place(q, x, y, vx, vy) {
  q.ex = clamp(q.x + q.ex - x, -60, 60);
  q.ey = clamp(q.y + q.ey - y, -60, 60);
  Object.assign(q, { x, y, vx, vy, out: 0 });
}

// ---------- Eingabe ----------

// Vom Ziehen zum Tempo: doppelt so weit gezogen, doppelt so weit gerutscht
function launch([dx, dy]) {
  const len = Math.hypot(dx, dy);
  const a = clamp(Math.atan2(-dx, dy), -0.95, 0.95); // 0 = gerade nach vorne
  const u = Math.min(1, len / PULL);
  return { a, u, v: Math.sqrt(2 * DRAG * u * FAR) };
}

const pulled = () => s.drag && Math.hypot(s.drag.dx, s.drag.dy) > 14;

function release(late = false) {
  if (!pulled()) {
    s.drag = null;
    if (!late) return;
  }
  const pull = s.drag ? [s.drag.dx, s.drag.dy] : [0, 45]; // zu spät: ein lahmer Stoss
  const { a, v } = launch(pull);
  s.mine = [round2(Math.sin(a) * v), round2(-Math.cos(a) * v)];
  s.before = pull;
  s.drag = null;
  send({ s: [s.nr, ...s.mine] });
  beep(420, 0.08, 'triangle', 0.1, 560);
  buzz(15);
}

// Wischen: Schnell hin und her reiben
function sweep(dt) {
  const busy = isMoving(current(0));
  const want = busy ? clamp(s.rubbed / Math.max(dt, 0.004) / RUBBING, 0, 1) : 0;
  s.rub[0] += (want - s.rub[0]) * (1 - Math.exp(-dt / 0.11));
  if (!busy) s.rub[0] = 0;
  if (s.rub[0] > 0.5) s.used = true;
  if (!audio || s.rub[0] < 0.25) return;
  s.swish = (s.swish ?? 0) - dt;
  if (s.swish > 0) return;
  s.swish = 0.13;
  noiseHit(audio.currentTime + 0.003, 2600 + Math.random() * 700, 0.07, 0.09 * s.rub[0], 'bandpass');
}

let finger = null;
let last = [0, 0];

const INPUT = {
  down(x, y, id) {
    if (finger !== null) return;
    finger = id;
    last = [x, y];
    if (s.state !== 'zielt' || s.mine) return;
    const [fx, fy] = toField(x, y);
    s.drag = { x: fx, y: fy, dx: 0, dy: 0 };
  },
  move(x, y, id) {
    if (id !== finger) return;
    s.rubbed += Math.hypot(x - last[0], y - last[1]);
    last = [x, y];
    if (s.state !== 'zielt' || s.mine) return;
    const [fx, fy] = toField(x, y);
    s.drag ||= { x: fx, y: fy, dx: 0, dy: 0 };
    const [dx, dy] = [fx - s.drag.x, fy - s.drag.y];
    const far = Math.max(1, Math.hypot(dx, dy) / PULL);
    // weiter als bis zum Anschlag: Der Anfang kommt mit, so wirkt Nachgeben sofort
    if (far > 1) Object.assign(s.drag, { x: fx - dx / far, y: fy - dy / far });
    Object.assign(s.drag, { dx: dx / far, dy: Math.max(0, dy / far) });
  },
  up(id) {
    if (id !== finger) return;
    finger = null;
    if (s.state === 'zielt' && !s.mine) release();
  },
  // Pfeiltasten zielen und reiben, Leertaste schiebt
  key(e) {
    const go = { ArrowLeft: [4, 0], ArrowRight: [-4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
    if (go && s.state === 'gleitet') s.rubbed += 60;
    if (s.state !== 'zielt' || s.mine) return;
    if (go) {
      const [dx, dy] = s.drag ? [s.drag.dx, s.drag.dy] : [0, 60];
      const [nx, ny] = [dx + go[0], Math.max(0, dy + go[1])];
      const far = Math.max(1, Math.hypot(nx, ny) / PULL);
      s.drag = { x: 0, y: 0, dx: nx / far, dy: ny / far };
    } else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) release();
  },
};

// ---------- Zeichnen ----------

const drawRink = newBackdrop();

function paintRink(c) {
  c.fillStyle = '#d5edfa';
  c.fillRect(0, 0, W, H);
  inField(() => {
    c.fillStyle = linearGradient(c, 0, 40, 0, 600, [
      [0, '#e4f5ff'],
      [1, '#bfe2f6'],
    ]);
    c.fillRect(LEFT, 40, RIGHT - LEFT, 900);
    c.strokeStyle = 'rgba(255,255,255,.95)';
    c.lineWidth = 3;
    c.lineCap = 'round';
    for (const [x, y, l, a] of [
      [60, 452, 66, 0.9],
      [306, 556, 60, 1.2],
      [70, 590, 40, 0.7],
      [322, 420, 38, 1],
      [48, 116, 34, 0.8],
      [330, 330, 26, 0.9],
    ]) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * l, y - Math.sin(a) * l);
      c.stroke();
    }
    c.globalAlpha = 0.88;
    for (const [r, col] of RINGS) {
      c.fillStyle = col;
      circle(c, ...HOUSE, r);
    }
    c.globalAlpha = 1;
    c.strokeStyle = 'rgba(20,33,61,.2)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(HOUSE[0], BACK);
    c.lineTo(HOUSE[0], 900);
    c.moveTo(LEFT, HOUSE[1]);
    c.lineTo(RIGHT, HOUSE[1]);
    c.stroke();
    c.fillStyle = 'rgba(230,57,70,.55)';
    c.fillRect(LEFT, LINE - 3, RIGHT - LEFT, 6);
    // Käsetheken als Bande
    for (const [x, y, w, h] of [
      [LEFT - 400, -400, 400, 1500],
      [RIGHT, -400, 400, 1500],
      [LEFT, -400, RIGHT - LEFT, 440],
    ]) {
      c.fillStyle = '#b9793b';
      c.fillRect(x, y, w, h);
    }
    c.fillStyle = 'rgba(90,50,12,.3)';
    for (let y = -18; y < 900; y += 58) {
      c.fillRect(LEFT - 400, y, 400, 2.5);
      c.fillRect(RIGHT, y, 400, 2.5);
    }
    c.fillStyle = '#e8bd85';
    c.fillRect(LEFT - 6, 34, 6, 900);
    c.fillRect(RIGHT, 34, 6, 900);
    c.fillRect(LEFT - 6, 34, RIGHT - LEFT + 12, 6);
    c.fillStyle = 'rgba(20,50,90,.14)';
    c.fillRect(LEFT, 40, RIGHT - LEFT, 7);
    c.fillRect(LEFT, 40, 5, 900);
  }, c);
}

const RIND = [
  ['#1f9d55', '#0d5c30'],
  ['#e63946', '#8d1424'],
];

// Käselaib von oben, um 0/0. Das Gesicht steht immer aufrecht, die Löcher drehen sich
function paintWheel(c, r, i, turn) {
  c.fillStyle = 'rgba(20,50,90,.22)';
  ellipse(c, r * 0.1, r * 0.42, r * 1.02, r * 0.86);
  c.fill();
  c.fillStyle = '#9a6100';
  circle(c, 0, r * 0.22, r * 1.03);
  c.fillStyle = '#eeb02a';
  circle(c, 0, r * 0.2, r * 0.97);
  c.fillStyle = '#9a6100';
  circle(c, 0, 0, r * 1.03);
  c.fillStyle = radialGradient(c, -r * 0.3, -r * 0.4, r * 0.1, r * 1.1, [
    [0, '#fff0a8'],
    [1, '#ffd34d'],
  ]);
  circle(c, 0, 0, r * 0.96);
  c.fillStyle = '#dca01f';
  for (const [a, d, q] of [
    [3.6, 0.72, 0.15],
    [0.5, 0.74, 0.17],
    [2.3, 0.75, 0.12],
    [5.4, 0.77, 0.12],
    [1.5, 0.78, 0.09],
  ]) {
    ellipse(c, Math.cos(a + turn) * d * r, Math.sin(a + turn) * d * r, q * r, q * r * 0.85);
    c.fill();
  }
  c.fillStyle = RIND[i][1];
  circle(c, 0, 0, r * 0.56);
  c.fillStyle = RIND[i][0];
  circle(c, 0, 0, r * 0.49);
  c.drawImage(iconOf(i), -r * 0.52, -r * 0.52, r * 1.04, r * 1.04);
}

function drawStones() {
  for (const q of s.stones) {
    if (q.path.length < 2) continue;
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = q.r * 1.7;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(...q.path[0]);
    for (const p of q.path) ctx.lineTo(...p);
    ctx.stroke();
  }
  const best = s.state === 'zielt' || s.state === 'steht' ? leader() : null;
  for (const q of [...s.stones].sort((a, b) => a.y - b.y)) {
    const gone = q.out / 0.5;
    if (gone >= 1) continue;
    const [x, y] = [q.x + q.ex, q.y + q.ey];
    if (best === q) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 4;
      ctx.globalAlpha = REDUCED_MOTION ? 0.9 : 0.65 + 0.35 * Math.sin(battle.t * 6);
      ctx.beginPath();
      ctx.arc(x, y + 2, q.r + 7, 0, 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1 - gone;
    upright(x, y - (q.y < BACK ? gone * 16 : 0), c => paintWheel(c, q.r * (1 - gone * 0.3), q.i, q.turn));
    ctx.globalAlpha = 1;
  }
}

function leader() {
  const [a, b] = [nearest(0), nearest(1)];
  return !a || !b ? a || b : distance(a) < distance(b) ? a : b;
}

// Die Figur läuft neben ihrem Laib her, sonst wartet sie am Start
function followStone(i, dt) {
  const q = current(i);
  const side = i ? 1 : -1;
  const busy = s.state === 'gleitet' && !q.out;
  const home = [(i ? mirror(LAUNCH[0]) : LAUNCH[0]) + side * 6, WAIT_Y + q.r - SIZE];
  const to = busy ? [q.x + side * (q.r + 25), q.y + 20] : home;
  const near = 1 - Math.exp(-(busy ? 9 : 5) * dt);
  s.men[i][0] += (clamp(to[0], LEFT + 8, RIGHT - 8) - s.men[i][0]) * near;
  s.men[i][1] += (to[1] - s.men[i][1]) * near;
}

// Mopp von oben: Kopf bei x/y, der Stiel reicht bis zur Figur
function drawMop(x, y, [fx, fy]) {
  const len = Math.hypot(fx - x, fy - y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(x - fx, fy - y));
  ctx.lineCap = 'round';
  for (const [w, col] of [
    [8, '#7a4a22'],
    [5, '#d9a566'],
  ]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();
  }
  ctx.lineWidth = 5.5;
  for (let k = 0; k < 7; k++) {
    ctx.strokeStyle = k % 2 ? '#ffffff' : '#a9cdf0';
    ctx.beginPath();
    ctx.moveTo(-16 + k * 5.4, -1);
    ctx.lineTo(-21 + k * 7, -16 - (k % 3) * 2);
    ctx.stroke();
  }
  ctx.fillStyle = RED;
  roundRect(ctx, -20, -5, 40, 10, 4);
  ctx.fill();
  ctx.restore();
}

function drawMen() {
  for (const i of [1, 0]) {
    const q = current(i);
    const [x, y] = s.men[i];
    const busy = s.state === 'gleitet' && isMoving(q);
    const rub = busy ? s.rub[i] : 0;
    const wave = REDUCED_MOTION ? 0 : Math.sin(battle.t * 24) * 13 * rub;
    if (busy) {
      const v = Math.hypot(q.vx, q.vy) || 1;
      const [hx, hy] = [q.x + q.ex + (q.vx / v) * (q.r + 15), q.y + q.ey + (q.vy / v) * (q.r + 15)];
      drawMop(hx + wave, hy, [x, y]);
      if (rub > 0.3) {
        ctx.strokeStyle = 'rgba(47,134,234,.85)';
        ctx.lineWidth = 3;
        for (const w of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(hx + w * 20, hy, 13, w > 0 ? -0.7 : Math.PI - 0.7, w > 0 ? 0.7 : Math.PI + 0.7);
          ctx.stroke();
        }
      }
    }
    const won = s.state === 'misst' && s.who === i && s.t > 1.2;
    const hop = REDUCED_MOTION
      ? 0
      : won
        ? Math.abs(Math.sin(s.t * 9)) * 10
        : busy
          ? Math.abs(Math.sin(battle.t * 11)) * 3
          : 0;
    const lean = s.drag && !i ? clamp(s.drag.dy / 300, 0, 0.3) : 0;
    upright(x, y, () => {
      ctx.fillStyle = 'rgba(20,50,90,.2)';
      ellipse(ctx, 0, 20, 18, 5);
      ctx.fill();
      drawFigure(i, 0, -2 - hop, 21, {
        turn: (i ? 1 : -1) * lean + wave * 0.01,
        sy: 1 - lean * 0.5,
        sad: s.state === 'misst' && s.t > 1.2 && s.who === 1 - i,
      });
      if (rub > 0.5) drawDrop(ctx, i ? 22 : -22, -22, 5);
    });
  }
}

const mix = (a, b, u) => a.map((v, k) => Math.round(v + (b[k] - v) * u));

// Pfeil: Richtung und Kraft
function drawArrow(q, pull, ghost) {
  const { a, u } = launch(pull);
  const len = q.r + 12 + u * 118;
  const col =
    u < 0.6 ? mix([31, 157, 85], [255, 176, 32], u / 0.6) : mix([255, 176, 32], [230, 57, 70], (u - 0.6) / 0.4);
  ctx.save();
  ctx.translate(q.x, q.y);
  ctx.rotate(a);
  poly(ctx, [
    [-7, -q.r - 4],
    [-9, -len + 20],
    [-20, -len + 20],
    [0, -len - 2],
    [20, -len + 20],
    [9, -len + 20],
    [7, -q.r - 4],
  ]);
  ctx.lineJoin = 'round';
  if (ghost) {
    ctx.strokeStyle = 'rgba(20,33,61,.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = `rgb(${col})`;
    ctx.fill();
    ctx.fillStyle = 'rgba(20,33,61,.28)';
    for (let k = 1; k < 5; k++) circle(ctx, 0, -len - 4 - k * 15, 3.2 - k * 0.4);
  }
  ctx.restore();
}

function drawAim() {
  const q = current(0);
  if (s.before && !s.mine) drawArrow(q, s.before, true); // so war es beim letzten Mal
  if (pulled()) drawArrow(q, [s.drag.dx, s.drag.dy]);
}

// Vor dem ersten Stoss zeigt eine Hand, wie es geht
function drawHand() {
  if (s.nr || s.mine || s.drag || s.t < 0.8) return;
  const u = REDUCED_MOTION ? 0.7 : clamp(((s.t - 0.8) % 2) / 1.1, 0, 1);
  const q = current(0);
  const [x, y] = [q.x + 4, q.y + 8 + u * 64];
  ctx.strokeStyle = 'rgba(20,33,61,.35)';
  ctx.lineWidth = 5;
  ctx.setLineDash([2, 11]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(q.x, q.y);
  ctx.lineTo(q.x, y);
  ctx.stroke();
  ctx.setLineDash([]);
  upright(x, y, () => drawFinger(ctx, 0, 0, 38));
}

function drawTape() {
  const u = clamp(s.t / 0.8, 0, 1);
  for (const i of [1, 0]) {
    const q = nearest(i);
    if (!q) continue;
    const [x, y] = [HOUSE[0] + (q.x - HOUSE[0]) * u, HOUSE[1] + (q.y - HOUSE[1]) * u];
    for (const [w, col] of [
      [8, NAVY],
      [4, i ? '#ff8d95' : '#7be3a4'],
    ]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(...HOUSE);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    if (u === 1) {
      upright(q.x, q.y, () => drawNameTag(ctx, `${Math.max(1, Math.round(distance(q)))} cm`, 0, -q.r - 13, 15));
    }
  }
  ctx.fillStyle = NAVY;
  circle(ctx, ...HOUSE, 6);
}

function drawTags() {
  for (const i of [0, 1]) {
    const [x, y] = s.men[i];
    if (s.state === 'gleitet') continue;
    const ready = s.state === 'zielt' && (i ? foeReady() : !!s.mine);
    upright(x, y, () => drawNameTag(ctx, ready ? 'Bereit!' : nameOf(i), 0, 33, 12.5));
  }
}

function draw() {
  drawRink('', paintRink);
  inField(() => {
    if (s.state === 'gleitet') {
      for (const i of [0, 1]) {
        const q = current(i);
        const v = Math.hypot(q.vx, q.vy);
        if (v > 90 && !q.hit) drawSpeedLines(ctx, q.x, q.y + q.r + 6, 26, 3, 'rgba(255,255,255,.9)', 12, Math.PI / 2);
      }
    }
    drawStones();
    if (s.state === 'misst') drawTape();
    drawMen();
    if (battle.phase === 'spiel' || battle.phase === 'los') drawTags();
    if (s.state === 'zielt' && battle.phase === 'spiel') {
      drawAim();
      drawHand();
    }
  });
  const lead = battle.phase === 'spiel' && (s.state === 'zielt' || s.state === 'steht') ? leader() : null;
  const waits = s.state === 'zielt' && s.mine && !foeReady();
  drawHud(s.points, GOAL, lead && !waits && !isWide() ? '' : hint());
  if (lead && (!waits || isWide())) drawLead(lead);
  drawNews();
}

// Wer liegt vorne? Hochkant oben, wo sonst der Hinweis steht, quer über dem Ziel
function drawLead({ i }) {
  const [x, y] = isWide() ? toScreen(338, 330) : [W / 2, TOP + 58];
  const txt = i ? `${nameOf(1)} liegt vorne` : 'Dein Käse liegt vorne';
  const more = !isWide() && s.state === 'zielt' && isLast() ? 'Letzter Laib! ' : '';
  drawPill(more + txt, y, { x, size: isWide() ? 13 : 15, bg: i ? 'rgba(230,57,70,.95)' : 'rgba(31,157,85,.97)' });
}

function drawNews() {
  if (s.state === 'misst' && s.t > 1.2) {
    const txt = ['Punkt für dich!', `Punkt für ${nameOf(1)}!`, 'Kein Punkt! Nochmals'][s.who];
    const [x, y] = toScreen(195, isWide() ? 400 : 362);
    drawRibbon(txt, y, [GREEN, RED, '#69738a'][s.who], { x, size: 28 * Math.max(fieldView().k, 0.8), age: s.t - 1.2 });
  }
  if (battle.phase === 'spiel' && s.state === 'zielt' && !s.mine && s.t > AIM - 5) {
    const [x, y] = toScreen(195, isWide() ? 440 : 420);
    drawTimeBar(x, y, 130, (AIM - s.t) / 5, { h: 8, bg: 'rgba(20,33,61,.25)' });
  }
}

function hint() {
  if (battle.phase !== 'spiel') return '';
  if (s.state === 'zielt') {
    if (s.mine) return foeReady() ? '' : `Warte auf ${nameOf(1)} ...`;
    if (!s.nr) return 'Zurückziehen und loslassen';
    if (isLast()) return battle.rule === 'riese' ? 'Jetzt kommt der Riesenlaib!' : 'Letzter Laib!';
    return '';
  }
  return s.state === 'gleitet' && !s.used && s.t > 0.3 ? 'Schnell reiben = rutscht weiter!' : '';
}

export const curling = {
  name: 'Käse-Curling',
  goal: 'Wer bringt den Käse näher zur Mitte?',
  how: [
    'Zurückziehen und loslassen',
    'Dann schnell reiben: So rutscht dein Käse weiter',
    'Nach drei Laiben wird gemessen',
  ],
  rules: {
    nass: { n: 'Nasses Eis', t: 'Alles rutscht viel weiter' },
    kurve: { n: 'Emmentaler', t: 'Die Laibe drehen sich und fahren eine Kurve' },
    riese: { n: 'Riesenlaib', t: 'Der letzte Laib ist riesig und räumt alles weg' },
  },
  icon(c) {
    c.save();
    c.translate(-3, -3);
    c.scale(0.235, 0.235);
    for (const [r, col] of RINGS) {
      c.fillStyle = col;
      circle(c, 0, 0, r);
    }
    c.restore();
    c.save();
    c.translate(10, 9);
    c.fillStyle = '#9a6100';
    circle(c, 0, 4, 17.6);
    c.fillStyle = '#eeb02a';
    circle(c, 0, 3.6, 16.4);
    c.fillStyle = '#9a6100';
    circle(c, 0, 0, 17.6);
    c.fillStyle = '#ffd34d';
    circle(c, 0, 0, 16);
    c.fillStyle = '#dca01f';
    for (const [x, y, r] of [
      [-6, -5, 3.6],
      [6, -7, 2.4],
      [6, 4, 4.2],
      [-5, 7, 2.8],
    ]) {
      circle(c, x, y, r);
    }
    c.restore();
  },
  plan: () => ({}),
  start,
  update,
  draw,
  receive,
  ...INPUT,
  waiting: () =>
    s.state === 'zielt' ? !!s.mine && s.t > AIM + 2.5 : s.state === 'gleitet' && s.t > 2.5 && silence() > 2.5,
  peek: () => ({ s, HOUSE, LAUNCH, PULL, current, distance, nearest, launch, foresee }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'kuehl',
  musicLevel: () => (s.state === 'gleitet' ? 6 : 3),
};
