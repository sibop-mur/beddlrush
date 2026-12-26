// BeddlBattle: Glace-Hockey. Die beiden Handys bilden zusammen einen Tisch: vorne die eigene Hälfte, hinten klein die andere.
// Die Glace rechnet immer das Handy, in dessen Hälfte sie gerade ist. Rutscht sie über die Mitte, übernimmt das andere.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, hash } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit, whistle } from '../ton/ton.js';
import { circle, drawSignText, ellipse, linearGradient, poly, radialGradient, roundRect } from '../zeichnen/formen.js';
import { newBackdrop, hear, openField, resetLink, silence, tell } from './arena.js';
import {
  BLUE,
  GREEN,
  NAVY,
  RED,
  TOP,
  drawFigure,
  drawNameTag,
  drawPill,
  drawPoints,
  drawRibbon,
  iconOf,
  isWide,
  nameOf,
} from './bild.js';
import { drawDrop } from './requisiten.js';
import { clock, decide, isHost, send } from './runde.js';

const GOAL = { '': 3, zwei: 5, gross: 4, dosen: 3 }; // so viele Tore braucht es
const LIMIT = 90; // s, dann ist Schluss: Wer vorne liegt, gewinnt, sonst zählt das nächste Tor
const MOUTH = { '': 216, zwei: 200, gross: 300, dosen: 216 }; // Breite des Tors
const GROW_AFTER = 20; // s, dann werden die Tore langsam breiter, damit keine Runde ewig dauert
const GROW = 4; // Einheiten pro s
const WIDEST = 330;
const MELT = { '': 7, zwei: 9, gross: 7, dosen: 8 }; // s in derselben Hälfte, dann ist die Glace geschmolzen
const SERVE = 1.3; // s nach einem Tor bis zum Anspiel
const REST = 1.5; // s nach dem letzten Tor

// Tisch in Einheiten: 390 breit, die eigene Hälfte von MID bis END, die andere dahinter verkürzt
const SIDE = 390;
const MID = 176;
const END = 592;
const FAR = 84; // so hoch ist die andere Hälfte gezeichnet
const NARROW = 0.3; // so viel schmaler ist sie am hinteren Rand
const ICE = 24; // Radius der Glace
const LID = 31; // Radius des Deckels
const MAX = 900; // Einheiten pro s
const DRAG = 0.32;
const SLOPE = 240; // so stark rollt die Glace am Rand zurück, sonst bliebe sie dort liegen
const LID_SPEED = 1700;
const ABOVE = 26; // so weit vor dem Finger liegt der Deckel, damit man ihn sieht
const STEP = 0.004; // s, in so kleinen Schritten, sonst fliegt die Glace durch den Deckel
const CANS = [
  [104, MID + 176],
  [SIDE - 104, MID + 176],
];
const CAN = 21;

let s = null;

// ---------- Ablauf ----------

const plan = () => ({ first: +(Math.random() < 0.5) });

// Ort in der Hälfte der Person, die sie gerade hat
const newIce = (id, mine) => ({
  id,
  mine,
  x: SIDE / 2,
  y: MID + 150,
  vx: 0,
  vy: 0,
  hold: 0, // s bis zum Anspiel
  melt: 0, // s in dieser Hälfte
  ex: 0,
  ey: 0,
  trail: [],
});

const newLid = () => ({ x: SIDE / 2, y: END - 90, vx: 0, vy: 0, ex: 0, ey: 0 });

function start() {
  const first = (battle.plan.first === 1) === isHost();
  s = {
    points: [0, 0],
    ice: [newIce(0, first)],
    lids: [newLid(), newLid()], // je in der eigenen Hälfte
    target: null,
    finger: null,
    news: null, // { txt, col, t }
    hitT: 9, // seit dem letzten Schlag
    rest: 0,
    wide: false, // die Tore wachsen schon
    last: false, // Zeit ist um
    rush: false, // es ist etwas passiert: sofort melden
  };
  if (battle.rule === 'zwei') s.ice.push(newIce(1, !first));
  openField();
  resetLink();
}

// in Stufen, damit der Tisch nicht in jedem Bild neu gezeichnet werden muss
const grown = () => 10 * Math.floor(Math.max(0, clock() - GROW_AFTER) * (GROW / 10));
const mouth = () => Math.min(WIDEST, MOUTH[battle.rule] + grown());

const isOver = () => s.points[0] !== s.points[1] && (s.last || Math.max(...s.points) >= GOAL[battle.rule]);

function update(dt) {
  s.hitT += dt;
  if (s.news) s.news.t += dt;
  for (const q of [...s.ice, ...s.lids]) {
    q.ex *= Math.exp(-14 * dt);
    q.ey *= Math.exp(-14 * dt);
  }
  if (battle.phase !== 'spiel') return;
  if (isOver()) {
    s.rest += dt;
    if (s.rest > REST && isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
    return;
  }
  s.rest = 0;
  if (!s.wide && grown()) {
    s.wide = true;
    s.news = { txt: 'Die Tore wachsen!', col: BLUE, t: 0 };
    arpeggio([440, 554, 659], 80, 0.05);
  }
  if (isHost() && !s.last && clock() > LIMIT) {
    send({ e: 1 });
    timeUp();
  }
  const steps = Math.ceil(dt / STEP);
  for (let k = 0; k < steps; k++) step(dt / steps);
  for (const p of s.ice) {
    if (!REDUCED_MOTION) p.trail = [...p.trail, [p.x, p.y, p.mine]].slice(-9);
    if (!p.mine || p.hold > 0) continue;
    const before = p.melt;
    p.melt += dt;
    const left = MELT[battle.rule] - p.melt;
    if (left < 2.5 && Math.ceil(left * 2) !== Math.ceil((MELT[battle.rule] - before) * 2)) {
      beep(700, 0.05, 'square', 0.04);
    }
    if (left <= 0) lose(p, 'schmilzt');
  }
  const mine = s.ice.filter(p => p.mine).flatMap(p => [p.id, p.x, p.y, p.vx, p.vy]);
  tell([s.lids[0].x, s.lids[0].y, ...mine], dt, s.rush);
  s.rush = false;
}

function timeUp() {
  s.last = true;
  whistle();
  if (!isOver()) s.news = { txt: 'Nächstes Tor gewinnt!', col: BLUE, t: 0 };
}

function step(dt) {
  moveLid(dt);
  for (const p of s.ice) {
    if (p.hold > 0) {
      p.hold -= dt;
      if (!p.mine || p.hold > 0) continue;
    }
    slide(p, dt);
    if (!p.mine) {
      // Drüben rechnet das andere Handy: Hier fährt sie nur so lange weiter, bis man wieder etwas hört
      p.y = clamp(p.y, MID, END - 50);
      continue;
    }
    if (battle.rule === 'dosen') for (const [x, y] of CANS) if (bounceOff(p, { x, y, vx: 0, vy: 0 }, CAN, 1)) tock(0.5);
    if (bounceOff(p, s.lids[0], LID, 0.92)) {
      tock(1);
      s.hitT = 0;
      s.rush = true;
    }
    fence(p);
    unjam(p);
    if (p.y > END + 6) lose(p, 'tor');
    else if (p.y < MID) handOver(p);
  }
  const [a, b] = s.ice;
  if (b && a.mine && b.mine && a.hold <= 0 && b.hold <= 0) clash(a, b);
}

function moveLid(dt) {
  const lid = s.lids[0];
  const [tx, ty] = s.target || [lid.x, lid.y];
  const [dx, dy] = [tx - lid.x, ty - lid.y];
  const d = Math.hypot(dx, dy);
  const go = Math.min(1, (LID_SPEED * dt) / (d || 1));
  const [mx, my] = [dx * go, dy * go];
  lid.x += mx;
  lid.y += my;
  // Tempo etwas geglättet, Finger liefern ruckelige Zahlen
  const soft = 1 - Math.exp(-dt / 0.03);
  lid.vx += (mx / dt - lid.vx) * soft;
  lid.vy += (my / dt - lid.vy) * soft;
}

function slide(p, dt) {
  const slow = Math.exp(-DRAG * dt);
  p.vx *= slow;
  p.vy *= slow;
  if (p.mine) {
    p.vx += SLOPE * dt * ((p.x < 52) - (p.x > SIDE - 52));
    if (p.y > END - 52 && Math.abs(p.x - SIDE / 2) > mouth() / 2) p.vy -= SLOPE * dt;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

// Banden. Vorne ist in der Mitte das Tor offen
function fence(p) {
  if (p.x < ICE || p.x > SIDE - ICE) {
    if (p.x < ICE === p.vx < 0) {
      if (Math.abs(p.vx) > 60) tock(0.35);
      p.vx *= -0.92;
    }
    p.x = clamp(p.x, ICE, SIDE - ICE);
  }
  if (p.y <= END - ICE) return;
  const half = mouth() / 2;
  if (Math.abs(p.x - SIDE / 2) < half - ICE * 0.45) {
    // zwischen den Pfosten
    p.x = clamp(p.x, SIDE / 2 - half + ICE * 0.5, SIDE / 2 + half - ICE * 0.5);
    return;
  }
  if (p.vy > 0) {
    if (p.vy > 60) tock(0.35);
    p.vy *= -0.92;
  }
  p.y = END - ICE;
}

// Abprallen an etwas Rundem, das sich auch selber bewegen kann. true = hat getroffen
function bounceOff(p, o, r, spring) {
  const [dx, dy] = [p.x - o.x, p.y - o.y];
  const d = Math.hypot(dx, dy) || 0.01;
  if (d >= ICE + r) return false;
  const [nx, ny] = [dx / d, dy / d];
  p.x = o.x + nx * (ICE + r);
  p.y = o.y + ny * (ICE + r);
  const v = (p.vx - o.vx) * nx + (p.vy - o.vy) * ny;
  if (v >= 0) return false;
  p.vx -= (1 + spring) * v * nx;
  p.vy -= (1 + spring) * v * ny;
  const fast = Math.hypot(p.vx, p.vy);
  if (fast > MAX) {
    p.vx *= MAX / fast;
    p.vy *= MAX / fast;
  }
  return v < -40;
}

// Klemmt die Glace zwischen Deckel und Bande, muss der Deckel stehen bleiben
function unjam(p) {
  const lid = s.lids[0];
  const [dx, dy] = [lid.x - p.x, lid.y - p.y];
  const d = Math.hypot(dx, dy) || 0.01;
  if (d >= ICE + LID - 0.5) return;
  lid.x = p.x + (dx / d) * (ICE + LID);
  lid.y = p.y + (dy / d) * (ICE + LID);
}

// Zwei gleich schwere Glace tauschen ihren Schwung
function clash(a, b) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const d = Math.hypot(dx, dy) || 0.01;
  if (d >= 2 * ICE) return;
  const [nx, ny] = [dx / d, dy / d];
  const over = (2 * ICE - d) / 2;
  a.x -= nx * over;
  a.y -= ny * over;
  b.x += nx * over;
  b.y += ny * over;
  const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (v <= 0) return;
  a.vx -= v * nx;
  a.vy -= v * ny;
  b.vx += v * nx;
  b.vy += v * ny;
  tock(0.4);
}

function tock(loud) {
  if (audio) noiseHit(audio.currentTime + 0.003, 1900, 0.04, 0.14 * loud, 'bandpass');
  beep(520 + 160 * loud, 0.05, 'triangle', 0.07 * loud, 380);
}

// Über die Mitte: Ab jetzt rechnet das andere Handy. Dort ist alles um 180 Grad gedreht
const turned = p => Object.assign(p, { x: SIDE - p.x, y: 2 * MID - p.y, vx: -p.vx, vy: -p.vy });

function handOver(p) {
  turned(p);
  Object.assign(p, { mine: false, melt: 0 });
  send({ p: [p.id, Math.round(p.x), Math.round(p.y), Math.round(p.vx), Math.round(p.vy)] });
}

// Tor oder geschmolzen: Punkt für das Gegenüber, ich spiele an
function lose(p, why) {
  send({ g: [p.id, +(why === 'tor')] });
  serve(p, true);
  score(1, why);
}

function serve(p, mine) {
  Object.assign(p, newIce(p.id, mine), { hold: SERVE });
}

function score(who, why) {
  s.points[who]++;
  const { x, y } = toScreen(SIDE / 2, who ? END - 30 : MID - FAR);
  const melted = why === 'schmilzt';
  burst(x, y, melted ? ['#ff7eb6', '#ffd0e4', '#fff4d6'] : ['#ffffff', '#9fd8f5', '#ffd23f'], 18);
  if (who) {
    s.news = { txt: melted ? 'Geschmolzen!' : `Tor für ${nameOf(1)}!`, col: RED, t: 0 };
    beep(280, 0.35, 'sawtooth', 0.06, 120);
    shakeBy(0.35);
    buzz(110);
  } else {
    s.news = { txt: melted ? `Bei ${nameOf(1)} geschmolzen!` : 'Tooor!', col: GREEN, t: 0 };
    arpeggio([659, 784, 988, 1319], 70, 0.07);
  }
}

function receive({ o, z, p, g, e }) {
  if (e) timeUp();
  if (p) {
    const ice = s.ice[p[0]];
    if (!ice) return;
    // steht hier schon an der Mitte bereit und fährt nun in die eigene Hälfte
    const [ox, oy] = ice.mine ? [ice.x, ice.y] : [SIDE - ice.x, 2 * MID - ice.y];
    const [, x, y, vx, vy] = p.map(Number);
    Object.assign(ice, { mine: true, x, y, vx, vy, melt: 0, hold: 0, trail: [] });
    ice.ex = clamp(ox - x, -40, 40);
    ice.ey = clamp(oy - y, -40, 40);
    return;
  }
  if (g) {
    if (!s.ice[g[0]]) return;
    serve(s.ice[g[0]], false);
    score(0, g[1] ? 'tor' : 'schmilzt');
    return;
  }
  if (!o || !hear(z)) return;
  const [x, y, ...rest] = o.map(Number);
  shift(s.lids[1], x, y);
  for (let k = 0; k + 4 < rest.length; k += 5) {
    const ice = s.ice[rest[k]];
    if (!ice || ice.mine) continue;
    shift(ice, rest[k + 1], rest[k + 2]);
    [ice.vx, ice.vy] = [rest[k + 3], rest[k + 4]];
  }
}

// an einen gemeldeten Ort, gezeichnet wird ein weicher Übergang
function shift(q, x, y) {
  q.ex = clamp(q.x + q.ex - x, -150, 150);
  q.ey = clamp(q.y + q.ey - y, -150, 150);
  [q.x, q.y] = [x, y];
}

// ---------- Ansicht und Finger ----------

// Quer liegt der Tisch auf der Seite, das eigene Tor rechts
function view() {
  if (isWide()) {
    const k = Math.min((H - TOP - 6) / (SIDE + 16), W / 820);
    return { k, x: W - 606 * k - 8, y: TOP + (SIDE + 8) * k, lying: true };
  }
  const k = Math.min(W / SIDE, (H - TOP) / 600);
  return { k, x: (W - SIDE * k) / 2, y: TOP + (H - TOP - 600 * k) / 2, lying: false };
}

function onTable(paint, c = ctx) {
  const { k, x, y, lying } = view();
  c.save();
  c.translate(x, y);
  if (lying) c.rotate(-Math.PI / 2);
  c.scale(k, k);
  paint(c);
  c.restore();
}

function toScreen(tx, ty) {
  const { k, x, y, lying } = view();
  return lying ? { x: x + ty * k, y: y - tx * k } : { x: x + tx * k, y: y + ty * k };
}

function toTable(px, py) {
  const { k, x, y, lying } = view();
  return lying ? [(y - py) / k, (px - x) / k] : [(px - x) / k, (py - y) / k];
}

function aim(px, py) {
  const [x, y] = toTable(px, py);
  s.target = [clamp(x, LID, SIDE - LID), clamp(y - ABOVE, MID + LID * 0.7, END - LID)];
}

function down(x, y, finger) {
  s.finger = finger;
  aim(x, y);
}

function move(x, y, finger) {
  s.finger ??= finger;
  if (finger === s.finger) aim(x, y);
}

function up(finger) {
  if (finger === s.finger) s.finger = null;
}

// Pfeiltasten schieben den Deckel
function key(e) {
  const go = { ArrowLeft: [-70, 0], ArrowRight: [70, 0], ArrowUp: [0, -70], ArrowDown: [0, 70] }[e.key];
  if (!go) return;
  const { x, y } = s.lids[0];
  s.target = [clamp(x + go[0], LID, SIDE - LID), clamp(y + go[1], MID + LID * 0.7, END - LID)];
}

// ---------- Zeichnen ----------

const drawTable = newBackdrop();

// Ort in der anderen Hälfte: hinten kleiner und verkürzt
function afar(x, y) {
  const u = clamp((y - MID) / (END - MID), 0, 1);
  const size = 1 - NARROW * u;
  return { x: SIDE / 2 + (SIDE / 2 - x) * size, y: MID - FAR * u, size };
}

function paintTable(c) {
  c.fillStyle = '#c98f54';
  c.fillRect(0, 0, W, H);
  for (let k = 0; k * 57 < W + 57; k++) {
    c.fillStyle = k % 2 ? '#c48847' : '#d09a5e';
    c.fillRect(k * 57 - 5, 0, 57, H);
    c.fillStyle = 'rgba(90,54,16,.35)';
    c.fillRect(k * 57 - 5, 0, 1.6, H);
  }
  onTable(paintIce, c);
}

function paintIce(c) {
  const half = mouth() / 2;
  const back = [SIDE * (NARROW / 2), MID - FAR];
  c.lineJoin = 'round';
  // Rand mit Schatten
  c.fillStyle = 'rgba(60,32,6,.35)';
  c.beginPath();
  c.moveTo(back[0] - 2, back[1] + 4);
  c.lineTo(SIDE - back[0] + 14, back[1] + 4);
  c.lineTo(SIDE + 14, MID);
  c.lineTo(SIDE + 14, END + 18);
  c.lineTo(2, END + 18);
  c.lineTo(2, MID);
  c.closePath();
  c.fill();
  c.fillStyle = c.strokeStyle = NAVY;
  c.lineWidth = 16;
  c.beginPath();
  c.moveTo(back[0], back[1]);
  c.lineTo(SIDE - back[0], back[1]);
  c.lineTo(SIDE, MID);
  c.lineTo(SIDE, END);
  c.lineTo(0, END);
  c.lineTo(0, MID);
  c.closePath();
  c.fill();
  c.stroke();
  // Eis hinten
  c.save();
  poly(c, [back, [SIDE - back[0], back[1]], [SIDE, MID], [0, MID]]);
  c.clip();
  c.fillStyle = linearGradient(c, 0, back[1], 0, MID, [
    [0, '#b9dcee'],
    [1, '#e2f3fb'],
  ]);
  c.fillRect(0, back[1], SIDE, FAR);
  const line = afar(0, MID + 150);
  c.fillStyle = '#3a86ff';
  c.fillRect(0, line.y - 1.5, SIDE, 3);
  c.fillStyle = 'rgba(58,134,255,.2)';
  c.strokeStyle = RED;
  c.lineWidth = 2.5;
  ellipse(c, SIDE / 2, back[1], (half + 34) * (1 - NARROW), 25);
  c.fill();
  c.stroke();
  c.restore();
  c.fillStyle = '#0a1122';
  roundRect(c, SIDE / 2 - half * (1 - NARROW), back[1] - 7, 2 * half * (1 - NARROW), 9, 3);
  c.fill();
  // Eis vorne
  c.save();
  c.beginPath();
  c.rect(0, MID, SIDE, END - MID);
  c.clip();
  c.fillStyle = linearGradient(c, 0, MID, 0, END, [
    [0, '#f7fdff'],
    [1, '#cfeaf8'],
  ]);
  c.fillRect(0, MID, SIDE, END - MID);
  c.strokeStyle = 'rgba(140,192,220,.55)';
  c.lineWidth = 2.5;
  c.lineCap = 'round';
  c.beginPath();
  for (let k = 0; k < 9; k++) {
    const [x, y, len] = [hash(k, 1) % SIDE, MID + (hash(k, 2) % (END - MID)), 24 + (hash(k, 3) % 46)];
    c.moveTo(x, y);
    c.lineTo(x + len * 0.86, y - len * 0.5);
  }
  c.stroke();
  c.fillStyle = '#3a86ff';
  c.fillRect(0, MID + 146, SIDE, 8);
  c.strokeStyle = 'rgba(230,57,70,.75)';
  c.lineWidth = 7;
  c.beginPath();
  c.arc(SIDE / 2, MID, 70, 0, Math.PI);
  c.stroke();
  c.fillStyle = 'rgba(58,134,255,.2)';
  c.strokeStyle = RED;
  c.lineWidth = 6;
  c.beginPath();
  c.arc(SIDE / 2, END, half + 38, Math.PI, 2 * Math.PI);
  c.fill();
  c.stroke();
  c.restore();
  c.fillStyle = RED;
  c.fillRect(0, MID - 5, SIDE, 10);
  // das eigene Tor
  c.fillStyle = '#0a1122';
  roundRect(c, SIDE / 2 - half, END - 3, 2 * half, 15, 5);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,.45)';
  c.lineWidth = 2;
  c.beginPath();
  for (let x = -half + 12; x < half; x += 13) {
    c.moveTo(SIDE / 2 + x, END - 1);
    c.lineTo(SIDE / 2 + x, END + 10);
  }
  c.stroke();
}

// flat = so stark verkürzt, 1 = von oben gesehen
function drawPuck(x, y, r, flat, melt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, flat);
  if (melt > 0.35) {
    // Pfütze
    ctx.fillStyle = 'rgba(255,126,182,.45)';
    for (let k = 0; k < 7; k++) {
      circle(ctx, Math.cos(k * 0.9) * r * 0.7, Math.sin(k * 0.9) * r * 0.7, r * (0.3 + 0.75 * melt));
    }
  }
  const size = r * (1 - 0.24 * melt);
  ctx.fillStyle = 'rgba(20,33,61,.3)';
  circle(ctx, 1, 5, size);
  ctx.fillStyle = '#b52a6d';
  circle(ctx, 0, 0, size);
  ctx.fillStyle = '#ff7eb6';
  circle(ctx, 0, 0, size * 0.9);
  ctx.fillStyle = '#fff4d6';
  circle(ctx, 0, 0, size * 0.66);
  if (view().lying) ctx.rotate(Math.PI / 2);
  drawSignText(ctx, 'GLACE', 0, 0, size * 0.3, size * 1.1, '#b52a6d');
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = size * 0.09;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.8, 3.5, 4.6);
  ctx.stroke();
  ctx.restore();
}

function drawLid(i, x, y, r, flat) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, flat);
  ctx.fillStyle = 'rgba(20,33,61,.28)';
  circle(ctx, 2, 6, r);
  ctx.fillStyle = i ? '#a51f2b' : '#13683a';
  circle(ctx, 0, 0, r);
  ctx.fillStyle = radialGradient(ctx, -r * 0.3, -r * 0.4, r * 0.1, r, [
    [0, '#ffffff'],
    [1, '#b6c0d0'],
  ]);
  circle(ctx, 0, 0, r * 0.88);
  ctx.strokeStyle = 'rgba(90,100,120,.45)';
  ctx.lineWidth = r * 0.05;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.68, 0, 7);
  ctx.stroke();
  if (view().lying) ctx.rotate(Math.PI / 2);
  ctx.drawImage(iconOf(i), -r * 0.58, -r * 0.58, r * 1.16, r * 1.16);
  ctx.restore();
}

function drawIce(p) {
  const melt = p.mine ? clamp(p.melt / MELT[battle.rule], 0, 1) : 0;
  const wait = clamp(p.hold / SERVE, 0, 1);
  const [x, y] = [p.x + p.ex, p.y + p.ey];
  // Schweif
  const fast = Math.hypot(p.vx, p.vy);
  p.trail.forEach(([tx, ty, mine], k) => {
    if (fast < 140) return;
    const at = mine ? { x: tx, y: ty, size: 1 } : afar(tx, ty);
    ctx.fillStyle = `rgba(255,126,182,${0.04 + 0.03 * k})`;
    ellipse(ctx, at.x, at.y, ICE * at.size * (0.4 + 0.06 * k), ICE * at.size * (0.4 + 0.06 * k) * (mine ? 1 : 0.5));
    ctx.fill();
  });
  if (wait > 0) ctx.globalAlpha = 0.35 + 0.65 * (1 - wait);
  if (!p.mine) {
    const at = afar(x, y);
    drawPuck(at.x, at.y, ICE * at.size, 0.55, 0);
  } else {
    drawPuck(x, y, ICE, 1, melt);
    if (melt > 0.3 && wait <= 0) {
      // so viel Zeit bleibt noch
      const hot = melt > 0.65;
      ctx.strokeStyle = hot ? RED : '#ff9a2e';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y, ICE + 9, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * (1 - melt));
      ctx.stroke();
      if (hot) for (const k of [0, 1]) drawDrop(ctx, x + (k ? 22 : -20), y - 26 + ((battle.t * 40 + k * 13) % 26), 5);
    }
  }
  ctx.globalAlpha = 1;
}

function drawCan(x, y, size, flat) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size * flat);
  ctx.fillStyle = 'rgba(20,33,61,.28)';
  circle(ctx, 2, 6, CAN);
  ctx.fillStyle = '#1b5e34';
  circle(ctx, 0, 0, CAN);
  ctx.fillStyle = '#d6dce5';
  circle(ctx, 0, 0, CAN * 0.84);
  ctx.strokeStyle = '#9aa5b5';
  ctx.lineWidth = 2;
  for (const f of [0.62, 0.36]) {
    ctx.beginPath();
    ctx.arc(0, 0, CAN * f, 0, 7);
    ctx.stroke();
  }
  ctx.restore();
}

// Aufrecht, auch wenn der Tisch auf der Seite liegt
function upright(x, y, paint) {
  ctx.save();
  ctx.translate(x, y);
  if (view().lying) ctx.rotate(Math.PI / 2);
  paint();
  ctx.restore();
}

function draw() {
  drawTable(`${battle.nr} ${mouth()}`, paintTable);
  const [me, foe] = s.lids;
  onTable(() => {
    const lost = isOver() && s.points[1] < s.points[0];
    const hop = REDUCED_MOTION || !isOver() || lost ? 0 : Math.abs(Math.sin(battle.t * 8)) * 7;
    const at = afar(foe.x + foe.ex, foe.y + foe.ey);
    // steht hinter dem Tisch und geht mit dem Deckel mit
    upright(SIDE / 2 + (at.x - SIDE / 2) * 0.6, MID - FAR - 24, () => drawFigure(1, 0, -hop, 22, { sad: lost }));
    if (battle.rule === 'dosen') {
      for (const [x, y] of CANS) {
        const q = afar(x, y);
        drawCan(q.x, q.y, q.size, 0.55);
        drawCan(x, y, 1, 1);
      }
    }
    drawLid(1, at.x, at.y, LID * at.size, 0.55);
    for (const p of [...s.ice].sort((a, b) => a.mine - b.mine)) drawIce(p);
    const kick = REDUCED_MOTION ? 0 : 3 * Math.max(0, 1 - s.hitT / 0.12);
    drawLid(0, me.x, me.y, LID + kick, 1);
    if (battle.phase === 'los' || (battle.phase === 'spiel' && battle.t < 2.5 && s.target === null)) {
      upright(me.x, me.y - LID - 14, () => drawNameTag(ctx, 'Dein Deckel', 0, 0, 14));
    }
  });
  drawNews();
}

function drawNews() {
  const goal = GOAL[battle.rule];
  if (isWide()) {
    const x = view().x / 2 + 20;
    drawPoints(s.points, goal, TOP + 26, x);
    if (s.news?.t < 1.6) drawPill(s.news.txt, TOP + 76, { x, size: 18, bg: s.news.col });
    return;
  }
  drawPoints(s.points, goal);
  if (s.news?.t < 1.5) {
    const { y } = toScreen(0, MID + 90);
    drawRibbon(s.news.txt, y, s.news.col, { size: 34, age: s.news.t });
  }
}

export const hockey = {
  name: 'Glace-Hockey',
  goal: 'Wer schiesst mehr Tore?',
  how: [
    'Zieh deinen Deckel mit dem Finger',
    'Schlag die Glace über die Mitte ins andere Tor',
    'Nicht warten: Bleibt sie bei dir, schmilzt sie',
  ],
  rules: {
    zwei: { n: 'Zwei Glace', t: 'Zwei Glace sind gleichzeitig unterwegs, 5 Tore gewinnen' },
    gross: { n: 'Riesentore', t: 'Die Tore sind viel breiter, 4 Tore gewinnen' },
    dosen: { n: 'Dosen im Weg', t: 'Auf dem Tisch stehen Büchsen: Die Glace prallt ab' },
  },
  icon(c) {
    c.fillStyle = 'rgba(255,255,255,.9)';
    c.strokeStyle = NAVY;
    c.lineWidth = 3;
    roundRect(c, -24, -26, 48, 52, 9);
    c.fill();
    c.stroke();
    c.fillStyle = '#e63946';
    c.fillRect(-22.5, -2, 45, 3.5);
    for (const [x, y, r, col, inner] of [
      [8, -13, 8, '#b52a6d', '#ff9ac6'],
      [-8, 13, 10.5, '#5b6475', '#d6dde8'],
    ]) {
      c.fillStyle = col;
      circle(c, x, y, r);
      c.fillStyle = inner;
      circle(c, x, y, r * 0.72);
    }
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
  waiting: () => silence() > 2.5,
  peek: () => ({ s, toScreen, MID, END, SIDE, ABOVE }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: ({ n }) => `${n} ${n === 1 ? 'Tor' : 'Tore'}`,
  brief: d => d.n,
  track: () => 'kuehl',
  musicLevel: () => clamp(3 + s.points[0] + s.points[1], 3, 9),
};
