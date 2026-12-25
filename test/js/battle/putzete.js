// BeddlBattle: Putzete. Beide fahren mit der Putzmaschine über den dreckigen Boden, jede Spur färbt ihn in der eigenen Farbe.
// Wer am Schluss mehr Boden sauber hat, gewinnt. Übermalen ist erlaubt, und ab und zu steht ein Kessel mit einer Riesenbürste da.
// Beide Handys rechnen mit. Am Schluss schickt der Gastgeber seinen ganzen Boden, damit beide dasselbe zählen.
import { REDUCED_MOTION } from '../kern/dom.js';
import { clamp, hash, pickSome } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { burst } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit, whistle } from '../ton/ton.js';
import { circle, drawSignText, ellipse, linearGradient, poly, roundRect, drawText } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { SEAT } from '../zeichnen/wagenseite.js';
import { FIELD, STICK, drawStick, fieldView, inField, newBackdrop, openField, resetLink, silence } from './arena.js';
import { GREEN, NAVY, RED, TOP, charOf, drawNameTag, drawRibbon, iconOf, isWide, lookOf, nameOf } from './bild.js';
import { R, banging, drawCrash, newPair } from './karren.js';
import { paintShelf, paintTiles } from './laden.js';
import { drawStar } from './requisiten.js';
import { clock, decide, gameTime, isHost, round2, send } from './runde.js';

const TIME = 35; // s
const BRUSH = 25; // so breit putzt man, Mitte bis Rand
const WIDE = 41; // mit der Riesenbürste
const BOOST = 5; // s, so lange hält sie
const COUNT = 1.7; // s, so lange wird am Schluss gezählt
const GRIP = { push: 440, drag: 2.3 };
const SOAP = { push: 330, drag: 1.05 };

// Feld aus Kästchen: 0 = dreckig, 1 = Gastgeber, 2 = Gast
const CELL = 10;
const FLOOR = [0, 80, FIELD.w, 600];
const COLS = (FLOOR[2] - FLOOR[0]) / CELL;
const ROWS = Math.ceil((FLOOR[3] - FLOOR[1]) / CELL);
const SHELVES = [
  [62, 212, 110, 62],
  [218, 382, 110, 62],
];
const ROOM = [R + 1, FLOOR[1] + 25, FIELD.w - R - 1, FLOOR[3] - 24];
const middle = n => [FLOOR[0] + ((n % COLS) + 0.5) * CELL, FLOOR[1] + (Math.floor(n / COLS) + 0.5) * CELL];
const inBox = ([x, y, w, h], px, py) => px > x && px < x + w && py > y && py < y + h;
const OPEN = Array.from({ length: COLS * ROWS }, (_, n) => !SHELVES.some(b => inBox(b, ...middle(n))));
const TOTAL = OPEN.filter(Boolean).length;

// Plätze für die Kessel, für beide etwa gleich weit weg
const SPOTS = [
  [195, 328],
  [330, 300],
  [60, 356],
  [195, 160],
  [195, 506],
];

// eigene Farbe ist immer Orange: Boden hell und dunkel, Maschine hell, dunkel und Rand, Balken
const PAINT = [
  { tiles: ['#ffb765', '#ffa544'], cart: ['#ffb04d', '#ee7a0a', '#9c4a00'], bar: '#ff9a2e' },
  { tiles: ['#79bcff', '#57a8f8'], cart: ['#6db5ff', '#1f6fd1', '#0f3f80'], bar: '#2f86ea' },
];

let s = null;

// Farbe eines Kästchens aus meiner Sicht: 0 = ich, 1 = das Gegenüber
const sideOf = v => ((v === 1) === isHost() ? 0 : 1);
const valueOf = i => ((i === 0) === isHost() ? 1 : 2);

// ---------- Ablauf ----------

function plan() {
  const spots = pickSome(SPOTS);
  return {
    first: +(Math.random() < 0.5),
    // Zeit und Ort der Kessel
    pots: [7, 15, 23].map((t, k) => [round2(t + Math.random() * 3), ...spots[k]]),
  };
}

function start() {
  const low = isHost() ? battle.plan.first : 1 - battle.plan.first;
  const spots = [
    [54, 520, 1],
    [336, 156, -1],
  ];
  s = {
    state: 'putzt', // putzt, wartet (auf die Zählung), zaehlt
    cells: new Uint8Array(COLS * ROWS),
    n: [0, 0], // geputzte Kästchen: ich, das Gegenüber
    boost: [0, 0],
    pots: battle.plan.pots.map(([t, x, y]) => ({ t, x, y, by: -1, at: 0 })),
    last: [null, null], // dort war die Bürste zuletzt
    foam: [0, 0],
    bits: [], // Bläschen, die gerade platzen
    t: 0,
    beeps: 0,
    layer: null,
    pair: newPair(low ? spots : [...spots].reverse(), {
      ...(battle.rule === 'seife' ? SOAP : GRIP),
      boxes: SHELVES,
      room: ROOM,
    }),
  };
  openField(FLOOR[0], 600);
  resetLink();
}

const left = () => TIME - gameTime();
const brushOf = i => (battle.rule === 'riesig' || s.boost[i] > 0 ? WIDE : BRUSH);

function update(dt) {
  const playing = battle.phase === 'spiel' && s.state === 'putzt';
  if (battle.phase === 'spiel' && s.state === 'zaehlt') {
    s.t += dt;
    if (s.t > COUNT + 0.5 && isHost()) finish();
  }
  s.pair.update(dt, playing);
  for (const b of s.bits) b.age += dt;
  s.bits = s.bits.filter(b => b.age < 0.5);
  if (!playing) return;
  for (const i of [0, 1]) {
    s.boost[i] = Math.max(0, s.boost[i] - dt);
    clean(i);
  }
  takePots();
  const rest = Math.ceil(left());
  if (rest <= 5 && rest !== s.beeps && rest > 0) {
    s.beeps = rest;
    beep(880, 0.08, 'square', 0.05);
  }
  if (left() <= 0) {
    s.state = 'wartet';
    whistle();
    if (isHost()) {
      send({ f: packFloor() });
      countUp();
    }
  }
}

// ---------- Putzen ----------

// Spur vom letzten Ort bis hierher: Kästchen zählen und den Boden malen
function clean(i) {
  const c = s.pair.carts[i];
  const to = [c.x + c.ex, c.y + c.ey];
  const from = s.last[i] || to;
  s.last[i] = to;
  const r = brushOf(i);
  const me = valueOf(i);
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const len = dx * dx + dy * dy;
  const lo = [Math.min(from[0], to[0]) - r, Math.min(from[1], to[1]) - r];
  const hi = [Math.max(from[0], to[0]) + r, Math.max(from[1], to[1]) + r];
  const q0 = Math.max(0, Math.floor((lo[0] - FLOOR[0]) / CELL));
  const q1 = Math.min(COLS - 1, Math.floor((hi[0] - FLOOR[0]) / CELL));
  const r0 = Math.max(0, Math.floor((lo[1] - FLOOR[1]) / CELL));
  const r1 = Math.min(ROWS - 1, Math.floor((hi[1] - FLOOR[1]) / CELL));
  for (let row = r0; row <= r1; row++) {
    for (let q = q0; q <= q1; q++) {
      const n = row * COLS + q;
      if (!OPEN[n] || s.cells[n] === me) continue;
      const [x, y] = middle(n);
      const u = len ? clamp(((x - from[0]) * dx + (y - from[1]) * dy) / len, 0, 1) : 0;
      if (Math.hypot(x - from[0] - dx * u, y - from[1] - dy * u) > r) continue;
      if (s.cells[n]) s.n[1 - i]--;
      s.cells[n] = me;
      s.n[i]++;
    }
  }
  paintTrail(i, from, to, r);
}

const cellAt = (x, y) => {
  const [q, row] = [Math.floor((x - FLOOR[0]) / CELL), Math.floor((y - FLOOR[1]) / CELL)];
  return q < 0 || q >= COLS || row < 0 || row >= ROWS ? -1 : s.cells[row * COLS + q];
};

// Kessel mit der Riesenbürste: Wer zuerst dort ist, hat sie. Stimmt das nicht mit dem anderen Handy überein, gilt die frühere Zeit
function takePots() {
  const t = gameTime();
  s.pots.forEach((p, k) => {
    if (t < p.t || p.by >= 0) return;
    const c = s.pair.carts[0];
    if (Math.hypot(c.x - p.x, c.y - p.y) > 40) return;
    p.at = clock();
    send({ e: [k, round2(p.at)] });
    grab(p, 0);
  });
}

function grab(p, i) {
  p.by = i;
  s.boost[i] = BOOST;
  const { k, x, y } = fieldView();
  burst(x + p.x * k, y + p.y * k, ['#ffffff', '#bfe3ff', PAINT[i].bar], 14);
  if (i) beep(320, 0.25, 'triangle', 0.07, 200);
  else arpeggio([659, 880, 1175, 1568], 55, 0.06);
}

// ---------- Zählen ----------

// Vier Kästchen in einem Zeichen, damit der ganze Boden in eine Nachricht passt
function packFloor() {
  let txt = '';
  for (let n = 0; n < s.cells.length; n += 4) {
    let v = 0;
    for (let k = 3; k >= 0; k--) v = v * 3 + (s.cells[n + k] || 0);
    txt += String.fromCharCode(35 + v);
  }
  return txt;
}

function unpackFloor(txt) {
  s.n = [0, 0];
  for (let n = 0; n < s.cells.length; n++) {
    const v = Math.max(0, txt.charCodeAt(n >> 2) - 35 || 0);
    s.cells[n] = OPEN[n] ? Math.floor(v / 3 ** (n % 4)) % 3 : 0;
    if (s.cells[n]) s.n[sideOf(s.cells[n])]++;
  }
  s.layer = null; // neu malen
}

function countUp() {
  s.state = 'zaehlt';
  s.t = 0;
}

const share = i => (100 * s.n[i]) / TOTAL;

function finish() {
  const [a, b] = s.n;
  decide(a === b ? Math.random() < 0.5 : a > b, { n: a }, { n: b });
}

function receive(d) {
  if (d.f) {
    if (s.state === 'zaehlt') return;
    unpackFloor(String(d.f));
    countUp();
  } else if (d.e) {
    const p = s.pots[d.e[0]];
    if (!p || p.by === 1) return;
    if (p.by === 0) {
      if (p.at < +d.e[1] || (p.at === +d.e[1] && isHost())) return;
      s.boost[0] = 0;
    }
    grab(p, 1);
  } else s.pair.receive(d);
}

// ---------- Boden malen ----------

// Der ganze Boden liegt als Bild bereit. Darauf wird bei jeder Fahrt nur ein kleines Stück gemalt, das geht schnell
function newLayer() {
  const key = [W, H, dpr].join();
  const picture = paint => {
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    paint(c);
    return c;
  };
  const c = picture(paintDirt);
  const clean = PAINT.map(p => c.createPattern(picture(q => paintClean(q, p.tiles)).canvas, 'no-repeat'));
  s.layer = { key, c, clean };
  // nach dem Drehen des Handys oder beim Zählen: alles, was schon sauber ist
  c.setTransform(1, 0, 0, 1, 0, 0);
  const { k, x, y } = fieldView();
  c.beginPath();
  c.rect(
    (x + FLOOR[0] * k) * dpr,
    (y + FLOOR[1] * k) * dpr,
    (FLOOR[2] - FLOOR[0]) * k * dpr,
    (FLOOR[3] - FLOOR[1]) * k * dpr,
  );
  c.clip();
  for (const i of [1, 0]) {
    c.fillStyle = clean[i];
    c.beginPath();
    s.cells.forEach((v, n) => {
      if (!v || sideOf(v) !== i) return;
      const [mx, my] = middle(n).map((p, q) => (p * k + [x, y][q]) * dpr);
      c.moveTo(mx + 8 * k * dpr, my);
      c.arc(mx, my, 8 * k * dpr, 0, 7);
    });
    c.fill();
  }
}

const wholeFloor = () => {
  const { k, x, y } = fieldView();
  return [-x / k - 50, -y / k - 50, FIELD.w + x / k + 50, FIELD.h + y / k + 60];
};

function paintDirt(c) {
  inField(() => {
    paintTiles(c, wholeFloor(), '#cbbb9c', '#bba987', 'rgba(110,88,50,.35)');
    const some = (k, n) => (hash(k, 31) >>> 3) % n;
    for (let k = 0; k < 46; k++) {
      c.fillStyle = `rgba(96,66,28,${0.1 + (some(k, 12) + 1) / 100})`;
      ellipse(c, some(k + 5, 400), 40 + some(k + 50, 560), 10 + some(k + 9, 24), 6 + some(k + 19, 12), some(k, 3));
      c.fill();
    }
    // Fussabdrücke
    c.fillStyle = 'rgba(82,54,20,.42)';
    for (const [x0, y0, dx, dy] of [
      [296, 176, 13, 21],
      [38, 330, 12, 23],
      [220, 560, 17, -16],
    ]) {
      for (let k = 0; k < 6; k++) {
        ellipse(c, x0 + k * dx + (k % 2 ? 11 : 0), y0 + k * dy, 5, 8.5, -0.5);
        c.fill();
      }
    }
    // neben dem Spielfeld muss niemand putzen
    const [x0, y0, x1, y1] = wholeFloor();
    c.fillStyle = 'rgba(38,28,10,.5)';
    c.beginPath();
    c.rect(x0, y0, x1 - x0, y1 - y0);
    c.rect(FLOOR[0], FLOOR[1], FLOOR[2] - FLOOR[0], FLOOR[3] - FLOOR[1]);
    c.fill('evenodd');
  }, c);
}

function paintClean(c, [light, dark]) {
  inField(() => {
    paintTiles(c, wholeFloor(), light, dark, 'rgba(255,255,255,.75)');
    // Glanz
    c.fillStyle = 'rgba(255,255,255,.26)';
    for (let q = -8; q < 14; q++) {
      const x = q * 74;
      for (const [a, b] of [
        [0, 15],
        [21, 26],
      ]) {
        poly(c, [
          [x + a, 640],
          [x + b, 640],
          [x + b + 350, 0],
          [x + a + 350, 0],
        ]);
        c.fill();
      }
    }
  }, c);
}

function paintTrail(i, from, to, r) {
  if (!s.layer) return;
  const { c, clean } = s.layer;
  const { k, x, y } = fieldView();
  const px = ([a, b]) => [(a * k + x) * dpr, (b * k + y) * dpr];
  c.strokeStyle = clean[i];
  c.lineWidth = 2 * r * k * dpr;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(...px(from));
  c.lineTo(...px([to[0] + 0.01, to[1]]));
  c.stroke();
  // Schaum am Rand der Spur, aber nur, wo daneben noch nicht die eigene Farbe ist
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const d = Math.hypot(dx, dy);
  s.foam[i] += d;
  if (s.foam[i] < 7 || !d) return;
  s.foam[i] = 0;
  for (const q of [-1, 1]) {
    const [nx, ny] = [(-dy / d) * q, (dx / d) * q];
    const out = cellAt(to[0] + nx * (r + 7), to[1] + ny * (r + 7));
    if (out < 0 || out === valueOf(i)) continue;
    const size = 3 + Math.random() * 5;
    const [fx, fy] = px([to[0] + nx * r + Math.random() * 4 - 2, to[1] + ny * r + Math.random() * 4 - 2]);
    c.fillStyle = '#ffffff';
    circle(c, fx, fy, size * k * dpr);
    c.strokeStyle = 'rgba(110,140,180,.5)';
    c.lineWidth = k * dpr;
    c.beginPath();
    c.arc(fx, fy, size * k * dpr, 0, 7);
    c.stroke();
  }
}

// ---------- Zeichnen ----------

const drawShelves = newBackdrop();

// Putzmaschine von der Seite mit Figur, (x, y) = Boden
function drawMachine(i) {
  const c = s.pair.carts[i];
  const [x, y] = [c.x + c.ex, c.y + c.ey + 12];
  const [light, col, edge] = PAINT[i].cart;
  const size = 25;
  const fast = Math.hypot(c.vx, c.vy);
  const wide = brushOf(i) > BRUSH;
  const shake = c.stun > 0 && !REDUCED_MOTION ? Math.sin(c.stun * 34) * 0.14 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(c.dir * size, size);
  ctx.rotate(shake);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(20,33,61,.25)';
  ellipse(ctx, 0.1, 0.05, 1.45, 0.2);
  ctx.fill();
  ctx.fillStyle = '#39445a';
  roundRect(ctx, -1.12, -1.75, 0.24, 1, 0.1);
  ctx.fill();
  ctx.save();
  ctx.translate(-0.3, -1.72 - (SEAT[charOf(i)] || 0));
  ctx.rotate(clamp(-c.vx * c.dir * 0.0012, -0.25, 0.25));
  ctx.scale(c.dir * 0.76, 0.76);
  drawChar(ctx, charOf(i), c.stun > 0.12 || (s.state === 'zaehlt' && s.t > COUNT && s.n[i] < s.n[1 - i]), lookOf(i));
  ctx.restore();
  // Lenkrad
  ctx.strokeStyle = '#39445a';
  ctx.lineWidth = 0.12;
  ctx.beginPath();
  ctx.moveTo(0.95, -0.8);
  ctx.lineTo(0.62, -1.42);
  ctx.moveTo(0.42, -1.32);
  ctx.lineTo(0.82, -1.54);
  ctx.stroke();
  // Kasten
  ctx.fillStyle = linearGradient(ctx, 0, -1.02, 0, -0.18, [
    [0, light],
    [1, col],
  ]);
  poly(ctx, [
    [-1.2, -0.98],
    [0.75, -0.98],
    [1.12, -0.62],
    [1.12, -0.2],
    [-1.2, -0.2],
  ]);
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.07;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  roundRect(ctx, -0.92, -0.78, 0.98, 0.4, 0.1);
  ctx.fill();
  ctx.save();
  ctx.translate(-0.43, -0.575);
  ctx.scale(c.dir, 1);
  drawSignText(ctx, 'PUTZ', 0, 0, 0.22, 0.8, edge);
  ctx.restore();
  ctx.fillStyle = '#fff3b0';
  circle(ctx, 0.95, -0.52, 0.11);
  for (const wx of [-0.75, 0.35]) {
    ctx.fillStyle = '#23262d';
    circle(ctx, wx, -0.14, 0.23);
    ctx.fillStyle = '#c3cad6';
    circle(ctx, wx + Math.cos(c.roll) * 0.05, -0.14 + Math.sin(c.roll) * 0.05, 0.09);
  }
  drawBrush(wide, col, fast);
  ctx.restore();
}

// Bürste vorne, mit Schaum. In Einheiten der Maschine
function drawBrush(wide, col, fast) {
  const w = wide ? 1.25 : 0.72;
  ctx.fillStyle = '#39445a';
  roundRect(ctx, 1.02, -0.36, w - 0.06, 0.16, 0.07);
  ctx.fill();
  ctx.fillStyle = col;
  roundRect(ctx, 1, -0.23, w, 0.2, 0.06);
  ctx.fill();
  const n = wide ? 15 : 9;
  const turn = REDUCED_MOTION ? 0 : Math.floor(battle.t * (4 + fast / 20));
  ctx.strokeStyle = 'rgba(120,150,190,.6)';
  ctx.lineWidth = 0.03;
  for (let k = 0; k < n; k++) {
    const h = hash(k + turn, 5) >>> 4;
    ctx.fillStyle = k % 2 ? '#ffffff' : '#eaf6ff';
    ctx.beginPath();
    ctx.arc(1 + (k * w) / (n - 1), 0.02 - (h % 13) * 0.011, 0.09 + ((h >> 5) % 8) * 0.01, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
}

// Kessel mit Schaum
function drawPot({ x, y }, age) {
  const pop = REDUCED_MOTION ? 1 : Math.min(1, age / 0.25);
  ctx.save();
  ctx.translate(x, y + 8);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  drawStar(
    ctx,
    0,
    -14,
    40 + (REDUCED_MOTION ? 0 : 4 * Math.sin(battle.t * 7)),
    12,
    'rgba(255,255,255,.6)',
    0.7,
    battle.t,
  );
  ctx.fillStyle = 'rgba(20,33,61,.25)';
  ellipse(ctx, 0, 12, 24, 6);
  ctx.fill();
  ctx.strokeStyle = '#5b6475';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -16, 20, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = linearGradient(ctx, -20, 0, 20, 0, [
    [0, '#ff7ec0'],
    [0.5, '#ff9ad0'],
    [1, '#d63e8b'],
  ]);
  poly(ctx, [
    [-20, -18],
    [20, -18],
    [15, 12],
    [-15, 12],
  ]);
  ctx.fill();
  ctx.strokeStyle = '#8d1450';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawSignText(ctx, 'XXL', 0, -3, 9, 30, '#ffffff');
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(120,150,190,.6)';
  ctx.lineWidth = 1;
  for (const [dx, dy, r] of [
    [-12, -21, 7],
    [-2, -25, 9],
    [10, -22, 8],
    [17, -18, 5],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Balken: links meine Farbe, rechts die andere, dazwischen der Dreck
function drawShares() {
  const wide = isWide();
  const room = wide ? 2 * (fieldView().x / 2) - 20 : Math.min(W - 40, 350);
  const x = wide ? fieldView().x / 2 : W / 2;
  const y = TOP + (wide ? 30 : 19);
  const u = s.state === 'zaehlt' ? clamp(s.t / COUNT, 0, 1) : 1;
  const show = i => share(i) * (REDUCED_MOTION ? 1 : 1 - (1 - u) ** 2);
  const w = room - 34;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, x - w / 2 - 4, y - 16, w + 8, 32, 16);
  ctx.fill();
  ctx.save();
  roundRect(ctx, x - w / 2, y - 12, w, 24, 12);
  ctx.clip();
  ctx.fillStyle = '#c9b896';
  ctx.fillRect(x - w / 2, y - 12, w, 24);
  ctx.fillStyle = PAINT[0].bar;
  ctx.fillRect(x - w / 2, y - 12, (w * show(0)) / 100, 24);
  ctx.fillStyle = PAINT[1].bar;
  ctx.fillRect(x + w / 2 - (w * show(1)) / 100, y - 12, (w * show(1)) / 100, 24);
  ctx.restore();
  const size = wide ? 14 : 17;
  drawText(`${Math.round(show(0))} %`, x - w / 2 + 44, y + 1, size, '#ffffff', '#8a4300');
  drawText(`${Math.round(show(1))} %`, x + w / 2 - 44, y + 1, size, '#ffffff', '#0f3f80');
  ctx.drawImage(iconOf(0), x - w / 2 - 22, y - 21, 42, 42);
  ctx.drawImage(iconOf(1), x + w / 2 - 20, y - 21, 42, 42);
  // in der Mitte die restliche Zeit, quer darunter
  if (s.state === 'zaehlt') return;
  const at = wide ? y + 46 : y;
  const rest = Math.max(0, Math.ceil(battle.phase === 'spiel' ? left() : TIME));
  const beat = rest <= 5 && !REDUCED_MOTION ? 3 * (1 - (left() % 1)) ** 2 : 0;
  ctx.fillStyle = '#ffffff';
  circle(ctx, x, at, 23 + beat);
  ctx.fillStyle = rest <= 5 ? RED : NAVY;
  circle(ctx, x, at, 20 + beat);
  drawText(String(rest), x, at + 1, 20, '#ffffff');
}

function draw() {
  if (s.layer?.key !== [W, H, dpr].join()) newLayer();
  ctx.drawImage(s.layer.c.canvas, 0, 0, W, H);
  drawShelves(battle.nr, c => inField(() => SHELVES.forEach((b, k) => paintShelf(c, b, 3 + k * 5)), c));
  const { carts, bang } = s.pair;
  inField(() => {
    const t = gameTime();
    for (const p of s.pots) if (p.by < 0 && t >= p.t && s.state === 'putzt') drawPot(p, t - p.t);
    for (const i of carts[0].y > carts[1].y ? [1, 0] : [0, 1]) drawMachine(i);
    if (!banging(bang) || !bang.loud) {
      for (const i of [1, 0]) {
        const c = carts[i];
        drawNameTag(ctx, nameOf(i), c.x + c.ex, c.y + c.ey - 66, 14);
      }
    }
    drawCrash(bang);
  });
  drawShares();
  drawNews();
  if (battle.phase === 'spiel' && s.state === 'putzt') drawStick();
}

function drawNews() {
  const { k, y } = fieldView();
  const at = y + 300 * k;
  const say = (txt, col, age, size = 27) => drawRibbon(txt, at, col, { size: size * k, age });
  if (s.state === 'wartet') say('Schluss!', '#1f6fd1', 9, 40);
  else if (s.state === 'putzt') {
    if (s.boost[0] > BOOST - 1.2) say('Riesenbürste!', '#e0448f', BOOST - s.boost[0], 30);
  } else if (s.t < COUNT) say('Es wird gezählt …', '#1f6fd1', s.t);
  else {
    const [a, b] = s.n;
    const txt =
      a === b
        ? 'Gleich viel! Das Los entscheidet'
        : a > b
          ? 'Bei dir glänzt es mehr!'
          : `${nameOf(1)} hat mehr geputzt!`;
    say(txt, a > b ? GREEN : a < b ? RED : '#1f6fd1', s.t - COUNT, a === b ? 21 : 27);
  }
}

const percent = ({ n }) => `${Math.round((100 * n) / TOTAL)} %`;

export const putzete = {
  name: 'Putzete',
  goal: 'Wer putzt in 35 Sekunden mehr Boden?',
  how: ['Finger aufsetzen und ziehen: fahren', 'Übermalen ist erlaubt', 'Der rosa Kessel gibt dir eine Riesenbürste'],
  rules: {
    seife: { n: 'Zu viel Seife', t: 'Der Boden ist spiegelglatt, die Maschinen rutschen' },
    riesig: { n: 'XXL-Bürsten', t: 'Beide putzen die ganze Zeit mit der Riesenbürste' },
  },
  icon(c) {
    c.save();
    c.translate(-5, 14);
    c.scale(18, 18);
    c.lineJoin = c.lineCap = 'round';
    c.fillStyle = '#ee7a0a';
    c.strokeStyle = '#7a3a00';
    c.lineWidth = 0.09;
    poly(c, [
      [-1.2, -1.1],
      [0.6, -1.1],
      [1.1, -0.62],
      [1.1, -0.2],
      [-1.2, -0.2],
    ]);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(0.8, -0.9);
    c.lineTo(0.45, -1.75);
    c.moveTo(0.15, -1.62);
    c.lineTo(0.75, -1.88);
    c.stroke();
    c.fillStyle = '#23262d';
    circle(c, -0.75, -0.14, 0.27);
    circle(c, 0.4, -0.14, 0.27);
    c.fillStyle = '#ffffff';
    c.strokeStyle = 'rgba(60,90,140,.6)';
    c.lineWidth = 0.05;
    for (const [x, y, r] of [
      [1.2, -0.02, 0.2],
      [1.5, -0.1, 0.24],
      [1.82, 0, 0.2],
      [1.55, -0.42, 0.13],
    ]) {
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      c.stroke();
    }
    c.restore();
  },
  plan,
  start,
  update,
  draw,
  receive,
  go() {
    if (audio) noiseHit(audio.currentTime + 0.01, 500, 0.2, 0.1, 'lowpass');
  },
  ...STICK,
  peek: () => ({ s, OPEN, COLS, middle, valueOf, SHELVES, room: ROOM }),
  waiting: () => silence() > 2.5,
  compare: (a, b) => b.n - a.n,
  nothing: { n: 0 },
  describe: percent,
  brief: percent,
  track: () => 'markt',
  musicLevel: () => clamp(3 + Math.floor(gameTime() / 7), 3, 9),
};
