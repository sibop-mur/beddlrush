// BeddlBattle: Kühlschrank-Kunst. Ein Bild kurz anschauen, dann zeichnen es beide auswendig.
// Beide Zeichnungen kommen an Grosis Kühlschrank und bekommen Prozente. Wer drei Bilder besser trifft, gewinnt.
// Jedes Handy benotet die eigene Zeichnung und schickt sie samt Note hinüber. Die Vorlagen lost der Gastgeber aus.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, hash, pickSome } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { paintItem } from '../zeichnen/artikel.js';
import { circle, drawSignText, ellipse, linearGradient, poly, roundRect } from '../zeichnen/formen.js';
import {
  GOLD,
  GREEN,
  NAVY,
  PINK,
  RED,
  TOP,
  drawButton,
  drawFigure,
  drawNameTag,
  drawNote,
  drawPill,
  drawPoints,
  drawRibbon,
  drawTimeBar,
  inside,
  isWide,
  nameOf,
} from './bild.js';
import { newBackdrop } from './arena.js';
import { asPoints, decide, isHost, send } from './runde.js';
import { SKETCHES, rateSketch } from './vorlagen.js';

const GOAL = 3; // so viele Bilder muss man besser treffen
const LOOK = 3.2; // s zum Anschauen
const DRAW = 9; // s zum Zeichnen
const SHOW = 5.6; // s am Kühlschrank
const [REPLAY, COUNT, NEWS] = [0.9, 2.1, 2.5]; // s: So lange malt es nochmals, zählt es hoch, dann steht der Punkt da
const PENS = [GREEN, RED];

let s = null;

// ---------- Ablauf ----------

const plan = () => ({ list: pickSome(Object.keys(SKETCHES), 9), seed: Math.floor(Math.random() * 1e6) });

const sketch = () => SKETCHES[battle.plan.list[s.nr % battle.plan.list.length]];
const isOver = () => Math.max(...s.points) >= GOAL;

function start() {
  s = { points: [0, 0], works: [null, null], pen: null };
  begin(0);
}

// works = fertige Zeichnungen { nr, p: Prozent, fit, lines }
function begin(nr) {
  Object.assign(s, { state: 'schau', t: 0, nr, lines: [], pen: null, who: -1, beep: 0, done: false });
}

function enter(state) {
  Object.assign(s, { state, t: 0, beep: 0 });
}

function update(dt) {
  s.t += dt;
  if (battle.phase === 'spiel') TICK[s.state](dt);
}

const TICK = {
  schau() {
    count(LOOK);
    if (s.t < LOOK) return;
    enter('malt');
    beep(880, 0.12, 'triangle', 0.1, 1175);
  },
  malt(dt) {
    count(DRAW);
    if (s.pen) scribble(dt);
    // einen angefangenen Strich darf man noch kurz fertig machen
    if (s.t > DRAW + (s.pen ? 0.5 : 0)) finish();
  },
  wartet() {
    if (s.works[1]?.nr === s.nr) hang();
  },
  haengt() {
    if (s.t > COUNT && s.beep < 1) {
      s.beep = 1;
      if (s.who < 2) s.points[s.who]++;
      if (s.who === 0) arpeggio([660, 880, 1175], 70, 0.05);
      else beep(300, 0.3, 'triangle', 0.08, 190);
      buzz(s.who ? 60 : 25);
    }
    if (s.t < SHOW) return;
    if (!isOver()) begin(s.nr + 1);
    else if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
  },
};

// Die letzten drei Sekunden hört man
function count(end) {
  const left = Math.ceil(end - s.t);
  if (left > 3 || left < 1 || left === s.beep) return;
  s.beep = left;
  beep(520, 0.05, 'square', 0.03);
}

function finish() {
  const lines = s.lines.map(l => l.map(p => p.map(v => Math.round(v * 2) / 2)));
  const { p, fit } = rateSketch(lines, sketch().lines, battle.rule === 'strich');
  s.works[0] = { nr: s.nr, p, fit, lines };
  s.pen = null;
  send({ n: [s.nr, p, ...fit.map(v => Math.round(v * 1000) / 1000)], b: lines });
  enter('wartet');
}

function hang() {
  enter('haengt');
  const [a, b] = s.works.map(w => w.p);
  s.who = a === b ? 2 : a > b ? 0 : 1;
  if (audio) noiseHit(audio.currentTime + 0.005, 1200, 0.08, 0.16, 'bandpass');
}

function receive({ n, b }) {
  if (!n) return;
  const [nr, p, ...fit] = n.map(Number);
  s.works[1] = { nr, p, fit, lines: b };
}

// ---------- Zeichnen mit dem Finger ----------

// Das grosse Blatt. s = Seite in Pixeln
function sheet() {
  if (isWide()) {
    const left = 236;
    const size = Math.min(H - TOP - 38, W - left - 140);
    return { x: left + (W - left - 134 - size) / 2, y: TOP + 14 + (H - TOP - 38 - size) / 2, s: size };
  }
  const size = Math.min(W - 30, H - TOP - 218);
  return { x: (W - size) / 2, y: TOP + 82 + Math.max(0, H - TOP - 218 - size) * 0.4, s: size };
}

const EDGE = 0.07; // Rand des Blatts, darin liegt der Kasten mit 100 × 100

const mirrored = () => battle.rule === 'spiegel';

function onSheet(px, py) {
  const { x, y, s: size } = sheet();
  const [fx, fy] = [(px - x) / size, (py - y) / size].map(v => ((v - EDGE) / (1 - 2 * EDGE)) * 100);
  return [mirrored() ? 100 - fx : fx, fy].map(v => clamp(v, -6, 106));
}

// und zurück: Wo muss der Finger hin?
function spot([fx, fy]) {
  const { x, y, s: size } = sheet();
  return [
    x + (EDGE + ((mirrored() ? 100 - fx : fx) / 100) * (1 - 2 * EDGE)) * size,
    y + (EDGE + (fy / 100) * (1 - 2 * EDGE)) * size,
  ];
}

function buttons() {
  const { x, y, s: size } = sheet();
  if (isWide()) {
    const bx = x + size + 16;
    return { again: { x: bx, y: y + size - 118, w: 112, h: 44 }, ready: { x: bx, y: y + size - 60, w: 112, h: 52 } };
  }
  const by = y + size + 26;
  return { again: { x: W / 2 - 132, y: by, w: 120, h: 42 }, ready: { x: W / 2 + 4, y: by, w: 128, h: 42 } };
}

const drawing = () => s.state === 'malt';

const INPUT = {
  down(x, y, id) {
    if (!drawing() || s.pen) return;
    const { again, ready } = buttons();
    if (s.lines.length && inside(again, x, y)) {
      s.lines = [];
      beep(300, 0.08, 'triangle', 0.08, 220);
      return;
    }
    if (s.lines.length && inside(ready, x, y)) {
      finish();
      return;
    }
    const box = sheet();
    if (!inside({ x: box.x - 14, y: box.y - 14, w: box.s + 28, h: box.s + 28 }, x, y)) return;
    s.pen = { id, way: 0 };
    s.lines.push([onSheet(x, y)]);
  },
  move(x, y, id) {
    if (id !== s.pen?.id || !drawing()) return;
    const l = s.lines.at(-1);
    const p = onSheet(x, y);
    const d = Math.hypot(p[0] - l.at(-1)[0], p[1] - l.at(-1)[1]);
    if (d < 0.9 || l.length > 600) return;
    s.pen.way += d;
    l.push(p);
  },
  up(id) {
    if (id !== s.pen?.id) return;
    const { way } = s.pen;
    s.pen = null;
    if (battle.rule !== 'strich' || !drawing()) return;
    // In einem Strich: Abgesetzt ist fertig. Nur ein Antippen zählt noch nicht
    if (way > 25) finish();
    else s.lines = [];
  },
  key(e) {
    if (drawing() && s.lines.length && (e.key === ' ' || e.key === 'Enter') && !e.repeat) finish();
  },
};

// Der Stift kratzt, je schneller, desto lauter
function scribble(dt) {
  s.scratch = (s.scratch ?? 0) - dt;
  const fast = (s.pen.way - (s.pen.heard ?? 0)) / Math.max(dt, 0.004);
  s.pen.heard = s.pen.way;
  if (!audio || s.scratch > 0 || fast < 30) return;
  s.scratch = 0.06;
  noiseHit(audio.currentTime + 0.003, 3200 + Math.random() * 900, 0.05, clamp(fast / 6000, 0.012, 0.05), 'bandpass');
}

// ---------- Grosi ----------

const WORDS = [
  [90, ['Wie vom Picasso!', 'Das chunnt id Stube!', 'Grad wie fotografiert!']],
  [74, ['So schön, Schätzli!', 'Das häng ich grad uf!', 'Fascht wie s Original!']],
  [55, ['Moll, me gseht, was es isch.', 'Nöd schlächt, nöd schlächt.', 'Da fählt no öppis, gäll?']],
  [34, ['Das isch {a}??', 'Häsch d Auge zue gha?', 'S Härz zellt, gäll.']],
  [1, ['Isch das en Härdöpfel?', 'Häsch mit em Fuess zeichnet?', 'Das isch {a}?!']],
  [0, ['Und wo isch s Bild?', 'Sehr modern, das Nüüt.']],
];

// Zum schwächeren Bild, wenn es wirklich schwach ist, sonst zum schöneren
function comment() {
  const list = s.works.map(w => w.p);
  const p = Math.min(...list) < 50 ? Math.min(...list) : Math.max(...list);
  const words = WORDS.find(([from]) => p >= from)[1];
  return words[hash(battle.plan.seed, s.nr) % words.length].replace('{a}', sketch().a);
}

// ---------- Bild ----------

const drawFridge = newBackdrop();

function paintFridge(c) {
  c.fillStyle = linearGradient(c, 0, 0, W, 0, [
    [0, '#9fdccc'],
    [0.16, '#c9f3e8'],
    [0.8, '#9bdaca'],
    [1, '#72bba8'],
  ]);
  c.fillRect(0, 0, W, H);
  const y = TOP + (isWide() ? 4 : 46);
  c.fillStyle = 'rgba(40,110,96,.4)';
  c.fillRect(0, y, W, 4);
  c.fillStyle = 'rgba(255,255,255,.6)';
  c.fillRect(0, y + 4, W, 2);
  // Griff
  const [hx, hy, hh] = [isWide() ? W - 17 : 4, y + 26, Math.min(150, H * 0.24)];
  c.fillStyle = 'rgba(20,60,55,.25)';
  roundRect(c, hx + 3, hy + 5, 11, hh, 5.5);
  c.fill();
  c.fillStyle = linearGradient(c, hx, 0, hx + 11, 0, [
    [0, '#ffffff'],
    [0.5, '#c8d1dd'],
    [1, '#7c879b'],
  ]);
  roundRect(c, hx, hy, 11, hh, 5.5);
  c.fill();
  if (!isWide()) drawSignText(c, 'BR', W - 34, H - 22, 13, 40, 'rgba(40,100,88,.45)');
}

// Ein Blatt Papier mit Linien, um 0/0
function paintSheet(w, h) {
  ctx.fillStyle = 'rgba(10,50,50,.25)';
  ctx.fillRect(-w / 2 + 4, -h / 2 + 6, w, h);
  ctx.fillStyle = '#fffef8';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(80,130,190,.17)';
  ctx.lineWidth = 1.4;
  const gap = Math.max(12, h / 12);
  for (let y = -h / 2 + gap; y < h / 2 - 2; y += gap) {
    ctx.beginPath();
    ctx.moveTo(-w / 2, y);
    ctx.lineTo(w / 2, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#d9d3c0';
  ctx.strokeRect(-w / 2, -h / 2, w, h);
}

function drawMagnet(x, y, kind, size) {
  ctx.fillStyle = 'rgba(10,50,50,.28)';
  ellipse(ctx, x + 2, y + size * 0.24, size * 0.32, size * 0.13);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  paintItem(ctx, kind);
  ctx.restore();
}

// Striche in 0–100-Einheiten, der Kasten ist size Pixel gross und liegt um 0/0. part = wie viel davon schon da ist
function drawLines(lines, size, col, width = 3.6, part = 1) {
  ctx.save();
  ctx.scale(size / 100, size / 100);
  ctx.translate(-50, -50);
  ctx.strokeStyle = ctx.fillStyle = col;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  let left = lines.reduce((n, l) => n + l.length, 0) * part;
  for (const l of lines) {
    if (left <= 0) break;
    const pts = l.slice(0, Math.ceil(left));
    left -= l.length;
    if (pts.length < 2) {
      circle(ctx, ...pts[0], width * 0.75);
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (const p of pts) ctx.lineTo(...p);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPencil(x, y, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.6);
  poly(ctx, [
    [0, 0],
    [-7, -15],
    [7, -15],
  ]);
  ctx.fillStyle = '#f2d2a5';
  ctx.fill();
  ctx.fillStyle = col;
  ctx.fillRect(-7, -58, 14, 43);
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.fillRect(-4, -58, 4, 43);
  ctx.fillStyle = PINK;
  roundRect(ctx, -7, -68, 14, 11, 4);
  ctx.fill();
  poly(ctx, [
    [0, 0],
    [-3, -6],
    [3, -6],
  ]);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.restore();
}

function drawBigSheet() {
  const { x, y, s: size } = sheet();
  const box = size * (1 - 2 * EDGE);
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  paintSheet(size, size);
  if (s.state === 'schau') {
    const u = REDUCED_MOTION ? 1 : clamp(s.t / 0.25, 0, 1);
    ctx.globalAlpha = u;
    drawLines(sketch().lines, box * (0.9 + 0.1 * u), NAVY, 3.2);
    ctx.globalAlpha = 1;
  } else if (battle.rule !== 'blind' || !drawing()) {
    drawLines(s.lines, box, PENS[0]);
  } else drawSignText(ctx, 'Dein Strich ist unsichtbar', 0, 0, size * 0.035, size * 0.8, 'rgba(20,33,61,.22)');
  if (mirrored()) {
    // Spiegelachse
    ctx.strokeStyle = 'rgba(224,68,143,.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 9]);
    ctx.beginPath();
    ctx.moveTo(0, -size / 2);
    ctx.lineTo(0, size / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  drawMagnet(x + size * 0.5, y + 2, 'apfel', 34);
  if (s.pen && s.lines.length) {
    const [fx, fy] = s.lines.at(-1).at(-1);
    drawPencil(
      x + (EDGE + (fx / 100) * (1 - 2 * EDGE)) * size,
      y + (EDGE + (fy / 100) * (1 - 2 * EDGE)) * size,
      PENS[0],
    );
  }
  const end = s.state === 'schau' ? LOOK : DRAW;
  if (s.state !== 'wartet') {
    drawTimeBar(x + size / 2, y + size + 9, size * 0.9, 1 - s.t / end, { h: 8, bg: 'rgba(20,60,55,.25)' });
  }
}

// Was machen die beiden gerade? Hochkant unten in den Ecken, quer links
function drawPair() {
  for (const i of [0, 1]) {
    const x = isWide() ? 72 + i * 96 : i ? W - 46 : 46;
    const y = H - (isWide() ? 62 : 48);
    const done = i ? s.works[1]?.nr === s.nr : s.state === 'wartet';
    const busy = drawing() && !done && !REDUCED_MOTION;
    drawFigure(i, x, y - (done ? Math.abs(Math.sin(battle.t * 6)) * 6 : 0), 23, {
      turn: busy ? Math.sin(battle.t * 9 + i * 2) * 0.09 : 0,
      shadow: y + 24,
    });
    drawNameTag(ctx, done ? 'Fertig!' : nameOf(i), x, y + 34, 12);
  }
}

// ---------- Am Kühlschrank ----------

function places() {
  if (isWide()) {
    const left = 236;
    const room = W - left;
    const low = H < 300; // mit der Adresszeile vom Browser ist es sehr niedrig, dann ohne die Figuren
    const size = Math.min(196, room / 2 - 22, H - TOP - (low ? 92 : 118));
    const [ax, bx] = [left + room * 0.255, left + room * 0.745];
    const y = TOP + 16 + size / 2;
    return {
      u: 0.9,
      model: low ? [118, TOP + 82, 66] : [118, TOP + 106, 100],
      note: low ? [118, H - 42, 206, 66] : [118, TOP + 214, 206, 86],
      papers: [
        [ax, y],
        [bx, y + 6],
      ],
      size,
      ribbon: [(ax + bx) / 2, low ? H - 21 : y + size / 2 + 62],
      men: low
        ? []
        : [
            [ax - 62, y + size / 2 + 44],
            [Math.min(bx + 62, W - 36), y + size / 2 + 44],
          ],
    };
  }
  const u = Math.min(W / 390, (H - TOP - 46) / 530);
  const top = TOP + 46 + (H - TOP - 46 - 530 * u) * 0.3;
  const y = v => top + v * u;
  return {
    u,
    model: [W * 0.21, y(66), 108 * u],
    note: [W * 0.675, y(64), 218 * u, 88 * u],
    papers: [
      [W * 0.255, y(222)],
      [W * 0.745, y(230)],
    ],
    size: 174 * u,
    ribbon: [W / 2, y(388)],
    men: [
      [W * 0.25, y(474)],
      [W * 0.75, y(474)],
    ],
  };
}

const MAGNETS = ['kaese', 'brot'];

function drawExhibition() {
  const { u, model, note, papers, size, ribbon, men } = places();
  const { n, lines } = sketch();
  // Vorlage
  ctx.save();
  ctx.translate(model[0], model[1]);
  ctx.rotate(-0.03);
  paintSheet(model[2], model[2]);
  drawLines(lines, model[2] * 0.72, NAVY, 3.6);
  ctx.restore();
  drawMagnet(model[0], model[1] - model[2] / 2, 'apfel', 28 * u);
  drawNameTag(ctx, n, model[0], model[1] + model[2] / 2 + 2, 12 * u);

  for (const i of [0, 1]) {
    const w = s.works[i];
    const [x, y] = papers[i];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i ? 0.045 : -0.04);
    paintSheet(size, size);
    // Die Vorlage liegt blass darunter, so sieht man, was fehlt
    const box = size * (1 - 2 * EDGE);
    if (s.t > REPLAY) {
      const [k, dx, dy] = w.fit;
      ctx.save();
      ctx.globalAlpha = 0.2 * clamp((s.t - REPLAY) / 0.5, 0, 1);
      ctx.translate((((50 - dx) / k - 50) * box) / 100, (((50 - dy) / k - 50) * box) / 100);
      drawLines(lines, box / k, NAVY, 4.4 * k);
      ctx.restore();
    }
    drawLines(w.lines, box, PENS[i], 4, REDUCED_MOTION ? 1 : clamp(s.t / REPLAY, 0, 1));
    ctx.restore();
    drawMagnet(x, y - size / 2 + 2, MAGNETS[i], 36 * u);
    drawBadge(i, x + (i ? 1 : -1) * (isWide() ? -34 : 8) * u, y + size / 2 + 13 * u, 31 * u);
  }

  // Zettel vom Grosi
  if (s.t > COUNT) {
    const pop = REDUCED_MOTION ? 1 : clamp((s.t - COUNT) / 0.18, 0, 1);
    ctx.save();
    ctx.translate(note[0], note[1]);
    ctx.rotate(0.04);
    ctx.scale(pop, pop);
    paintSheet(note[2], note[3]);
    drawSignText(ctx, comment(), 0, -note[3] * 0.1, 11 * u, note[2] * 0.9, NAVY);
    drawSignText(ctx, 'Gruess, Grosi', note[2] * 0.16, note[3] * 0.27, 8.5 * u, note[2] * 0.5, PINK);
    ctx.restore();
    drawMagnet(note[0], note[1] - note[3] / 2, 'banane', 34 * u);
  }

  const known = s.t > COUNT;
  for (const i of men.length ? [1, 0] : []) {
    const [x, y] = men[i];
    const won = known && s.who === i;
    const hop = won && !REDUCED_MOTION ? Math.abs(Math.sin(s.t * 8)) * 12 * u : 0;
    drawFigure(i, x, y - hop, 32 * u, { sad: known && s.who === 1 - i, shadow: y + 33 * u });
    drawNameTag(ctx, nameOf(i), x, y + 46 * u, 13 * u);
  }
  if (s.t < NEWS) return;
  const txt = ['Punkt für dich!', `Punkt für ${nameOf(1)}!`, 'Gleich gut! Nochmals'][s.who];
  drawRibbon(txt, ribbon[1], [GREEN, RED, '#69738a'][s.who], {
    x: ribbon[0],
    size: (isWide() ? 21 : 28) * u,
    age: s.t - NEWS,
  });
}

// Prozente zählen hoch
function drawBadge(i, x, y, size) {
  if (s.t < REPLAY) return;
  const { p } = s.works[i];
  const v = Math.round(p * clamp((s.t - REPLAY) / (COUNT - REPLAY), 0, 1) ** 0.7);
  const best = s.t > COUNT && s.who === i;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(i ? 0.05 : -0.06);
  const k = best && !REDUCED_MOTION ? 1 + 0.16 * Math.max(0, 1 - (s.t - COUNT) / 0.3) : 1;
  ctx.scale(k, k);
  const w = size * 2.9;
  ctx.fillStyle = 'rgba(10,50,50,.25)';
  roundRect(ctx, -w / 2, -size * 0.6 + 5, w, size * 1.3, size * 0.35);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -w / 2 - 3, -size * 0.65 - 3, w + 6, size * 1.3 + 6, size * 0.4);
  ctx.fill();
  ctx.fillStyle = s.t < COUNT ? NAVY : best ? GREEN : s.who === 2 ? '#69738a' : PINK;
  roundRect(ctx, -w / 2, -size * 0.65, w, size * 1.3, size * 0.35);
  ctx.fill();
  drawSignText(ctx, `${v} %`, 0, 1, size * 0.62, w * 0.86, '#ffffff');
  ctx.restore();
}

function draw() {
  drawFridge('', paintFridge);
  if (s.state === 'haengt') drawExhibition();
  else {
    drawBigSheet();
    drawPair();
    if (drawing() && battle.phase === 'spiel') {
      const { again, ready } = buttons();
      const on = s.lines.length > 0;
      ctx.globalAlpha = on ? 1 : 0.4;
      drawButton(again, 'Neu', '#ffffff', '#b9c3d2', { size: 18, ink: NAVY });
      drawButton(ready, 'Fertig', GOLD, '#c99700', { size: 19, ink: NAVY });
      ctx.globalAlpha = 1;
    }
  }
  const x = isWide() ? 118 : W / 2;
  drawPoints(s.points, GOAL, isWide() ? TOP + 28 : TOP + 19, x);
  const txt = hint();
  if (!txt) return;
  if (isWide()) drawNote(txt, x, TOP + 58, 212, 15);
  else drawPill(txt, (TOP + 38 + sheet().y) / 2 - 3, { size: Math.min(16, W / 25) });
}

const HOW = {
  '': 'Jetzt auswendig zeichnen!',
  strich: 'In einem Strich, nicht absetzen!',
  spiegel: 'Dein Stift malt spiegelverkehrt!',
  blind: 'Zeichne blind!',
};

function hint() {
  if (s.state === 'schau') return `${sketch().n}: gut anschauen!`;
  if (s.state === 'malt') return HOW[battle.rule];
  if (s.state === 'wartet') return s.t > 0.8 ? `Warte auf ${nameOf(1)} ...` : 'Grosi schaut es sich an ...';
  return '';
}

export const kunst = {
  name: 'Kühlschrank-Kunst',
  goal: 'Wer zeichnet es besser aus dem Kopf?',
  how: [
    'Drei Sekunden gut anschauen',
    'Dann mit dem Finger auswendig nachzeichnen',
    'Grosi verteilt Prozente. Drei bessere Bilder gewinnen',
  ],
  rules: {
    strich: { n: 'In einem Strich', t: 'Den Finger nicht absetzen, sonst ist die Zeichnung fertig' },
    spiegel: { n: 'Spiegelverkehrt', t: 'Der Stift malt auf der anderen Seite' },
    blind: { n: 'Blind', t: 'Den eigenen Strich sieht man erst am Schluss' },
  },
  icon(c) {
    c.save();
    c.rotate(-0.08);
    c.fillStyle = 'rgba(20,33,61,.25)';
    c.fillRect(-20, -21, 44, 48);
    c.fillStyle = '#fffef8';
    c.fillRect(-23, -25, 44, 48);
    c.translate(-1, 1);
    c.scale(0.36, 0.36);
    c.translate(-50, -50);
    c.strokeStyle = '#e0701a';
    c.lineWidth = 7;
    c.lineCap = c.lineJoin = 'round';
    for (const l of SKETCHES.buesi.lines) {
      c.beginPath();
      c.moveTo(...l[0]);
      for (const p of l) c.lineTo(...p);
      c.stroke();
    }
    c.restore();
    c.fillStyle = RED;
    circle(c, 0, -25, 5);
  },
  plan,
  start,
  update,
  draw,
  receive,
  ...INPUT,
  waiting: () => s.state === 'wartet' && s.t > DRAW + 3,
  peek: () => ({ s, sketch, spot, buttons }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'markt',
  musicLevel: () => (drawing() ? 5 : 3),
};
