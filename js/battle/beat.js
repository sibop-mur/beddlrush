// BeddlBattle: Kassen-Beat. Ware rollt im Takt über drei Bänder, und man scannt sie genau dann, wenn sie auf der roten Linie ist.
// Beide spielen dasselbe Stück. Jedes Handy bewertet seine eigenen Treffer, die Punkte gehen ein paarmal pro Sekunde hinüber.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, mod, randomOf } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { burst } from '../kern/effekte.js';
import { musicOn } from '../ton/musik.js';
import { audio, beep, noiseHit, tone } from '../ton/ton.js';
import { paintItem } from '../zeichnen/artikel.js';
import { circle, ellipse, glow, linearGradient, poly, roundRect } from '../zeichnen/formen.js';
import { newBackdrop } from './arena.js';
import { GOLD, GREEN, NAVY, PINK, RED, TOP, drawCount, drawFigure, drawPill, drawRibbon, isWide } from './bild.js';
import { drawSplats, resetNasty, sendNasty, takeNasty, updateNasty, wipe } from './gemein.js';
import { drawFinger, drawNote, drawStar } from './requisiten.js';
import { asPoints, gameTime, quick, report, reported } from './runde.js';

const LEAD = 2.8; // s bis zur ersten Ware
const STEP = 60 / 116 / 2; // s pro Achtel
const TURBO = 60 / 142 / 2;
const ROLL = 1.75; // s, so lange sieht man eine Ware kommen
const PERFECT = 0.06; // s daneben, höchstens
const GOOD = 0.14;
const TAIL = 1.1; // s nach der letzten Ware ist Schluss
const SERIES = [15, 35, 60, 90]; // so viele am Stück, und die andere Person bekommt Joghurt
const TELL = 0.4; // s zwischen zwei Meldungen

const LANES = [
  ['#ff9d3a', '#c95f00'],
  ['#ff6fae', '#b52a6d'],
  ['#5bb4ff', '#1f5fae'],
];
const GOODS = ['apfel', 'milch', 'brot', 'kaese', 'schoggi', 'wasser', 'ruebli', 'kaffee', 'banane', 'joghurt'];

let s = null;
let notes = []; // { at, lane, type, bad, done } mit der Zeit in s seit dem «Los!»

// ---------- Das Stück (Gastgeber lost aus) ----------

// ein Takt = 8 Achtel. x = eine Ware, 2 = zwei gleichzeitig. Es wird immer dichter
const BARS = [
  ['x...x...', 'x...x.x.'],
  ['x.x.x...', 'x.x.x.x.', 'x...x.x.', 'x.x...x.'],
  ['x.x.x.xx', 'x.xxx.x.', 'x..x..x.', 'x.x.2...'],
  ['x.xxx.xx', 'x..xx.x.', '2.x.2.x.', 'x.x.xx2.', 'xx.xx.x.'],
  ['xxx.xx2.', 'x.xxx.2.', '2.xx2.xx', 'xx2.xx2.', 'x.xxxxx.'],
];
const SONG = [0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 0, 3, 3, 3, 3, 4, 4, 4];

function plan({ rule }) {
  const list = [];
  let last = -1;
  const lane = without => (last = randomOf([0, 1, 2].filter(k => k !== without && k !== last)));
  const add = (step, k) => {
    const bad = rule === 'alt' && step > 16 && Math.random() < 0.24;
    list.push([step, k, Math.floor(Math.random() * GOODS.length), +bad]);
  };
  const song = rule === 'turbo' ? [...SONG, 3, 4] : SONG;
  song.forEach((level, bar) => {
    [...randomOf(BARS[level])].forEach((sign, i) => {
      if (sign === '.') return;
      const step = bar * 8 + i;
      const first = lane();
      add(step, first);
      const two = sign === '2' || (rule === 'doppel' && bar > 1 && i % 2 === 0 && Math.random() < 0.5);
      if (two) add(step, lane(first));
    });
  });
  add(song.length * 8, lane());
  add(song.length * 8, lane(list.at(-1)[1]));
  return { list };
}

const stepTime = () => (battle.rule === 'turbo' ? TURBO : STEP);

function start() {
  resetNasty();
  const beat = stepTime();
  notes = battle.plan.list.map(([step, lane, type, bad]) => ({
    at: LEAD + step * beat,
    step,
    lane,
    type: GOODS[type % GOODS.length],
    bad: !!bad,
    done: '', // perfekt, gut, vorbei
  }));
  s = {
    points: 0,
    theirs: 0,
    series: 0,
    longest: 0,
    late: 0.02, // so viel später tippt diese Person im Schnitt, das wird abgezogen
    lanes: LANES.map(() => ({ press: 9, last: -9, word: '', col: '', t: 9 })), // t = Alter der Meldung
    news: '',
    newsT: 9,
    planned: -1, // bis zu diesem Achtel ist die Musik schon bestellt
    told: 0,
    sent: '',
  };
}

// ---------- Ablauf ----------

function update(dt) {
  updateNasty(dt);
  s.newsT += dt;
  for (const l of s.lanes) {
    l.press += dt;
    l.t += dt;
  }
  if (battle.phase !== 'spiel') return;
  const now = gameTime();
  playAhead(now);
  for (const n of notes) {
    if (n.done || now - n.at - s.late < GOOD) continue;
    n.done = 'vorbei';
    if (!n.bad) say(n.lane, 'Verpasst', '#6b7690', true);
  }
  tellPoints(dt);
  if (now > notes.at(-1).at + TAIL && !reported()) report({ n: s.points, c: s.longest });
}

function tellPoints(dt) {
  s.told += dt;
  const p = `${s.points}`;
  if (s.told < TELL || p === s.sent) return;
  quick({ p: s.points });
  Object.assign(s, { told: 0, sent: p });
}

function say(lane, word, col, miss = false) {
  Object.assign(s.lanes[lane], { word, col, t: 0 });
  if (miss) s.series = 0;
}

function tapLane(lane) {
  if (battle.phase !== 'spiel') return;
  const now = gameTime();
  const l = s.lanes[lane];
  l.press = 0;
  const off = n => now - n.at - s.late;
  const near = notes.filter(n => n.lane === lane && !n.done && Math.abs(off(n)) < GOOD);
  const hit = near.sort((a, b) => Math.abs(off(a)) - Math.abs(off(b)))[0];
  if (hit) score(hit, off(hit), now);
  // kurz nach einem Treffer oder bevor es losgeht, darf man ruhig daneben tippen
  else if (now - l.last > 0.16 && now > notes[0].at - GOOD) {
    s.points = Math.max(0, s.points - 1);
    say(lane, 'Daneben −1', RED, true);
    beep(170, 0.12, 'sawtooth', 0.05, 110);
  }
  l.last = now;
}

function score(n, off, now) {
  const [x, y] = [laneX(n.lane), layout().line];
  n.done = 'gut';
  n.t = now;
  if (n.bad) {
    s.points = Math.max(0, s.points - 2);
    say(n.lane, 'Pfui! −2', '#4d7c0f', true);
    beep(140, 0.3, 'sawtooth', 0.07, 70);
    buzz(60);
    return;
  }
  // Wer immer ein wenig zu spät oder zu früh tippt, dem rutscht das Ziel langsam entgegen: Jedes Handy ist anders schnell
  s.late = clamp(s.late + off * 0.1, -0.03, 0.09);
  const exact = Math.abs(off) < PERFECT;
  if (exact) n.done = 'perfekt';
  s.points += exact ? 2 : 1;
  s.series++;
  s.longest = Math.max(s.longest, s.series);
  say(n.lane, exact ? 'Perfekt! +2' : 'Gut +1', exact ? PINK : GREEN);
  burst(x, y, [LANES[n.lane][0], '#ffffff', GOLD], exact ? 9 : 4, exact ? 'stern' : '');
  hitSound(n, exact);
  if (SERIES.includes(s.series)) sendNasty('joghurt');
  else if (s.series % 10 === 0) Object.assign(s, { news: `${s.series} am Stück!`, newsT: 0 });
}

function receive({ p, g }) {
  if (p >= 0) s.theirs = +p;
  if (g === 'joghurt') takeNasty(g);
}

// ---------- Musik ----------

const midi = m => 440 * 2 ** ((m - 69) / 12);
// je Takt: Bass und die drei Töne der Bänder
const CHORDS = [
  [45, 69, 72, 76],
  [41, 69, 72, 77],
  [48, 67, 72, 76],
  [43, 67, 71, 74],
];
const chordOf = step => CHORDS[mod(Math.floor(step / 8), CHORDS.length)];
const pitch = n => midi(chordOf(n.step)[1 + n.lane]);

// Jeder Treffer spielt einen Ton der Melodie. Ist die Musik aus, piepst nur die Kasse
function hitSound(n, exact) {
  if (!musicOn) {
    beep(1050, 0.07, 'square', 0.03);
    return;
  }
  const f = pitch(n);
  beep(f, 0.16, 'triangle', 0.1);
  beep(f * 2, 0.07, 'square', exact ? 0.03 : 0.012);
}

// Die Begleitung muss genau zur Ware passen, darum spielt sie das Spiel selber. Sie wird ein wenig im Voraus bestellt
function playAhead(now) {
  if (audio?.state !== 'running') return;
  const beat = stepTime();
  const last = notes.at(-1).step;
  // Bluetooth-Kopfhörer brauchen länger, bis man etwas hört
  const delay = clamp(audio.outputLatency || audio.baseLatency || 0, 0, 0.3);
  const until = Math.floor((now + 0.22 + delay - LEAD) / beat);
  s.planned = Math.max(s.planned, Math.ceil((now + delay - LEAD) / beat) - 1);
  while (s.planned < until && s.planned < last) {
    const step = ++s.planned;
    const at = audio.currentTime + (LEAD + step * beat - now) / battle.speed - delay;
    if (at > audio.currentTime) playStep(step, at);
  }
}

function playStep(step, at) {
  const i = mod(step, 8);
  if (!musicOn) {
    // ohne Musik nur ein leiser Schlag, damit man den Takt trotzdem hat
    if (i % 2 === 0) noiseHit(at, 2400, 0.03, 0.05, 'bandpass');
    return;
  }
  const early = step < 0; // der Takt vor der ersten Ware
  const [bass, ...tones] = chordOf(step);
  if (i % 2 === 0) {
    tone(early ? 220 : 130, at, 0.1, 'triangle', 0.12);
    noiseHit(at, 2600, 0.02, 0.05, 'bandpass');
  } else if (!early) noiseHit(at, 8000, 0.04, 0.03);
  if (early) return;
  if (i === 2 || i === 6) noiseHit(at, 1400, 0.1, 0.08, 'bandpass');
  if (i !== 1 && i !== 5) tone(midi(bass), at, 0.2, 'triangle', 0.08);
  if (i % 2) for (const m of tones) tone(midi(m - 12), at, 0.1, 'square', 0.008);
}

// ---------- Ansicht ----------

// line = rote Linie, from = hier kommt die Ware ins Bild, gap = Abstand der Bänder, r = Knopf
function layout() {
  if (isWide()) {
    const z = clamp((H - TOP) / 330, 0.6, 1.2);
    return { z, gap: Math.min(118 * z + 5, W * 0.2), from: TOP + 2, line: H - 92 * z, button: H - 36 * z, r: 30 * z };
  }
  const z = clamp(Math.min(W / 390, (H - TOP) / 540), 0.55, 1.4);
  return { z, gap: Math.min(118 * z, W / 3.2), from: TOP + 42, line: H - 158 * z, button: H - 58 * z, r: 39 * z };
}
const laneX = i => W / 2 + (i - 1) * layout().gap;

function draw() {
  const { z, gap, from, line } = layout();
  const now = battle.phase === 'los' ? -1 : gameTime();
  const beat = stepTime() * 2;
  const pulse = REDUCED_MOTION ? 0 : 1 - mod(now - LEAD, beat) / beat;
  drawClub('', paintClub);
  if (!REDUCED_MOTION) drawLights(now);

  // Bänder laufen genau so schnell wie die Ware
  const speed = (line - from) / ROLL;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, from, W, H - from);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  const stripe = 26 * z;
  LANES.forEach((_, i) => {
    for (let y = from - stripe + mod(now * speed, stripe); y < H; y += stripe) {
      ctx.fillRect(laneX(i) - gap * 0.38, y, gap * 0.76, stripe * 0.36);
    }
  });
  drawLine(pulse);
  drawGoods(now, speed);
  ctx.restore();
  LANES.forEach((_, i) => drawKey(i, now));
  drawWords();
  const wide = isWide();
  const side = (W / 2 - gap * 1.5) / 2;
  if (wide) {
    // quer steht neben den Bändern je eine Figur mit ihren Punkten
    drawDancers(now, side);
    drawPill(String(s.points), TOP + 26, { x: side, size: 21, col: GREEN, bg: '#ffffff' });
    drawPill(String(s.theirs), TOP + 26, { x: W - side, size: 21, col: RED, bg: '#ffffff' });
  } else drawCount([s.points, s.theirs]);
  if (s.series > 4) {
    const [x, y] = wide ? [side, TOP + 68] : [W * 0.75 + 37, TOP + 19];
    drawPill(`Serie ${s.series}`, y, { x, size: 15, col: GOLD });
  }
  drawSplats(line - 150 * z);
}

const drawClub = newBackdrop();

function paintClub(c) {
  const { gap, from } = layout();
  c.fillStyle = linearGradient(c, 0, 0, 0, H, [
    [0, '#1b1446'],
    [1, '#3a1c66'],
  ]);
  c.fillRect(0, 0, W, H);
  LANES.forEach(([col], i) => {
    const x = laneX(i);
    c.fillStyle = '#c3cad6';
    roundRect(c, x - gap * 0.44, from, gap * 0.88, H - from + 20, 14);
    c.fill();
    c.fillStyle = '#23262d';
    c.fillRect(x - gap * 0.38, from, gap * 0.76, H - from);
    c.fillStyle = col;
    c.globalAlpha = 0.34;
    c.fillRect(x - gap * 0.38, from, gap * 0.76, H - from);
    c.globalAlpha = 1;
  });
}

// Scheinwerfer schwenken über die Bühne
function drawLights(now) {
  const swing = Math.sin(now * 1.6) * 0.16;
  for (const [x, a, col] of [
    [0.14, 0.32, 'rgba(255,93,143,.2)'],
    [0.5, 0, 'rgba(255,210,63,.14)'],
    [0.86, -0.32, 'rgba(93,200,255,.2)'],
  ]) {
    const to = W * x + Math.sin(a + swing) * H;
    ctx.fillStyle = col;
    poly(ctx, [
      [W * x, 30],
      [to - W * 0.26, H],
      [to + W * 0.26, H],
    ]);
    ctx.fill();
  }
}

function drawLine(pulse) {
  const { z, gap, line } = layout();
  const [x, w] = [W / 2 - gap * 1.52, gap * 3.04];
  glow(ctx, W / 2, line, gap * 1.6, '#ff3b4e', 0.25 + 0.3 * pulse);
  ctx.fillStyle = '#ff3b4e';
  ctx.fillRect(x, line - 3, w, 6);
  ctx.fillStyle = '#ffd6da';
  ctx.fillRect(x, line - 1, w, 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4 * z;
  LANES.forEach((_, i) => {
    ctx.beginPath();
    ctx.arc(laneX(i), line, (35 + 4 * pulse) * z, 0, 7);
    ctx.stroke();
  });
}

function drawGoods(now, speed) {
  const { z, line, from } = layout();
  const size = 100 * z;
  for (const n of notes) {
    const x = laneX(n.lane);
    if (n.done && n.done !== 'vorbei') {
      // gescannt: leuchtet auf und verschwindet
      const age = (now - n.t) / 0.26;
      if (age > 1) continue;
      ctx.globalAlpha = 1 - age;
      drawStar(ctx, x, line, (44 + 26 * age) * z, 12, n.bad ? '#a3e635' : '#fff1a1', 0.62, 0.1);
      drawWare(n, x, line - 26 * age * z, size * (1 + 0.35 * age));
      ctx.globalAlpha = 1;
      continue;
    }
    const y = line - (n.at - now) * speed;
    if (y < from - size * 0.5 || y > H + size) continue;
    if (n.done) ctx.globalAlpha = 0.4;
    drawWare(n, x, y, size);
    ctx.globalAlpha = 1;
  }
}

// Alle Waren einmal als Bild vorgezeichnet, das spart beim Zeichnen viel Zeit
const sprites = new Map();

function drawWare({ type, bad }, x, y, size) {
  const px = Math.round(100 * layout().z * dpr);
  if (sprites.px !== px) sprites.clear();
  sprites.px = px;
  const key = type + (bad ? '-alt' : '');
  if (!sprites.has(key)) sprites.set(key, paintWare(type, bad, px));
  ctx.drawImage(sprites.get(key), x - size / 2, y - size / 2, size, size);
}

function paintWare(type, bad, px) {
  const c = document.createElement('canvas').getContext('2d');
  c.canvas.width = c.canvas.height = px;
  c.translate(px / 2, px / 2);
  c.scale(px, px);
  paintItem(c, type);
  if (bad) {
    // abgelaufen: grün, mit Schimmel und Fliegen
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(77,124,15,.62)';
    c.fillRect(-0.5, -0.5, 1, 1);
    c.fillStyle = 'rgba(217,249,157,.85)';
    for (const [x, y, r] of [
      [-0.14, -0.06, 0.07],
      [0.12, 0.08, 0.09],
      [0.02, -0.2, 0.05],
      [-0.06, 0.2, 0.06],
    ]) {
      circle(c, x, y, r);
    }
    c.globalCompositeOperation = 'source-over';
    for (const [x, y] of [
      [-0.36, -0.26],
      [0.34, -0.32],
      [0.4, 0.06],
    ]) {
      c.fillStyle = 'rgba(255,255,255,.85)';
      ellipse(c, x - 0.035, y - 0.03, 0.045, 0.022, -0.5);
      c.fill();
      ellipse(c, x + 0.035, y - 0.03, 0.045, 0.022, 0.5);
      c.fill();
      c.fillStyle = '#0b1020';
      circle(c, x, y, 0.032);
    }
  }
  return c.canvas;
}

function drawKey(i, now) {
  const { z, button, r } = layout();
  const x = laneX(i);
  const [col, edge] = LANES[i];
  const down = s.lanes[i].press < 0.11;
  ctx.fillStyle = edge;
  circle(ctx, x, button + 5 * z, r);
  ctx.fillStyle = col;
  circle(ctx, x, button + (down ? 4 * z : 0), r);
  ctx.fillStyle = 'rgba(255,255,255,.4)';
  ellipse(ctx, x - r * 0.25, button - r * 0.38 + (down ? 4 * z : 0), r * 0.42, r * 0.2, -0.4);
  ctx.fill();
  // vor der ersten Ware zeigt eine Hand, wo man tippt
  if (now < LEAD - 0.4 && i === Math.floor(battle.t * 2.2) % 3) drawFinger(ctx, x + 2, button, 40 * z, true);
}

// Perfekt, Gut, Verpasst: zwischen Linie und Knopf, damit man die nächste Ware sieht
function drawWords() {
  const { z, line } = layout();
  s.lanes.forEach(({ word, col, t }, i) => {
    if (t > 0.6) return;
    ctx.globalAlpha = Math.min(1, (0.6 - t) * 5);
    drawRibbon(word, line + (50 - 12 * t) * z, col, {
      x: laneX(i),
      size: 16 * Math.max(0.8, z),
      age: t,
      turn: (i - 1) * 0.05 - 0.04,
    });
    if (word[0] === 'P' && col === PINK && !REDUCED_MOTION) {
      drawNote(ctx, laneX(i) + 38 * z, line - (22 + 90 * t) * z, 22 * z, 0.2, GOLD);
      drawNote(ctx, laneX(i) - 42 * z, line - (8 + 70 * t) * z, 18 * z, -0.2, '#ffffff');
    }
    ctx.globalAlpha = 1;
  });
  if (s.newsT < 1.1) drawRibbon(s.news, line - 150 * z, NAVY, { size: 26 * Math.max(0.8, z), age: s.newsT });
}

// Quer hat es links und rechts Platz: Dort tanzen die beiden
function drawDancers(now, side) {
  const { z } = layout();
  const a = ((now - LEAD) / stepTime() / 2) * Math.PI;
  for (const i of [0, 1]) {
    const hop = REDUCED_MOTION ? 0 : Math.abs(Math.sin(a));
    const y = H - 62 * z;
    drawFigure(i, i ? W - side : side, y - hop * 16 * z, 40 * z, {
      turn: REDUCED_MOTION ? 0 : Math.sin(a) * 0.16,
      shadow: y + 46 * z,
    });
  }
}

export const beat = {
  name: 'Kassen-Beat',
  goal: 'Wer scannt besser im Takt?',
  how: [
    'Tipp auf das Band, wenn die Ware auf der roten Linie ist',
    'Genau im Takt gibt es 2 Punkte, knapp daneben 1',
    '15 am Stück: Joghurt für die andere Person!',
  ],
  rules: {
    turbo: { n: 'Disco-Tempo', t: 'Die Musik läuft viel schneller' },
    doppel: { n: 'Doppelpack', t: 'Oft kommen zwei Waren gleichzeitig' },
    alt: { n: 'Abgelaufen', t: 'Grüne Ware mit Fliegen nicht scannen, das gibt 2 Punkte Abzug' },
  },
  icon(c) {
    LANES.forEach(([col], i) => {
      c.fillStyle = '#23262d';
      roundRect(c, -30 + i * 21, -28, 18, 56, 5);
      c.fill();
      c.fillStyle = col;
      circle(c, -21 + i * 21, 18, 8);
    });
    c.fillStyle = '#ff3b4e';
    c.fillRect(-32, 1, 64, 4);
    drawNote(c, -21, -8, 17, 0, '#ffffff');
    drawNote(c, 0, 5, 19, 0, GOLD);
    drawNote(c, 21, -12, 15, 0, '#ffffff');
  },
  plan,
  start,
  update,
  draw,
  receive,
  foeDone: d => (s.theirs = d.n),
  down(x, y) {
    wipe(x, y);
    tapLane(clamp(Math.round((x - W / 2) / layout().gap) + 1, 0, 2));
  },
  move: (x, y) => wipe(x, y),
  key(e) {
    const lane = { ArrowLeft: 0, a: 0, 1: 0, ArrowDown: 1, ArrowUp: 1, s: 1, 2: 1, ArrowRight: 2, d: 2, 3: 2 }[e.key];
    if (lane === undefined || e.repeat) return;
    e.preventDefault();
    tapLane(lane);
  },
  patience: 8,
  peek: () => ({ s, notes, laneX, button: layout().button }),
  compare: (a, b) => b.n - a.n || b.c - a.c,
  nothing: { n: 0, c: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'beat',
  musicLevel: () => 1,
};
