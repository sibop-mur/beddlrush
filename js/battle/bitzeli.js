// BeddlBattle: Bitzeli meh. Beide stehen an der Frischtheke und schneiden dasselbe Stück an. Wer näher an der Bestellung ist, holt den Punkt.
// Jedes Handy schickt nur, wo es geschnitten hat. Das Gewicht rechnen beide selber aus der Form.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, pickSome } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { confetti } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { circle, drawSignText, drawText, ellipse, linearGradient, poly, roundRect } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import {
  BLUE,
  GREEN,
  NAVY,
  RED,
  TOP,
  charOf,
  drawPill,
  drawPoints,
  drawRibbon,
  drawShop,
  drawTimeBar,
  isWide,
  lookOf,
  nameOf,
} from './bild.js';
import { drawCheese, drawSpeech } from './requisiten.js';
import { WARES, drawSlice, heightAt, shareRight } from './theke.js';
import { asPoints, clock, decide, isHost, send } from './runde.js';

const POINTS = 3;
const TIME = 10; // s zum Schneiden
const HOLD = 0.18; // s: Kürzer antippen schneidet noch nicht
const COUNT = 0.9; // s, so lange zählt die Waage hoch
const JUDGE = 1.3; // s, dann ist klar, wer näher war
const SHOW = 3.1;
const WRAP = 2.4; // s, dann liegt mit der Sonderregel das Papier darüber
const EDGE = 0.04; // so nah am Rand kann man nicht schneiden
const SMALL = 0.52; // so viel kleiner liegen die Stücke auf der Waage

let s = null;

// ---------- Ablauf ----------

function plan() {
  // zuerst jede Ware einmal, dann noch eine Runde für lange Spiele
  const keys = [...pickSome(Object.keys(WARES)), ...pickSome(Object.keys(WARES))];
  const jobs = keys.map(key => {
    const total = 10 * Math.round(30 + Math.random() * 65);
    const want = 10 * Math.round((total * (0.18 + Math.random() * 0.6)) / 10);
    return [key, total, want, +(Math.random() < 0.5)];
  });
  return { jobs };
}

const newRun = nr => ({
  nr,
  state: 'schneidet', // schneidet, zeigt
  t: 0, // seit Beginn dieses Zustands
  left: TIME,
  at: 0.5, // hier ist das Messer, 0 = links
  finger: null,
  heldT: 0,
  cuts: [null, null], // { at, g, t }
  winner: -2, // 0 = ich, 1 = das Gegenüber, -1 = niemand
});

function start() {
  s = { points: [0, 0], news: {}, ...newRun(0) };
}

function job() {
  const [key, total, want, flip] = battle.plan.jobs[s.nr];
  return { key, total, want, flip: !!flip };
}

function gramsAt(at) {
  const { key, total, flip } = job();
  return Math.max(1, Math.round(total * shareRight(key, flip, at)));
}

function update(dt) {
  s.t += dt;
  for (const c of s.cuts) if (c) c.t += dt;
  if (battle.phase !== 'spiel') return;
  if (s.state === 'zeigt') {
    if (s.t >= JUDGE && s.winner === -2) judge();
    if (s.t >= SHOW) next();
    return;
  }
  const before = Math.ceil(s.left);
  s.left -= dt / battle.speed; // schauen darf man auch im schnelleren Finale gleich lang
  if (!s.cuts[0]) {
    if (s.finger !== null) s.heldT += dt / battle.speed;
    if (battle.rule === 'messer') s.at = 0.5 + 0.45 * Math.sin(swing());
    if (s.left < 3 && Math.ceil(s.left) < before && s.left > 0) beep(880, 0.06, 'square', 0.04);
    if (s.left <= 0) cut();
  }
  const theirs = s.news[s.nr];
  if (!s.cuts[0] || theirs === undefined || s.cuts[0].t < COUNT) return;
  s.cuts[1] = { at: theirs, g: gramsAt(theirs), t: 0 };
  s.state = 'zeigt';
  s.t = 0;
}

// Zittermesser: schwingt hin und her, mit jedem Durchgang etwas schneller
const swing = () => clock() * battle.speed * (1.9 + 0.25 * s.nr) + s.nr;

function cut() {
  if (s.cuts[0]) return;
  const at = clamp(Math.round(s.at * 1000) / 1000, EDGE, 1 - EDGE);
  s.at = at;
  s.finger = null;
  s.cuts[0] = { at, g: gramsAt(at), t: 0 };
  send({ w: [s.nr, at] });
  if (audio) {
    noiseHit(audio.currentTime + 0.01, 3800, 0.09, 0.12, 'highpass');
    noiseHit(audio.currentTime + 0.1, 500, 0.08, 0.18, 'lowpass');
  }
  beep(170, 0.12, 'triangle', 0.12, 90);
}

const off = i => Math.abs(s.cuts[i].g - job().want);
// strenger Kunde: Zu wenig darf es nicht sein
const counts = i => battle.rule !== 'streng' || s.cuts[i].g >= job().want;

function judge() {
  const [a, b] = [0, 1].map(i => (counts(i) ? off(i) : Infinity));
  s.winner = a === b ? -1 : a < b ? 0 : 1;
  if (s.winner < 0) {
    beep(400, 0.25, 'triangle', 0.07, 330);
    return;
  }
  s.points[s.winner]++;
  if (s.winner) {
    beep(300, 0.3, 'triangle', 0.08, 180);
    buzz(60);
  } else arpeggio([784, 1047, 1568], 70, 0.06);
  if (!off(0)) confetti();
}

function next() {
  const [a, b] = s.points;
  // legen beide das Handy weg, sind alle Schnitte gleich: Dann ist nach dem letzten Auftrag trotzdem Schluss
  if (Math.max(a, b) < POINTS && s.nr + 1 < battle.plan.jobs.length) Object.assign(s, newRun(s.nr + 1));
  else if (isHost()) decide(a === b ? Math.random() < 0.5 : a > b, { n: a }, { n: b });
}

function receive({ w }) {
  if (w) s.news[w[0]] = clamp(+w[1] || 0, EDGE, 1 - EDGE);
}

// ---------- Messer führen ----------

const free = () => battle.phase === 'spiel' && s.state === 'schneidet' && !s.cuts[0];

function aim(x) {
  const { board } = layout();
  const { w } = WARES[job().key];
  s.at = clamp((x - board.x) / board.k / w + 0.5, EDGE, 1 - EDGE);
}

function down(x, y, finger) {
  if (!free()) return;
  if (battle.rule === 'messer') cut();
  else if (s.finger === null) {
    s.finger = finger;
    s.heldT = 0;
    aim(x);
  }
}

function move(x, y, finger) {
  if (free() && finger === s.finger) aim(x);
}

function up(finger) {
  if (!free() || finger !== s.finger) return;
  s.finger = null;
  if (s.heldT > HOLD) cut();
}

function key(e) {
  if (!free()) return;
  const step = { ArrowLeft: -0.015, ArrowRight: 0.015 }[e.key];
  if (step && battle.rule !== 'messer') s.at = clamp(s.at + step, EDGE, 1 - EDGE);
  else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) cut();
}

// ---------- Zeichnen ----------

// Hochkant liegt das Brett über den Waagen, quer links daneben. x = Mitte, y = Boden, k = Pixel pro Einheit
function layout() {
  if (isWide()) {
    const k = Math.min((H - TOP) / 236, W / 760);
    const y = H - 34 * k;
    const right = W * 0.75;
    return {
      gy: y - 40 * k,
      board: { x: W * 0.27, y, k },
      seller: { x: W * 0.06 + 20 * k, y: y - 96 * k, k },
      note: { x: right, y: TOP + 62 * k, k: 0.86 * k },
      scales: [-1, 1].map(d => ({ x: right + d * 88 * k, y: H - 74 * k, k: 0.92 * k })),
      points: { x: W * 0.27, y: TOP + 20 },
      news: { x: W * 0.27, y: y - 52 * k, size: 17 },
      time: { x: W * 0.27, y: H - 22, bar: 17 },
    };
  }
  const k = Math.min(W / 390, (H - TOP) / 536);
  const top = TOP + (H - TOP - 536 * k) * 0.5;
  const mid = W / 2;
  return {
    gy: top + 316 * k,
    board: { x: mid - 8 * k, y: top + 362 * k, k },
    seller: { x: mid - 134 * k, y: top + 216 * k, k },
    note: { x: mid + 128 * k, y: top + 100 * k, k },
    scales: [-1, 1].map(d => ({ x: mid + d * 94 * k, y: top + 458 * k, k })),
    points: { x: mid, y: TOP + 19 },
    say: { x: mid - 58 * k, y: top + 62 * k },
    news: { x: mid, y: top + 316 * k, size: 22 },
    time: { x: mid, y: top + 408 * k, bar: 21 },
  };
}

const at = ({ x, y, k }, paint) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  paint();
  ctx.restore();
};

const hatLook = i => ({ ...lookOf(i), hat: 'koch', wear: 'schuerze' });

function drawCounter({ gy, board, seller }) {
  drawShop({ k: board.k, gy: gy - 90 * board.k });
  const sad = s.winner === 1;
  at(seller, () => {
    ctx.scale(50, 50);
    drawChar(ctx, charOf(0), sad, hatLook(0));
  });
  ctx.fillStyle = linearGradient(ctx, 0, gy, 0, H, [
    [0, '#b9824a'],
    [1, '#8d5a28'],
  ]);
  ctx.fillRect(0, gy, W, H - gy);
  ctx.fillStyle = '#e0b277';
  ctx.fillRect(0, gy, W, 8 * board.k);
}

function drawBoard({ board }) {
  const { key: ware, flip } = job();
  const { w } = WARES[ware];
  const cutAt = s.cuts[0];
  at(board, () => {
    ctx.fillStyle = 'rgba(60,34,8,.3)';
    roundRect(ctx, -172, 4, 356, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#e9c48f';
    roundRect(ctx, -176, -9, 356, 28, 13);
    ctx.fill();
    ctx.fillStyle = '#d3a468';
    ctx.fillRect(-160, 8, 326, 4);
    ctx.save();
    ctx.translate(-w / 2, 0);
    if (!cutAt) drawSlice(ctx, ware, flip, 0, 1);
    else {
      drawSlice(ctx, ware, flip, 0, cutAt.at);
      // das Stück bleibt kurz liegen und wandert dann auf die Waage
      if (cutAt.t < 0.28) {
        const u = clamp((cutAt.t - 0.08) / 0.2, 0, 1);
        ctx.translate(12 * u, 0);
        drawSlice(ctx, ware, flip, cutAt.at, 1);
      }
    }
    ctx.restore();
    const paper = battle.rule === 'papier' && !cutAt ? clamp((s.t / battle.speed - WRAP) / 0.3, 0, 1) : 0;
    if (paper > 0) drawWrap(w, paper);
    if (battle.phase === 'spiel' || battle.phase === 'los') drawKnife(w, ware, flip, cutAt);
  });
}

// Einwickelpapier: Darunter sieht man die Form nicht mehr
function drawWrap(w, u) {
  const [x, y] = [-w / 2 - 16, -152];
  const h = 156 * u;
  ctx.fillStyle = '#fffaf0';
  poly(ctx, [
    [x, y],
    [x + w + 50, y - 6],
    [x + w + 46, y + h],
    [x + 3, y + h - 3],
  ]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let r = 0; r < 5; r++) {
    for (let q = 0; q < 9; q++) {
      const c = (q + r) % 2 ? '#ffd9b0' : '#cfe0f5';
      drawSignText(ctx, 'BR', x + 22 + q * 44 + (r % 2) * 22, y + 20 + r * 34, 13, 40, c);
    }
  }
  ctx.restore();
  ctx.strokeStyle = '#c9b68c';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawKnife(w, ware, flip, cutAt) {
  const x = (s.at - 0.5) * w;
  const high = battle.rule === 'papier' && s.t / battle.speed > WRAP ? 150 : heightAt(ware, flip, s.at) + 22;
  if (cutAt && cutAt.t > 0.7) return;
  // fährt beim Schneiden bis aufs Brett hinunter
  const chop = cutAt ? Math.min(1, cutAt.t / 0.08) : 0;
  const lift = -high - 10 + chop * (high + 6);
  if (!cutAt) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.setLineDash([3, 9]);
    ctx.beginPath();
    ctx.moveTo(x, -high);
    ctx.lineTo(x, -2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.save();
  ctx.translate(x, lift);
  if (cutAt) ctx.globalAlpha = clamp((0.7 - cutAt.t) / 0.3, 0, 1);
  // Klinge schaut nach unten, der Griff nach oben rechts
  ctx.fillStyle = linearGradient(ctx, 0, -46, 0, 0, [
    [0, '#aab4c3'],
    [0.6, '#eef3f9'],
    [1, '#ffffff'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-62, -30);
  ctx.quadraticCurveTo(-40, 0, 0, 0);
  ctx.lineTo(34, 0);
  ctx.lineTo(34, -34);
  ctx.lineTo(-58, -34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5b6475';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#2c313a';
  roundRect(ctx, 34, -36, 58, 19, 8);
  ctx.fill();
  ctx.fillStyle = '#c9d2de';
  for (const q of [48, 63, 78]) circle(ctx, q, -26.5, 2.4);
  ctx.restore();
}

// Was der Kunde möchte
function drawOrder({ note }) {
  const { key: ware, total, want } = job();
  const pop = REDUCED_MOTION || s.t > 0.3 || s.state !== 'schneidet' ? 1 : 0.6 + (s.t / 0.3) * 0.4;
  at(note, () => {
    ctx.rotate(0.05);
    ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(20,33,61,.25)';
    roundRect(ctx, -60, -42, 122, 112, 8);
    ctx.fill();
    ctx.fillStyle = '#fffdf3';
    roundRect(ctx, -63, -47, 122, 112, 8);
    ctx.fill();
    drawSignText(ctx, battle.rule === 'streng' ? 'Mindestens' : 'Bestellt', -2, -28, 11, 100, '#5b6475');
    drawSignText(ctx, `${want} g`, -2, 0, 25, 108, battle.rule === 'streng' ? RED : NAVY);
    drawSignText(ctx, `${WARES[ware].n}, bitte`, -2, 27, 10, 106, '#5b6475');
    drawSignText(ctx, `Ganz: ${total} g`, -2, 48, 11, 106, NAVY);
    ctx.fillStyle = RED;
    circle(ctx, -2, -47, 7);
  });
}

// Waage von i mit Stück
function drawScale(place, i) {
  const c = s.cuts[i];
  const { key: ware, flip } = job();
  const { w } = WARES[ware];
  at(place, () => {
    ctx.fillStyle = 'rgba(30,16,2,.28)';
    ellipse(ctx, 0, 56, 84, 9);
    ctx.fill();
    ctx.fillStyle = linearGradient(ctx, 0, 0, 0, 56, [
      [0, '#dfe5ee'],
      [1, '#a9b4c6'],
    ]);
    poly(ctx, [
      [-60, 4],
      [60, 4],
      [74, 56],
      [-74, 56],
    ]);
    ctx.fill();
    const sink = c && c.t > 0.28 && c.t < 0.5 ? 3 * Math.sin((c.t - 0.28) * 14) : 0;
    ctx.fillStyle = '#8a93a5';
    roundRect(ctx, -80, -7 + sink, 160, 13, 6);
    ctx.fill();
    ctx.fillStyle = '#eef2f8';
    roundRect(ctx, -80, -7 + sink, 160, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#0d1526';
    roundRect(ctx, -52, 13, 104, 33, 8);
    ctx.fill();
    let txt = i && s.news[s.nr] === undefined ? '…' : i && !c ? 'fertig' : '0 g';
    if (c) {
      txt = `${Math.round(c.g * (REDUCED_MOTION ? 1 : 1 - (1 - clamp((c.t - 0.25) / (COUNT - 0.25), 0, 1)) ** 3))} g`;
    }
    const good = c && c.t > COUNT && s.winner === i;
    drawSignText(ctx, txt, 0, 30, 18, 96, good ? '#5dff9b' : i ? '#9fd0ff' : '#ffb35c');
    drawText(nameOf(i), 0, 70, 15, '#ffffff', NAVY);
    if (!c || c.t < 0.28) return;
    // springt von oben auf den Teller
    const fall = REDUCED_MOTION ? 0 : Math.max(0, 0.42 - c.t) * 220;
    ctx.translate((-SMALL * w * (c.at + 1)) / 2, -7 + sink - fall);
    ctx.scale(SMALL, SMALL);
    drawSlice(ctx, ware, flip, c.at, 1);
  });
}

function sellerSays() {
  const c = s.cuts[0];
  if (!c || c.t < COUNT) return s.nr ? 'Wer ist der Nächste?' : 'Was darf es sein?';
  const d = c.g - job().want;
  if (!d) return 'Punktlandung!';
  if (d > 0) return 'Dörfs es bitzeli meh si?';
  return 'Es bitzeli weniger, gäll?';
}

function drawNews({ news, time }) {
  if (s.state === 'schneidet') {
    if (s.cuts[0]) {
      if (s.cuts[0].t > COUNT) drawPill(`${nameOf(1)} schneidet noch …`, time.y, { x: time.x, size: 16 });
      return;
    }
    const n = Math.ceil(s.left);
    const hint = battle.rule === 'messer' ? 'Tippen = schneiden' : 'Ziehen, dann loslassen = schneiden';
    drawPill(n <= 3 ? `Noch ${n} …` : hint, time.y, {
      x: time.x,
      size: n <= 3 ? 19 : 15,
      bg: n <= 3 ? RED : undefined,
    });
    drawTimeBar(time.x, time.y + time.bar, 200, s.left / TIME, { h: 5, bg: 'rgba(20,33,61,.45)' });
    return;
  }
  if (s.winner === -2) return;
  const [mine, theirs] = [0, 1].map(i => s.cuts[i].g - job().want);
  let txt = `Näher dran! ${off(0)} g gegen ${off(1)} g`;
  let col = GREEN;
  if (s.winner === 1) [txt, col] = [`${nameOf(1)} ist näher: ${off(1)} g gegen ${off(0)} g`, RED];
  if (s.winner < 0) {
    [txt, col] = [mine < 0 && theirs < 0 && battle.rule === 'streng' ? 'Beide zu wenig!' : 'Genau gleich nah!', BLUE];
  }
  if (s.winner === 0 && !off(0)) txt = 'Auf das Gramm genau!';
  if (battle.rule === 'streng' && s.winner >= 0 && !counts(1 - s.winner)) {
    txt = s.winner ? 'Zu wenig: Punkt für ' + nameOf(1) : `${nameOf(1)} hat zu wenig!`;
  }
  ctx.save();
  ctx.translate(news.x - W / 2, 0);
  drawRibbon(txt, news.y, col, { size: news.size, age: s.t - JUDGE, turn: -0.02 });
  ctx.restore();
}

function draw() {
  const place = layout();
  drawCounter(place);
  drawPoints(s.points, POINTS, place.points.y, place.points.x);
  drawOrder(place);
  place.scales.forEach((p, i) => drawScale(p, i));
  drawBoard(place);
  if (!isWide()) {
    const { board, say, seller } = place;
    at({ ...say, k: board.k }, () => {
      const tip = [(seller.x - say.x) / board.k + 12, (seller.y - say.y) / board.k - 78];
      drawSpeech(ctx, sellerSays(), 0, 0, 18, ...tip, NAVY, 0.3);
    });
  }
  drawNews(place);
}

const RULES = {
  messer: { n: 'Zittermesser', t: 'Das Messer schwingt von selber: Tippen schneidet' },
  papier: { n: 'Eingepackt', t: 'Nach zwei Sekunden liegt Papier darüber: Merk dir die Form' },
  streng: { n: 'Strenger Kunde', t: 'Zu wenig zählt nicht, es muss mindestens so viel sein' },
};

export const bitzeli = {
  name: 'Bitzeli meh',
  goal: 'Wer schneidet genauer ab?',
  how: [
    'Schau auf den Zettel: So viel Gramm sind bestellt',
    'Zieh das Messer und lass los',
    'Das Stück rechts kommt auf die Waage',
  ],
  rules: RULES,
  icon(c) {
    drawCheese(c, -9, 6, 24);
    c.save();
    c.translate(18, 8);
    c.rotate(0.12);
    drawCheese(c, 0, 0, 13);
    c.restore();
    c.strokeStyle = NAVY;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.setLineDash([1, 6]);
    c.beginPath();
    c.moveTo(9, -24);
    c.lineTo(9, 24);
    c.stroke();
    c.setLineDash([]);
  },
  plan,
  start,
  update,
  draw,
  receive,
  down,
  move,
  up,
  key,
  waiting: () => s.state === 'schneidet' && !!s.cuts[0] && s.left < -1.5,
  peek: () => ({ s, job, gramsAt, layout, width: () => WARES[job().key].w }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'markt',
  musicLevel: () => clamp(2 + s.points[0] + s.points[1], 2, 7),
};
