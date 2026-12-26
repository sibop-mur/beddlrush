// BeddlBattle: Müsterli. Halten = Käsewürfel vom Degustationsstand naschen, loslassen = einstecken.
// Dreht sich der Detektiv um, während man nascht oder einsteckt, ist alles in der Hand weg. Zuerst 50 in der Tasche gewinnt.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W } from '../kern/leinwand.js';
import { shakeBy } from '../kern/effekte.js';
import { arpeggio, beep, whistle } from '../ton/ton.js';
import { circle, ellipse, linearGradient, poly, roundRect, drawText, textWidth } from '../zeichnen/formen.js';
import { paintDetective } from '../waegelirase/detektiv.js';
import {
  GREEN,
  NAVY,
  PINK,
  RED,
  TOP,
  drawButton,
  drawFigure,
  drawRibbon,
  drawShop,
  fitText,
  inside,
  nameOf,
  shopView,
} from './bild.js';
import { drawBubble, drawCheese, drawNote, drawSpeech } from './requisiten.js';
import { clock, compareRace, gameTime, quick, report, reported, round2, seconds, send } from './runde.js';

const GOAL = 50;
const MAX_TIME = 40; // s
const PICK = 0.36; // s für den ersten Würfel, jeder weitere geht etwas schneller
const PICK_FASTER = 0.025;
const PICK_MIN = 0.14;
const POCKET = 0.35; // s zum Einstecken, dabei kann man noch erwischt werden
const LOCK = 0.8; // s Pause, wenn man erwischt wurde
const LOOK = 0.9; // so lange schaut der Detektiv
const PSST = 2; // so oft darf man den anderen verraten
const PSST_WARN = 0.28;
const GOLD_VALUE = 5;

let s = null;

// ---------- Auslosen (Gastgeber) ----------

function plan({ rule }) {
  const nervous = rule === 'nervoes';
  const turns = []; // [Zeitpunkt, Vorwarnung]
  let t = 1.6 + Math.random() * 1.4;
  for (let k = 0; t < MAX_TIME + 5; k++) {
    const quickTurn = Math.random() < 0.34;
    const warn = quickTurn ? 0.14 + Math.random() * 0.1 : 0.4 + Math.random() * 0.25;
    turns.push([round2(t), round2(warn)]);
    t += LOOK + (nervous ? 0.9 + Math.random() * 1.7 : 1.4 + Math.random() * 3.2) + warn;
  }
  // im wievielten Griff der Würfel golden ist
  const gold = [];
  if (rule === 'gold') {
    for (let n = 3 + Math.floor(Math.random() * 3); n < 160; n += 5 + Math.floor(Math.random() * 5)) gold.push(n);
  }
  return { turns, gold };
}

// ---------- Ablauf ----------

function start() {
  s = {
    state: 'frei', // frei, halten, einstecken, gesperrt
    t: 0, // seit Beginn dieses Zustands
    pressed: false,
    hand: 0, // Würfel in der Hand
    value: 0, // so viel zählen sie
    pocket: 0,
    taken: 0, // alle Griffe, für den goldenen Käse
    pick: 0, // bis zum nächsten Würfel
    turn: 0, // nächste Drehung im Plan
    extra: null, // { t, me }: Drehung wegen «Psst!»
    psst: PSST,
    foe: { state: 'frei', hand: 0, value: 0, pocket: 0, caughtT: 9, lost: 0, talkT: 9 },
    caughtT: 9,
    lost: 0,
    talkT: 9,
    chew: 0,
    fly: [], // Würfel, die davonfliegen
    told: '',
    tellT: 0,
    limit: 0,
    looked: false,
    left: null, // Finger auf dem grossen Knopf
  };
}

// Was macht der Detektiv gerade? { look: 0 (Rücken) bis 1 (schaut), warn, me, foe }: me/foe = wer kann erwischt werden
function detective() {
  const now = gameTime();
  const { turns } = battle.plan;
  if (s.extra) {
    const u = now - s.extra.t;
    if (u < LOOK) return { looking: u >= 0, warn: u < 0, me: s.extra.me, foe: !s.extra.me, dir: s.extra.me ? -1 : 1 };
  }
  while (s.turn < turns.length && now > turns[s.turn][0] + LOOK) s.turn++;
  const [t, warn] = turns[s.turn] || [Infinity, 0];
  const looking = now >= t;
  // er schaut abwechselnd eher nach links und nach rechts, erwischen kann er dabei beide
  return { looking, warn: !looking && now > t - warn, me: true, foe: true, dir: s.turn % 2 ? 1 : -1 };
}

function set(state) {
  s.state = state;
  s.t = 0;
}

function press() {
  s.pressed = true;
  if (s.state !== 'frei' || battle.phase !== 'spiel' || reported()) return;
  set('halten');
  s.pick = PICK;
}

function release() {
  s.pressed = false;
  if (s.state !== 'halten') return;
  if (s.hand) set('einstecken');
  else set('frei');
}

function takeCube() {
  s.taken++;
  s.hand++;
  const gold = battle.plan.gold.includes(s.taken);
  s.value += gold ? GOLD_VALUE : 1;
  s.pick = Math.max(PICK_MIN, PICK - PICK_FASTER * s.hand);
  s.chew = 0;
  if (gold) arpeggio([1319, 1760, 2093], 50, 0.05);
  else beep(620 + s.hand * 28, 0.05, 'triangle', 0.06);
}

function caught() {
  s.lost = s.value;
  spill(0, s.hand);
  s.hand = s.value = 0;
  s.caughtT = 0;
  set('gesperrt');
  whistle();
  shakeBy(0.3);
  buzz(120);
}

// Würfel fliegen in alle Richtungen davon
function spill(i, n) {
  if (REDUCED_MOTION) return;
  for (let k = 0; k < Math.min(n, 9); k++) {
    s.fly.push({
      i,
      x: 0,
      y: 0,
      vx: (Math.random() - 0.5) * 260,
      vy: -140 - Math.random() * 200,
      r: Math.random() * 6,
      age: 0,
    });
  }
}

function update(dt) {
  s.t += dt;
  for (const p of [s, s.foe]) {
    p.caughtT += dt;
    p.talkT += dt;
  }
  s.chew += dt;
  for (const f of s.fly) {
    f.age += dt;
    f.vy += 620 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.r += dt * 7;
  }
  s.fly = s.fly.filter(f => f.age < 1.1);
  if (battle.phase !== 'spiel' || reported()) return;
  if (s.state === 'halten') {
    s.pick -= dt;
    if (s.pick <= 0) takeCube();
  } else if (s.state === 'einstecken' && s.t >= POCKET) {
    s.pocket += s.value;
    s.hand = s.value = 0;
    set('frei');
    arpeggio([523, 784], 50, 0.07);
    if (s.pressed) press();
  } else if (s.state === 'gesperrt' && s.t >= LOCK) {
    set('frei');
    if (s.pressed) press();
  }
  const det = detective();
  if (det.looking && !s.looked) beep(240, 0.14, 'square', 0.05, 330);
  s.looked = det.looking;
  if (det.looking && det.me && (s.state === 'halten' || s.state === 'einstecken')) caught();
  tellFoe(dt);
  if (s.pocket >= GOAL) finish(clock());
  else if ((s.limit && clock() >= s.limit) || gameTime() > MAX_TIME) finish(0);
}

function finish(time) {
  tellFoe(1);
  report({ time, n: s.pocket });
}

function tellFoe(dt) {
  s.tellT -= dt;
  const now = [s.state, s.hand, s.pocket].join();
  if ((now === s.told && s.tellT > -0.6) || (s.tellT > 0 && s.state !== 'gesperrt')) return;
  s.told = now;
  s.tellT = 0.16;
  quick({ o: [s.state, s.hand, s.value, s.pocket] });
}

function psst() {
  if (!s.psst || battle.phase !== 'spiel' || reported() || s.extra) return;
  s.psst--;
  s.talkT = 0;
  send({ psst: 1 });
  turnTo(false);
  beep(900, 0.18, 'sine', 0.05, 2200);
}

// Der Detektiv dreht sich ausser der Reihe um, me = zu mir
function turnTo(me) {
  s.extra = { t: gameTime() + PSST_WARN, me };
  setTimeout(() => s && (s.extra = null), (1000 * (PSST_WARN + LOOK)) / battle.speed);
}

function receive(d) {
  if (d.psst) {
    s.foe.talkT = 0;
    turnTo(true);
    beep(900, 0.18, 'sine', 0.05, 2200);
  }
  if (!Array.isArray(d.o)) return;
  const [state, hand, value, pocket] = d.o;
  const { foe } = s;
  if (state === 'gesperrt' && foe.state !== 'gesperrt') {
    foe.caughtT = 0;
    foe.lost = foe.value;
    spill(1, foe.hand || 3);
  }
  Object.assign(foe, { state: String(state), hand: +hand || 0, value: +value || 0, pocket: +pocket || 0 });
}

// ---------- Zeichnen ----------

// Der Detektiv von hinten, in Metern, Boden bei 0
function paintBack(c, twitch) {
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = 'rgba(0,0,0,.2)';
  ellipse(c, 0, 0, 0.32, 0.07);
  c.fill();
  for (const k of [-1, 1]) {
    c.strokeStyle = '#1b2440';
    c.lineWidth = 0.15;
    c.beginPath();
    c.moveTo(k * 0.09, -0.9);
    c.lineTo(k * 0.1, -0.06);
    c.stroke();
    c.fillStyle = '#111';
    ellipse(c, k * 0.1, -0.03, 0.1, 0.05);
    c.fill();
  }
  c.fillStyle = '#2b3d6b';
  roundRect(c, -0.25, -1.52, 0.5, 0.7, 0.13);
  c.fill();
  c.strokeStyle = '#1f2d52';
  c.lineWidth = 0.02;
  c.beginPath();
  c.moveTo(0, -0.98);
  c.lineTo(0, -0.83);
  c.stroke();
  // Hände auf dem Rücken
  c.strokeStyle = '#22335c';
  c.lineWidth = 0.12;
  for (const k of [-1, 1]) {
    c.beginPath();
    c.moveTo(k * 0.22, -1.42);
    c.lineTo(k * 0.31, -1.18);
    c.lineTo(k * 0.1, -1.04);
    c.stroke();
  }
  c.fillStyle = '#f1c27d';
  ellipse(c, -0.03, -1.03, 0.075, 0.055, 0.3);
  c.fill();
  ellipse(c, 0.05, -1.02, 0.07, 0.05, -0.3);
  c.fill();
  c.save();
  c.scale(0.01, 0.01);
  c.font = '800 9px "Baloo 2",sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffd23f';
  c.fillText('DETEKTIV', 0, -134);
  c.restore();
  // Kopf mit Mütze, vor dem Umdrehen zuckt er
  c.save();
  c.translate(twitch * 0.035, 0);
  c.rotate(twitch * 0.05);
  c.fillStyle = '#d9a562';
  c.fillRect(-0.075, -1.6, 0.15, 0.1);
  c.fillStyle = '#f1c27d';
  circle(c, -0.2, -1.7, 0.045);
  circle(c, 0.2, -1.7, 0.045);
  circle(c, 0, -1.73, 0.2);
  c.fillStyle = '#5a3a1a';
  c.beginPath();
  c.arc(0, -1.73, 0.2, 0, Math.PI);
  c.fill();
  c.fillRect(-0.2, -1.79, 0.4, 0.07);
  c.fillStyle = '#1f2d52';
  c.beginPath();
  c.arc(0, -1.78, 0.21, Math.PI, 0);
  c.fill();
  roundRect(c, -0.215, -1.81, 0.43, 0.075, 0.03);
  c.fill();
  c.fillStyle = '#5a3a1a';
  c.beginPath();
  c.arc(0, -1.745, 0.075, Math.PI, 0);
  c.fill();
  c.fillStyle = '#ffd23f';
  c.fillRect(-0.075, -1.755, 0.15, 0.018);
  c.restore();
}

function drawDetective(view, det) {
  const { k, gy } = view;
  const m = 132 * k; // Pixel pro Meter
  const y = gy + 6 * k;
  if (det.looking) {
    // Lichtkegel auf die Seite, die er im Blick hat
    ctx.fillStyle = 'rgba(255,240,150,.5)';
    for (const [on, dir] of [
      [det.me, -1],
      [det.foe, 1],
    ]) {
      if (!on) continue;
      poly(ctx, [
        [W / 2 + dir * 40 * k, y - 1.3 * m],
        [W / 2 + dir * 210 * k, y - 1.45 * m],
        [W / 2 + dir * 210 * k, y],
        [W / 2 + dir * 90 * k, y],
      ]);
      ctx.fill();
    }
  }
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.scale(m, m);
  if (det.looking) paintDetective(ctx, 0, det.dir);
  else paintBack(ctx, det.warn ? Math.sin(battle.t * 55) : 0);
  ctx.restore();
  if (det.looking) {
    drawSpeech(ctx, 'Halt!', W / 2 - 92 * k, y - 2.12 * m, 24 * k, W / 2 - 24 * k, y - 1.62 * m, RED, 0.76);
  } else if (det.warn) {
    const x = W / 2 + 40 * k;
    const h = y - 1.98 * m;
    ctx.fillStyle = RED;
    circle(ctx, x, h, 17 * k);
    drawText('!', x, h + 1, 27 * k, '#ffffff');
  } else {
    for (const [dx, dy, size, turn] of [
      [66, 1.78, 24, 0.12],
      [94, 1.98, 18, -0.15],
    ]) {
      drawNote(ctx, W / 2 + dx * k, y - dy * m + Math.sin(battle.t * 3 + dx) * 4 * k, size * k, turn);
    }
  }
}

function drawStand({ k, gy }, left) {
  const x = u => W / 2 + (u - 195) * k;
  const y = gy - 20 * k;
  ctx.fillStyle = 'rgba(20,33,61,.2)';
  ellipse(ctx, W / 2, y + 106 * k, 184 * k, 13 * k);
  ctx.fill();
  ctx.fillStyle = '#fff7ea';
  poly(ctx, [
    [x(34), y],
    [x(356), y],
    [x(380), y + 34 * k],
    [x(10), y + 34 * k],
  ]);
  ctx.fill();
  ctx.fillStyle = '#e9d6b4';
  ctx.fillRect(x(10), y + 34 * k, 370 * k, 7 * k);
  const w = 36.6 * k;
  for (let n = 0; n < 10; n++) {
    const sx = x(12) + n * w;
    ctx.fillStyle = n % 2 ? '#ffffff' : '#ff8c1a';
    ctx.fillRect(sx, y + 41 * k, w + 0.5, 46 * k);
    ctx.beginPath();
    ctx.arc(sx + w / 2, y + 87 * k, w / 2, 0, Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(20,33,61,.1)';
  ctx.fillRect(x(12), y + 41 * k, 366 * k, 9 * k);
  ctx.fillStyle = NAVY;
  roundRect(ctx, x(98), y + 50 * k, 194 * k, 40 * k, 13 * k);
  ctx.fill();
  drawText('Gratis probieren!', W / 2, y + 72 * k, 23 * k, '#ffd23f');
  // Teller mit Würfeln
  ctx.fillStyle = 'rgba(20,33,61,.15)';
  ellipse(ctx, W / 2, y + 24 * k, 88 * k, 12 * k);
  ctx.fill();
  ctx.fillStyle = '#dfe5ee';
  ellipse(ctx, W / 2, y + 20 * k, 86 * k, 13 * k);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, W / 2, y + 17 * k, 84 * k, 12 * k);
  ctx.fill();
  let n = 0;
  PILE.forEach((row, j) =>
    row.forEach((dx, i) => {
      if (n++ >= left) return;
      const flag = (i + j * 2) % 3 ? '' : i % 2 ? '#1f6fd1' : '#e63946';
      const gold = battle.rule === 'gold' && (i * 5 + j * 3) % 7 === 0;
      drawCheese(ctx, W / 2 + dx * k, y + (13 - j * 13) * k, 16 * k, ((i * 7 + j * 3) % 5) * 0.05 - 0.1, {
        flag,
        gold,
      });
    }),
  );
}
const PILE = [
  [-56, -36, -16, 4, 24, 44],
  [-46, -26, -6, 14, 34],
  [-34, -14, 6, 24],
  [-20, 0],
];

function drawTaster(i, view, det) {
  const { k, gy } = view;
  const p = i ? s.foe : s;
  const side = i ? 1 : -1;
  const x = W / 2 + side * 128 * k;
  const y = gy - 68 * k;
  const sad = p.caughtT < 0.9;
  const hidden = p.state === 'frei' && det.looking; // schaut unschuldig
  const eating = p.state === 'halten';
  const bob = eating && !REDUCED_MOTION ? Math.sin(battle.t * 22) * 2.4 * k : 0;
  drawFigure(i, x + (sad ? side * 8 * k : 0), y + bob, 47 * k, {
    turn: side * (sad ? 0.14 : eating ? -0.1 : 0.02),
    sad,
  });
  if (hidden) drawNote(ctx, x + side * 52 * k, y - 46 * k - (battle.t % 1) * 14 * k, 17 * k, -0.2 * side);
  if (p.hand) {
    // Würfel in der Hand und Blase mit der Anzahl
    drawCheese(ctx, x - side * 40 * k, y + (p.state === 'einstecken' ? 34 : 6) * k + bob, 18 * k, 0.2 * side, {
      flag: i ? '#1f6fd1' : '#e63946',
    });
    const w = 78 * k;
    drawBubble(ctx, x - w / 2, y - 128 * k, w, 42 * k, x, y - 66 * k);
    drawCheese(ctx, x - 18 * k, y - 105 * k, 17 * k);
    drawText(String(p.value), x + 16 * k, y - 106 * k, 27 * k, NAVY);
  }
  if (p.caughtT < 1.1) {
    drawText(`−${p.lost || ''}`, x + side * 4 * k, y - (86 + p.caughtT * 34) * k, 40 * k, RED, '#ffffff');
  } else if (p.talkT < 1.1) drawSpeech(ctx, 'Psst!', x, y - 122 * k, 24 * k, x, y - 62 * k, PINK);
  for (const f of s.fly) if (f.i === i) drawCheese(ctx, x + f.x * k, y + f.y * k, 15 * k, f.r);
}

// Wie viel ist schon in der Tasche?
function drawPockets() {
  const gap = 10;
  const w = Math.min((W - 16 - gap) / 2, 260);
  const y = TOP + 4;
  for (const i of [0, 1]) {
    const n = i ? s.foe.pocket : s.pocket;
    const x = W / 2 + (i ? gap / 2 : -w - gap / 2);
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    roundRect(ctx, x, y, w, 38, 14);
    ctx.fill();
    // langer Name: Der Balken macht Platz
    const nw = Math.min(textWidth(nameOf(i), 17), w * 0.44);
    fitText(nameOf(i), x + 10, y + 20, 17, nw, NAVY, { align: 'left' });
    drawText(String(Math.min(n, 99)), x + w - 10, y + 20, 20, NAVY, '', 'right');
    const bx = x + Math.max(w * 0.4, nw + 18);
    const bw = x + w - 38 - bx;
    ctx.fillStyle = '#d9e0ea';
    roundRect(ctx, bx, y + 14, bw, 11, 6);
    ctx.fill();
    const u = clamp(n / GOAL, 0, 1);
    if (u > 0) {
      ctx.fillStyle = linearGradient(ctx, bx, 0, bx + bw, 0, [
        [0, '#ffd23f'],
        [1, '#f2a900'],
      ]);
      roundRect(ctx, bx, y + 14, Math.max(11, bw * u), 11, 6);
      ctx.fill();
    }
  }
}

function buttons() {
  const { k } = shopView();
  const w = Math.min(W - 24, 430);
  const x = (W - w) / 2;
  const h = 58 * k;
  const y = shopView().gy + 116 * k;
  const side = w * 0.32;
  return { eat: { x, y, w: w - side - 10, h }, psst: { x: x + w - side, y, w: side, h } };
}

function draw() {
  const view = shopView();
  const { k, gy } = view;
  const det = detective();
  drawShop(view);
  drawDetective(view, det);
  drawTaster(1, view, det);
  drawTaster(0, view, det);
  drawStand(view, 17 - Math.floor(((s.pocket + s.foe.pocket) / (2 * GOAL)) * 12));
  drawPockets();
  const b = buttons();
  const danger = det.looking && det.me;
  if (danger) drawButton(b.eat, 'Finger weg!', '#7a8499', '#535d73', { size: 24 * k });
  else {
    const txt =
      s.state === 'halten' ? 'Loslassen: einstecken' : s.state === 'einstecken' ? 'Einstecken …' : 'Halten: naschen';
    drawButton(b.eat, txt, s.state === 'halten' ? GREEN : '#1f6fd1', s.state === 'halten' ? '#13703b' : '#134a90', {
      size: 24 * k,
      down: s.pressed,
    });
  }
  drawButton(b.psst, `Psst! ${s.psst}×`, s.psst ? PINK : '#a7afbd', s.psst ? '#9c1f5b' : '#7a8499', { size: 22 * k });
  const left = Math.ceil(MAX_TIME - gameTime());
  if (left <= 10 && left > 0 && battle.phase === 'spiel') {
    drawText(`Noch ${left} s`, W / 2, TOP + 62, 20, RED, '#ffffff');
  }
  if (s.foe.caughtT < 1.3) {
    drawRibbon(`${battle.foe.n} erwischt!`, gy + 72 * k, GREEN, { size: 27 * k, age: s.foe.caughtT });
  } else if (s.caughtT < 1.1) drawRibbon('Erwischt!', gy + 72 * k, RED, { size: 27 * k, age: s.caughtT });
}

export const muesterli = {
  name: 'Müsterli',
  goal: 'Wer steckt zuerst 50 Käsewürfel ein?',
  how: ['Halten: naschen, loslassen: einstecken', 'Schaut der Detektiv, lass sofort los', '«Psst!» verrät den anderen'],
  rules: {
    gold: { n: 'Goldener Käse', t: 'Goldene Würfel zählen 5' },
    nervoes: { n: 'Nervöser Detektiv', t: 'Er dreht sich viel öfter um' },
  },
  icon(c) {
    drawCheese(c, -14, 6, 24, -0.1);
    drawCheese(c, 14, -2, 24, 0.15, { flag: '#e63946' });
  },
  plan,
  start,
  update,
  draw,
  receive,
  down(x, y, id) {
    if (inside(buttons().psst, x, y)) psst();
    else if (s.left === null) {
      s.left = id;
      press();
    }
  },
  up(id) {
    if (s.left !== id) return;
    s.left = null;
    release();
  },
  key(e) {
    if (e.key === ' ' || e.key === 'ArrowDown') {
      if (!e.repeat) press();
    } else if (e.key === 'Enter' || e.key === 'ArrowUp') psst();
    else return;
    e.preventDefault();
  },
  keyUp: e => (e.key === ' ' || e.key === 'ArrowDown') && release(),
  foeDone: d => (s.limit = d.time),
  peek: () => ({ s, buttons }),
  compare: compareRace,
  nothing: { time: 0, n: 0 },
  describe: d => (d.time ? `${GOAL} in ${seconds(d.time)}` : `${d.n} Würfel`),
  brief: d => (d.time ? GOAL : d.n),
  track: () => 'battle',
  musicLevel: () => clamp(Math.floor(gameTime() / 6), 1, 7),
};
