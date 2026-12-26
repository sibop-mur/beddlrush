// BeddlBattle: Tomatenschlacht. Beide stehen sich hinter einer Kiste gegenüber. Halten = aufstehen und zielen,
// loslassen = werfen und ducken. Wer steht, kann getroffen werden. Zuerst drei Treffer gewinnt.
// Tiefe Würfe schlagen Bretter aus der Kiste. Fehlen welche, hilft auch das Ducken nicht mehr.
// Ob eine Tomate trifft, entscheidet das Handy der Person, auf die sie fliegt: genau so, wie sie es sieht.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { circle, ellipse, radialGradient, roundRect } from '../zeichnen/formen.js';
import {
  GOLD,
  GREEN,
  NAVY,
  RED,
  TOP,
  drawButton,
  drawFigure,
  drawNameTag,
  drawPill,
  drawPoints,
  drawRibbon,
  drawShop,
  isWide,
  nameOf,
  shopView,
} from './bild.js';
import { drawSpeech, drawStar } from './requisiten.js';
import { asPoints, clock, decide, isHost, send } from './runde.js';

const GOAL = 3;

// Höhen über dem Boden, eine Figur ist rund 88 hoch
const PLANKS = 3;
const PLANK = 21;
const U = 42; // halbe Figur
const STAND = 102; // Mitte der Figur, wenn sie steht
const DUCKED = 60; // so hoch reicht der Kopf beim Ducken
const HAND = 132; // von hier fliegt die Tomate los

const RISE = 0.13; // s zum Aufstehen oder Ducken
const RELOAD = 0.45; // s bis zur nächsten Tomate
const MIN_AIM = 0.2; // s, kürzer = nur kurz den Kopf gezeigt
const FULL = 1.3; // s bis zum vollen Schwung
const TIRED = 2.6; // s, danach zittert der Arm
const FLY = [0.74, 0.36]; // s Flugzeit ohne und mit vollem Schwung
const SWAY = [92, 24]; // so weit schwankt das Fadenkreuz ohne und mit vollem Schwung
const SWAY_SPEED = 1.1; // mal pro Sekunde
const SHOW = 1.8; // s Pause nach einem Treffer
const TWIN = 0.3; // s, so viel später kommt beim Doppelwurf die zweite
const MESS_TIME = 3; // s, dann ist der Matsch wieder weg

const [MISS, BOX, HIT] = [0, 1, 2];

let s = null;

// ---------- Ablauf ----------

const plan = () => ({ seed: Math.floor(Math.random() * 1e6) });

const newSide = () => ({ up: false, rise: 0, aim: 0, planks: PLANKS, hurt: -1, thrown: 9, marks: [] });

function start() {
  s = {
    nr: 0,
    points: [0, 0],
    scored: [-1, -1], // Durchgang, in dem jemand zuletzt getroffen hat
    state: 'spiel', // spiel oder pause (nach einem Treffer)
    t: 0,
    side: [newSide(), newSide()], // 0 = ich
    shots: [], // was gerade fliegt: { from, id, nr, t, power, h, big }
    held: false,
    load: 0,
    phase: 0,
    id: 0, // eigene Würfe
    foeId: 0, // Würfe vom Gegenüber
    late: 0.12, // s, so lange dauert es, bis das andere Handy antwortet
    stains: [], // Flecken an der Wand
    chips: [], // fliegende Bretter
    mess: [], // Matsch auf dem Bildschirm
    say: null,
  };
}

// Schwung von 0 bis 1
const powerOf = aim => clamp((aim - MIN_AIM) / (FULL - MIN_AIM), 0, 1);
const flight = power => FLY[0] + (FLY[1] - FLY[0]) * power;

// So hoch zielt man gerade: Das Fadenkreuz schwankt, mit der Zeit immer weniger
function heightOf(aim) {
  let sway = SWAY[0] + (SWAY[1] - SWAY[0]) * clamp(aim / FULL, 0, 1);
  if (aim > TIRED) sway = Math.min(SWAY[0], sway + (aim - TIRED) * 55);
  return STAND + sway * Math.sin(s.phase + aim * SWAY_SPEED * 2 * Math.PI);
}

const isBig = id => battle.rule === 'melone' && id % 3 === 0;

function stand() {
  const [me] = s.side;
  Object.assign(me, { up: true, aim: 0 });
  s.phase = Math.random() * 2 * Math.PI;
  send({ u: [s.nr, 1] });
  beep(300, 0.09, 'triangle', 0.06, 520);
}

function letGo() {
  const [me] = s.side;
  s.held = false;
  if (!me.up || s.state !== 'spiel') return;
  me.up = false;
  if (me.aim < MIN_AIM) {
    send({ u: [s.nr, 0] });
    s.load = 0.1;
    return;
  }
  const power = Math.round(powerOf(me.aim) * 100) / 100;
  const h = Math.round(heightOf(me.aim));
  s.id++;
  send({ t: [s.nr, s.id, power, h] });
  s.load = RELOAD;
  throwTomato(0, s.nr, s.id, power, h);
}

function throwTomato(from, nr, id, power, h) {
  const add = (sub, wait) => s.shots.push({ from, nr, id: id + sub, t: -wait, power, h, big: isBig(id), what: null });
  add(0, 0);
  if (battle.rule === 'doppel') add(0.5, TWIN);
  s.side[from].thrown = 0;
  if (audio) noiseHit(audio.currentTime + 0.005, 1500, 0.12, from ? 0.05 : 0.09, 'bandpass');
}

// Was trifft eine Tomate auf dieser Höhe?
function strike(side, h, big) {
  const top = side.planks * PLANK;
  if (side.planks && h <= top + 3) return BOX;
  const head = side.rise > 0.5 ? STAND + U + 3 : DUCKED;
  return h <= head + (big ? 12 : 0) ? HIT : MISS;
}

function update(dt) {
  s.t += dt;
  s.load -= dt;
  moveBits(dt);
  for (const side of s.side) {
    side.rise = clamp(side.rise + (side.up ? dt : -dt) / RISE, 0, 1);
    side.thrown += dt;
    if (side.up) side.aim += dt;
    if (side.hurt >= 0) side.hurt += dt;
  }
  if (battle.phase !== 'spiel') return;
  if (s.state === 'pause') {
    if (s.t >= SHOW) next();
  } else if (s.held && !s.side[0].up && s.load <= 0) stand();
  fly(dt);
}

function fly(dt) {
  for (const shot of s.shots) {
    shot.t += dt;
    const time = flight(shot.power);
    if (!shot.from) {
      // Die eigene Tomate wartet kurz vor dem Ziel auf die Antwort vom anderen Handy
      if (shot.what !== null && shot.t >= time) land(shot);
    } else if (shot.t >= time && shot.nr === s.nr) {
      shot.what = strike(s.side[0], shot.h, shot.big);
      send({ h: [shot.nr, shot.id, shot.what] });
      land(shot);
    }
  }
  s.shots = s.shots.filter(shot => !shot.done && shot.nr === s.nr && shot.t < 9);
}

// Tomate ist angekommen
function land(shot) {
  shot.done = true;
  const i = 1 - shot.from;
  const side = s.side[i];
  const { x, y } = spotOf(i, shot.h);
  splash(shot.big);
  if (shot.what === BOX) {
    side.marks.push([(Math.random() - 0.5) * 80, clamp(shot.h, 10, side.planks * PLANK - 6)]);
    breakPlanks(i, shot.big ? side.planks : 1);
    burst(x, y, ['#d81f2a', '#f2564f', '#dba860'], 10);
  } else if (shot.what === MISS) {
    s.stains.push({ i, x: 24 + Math.random() * 44, h: shot.h, r: shot.big ? 25 : 17, seed: shot.id * 7 + i });
    if (s.stains.length > 10) s.stains.shift();
  } else {
    burst(x, y, ['#d81f2a', '#f2564f', '#ffe3ae'], 18);
    score(shot.from, shot.nr);
  }
  if (!i && battle.rule === 'faul' && shot.what !== MISS) smear();
  if (!shot.from && s.state === 'spiel') {
    s.say = { t: 0, txt: shot.what === MISS ? 'Zu hoch!' : side.planks ? 'He, meine Kiste!' : 'Oh nein!' };
  }
}

function breakPlanks(i, n) {
  const side = s.side[i];
  for (let k = 0; k < n && side.planks; k++) {
    side.planks--;
    const h = (side.planks + 0.5) * PLANK;
    for (const part of [-1, 1]) {
      s.chips.push({
        i,
        x: part * 26,
        h,
        vx: part * (40 + Math.random() * 60),
        vy: 150 + Math.random() * 90,
        a: 0,
        t: 0,
      });
    }
  }
  side.marks = side.marks.filter(([, h]) => h < side.planks * PLANK);
  beep(230, 0.1, 'square', 0.06, 110);
}

function splash(big) {
  if (audio) noiseHit(audio.currentTime + 0.005, big ? 500 : 850, 0.16, big ? 0.2 : 0.13, 'lowpass');
  beep(190, 0.13, 'sine', 0.1, 70);
}

// Matsch auf dem eigenen Bildschirm (Sonderregel)
function smear() {
  const r = Math.min(W, H) * 0.16;
  for (let k = 0; k < 3; k++) {
    s.mess.push({
      x: W * (0.32 + 0.28 * k) + (Math.random() - 0.5) * W * 0.14,
      y: TOP + (H - TOP) * (0.3 + 0.32 * Math.random()),
      r: r * (0.8 + Math.random() * 0.45),
      seed: Math.floor(Math.random() * 999),
      t: 0,
    });
  }
  buzz(40);
}

function score(who, nr) {
  if (s.scored[who] === nr) return;
  s.scored[who] = nr;
  s.points[who]++;
  const hurt = s.side[1 - who];
  hurt.hurt = 0;
  shakeBy(who ? 0.4 : 0.2);
  if (who) {
    buzz(150);
    beep(250, 0.35, 'triangle', 0.09, 130);
  } else setTimeout(() => arpeggio([784, 988, 1319], 70, 0.05), 90);
  if (s.nr !== nr) return; // beide haben sich gleichzeitig getroffen
  s.nr++;
  s.state = 'pause';
  s.t = 0;
  s.say = null;
  for (const side of s.side) side.up = false;
}

// Bei drei zu drei entscheidet der nächste Treffer
const isOver = () => Math.max(...s.points) >= GOAL && s.points[0] !== s.points[1];

function next() {
  if (isOver()) {
    if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
    return;
  }
  s.state = 'spiel';
  s.t = 0;
  s.load = 0;
  for (const side of s.side) Object.assign(side, { planks: PLANKS, hurt: -1, marks: [] });
}

function receive({ u, t, h }) {
  const [, foe] = s.side;
  if (u && u[0] === s.nr) Object.assign(foe, { up: !!u[1], aim: 0 });
  if (t && t[0] >= s.nr) {
    foe.up = false;
    s.foeId = +t[1] || 0;
    throwTomato(1, t[0], s.foeId, clamp(+t[2] || 0, 0, 1), +t[3] || 0);
  }
  if (h) answered(h);
}

function answered([nr, id, what]) {
  const shot = s.shots.find(q => !q.from && q.id === id && q.nr === nr);
  if (shot) {
    shot.what = what;
    s.late += (clamp(shot.t - flight(shot.power), 0, 0.6) - s.late) * 0.3;
  } else if (what === HIT) score(0, nr); // hat getroffen, während ich selber getroffen wurde
}

// ---------- Kleinkram bewegen ----------

function moveBits(dt) {
  for (const c of s.chips) {
    c.t += dt;
    c.x += c.vx * dt;
    c.vy -= 620 * dt;
    c.h += c.vy * dt;
    c.a += c.vx * 0.05 * dt;
  }
  s.chips = s.chips.filter(c => c.t < 1.1);
  for (const q of s.mess) q.t += dt;
  s.mess = s.mess.filter(q => q.t < MESS_TIME);
  if (s.say) {
    s.say.t += dt;
    if (s.say.t > 0.9) s.say = null;
  }
}

// ---------- Eingaben ----------

function down() {
  s.held = true;
}

const isHold = e => e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp';

// ---------- Zeichnen ----------

// q = Pixel pro Einheit, feet = Boden, xs = wo die beiden stehen
function stage() {
  const { k, gy } = shopView();
  const wide = isWide();
  const q = wide ? 1.42 * k : 1.12 * k;
  const far = wide ? Math.min(W * 0.28, 270) : W / 2 - 78 * q;
  return { q, feet: gy + (wide ? 30 : 44) * k, xs: [W / 2 - far, W / 2 + far] };
}

const dirOf = i => (i ? -1 : 1);

function spotOf(i, h) {
  const { q, feet, xs } = stage();
  return { x: xs[i], y: feet - h * q };
}

function drawTomato(c, x, y, r, a = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.fillStyle = '#9c1620';
  ellipse(c, 0, 0, r * 1.08, r);
  c.fill();
  c.fillStyle = radialGradient(c, -r * 0.3, -r * 0.3, 1, r * 1.2, [
    [0, '#ff6a5c'],
    [1, '#d81f2a'],
  ]);
  ellipse(c, 0, 0, r * 0.98, r * 0.9);
  c.fill();
  drawStar(c, 0, -r * 0.72, r * 0.6, 5, '#2f9e44', 0.35, -Math.PI / 2);
  c.fillStyle = 'rgba(255,255,255,.6)';
  ellipse(c, -r * 0.4, -r * 0.2, r * 0.16, r * 0.26, 0.5);
  c.fill();
  c.restore();
}

function drawMelon(c, x, y, r, a = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.fillStyle = '#1d6b34';
  ellipse(c, 0, 0, r * 1.25, r);
  c.fill();
  c.save();
  ellipse(c, 0, 0, r * 1.18, r * 0.93);
  c.clip();
  c.fillStyle = '#4fae55';
  c.fillRect(-r * 1.3, -r, r * 2.6, r * 2);
  c.strokeStyle = '#1d6b34';
  c.lineWidth = r * 0.17;
  c.beginPath();
  for (const h of [-0.62, -0.2, 0.22, 0.64]) {
    c.moveTo(-r * 1.3, h * r);
    for (let k = 0; k < 6; k++) c.lineTo((-1.05 + k * 0.45) * r, (h + (k % 2 ? 0.09 : -0.07)) * r);
  }
  c.stroke();
  c.restore();
  c.fillStyle = 'rgba(255,255,255,.4)';
  ellipse(c, -r * 0.45, -r * 0.42, r * 0.3, r * 0.14, -0.4);
  c.fill();
  c.restore();
}

const drawFruit = (x, y, r, a, big) => (big ? drawMelon(ctx, x, y, r * 1.5, a) : drawTomato(ctx, x, y, r, a));

// Klecks, seed bestimmt die Form
function drawSplat(c, x, y, r, seed, drip = 1) {
  const rnd = k => Math.abs(Math.sin(seed * 12.9 + k * 78.2) * 43758.5) % 1;
  c.fillStyle = '#d81f2a';
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * 6.283 + rnd(k) * 0.3;
    const d = r * (0.45 + rnd(k + 20) * 0.3);
    circle(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, r * (0.26 + rnd(k + 40) * 0.2));
  }
  for (let k = 0; k < 7; k++) {
    const a = rnd(k + 60) * 6.283;
    const d = r * (1.15 + rnd(k + 70) * 0.45);
    circle(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, r * (0.06 + rnd(k + 80) * 0.1));
  }
  circle(c, x, y, r * 0.6);
  for (const [dx, h] of [
    [-0.42, 1.25],
    [0.12, 1.6],
  ]) {
    roundRect(c, x + dx * r, y, r * 0.17, r * h * drip, r * 0.08);
    c.fill();
    circle(c, x + dx * r + r * 0.085, y + r * h * drip, r * 0.13);
  }
  c.fillStyle = '#f2564f';
  ellipse(c, x - r * 0.1, y - r * 0.08, r * 0.52, r * 0.42, -0.4);
  c.fill();
  c.fillStyle = '#ffe3ae';
  for (const [dx, dy, a] of [
    [0.16, 0.06, 0.6],
    [-0.3, 0.1, -0.5],
    [-0.06, -0.26, 0.2],
    [0.02, 0.2, 1.2],
    [-0.28, -0.2, 0.9],
  ]) {
    ellipse(c, x + dx * r, y + dy * r, r * 0.1, r * 0.055, a);
    c.fill();
  }
}

function drawPlank(x, y, w, h, light) {
  ctx.fillStyle = '#9a622c';
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.fillStyle = light ? '#dba860' : '#cf9550';
  roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 4, 2.5);
  ctx.fill();
}

// Kiste vor der Figur: Fehlende Bretter lassen Stummel zurück
function drawCrate(i) {
  const { q } = stage();
  const { x, y } = spotOf(i, 0);
  const side = s.side[i];
  const [w, h] = [122, PLANKS * PLANK];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(q, q);
  for (let k = 0; k < PLANKS; k++) {
    const top = -(k + 1) * PLANK;
    if (k < side.planks) drawPlank(-w / 2, top, w, PLANK, k % 2 === 0);
    else for (const a of [-w / 2, w / 2 - 17 - 5 * k]) drawPlank(a, top + 3, 17 + 5 * k, PLANK - 6, k % 2 === 0);
  }
  for (const a of [-w / 2 + 3, w / 2 - 13]) {
    ctx.fillStyle = '#8a5526';
    ctx.fillRect(a - 1, -h, 12, h);
    ctx.fillStyle = '#b9803f';
    ctx.fillRect(a, -h + 1, 10, h - 2);
  }
  side.marks.forEach(([mx, mh], k) => drawSplat(ctx, mx, -mh, 11, k * 5 + i, 0.6));
  ctx.restore();
}

// Hocker hinter der Kiste, darauf steht man beim Zielen
function drawStool(x, feet, top, q) {
  if (top < 14) return;
  ctx.fillStyle = '#7d4d22';
  ctx.fillRect(x - 24 * q, feet - top * q, 48 * q, 7 * q);
  for (const dx of [-20, 12]) ctx.fillRect(x + dx * q, feet - top * q, 8 * q, top * q);
}

function drawPerson(i) {
  const side = s.side[i];
  const { q, feet, xs } = stage();
  const dir = dirOf(i);
  const hurt = side.hurt >= 0;
  // Getroffen: bleibt noch stehen, damit man den Klecks sieht
  const rise = hurt ? Math.max(side.rise, clamp((SHOW - 0.35 - side.hurt) / 0.2, 0, 1)) : side.rise;
  const up = rise * rise * (3 - 2 * rise);
  const squash = 1 - 0.3 * (1 - up);
  const shake = side.up && side.aim > TIRED && !REDUCED_MOTION ? Math.sin(side.aim * 50) * 1.2 : 0;
  const h = 40 + (STAND - 40) * up; // geduckt sieht man nur noch den Scheitel
  const lean = hurt ? -0.24 * dir * Math.min(1, side.hurt / 0.12) : side.thrown < 0.25 ? 0.22 * dir : -0.1 * dir * up;
  const [x, y] = [xs[i] + shake * q, feet - h * q];
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, feet);
  ctx.clip();
  drawStool(x, feet, h - U * squash + 4, q);
  drawFigure(i, x, y, U * q, { turn: lean, sx: 2 - squash, sy: squash, sad: hurt });
  if (hurt) drawSplat(ctx, x + dir * 6 * q, y - 14 * q, 24 * q, 3 + i, Math.min(1, side.hurt * 1.4));
  ctx.restore();
  if (side.up || side.thrown < 0.22) drawHand(i, x, feet, side);
}

// Hand mit der Tomate: hinter dem Kopf, beim Werfen schnellt sie nach vorne
function drawHand(i, x, feet, side) {
  const { q } = stage();
  const dir = dirOf(i);
  const power = powerOf(side.aim);
  const u = side.up ? 0 : Math.min(1, side.thrown / 0.12);
  const wobble = REDUCED_MOTION ? 0 : Math.sin(battle.t * 18) * 1.5 * power;
  const hx = x + dir * (-34 - 14 * power + 74 * u) * q + wobble;
  const hy = feet - (HAND + 6 - 22 * u - (1 - side.rise) * 40) * q;
  if (side.up) drawFruit(hx, hy - 9 * q, 12 * q, -0.4 * dir, isBig((i ? s.foeId : s.id) + 1));
  ctx.fillStyle = NAVY;
  circle(ctx, hx, hy + 2 * q, 9.5 * q);
  ctx.fillStyle = '#ffffff';
  circle(ctx, hx, hy + 2 * q, 7.6 * q);
}

const arcOf = power => 62 - 40 * power;

// Punkt auf der Flugbahn, u von 0 bis 1
function pathAt(from, h, power, u) {
  const { q, feet, xs } = stage();
  const [x0, x1] = [xs[from] + dirOf(from) * 34 * q, xs[1 - from] - dirOf(from) * 10 * q];
  const y = HAND + (h - HAND) * u + arcOf(power) * 4 * u * (1 - u);
  return [x0 + (x1 - x0) * u, feet - y * q];
}

function drawShots() {
  const { q } = stage();
  for (const shot of s.shots) {
    if (shot.t < 0) continue;
    const time = flight(shot.power);
    let u = shot.t / time;
    if (!shot.from) {
      // so gestreckt, dass die Antwort etwa beim Aufprall da ist
      u = shot.t / (time + s.late);
      if (u > 0.9) u = 1 - 0.1 * Math.exp((0.9 - u) * 9);
    }
    const [x, y] = pathAt(shot.from, shot.h, shot.power, Math.min(1, u));
    if (shot.power > 0.8 && !REDUCED_MOTION) {
      for (const [d, al] of [
        [0.05, 0.4],
        [0.1, 0.22],
      ]) {
        ctx.globalAlpha = al;
        drawFruit(...pathAt(shot.from, shot.h, shot.power, Math.max(0, u - d)), 12 * q, 0, shot.big);
      }
      ctx.globalAlpha = 1;
    }
    drawFruit(x, y, 13 * q, shot.t * 9 * dirOf(shot.from), shot.big);
  }
}

// Flugbahn und Fadenkreuz beim Zielen. Grün = trifft, wer steht, braun = Kiste, grau = zu hoch
function drawAim() {
  const [me, foe] = s.side;
  if (!me.up || s.state !== 'spiel') return;
  const { q } = stage();
  const power = powerOf(me.aim);
  const h = heightOf(me.aim);
  const what = strike({ ...foe, rise: 1 }, h, isBig(s.id + 1));
  const col = what === HIT ? '#2ecc71' : what === BOX ? '#ffb35c' : '#e8edf5';
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  for (let k = 1; k < 9; k++) circle(ctx, ...pathAt(0, h, power, k / 9.6), 2.6 * q);
  const { x, y } = spotOf(1, h);
  const r = (23 - 6 * power) * q;
  ctx.lineCap = 'round';
  for (const [w, c] of [
    [7 * q, 'rgba(20,33,61,.75)'],
    [3.6 * q, col],
  ]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      ctx.moveTo(x + dx * r * 0.62, y + dy * r * 0.62);
      ctx.lineTo(x + dx * r * 1.36, y + dy * r * 1.36);
    }
    ctx.stroke();
  }
  // Schwung: Der goldene Ring schliesst sich
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3.6 * q;
  ctx.beginPath();
  ctx.arc(x, y, r + 7 * q, -Math.PI / 2, -Math.PI / 2 + power * 2 * Math.PI);
  ctx.stroke();
}

function drawBits() {
  const { q } = stage();
  for (const c of s.chips) {
    const { x, y } = spotOf(c.i, c.h);
    ctx.save();
    ctx.globalAlpha = clamp((1.1 - c.t) * 4, 0, 1);
    ctx.translate(x + c.x * q, y);
    ctx.rotate(c.a);
    ctx.scale(q, q);
    drawPlank(-26, -8, 52, 16, true);
    ctx.restore();
  }
}

function drawMess() {
  for (const m of s.mess) {
    ctx.globalAlpha = 0.95 * clamp((MESS_TIME - m.t) / 0.8, 0, 1);
    const pop = REDUCED_MOTION ? 1 : Math.min(1, 0.4 + m.t / 0.12);
    drawSplat(ctx, m.x, m.y + m.t * 8, m.r * pop, m.seed, Math.min(1.4, m.t));
  }
  ctx.globalAlpha = 1;
}

const BUTTON = { col: GREEN, edge: '#13683a' };
const AIMING = { col: '#ff8c1a', edge: '#b85a00' };

function drawControls() {
  const { k } = shopView();
  const wide = isWide();
  const [me] = s.side;
  const w = wide ? 260 : Math.min(W - 40, 420);
  const h = wide ? 52 : 62 * k;
  const y = wide ? H - h - 7 : H - 92 * k;
  const ready = me.up && me.aim >= MIN_AIM;
  const { col, edge } = me.up ? AIMING : BUTTON;
  const txt = ready ? 'Loslassen: werfen!' : me.up ? 'Zielen …' : 'Halten: aufstehen';
  drawButton({ x: (W - w) / 2, y, w, h }, txt, col, edge, { size: wide ? 21 : 24, down: s.held });
}

function drawNews() {
  const { k } = shopView();
  if (s.state === 'pause') {
    const both = s.scored[0] === s.scored[1];
    const won = s.scored[0] === s.nr - 1;
    const txt = both ? 'Beide getroffen!' : won ? 'Treffer! Punkt für dich' : `Platsch! Punkt für ${battle.foe.n}`;
    drawRibbon(txt, TOP + (isWide() ? 50 : 74 * k), both ? '#1f6fd1' : won ? GREEN : RED, {
      size: isWide() ? 22 : 26,
      age: s.t,
    });
    return;
  }
  if (s.points[0] === GOAL && s.points[1] === GOAL) {
    drawPill('Der nächste Treffer gewinnt!', TOP + 56 * Math.max(k, 0.8));
  }
  if (s.say) {
    // Sprechblase immer über dem Kopf, ob geduckt oder nicht
    const { x, y } = spotOf(1, 84 + 74 * s.side[1].rise);
    const { q } = stage();
    const size = 17 * Math.max(q, 0.9);
    drawSpeech(ctx, s.say.txt, Math.min(x, W - 76 * q), y - 42 * q, size, x, y, NAVY, 0.6);
  }
}

function draw() {
  drawShop(shopView());
  const { q, feet, xs } = stage();
  for (const m of s.stains) drawSplat(ctx, xs[m.i] - dirOf(m.i) * m.x * q, feet - m.h * q, m.r * q, m.seed);
  for (const i of [1, 0]) {
    ctx.fillStyle = 'rgba(20,33,61,.2)';
    ellipse(ctx, xs[i], feet + 3 * q, 74 * q, 11 * q);
    ctx.fill();
    drawPerson(i);
    drawCrate(i);
    drawNameTag(ctx, nameOf(i), xs[i], feet + 19 * q, isWide() ? 13 : 15);
  }
  drawBits();
  drawAim();
  drawShots();
  drawMess();
  drawPoints(s.points, GOAL);
  drawControls();
  drawNews();
}

export const tomaten = {
  name: 'Tomatenschlacht',
  goal: 'Wer trifft zuerst dreimal?',
  how: ['Halten: aufstehen und zielen', 'Loslassen: werfen und ducken', 'Wer steht, kann getroffen werden!'],
  rules: {
    melone: { n: 'Melonen', t: 'Jeder dritte Wurf ist eine Melone, sie zertrümmert die ganze Kiste' },
    doppel: { n: 'Doppelwurf', t: 'Jeder Wurf sind zwei Tomaten, kurz nacheinander' },
    faul: { n: 'Faule Tomaten', t: 'Trifft eine dich oder deine Kiste, klebt Matsch auf deinem Bildschirm' },
  },
  icon(c) {
    c.save();
    c.rotate(-0.3);
    drawSplat(c, 9, 9, 15, 4, 0.5);
    c.restore();
    drawTomato(c, -5, -4, 19, -0.25);
  },
  plan,
  start,
  update,
  draw,
  receive,
  down,
  up: letGo,
  key(e) {
    if (isHold(e)) down();
  },
  keyUp(e) {
    if (isHold(e)) letGo();
  },
  waiting: () => s.shots.some(q => !q.from && q.what === null && q.t > flight(q.power) + 2.5),
  peek: () => ({ s, heightOf, powerOf, flight, strike, MIN_AIM, FULL }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'duell',
  musicLevel: () => clamp(2 + 2 * Math.max(...s.points) + Math.floor(clock() / 15), 2, 8),
};
