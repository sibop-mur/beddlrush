// BeddlBattle: Päärli. Memory mit den Figuren aus dem Spiel: Abwechselnd zwei Karten umdrehen, ein Päärli gehört dem, der es findet.
// Zwei Karten zeigen den Detektiv, der beendet den Zug. Wer an der Reihe ist, schickt jede Karte, beide Handys rechnen
// daraus denselben Stand.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, hash } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, beep, whistle } from '../ton/ton.js';
import { CHARS } from '../fortschritt/profil.js';
import { linearGradient, roundRect, drawTextOn } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { paintDetective } from '../waegelirase/detektiv.js';
import { GREEN, NAVY, RED, TOP, drawPoints, drawRibbon, iconOf, inside } from './bild.js';
import { newBackdrop } from './arena.js';
import { drawSpeech } from './requisiten.js';
import { decide, isHost, send } from './runde.js';

const PAIRS = 7;
const GOAL = 4;
const COP = 'detektiv';
const TIME = 7; // s für den ersten Griff
const SECOND = 5; // s, die danach mindestens noch bleiben
const FLIP = 0.26; // s
const SHOW = { paar: 0.8, falsch: 1.2, [COP]: 1.7 }; // so lange bleiben die Karten danach offen
const SWAP = 0.9;
const PEEK = 2.6; // kurzer Blick am Anfang

let s = null;

// ---------- Auslosen (Gastgeber) ----------

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function plan() {
  const some = shuffle(Object.keys(CHARS)).slice(0, PAIRS);
  return {
    cards: shuffle([...some, ...some, COP, COP]),
    first: Math.random() < 0.5, // fängt der Gastgeber an?
    seed: Math.floor(Math.random() * 1e6),
  };
}

// ---------- Ablauf ----------

function start(p) {
  s = {
    cards: p.cards.map((k, i) => ({ k, slot: i, from: i, open: false, turn: 0, owner: -1, hop: 9 })),
    who: p.first === isHost() ? 0 : 1, // wer an der Reihe ist, 0 = ich
    state: 'blick', // blick (vor dem Start), frei, zeigt, tausch
    why: '', // paar, falsch oder detektiv
    said: true, // das hat man schon gesehen und gehört
    wait: Infinity,
    left: TIME,
    open: [], // Nummern der offenen Karten in diesem Zug
    news: [], // Züge vom anderen Handy, die noch nicht gezeigt sind
    points: [0, 0],
    fails: 0,
    swapT: 9,
    turnT: 9, // seit dem letzten Wechsel
    cop: 9,
    over: false,
  };
}

function go() {
  const peek = battle.rule === 'blick';
  s.wait = peek ? PEEK : 0;
  for (const c of s.cards) c.open = peek;
}

const running = () => battle.phase === 'spiel' && !s.over;
const myTurn = () => running() && s.state === 'frei' && s.who === 0;

function flip(i) {
  const card = s.cards[i];
  card.open = true;
  s.open.push(i);
  s.left = Math.max(s.left, SECOND);
  beep(420 + s.open.length * 90, 0.07, 'triangle', 0.07, 700);
  if (card.k === COP) show(COP);
  else if (s.open.length === 2) show(s.cards[s.open[0]].k === card.k ? 'paar' : 'falsch');
}

function show(why) {
  s.state = 'zeigt';
  s.why = why;
  s.wait = SHOW[why] + FLIP;
  s.said = false;
}

// Sobald die Karte ganz umgedreht ist, sieht und hört man, was es ist
function announce() {
  s.said = true;
  if (s.why === 'paar') {
    s.points[s.who]++;
    for (const i of s.open) {
      Object.assign(s.cards[i], { owner: s.who, hop: 0 });
      const { x, y, w, h } = placeOf(s.cards[i]);
      burst(x + w / 2, y + h / 2, ['#ffd23f', '#ffffff', s.who ? RED : GREEN], 12);
    }
    arpeggio(s.who ? [523, 659] : [659, 880, 1175], 70, 0.06);
    s.over = s.points[s.who] >= GOAL;
  } else if (s.why === COP) {
    s.cop = 0;
    whistle();
    shakeBy(0.3);
    buzz(90);
  } else beep(230, 0.22, 'triangle', 0.08, 150);
}

function settle() {
  const { why } = s;
  if (why === 'paar') {
    s.open = [];
    if (s.over) {
      if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
      return;
    }
    // wer alle Karten gesehen hat, könnte sonst gleich alles abräumen
    if (battle.rule === 'blick') turnOver();
    else {
      s.state = 'frei';
      s.left = TIME;
    }
    return;
  }
  for (const i of s.open) s.cards[i].open = false;
  s.open = [];
  if (battle.rule === 'tausch') swap();
  else turnOver();
}

function turnOver() {
  s.who = 1 - s.who;
  s.state = 'frei';
  s.left = TIME;
  s.turnT = 0;
  if (s.who === 0) arpeggio([659, 784], 60, 0.05);
}

// Zwei verdeckte Karten tauschen den Platz. Beide Handys losen aus derselben Zahl dasselbe aus
function swap() {
  s.fails++;
  const hidden = s.cards.filter(c => c.owner < 0);
  const at = k => hash(battle.plan.seed + k, s.fails);
  const a = hidden.splice(at(1) % hidden.length, 1)[0];
  const b = hidden[at(2) % hidden.length];
  a.from = a.slot;
  b.from = b.slot;
  [a.slot, b.slot] = [b.slot, a.slot];
  s.state = 'tausch';
  s.swapT = 0;
  s.wait = SWAP;
  beep(300, 0.4, 'sine', 0.06, 620);
}

function update(dt) {
  s.wait -= dt;
  s.turnT += dt;
  s.swapT += dt;
  s.cop += dt;
  for (const c of s.cards) {
    c.turn = clamp(c.turn + (dt / FLIP) * (c.open ? 1 : -1), 0, 1);
    c.hop += dt;
  }
  if (s.state === 'zeigt' && !s.said && s.wait <= SHOW[s.why]) announce();
  if (s.wait <= 0) {
    if (s.state === 'blick') {
      for (const c of s.cards) c.open = false;
      s.state = 'frei';
      s.turnT = 0;
    } else if (s.state === 'zeigt' && battle.phase === 'spiel') settle();
    else if (s.state === 'tausch') {
      for (const c of s.cards) c.from = c.slot;
      turnOver();
    }
  }
  if (!running() || s.state !== 'frei') return;
  s.left -= dt;
  if (s.who === 0) {
    if (s.left <= 0) {
      send({ weg: 1 });
      timeOut();
    }
  } else if (s.news.length) {
    const d = s.news.shift();
    if (d.weg) timeOut();
    else if (s.cards[d.k] && !s.cards[d.k].open) flip(d.k);
  }
}

// zu lange überlegt
function timeOut() {
  beep(300, 0.3, 'triangle', 0.07, 160);
  if (s.open.length) {
    show('falsch');
    s.said = true;
    s.wait = 0.3;
  } else turnOver();
}

function down(x, y) {
  if (!myTurn()) return;
  const i = s.cards.findIndex(c => !c.open && c.owner < 0 && inside(placeOf(c), x, y));
  if (i < 0) return;
  send({ k: i });
  flip(i);
}

function receive(d) {
  s.news.push(d);
}

// ---------- Zeichnen ----------

const CARD = 0.86; // Breite zu Höhe
const HEAD = TOP + 84; // darunter liegen die Karten

function layout() {
  const n = s.cards.length;
  let best = null;
  for (const cols of [2, 4, 8]) {
    const rows = n / cols;
    const h = Math.min((H - HEAD - 10) / rows - 8, ((W - 12) / cols - 8) / CARD, 150);
    if (!best || h > best.h) best = { cols, rows, h };
  }
  const { cols, rows, h } = best;
  const w = h * CARD;
  const gap = Math.min(14, (W - 12) / cols - w, (H - HEAD - 10) / rows - h);
  const left = (W - cols * (w + gap) + gap) / 2;
  const top = HEAD + Math.max(0, (H - HEAD - 10 - rows * (h + gap) + gap) / 2);
  return slot => ({ x: left + (slot % cols) * (w + gap), y: top + Math.floor(slot / cols) * (h + gap), w, h });
}

function placeOf(card) {
  const at = layout();
  const a = at(card.from);
  if (card.from === card.slot) return a;
  // beim Tauschen im Bogen aneinander vorbei
  const b = at(card.slot);
  const u = clamp(s.swapT / SWAP, 0, 1);
  const e = u * u * (3 - 2 * u);
  const side = Math.sin(e * Math.PI) * a.w * 0.35 * (card.from < card.slot ? 1 : -1);
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const len = Math.hypot(dx, dy) || 1;
  return { ...a, x: a.x + dx * e - (dy / len) * side, y: a.y + dy * e + (dx / len) * side };
}

const TINT = {
  nuss: '#ffe3b8',
  mand: '#d9f0ff',
  baum: '#e3f4d0',
  zitr: '#cfe9ff',
  rueb: '#dff5dc',
  chri: '#ffe0ea',
  brok: '#fff0c4',
  avo: '#ffe6cf',
  zett: '#ffe0c2',
  gipf: '#dbe9ff',
  fond: '#ffdcd6',
  chil: '#e2f6e9',
  eili: '#d9dcff',
};

function drawBack(w, h) {
  ctx.fillStyle = linearGradient(ctx, 0, -h / 2, 0, h / 2, [
    [0, '#ffa53a'],
    [1, '#f07a10'],
  ]);
  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.95)';
  ctx.lineWidth = w * 0.035;
  roundRect(ctx, -w * 0.42, -h * 0.43, w * 0.84, h * 0.86, w * 0.09);
  ctx.stroke();
  ctx.save();
  ctx.rotate(-0.14);
  drawTextOn(ctx, 'BR', 0, 0, w * 0.44, '#ffffff', NAVY);
  ctx.restore();
}

function drawFront(card, w, h) {
  const cop = card.k === COP;
  ctx.fillStyle = cop ? '#cfd8ea' : TINT[card.k] || '#fff4dc';
  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.13);
  ctx.fill();
  const player = s.state === 'blick' ? -1 : card.owner < 0 ? s.who : card.owner;
  ctx.strokeStyle = player < 0 ? '#ffffff' : player ? RED : GREEN;
  ctx.lineWidth = w * 0.05;
  roundRect(ctx, -w / 2 + w * 0.025, -h / 2 + w * 0.025, w * 0.95, h - w * 0.05, w * 0.115);
  ctx.stroke();
  ctx.save();
  if (cop) {
    roundRect(ctx, -w * 0.45, -h * 0.46, w * 0.9, h * 0.92, w * 0.09);
    ctx.clip();
    ctx.translate(0, h * 0.44);
    ctx.scale(h * 0.4, h * 0.4);
    paintDetective(ctx, 0, 1);
  } else {
    const hop = card.hop < 0.7 ? Math.abs(Math.sin((card.hop / 0.7) * Math.PI * 2)) : 0;
    ctx.translate(0, h * 0.03 - hop * h * 0.09);
    ctx.scale(h * 0.33, h * 0.33);
    drawChar(ctx, card.k, false, {});
  }
  ctx.restore();
}

function drawCard(card) {
  const { x, y, w, h } = placeOf(card);
  const u = card.turn;
  const grow = card.hop < 0.35 ? Math.sin((card.hop / 0.35) * Math.PI) * 0.1 : 0;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  if (card.owner >= 0 && card.hop > 1) ctx.globalAlpha = 0.62;
  ctx.fillStyle = 'rgba(10,30,45,.28)';
  roundRect(ctx, -w / 2 + 1, -h / 2 + 4, w - 2, h, w * 0.13);
  ctx.fill();
  if (!REDUCED_MOTION) ctx.scale(Math.max(0.03, Math.abs(Math.cos(u * Math.PI))) * (1 + grow), 1 + grow);
  if (u > 0.5) drawFront(card, w, h);
  else drawBack(w, h);
  ctx.restore();
  if (card.owner < 0) return;
  const r = w * 0.34;
  ctx.drawImage(iconOf(card.owner), x + w - r * 0.8, y - r * 0.25, r, r);
}

const drawCloth = newBackdrop();

function paintCloth(c) {
  c.fillStyle = linearGradient(c, 0, 0, 0, H, [
    [0, '#35a89c'],
    [1, '#1d7f7a'],
  ]);
  c.fillRect(0, 0, W, H);
  // Tischtuch mit Streifen
  c.fillStyle = 'rgba(255,255,255,.07)';
  for (let x = -20; x < W; x += 56) c.fillRect(x, 0, 28, H);
  for (let y = 10; y < H; y += 56) c.fillRect(0, y, W, 28);
}

// Wer ist dran, und wie lange noch?
function drawTurn() {
  const y = TOP + 59;
  const w = Math.min(W - 24, 330);
  const x = W / 2 - w / 2;
  const mine = s.who === 0;
  const pop = s.turnT < 0.25 && !REDUCED_MOTION ? 1 + 0.12 * Math.sin((s.turnT / 0.25) * Math.PI) : 1;
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.scale(pop, pop);
  ctx.translate(-W / 2, -y);
  ctx.fillStyle = 'rgba(20,33,61,.82)';
  roundRect(ctx, x, y - 18, w, 36, 18);
  ctx.fill();
  const left = s.state === 'frei' ? clamp(s.left / TIME, 0, 1) : 1;
  ctx.fillStyle = mine ? GREEN : RED;
  ctx.save();
  roundRect(ctx, x + 3, y - 15, w - 6, 30, 15);
  ctx.clip();
  ctx.fillRect(x + 3, y - 15, (w - 6) * left, 30);
  ctx.restore();
  let txt = mine ? 'Du bist dran!' : `${battle.foe.n} ist dran`;
  if (s.state === 'blick') txt = 'Merk dir die Karten!';
  else if (s.state === 'tausch') txt = 'Zwei Karten tauschen den Platz!';
  else if (s.why === 'paar' && battle.rule !== 'blick' && !s.over && !s.open.length && s.left > TIME - 1.4) {
    txt = mine ? 'Nochmals du!' : `${battle.foe.n} darf nochmals`;
  }
  drawTextOn(ctx, txt, W / 2, y + 1, 18, '#ffffff');
  ctx.restore();
}

function draw() {
  drawCloth('', paintCloth);
  const moving = c => c.from !== c.slot || c.turn > 0;
  for (const c of s.cards) if (!moving(c)) drawCard(c);
  for (const c of s.cards) if (moving(c)) drawCard(c);
  drawPoints(s.points, GOAL);
  if (battle.phase !== 'los') drawTurn();
  if (s.cop < 1.3) {
    const card = s.cards[s.open[s.open.length - 1]];
    if (card) {
      const { x, y, w, h } = placeOf(card);
      const size = clamp(w * 0.27, 14, 24);
      drawSpeech(ctx, 'Halt!', clamp(x + w / 2, 60, W - 60), y - size, size, x + w / 2, y + h * 0.1, RED);
    }
    drawRibbon(s.who ? `${battle.foe.n} wurde erwischt!` : 'Der Detektiv! Zug vorbei', H * 0.6, NAVY, {
      size: 24,
      age: s.cop,
    });
  }
}

export const paerli = {
  name: 'Päärli',
  goal: 'Wer findet zuerst vier Päärli?',
  how: ['Abwechselnd zwei Karten antippen', 'Päärli gefunden? Nochmals du!', 'Beim Detektiv ist dein Zug vorbei'],
  rules: {
    blick: {
      n: 'Kurzer Blick',
      t: 'Am Anfang siehst du kurz alle Karten',
      how: [
        'Abwechselnd zwei Karten antippen',
        'Nach jedem Päärli kommt der andere dran',
        'Beim Detektiv ist dein Zug vorbei',
      ],
    },
    tausch: { n: 'Umräumen', t: 'Nach jedem Fehler tauschen zwei Karten den Platz' },
  },
  icon(c) {
    for (const [x, a, k] of [
      [-9, -0.2, 0],
      [10, 0.16, 1],
    ]) {
      c.save();
      c.translate(x, k * 2);
      c.rotate(a);
      c.fillStyle = k ? '#ffffff' : '#ff8c1a';
      roundRect(c, -15, -20, 30, 40, 5);
      c.fill();
      c.strokeStyle = NAVY;
      c.lineWidth = 2.5;
      c.stroke();
      if (k) {
        c.scale(12, 12);
        drawChar(c, 'mand', false, {});
      } else drawTextOn(c, 'BR', 0, 1, 14, '#ffffff');
      c.restore();
    }
  },
  plan,
  start,
  go,
  update,
  draw,
  receive,
  down,
  waiting: () => s.state === 'frei' && s.who === 1 && s.left < -1.5,
  compare: () => 0,
  nothing: { n: 0 },
  describe: d => `${d.n} Päärli`,
  brief: d => d.n,
  track: () => 'markt',
  musicLevel: () => clamp(2 + s.points[0] + s.points[1], 2, 7),
};
