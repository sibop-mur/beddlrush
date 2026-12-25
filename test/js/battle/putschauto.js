// BeddlBattle: Putschauto. Beide fahren im Wägeli auf einer Eisscholle, die Stück für Stück wegbricht.
// Wer den anderen ins Erbsli-Meer schubst, holt den Punkt. Jedes Handy rechnet das eigene Wägeli und sagt,
// ob es hinuntergefallen ist. Das andere Wägeli rechnet es so weit voraus, wie die Meldungen brauchen.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, hash } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { circle, ellipse, linearGradient, poly, drawTextOn } from '../zeichnen/formen.js';
import { GREEN, NAVY, RED, drawNameTag, drawRibbon, drawRider, nameOf } from './bild.js';
import {
  FIELD,
  STICK,
  drawHud,
  drawStick,
  fieldView,
  hear,
  inField,
  lag,
  newBackdrop,
  resetLink,
  openField,
  silence,
  steer,
  tell,
} from './arena.js';
import { drawBang, drawSpeedLines } from './requisiten.js';
import { asPoints, clock, decide, isHost, round2, send } from './runde.js';

const POINTS = 2;
const ROUNDS = 5; // so viele Schollen lost der Gastgeber aus
// Einheiten pro s² und wie stark es bremst
const ACCEL = { '': 430, glatt: 330, duenn: 430 };
const DRAG = { '': 1.5, glatt: 0.75, duenn: 1.5 };
const R = 23; // halbe Breite eines Wägelis
const KICK = 1.18; // so viel vom Schwung geht beim Putsch auf den anderen über
const STUN = 0.42; // s, so lange lenkt man nach einem Putsch kaum
const READY = 1; // s vor jeder weiteren Scholle
const SPLASH = 2; // s nach einem Punkt
const TIE = 0.2; // s, so knapp hintereinander heisst beide gleichzeitig

const MID = [FIELD.w / 2, 300]; // Mitte der Scholle

let s = null;

// ---------- Eisscholle aus sechseckigen Stücken ----------

const SIZE = 31; // Mitte bis Ecke
const STEP = Math.sqrt(3) * SIZE;
const turned = (k, half) => ((k + (half ? 0.5 : 0)) * Math.PI) / 3;

const TILES = [];
for (let q = -3; q <= 3; q++) {
  for (let r = -4; r <= 4; r++) {
    const x = q * 1.5 * SIZE;
    const y = r * STEP + (q % 2 ? 0 : STEP / 2);
    const far = Math.hypot(x / 176, y / 204);
    if (far <= 1) TILES.push({ x: MID[0] + x, y: MID[1] + y, far });
  }
}
const NEAR = STEP * 1.05;

// Ecken leicht verschieben, dann sieht es nach gebrochenem Eis aus. Nachbarn teilen sich die Ecken
const corners = [];
function cornerAt(x, y) {
  let c = corners.find(o => Math.hypot(o.x - x, o.y - y) < 3);
  if (!c) {
    const h = hash(corners.length, 7);
    corners.push((c = { x, y, pt: [x + (h % 13) - 6, y + ((h >> 8) % 13) - 6] }));
  }
  return c.pt;
}
const around = ({ x, y }, k, half, far) => [x + Math.cos(turned(k, half)) * far, y + Math.sin(turned(k, half)) * far];
for (const t of TILES) {
  t.pts = [0, 1, 2, 3, 4, 5].map(k => cornerAt(...around(t, k, false, SIZE)));
  // Nachbar an der Kante zwischen Ecke k und k + 1
  t.next = [0, 1, 2, 3, 4, 5].map(k => {
    const [x, y] = around(t, k, true, STEP);
    return TILES.findIndex(o => Math.hypot(o.x - x, o.y - y) < 5);
  });
}

const tileAt = (x, y) => {
  let best = -1;
  let far = SIZE * 1.02;
  TILES.forEach((t, i) => {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < far) [best, far] = [i, d];
  });
  return best;
};

// Hängt noch alles zusammen?
function connected(left) {
  const seen = new Set([[...left][0]]);
  for (const i of seen) {
    TILES.forEach((t, j) => {
      if (left.has(j) && Math.hypot(t.x - TILES[i].x, t.y - TILES[i].y) < NEAR) seen.add(j);
    });
  }
  return seen.size === left.size;
}

// Wann welche Stücke brechen: [Zeit, Nummern …], von aussen nach innen, immer ein paar nebeneinander
function planFloe(rule) {
  const left = new Set(TILES.keys());
  const waves = [];
  const pace = rule === 'duenn' ? 0.62 : 1;
  for (let t = 3.6; left.size > 4; t += 1.45) {
    const n = Math.min(left.size - 3, left.size > 22 ? 5 : 3);
    const outer = [...left].sort((a, b) => TILES[b].far - TILES[a].far);
    let chunk = [];
    for (let tries = 0; tries < 12; tries++) {
      const from = TILES[outer[Math.floor(Math.random() * Math.min(outer.length, 9))]];
      const reach = i => Math.hypot(TILES[i].x - from.x, TILES[i].y - from.y) - TILES[i].far * 70;
      chunk = [...left].sort((a, b) => reach(a) - reach(b)).slice(0, n);
      const rest = new Set([...left].filter(i => !chunk.includes(i)));
      if (connected(rest)) break;
    }
    chunk.forEach(i => left.delete(i));
    waves.push([round2(t * pace), ...chunk]);
  }
  const last = waves[waves.length - 1][0];
  waves.push([round2(last + 3 * pace), ...left]);
  return waves;
}

const CRACK = 1.15; // s, so lange knackt es vorher

function plan({ rule }) {
  return { floes: Array.from({ length: ROUNDS }, () => planFloe(rule)), first: +(Math.random() < 0.5) };
}

// ---------- Ablauf ----------

const waves = () => battle.plan.floes[s.nr % ROUNDS];
// Zeit, seit dieses Stück bricht: unter null = es hält noch
const broken = i => s.t - s.breaks[i];
const onIce = (x, y) => {
  const i = tileAt(x, y);
  return i >= 0 && broken(i) < 0;
};

function newCart(i) {
  // links und rechts wechseln ab
  const left = (i === 0) === isHost() ? battle.plan.first : 1 - battle.plan.first;
  const side = (left + s.nr) % 2 ? 1 : -1;
  return {
    x: MID[0] + side * 96,
    y: MID[1],
    vx: 0,
    vy: 0,
    ix: 0,
    iy: 0,
    dir: -side,
    roll: 0,
    stun: 0,
    off: 0, // so lange schon neben dem Eis
    down: -1, // Sekunden seit dem Sturz
    ex: 0, // Abstand zwischen gezeichnetem und gerechnetem Ort, geht schnell gegen null
    ey: 0,
  };
}

function newFloe(nr) {
  s.nr = nr;
  s.t = 0;
  s.breaks = TILES.map(() => Infinity);
  for (const [t, ...list] of waves()) for (const i of list) s.breaks[i] = t + CRACK;
  s.carts = [newCart(0), newCart(1)];
  s.fell = [0, 0];
  s.fellT = 0;
  s.bumpT = 9;
  s.cracked = 0;
  s.gone = 0;
}

function start() {
  s = {
    state: 'bereit', // bereit, faehrt, punkt
    wait: 0,
    points: [0, 0],
    last: -1, // wer den letzten Punkt holte, 2 = beide gleichzeitig hinuntergefallen
    bang: { t: 9, x: 0, y: 0, r: 0 },
    over: false,
  };
  newFloe(0);
  openField(75, 560);
  resetLink();
}

function go() {
  s.state = 'faehrt';
}

function drive(c, dt) {
  c.stun = Math.max(0, c.stun - dt);
  const push = ACCEL[battle.rule] * (c.stun > 0 ? 0.25 : 1);
  const drag = Math.exp(-DRAG[battle.rule] * dt);
  c.vx = (c.vx + c.ix * push * dt) * drag;
  c.vy = (c.vy + c.iy * push * dt) * drag;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  c.roll += (Math.hypot(c.vx, c.vy) * dt) / 4;
  if (Math.abs(c.ix) > 0.25) c.dir = Math.sign(c.ix);
}

// Zwei gleich schwere Wägeli tauschen beim Putsch ihren Schwung, dazu gibt es etwas obendrauf
function bump(a, b) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const d = Math.hypot(dx, dy) || 1;
  if (d >= 2 * R) return 0;
  const [nx, ny] = [dx / d, dy / d];
  const over = (2 * R - d) / 2;
  a.x -= nx * over;
  a.y -= ny * over;
  b.x += nx * over;
  b.y += ny * over;
  const va = a.vx * nx + a.vy * ny;
  const vb = b.vx * nx + b.vy * ny;
  if (va - vb <= 0) return 0;
  const toA = Math.min(vb, 0) * KICK - 45;
  const toB = Math.max(va, 0) * KICK + 45;
  a.vx += (toA - va) * nx;
  a.vy += (toA - va) * ny;
  b.vx += (toB - vb) * nx;
  b.vy += (toB - vb) * ny;
  return va - vb;
}

function showBang(x, y, power) {
  const strong = clamp(power / 330, 0.25, 1);
  s.bumpT = 0;
  s.bang = { t: 0, x, y, r: 26 + 40 * strong, loud: strong > 0.55 };
  shakeBy(0.4 * strong);
  buzz(20 + 60 * strong);
  beep(170 - 50 * strong, 0.16 + 0.1 * strong, 'square', 0.05 + 0.04 * strong, 60);
  if (audio) noiseHit(audio.currentTime + 0.005, 1400, 0.08, 0.1 * strong, 'bandpass');
}

function update(dt) {
  const [me, foe] = s.carts;
  s.bang.t += dt;
  s.bumpT += dt;
  for (const c of s.carts) {
    if (c.down >= 0) c.down += dt;
    c.ex *= Math.exp(-11 * dt);
    c.ey *= Math.exp(-11 * dt);
  }
  if (s.state === 'bereit') {
    s.wait -= dt;
    if (s.nr && s.wait <= 0 && battle.phase === 'spiel') s.state = 'faehrt';
    return;
  }
  s.t += dt;
  crackle();
  me.ix = steer.x;
  me.iy = steer.y;
  if (battle.phase !== 'spiel' || s.over) me.ix = me.iy = 0;
  // in kleinen Schritten, damit bei einem Ruckler niemand durch den anderen hindurchfährt
  const steps = Math.ceil(dt / 0.012);
  for (let k = 0; k < steps; k++) step(me, foe, dt / steps);
  if (s.state === 'punkt') {
    s.wait -= dt;
    if (s.wait <= 0 && battle.phase === 'spiel') next();
    return;
  }
  if (battle.phase !== 'spiel') return;
  if (me.down < 0) {
    me.off = onIce(me.x, me.y) ? 0 : me.off + dt;
    if (me.off > 0.09) {
      splash(me);
      s.fell[0] = clock();
      send({ f: [s.nr, round2(clock())] });
    }
  }
  tell([s.nr, me.x, me.y, me.vx, me.vy, me.ix, me.iy], dt);
  if (isHost()) judge();
}

function step(me, foe, dt) {
  for (const c of [me, foe]) if (c.down < 0) drive(c, dt);
  if (me.down >= 0 || foe.down >= 0) return;
  const power = bump(me, foe);
  if (!power) return;
  if (s.bumpT > 0.2) {
    showBang((me.x + foe.x) / 2, (me.y + foe.y) / 2, power);
    me.stun = foe.stun = STUN * clamp(power / 260, 0.2, 1);
    // hat das andere Handy den Putsch nicht gesehen, übernimmt es diesen Schwung
    send({ b: [s.nr, round2(foe.vx), round2(foe.vy), Math.round(power)] });
  }
}

// Es knackt, bevor ein Stück bricht
function crackle() {
  const list = waves();
  while (s.cracked < list.length && s.t > list[s.cracked][0]) {
    s.cracked++;
    if (audio) for (const k of [0, 0.09, 0.2]) noiseHit(audio.currentTime + k, 2600, 0.05, 0.07);
  }
  while (s.gone < list.length && s.t > list[s.gone][0] + CRACK) {
    const [, ...tiles] = list[s.gone++];
    beep(120, 0.25, 'sine', 0.07, 50);
    const { k, x, y } = fieldView();
    for (const i of tiles) burst(x + TILES[i].x * k, y + TILES[i].y * k, PEAS, 4);
  }
}

function splash(c) {
  c.down = 0;
  const { k, x, y } = fieldView();
  burst(x + c.x * k, y + c.y * k, PEAS, 26);
  shakeBy(0.25);
  if (audio) noiseHit(audio.currentTime + 0.01, 700, 0.2, 0.18, 'lowpass');
  beep(420, 0.45, 'sine', 0.07, 90);
  buzz(90);
}

// ---------- Punkte (der Gastgeber vergleicht, wer zuerst gefallen ist) ----------

function judge() {
  if (!s.fell[0] && !s.fell[1]) return;
  // kurz warten: Vielleicht ist der andere noch früher gefallen, und die Meldung ist unterwegs
  if (!s.fellT) s.fellT = clock();
  if (clock() - s.fellT < 0.4) return;
  const [a, b] = s.fell;
  const who = a && b && Math.abs(a - b) < TIE ? 2 : !b || (a && a < b) ? 1 : 0;
  send({ p: [s.nr, who] });
  score(who);
}

// who: 0 = Punkt für mich, 1 = für das Gegenüber, 2 = beide im Erbsli-Meer
function score(who) {
  if (s.state === 'punkt') return;
  s.state = 'punkt';
  s.wait = SPLASH;
  s.last = who;
  if (who < 2) s.points[who]++;
  if (who === 0) arpeggio([660, 880, 1175], 70, 0.05);
  s.over = Math.max(...s.points) >= POINTS;
  if (s.over && isHost()) s.wait = 1.1;
}

function next() {
  if (s.over) {
    if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
    return;
  }
  newFloe(s.nr + 1);
  s.state = 'bereit';
  s.wait = READY;
}

function receive({ o, z, b, f, p }) {
  const [me, foe] = s.carts;
  if (p) {
    if (+p[0] === s.nr) score(+p[1] === 2 ? 2 : 1 - p[1]);
    return;
  }
  if (f) {
    if (+f[0] !== s.nr || foe.down >= 0) return;
    // die Uhr des Gasts läuft um einen Weg hinterher
    s.fell[1] = +f[1] + lag();
    splash(foe);
    return;
  }
  if (b) {
    if (+b[0] !== s.nr || s.bumpT < 0.35 || me.down >= 0) return;
    [me.vx, me.vy] = [+b[1] || 0, +b[2] || 0];
    me.stun = STUN * clamp(b[3] / 260, 0.2, 1);
    showBang((me.x + foe.x) / 2, (me.y + foe.y) / 2, +b[3] || 0);
    return;
  }
  if (!o || !hear(z) || +o[0] !== s.nr || foe.down >= 0) return;
  // dort war es vor kurzem: mit derselben Rechnung bis jetzt weiterfahren
  const [ox, oy] = [foe.x + foe.ex, foe.y + foe.ey];
  const [, x, y, vx, vy, ix, iy] = o.map(Number);
  Object.assign(foe, { x, y, vx, vy, ix, iy });
  if (s.state === 'faehrt') for (let t = lag() * battle.speed; t > 0; t -= 0.02) drive(foe, Math.min(t, 0.02));
  foe.ex = clamp(ox - foe.x, -60, 60);
  foe.ey = clamp(oy - foe.y, -60, 60);
}

// ---------- Zeichnen ----------

const PEAS = ['#7cc24f', '#6db544', '#8bcf5b', '#a6df78'];

function paintPeas(c) {
  c.fillStyle = '#3f7f2a';
  c.fillRect(0, 0, W, H);
  const { k } = fieldView();
  const g = 22 * k;
  for (let y = 0, r = 0; y < H + g; y += g * 0.78, r++) {
    for (let x = r % 2 ? 0 : g / 2, q = 0; x < W + g; x += g, q++) {
      const h = hash(r, q);
      const [px, py] = [x + ((h % 9) - 4) * k, y + (((h >> 4) % 7) - 3) * k];
      const s1 = (11.5 + ((h >> 8) % 5) * 0.5) * k;
      c.fillStyle = '#4c9433';
      circle(c, px, py + 2 * k, s1);
      c.fillStyle = PEAS[(h >> 12) % 3];
      circle(c, px, py, s1 - 0.8 * k);
      c.fillStyle = 'rgba(255,255,255,.4)';
      circle(c, px - s1 * 0.3, py - s1 * 0.35, s1 * 0.22);
    }
  }
}

const shift = (pts, dy) => pts.map(([x, y]) => [x, y + dy]);

// Stücke mit Dicke, zuerst alle Seiten, dann die Oberfläche. has(i) = dieses Stück ist auch da
function paintTiles(c, list, has) {
  for (const [dy, col] of [
    [23, 'rgba(20,50,20,.3)'],
    [15, '#5b9ac6'],
    [8, '#8cc3e4'],
  ]) {
    c.fillStyle = col;
    for (const i of list) {
      poly(c, shift(TILES[i].pts, dy));
      c.fill();
    }
  }
  c.fillStyle = linearGradient(c, 0, MID[1] - 210, 0, MID[1] + 210, [
    [0, '#f7fdff'],
    [1, '#c4e5f6'],
  ]);
  c.strokeStyle = '#d3ecf8';
  c.lineWidth = 1.4;
  c.lineJoin = c.lineCap = 'round';
  for (const i of list) {
    poly(c, TILES[i].pts);
    c.fill();
    c.stroke();
  }
  // weisser Rand, wo die Scholle aufhört
  c.strokeStyle = '#ffffff';
  c.lineWidth = 4;
  c.beginPath();
  for (const i of list) {
    TILES[i].next.forEach((n, k) => {
      if (n >= 0 && has(n)) return;
      c.moveTo(...TILES[i].pts[k]);
      c.lineTo(...TILES[i].pts[(k + 1) % 6]);
    });
  }
  c.stroke();
}

const drawPeas = newBackdrop();
const drawFloe = newBackdrop();

function drawIce() {
  const stands = i => s.t < s.breaks[i] - CRACK;
  const here = [...TILES.keys()].filter(stands);
  drawFloe(`${battle.nr}/${s.nr}/${here.length}`, c =>
    inField(() => {
      paintTiles(c, here, stands);
      // Glanz
      c.strokeStyle = 'rgba(255,255,255,.95)';
      c.lineWidth = 7;
      c.beginPath();
      for (const [dx, dy, l] of [
        [-88, -84, 34],
        [-66, -72, 20],
        [58, 118, 38],
        [84, 128, 18],
      ]) {
        if (!stands(tileAt(MID[0] + dx + l / 2, MID[1] + dy - l * 0.3))) continue;
        c.moveTo(MID[0] + dx, MID[1] + dy);
        c.lineTo(MID[0] + dx + l, MID[1] + dy - l * 0.6);
      }
      c.stroke();
    }, c),
  );
}

// Stücke, die gerade knacken oder untergehen
function drawLoose() {
  for (let i = 0; i < TILES.length; i++) {
    const t = broken(i);
    if (t < -CRACK || t > 0.7) continue;
    const { x, y, pts } = TILES[i];
    ctx.save();
    if (t < 0) {
      if (!REDUCED_MOTION) ctx.translate(Math.sin(s.t * 60 + i) * 1.4, Math.cos(s.t * 53 + i) * 1.1);
    } else {
      const u = t / 0.7;
      ctx.globalAlpha = 1 - u * u;
      ctx.translate(x, y + 34 * u * u);
      ctx.rotate(((i % 3) - 1) * 0.4 * u);
      ctx.scale(1 - 0.35 * u, 1 - 0.35 * u);
      ctx.translate(-x, -y);
    }
    paintTiles(ctx, [i], n => t < 0 && broken(n) < 0);
    // Risse
    ctx.strokeStyle = '#6aa7cd';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (const k of [0, 2, 3, 5]) {
      const [px, py] = pts[k];
      ctx.moveTo(x, y);
      ctx.lineTo((x + px) / 2 + (k % 2 ? 5 : -4), (y + py) / 2 + 3);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawCartOf(i) {
  const c = s.carts[i];
  const [x, y] = [c.x + c.ex, c.y + c.ey];
  const size = 25;
  const wob = c.stun > 0 && !REDUCED_MOTION ? Math.sin(c.stun * 34) * 0.16 : 0;
  const lean = clamp(-c.vx * c.dir * 0.0012, -0.3, 0.3);
  const look = { dir: c.dir, turn: c.roll * 0.35, sad: c.stun > 0.12 || c.off > 0 || c.down >= 0 };
  if (c.down < 0) {
    // unter dem eigenen Wägeli leuchtet ein Ring
    if (!i) {
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 3;
      ellipse(ctx, x, y + 2, 36, 13);
      ctx.stroke();
    }
    const fast = Math.hypot(c.vx, c.vy);
    if (fast > 190) {
      const a = Math.atan2(c.vy, c.vx);
      drawSpeedLines(ctx, x - Math.cos(a) * 32, y - 18 - Math.sin(a) * 20, fast * 0.09, 3, '#ffffff', 13, a);
    }
    drawRider(i, x, y, size, { ...look, tilt: wob, lean });
    return;
  }
  // versinkt in den Erbsli
  const u = clamp(c.down / 1.1, 0, 1);
  if (u < 1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 90, y - 200, 180, 206);
    ctx.clip();
    const hop = Math.sin(Math.min(1, c.down / 0.3) * Math.PI) * 26;
    drawRider(i, x, y - hop + u * u * 92, size, { ...look, tilt: c.dir * u * 0.9 });
    ctx.restore();
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI;
    ctx.fillStyle = PEAS[k % 3];
    circle(ctx, x - Math.cos(a) * 40 * (0.6 + 0.4 * u), y + 3 + Math.sin(a) * 10, 9 + (k % 3));
  }
}

function drawTags() {
  for (const i of [1, 0]) {
    const c = s.carts[i];
    if (c.down < 0) drawNameTag(ctx, nameOf(i), c.x + c.ex, c.y + c.ey - 80, 14);
  }
}

function draw() {
  drawPeas('', paintPeas);
  drawIce();
  inField(() => {
    drawLoose();
    const order = s.carts[0].y > s.carts[1].y ? [1, 0] : [0, 1];
    // wer im Erbsli-Meer liegt, liegt hinter der Scholle oder davor, nie darauf
    for (const i of order) drawCartOf(i);
    const { bang } = s;
    if (bang.t >= 0.45 || !bang.loud) drawTags();
    if (bang.t < 0.45) {
      drawBang(ctx, bang.x, bang.y - 24, bang.r, bang.t / 0.45);
      if (bang.loud) {
        ctx.save();
        ctx.translate(bang.x, bang.y - 84);
        ctx.rotate(-0.1);
        drawTextOn(ctx, 'Putsch!', 0, 0, 34, '#ffffff', NAVY);
        ctx.restore();
      }
    }
  });
  drawHud(s.points, POINTS, hint());
  drawNews();
  if (battle.phase === 'spiel') drawStick();
}

// Was gerade los ist
function drawNews() {
  const { k, y } = fieldView();
  const ribbon = (txt, col, age) => drawRibbon(txt, y + 170 * k, col, { size: 29 * k, age });
  if (s.state === 'punkt') {
    const txt = ['Punkt für dich!', `Punkt für ${battle.foe.n}!`, 'Beide drin! Nochmals'][s.last];
    ribbon(txt, [GREEN, RED, '#69738a'][s.last], SPLASH - s.wait);
  } else if (s.state === 'bereit' && s.nr) {
    ribbon('Neue Scholle!', '#1f6fd1', READY - s.wait);
  }
}

function hint() {
  if (s.state !== 'faehrt') return '';
  if (s.t < 3.4) return `Schubs ${battle.foe.n} vom Eis!`;
  return s.cracked && s.t < waves()[0][0] + 2.2 ? 'Achtung, das Eis bricht weg!' : '';
}

export const putschauto = {
  name: 'Putschauto',
  goal: 'Wer schubst den anderen zweimal vom Eis?',
  how: ['Finger aufsetzen und ziehen: fahren', 'Mit Schwung schubsen', 'Bleib auf dem Eis, es bricht weg'],
  rules: {
    glatt: { n: 'Blitzeis', t: 'Die Wägeli rutschen viel weiter' },
    duenn: { n: 'Dünnes Eis', t: 'Die Scholle bricht viel schneller weg' },
  },
  icon(c) {
    c.save();
    c.fillStyle = '#5b9ac6';
    ellipse(c, 0, 14, 30, 12);
    c.fill();
    c.fillStyle = '#eefaff';
    ellipse(c, 0, 10, 30, 12);
    c.fill();
    drawBang(c, 0, -8, 24, 0.3);
    c.restore();
  },
  plan,
  start,
  go,
  update,
  draw,
  receive,
  ...STICK,
  waiting: () => silence() > 2.5,
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'kuehl',
  musicLevel: () => clamp(2 + Math.floor(s.t / 4), 2, 8),
};
