// BeddlBattle: Greifarm. Zwei Greifer fahren an der gleichen Schiene im gleichen Kasten.
// Ziehen = fahren, loslassen = zupacken. Wer zuerst fünf goldene Chäsli im eigenen Fach hat, gewinnt.
// Das eigene Fach ist auf jedem Handy links: Was vom anderen Handy kommt, wird gespiegelt.
// Jedes Handy rechnet den eigenen Greifer genau. Wem ein Chäsli gehört, sagt im Zweifel der Gastgeber.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, hash } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { drawItem, paintItem } from '../zeichnen/artikel.js';
import { circle, drawTextOn, ellipse, glow, linearGradient, poly, roundRect } from '../zeichnen/formen.js';
import { duck } from '../zeichnen/wagenseite.js';
import {
  FIELD,
  drawDarkness,
  drawHud,
  headStart,
  hear,
  inField,
  lag,
  newBackdrop,
  openField,
  resetLink,
  silence,
  tell,
  toField,
  toScreen,
} from './arena.js';
import { GOLD, GREEN, NAVY, RED, drawFigure, drawPill, isWide, nameOf } from './bild.js';
import { crash, dazed, drawCrash, newBang } from './karren.js';
import { drawCheese, drawFinger, drawRays, drawStar } from './requisiten.js';
import { asPoints, clock, decide, gameTime, isHost, round2, send } from './runde.js';

const GOAL = 5;
const MID = FIELD.w / 2;
const TRAY = 50; // über dem eigenen Fach
const EDGE = 80; // bis hier geht das Fach
const PILE = [100, FIELD.w - 100]; // hier liegen die Waren
const GAP = 62; // näher kommen sich die beiden Greifer nicht
const CATCH = 15; // so weit daneben erwischt man ein Chäsli noch
const [PUSH, FAST, LOADED] = [950, 225, 160]; // Schub, Tempo leer und mit Chäsli
const [DOWN, SHUT, LIFT, DROP] = [0.5, 0.22, 0.85, 0.4]; // s
const [KNOCK, SHAKE] = [40, 100]; // ab diesem Tempo knallt es, ab diesem fällt das Chäsli heraus
const FIRM = 4.5; // s: So lange hält ein gerammter Greifer danach besonders fest
const LATE = 70; // s: Ab dann halten beide fest, damit es ein Ende hat
const COLORS = [
  [GREEN, '#14713c'],
  [RED, '#a01c28'],
];

// Hochkant ist der Kasten hoch, quer niedrig. Die Breite ist auf jedem Handy gleich, nur auf sie kommt es an
const TALL = { top: 42, rail: 124, rest: 158, floor: 428, base: 494, foot: 560, man: 19 };
const FLAT = { top: 3, rail: 70, rest: 92, floor: 240, base: 282, foot: 327, man: 14 };
const geo = () => (isWide() ? FLAT : TALL);
const surface = x => geo().floor - 18 * Math.cos(((x - MID) / 115) * (Math.PI / 2));

const DUDS = [
  ['ruebli', 'Nur es Rüebli!'],
  ['wc', 'WC-Papier?!'],
  ['banane', 'En Banane ...'],
  ['', 'Quak!'],
  ['brot', 'Altes Brot!'],
  ['', 'Nüüt!'],
  ['milch', 'Nur Milch!'],
  ['apfel', 'En Öpfel ...'],
];

let s = null;

// ---------- Ablauf ----------

// x-Orte in der Sicht des Gastgebers. Am Anfang liegt vor jedem Fach eines, das dritte in der Mitte
const plan = () => ({ near: Math.round(118 + Math.random() * 22), seed: Math.floor(Math.random() * 1e6) });

const newArm = x => ({
  x,
  v: 0,
  was: 0, // Tempo vor einem Schritt
  to: x, // dorthin will er
  e: 0, // Abstand zwischen gezeichnetem und gerechnetem Ort, geht schnell gegen null
  q: 0, // so weit hängt der Greifer neben dem Wagen
  u: 0,
  state: 'frei', // frei, ab, zu, auf, leert
  t: 0,
  land: x, // hier kommt er unten an
  held: null,
  off: 0, // so schief hängt das Chäsli
  dud: null,
  firm: 0,
  stun: 0,
  drops: 0,
});

function start({ near }) {
  openField(0, isWide() ? FLAT.foot + 3 : FIELD.h);
  resetLink();
  s = {
    arms: [newArm(TRAY + 40), newArm(FIELD.w - TRAY - 40)],
    gold: [],
    points: [0, 0],
    done: [0, 0], // wann das letzte Chäsli im Fach lag, auf der Uhr des Gastgebers
    finger: null,
    keys: 0,
    bang: newBang(),
    flops: [], // was gerade wieder hinunterfällt
    news: null, // { txt, x, y, t, col }
    refill: [], // nur beim Gastgeber: so lange geht es, bis ein neues kommt
    wait: 0,
    sent: 0,
    learnt: 0, // so oft schon zugepackt
  };
  const stink = battle.rule === 'stink';
  [near, MID, FIELD.w - near].forEach((x, id) => addGold(id, view(x), stink && id === 1));
}

const go = () => {
  s.wait = headStart();
};

const flip = x => FIELD.w - x;
// Orte aus dem Plan in der eigenen Sicht
const view = x => (isHost() ? x : flip(x));
const locked = a => a.state !== 'frei';
const isFirm = a => a.firm > 0 || gameTime() > LATE;

function addGold(id, x, stink, fresh = false) {
  // state: liegt, greifer, faellt, fach, weg
  s.gold.push({ id, x, stink, state: fresh ? 'faellt' : 'liegt', who: -1, t: 0, from: geo().rail });
}
const goldOf = id => s.gold.find(g => g.id === +id);

function update(dt) {
  s.bang.t += dt;
  if (s.news) s.news.t += dt;
  s.wait -= dt;
  if (s.wait > 0) return;
  const me = s.arms[0];
  if (s.finger) s.finger.t += dt;
  me.to =
    battle.phase !== 'spiel' || !(s.finger || s.keys)
      ? me.x + me.v * 0.08
      : clamp(s.keys ? me.x + s.keys * 60 : s.finger.x, TRAY, flip(TRAY));
  for (let left = dt; left > 0; left -= 0.012) {
    const step = Math.min(left, 0.012);
    for (const a of s.arms) roll(a, step);
    collide();
    for (const a of s.arms) swing(a, step);
  }
  s.arms.forEach((a, i) => {
    a.e *= Math.exp(-11 * dt);
    a.firm = Math.max(0, a.firm - dt);
    work(a, i, dt);
  });
  for (const g of s.gold) fall(g, dt);
  s.gold = s.gold.filter(g => g.state !== 'weg');
  for (const f of s.flops) f.t += dt;
  s.flops = s.flops.filter(f => f.t < 0.5);
  if (battle.phase !== 'spiel') return;
  if (me.held && me.state === 'frei') carry(me);
  tell([me.x, me.v, me.to], dt, Math.abs(me.to - s.sent) > 24 && !!(s.sent = me.to));
  if (isHost()) manage(dt);
}

// ---------- Fahren und schwingen ----------

function roll(a, dt) {
  a.stun = Math.max(0, a.stun - dt);
  if (locked(a)) {
    a.v = 0;
    return;
  }
  const top = a.held ? LOADED : FAST;
  const want = clamp((a.to - a.x) * 8, -top, top);
  a.v += clamp((want - a.v) * 14, -PUSH, PUSH) * (a.stun > 0 ? 0.15 : 1) * dt;
  a.x += a.v * dt;
  if (a.x >= TRAY && a.x <= flip(TRAY)) return;
  a.x = clamp(a.x, TRAY, flip(TRAY));
  a.v *= -0.2;
}

// Der Greifer hängt am Seil: Wird der Wagen schneller oder langsamer, kommt er nicht so schnell nach
function swing(a, dt) {
  const jolt = a.v - a.was;
  a.was = a.v;
  if (locked(a)) return;
  const [pull, calm, most] = battle.rule === 'seil' ? [15, 0.75, 52] : [44, 3.2, 38];
  a.u += (-pull * a.q - calm * a.u) * dt - jolt;
  a.q = clamp(a.q + a.u * dt, -most, most);
}

// Die beiden kommen nicht aneinander vorbei. Wer gerade unten ist, steht fest
function collide() {
  const [me, foe] = s.arms;
  const over = GAP - (foe.x - me.x);
  if (over <= 0) return;
  const mine = locked(me) === locked(foe) ? 0.5 : locked(me) ? 0 : 1;
  me.x = Math.max(TRAY, me.x - over * mine);
  foe.x = Math.min(flip(TRAY), me.x + GAP);
  me.x = foe.x - GAP;
  const power = me.v - foe.v;
  if (power <= 0) return;
  const mid = (me.v + foe.v) / 2;
  // Sanft berührt bleiben sie aneinander stehen, mit Anlauf fliegen sie auseinander
  const kick = (power / 2) * clamp(power / 240, 0.1, 0.85);
  const hard = power > KNOCK && s.bang.t > 0.3;
  knock(me, mid - kick, hard);
  knock(foe, mid + kick, hard);
  if (!hard) return;
  // hat das andere Handy den Putsch nicht gesehen, übernimmt es diesen Schwung
  send({ b: [round2(-foe.v), Math.round(power)] });
  meet(power);
}

// Neues Tempo nach einem Stoss. Knallt es, stossen die Greifer zusammen und schwingen darum nicht zueinander
function knock(a, v, hard) {
  const to = locked(a) ? 0 : v;
  if (hard) a.was += to - a.v;
  a.v = to;
}

function meet(power) {
  const [me, foe] = s.arms;
  const at = a => ({ x: a.x + a.q + a.e, y: clawY(a) + 56 });
  crash(s.bang, at(me), at(foe), power * 1.3);
  me.stun = foe.stun = dazed(power) * 0.8;
  me.u -= power * 0.6;
  foe.u += power * 0.6;
  if (me.held && power > SHAKE && !isFirm(me)) lose(true);
}

// Fuhr zu schnell, wem ein schief gepacktes Chäsli aus dem Greifer rutscht
function carry(me) {
  if (me.x < TRAY + 5) empty(me);
  else if (!isFirm(me) && Math.abs(me.q) > slipAt(me)) lose(false);
}
const slipAt = a => (battle.rule === 'seil' ? 46 : 25) - Math.abs(a.off) * 1.15;

// ---------- Zupacken ----------

function drop() {
  const me = s.arms[0];
  if (locked(me) || battle.phase !== 'spiel' || s.wait > 0) return;
  if (me.held) {
    if (me.held.stink) lose(false);
    return;
  }
  s.learnt++;
  me.dud = hash(battle.plan.seed + (isHost() ? 0 : 77), me.drops) % DUDS.length;
  send({ d: [round2(me.x), round2(me.x + me.q), me.dud] });
  lower(me, me.x + me.q, 0);
  beep(620, DOWN, 'triangle', 0.05, 260);
}

function lower(a, land, t) {
  Object.assign(a, { state: 'ab', t, v: 0, u: 0, land: clamp(land, 34, FIELD.w - 34), drops: a.drops + 1, held: null });
  a.q = a.land - a.x;
}

const NEXT = { ab: [DOWN, 'zu'], zu: [SHUT, 'auf'], auf: [LIFT, 'frei'], leert: [DROP, 'frei'] };

function work(a, i, dt) {
  if (!locked(a)) return;
  a.t += dt;
  // beim Hochziehen kommt das Seil wieder in die Mitte
  if (a.state === 'auf') a.q = (a.land - a.x) * (1 - ease(a.t / LIFT));
  const [long, then] = NEXT[a.state];
  if (a.t < long) return;
  a.t -= long;
  a.state = then;
  if (then === 'zu') shut(a, i);
  if (then !== 'frei') return;
  Object.assign(a, { q: 0, u: 0 });
  if (!a.held && a.dud !== null) flop(a, i);
  a.dud = null;
}

const ease = u => 1 - (1 - clamp(u, 0, 1)) ** 2;

function shut(a, i) {
  if (audio) noiseHit(audio.currentTime + 0.004, 2400, 0.05, i ? 0.03 : 0.08, 'bandpass');
  if (i || battle.phase !== 'spiel') return;
  const near = s.gold
    .filter(g => g.state === 'liegt' && Math.abs(g.x - a.land) <= CATCH)
    .sort((g, h) => Math.abs(g.x - a.land) - Math.abs(h.x - a.land))[0];
  if (!near) return;
  take(near, 0, near.x - a.land);
  send({ n: [near.id, round2(a.off)] });
  arpeggio([780, 1040], 60, 0.05);
  buzz(20);
}

function take(g, who, off) {
  const a = s.arms[who];
  Object.assign(g, { state: 'greifer', who, t: 0 });
  Object.assign(a, { held: g, off });
}

// Nur ein Rüebli: Es fällt gleich wieder hinunter
function flop(a, i) {
  const dud = DUDS[a.dud];
  s.flops.push({ dud, x: a.x, from: clawY(a) + 44, t: 0 });
  if (!i) say(dud[1], a.x, clawY(a) + 98, '#ffffff');
}

function lose(rammed) {
  const me = s.arms[0];
  const g = me.held;
  me.held = null;
  const x = me.x + me.q;
  if (x < EDGE && !g.stink) {
    me.held = g;
    empty(me);
    return;
  }
  if (rammed) me.firm = FIRM;
  spill(g, clamp(x, ...PILE), clawY(me));
  send({ v: [g.id, round2(g.x), +rammed] });
  if (g.stink && !rammed) return;
  say(rammed ? 'Hey! Mein Chäs!' : 'Zu schnell!', clamp(me.x, 84, 306), clawY(me) + 104, GOLD);
  beep(420, 0.35, 'sawtooth', 0.04, 130);
}

function spill(g, x, y) {
  Object.assign(g, { state: 'faellt', who: -1, t: 0, x, from: y + 46 });
}

// Über dem Fach geht der Greifer von selber auf
function empty(me) {
  const g = me.held;
  bank(0, g);
  send({ p: [g.id, s.points[0], round2(clock())] });
}

function bank(i, g) {
  const a = s.arms[i];
  Object.assign(a, { state: 'leert', t: i ? lag() : 0, v: 0, held: null, dud: null });
  Object.assign(g, { state: 'fach', who: i, t: 0, x: i ? flip(TRAY) : TRAY, from: clawY(a) + 46 });
  if (s.points[i] >= GOAL) return;
  s.points[i] = Math.max(0, s.points[i] + (g.stink ? -1 : 1));
  if (isHost()) s.refill.push({ t: 0.9, stink: g.stink });
  if (g.stink) {
    say(i ? 'Stinkkäse! Haha!' : 'Pfui, Stinkkäse!', i ? 300 : 96, geo().floor - 70, '#b8f07a');
    beep(260, 0.5, 'sawtooth', 0.05, 90);
  } else if (!i) {
    arpeggio([784, 988, 1175, 1568], 65, 0.06);
    buzz(35);
  } else beep(360, 0.25, 'triangle', 0.06, 240);
}

function fall(g, dt) {
  g.t += dt;
  if (g.state === 'faellt' && g.t > 0.5) {
    g.state = 'liegt';
    if (audio) noiseHit(audio.currentTime + 0.004, 500, 0.07, 0.09, 'lowpass');
  }
  if (g.state === 'fach' && g.t > 0.5) {
    g.state = 'weg';
    if (!g.stink) burst(...toScreen(g.x, geo().base - 24), [GOLD, '#fff3a6', '#ffffff'], 12);
  }
}

// So viele Chäsli sind nach dem Anfang im Spiel. Knapp, damit man sich in die Quere kommt
const supply = () => (battle.rule === 'stink' ? 3 : 2);

// Nur beim Gastgeber: Nachschub und Schluss
function manage(dt) {
  for (const r of s.refill) r.t -= dt;
  const due = s.refill.find(r => r.t <= 0);
  if (due && s.gold.filter(g => g.state !== 'fach').length < supply()) {
    s.refill.splice(s.refill.indexOf(due), 1);
    s.made = (s.made ?? 2) + 1;
    const x = freeSpot();
    addGold(s.made, x, due.stink, true);
    send({ c: [s.made, round2(x), +due.stink] });
  }
  if (s.points[0] >= GOAL) s.done[0] ||= clock();
  const [a, b] = s.done;
  if (!a && !b) return;
  s.end = (s.end ?? 0) + dt;
  if (s.end < 0.9) return;
  const won = !b || (a > 0 && a <= b);
  decide(won, { n: won ? GOAL : Math.min(s.points[0], GOAL - 1) }, { n: won ? Math.min(s.points[1], GOAL - 1) : GOAL });
}

// Neue Chäsli kommen in die Mitte, wo beide gleich weit haben, aber nicht auf ein anderes drauf
function freeSpot() {
  const free = Array.from({ length: 12 }, () => MID + (Math.random() - 0.5) * 140);
  const room = x =>
    Math.min(60, ...s.gold.filter(g => g.state === 'liegt' || g.state === 'faellt').map(g => Math.abs(g.x - x)));
  return free.sort((a, b) => room(b) - room(a))[0];
}

function say(txt, x, y, col) {
  s.news = { txt, x, y, t: 0, col };
}

function receive({ o, z, b, d, n, v, p, c }) {
  const [me, foe] = s.arms;
  if (o) {
    if (hear(z) && !locked(foe)) follow(foe, o.map(Number));
  } else if (b) {
    if (s.bang.t < 0.35) return;
    knock(me, +b[0] || 0, true);
    meet(+b[1] || 0);
  } else if (d) {
    foe.x = flip(+d[0]);
    foe.dud = clamp(+d[2] || 0, 0, DUDS.length - 1);
    lower(foe, flip(+d[1]), lag() * battle.speed);
  } else if (n) {
    const g = goldOf(n[0]);
    // haben beide gleichzeitig zugepackt, gehört es dem Gastgeber
    if (!g || (isHost() && g.state === 'greifer')) return;
    if (me.held === g) me.held = null;
    take(g, 1, -n[1]);
  } else if (v) {
    const g = goldOf(v[0]);
    if (!g || g.who !== 1) return;
    foe.held = null;
    if (+v[2]) {
      foe.firm = FIRM;
      say('Rausgeschüttelt!', clamp(foe.x, 84, 306), clawY(foe) + 104, GOLD);
    }
    spill(g, flip(+v[1]), clawY(foe));
  } else if (p) {
    const g = goldOf(p[0]);
    if (!g) return;
    bank(1, g);
    s.points[1] = +p[1];
    if (s.points[1] >= GOAL) s.done[1] = +p[2] + lag();
  } else if (c) addGold(+c[0], flip(+c[1]), !!+c[2], true);
}

// Meldung vom anderen Handy: Dort war er vor kurzem. Mit derselben Rechnung geht es bis jetzt weiter
function follow(foe, [x, v, to]) {
  const old = foe.x + foe.e;
  Object.assign(foe, { x: flip(x), v: -v, to: flip(to) });
  for (let t = lag() * battle.speed; t > 0; t -= 0.02) roll(foe, Math.min(t, 0.02));
  foe.was = foe.v;
  foe.e = clamp(old - foe.x, -50, 50);
}

// ---------- Eingabe ----------

function lay(px, py, id) {
  s.finger = { id, x: toField(px, py)[0], t: 0 };
}

const INPUT = {
  down(px, py, id) {
    if (!s.finger) lay(px, py, id);
  },
  move(px, py, id) {
    // wer den Finger schon vor dem Start aufgesetzt hat, soll ihn nicht heben müssen
    if (!s.finger) lay(px, py, id);
    else if (s.finger.id === id) [s.finger.x] = toField(px, py);
  },
  up(id) {
    if (s.finger?.id !== id) return;
    const { t } = s.finger;
    s.finger = null;
    // nur angetippt ist noch nicht gefahren
    if (t > 0.1 || s.arms[0].held?.stink) drop();
  },
  key(e) {
    const dir = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }[e.key];
    if (dir) s.keys = dir;
    else if (e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault?.();
      if (!e.repeat) drop();
    }
  },
  keyUp(e) {
    if (/^(Arrow(Left|Right)|a|d)$/.test(e.key)) s.keys = 0;
  },
};

// ---------- Kasten ----------

const drawBack = newBackdrop();
const drawFront = newBackdrop();
const [X0, X1] = [22, FIELD.w - 22]; // Glas
const SLOT = 125 / GOAL; // Platz für ein Chäsli auf dem Pult

// Ware, x, wie tief, Grösse, Drehung
const HEAP = [
  ['wasser', 112, 0, 80, -0.8],
  ['kaffee', 284, 4, 78, 0.4],
  ['joghurt', 146, -4, 74, 0.3],
  ['eier', 246, -4, 84, -0.15],
  ['brot', 196, -4, 88, 0.1],
  ['milch', 104, 34, 82, 0.5],
  ['schoggi', 160, 26, 78, -0.4],
  ['wc', 222, 24, 80, 0.2],
  ['ruebli', 268, 32, 82, 0.7],
];
const FRONT = [
  ['banane', 122, 58, 84, 0.2],
  ['apfel', 164, 62, 74, -0.2],
  ['kaese', 206, 60, 78, 0.1],
  ['schoggi', 246, 64, 78, 0.35],
  ['joghurt', 286, 60, 74, -0.2],
  ['kaffee', 92, 74, 70, -0.5],
];

function paintGoods(c, list) {
  for (const [type, x, dy, size, turn] of list) {
    c.save();
    c.translate(x, surface(x) + dy * (isWide() ? 0.72 : 1) + 6);
    c.rotate(turn);
    c.scale(size, size);
    paintItem(c, type);
    c.restore();
  }
}

function paintBack(c) {
  c.fillStyle = linearGradient(c, 0, 0, 0, H, [
    [0, '#5a2a9c'],
    [1, '#2d1254'],
  ]);
  c.fillRect(0, 0, W, H);
  drawRays(c, W / 2, H / 2, Math.hypot(W, H), 'rgba(255,255,255,.045)', 0.1, 14);
  inField(() => {
    const { top, rail, floor, base, foot } = geo();
    c.fillStyle = '#b01757';
    roundRect(c, 6, top + 4, 378, foot - top, 22);
    c.fill();
    c.fillStyle = linearGradient(c, 0, top, 0, foot, [
      [0, '#ff6fa8'],
      [1, '#e0448f'],
    ]);
    roundRect(c, 6, top, 378, foot - top - 3, 22);
    c.fill();
    c.fillStyle = linearGradient(c, 0, top + 24, 0, base, [
      [0, '#24366b'],
      [1, '#4c6cc0'],
    ]);
    c.fillRect(X0, top + 24, X1 - X0, base - top - 24);
    c.save();
    c.beginPath();
    c.rect(X0, top + 24, X1 - X0, base - top - 24);
    c.clip();
    glow(c, MID, top + 60, 220, '#a9c8ff', 0.45);
    // Fächer: links das eigene
    for (const i of [0, 1]) {
      const x = i ? FIELD.w - EDGE : X0;
      c.fillStyle = linearGradient(c, 0, floor - 26, 0, base, [
        [0, i ? 'rgba(230,57,70,.25)' : 'rgba(31,157,85,.25)'],
        [1, i ? 'rgba(230,57,70,.85)' : 'rgba(31,157,85,.9)'],
      ]);
      c.fillRect(x, floor - 26, EDGE - X0, base - floor + 26);
      c.fillStyle = 'rgba(255,255,255,.7)';
      const [ax, ay] = [i ? flip(TRAY) + 1 : TRAY + 1, base - 26];
      poly(c, [
        [ax - 13, ay - 12],
        [ax + 13, ay - 12],
        [ax, ay + 8],
      ]);
      c.fill();
    }
    c.fillStyle = 'rgba(12,20,50,.4)';
    c.beginPath();
    c.moveTo(EDGE, base);
    c.lineTo(EDGE, floor + 6);
    c.quadraticCurveTo(MID, floor - 52, flip(EDGE), floor + 6);
    c.lineTo(flip(EDGE), base);
    c.fill();
    paintGoods(c, HEAP);
    // Schiene
    c.fillStyle = '#76809a';
    c.fillRect(X0, rail, X1 - X0, 9);
    c.fillStyle = '#e4e9f1';
    c.fillRect(X0, rail, X1 - X0, 3.5);
    c.restore();
  }, c);
}

function paintFront(c) {
  inField(() => {
    const { top, floor, base, foot } = geo();
    c.save();
    c.beginPath();
    c.rect(X0, top + 24, X1 - X0, base - top - 24);
    c.clip();
    paintGoods(c, FRONT);
    // Scheiben zwischen den Fächern und den Waren
    for (const i of [0, 1]) {
      const x = i ? flip(EDGE) - 1 : EDGE - 5;
      c.fillStyle = COLORS[i][0];
      roundRect(c, x, floor - 30, 6, base - floor + 40, 3);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.5)';
      c.fillRect(x + 1.5, floor - 26, 1.5, base - floor + 30);
    }
    c.fillStyle = 'rgba(255,255,255,.08)';
    for (const [x, w] of [
      [60, 62],
      [146, 18],
    ]) {
      poly(c, [
        [x, top + 24],
        [x + w, top + 24],
        [x + w - 90, base],
        [x - 90, base],
      ]);
      c.fill();
    }
    c.restore();
    c.strokeStyle = '#ffd9e8';
    c.lineWidth = 4;
    roundRect(c, X0 - 1, top + 23, X1 - X0 + 2, base - top - 22, 9);
    c.stroke();
    // Pult mit Platz für die Chäsli
    const y = (base + foot) / 2 + 1;
    for (const i of [0, 1]) {
      const x = i ? 238 : 18;
      c.fillStyle = COLORS[i][1];
      roundRect(c, x, y - 21, 134, 42, 12);
      c.fill();
      c.fillStyle = 'rgba(12,8,40,.55)';
      for (let k = 0; k < GOAL; k++) {
        roundRect(c, x + 6 + k * SLOT, y - 15, SLOT - 3, 30, 7);
        c.fill();
      }
    }
    c.fillStyle = '#b01757';
    roundRect(c, MID - 32, y - 19, 64, 38, 10);
    c.fill();
    c.fillStyle = '#3a0b22';
    roundRect(c, MID - 3, y - 11, 6, 22, 3);
    c.fill();
  }, c);
}

// ---------- Greifer ----------

const depth = a =>
  a.state === 'ab' ? (a.t / DOWN) ** 1.6 : a.state === 'zu' ? 1 : a.state === 'auf' ? 1 - ease(a.t / LIFT) : 0;

function clawY(a) {
  const { rest } = geo();
  return rest + (surface(a.land) - 36 - rest) * clamp(depth(a), 0, 1);
}

// 0 = zu, 1 = offen
function openness(a) {
  if (a.state === 'ab') return 1;
  if (a.state === 'zu') return 1 - clamp(a.t / (SHUT * 0.7), 0, 1);
  if (a.state === 'auf') return 0;
  if (a.state === 'leert') return clamp(a.t / 0.12, 0, 1);
  return a.held ? 0 : 1;
}

function drawGold(g, x, y, size = 30, turn = 0.08) {
  const t = battle.t + g.id;
  const caught = g.stink && g.state === 'greifer';
  glow(ctx, x, y, size * (caught ? 2 : 1.7), caught ? '#a5e04a' : '#ffe676', 0.85);
  drawCheese(ctx, x, y + 2, size, turn, { gold: true });
  if (!REDUCED_MOTION) {
    const u = (t * 0.7) % 1;
    drawStar(ctx, x + size * 0.55, y - size * 0.55, Math.sin(u * Math.PI) * 8, 4, '#ffffff', 0.28, u);
  }
  // Der falsche verrät sich ab und zu mit einem Wölkli, im Greifer stinkt er auf beiden Seiten hervor
  if (caught) for (const q of [-46, 46]) drawSmell(x + q, y + 12, (t * 0.8) % 1);
  else if (g.stink) drawSmell(x, y, ((t % 2.4) - 0.2) / 1.1);
}

function drawSmell(x, y, u) {
  if (u < 0 || u > 1) return;
  ctx.save();
  ctx.globalAlpha = Math.sin(u * Math.PI);
  ctx.strokeStyle = '#a5e04a';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (const q of [-13, 0, 13]) {
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) ctx.lineTo(x + q + Math.sin(k * 1.1 + u * 5) * 3.4, y - 20 - u * 14 - k * 3);
    ctx.stroke();
  }
  ctx.restore();
}

function drawClaw(i) {
  const a = s.arms[i];
  const { rail } = geo();
  const [x, y] = [a.x + a.e, clawY(a)];
  const cx = x + a.q;
  const [col, edge] = COLORS[i];
  const shake = a.stun > 0 && !REDUCED_MOTION ? Math.sin(a.stun * 40) * 2.5 : 0;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#39445a';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(x, rail + 6);
  ctx.lineTo(cx + shake, y);
  ctx.stroke();
  ctx.strokeStyle = '#c3cad6';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([4, 5]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.save();
  ctx.translate(cx + shake, y);
  ctx.rotate(clamp(-a.q * 0.009, -0.4, 0.4));
  if (isFirm(a) && a.firm > 0) glow(ctx, 0, 34, 52, '#7fd4ff', 0.75);
  if (a.held) drawGold(a.held, a.off * 0.55, 43, 30, 0.04 + a.off * 0.034);
  else if (a.dud !== null && a.state === 'auf') drawDud(DUDS[a.dud], 0, 46);
  const wide = openness(a) * 0.34;
  for (const q of [-1, 1]) {
    ctx.save();
    ctx.scale(q, 1);
    ctx.rotate(-wide);
    for (const [w, f] of [
      [9.5, '#39445a'],
      [5.4, '#dfe5ee'],
    ]) {
      ctx.strokeStyle = f;
      ctx.lineWidth = w;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(8, 7);
      ctx.lineTo(30, 23);
      ctx.lineTo(27, 50);
      ctx.lineTo(14, 59);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle = edge;
  roundRect(ctx, -18, -7, 36, 23, 8);
  ctx.fill();
  ctx.fillStyle = col;
  roundRect(ctx, -18, -11, 36, 23, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.4)';
  roundRect(ctx, -13, -7, 26, 6, 3);
  ctx.fill();
  ctx.restore();
}

function drawDud([item, txt], x, y) {
  if (txt === 'Quak!') {
    duck(ctx, x, y + 10, 13);
    return;
  }
  if (!item) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.3);
  ctx.scale(62, 62);
  drawItem(ctx, item);
  ctx.restore();
}

// Wagen auf der Schiene, oben drauf sitzt die Figur
function drawTrolley(i) {
  const a = s.arms[i];
  const { rail, man } = geo();
  const x = a.x + a.e;
  const [col, edge] = COLORS[i];
  drawFigure(i, x, rail - 9 - man, man, { turn: clamp(a.v * 0.0011, -0.25, 0.25), sad: a.stun > 0.12 });
  ctx.fillStyle = edge;
  roundRect(ctx, x - 29, rail - 12, 58, 21, 7);
  ctx.fill();
  ctx.fillStyle = col;
  roundRect(ctx, x - 29, rail - 15, 58, 20, 7);
  ctx.fill();
  drawTextOn(ctx, nameOf(i), x, rail - 4, Math.min(12, 74 / nameOf(i).length + 3), '#ffffff');
}

// Hier kommt der eigene Greifer unten an. Gold = er erwischt ein Chäsli
function drawAim() {
  const me = s.arms[0];
  if (locked(me) || me.held || battle.phase === 'fazit') return;
  const x = me.x + me.q;
  const y = surface(x);
  const hit = s.gold.some(g => g.state === 'liegt' && Math.abs(g.x - x) <= CATCH - 1);
  ctx.strokeStyle = hit ? GOLD : 'rgba(255,255,255,.5)';
  ctx.lineWidth = hit ? 3.5 : 2;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(x, clawY(me) + 52);
  ctx.lineTo(x, y - 24);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = hit ? 5 : 3;
  ellipse(ctx, x, y + 4, 24, 9);
  ctx.stroke();
}

function drawPrizes() {
  for (const g of s.gold) {
    const y = surface(g.x);
    if (g.state === 'liegt') drawGold(g, g.x, y);
    else if (g.state === 'faellt') drawGold(g, g.x, g.from + (y - g.from) * Math.min(1, (g.t / 0.5) ** 2), 30, g.t * 5);
    else if (g.state === 'fach') {
      drawGold(g, g.x, g.from + (geo().base - 14 - g.from) * Math.min(1, (g.t / 0.5) ** 2), 30, g.t * 3);
    }
  }
  for (const { dud, x, from, t } of s.flops) drawDud(dud, x, from + (surface(x) - from) * (t / 0.5) ** 2);
}

function drawDesk() {
  const { top, base, foot } = geo();
  const y = (base + foot) / 2 + 1;
  for (const i of [0, 1]) {
    for (let k = 0; k < Math.min(GOAL, s.points[i]); k++) {
      const at = i ? GOAL - 1 - k : k;
      drawCheese(ctx, (i ? 238 : 18) + 3 + (at + 0.5) * SLOT, y + 3, 14, 0.05, { gold: true });
    }
  }
  // Lichterkette
  const run = REDUCED_MOTION ? 0 : Math.floor(battle.t * 5);
  for (let k = 0; k < 13; k++) {
    const on = (k + run) % 3 === 0;
    ctx.fillStyle = on ? '#fff6c2' : '#ffb3cf';
    circle(ctx, 33 + k * 27, top + 12, on ? 5.4 : 4.4);
  }
}

// Ab ins Fach: Pfeil zeigt, wohin
function drawWay() {
  const me = s.arms[0];
  if (!me.held || me.held.stink || locked(me) || battle.phase !== 'spiel') return;
  const { floor } = geo();
  const u = REDUCED_MOTION ? 0.5 : (battle.t * 1.6) % 1;
  glow(ctx, TRAY, floor + 14, 50, '#8dffb8', 0.35 + 0.3 * Math.sin(u * Math.PI));
  ctx.fillStyle = '#ffffff';
  const y = floor - 62 + u * 12;
  poly(ctx, [
    [TRAY - 15, y],
    [TRAY - 6, y],
    [TRAY - 6, y - 18],
    [TRAY + 6, y - 18],
    [TRAY + 6, y],
    [TRAY + 15, y],
    [TRAY, y + 17],
  ]);
  ctx.fill();
}

function drawNews() {
  if (!s.news || s.news.t > 1.1) return;
  const { txt, x, y, t, col } = s.news;
  const pop = REDUCED_MOTION ? 1 : Math.min(1, 0.4 + t * 6);
  ctx.save();
  ctx.globalAlpha = clamp((1.1 - t) * 4, 0, 1);
  ctx.translate(clamp(x, 84, FIELD.w - 84), y - t * 14);
  ctx.scale(pop, pop);
  drawTextOn(ctx, txt, 0, 0, 21, col, NAVY);
  ctx.restore();
}

function holes(c) {
  for (const g of s.gold) {
    const a = s.arms[g.who];
    const [x, y] = g.state === 'greifer' ? [a.x + a.q + a.e, clawY(a) + 42] : [g.x, surface(g.x)];
    if (g.state !== 'faellt') glow(c, x, y, 48, '#ffffff', 1);
  }
  const me = s.arms[0];
  glow(c, me.x + me.q, clawY(me) + 30, 62, '#ffffff', 0.95);
  // Dunkel ist es nur hinter dem Glas
  c.fillStyle = '#ffffff';
  const { top, base } = geo();
  const far = 900;
  c.fillRect(-far, -far, 2 * far, far + top + 23);
  c.fillRect(-far, base, 2 * far, far);
  c.fillRect(-far, -far, far + X0 - 1, 2 * far);
  c.fillRect(X1 + 1, -far, far, 2 * far);
}

function draw() {
  drawBack('', paintBack);
  inField(() => {
    const { top, base } = geo();
    ctx.beginPath();
    ctx.rect(X0, top + 24, X1 - X0, base - top - 24);
    ctx.clip();
    drawPrizes();
    drawAim();
    drawWay();
    for (const i of [1, 0]) drawClaw(i);
    for (const i of [1, 0]) drawTrolley(i);
  });
  drawFront('', paintFront);
  if (battle.rule === 'licht') drawDarkness(battle.phase === 'fazit' ? 0.4 : 0.93, holes);
  inField(() => {
    drawDesk();
    if (battle.rule === 'licht') drawLamp();
    drawCrash(s.bang);
    drawNews();
    if (!s.learnt && !s.finger && battle.phase === 'spiel') drawLesson();
  });
  drawHud(s.points, GOAL, isWide() ? hint() : '');
  if (hint() && !isWide()) drawPill(hint(), toScreen(0, 580)[1], { size: Math.min(16, W / 25) });
}

// Im Dunkeln verrät den anderen nur ein rotes Lämpli
function drawLamp() {
  const foe = s.arms[1];
  if (!REDUCED_MOTION && battle.t % 0.9 > 0.6) return;
  const [x, y] = [foe.x + foe.e, geo().rail + 14];
  glow(ctx, x, y, 26, '#ff5a5a', 0.9);
  ctx.fillStyle = '#ffb0b0';
  circle(ctx, x, y, 4.5);
}

// vor dem ersten Mal zeigt eine Hand, wie es geht
function drawLesson() {
  const { floor, rest } = geo();
  const u = (battle.t * 0.45) % 1;
  const x = 90 + 60 * clamp(u / 0.55, 0, 1);
  drawFinger(ctx, x, (floor + rest) / 2 + 30 - (u > 0.65 ? 12 : 0), 34, u < 0.65);
}

function hint() {
  if (battle.phase === 'fazit') return '';
  const [me, foe] = s.arms;
  if (me.held?.stink && !locked(me)) {
    return s.finger ? 'Pfui, der stinkt! Loslassen!' : 'Pfui, der stinkt! Kurz antippen!';
  }
  if (me.held && !locked(me)) {
    return Math.abs(me.off) > 7 && !isFirm(me) ? 'Hängt schief: langsam ins Fach!' : 'Ab in dein Fach links!';
  }
  if (foe.held && !foe.held.stink && !isFirm(foe)) return `${nameOf(1)} hat Gold: Ramm den Greifer!`;
  if (me.firm > 0) return 'Jetzt packt dein Greifer fester zu!';
  if (gameTime() > LATE && gameTime() < LATE + 4) return 'Endspurt: Jetzt hält alles fest!';
  if (s.learnt < 2) return 'Ziehen = fahren, loslassen = zupacken';
  return '';
}

export const greifarm = {
  name: 'Greifarm',
  goal: 'Wer holt zuerst fünf goldene Chäsli?',
  how: [
    'Ziehen: Der Greifer fährt. Loslassen: Er packt zu',
    'Bring das Gold ins Fach links. Hängt es schief, fahr langsam',
    'Ramm den anderen Greifer, dann fällt sein Chäsli heraus',
  ],
  rules: {
    seil: { n: 'Langes Seil', t: 'Die Greifer schwingen viel stärker' },
    licht: { n: 'Licht aus', t: 'Nur das Gold leuchtet' },
    stink: { n: 'Stinkkäse', t: 'Einer der goldenen stinkt und kostet einen Punkt' },
  },
  icon(c) {
    c.strokeStyle = NAVY;
    c.lineWidth = 4;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(0, -30);
    c.lineTo(0, -16);
    c.stroke();
    drawCheese(c, -3, 16, 21, 0.05, { gold: true });
    for (const [w, col] of [
      [8, NAVY],
      [4, '#dfe5ee'],
    ]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      for (const q of [-1, 1]) {
        c.beginPath();
        c.moveTo(q * 6, -10);
        c.lineTo(q * 24, 1);
        c.lineTo(q * 22, 19);
        c.lineTo(q * 12, 27);
        c.stroke();
      }
    }
    c.fillStyle = RED;
    roundRect(c, -13, -20, 26, 14, 5);
    c.fill();
  },
  plan,
  start,
  go,
  update,
  draw,
  receive,
  ...INPUT,
  waiting: () => silence() > 2.5,
  peek: () => ({ s, TRAY, GAP, CATCH, LOADED, isFirm, slipAt, locked }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'aktion',
  musicLevel: () => (Math.max(...s.points) === GOAL - 1 ? 5 : 4),
};
