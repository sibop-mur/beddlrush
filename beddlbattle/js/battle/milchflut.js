// BeddlBattle: Milchflut. Im Laden ist die Milch ausgelaufen und steigt. Beide hüpfen von Regal zu Regal nach oben.
// Hüpfen geht von selber, man lenkt nur nach links und rechts. Wer in die Milch fällt, verliert die Runde.
// Jedes Handy rechnet die eigene Figur und sagt selber, ob sie in die Milch gefallen ist.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, hash, mod } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { audio, beep, noiseHit } from '../ton/ton.js';
import { circle, drawText, ellipse, linearGradient, poly, roundRect } from '../zeichnen/formen.js';
import { paintRack } from '../zeichnen/buehne.js';
import { duck } from '../zeichnen/wagenseite.js';
import { drawGoods } from '../waegelirase/ware.js';
import { GREEN, NAVY, RED, TOP, drawFigure, drawNameTag, iconOf, isWide, nameOf } from './bild.js';
import { STICK, drawHud, drawStick, hear, lag, openField, resetLink, steer, tell } from './arena.js';
import { drawBang, drawDrop } from './requisiten.js';
import { GOAL, newBout } from './durchgang.js';
import { asPoints, isHost, send } from './runde.js';

const ROUNDS = 5; // so viele Regalwände lost der Gastgeber aus
const WIDE = 390; // Breite des Schachts
const VIEW = 440; // so viel Höhe sieht man quer gehalten

const GRAVITY = 1560;
const JUMP = 640; // so schnell geht es vom Regal weg, das reicht rund 130 Einheiten hoch
const RUN = 330; // so schnell kommt man zur Seite
const U = 27; // halbe Figur
const EDGE = 24; // so nah kommt man an den Pfosten

const HEAD = 50; // so hoch über den Füssen ist der Kopf
const STOMP = 1.3; // so viel höher fliegt, wer dem anderen auf den Kopf springt
const DAZE = 1.1; // s, so lange kann einem das nicht nochmals passieren

// Höchstens so weit bleibt die Milch hinter der vorderen Person zurück, mit der Zeit immer weniger
const chase = t => Math.max(200, 355 - 8 * t);

let s = null;
const bout = newBout({ open: newRound, onFall: () => splash(1), tie: 0.15 });

// ---------- Regale (lost der Gastgeber aus) ----------

// Liste von [Mitte, Höhe, Breite]. Nach oben werden sie schmaler und stehen weiter auseinander
function planShelves(rule) {
  const loose = rule === 'wackel';
  // die ersten Regale sind links und rechts gleich, damit niemand im Vorteil ist
  const list = [95, 295].flatMap(at => [
    [at, 80, 112],
    [at, 162, 104],
  ]);
  list.sort((a, b) => a[1] - b[1]);
  let [x, y] = [WIDE / 2, 162];
  const fit = (at, w) => clamp(Math.round(at), w / 2 + 12, WIDE - w / 2 - 12);
  while (y < 5400) {
    const hard = Math.min(1, y / 3000);
    y += Math.round(76 + 18 * hard + Math.random() * 10);
    const w = Math.round((114 - 50 * hard) * (loose ? 0.94 : 1));
    const next = fit(x + (Math.random() * 2 - 1) * 210, w);
    list.push([next, y, w]);
    // ein zweites Regal daneben, oben seltener. Halten sie nur einmal, hat es immer zwei
    if (loose || Math.random() < 0.85 - 0.45 * hard) {
      const side = next < WIDE / 2 ? 1 : -1;
      const w2 = Math.round(w * (0.75 + Math.random() * 0.3));
      const at = fit(next + side * (w / 2 + w2 / 2 + 36 + Math.random() * 90), w2);
      list.push([at, y + Math.round(Math.random() * 30 - 15), w2]);
    }
    x = next;
  }
  return list;
}

const plan = ({ rule }) => ({
  first: +(Math.random() < 0.5),
  seed: Math.floor(Math.random() * 1e6),
  walls: Array.from({ length: ROUNDS }, () => planShelves(rule)),
});

const shelves = () => battle.plan.walls[bout.nr % ROUNDS];
const isGone = i => s.gone.has(i) && bout.t - s.gone.get(i) > 0.12;

// ---------- Milch ----------

const flood = t => -140 + 50 * t + 1.7 * t * t;

// Höhe der Milch an der Stelle x. Mit Schoggimilch rollen hohe Wellen durch
function milkAt(x) {
  if (battle.rule !== 'schoggi') return s.milk;
  const swell = clamp(bout.t / 4, 0, 1) * 34;
  return s.milk + swell * Math.sin(x / 62 + bout.t * 2.6);
}

// ---------- Ablauf ----------

function newJumper(i) {
  const left = ((i === 0) === isHost() ? battle.plan.first : 1 - battle.plan.first) ^ (bout.nr % 2);
  return {
    x: left ? 120 : 270,
    y: 0, // Füsse
    vx: 0,
    vy: 0,
    beat: +((i === 0) === isHost()), // auf beiden Handys gleich, siehe spring
    ix: 0,
    ground: 0, // Höhe des letzten Regals
    through: Infinity, // nur Regale darunter halten, nach einem Tritt auf den Kopf
    ex: 0,
    ey: 0,
    squash: 9, // Sekunden seit der letzten Landung
    dazed: 0,
    out: -1, // Sekunden seit dem Fall in die Milch
  };
}

function newRound() {
  s = {
    men: [newJumper(0), newJumper(1)],
    milk: flood(0),
    top: 0, // höchstes Regal, auf dem jemand war
    cam: 90,
    gap: null, // Abstand zum Kopf des anderen
    gone: new Map(), // Regal -> wann es abgebrochen ist
    boing: null,
  };
}

function start() {
  bout.start();
  openField(0, VIEW);
  resetLink();
}

// Jeder Sprung ist ein wenig anders hoch. Im genau gleichen Takt träfe immer dieselbe Person den Kopf der anderen
const spring = (m, land) => JUMP * (1 + (hash(battle.plan.seed + land, m.beat + 2 * bout.nr) % 100) / 1100);

// Ein Schritt mit Schwerkraft. onLand(i) = auf Regal i gelandet, -1 = Boden
function hop(m, dt, onLand) {
  const grip = battle.rule === 'seife' ? 2.2 : 11;
  m.vx += (m.ix * RUN - m.vx) * (1 - Math.exp(-grip * dt));
  m.x += m.vx * dt;
  if (m.x < EDGE || m.x > WIDE - EDGE) {
    m.x = clamp(m.x, EDGE, WIDE - EDGE);
    m.vx *= -0.3;
  }
  const from = m.y;
  m.vy -= GRAVITY * dt;
  m.y += m.vy * dt;
  if (m.vy > 0) return;
  let land = from >= 0 && m.y < 0 && m.through > 0 ? -1 : null;
  let high = -Infinity;
  const list = shelves();
  for (let i = 0; i < list.length && list[i][1] < from + 20; i++) {
    const [x, y, w] = list[i];
    if (y > from || y <= m.y || y > m.through || y < high || Math.abs(m.x - x) > w / 2 + 11 || isGone(i)) continue;
    [land, high] = [i, y];
  }
  if (land === null) return;
  m.y = Math.max(0, high);
  m.vy = spring(m, land);
  m.ground = m.y;
  m.through = Infinity;
  m.squash = 0;
  onLand?.(land);
}

function update(dt) {
  bout.tick(dt);
  const [me, foe] = s.men;
  if (s.boing) s.boing.t += dt;
  for (const m of s.men) {
    m.squash += dt;
    m.dazed -= dt;
    if (m.out >= 0) m.out += dt;
    m.ex *= Math.exp(-10 * dt);
    m.ey *= Math.exp(-10 * dt);
  }
  if (bout.state === 'bereit') return;
  const live = bout.live();
  if (bout.state === 'laeuft') rise(dt);
  me.ix = live ? steer.x : 0;
  if (!live) foe.ix = 0;
  const steps = Math.ceil(dt / 0.009);
  for (let k = 0; k < steps; k++) {
    if (me.out < 0) hop(me, dt / steps, landed);
    if (foe.out < 0) hop(foe, dt / steps, () => {});
    if (live) stomp();
  }
  moveCamera(dt);
  if (!live) return;
  if (me.out < 0 && me.y < milkAt(me.x) - 14) {
    bout.fall();
    splash(0);
  }
  tell([bout.nr, me.x, me.y, me.vx, me.vy, me.ix, Number.isFinite(me.through) ? me.through : 0], dt);
}

function rise(dt) {
  s.top = Math.max(s.top, ...s.men.map(m => m.ground));
  const goal = Math.max(flood(bout.t), s.top - chase(bout.t));
  s.milk += clamp(goal - s.milk, 0, 260 * dt);
}

// Die Kamera folgt dem letzten Regal, sonst hüpft das ganze Bild mit
function moveCamera(dt) {
  const [me, foe] = s.men;
  const m = me.out >= 0 && foe.out < 0 && me.out > 0.9 ? foe : me;
  const goal = Math.max(Math.min(m.ground, m.y) + 30, m.y - 90);
  s.cam += (goal - s.cam) * (1 - Math.exp(-(m.y < m.ground ? 9 : 5) * dt));
}

function landed(i) {
  beep(250, 0.07, 'triangle', 0.05, 430);
  if (i < 0 || battle.rule !== 'wackel' || s.gone.has(i)) return;
  s.gone.set(i, bout.t);
  send({ k: [bout.nr, i] });
}

// Springe ich dem anderen gerade auf den Kopf?
function stomp() {
  const [me, foe] = s.men;
  const gap = me.y - foe.y - foe.ey;
  const was = s.gap ?? gap;
  s.gap = gap;
  if (me.out >= 0 || foe.out >= 0 || foe.dazed > 0 || bout.t < 0.5) return;
  const over = was > HEAD - 6 && gap <= HEAD;
  if (!over || me.vy > 40 || Math.abs(me.x - foe.x - foe.ex) > 38) return;
  me.vy = JUMP * STOMP;
  me.squash = 0;
  knock(foe);
  send({ b: [bout.nr] });
  boing(foe);
}

// Tritt auf den Kopf: ein Regal tiefer
function knock(m) {
  m.vy = Math.min(m.vy, -170);
  m.through = m.y - 30;
  m.dazed = DAZE;
}

function boing(m) {
  s.boing = { x: m.x, y: m.y + HEAD, t: 0, mine: m === s.men[0] };
  beep(210, 0.22, 'sine', 0.14, 620);
  shakeBy(m === s.men[0] ? 0.35 : 0.15);
  if (m === s.men[0]) buzz(70);
}

function splash(i) {
  const m = s.men[i];
  m.out = 0;
  const { x, y } = at(m.x, milkAt(m.x));
  burst(x, y, battle.rule === 'schoggi' ? ['#8a5a34', '#b98252', '#e6c9a4'] : ['#ffffff', '#dbe7fa', '#a9c3ea'], 24);
  if (audio) noiseHit(audio.currentTime + 0.01, 620, 0.24, 0.2, 'lowpass');
  beep(380, 0.5, 'sine', 0.08, 80);
  shakeBy(i ? 0.15 : 0.35);
  if (!i) buzz(120);
}

function receive(d) {
  if (bout.hear(d)) return;
  const { o, z, b, k } = d;
  const [me, foe] = s.men;
  if (k) {
    if (+k[0] === bout.nr && !s.gone.has(+k[1])) s.gone.set(+k[1], bout.t);
    return;
  }
  if (b) {
    if (+b[0] !== bout.nr || me.out >= 0 || me.dazed > 0) return;
    knock(me);
    boing(me);
    return;
  }
  if (!o || !hear(z) || +o[0] !== bout.nr || foe.out >= 0) return;
  const [, x, y, vx, vy, ix, through] = o.map(Number);
  const [ox, oy] = [foe.x + foe.ex, foe.y + foe.ey];
  Object.assign(foe, { x, y, vx, vy, ix, through: through || Infinity });
  if (bout.state === 'laeuft') for (let t = lag() * battle.speed; t > 0; t -= 0.009) hop(foe, Math.min(t, 0.009));
  foe.ex = clamp(ox - foe.x, -70, 70);
  foe.ey = clamp(oy - foe.y, -90, 90);
}

// ---------- Zeichnen ----------

function view() {
  const k = Math.min(W / WIDE, (H - TOP) / VIEW);
  return { k, x0: (W - WIDE * k) / 2, base: TOP + (H - TOP) * 0.55 };
}

// Ort im Schacht -> Ort auf dem Bildschirm
function at(x, y) {
  const { k, x0, base } = view();
  return { x: x0 + x * k, y: base - (y - s.cam) * k };
}

// Wand mit Regalen weit hinten. Sie wiederholt sich und zieht langsamer vorbei als die Bretter vorne
const wall = { cv: null, key: '', h: 0 };
function drawWall() {
  const { k } = view();
  const key = [W, H, dpr].join();
  if (key !== wall.key) {
    wall.key = key;
    const s = 39 * k;
    wall.h = Math.round(s * 1.75 * 4);
    wall.cv ||= document.createElement('canvas');
    wall.cv.width = Math.round(W * dpr);
    wall.cv.height = Math.round(wall.h * dpr);
    const c = wall.cv.getContext('2d');
    c.scale(dpr, dpr);
    c.fillStyle = '#ffdcaa';
    c.fillRect(0, 0, W, wall.h);
    for (let row = 0; row < 4; row++) {
      const y = s * 1.75 * (row + 0.86);
      paintRack(c, 0, y, W / 2 - s * 1.4, s, row);
      paintRack(c, W / 2 + s * 1.4, y, W / 2, s, row + 20);
    }
    c.fillStyle = 'rgba(255,233,200,.68)';
    c.fillRect(0, 0, W, wall.h);
  }
  const off = mod(s.cam * k * 0.45, wall.h);
  for (let y = off - wall.h; y < H; y += wall.h) ctx.drawImage(wall.cv, 0, y, W, wall.h);
}

const WARES = [
  ['dose', '#e63946', 78],
  ['dose', '#3a86ff', 78],
  ['glas', '#ffc233', 72],
  ['beutel', '#2fb36d', 80],
  ['beutel', '#ff8c1a', 80],
  ['milch', '#3a86ff', 78],
  ['glas', '#e0559a', 72],
];

// Regalbrett, die Mitte der Oberkante liegt bei 0/0
function drawShelf(w, seed) {
  ctx.fillStyle = 'rgba(70,40,10,.18)';
  roundRect(ctx, -w / 2 + 5, 9, w, 15, 5);
  ctx.fill();
  // auf manchen stehen noch Sachen, am Rand, damit Platz zum Landen bleibt
  if (seed % 5 < 2 && w > 70) {
    const [kind, col, size] = WARES[(seed >>> 3) % WARES.length];
    const side = (seed >>> 6) % 2 ? 1 : -1;
    drawGoods(ctx, kind, col, side * (w / 2 - 15), 1, size, 2);
    if ((seed >>> 7) % 3) drawGoods(ctx, kind, col, side * (w / 2 - 36), 1, size, 2);
  }
  ctx.fillStyle = '#7a4a22';
  roundRect(ctx, -w / 2 - 1, -1, w + 2, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#b97a3c';
  roundRect(ctx, -w / 2 + 1, 1, w - 2, 14, 5);
  ctx.fill();
  ctx.fillStyle = '#eac38e';
  roundRect(ctx, -w / 2 + 1, 1, w - 2, 6, 3);
  ctx.fill();
  for (let q = -w / 2 + 14; q < w / 2 - 24; q += 38) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(q, 7, 20, 10);
    ctx.fillStyle = RED;
    ctx.fillRect(q + 4, 10.5, 12, 2.6);
  }
}

function drawShelves() {
  const { k } = view();
  shelves().forEach(([x, y, w], i) => {
    const p = at(x, y);
    const broken = s.gone.has(i) ? bout.t - s.gone.get(i) : -1;
    if (p.y < -60 || p.y > H + 90 || broken > 0.8) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(k, k);
    if (broken > 0) {
      const u = Math.max(0, broken - 0.12);
      ctx.translate(0, 700 * u * u);
      ctx.rotate((i % 2 ? 1 : -1) * u * 1.3);
      ctx.globalAlpha = clamp(1.4 - 2 * u, 0, 1);
    }
    if (battle.rule === 'seife') {
      // Schaum auf dem Brett
      drawShelf(w, hash(i, bout.nr));
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      for (let q = -w / 2 + 8; q < w / 2; q += 13) circle(ctx, q, 1 - (Math.abs(q * 7) % 3), 6.5);
    } else drawShelf(w, hash(i, bout.nr));
    ctx.restore();
  });
}

// Pfosten links und rechts, sie ziehen beim Klettern vorbei
function drawPosts() {
  const { k, x0 } = view();
  const step = 24;
  const off = (((s.cam % step) + step) % step) * k;
  for (const x of [3, WIDE - 3]) {
    const px = x0 + x * k;
    ctx.fillStyle = '#8a93a5';
    ctx.fillRect(px - 6 * k, 0, 12 * k, H);
    ctx.fillStyle = '#b6c0d0';
    ctx.fillRect(px - 6 * k, 0, 4.5 * k, H);
    ctx.fillStyle = '#5b6475';
    for (let y = off - step * k; y < H + step * k; y += step * k) circle(ctx, px + 1.4 * k, y, 2.1 * k);
  }
}

function drawGround() {
  const { k } = view();
  const { y } = at(0, 0);
  if (y > H) return;
  ctx.fillStyle = linearGradient(ctx, 0, y, 0, y + 120 * k, [
    [0, '#c9cfda'],
    [1, '#a7b0c0'],
  ]);
  ctx.fillRect(0, y, W, H - y);
  ctx.fillStyle = '#8a93a5';
  ctx.fillRect(0, y, W, 4 * k);
}

function drawMan(i) {
  const m = s.men[i];
  const { k } = view();
  const x = m.x + m.ex;
  let y = m.y + m.ey;
  if (m.out >= 0) {
    // taucht unter, taucht nochmals auf und bleibt weg
    y = milkAt(m.x) - 26 - 40 * Math.min(1, m.out) + 26 * Math.sin(Math.min(1, m.out / 1.2) * Math.PI);
    if (m.out > 1.7) return;
  }
  const soft = m.out < 0 && !REDUCED_MOTION ? Math.exp(-m.squash * 9) * 0.26 : 0;
  const stretch = m.out < 0 && !REDUCED_MOTION ? clamp(m.vy / JUMP, -0.6, 1.2) * 0.08 : 0;
  const p = at(x, y);
  const sy = 1 - soft + stretch;
  const turn = m.out >= 0 ? Math.sin(m.out * 9) * 0.3 : clamp(m.vx / RUN, -1, 1) * 0.16;
  drawFigure(i, p.x, p.y - U * 1.06 * sy * k, U * k, {
    turn,
    sx: 1 + soft - stretch,
    sy,
    sad: m.out >= 0 || m.dazed > DAZE - 0.6,
  });
  if (m.out < 0) drawNameTag(ctx, nameOf(i), p.x, p.y - (U * 2.1 + 17) * k, 13 * Math.max(k, 0.85));
}

const milkColors = () =>
  battle.rule === 'schoggi'
    ? ['#b98252', '#a06a3e', '#6f4524', '#d8ab7c']
    : ['#cfdff7', '#ffffff', '#dbe7fa', '#a9c3ea'];

function drawMilk() {
  const { k, x0 } = view();
  const [back, top, deep, line] = milkColors();
  const wave = (lift, phase) => {
    ctx.beginPath();
    ctx.moveTo(0, H + 5);
    for (let px = 0; px <= W + 8; px += 8) {
      const x = (px - x0) / k;
      const ripple = Math.sin(x / 25 + phase + bout.t * 1.6) * 5 + Math.sin(x / 11 + phase * 2 - bout.t * 2.3) * 2;
      ctx.lineTo(px, at(0, milkAt(x) + lift).y - ripple * k);
    }
    ctx.lineTo(W + 8, H + 5);
    ctx.closePath();
  };
  if (at(0, s.milk + 60).y > H + 20) return;
  ctx.fillStyle = back;
  wave(9, 2.4);
  ctx.fill();
  // Badeente und Flocken schwimmen mit
  const float = x => at(x, milkAt(x) + 4 + Math.sin(bout.t * 1.6 + x) * 2);
  const d = float(70 + Math.sin(bout.t * 0.4) * 30);
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(Math.sin(bout.t * 1.7) * 0.12);
  duck(ctx, 0, -6 * k, 24 * k);
  ctx.restore();
  ctx.fillStyle = linearGradient(ctx, 0, at(0, s.milk).y, 0, at(0, s.milk).y + 150 * k, [
    [0, top],
    [1, deep],
  ]);
  wave(0, 0.6);
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = 2.4 * k;
  ctx.stroke();
  for (const [x, r, n] of [
    [130, 11, 3],
    [178, 9, 2],
    [236, 10, 4],
    [292, 11, 5],
    [346, 10, 6],
    [24, 9, 7],
  ]) {
    const p = float(x + Math.sin(bout.t * 0.5 + n) * 14);
    ctx.save();
    ctx.translate(p.x, p.y + 4 * k);
    ctx.rotate(n + bout.t * 0.3);
    ctx.scale(k, k);
    ctx.fillStyle = '#a85f00';
    ellipse(ctx, 0, 0, r, r * 0.72);
    ctx.fill();
    ctx.fillStyle = '#f0a63a';
    ellipse(ctx, 0, 0, r - 1.6, r * 0.72 - 1.6);
    ctx.fill();
    ctx.fillStyle = '#ffc45c';
    ellipse(ctx, -r * 0.1, -r * 0.1, r * 0.55, r * 0.34);
    ctx.fill();
    ctx.restore();
  }
}

// Ist das Gegenüber nicht im Bild, zeigt ein Pfeil, wo es steckt
function drawPointer() {
  const [, foe] = s.men;
  if (foe.out >= 0 || bout.state !== 'laeuft') return;
  const p = at(foe.x + foe.ex, foe.y + foe.ey + U);
  const [high, low] = [TOP + (isWide() ? 30 : 96), H - 34];
  if (p.y > high - 60 && p.y < H + 6) return;
  const up = p.y < high;
  const [x, y] = [clamp(p.x, 30, W - 30), up ? high : low];
  ctx.fillStyle = RED;
  const dir = up ? -1 : 1;
  poly(ctx, [
    [x, y + dir * 34],
    [x - 13, y + dir * 16],
    [x + 13, y + dir * 16],
  ]);
  ctx.fill();
  circle(ctx, x, y, 21);
  ctx.fillStyle = '#ffffff';
  circle(ctx, x, y, 18);
  ctx.drawImage(iconOf(1), x - 16, y - 16, 32, 32);
}

function drawBoing() {
  const b = s.boing;
  if (!b || b.t > 0.7) return;
  const { k } = view();
  const p = at(b.x, b.y);
  if (b.t < 0.4) drawBang(ctx, p.x, p.y, 34 * k, b.t / 0.4);
  const x = clamp(p.x + 46 * k, 50 * k, W - 50 * k);
  drawText('Boing!', x, p.y - (16 + 30 * b.t) * k, 25 * k, b.mine ? RED : GREEN, '#ffffff');
  if (b.t < 0.5) for (const q of [-1, 1]) drawDrop(ctx, p.x + q * (26 + 40 * b.t) * k, p.y + 8 * k, 4 * k);
}

function draw() {
  drawWall();
  drawPosts();
  drawGround();
  drawShelves();
  for (const i of [1, 0]) drawMan(i);
  drawMilk();
  drawBoing();
  drawPointer();
  drawHud(bout.points, GOAL, hint());
  drawNews();
  if (battle.phase === 'spiel' && bout.state === 'laeuft') drawStick();
}

function drawNews() {
  bout.drawNews('Beide drin! Nochmals');
  const [me] = s.men;
  if (bout.state !== 'laeuft' || me.out >= 0 || me.y > s.milk + 70 || bout.t < 3) return;
  drawText('Schnell hoch!', W / 2, TOP + (H - TOP) * 0.27, 30, '#ffffff', NAVY);
}

function hint() {
  if (bout.state !== 'laeuft' || bout.nr) return '';
  if (bout.t < 4) return 'Links und rechts ziehen, hüpfen geht von selber';
  return bout.t < 8 ? `Spring ${battle.foe.n} auf den Kopf!` : '';
}

export const milchflut = {
  name: 'Milchflut',
  goal: 'Wer fällt nicht in die Milch?',
  how: [
    'Links und rechts ziehen, hüpfen geht von selber',
    'Nach oben, die Milch steigt!',
    'Auf den Kopf springen schubst nach unten',
  ],
  rules: {
    schoggi: { n: 'Schoggimilch', t: 'Hohe Wellen rollen durch die Milch' },
    seife: { n: 'Seifige Regale', t: 'Auf den Regalen rutscht man weiter, als man will' },
    wackel: { n: 'Wackelregale', t: 'Jedes Regal hält nur einmal' },
  },
  icon(c) {
    c.save();
    c.beginPath();
    c.arc(0, 0, 29, 0, 7);
    c.clip();
    c.fillStyle = '#8fc4ff';
    c.fillRect(-30, -30, 60, 60);
    c.fillStyle = '#b97a3c';
    roundRect(c, -26, -4, 30, 7, 3);
    c.fill();
    roundRect(c, 6, -20, 26, 7, 3);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-32, 32);
    for (let x = -32; x <= 32; x += 4) c.lineTo(x, 12 + Math.sin(x / 6) * 3);
    c.lineTo(32, 32);
    c.closePath();
    c.fill();
    c.restore();
    duck(c, 6, 12, 12);
  },
  plan,
  start,
  go: bout.go,
  update,
  draw,
  receive,
  ...STICK,
  waiting: bout.waiting,
  peek: () => ({ s, bout, shelves, isGone, milkAt, GRAVITY, JUMP, RUN }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'kuehl',
  musicLevel: () => clamp(2 + Math.floor(bout.t / 4), 2, 8),
};
