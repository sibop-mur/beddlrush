// BeddlBattle: Kasse offen! Sechs Kassen, alle zu. Dann der Gong: Eine geht auf, und beide rasen los.
// Wer zuerst im Kreis davor bezahlt hat, holt den Punkt. Man kann sich wegschubsen, und manchmal schliesst sie gleich wieder.
// Der Gastgeber sucht die Kasse aus, die für beide etwa gleich weit weg ist, und meldet sie etwas im Voraus.
import { REDUCED_MOTION } from '../kern/dom.js';
import { clamp, randomOf } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx } from '../kern/leinwand.js';
import { burst } from '../kern/effekte.js';
import { arpeggio, audio, beep, tone } from '../ton/ton.js';
import { circle, drawSignText, glow, linearGradient, roundRect } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import {
  FIELD,
  STICK,
  drawHud,
  drawStick,
  fieldView,
  inField,
  newBackdrop,
  openField,
  resetLink,
  silence,
} from './arena.js';
import { GREEN, NAVY, RED, TOP, drawNameTag, drawPill, drawRibbon, isWide, nameOf } from './bild.js';
import { R, banging, drawCartAt, drawCrash, newPair } from './karren.js';
import { paintStand, paintTiles } from './laden.js';
import { asPoints, clock, decide, isHost, round2, send } from './runde.js';

const POINTS = 3;
const PAY = 0.75; // s im Kreis, dann ist bezahlt
const CROWDED = 0.4; // so viel langsamer geht es, wenn beide im Kreis stehen
const CALM = 5; // s, danach geht das Bezahlen immer schneller. Sonst schubsen sich zwei gleich Starke ewig weg
const EMPTY = 20; // s, dann schliesst eine Kasse wieder, wenn niemand dort steht
const RUNS = 8; // so viele Kassen gehen höchstens auf
const ZONE = 41; // Radius des Kreises
const PAUSE = 1.9; // s nach einem Punkt
const LEAD = 0.9; // s vorher meldet der Gastgeber die nächste Kasse
const TRICK = { '': 0.25, nass: 0.25, wechsel: 0.8, lampe: 0.15 }; // so oft schliesst sie gleich wieder
const NEAR = 75; // so nah muss man sein, bis eine kaputte Lampe angeht
// Einheiten pro s² und wie stark es bremst
const GRIP = { push: 430, drag: 1.6 };
const WET = { push: 330, drag: 0.8 };

// Kassen 1 bis 3 oben, 4 bis 6 unten. box = Tisch, zone = Kreis davor
const TILLS = [66, 195, 324].flatMap(x => [
  { x, up: true, box: [x - 52, 92, 104, 52], zone: [x, 144 + ZONE + 2] },
  { x, up: false, box: [x - 52, 506, 104, 52], zone: [x, 506 - ZONE + 6] },
]);
TILLS.sort((a, b) => b.up - a.up || a.x - b.x);

const STANDS = [
  { box: [66, 292, 86, 56], type: 'apfel', col: '#2fb36d' },
  { box: [238, 292, 86, 56], type: 'ruebli', col: '#8f4fe0' },
];
const BOXES = [...TILLS, ...STANDS].map(t => t.box);
const ROOM = [R + 3, 144 + R, FIELD.w - R - 3, 506 - R + 14];

let s = null;

// ---------- Ablauf ----------

function plan() {
  // erste Wartezeit je Durchgang, dazu, wer links startet
  return {
    waits: Array.from({ length: RUNS }, () => round2(1.5 + Math.random() * 1.6)),
    first: +(Math.random() < 0.5),
  };
}

function start() {
  const left = isHost() ? battle.plan.first : 1 - battle.plan.first;
  const spots = [
    [150, 415, 1],
    [240, 415, -1],
  ];
  s = {
    nr: 0,
    state: 'wartet', // wartet, offen, punkt
    wait: battle.plan.waits[0],
    calls: {}, // Durchgang -> { till, at, close, then }
    open: -1, // offene Kasse
    since: 0, // Uhr, als sie aufging
    shut: -1, // hat gerade wieder geschlossen
    pay: [0, 0], // wie weit beide mit Bezahlen sind
    claim: [0, 0], // Uhr, als jemand fertig bezahlt hatte
    claimT: 0,
    rung: false,
    points: [0, 0],
    last: 0,
    over: false,
    pair: newPair(left ? spots : [...spots].reverse(), {
      ...(battle.rule === 'nass' ? WET : GRIP),
      boxes: BOXES,
      room: ROOM,
      // ein kräftiger Rempler bringt beide beim Bezahlen durcheinander
      onBump(power) {
        if (power > 150) s.pay = s.pay.map(u => (u < 1 ? u * 0.4 : u));
      },
    }),
  };
  openField(56, 600);
  resetLink();
}

const far = (c, [x, y]) => Math.hypot(c.x - x, c.y - y);

// Kasse, die für beide etwa gleich weit weg ist und nicht gleich vor der Nase liegt
function fairTill(not = -1) {
  const [me, foe] = s.pair.carts;
  const list = TILLS.map((t, k) => ({ k, a: far(me, t.zone), b: far(foe, t.zone) })).filter(t => t.k !== not);
  const away = list.filter(t => Math.min(t.a, t.b) > 105);
  const sorted = (away.length ? away : list).sort((p, q) => Math.abs(p.a - p.b) - Math.abs(q.a - q.b));
  return randomOf(sorted.slice(0, 3)).k;
}

function announce() {
  const till = fairTill();
  const at = round2(clock() + LEAD);
  const trick = Math.random() < TRICK[battle.rule];
  const close = trick ? round2(at + 0.7 + Math.random() * 0.45) : 0;
  const call = [till, at, close, trick ? fairTill(till) : till];
  s.calls[s.nr] = call;
  send({ k: [s.nr, ...call] });
}

function update(dt) {
  const playing = battle.phase === 'spiel' && !s.over;
  s.pair.update(dt, playing);
  if (battle.phase !== 'spiel') return;
  s.wait -= dt;
  if (s.state === 'punkt') {
    if (s.wait <= 0) next();
    return;
  }
  const call = s.calls[s.nr];
  if (s.state === 'wartet') {
    if (!call) {
      if (isHost() && s.wait <= LEAD) announce();
      return;
    }
    const left = call[1] - clock();
    if (left < 0.42 && !s.rung) gong();
    if (left <= 0) openTill(call[0]);
    return;
  }
  if (call[2] && s.shut < 0 && clock() >= call[2]) {
    s.shut = s.open;
    beep(300, 0.3, 'sawtooth', 0.05, 120);
    openTill(call[3]);
  }
  payUp(dt);
  if (isHost()) judge();
}

function gong() {
  s.rung = true;
  if (audio) for (const [f, v] of GONG) tone(f, audio.currentTime + 0.01, 0.9, 'sine', v);
}
const GONG = [
  [660, 0.13],
  [1320, 0.05],
  [1980, 0.02],
];

function openTill(k) {
  s.state = 'offen';
  s.open = k;
  s.since = clock();
  s.pay = [0, 0];
  if (audio) for (const [f, v] of GONG) tone(f * 0.794, audio.currentTime + 0.01, 1.1, 'sine', v);
}

const inZone = c => far(c, TILLS[s.open].zone) < ZONE;

function payUp(dt) {
  const there = s.pair.carts.map(inZone);
  const hurry = 1 + 0.35 * Math.max(0, clock() - s.since - CALM);
  const speed = hurry * (there[0] && there[1] ? CROWDED : 1);
  for (const i of [0, 1]) {
    if (s.pay[i] >= 1 && (i || s.claim[0])) continue;
    const before = s.pay[i];
    s.pay[i] = clamp(before + (there[i] ? (dt * speed) / PAY : -dt * 2.5), 0, 1);
    if (!i && Math.floor(s.pay[0] * 5) > Math.floor(before * 5)) beep(900 + 500 * s.pay[0], 0.05, 'square', 0.035);
  }
  if (s.pay[0] >= 1 && !s.claim[0]) {
    s.claim[0] = clock();
    send({ h: [s.nr, round2(clock())] });
  }
}

// Der Gastgeber wartet kurz: Vielleicht hatte der andere schon vorher bezahlt, und die Meldung ist noch unterwegs
function judge() {
  if (!s.claim[0] && !s.claim[1]) {
    if (clock() - s.since < EMPTY || Math.max(...s.pay)) return;
    send({ p: [s.nr, -1] });
    score(-1);
    return;
  }
  if (!s.claimT) s.claimT = clock();
  if (clock() - s.claimT < 0.35) return;
  const [a, b] = s.claim;
  const who = !b || (a && a <= b) ? 0 : 1;
  send({ p: [s.nr, who] });
  score(who);
}

// who: 0 = Punkt für mich, 1 = für das Gegenüber, -1 = niemand war dort
function score(who) {
  if (s.state === 'punkt') return;
  Object.assign(s, { state: 'punkt', wait: PAUSE, last: who });
  s.over = s.nr + 1 >= RUNS;
  if (who < 0) {
    Object.assign(s, { shut: s.open, open: -1 });
    beep(300, 0.3, 'sawtooth', 0.05, 120);
    return;
  }
  s.points[who]++;
  s.pay[who] = 1;
  const { k, x, y } = fieldView();
  const c = s.pair.carts[who];
  burst(x + c.x * k, y + (c.y - 30) * k, ['#2fb36d', '#3a86ff', '#e0559a'], 16, 'noetli');
  if (who) beep(300, 0.3, 'triangle', 0.08, 180);
  else arpeggio([784, 1047, 1568], 70, 0.06);
  s.over ||= s.points[who] >= POINTS;
  if (s.over && isHost()) s.wait = 1.2;
}

function next() {
  if (s.over) {
    const [a, b] = s.points;
    if (isHost()) decide(a === b ? Math.random() < 0.5 : a > b, { n: a }, { n: b });
    return;
  }
  s.nr++;
  Object.assign(s, { state: 'wartet', open: -1, shut: -1, pay: [0, 0], claim: [0, 0], claimT: 0, rung: false });
  s.wait = battle.plan.waits[s.nr];
}

function receive(d) {
  if (d.k) s.calls[d.k[0]] = d.k.slice(1).map(Number);
  else if (d.h) {
    if (+d.h[0] === s.nr) s.claim[1] = +d.h[1];
  } else if (d.p) {
    // war dieses Handy kurz weg, steht es noch beim letzten Punkt
    if (+d.p[0] > s.nr && s.state === 'punkt') next();
    if (+d.p[0] === s.nr) score(d.p[1] < 0 ? -1 : 1 - d.p[1]);
  } else s.pair.receive(d);
}

// ---------- Zeichnen ----------

const drawFloor = newBackdrop();

function paintFloor(c) {
  const { k, x, y } = fieldView();
  inField(() => {
    // der Boden geht bis an den Rand des Bildschirms
    const edge = [-x / k - 50, -y / k - 50, FIELD.w + x / k + 50, FIELD.h + y / k + 60];
    paintTiles(c, edge, '#e7ebf2', '#d9dfe9', 'rgba(255,255,255,.9)');
    TILLS.forEach((t, i) => paintCounter(c, t, i + 1));
    for (const { box, type, col } of STANDS) paintStand(c, box, type, col);
  }, c);
}

// Kassentisch mit Förderband und Nummer
function paintCounter(c, { box: [x, y, w, h] }, nr) {
  c.fillStyle = 'rgba(20,33,61,.2)';
  roundRect(c, x - 4, y + h - 9, w + 11, 17, 8);
  c.fill();
  c.fillStyle = '#c9d2de';
  roundRect(c, x, y, w, h, 8);
  c.fill();
  c.fillStyle = '#2c313a';
  roundRect(c, x + 6, y + 5, w * 0.6, h - 24, 4);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.1)';
  for (let q = x + 12; q < x + w * 0.58; q += 11) c.fillRect(q, y + 5, 4, h - 24);
  c.fillStyle = '#5b6475';
  roundRect(c, x + w * 0.71, y + 4, w * 0.23, h - 22, 4);
  c.fill();
  c.fillStyle = '#9be7ff';
  roundRect(c, x + w * 0.74, y + 7, w * 0.17, (h - 22) * 0.5, 2);
  c.fill();
  c.fillStyle = linearGradient(c, 0, y + h - 17, 0, y + h, [
    [0, '#ff9d3a'],
    [1, '#e8730a'],
  ]);
  roundRect(c, x, y + h - 17, w, 17, 6);
  c.fill();
  drawSignText(c, `KASSE ${nr}`, x + w / 2, y + h - 8.5, 9, w - 20, '#ffffff');
}

const lampOn = k => {
  if (k !== s.open || s.state === 'wartet') return false;
  if (battle.rule !== 'lampe' || s.state === 'punkt') return true;
  // Lampen kaputt: Man merkt es erst, wenn jemand in der Nähe ist
  return s.pair.carts.some(c => far(c, TILLS[k].zone) < NEAR);
};

// Schild mit Nummer: oben über dem Tisch, unten davor
function drawSign(k) {
  const { x, up } = TILLS[k];
  const y = up ? 72 : 578;
  const on = lampOn(k);
  const shut = k === s.shut && !on;
  ctx.save();
  ctx.translate(x - 25, y);
  if (shut && !REDUCED_MOTION) ctx.rotate(Math.sin(battle.t * 30) * 0.1);
  ctx.fillStyle = NAVY;
  roundRect(ctx, -22, -18, 44, 36, 8);
  ctx.fill();
  ctx.fillStyle = on ? '#1fb45c' : shut ? '#d22f3e' : '#4b5875';
  roundRect(ctx, -18, -14, 36, 28, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  roundRect(ctx, -16, -12, 32, 9, 4);
  ctx.fill();
  drawSignText(ctx, String(k + 1), 0, 1, 18, 30, on || shut ? '#ffffff' : '#a9b4ca');
  ctx.restore();
}

// An der offenen Kasse steht jemand und winkt
function drawCashier(k) {
  const { x, up } = TILLS[k];
  const hop = REDUCED_MOTION ? 0 : Math.abs(Math.sin(battle.t * 7)) * 5;
  glow(ctx, x, up ? 72 : 578, 70, '#5dff9b', 0.75);
  ctx.save();
  ctx.beginPath();
  if (up) ctx.rect(x - 10, 20, 70, 73);
  else ctx.rect(x - 10, 534, 70, 90);
  ctx.clip();
  ctx.translate(x + 24, (up ? 82 : 584) - hop);
  ctx.scale(19, 19);
  drawChar(ctx, 'zett', false, { wear: 'schuerze' });
  ctx.restore();
}

function drawZone(k) {
  const [x, y] = TILLS[k].zone;
  const pulse = REDUCED_MOTION ? 0 : Math.sin(battle.t * 9) * 2.5;
  ctx.fillStyle = 'rgba(31,180,92,.26)';
  circle(ctx, x, y, ZONE);
  ctx.strokeStyle = '#1fb45c';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.arc(x, y, ZONE + pulse, battle.t, battle.t + 7);
  ctx.stroke();
  ctx.setLineDash([]);
  // so weit sind beide mit Bezahlen
  ctx.lineCap = 'round';
  for (const i of [1, 0]) {
    if (s.pay[i] <= 0) continue;
    const r = ZONE - 7 - i * 9;
    ctx.strokeStyle = i ? RED : GREEN;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * s.pay[i]);
    ctx.stroke();
  }
}

function draw() {
  drawFloor(battle.nr, paintFloor);
  const { carts, bang } = s.pair;
  inField(() => {
    const on = s.open >= 0 && s.state !== 'wartet';
    if (on && (s.state === 'punkt' || lampOn(s.open))) drawZone(s.open);
    if (on && lampOn(s.open)) drawCashier(s.open);
    TILLS.forEach((_, k) => drawSign(k));
    const order = carts[0].y > carts[1].y ? [1, 0] : [0, 1];
    for (const i of order) drawCartAt(i, carts[i], 25, { sad: s.state === 'punkt' && s.last !== i });
    if (!banging(bang) || !bang.loud) {
      for (const i of [1, 0]) {
        const c = carts[i];
        drawNameTag(ctx, nameOf(i), c.x + c.ex, c.y + c.ey - 80, 14);
      }
    }
    drawCrash(bang);
  });
  drawNews();
  if (battle.phase === 'spiel') drawStick();
}

// Durchsage über den Kassen, quer links neben dem Feld
function news() {
  const at = clock() - s.since;
  if (s.state === 'punkt') {
    if (s.last < 0) return [`Kasse ${s.shut + 1} schliesst wieder!`, RED, PAUSE - s.wait];
    if (s.last) return [`Punkt für ${nameOf(1)}!`, RED, PAUSE - s.wait];
    return ['Bezahlt! Punkt für dich', GREEN, PAUSE - s.wait];
  }
  if (s.state === 'wartet') return s.rung ? ['Achtung …', '#4b5875', 9] : ['', '', 0];
  if (s.shut >= 0 && at < 0.75) return [`Kasse ${s.shut + 1} schliesst!`, RED, at];
  return [`Kasse ${s.open + 1} ist offen!`, GREEN, s.shut >= 0 ? at - 0.75 : at];
}

function drawNews() {
  const { k, x, y } = fieldView();
  const at = y + 28 * k;
  const [txt, col, age] = news();
  if (isWide()) {
    drawHud(s.points, POINTS, '');
    if (txt) drawPill(txt, TOP + 78, { x: x / 2, size: 18, bg: col });
    return;
  }
  // Auf kleinen Handys ist nur für eines Platz: Dann steht der Punktestand zwischen den Durchsagen
  if (!txt || at - 24 * k > TOP + 38) drawHud(s.points, POINTS, '');
  if (txt) drawRibbon(txt, at, col, { size: 23 * Math.min(1.2, k), age, turn: 0 });
}

export const kasse = {
  name: 'Kasse offen!',
  goal: 'Wer steht dreimal zuerst an der offenen Kasse?',
  how: [
    'Finger aufsetzen und ziehen: fahren',
    'Rase in den grünen Kreis und bezahle',
    'Steht schon jemand dort? Schubsen!',
  ],
  rules: {
    wechsel: { n: 'Schichtwechsel', t: 'Fast jede Kasse schliesst gleich wieder, dann geht eine andere auf' },
    nass: { n: 'Frisch geputzt', t: 'Der Boden ist nass, die Wägeli rutschen weiter' },
    lampe: { n: 'Lampen kaputt', t: 'Keine Kasse leuchtet: Hör auf die Durchsage und such die Nummer' },
  },
  icon(c) {
    c.fillStyle = NAVY;
    roundRect(c, -25, -26, 50, 50, 10);
    c.fill();
    c.fillStyle = linearGradient(c, 0, -20, 0, 20, [
      [0, '#4be38a'],
      [1, '#128a45'],
    ]);
    roundRect(c, -20, -21, 40, 40, 7);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.25)';
    roundRect(c, -17, -18, 34, 12, 5);
    c.fill();
    drawSignText(c, '3', 0, 0, 25, 30, '#ffffff');
  },
  plan,
  start,
  update,
  draw,
  receive,
  ...STICK,
  peek: () => ({ s, TILLS, boxes: BOXES, room: ROOM }),
  waiting: () => silence() > 2.5,
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'aktion',
  musicLevel: () => clamp(3 + s.points[0] + s.points[1], 3, 8),
};
