// BeddlBattle: Fangen. Ein Einkauf fliegt hin und her, jedes Mal schneller. Wer ihn nicht fängt, bekommt ihn ins Gesicht.
// Ob gefangen, entscheidet immer das Handy der fangenden Person. So spielt die Verzögerung der Leitung keine Rolle.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, randomOf } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W } from '../kern/leinwand.js';
import { shakeBy, burst } from '../kern/effekte.js';
import { arpeggio, beep, noiseHit, audio } from '../ton/ton.js';
import { circle, drawText } from '../zeichnen/formen.js';
import { drawWare } from '../zeichnen/einkauf.js';
import { GOLD, PINK, TOP, drawFigure, drawPill, drawRibbon, drawShop, fitText, nameOf, shopView } from './bild.js';
import { decide, isHost, round2, send } from './runde.js';

const POINTS = 3;
const FLIGHT = 1.05; // s, der erste Wurf
const FASTER = 0.88; // jeder Treffer macht den nächsten Flug so viel kürzer
const FASTEST = 0.42;
const PERFECT_WINDOW = 0.07;
const PERFECT = 0.82; // ein perfekter Fang gibt dem nächsten Wurf Tempo
const LOCK = 0.3; // s nach einem Tipp, der zu früh kam
const SERVE = 1; // s Pause nach einem Punkt
const TEMPI = [0.82, 1, 1.24]; // flacher, normaler und hoher Wurf
const ARCS = [0.12, 0.3, 0.52]; // so hoch fliegen sie
const WARES = ['apfel', 'joghurt', 'eier', 'wc'];
const COLS = {
  apfel: ['#e63946', '#fff4d6', '#ff8c8c'],
  joghurt: ['#ffd9ea', '#ffffff', '#ff9acb'],
  eier: ['#ffd23f', '#ffffff', '#fff1b8'],
  wc: ['#ffffff', '#dfe5ee', '#f4f6fa'],
  chili: ['#e8262a', '#ff8c1a', '#ffd23f'],
  melone: ['#e63946', '#63c05a', '#ff8c8c'],
};

let s = null;

const goodWindow = () => Math.max(0.05, 0.2 - 0.013 * s.hits) * (battle.rule === 'melone' ? 0.65 : 1);
const tempoOf = n => +battle.plan.tempo[n % battle.plan.tempo.length];
const wareOf = () => battle.plan.wares[(s.points[0] + s.points[1]) % battle.plan.wares.length];
// fängt bei diesem Flug mein Handy?
const mineToCatch = n => (n % 2 === 0) === (battle.plan.host === isHost());

function plan({ rule }) {
  return {
    host: Math.random() < 0.5, // wer den ersten Wurf fangen muss
    tempo: Array.from({ length: 60 }, () => Math.floor(Math.random() * 3)).join(''),
    wares: Array.from({ length: 2 * POINTS }, () => rule || randomOf(WARES)),
  };
}

// Flugzeit für Flug n: jeder Treffer macht schneller, dazu ein zufälliges Tempo
function flightTime(n, perfect) {
  const k = { chili: 0.76, melone: 1.22 }[battle.rule] || 1;
  return round2(Math.max(FASTEST, FLIGHT * FASTER ** s.hits) * TEMPI[tempoOf(n)] * k * (perfect ? PERFECT : 1));
}

function start() {
  s = {
    n: -1, // Nummer des Flugs
    t: 0, // so lange fliegt es schon
    T: 1, // Flugzeit
    hits: 0,
    state: 'pause', // pause, flug, vorbei
    wait: 0.7,
    lock: 0,
    points: [0, 0],
    lag: 0.12, // so lange braucht eine Nachricht hin und zurück
    from: null, // Startpunkt des Flugs, wenn er mitten in der Luft umkehrt
    catchT: [9, 9], // seit dem letzten Fang
    splat: [9, 9], // seit dem letzten Treffer ins Gesicht
    ware: 'apfel',
    note: '',
    noteT: 9,
    over: false,
  };
}

function go() {
  s.ware = wareOf();
}

const toMe = () => mineToCatch(s.n);

function fly(n, T) {
  Object.assign(s, { n, T, t: 0, state: 'flug', lock: 0, ware: wareOf() });
  beep(500 + s.hits * 30, 0.16, 'sine', 0.06, 240);
}

// Diese Seite wirft Flug n
function throwNext(n, perfect) {
  const T = flightTime(n, perfect);
  send({ w: n, T, h: s.hits, q: +perfect });
  fly(n, T);
}

function say(txt) {
  s.note = txt;
  s.noteT = 0;
}

function tap() {
  if (battle.phase !== 'spiel' || s.over || s.state !== 'flug' || !toMe() || s.lock > 0) return;
  const d = s.t - s.T;
  if (Math.abs(d) <= goodWindow()) {
    const perfect = Math.abs(d) <= PERFECT_WINDOW;
    s.catchT[0] = 0;
    s.hits++;
    if (perfect) {
      say('Perfekt!');
      arpeggio([988, 1319, 1760], 50, 0.06);
    } else beep(880, 0.08, 'triangle', 0.08, 1320);
    buzz(20);
    throwNext(s.n + 1, perfect);
  } else if (d < 0) {
    s.lock = LOCK;
    say('Zu früh!');
    beep(180, 0.1, 'square', 0.04);
  }
}

// Punkt für i (0 = ich): Die andere Person hat nicht gefangen
function score(i) {
  s.points[i]++;
  s.hits = 0;
  s.state = 'pause';
  s.wait = SERVE;
  s.splat[1 - i] = 0;
  const { k, gy } = shopView();
  burst(spotOf(1 - i)[0], gy - 60 * k, COLS[s.ware], 16);
  shakeBy(i ? 0.35 : 0.15);
  if (audio) noiseHit(audio.currentTime + 0.01, 900, 0.16, 0.16, 'lowpass');
  if (i) buzz(90);
  else arpeggio([660, 880, 1175], 70, 0.05);
  if (s.points[i] >= POINTS) {
    s.over = true;
    if (isHost()) decide(!i, { n: s.points[0] }, { n: s.points[1] });
  }
}

function update(dt) {
  for (const list of [s.catchT, s.splat]) list.forEach((t, i) => (list[i] = t + dt));
  s.noteT += dt;
  s.lock = Math.max(0, s.lock - dt);
  s.t += dt;
  if (battle.phase !== 'spiel' || s.over) return;
  if (s.state === 'pause') {
    s.wait -= dt;
    // wer nicht gefangen hat, wirft neu an; den ersten Wurf macht, wer ihn nicht fangen muss
    if (s.wait <= 0 && !mineToCatch(s.n + 1)) throwNext(s.n + 1, false);
  } else if (toMe() && s.t > s.T + goodWindow()) {
    send({ x: s.n });
    score(1);
  }
}

function receive(d) {
  if (d.w > s.n) {
    // Das Gegenüber hat gefangen und wirft zurück. Daraus ergibt sich auch, wie lange Nachrichten brauchen
    if (s.state === 'flug') {
      s.lag += (clamp(s.t - s.T, 0, 0.8) - s.lag) * 0.4;
      s.catchT[1] = 0;
      if (d.q) say(`${battle.foe.n}: perfekt!`);
    }
    s.hits = +d.h || 0;
    fly(d.w, clamp(+d.T || 1, 0.2, 3));
  } else if (d.x === s.n && s.state === 'flug') score(0);
}

// ---------- Zeichnen ----------

const spotOf = i => {
  const { k, gy } = shopView();
  const d = Math.min(W / 2 - 58 * k, 190 * k);
  return [W / 2 + (i ? d : -d), gy + 34 * k];
};

// Wo ist der Einkauf gerade? u = 0 beim Werfen, 1 beim Fangen
function wareAt(u) {
  const { k, gy } = shopView();
  const mine = toMe();
  const [ax, bx] = mine ? [spotOf(1)[0], spotOf(0)[0]] : [spotOf(0)[0], spotOf(1)[0]];
  const reach = 40 * k * (mine ? 1 : -1);
  const y0 = gy - 62 * k;
  const high = ARCS[tempoOf(s.n)] * (battle.rule === 'melone' ? 1.2 : 1) * Math.min(gy - TOP, 520 * k);
  const x = ax - reach + (bx + reach - ax + reach) * u;
  return [x, y0 - 4 * high * u * (1 - Math.min(u, 1))];
}

function drawPlayer(i) {
  const { k, gy } = shopView();
  const [x, foot] = spotOf(i);
  const hit = s.splat[i] < 0.9;
  const pop = Math.max(0, 1 - s.catchT[i] / 0.22);
  const lean = (i ? -1 : 1) * (pop * 0.28 - (hit ? 0.35 * Math.max(0, 1 - s.splat[i] / 0.9) : 0));
  const hop = REDUCED_MOTION ? 0 : Math.abs(Math.sin((battle.t + i * 0.4) * 5)) * 3 * k;
  drawFigure(i, x, foot - 58 * k - hop, 46 * k, { turn: lean, sx: 1 + pop * 0.12, sad: hit, shadow: foot + 6 * k });
  if (hit) {
    // Kleckse im Gesicht
    ctx.globalAlpha = clamp((0.9 - s.splat[i]) / 0.3, 0, 1);
    const cols = COLS[s.ware];
    for (const [dx, dy, r, c] of [
      [-10, -22, 17, 0],
      [14, -12, 13, 1],
      [-4, 4, 11, 2],
      [18, -30, 8, 0],
      [-24, -4, 7, 1],
    ]) {
      ctx.fillStyle = cols[c];
      circle(ctx, x + dx * k, foot - 58 * k + dy * k, r * k);
    }
    ctx.globalAlpha = 1;
  }
  fitText(nameOf(i), x, gy + 66 * k, 17 * k, Math.min(130 * k, 2 * Math.min(x, W - x) - 12), '#14213d');
  for (let n = 0; n < POINTS; n++) {
    ctx.fillStyle = n < s.points[i] ? GOLD : 'rgba(20,33,61,.22)';
    circle(ctx, x + (n - 1) * 18 * k, gy + 88 * k, 7 * k);
  }
}

// Der Ring wird enger: ist er so gross wie der innere Kreis, ist der richtige Moment
function drawRing(x, y, k) {
  const left = s.T - s.t;
  const now = Math.abs(left) <= goodWindow();
  const r = 34 * k;
  ctx.strokeStyle = now ? '#39c983' : 'rgba(255,255,255,.95)';
  ctx.lineWidth = 6 * k;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.stroke();
  ctx.strokeStyle = s.lock > 0 ? '#8a93a5' : now ? '#39c983' : PINK;
  ctx.lineWidth = 5 * k;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(r * 0.6, r + left * 120 * k), 0, 7);
  ctx.stroke();
}

function draw() {
  const view = shopView();
  const { k, gy } = view;
  drawShop(view);
  drawPlayer(1);
  drawPlayer(0);
  if (s.state === 'flug' && battle.phase !== 'los') {
    const mine = toMe();
    // was von mir wegfliegt, braucht so viel länger, wie die Antwort unterwegs ist
    const u = mine ? s.t / s.T : Math.min(1, s.t / (s.T + s.lag));
    const [x, y] = wareAt(u);
    if (mine) {
      const [cx, cy] = wareAt(1);
      drawRing(cx, cy, k);
    }
    const r = (s.ware === 'melone' ? 27 : 21) * k;
    ctx.fillStyle = 'rgba(20,33,61,.18)';
    ctx.beginPath();
    ctx.ellipse(x, gy + 40 * k, r * 0.9, r * 0.22, 0, 0, 7);
    ctx.fill();
    drawWare(ctx, s.ware, x, y, r, s.t * (mine ? -7 : 7));
  }
  if (s.hits > 1) drawText(`${s.hits} Mal gefangen`, W / 2, TOP + 24, 19 * k, '#14213d', '#ffffff');
  if (s.noteT < 0.8) {
    drawRibbon(s.note, TOP + 74 * k, s.note === 'Zu früh!' ? '#69738a' : '#1f9d55', { size: 26 * k, age: s.noteT });
  }
  if (battle.phase === 'spiel' && !s.over) {
    const label =
      s.state !== 'flug' ? 'Bereit machen …' : toMe() ? 'Tippen, wenn der Ring passt!' : `${battle.foe.n} fängt …`;
    drawPill(label, gy + 146 * k, { size: 19 * k, bg: toMe() && s.state === 'flug' ? '#1f6fd1' : undefined });
  }
}

export const fangen = {
  name: 'Fangen',
  label: 'Fangen',
  goal: 'Wer holt zuerst 3 Punkte?',
  how: [
    'Tippen, wenn der Ring auf den Kreis passt',
    'Jeder Wurf fliegt schneller',
    'Nicht gefangen? Platsch, Punkt für den anderen!',
  ],
  rules: {
    chili: { n: 'Scharfe Chili', t: 'Sie fliegt viel schneller' },
    melone: { n: 'Schwere Melone', t: 'Fliegt hoch und ist schwer zu fangen' },
  },
  icon: c => drawWare(c, 'chili', 0, 0, 24, 0.2),
  plan,
  start,
  go,
  update,
  draw,
  receive,
  tap,
  key(e) {
    if (e.key !== ' ' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) tap();
  },
  // geworfen und lange keine Antwort
  waiting: () => (s.state === 'flug' && !toMe() && s.t > s.T + 2.5) || (s.state === 'pause' && s.wait < -2.5),
  compare: () => 0,
  nothing: { n: 0 },
  describe: d => `${d.n} ${d.n === 1 ? 'Punkt' : 'Punkte'}`,
  brief: d => d.n,
  track: () => 'battle',
  musicLevel: () => Math.min(8, 2 + s.hits),
};
