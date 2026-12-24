// BeddlBattle: Priis-Duell zu zweit. Beide bekommen dieselben sieben Paare, mehr Richtige gewinnt.
// Mit der Sonderregel «Preis schätzen» sehen beide dasselbe Produkt, und wer näher dran ist, holt den Punkt.
import { buzz } from '../kern/dom.js';
import { clamp, randomOf } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { arpeggio, beep } from '../ton/ton.js';
import { circle, linearGradient, roundRect, drawText } from '../zeichnen/formen.js';
import { COUNTRIES, countryKey } from '../priisduell/laender.js';
import { drawPack } from '../priisduell/packungen.js';
import {
  GREEN,
  NAVY,
  RED,
  TOP,
  drawButton,
  drawPill,
  fitText,
  iconOf,
  inside,
  isWide,
  nameOf,
  wrapText,
} from './bild.js';
import { decide, isHost, report, reported, round2, seconds, send } from './runde.js';

const PAIRS = 7;
const PAIR_TIME = 7; // s, danach zählt das Paar als falsch
const SHOW_TIME = 1; // s, so lange sieht man die Preise, das zählt nicht zur Zeit
// Verhältnis teuer zu günstig der sieben Paare: es wird immer knapper
const RATIOS = [
  [1.8, 6],
  [1.8, 6],
  [1.4, 1.8],
  [1.25, 1.8],
  [1.25, 1.5],
  [1.12, 1.25],
  [1.12, 1.25],
];

const GUESS_ITEMS = 5; // Produkte zum Schätzen, drei Punkte gewinnen
const GUESS_TIME = 10;
const GUESS_SHOW = 3;
const [MIN_PRICE, MAX_PRICE] = [0.5, 60];

let s = null; // Spielstand der Runde

const products = () => COUNTRIES[battle.plan.land].products;
const price = v => COUNTRIES[battle.plan.land].price(v);
const near = v => Math.round(v * 20) / 20; // auf fünf Rappen

// ---------- Auslosen (Gastgeber) ----------

function plan({ rule }) {
  const { products: all } = COUNTRIES[countryKey];
  const used = new Set();
  const take = p => {
    used.add(p);
    return all.indexOf(p);
  };
  const free = test => all.filter(p => !used.has(p) && test(p));
  if (rule === 'schaetzen') {
    const items = Array.from({ length: GUESS_ITEMS }, () => take(randomOf(free(p => p.p >= 1.2 && p.p <= 40))));
    return { land: countryKey, items };
  }
  const pairs = RATIOS.map(([lo, hi]) => {
    for (let k = 0; k < 60; k++) {
      const a = randomOf(free(p => p.p >= 1));
      const fits = free(p => {
        const r = Math.max(p.p, a.p) / Math.min(p.p, a.p);
        return p !== a && r >= lo && r <= hi && Math.abs(p.p - a.p) >= 0.2;
      });
      // teurer und günstiger gleich oft, links und rechts auch
      const side = Math.random() < 0.5;
      const some = fits.filter(p => p.p > a.p === side);
      if (some.length) return [take(a), take(randomOf(some))];
    }
    const [a, b] = free(() => true);
    return [take(a), take(b)];
  });
  return { land: countryKey, pairs };
}

// ---------- Ablauf ----------

function start(_, rule) {
  s = {
    guess: rule === 'schaetzen',
    i: 0,
    t: 0, // Sekunden seit dieses Paar oder Produkt zu sehen ist
    show: 0, // Preise sind seit so vielen Sekunden aufgedeckt, 0 = noch verdeckt
    time: 0, // Zeit zum Antworten, alle Paare zusammen
    pick: -1,
    marks: [[], []], // richtig oder falsch: ich, das Gegenüber
    // Schätzen
    v: 0.5, // Schieber von 0 bis 1
    tips: [[], []], // { p, at }
    points: [0, 0],
    drag: null,
    down: false,
  };
}

const pairOf = () => battle.plan.pairs[Math.min(s.i, PAIRS - 1)].map(n => products()[n % products().length]);
const itemOf = () => products()[battle.plan.items[Math.min(s.i, GUESS_ITEMS - 1)] % products().length];
const rightSide = () => {
  const [a, b] = pairOf();
  return b.p > a.p === (battle.rule !== 'guenstig') ? 1 : 0;
};

function choose(side) {
  if (s.guess || s.show || reported() || battle.phase !== 'spiel') return;
  const ok = side === rightSide();
  s.pick = side;
  s.show = 0.001;
  s.time += Math.min(s.t, PAIR_TIME);
  s.marks[0].push(ok);
  send({ m: s.marks[0].map(Number) });
  if (ok) arpeggio([784, 1175], 60, 0.05);
  else {
    beep(200, 0.25, 'sawtooth', 0.05, 90);
    buzz(60);
  }
}

function update(dt) {
  s.t += dt;
  if (s.show) s.show += dt;
  if (battle.phase !== 'spiel' || reported()) return;
  if (s.guess) updateGuess();
  else if (!s.show && s.t > PAIR_TIME) choose(-1);
  else if (s.show > SHOW_TIME) {
    s.i++;
    s.show = s.t = 0;
    s.pick = -1;
    if (s.i >= PAIRS) report({ n: s.marks[0].filter(Boolean).length, at: round2(s.time) });
  }
}

// ---------- Preis schätzen ----------

const guessed = () => near(MIN_PRICE * (MAX_PRICE / MIN_PRICE) ** s.v);
const missBy = (tip, p) => Math.abs(Math.log(tip.p / p));

function sendGuess() {
  if (!s.guess || s.tips[0][s.i] || battle.phase !== 'spiel') return;
  const tip = { p: guessed(), at: round2(s.t) };
  s.tips[0][s.i] = tip;
  send({ i: s.i, ...tip });
  arpeggio([660, 880], 60, 0.05);
}

// Wer hat dieses Produkt besser geschätzt? 0 = ich, 1 = das Gegenüber
function better(i) {
  const [a, b] = [s.tips[0][i], s.tips[1][i]];
  const { p } = products()[battle.plan.items[i] % products().length];
  const d = missBy(a, p) - missBy(b, p) || a.at - b.at || (isHost() ? -1 : 1);
  return d < 0 ? 0 : 1;
}

function updateGuess() {
  if (!s.show) {
    if (s.t > GUESS_TIME) sendGuess();
    if (!s.tips[0][s.i] || !s.tips[1][s.i]) return;
    const winner = better(s.i);
    s.points[winner]++;
    s.pick = winner;
    s.show = 0.001;
    if (winner) beep(220, 0.3, 'triangle', 0.06, 140);
    else arpeggio([660, 880, 1175], 70, 0.06);
  } else if (s.show > GUESS_SHOW) {
    if (Math.max(...s.points) >= 3) {
      if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
      return;
    }
    s.i++;
    s.show = s.t = 0;
    s.pick = -1;
    s.v = 0.5;
  }
}

function receive(d) {
  if (Array.isArray(d.m)) s.marks[1] = d.m.slice(0, PAIRS).map(Boolean);
  if (d.i >= 0 && d.i < GUESS_ITEMS) s.tips[1][d.i] ||= { p: clamp(+d.p || 1, MIN_PRICE, MAX_PRICE), at: +d.at || 0 };
}

// ---------- Zeichnen ----------

// Packungen sind aufwendig gezeichnet: einmal als Bild, dann nur noch einkleben
const packs = new Map();
function packImage(p, size) {
  const px = Math.round(size * dpr);
  const key = `${p.n}|${p.g}|${px}`;
  if (!packs.has(key)) {
    if (packs.size > 24) packs.clear();
    const cv = document.createElement('canvas');
    cv.width = cv.height = px;
    const c = cv.getContext('2d');
    c.translate(px / 2, px / 2);
    c.scale(px / 0.9, px / 0.9);
    drawPack(c, p.f, p.c, p);
    packs.set(key, cv);
  }
  return packs.get(key);
}

const titleHeight = () => (isWide() ? 44 : 60);

// Zwei Karten, darunter wie es steht: untereinander, auf einem quer gehaltenen Handy nebeneinander
function layout() {
  const gap = 12;
  const wide = isWide();
  const w = Math.min((W - 3 * gap) / 2, wide ? 340 : 240);
  const top = TOP + titleHeight();
  const room = H - top - (wide ? 76 : 120);
  const h = Math.min(w * (wide ? 0.6 : 1.55), room);
  const y = top + Math.max(0, (room - h) * 0.35);
  const x = (W - 2 * w - gap) / 2;
  const cards = [0, 1].map(i => ({ x: x + i * (w + gap), y, w, h }));
  const edge = Math.max(14, (W - 492) / 2);
  const rows = [0, 1].map(i =>
    wide ? { x: cards[i].x, y: y + h + 28, w, h: 35 } : { x: edge, y: y + h + 30 + i * 40, w: W - 2 * edge, h: 35 },
  );
  return { cards, rows, under: y + h };
}

function drawBack() {
  ctx.fillStyle = linearGradient(ctx, 0, 0, 0, H, [
    [0, '#fff6e8'],
    [1, '#ffd9a8'],
  ]);
  ctx.fillRect(0, 0, W, H);
}

function drawTitle(word, before = 'Was ist ', after = '?', col = '#e87400') {
  const size = Math.min(isWide() ? 27 : 34, W * 0.085);
  const y = TOP + titleHeight() * 0.53;
  ctx.font = `800 ${Math.round(size)}px "Baloo 2",sans-serif`;
  const parts = [before, word, after];
  const widths = parts.map(t => ctx.measureText(t).width);
  let x = (W - widths.reduce((a, b) => a + b, 0)) / 2;
  parts.forEach((t, k) => {
    drawText(t, x, y, size, k === 1 ? col : NAVY, '', 'left');
    x += widths[k];
  });
}

function drawCard(r, p, edge, shown) {
  ctx.fillStyle = 'rgba(20,33,61,.16)';
  roundRect(ctx, r.x, r.y + 5, r.w, r.h, 18);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, r.x, r.y, r.w, r.h, 18);
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 5;
    roundRect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 16);
    ctx.stroke();
  }
  // breite Karte: Text neben dem Bild statt darunter
  const beside = r.w > r.h * 1.2;
  const size = beside ? Math.min(r.w * 0.48, r.h * 0.92) : Math.min(r.w * 0.92, r.h * 0.56);
  const y0 = r.y + (beside ? (r.h - size) / 2 : r.h * 0.03);
  ctx.drawImage(packImage(p, size), beside ? r.x + 6 : r.x + (r.w - size) / 2, y0, size, size);
  const w = (beside ? r.w - size - 6 : r.w) - 14;
  const mid = r.x + r.w - w / 2 - 7;
  const y = beside ? r.y + r.h * 0.2 : y0 + size + 14;
  const rest = r.y + r.h - y;
  const name = Math.min(18, rest * 0.2);
  const lines = wrapText(p.n, mid, y, name, w, NAVY, 1.1);
  fitText(p.g, mid, y + name * 1.1 * lines + 1, name * 0.82, w, '#5b6475');
  const big = Math.min(30, rest * 0.3);
  fitText(shown ? price(p.p) : '?', mid, r.y + r.h - big * 0.75, big, w, shown ? edge || NAVY : '#ff8c1a');
}

// Zeile mit Kopf und Namen: so steht es bei mir oder beim Gegenüber
function drawRow(i, { x, y, w, h }, right) {
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.drawImage(iconOf(i), x + 5, y + 1, h - 3, h - 3);
  fitText(nameOf(i), x + h + 7, y + h / 2 + 1.5, 17, w * 0.3, NAVY, { align: 'left' });
  right(x + w - 14, y + h / 2 + 0.5, w);
}

function drawMarks(i) {
  return (x, y, w) => {
    const step = Math.min(21, w * 0.07);
    for (let k = 0; k < PAIRS; k++) {
      const m = s.marks[i][k];
      ctx.fillStyle = m === undefined ? '#d5dbe6' : m ? GREEN : RED;
      circle(ctx, x - (PAIRS - 1 - k) * step - 7, y, step * 0.38);
    }
  };
}

function drawPairs() {
  const cheap = battle.rule === 'guenstig';
  drawTitle(cheap ? 'günstiger' : 'teurer', 'Was ist ', '?', cheap ? GREEN : '#e87400');
  const { cards, rows, under } = layout();
  const right = rightSide();
  const done = s.i >= PAIRS;
  pairOf().forEach((p, i) => {
    const edge = s.show || done ? (i === right ? GREEN : s.pick === i ? RED : '') : '';
    drawCard(cards[i], p, edge, !!s.show || done);
  });
  // Zeitbalken
  const w = cards[1].x + cards[1].w - cards[0].x;
  const left = s.show || done ? 0 : 1 - s.t / PAIR_TIME;
  ctx.fillStyle = 'rgba(20,33,61,.14)';
  roundRect(ctx, cards[0].x, under + 12, w, 9, 5);
  ctx.fill();
  if (left > 0) {
    ctx.fillStyle = left < 0.3 ? RED : '#ff8c1a';
    roundRect(ctx, cards[0].x, under + 12, Math.max(9, w * left), 9, 5);
    ctx.fill();
  }
  for (const i of [0, 1]) drawRow(i, rows[i], drawMarks(i));
}

// Preis schätzen: Karte, Regler und Knopf, auf einem quer gehaltenen Handy steht die Karte links davon
function guessLayout() {
  const wide = isWide();
  const top = TOP + titleHeight();
  const x = wide ? W * 0.46 : 0; // der Platz für Regler und Knopf beginnt hier
  const room = W - x;
  const mid = x + room / 2;
  const bar = Math.min(room - 56, 460);
  const ok = Math.min(room - 40, 300);
  const h = wide ? H - top - 14 : Math.min(H - top - (s.show ? 150 : 215), 330);
  const w = wide ? x - 14 : Math.min(W - 60, h * 0.86, 270);
  const edge = wide ? 12 : Math.max(14, (W - 492) / 2);
  return {
    mid,
    card: { x: wide ? 14 : (W - w) / 2, y: top, w, h },
    slider: { x: mid - bar / 2, y: H - (wide ? 122 : 142), w: bar, h: 14 },
    ok: { x: mid - ok / 2, y: H - (wide ? 66 : 74), w: ok, h: wide ? 48 : 54 },
    rows: [0, 1].map(i => ({ x: x + edge, y: H - 132 + i * 46, w: room - 2 * edge, h: 41 })),
  };
}

// Wer hat schon wie viele Produkte besser geschätzt?
function drawPoints(top) {
  for (const i of [0, 1]) {
    const x = i ? W - 27 : 27;
    const [dx, dy] = isWide() ? [i ? -33 : 33, -20] : [0, 56];
    ctx.drawImage(iconOf(i), x - 19, top + (isWide() ? -41 : 2), 38, 38);
    drawText(String(s.points[i]), x + dx, top + dy, 27, NAVY);
  }
}

function drawGuess() {
  drawTitle('kostet', 'Was ', ' das?');
  const p = itemOf();
  const mine = s.tips[0][s.i];
  const theirs = s.tips[1][s.i];
  const { mid, card, slider: r, ok, rows } = guessLayout();
  drawCard(card, p, s.show ? GREEN : '', !!s.show);
  drawPoints(card.y);
  if (s.show) {
    [mine, theirs].forEach((tip, i) => {
      const won = s.pick === i;
      const txt = `${price(tip.p)}${won ? ' · Punkt!' : ''}`;
      drawRow(i, rows[i], (x, y, w) => fitText(txt, x, y, 20, w * 0.52, won ? GREEN : '#5b6475', { align: 'right' }));
    });
    return;
  }
  fitText(price(mine ? mine.p : guessed()), mid, r.y - 32, 38, r.w, '#e87400', { stroke: '#ffffff' });
  ctx.fillStyle = 'rgba(20,33,61,.2)';
  roundRect(ctx, r.x, r.y, r.w, r.h, 7);
  ctx.fill();
  ctx.fillStyle = '#ff8c1a';
  roundRect(ctx, r.x, r.y, Math.max(14, r.w * s.v), r.h, 7);
  ctx.fill();
  const x = r.x + r.w * s.v;
  ctx.fillStyle = '#ffffff';
  circle(ctx, x, r.y + 7, 19);
  ctx.strokeStyle = '#ff8c1a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, r.y + 7, 16, 0, 7);
  ctx.stroke();
  drawText(price(MIN_PRICE), r.x, r.y + 38, 13, '#5b6475', '', 'left');
  drawText(price(MAX_PRICE), r.x + r.w, r.y + 38, 13, '#5b6475', '', 'right');
  const left = Math.max(0, Math.ceil(GUESS_TIME - s.t));
  if (mine) drawPill(`Warte auf ${battle.foe.n} …`, ok.y + ok.h / 2, { x: mid, size: 18 });
  else drawButton(ok, `Fertig (${left})`, '#1f6fd1', '#134a90', { down: s.down, size: 24 });
  if (theirs && !mine) drawPill(`${battle.foe.n} hat schon geschätzt`, r.y - 72, { x: mid, size: 14 });
}

function draw() {
  drawBack();
  if (s.guess) drawGuess();
  else drawPairs();
}

// ---------- Finger und Tasten ----------

function slide(x) {
  const r = guessLayout().slider;
  s.v = clamp((x - r.x) / r.w, 0, 1);
}

function down(x, y, id) {
  if (!s.guess) {
    const { cards } = layout();
    const i = cards.findIndex(r => inside(r, x, y));
    if (i >= 0) choose(i);
    return;
  }
  if (s.show || s.tips[0][s.i]) return;
  const { ok, slider: r } = guessLayout();
  if (inside(ok, x, y)) {
    s.down = true;
    sendGuess();
  } else if (Math.abs(y - r.y) < 60 && x > r.x - 30) {
    s.drag = id;
    slide(x);
  }
}

const KEYS = { ArrowLeft: 0, a: 0, 1: 0, ArrowRight: 1, d: 1, 2: 1 };

export const priis = {
  name: 'Priis-Duell',
  label: 'Priis',
  goal: 'Wer kennt die Preise besser?',
  how: ['Sieben Paare: Tipp auf das teurere Produkt', 'Mehr Richtige gewinnt', 'Bei Gleichstand zählt die Zeit'],
  rules: {
    guenstig: { n: 'Schnäppchen', t: 'Tipp auf das günstigere Produkt' },
    schaetzen: {
      n: 'Preis schätzen',
      t: 'Wer näher dran ist, holt den Punkt',
      how: ['Schieb den Regler auf den Preis', 'Beide sehen dasselbe Produkt', 'Drei Punkte gewinnen'],
    },
  },
  icon(c) {
    const p = COUNTRIES[countryKey].products.find(q => q.f === 'beutel') || COUNTRIES[countryKey].products[0];
    c.save();
    c.scale(72, 72);
    drawPack(c, p.f, p.c, p);
    c.restore();
  },
  plan,
  start,
  update,
  draw,
  receive,
  down,
  move: (x, y, id) => s.drag === id && slide(x),
  up(id) {
    s.down = false;
    if (s.drag === id) s.drag = null;
  },
  key(e) {
    if (s.guess) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (!s.tips[0][s.i]) s.v = clamp(s.v + (e.key === 'ArrowLeft' ? -0.01 : 0.01), 0, 1);
      } else if (e.key === 'Enter' || e.key === ' ') sendGuess();
      else return;
    } else if (e.key in KEYS) choose(KEYS[e.key]);
    else return;
    e.preventDefault();
  },
  waiting: () => s.guess && s.t > GUESS_TIME + 2 && !s.tips[1][s.i],
  patience: PAIRS * (PAIR_TIME + SHOW_TIME), // so lange kann das Gegenüber noch brauchen
  compare: (a, b) => b.n - a.n || a.at - b.at,
  nothing: { n: 0, at: 99 },
  describe(d) {
    if (d.at === undefined) return `${d.n} ${d.n === 1 ? 'Punkt' : 'Punkte'}`;
    return `${d.n} von ${PAIRS}${d.at < 99 ? ` · ${seconds(d.at)}` : ''}`;
  },
  brief: d => (d.at === undefined ? d.n : `${d.n}/${PAIRS}`),
  track: () => 'duell',
  musicLevel: () => Math.min(8, s.i + 2),
};
