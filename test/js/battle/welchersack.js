// BeddlBattle: Welcher Sack? Das Hütchenspiel an der Kasse. Eine Person steckt eine Schoggi in einen Papiersack und
// vertauscht die Säcke mit dem Finger, die andere schaut live zu und tippt dann, wo die Schoggi ist. Danach wird gewechselt.
// Jeder Tausch geht einzeln und mit genauer Zeit ans andere Handy. Dort läuft alles einen Moment später ab, damit es
// auch bei holpriger Leitung gleich aussieht und niemand etwas verpasst.
// Beide verstecken zweimal. Steht es dann 2 zu 2, mischt die Kasse, und beide suchen gleichzeitig.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, randomOf } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { circle, ellipse, drawSignText, linearGradient } from '../zeichnen/formen.js';
import { drawItem } from '../zeichnen/artikel.js';
import {
  BLUE,
  GREEN,
  NAVY,
  RED,
  TOP,
  drawButton,
  drawFigure,
  drawPill,
  drawPoints,
  drawRibbon,
  drawShop,
  drawTimeBar,
  inside,
  isWide,
  nameOf,
} from './bild.js';
import { drawFinger, drawRays, drawSpeech } from './requisiten.js';
import { asPoints, decide, isHost, send } from './runde.js';

const GOAL = 3; // so viele Punkte braucht es
const TURNS = 4; // danach entscheidet die Kasse
const DECIDERS = 3; // so oft mischt sie höchstens
const HIDE = 4; // s zum Verstecken
const DROP = 1; // s, bis die Schoggi im Sack ist
const MIX = 6.5; // s zum Mischen
const GUESS = 6; // s zum Tippen
const BUFFER = 0.35; // s, die beim Zuschauen alles später kommt
const SWAP = [0.44, 0.38, 0.32, 0.27]; // s pro Tausch, jeder Durchgang ist schneller
const SWAP_LAST = 0.3;
const MOVES_LAST = 18; // so oft tauscht die Kasse
const OPEN = 0.9; // s, bis der getippte Sack offen ist
const SHOW = 3; // s für die Auflösung
const DARK = 1.7; // s, so oft geht das Licht aus

// Damit bringt man die andere Person beim Raten durcheinander: Knopf und Spruch
const LINES = [
  ['Links!', 'Sie ist links, ehrlich!'],
  ['Sicher?', 'Bist du dir sicher?'],
  ['Rechts!', 'Sie ist rechts, ehrlich!'],
];

let s = null;

const bags = () => (battle.rule === 'vier' ? 4 : 3);

// ---------- Ablauf ----------

function plan({ rule }) {
  const n = rule === 'vier' ? 4 : 3;
  const pairs = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) pairs.push([a, b]);
  const shuffle = () => {
    const moves = [];
    let pair = null;
    while (moves.length < MOVES_LAST) {
      pair = randomOf(pairs.filter(p => p !== pair)); // nie zweimal dieselben, das wäre gleich wieder zurück
      moves.push([...pair, rule === 'finte' && Math.random() < 0.25 ? 1 : 0]);
    }
    return { at: Math.floor(Math.random() * n), moves };
  };
  return {
    first: Math.random() < 0.5 ? 0 : 1, // 0 = der Gastgeber versteckt zuerst
    coin: Math.random() < 0.5 ? 0 : 1, // wenn bis zuletzt niemand richtig tippt
    last: Array.from({ length: DECIDERS }, shuffle),
  };
}

const newTurn = nr => ({
  nr,
  state: 'steckt', // steckt, mischt, raet, zeigt
  t: 0, // seit Beginn dieses Zustands
  at: -1, // in diesen Sack kommt die Schoggi, gezählt am Anfang von links
  now: 0, // Zeit, seit sie hineinfällt. Danach richten sich alle Tausche
  moves: [], // { t, a, b, fake }: Platz a und b tauschen
  count: -1, // so viele Tausche waren es, sobald fertig gemischt ist
  swished: 0,
  picks: [null, null], // { k, t }: Platz und Zeit, k = -1 heisst zu spät
  counted: false,
  said: null, // { k, t }
});

function start() {
  held = null;
  s = { points: [0, 0], news: { v: {}, x: {}, e: {}, r: {} }, ...newTurn(0) };
}

const isLast = () => s.nr >= TURNS;
// Wer versteckt gerade? 0 = ich, 1 = das Gegenüber, -1 = die Kasse
const hider = () => (isLast() ? -1 : (battle.plan.first === (isHost() ? 0 : 1)) === (s.nr % 2 === 0) ? 0 : 1);
const swapTime = () => (isLast() ? SWAP_LAST : SWAP[s.nr]) / battle.speed;
const lengthOf = m => swapTime() * (m.fake ? 0.85 : 1);
const busyUntil = () => (s.moves.length ? s.moves.at(-1).t + lengthOf(s.moves.at(-1)) : DROP);
const mixLeft = () => DROP + MIX - s.now;

function set(state) {
  s.state = state;
  s.t = 0;
}

function hide(k) {
  if (s.state !== 'steckt') return;
  if (hider() === 0) send({ v: [s.nr, k] });
  s.at = k;
  s.now = hider() === 1 ? -BUFFER : 0;
  set('mischt');
  arpeggio([523, 784], 70, 0.05);
}

function update(dt) {
  s.t += dt;
  if (s.said) s.said.t += dt;
  if (battle.phase !== 'spiel') return;
  UPDATE[s.state](dt);
}

const UPDATE = {
  steckt() {
    const who = hider();
    if (who < 0) {
      if (s.t < 1.9) return;
      const { at, moves } = battle.plan.last[s.nr - TURNS];
      hide(at);
      for (const [a, b, fake] of moves) s.moves.push({ t: busyUntil(), a, b, fake });
      s.count = moves.length;
    } else if (who) {
      if (s.news.v[s.nr] !== undefined) hide(s.news.v[s.nr]);
    } else if (s.t >= HIDE) hide(Math.floor(Math.random() * bags()));
  },
  mischt(dt) {
    s.now += dt;
    const who = hider();
    if (who === 0) mix();
    else if (who === 1) watch();
    for (; s.swished < s.moves.length && s.moves[s.swished].t <= s.now; s.swished++) swish();
    if (s.count === s.moves.length && s.now >= busyUntil() + 0.15) {
      held = null;
      set('raet');
      if (who) beep(880, 0.12, 'triangle', 0.07, 1175);
    }
  },
  raet(dt) {
    const who = hider();
    if (who && !s.picks[0] && s.t >= GUESS) pick(-1);
    s.picks[1] = s.news.r[s.nr] || null;
    const left = GUESS - s.t;
    if (who && !s.picks[0] && left < 3 && Math.ceil(left) < Math.ceil(left + dt)) beep(880, 0.06, 'square', 0.04);
    const all = isLast() ? s.picks[0] && s.picks[1] : s.picks[who ? 0 : 1];
    if (all) set('zeigt');
  },
  zeigt() {
    if (s.t >= OPEN && !s.counted) count();
    if (s.t < SHOW) return;
    if (Math.max(...s.points) < GOAL) Object.assign(s, newTurn(s.nr + 1));
    else if (isHost()) {
      const [a, b] = s.points;
      decide(a > b, { n: a }, { n: b });
    }
  },
};

// Beim Verstecken: Was der Finger will, wird zu einem Tausch, höchstens einer im Voraus
function mix() {
  if (s.count >= 0) return;
  swipe();
  if (mixLeft() > 0) return;
  s.count = s.moves.length;
  send({ e: [s.nr, s.count] });
}

// Beim Zuschauen: Die Tausche kommen zu ihrer Zeit, verspätete schliessen hinten an
function watch() {
  const list = s.news.x[s.nr] || [];
  while (s.moves.length < list.length) {
    const [t, a, b, fake] = list[s.moves.length];
    s.moves.push({ t: Math.max(t, s.now, busyUntil()), a, b, fake });
  }
  s.count = s.news.e[s.nr] ?? -1;
}

function swap(a, b, fake = 0) {
  const t = Math.max(s.now, busyUntil());
  s.moves.push({ t, a, b, fake });
  send({ x: [s.nr, Math.round(t * 1000) / 1000, a, b, fake] });
}

function swish() {
  if (audio) noiseHit(audio.currentTime + 0.005, 1900 + 500 * (s.swished % 3), 0.1, 0.07, 'highpass');
}

function pick(k) {
  if (s.picks[0]) return;
  const t = Math.round(s.t * 1000) / 1000;
  s.picks[0] = { k, t };
  send({ r: [s.nr, k, t] });
  beep(k < 0 ? 220 : 620, 0.12, k < 0 ? 'sawtooth' : 'triangle', 0.06);
}

// Wer bekommt den Punkt? 0 = ich, 1 = das Gegenüber, -1 = niemand
function scorer() {
  const right = s.picks.map(p => !!p && p.k === place());
  if (!isLast()) {
    const guesser = 1 - hider();
    return right[guesser] ? guesser : 1 - guesser;
  }
  const first = isHost() ? 0 : 1;
  if (right[0] && right[1]) {
    const [mine, theirs] = s.picks;
    return mine.t === theirs.t ? first : mine.t < theirs.t ? 0 : 1;
  }
  if (right[0] || right[1]) return right[0] ? 0 : 1;
  return s.nr < TURNS + DECIDERS - 1 ? -1 : battle.plan.coin === first ? 0 : 1;
}

function count() {
  s.counted = true;
  const who = scorer();
  if (who < 0) {
    beep(200, 0.3, 'sawtooth', 0.05);
    return;
  }
  s.points = s.points.map((n, i) => n + (i === who ? 1 : 0));
  if (who) {
    beep(230, 0.35, 'sawtooth', 0.06, 110);
    buzz(90);
    shakeBy(0.2);
  } else {
    arpeggio([784, 988, 1319], 65, 0.06);
    const { y, size } = layout();
    burst(slotX(place()), y - 60 * size, ['#8a5634', '#ffd23f', '#ffffff'], 22);
  }
}

function receive({ v, x, e, r, m }) {
  const { news } = s;
  if (v) news.v[v[0]] = clamp(v[1] | 0, 0, bags() - 1);
  else if (x) (news.x[x[0]] ||= []).push(x.slice(1));
  else if (e) news.e[e[0]] = e[1] | 0;
  else if (r) news.r[r[0]] = { k: r[1] | 0, t: +r[2] || 0 };
  else if (LINES[m]) speak(m);
}

function speak(k) {
  s.said = { k, t: 0 };
  beep(620, 0.08, 'triangle', 0.06, 820);
}

// ---------- Wo steht welcher Sack? ----------

// Spielt alle Tausche bis jetzt durch. Zurück kommt pro Sack: x in Plätzen, z = Tiefe (1 = vorne durch, -1 = hinten durch)
function positions() {
  const order = Array.from({ length: bags() }, (_, k) => k); // order[Platz] = Sack
  const at = order.map(k => ({ x: k, z: 0 }));
  s.moves.forEach((m, nr) => {
    const { t, a, b, fake } = m;
    if (t > s.now) return;
    const u = clamp((s.now - t) / lengthOf(m), 0, 1);
    const go = fake ? 0.42 * Math.sin(u * Math.PI) : u * u * (3 - 2 * u);
    const out = Math.sin(u * Math.PI) * (nr % 2 ? 1 : -1) * (fake ? 0.6 : 1);
    at[order[a]] = { x: a + (b - a) * go, z: out };
    at[order[b]] = { x: b + (a - b) * go, z: -out };
    if (!fake) [order[a], order[b]] = [order[b], order[a]];
  });
  return at;
}

// Auf diesem Platz steht die Schoggi, wenn alle Tausche durch sind
const place = () => s.moves.reduce((k, { a, b, fake }) => (fake ? k : k === a ? b : k === b ? a : k), s.at);

// ---------- Finger ----------

let held = null; // { finger, slot, x0, x, dir, done, up }: dieser Sack hängt am Finger

function down(x, y, finger) {
  if (battle.phase !== 'spiel') return;
  const who = hider();
  if (s.state === 'steckt' && who === 0) {
    if (y > TOP + 40) hide(slotAt(x));
  } else if (s.state === 'mischt' && who === 0) {
    held = { finger, slot: slotAt(x), x0: x, x, dir: 0, done: false, up: false };
  } else if (s.state === 'raet') {
    if (who && !s.picks[0]) {
      if (Math.abs(y - layout().y) < 230 * layout().size) pick(slotAt(x));
    } else if (who === 0) {
      const k = lines().findIndex(b => inside(b, x, y));
      if (k < 0 || (s.said && s.said.t < 0.8)) return;
      speak(k);
      send({ m: k });
    }
  }
}

function move(x, y, finger) {
  if (!held || held.finger !== finger || held.up) return;
  held.x = x;
  if (s.state === 'mischt') swipe();
}

function up(finger) {
  if (held?.finger === finger) held.up = true;
}

// Weit genug gezogen? Dann tauscht der Sack mit dem Nachbarn, mit viel Schwung auch mit dem übernächsten.
// Wer weiterzieht, tauscht weiter, wer hin und her rüttelt, tauscht hin und her
function swipe() {
  if (!held || s.now < DROP || mixLeft() <= 0) return;
  const free = !s.moves.length || s.moves.at(-1).t <= s.now;
  if (!free) return; // einer wartet schon
  const { gap } = layout();
  const far = (held.x - held.x0) / gap;
  const dir = Math.sign(far);
  const need = dir === held.dir ? 0.8 : 0.3;
  if (Math.abs(far) >= need) {
    const steps = Math.abs(far) > 2.2 ? 3 : Math.abs(far) > 1.3 ? 2 : 1;
    const to = clamp(held.slot + dir * steps, 0, bags() - 1);
    if (to !== held.slot) {
      swap(held.slot, to);
      Object.assign(held, { slot: to, x0: held.x, dir, done: true });
    }
  } else if (held.up && !held.done && battle.rule === 'finte') {
    // nur angetippt: Der Sack zuckt und bleibt, wo er ist
    const { slot } = held;
    swap(slot, slot === 0 ? 1 : slot === bags() - 1 || Math.random() < 0.5 ? slot - 1 : slot + 1, 1);
  }
  if (held.up) held = null;
}

// ---------- Aufteilung ----------

// Der Kassentisch: y = hier stehen die Säcke, back und front = Kanten der Tischplatte, size = Massstab der Säcke
function layout() {
  const n = bags();
  const wide = isWide();
  const gap = Math.min((W - 24) / n, wide ? 150 : 128);
  const size = Math.min((gap * 0.8) / 78, wide ? (H - TOP) / 300 : (H - TOP) / 430);
  const y = wide ? H - 74 : H * 0.62;
  return { gap, size, y, back: y - 46 * size, front: y + 34 * size };
}
const slotX = k => W / 2 + (k - (bags() - 1) / 2) * layout().gap;
const slotAt = x => clamp(Math.round((x - W / 2) / layout().gap + (bags() - 1) / 2), 0, bags() - 1);

// Sprüche beim Warten, unter dem Tisch oder quer ganz unten
function lines() {
  const w = Math.min((W - 40) / 3, 130);
  const h = isWide() ? 38 : 50;
  const y = isWide() ? H - h - 8 : Math.min(layout().front + 74, H - h - 14);
  return LINES.map((_, k) => ({ x: W / 2 + (k - 1) * (w + 8) - w / 2, y, w, h }));
}

// ---------- Zeichnen ----------

// Papiersack, (x, y) = Mitte unten. fill: 0 = klein, 1 = gross. Offen klappt der Rand auf
function drawSack(c, x, y, fill, { size = 1, open = 0, mark = '?' } = {}) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  const w = 62 + 42 * fill;
  const h = 58 + 78 * fill;
  const out = 7 * fill; // so stark wölbt er sich
  c.fillStyle = 'rgba(20,33,61,.2)';
  ellipse(c, 0, 2, w * 0.62, 9);
  c.fill();
  const teeth = 7;
  const edge = Array.from({ length: teeth + 1 }, (_, k) => {
    const u = k / teeth - 0.5;
    return [u * w * (1 + 0.22 * open), -h + (k % 2 ? 7 : 0) + 10 * open * Math.abs(u)];
  });
  c.fillStyle = '#9a6a35';
  ellipse(c, 0, -h + 5, w * 0.48, 7 + 5 * open);
  c.fill();
  c.fillStyle = linearGradient(c, -w / 2, 0, w / 2, 0, [
    [0, '#d9a566'],
    [0.5, '#e8bf87'],
    [1, '#c48d4d'],
  ]);
  c.beginPath();
  c.moveTo(-w * 0.45, 0);
  c.quadraticCurveTo(-w * 0.5 - out * 1.6, -h * 0.45, ...edge[0]);
  for (const p of edge.slice(1)) c.lineTo(...p);
  c.quadraticCurveTo(w * 0.5 + out * 1.6, -h * 0.45, w * 0.45, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = '#8f5f2a';
  c.lineWidth = 2.5;
  c.lineJoin = 'round';
  c.stroke();
  c.strokeStyle = 'rgba(120,76,30,.35)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-w * 0.26, -h + 14);
  c.lineTo(-w * 0.2, -8);
  c.moveTo(w * 0.28, -h + 16);
  c.lineTo(w * 0.22, -7);
  c.stroke();
  if (mark) drawSignText(c, mark, 0, -h * 0.46, 40, w * 0.6, NAVY);
  c.restore();
}

function drawChoc(c, x, y, size, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  drawItem(c, 'schoggi');
  c.restore();
}

// Tischplatte und Front darunter
function drawTable() {
  const { back, front } = layout();
  const [w1, w2] = [Math.min(W * 0.47, 330), Math.min(W * 0.54, 380)];
  ctx.fillStyle = '#c9d2de';
  ctx.beginPath();
  ctx.moveTo(W / 2 - w1, back);
  ctx.lineTo(W / 2 + w1, back);
  ctx.lineTo(W / 2 + w2, front);
  ctx.lineTo(W / 2 - w2, front);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.fillRect(W / 2 - w1, back, 2 * w1, 3);
  ctx.fillStyle = linearGradient(ctx, 0, front, 0, H, [
    [0, '#2b3f6b'],
    [1, NAVY],
  ]);
  ctx.fillRect(W / 2 - w2, front, 2 * w2, H - front);
  ctx.fillStyle = '#ff8c1a';
  ctx.fillRect(W / 2 - w2, front, 2 * w2, 9);
}

// Wer versteckt, steht hinter dem Tisch. Mischt die Kasse, schauen beide von der Seite zu
function drawPeople() {
  const { back, size } = layout();
  const who = hider();
  const r = 46 * size;
  const bob = REDUCED_MOTION ? 0 : Math.sin(battle.t * 2.4) * 2;
  const sadOf = i => s.state === 'zeigt' && s.counted && scorer() === 1 - i;
  const mixing = s.state === 'mischt' && s.moves.some(m => m.t <= s.now && s.now < m.t + lengthOf(m));
  const lean = mixing && !REDUCED_MOTION ? Math.sin(s.now * 14) * 0.07 : 0;
  const y = back - r * (isWide() ? 1.3 : 1.6) + bob;
  if (who < 0) {
    for (const i of [0, 1]) {
      drawFigure(i, W / 2 + (i ? 1 : -1) * Math.min(W * 0.27, 170), y, r * 0.9, { sad: sadOf(i) });
    }
  } else drawFigure(who, W / 2, y, r, { turn: lean, sad: sadOf(who) });
}

// Spruch der Person, die versteckt hat, zwischen Punktestand und Kopf
function drawWords() {
  if (hider() < 0 || s.state !== 'raet' || !s.said || s.said.t > 2.6) return;
  const pop = REDUCED_MOTION ? 1 : 1 + 0.16 * Math.max(0, 1 - s.said.t / 0.25);
  ctx.save();
  ctx.translate(W / 2, TOP + 46);
  ctx.scale(pop, pop);
  drawSpeech(ctx, LINES[s.said.k][1], 0, 0, 19, 0, 46);
  ctx.restore();
}

// Wie dunkel ist es? Das Licht blendet weich aus und ein, es blitzt nicht
function darkness() {
  if (battle.rule !== 'licht' || s.state !== 'mischt' || s.now < DROP || s.now > busyUntil() + 0.1) return 0;
  const u = (s.now - DROP) % DARK;
  return clamp(Math.min(u - 0.8, DARK - u) / 0.16, 0, 1);
}

function drawBags() {
  const { y, size, gap } = layout();
  const who = hider();
  const at = positions();
  const showing = s.state === 'zeigt';
  const win = place();
  const picked = s.picks.map(p => p?.k ?? -1);
  const list = at.map((p, bag) => ({ ...p, bag })).sort((a, b) => a.z - b.z);
  for (const { x, z, bag } of list) {
    const px = W / 2 + (x - (bags() - 1) / 2) * gap;
    const py = y + z * 24 * size;
    const slot = Math.round(x);
    const has = bag === s.at;
    let open = 0;
    let hop = 0;
    let shake = 0;
    if (s.state === 'steckt') {
      open = 1;
      if (who === 0 && !REDUCED_MOTION) hop = Math.max(0, Math.sin(battle.t * 5 - bag * 0.9)) * 5;
    } else if (s.state === 'mischt') open = clamp((DROP - 0.1 - s.now) / 0.2, 0, 1);
    else if (s.state === 'raet' && who && !s.picks[0] && !REDUCED_MOTION) {
      hop = Math.max(0, Math.sin(battle.t * 5 - bag * 0.9)) * 4;
    } else if (showing) {
      const hit = picked.includes(slot);
      if (hit && s.t < OPEN && !REDUCED_MOTION) shake = Math.sin(s.t * 55) * 0.05;
      // zuerst der getippte Sack, dann der richtige
      const when = hit ? OPEN : has ? OPEN + 0.35 : 99;
      open = clamp((s.t - when) / 0.15, 0, 1);
    }
    // Nur wer versteckt, sieht durch den Sack hindurch
    const seen = has && who === 0 && s.now >= DROP && !open;
    ctx.save();
    ctx.translate(px, py - hop);
    ctx.scale(size * (1 + 0.13 * z), size * (1 + 0.13 * z));
    ctx.rotate(shake);
    drawSack(ctx, 0, 0, 0.36, { open, mark: open > 0.5 || seen ? '' : '?' });
    if (seen) {
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      circle(ctx, 0, -40, 26);
      drawChoc(ctx, 0, -40, 52);
    }
    ctx.restore();
    if (showing && open > 0) drawFound(px, py - 86 * size, size, has && slot === win, (s.t - OPEN) / 0.35);
  }
  if (s.state === 'mischt' && s.now < DROP) drawDrop();
}

// Aus dem offenen Sack hüpft die Schoggi, oder er ist leer
function drawFound(x, y, size, has, u) {
  if (has) {
    const v = clamp(u - 0.2, 0, 1);
    const top = y - 40 * size * Math.sin((v * Math.PI) / 2);
    ctx.globalAlpha = 0.8 * v;
    drawRays(ctx, x, top, 54 * size, 'rgba(255,210,63,.75)', REDUCED_MOTION ? 0 : battle.t * 0.8);
    ctx.globalAlpha = 1;
    drawChoc(ctx, x, top, 66 * size * (0.5 + 0.5 * v), -0.12);
  } else drawPill('Leer!', y - 6 * size, { x, size: 14 });
}

// Die Schoggi fällt in den Sack, beide sehen wo
function drawDrop() {
  const { y, size } = layout();
  const u = clamp(s.now / (DROP - 0.25), 0, 1);
  const x = slotX(s.at);
  const top = y - 190 * size;
  ctx.save();
  // verschwindet hinter dem Rand des Sacks
  ctx.beginPath();
  ctx.rect(0, 0, W, y - 76 * size);
  ctx.clip();
  drawChoc(ctx, x, top + (y - 40 * size - top) * u * u, 62 * size, u * 1.5 - 0.4);
  ctx.restore();
}

// Hinweis unter dem Tisch, mit der restlichen Zeit
function drawAsk(txt, u = null) {
  const { front } = layout();
  const wide = isWide();
  const y = wide ? TOP + 19 : front + 38;
  const x = wide ? W * 0.76 : W / 2;
  drawPill(txt, y, { x, size: wide ? 15 : 18, bg: wide ? undefined : 'rgba(10,18,38,.7)' });
  if (u !== null) drawTimeBar(x, y + (wide ? 19 : 24), wide ? 160 : Math.min(W * 0.6, 260), u, { h: 6 });
}

function drawHints() {
  const foe = nameOf(1);
  const who = hider();
  if (s.state === 'steckt') {
    if (who < 0) {
      const again = s.nr > TURNS;
      drawRibbon(again ? 'Nochmals!' : 'Entscheidung!', layout().back - 60, RED, { age: s.t });
      drawAsk('Die Kasse mischt, beide suchen');
    } else if (who) drawAsk(`${foe} versteckt die Schoggi …`);
    else drawAsk('In welchen Sack? Tippen!', 1 - s.t / HIDE);
  } else if (s.state === 'mischt') {
    if (who) drawAsk(s.now < DROP ? 'Merk dir den Sack!' : 'Nicht aus den Augen lassen!');
    else {
      const fakes = battle.rule === 'finte' ? 'Wischen! Antippen = Finte' : 'Wisch die Säcke durcheinander!';
      drawAsk(s.now < DROP ? 'Gleich mischen …' : fakes, clamp(mixLeft() / MIX, 0, 1));
      if (s.now >= DROP && !s.moves.length) drawHelp();
    }
  } else if (s.state === 'raet') {
    if (who && !s.picks[0]) drawAsk(isLast() ? 'Wo ist sie? Schnell!' : 'Wo ist die Schoggi?', 1 - s.t / GUESS);
    else if (who) drawAsk(`${foe} sucht noch …`);
    else {
      drawAsk(`${foe} sucht. Verwirren!`);
      lines().forEach((b, k) =>
        drawButton(b, LINES[k][0], '#ffffff', '#8a93a5', { size: Math.min(18, b.w / 6), ink: NAVY }),
      );
    }
  }
}

// Beim ersten Mal zeigt ein Finger, wie man wischt
function drawHelp() {
  const { y, gap, size } = layout();
  const u = (battle.t % 1.1) / 1.1;
  drawFinger(ctx, slotX(0) + gap * (REDUCED_MOTION ? 0.5 : u), y - 30 * size, 30, true);
}

// So hat jemand getippt: kleiner Kopf unter dem Sack
function drawPicks() {
  if (s.state !== 'zeigt' && s.state !== 'raet') return;
  const { y, size } = layout();
  s.picks.forEach((p, i) => {
    if (!p || p.k < 0 || (s.state === 'raet' && i)) return;
    const both = s.picks[0]?.k === s.picks[1]?.k ? (i ? 16 : -16) : 0;
    ctx.fillStyle = i ? RED : GREEN;
    circle(ctx, slotX(p.k) + both, y + 14 * size, 15);
    drawFigure(i, slotX(p.k) + both, y + 14 * size, 10);
  });
}

// Auflösung in einem Satz
function verdict() {
  const foe = nameOf(1);
  const who = scorer();
  if (isLast()) {
    const right = s.picks.map(p => p.k === place());
    if (who < 0) return ['Beide daneben!', BLUE];
    if (right[0] && right[1]) return [who ? `${foe} war schneller!` : 'Du warst schneller!', who ? RED : GREEN];
    if (!right[0] && !right[1]) return [who ? `Das Los: ${foe}` : 'Das Los: Du!', who ? RED : GREEN];
    return [who ? `${foe} findet sie!` : 'Gefunden!', who ? RED : GREEN];
  }
  const [mine, theirs] = s.picks;
  if (hider()) return who ? [mine.k < 0 ? 'Zu langsam!' : 'Reingefallen!', RED] : ['Gefunden!', GREEN];
  return who ? [`${foe} findet sie!`, RED] : [theirs.k < 0 ? `${foe} war zu langsam!` : 'Ausgetrickst!', GREEN];
}

function draw() {
  const { back, gap } = layout();
  drawShop({ k: Math.min(W / 390, (H - TOP) / 540), gy: back + 30 });
  drawPeople();
  drawTable();
  // Wer sucht, sieht deutlich: Diesen Platz kann man antippen
  if (s.state === 'raet' && hider() && !s.picks[0]) {
    const { y, size } = layout();
    ctx.fillStyle = 'rgba(255,210,63,.55)';
    for (let k = 0; k < bags(); k++) {
      ellipse(ctx, slotX(k), y + 3, gap * 0.44, 15 * size);
      ctx.fill();
    }
  }
  drawBags();
  drawPicks();
  const dark = darkness();
  if (dark) {
    // Wer mischt, sieht noch etwas. Wer zuschaut, sieht nichts
    ctx.fillStyle = `rgba(8,12,28,${dark * (hider() === 0 ? 0.55 : 0.985)})`;
    ctx.fillRect(0, TOP, W, H - TOP);
  }
  drawPoints(s.points, GOAL, TOP + 19, isWide() ? W * 0.2 : W / 2);
  drawWords();
  if (dark > 0.5 && hider() === 0) drawAsk('Licht aus: jetzt!', clamp(mixLeft() / MIX, 0, 1));
  else drawHints();
  if (s.state === 'zeigt' && s.counted) {
    const [txt, col] = verdict();
    const { front } = layout();
    drawRibbon(txt, isWide() ? H - 30 : front + 62, col, { size: 29, age: s.t - OPEN });
  }
}

export const welcherSack = {
  name: 'Welcher Sack?',
  goal: 'Wer findet die Schoggi? Drei Punkte gewinnen',
  how: [
    'Versteck die Schoggi in einem Sack und wisch die Säcke durcheinander',
    'Die andere Person schaut zu und tippt, wo sie ist. Danach wird gewechselt',
    'Gefunden gibt einen Punkt. Sonst geht er an die Person, die gemischt hat',
  ],
  rules: {
    vier: { n: 'Vier Säcke', t: 'Ein Sack mehr zum Verwechseln' },
    licht: { n: 'Licht aus', t: 'Beim Mischen geht immer wieder kurz das Licht aus' },
    finte: { n: 'Finten', t: 'Tippst du einen Sack nur an, zuckt er und bleibt stehen' },
  },
  icon(c) {
    drawChoc(c, 4, -18, 38, -0.5);
    drawSack(c, 0, 28, 0.36, { size: 0.6 });
  },
  plan,
  start,
  update,
  draw,
  receive,
  down,
  move,
  up,
  waiting() {
    const who = hider();
    if (s.state === 'steckt') return who === 1 && s.t > HIDE + 2;
    if (s.state === 'mischt') return who === 1 && s.now > DROP + MIX + 3;
    return s.state === 'raet' && (who === 0 || !!s.picks[0]) && s.t > GUESS + 2;
  },
  peek: () => ({ s, hider, bags, slotX, layout, lines, place, swapTime, isLast, DROP }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: asPoints,
  track: () => 'gang',
  musicLevel: () => clamp(2 + s.nr, 2, 7),
};
