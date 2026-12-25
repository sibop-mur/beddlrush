// BeddlBattle: Wägelirase zu zweit. Beide fahren dieselbe Strecke, zuerst an der Kasse gewinnt.
import { randomOf, clamp } from '../kern/helfer.js';
import { battle, run, setRun } from '../kern/zustand.js';
import { ctx, H } from '../kern/leinwand.js';
import { arpeggio } from '../ton/ton.js';
import { honk } from '../ton/hupe.js';
import { myCart } from '../fortschritt/shop.js';
import { roundRect, drawText, drawSignText } from '../zeichnen/formen.js';
import { drawPickup } from '../zeichnen/muenzen.js';
import { drawSideCart } from '../zeichnen/wagenseite.js';
import { AISLE_HALF, CEILING_H, LANE_W, VIEW_FAR, newRunState } from '../waegelirase/regeln.js';
import { addObstacle, buildTrack, wideObstacle } from '../waegelirase/strecke.js';
import { STAGES } from '../waegelirase/welten.js';
import { project, floorQuad } from '../waegelirase/kamera.js';
import { drawCart } from '../waegelirase/wagen.js';
import { runGame, runText } from '../waegelirase/spiel.js';
import { TOP, drawNameTag, drawRaceBar, isWide, newsY } from './bild.js';
import { drawSplats, resetNasty, sendNasty, takeNasty, updateNasty, wipe, dark } from './gemein.js';
import {
  KINDS,
  breakWheel,
  drawTrouble,
  drawTroubleIcon,
  resetTrouble,
  steerTrouble,
  takeTrouble,
  troubleNr,
  updateTrouble,
} from './pannen.js';
import { drawBag } from './requisiten.js';
import { clock, compareRace, quick, report, reported, round2, seconds } from './runde.js';

const LENGTH = 600; // m bis zur Kasse
const FROM = 1500; // Tempo und Dichte wie im normalen Spiel ab hier
const MAX_TIME = 70; // s, danach gewinnt, wer weiter ist
const TELL_EVERY = 0.3; // s zwischen zwei Meldungen, wo man gerade ist
const COIN_PACE = 0.0025; // so viel schneller macht ein Rappen
const MAX_BOOST = 0.1;
// Windschatten: Wer hinten liegt, fährt bis zu so viel schneller. So ist nach einem Fehler noch nichts verloren
const MAX_WIND = 0.08;
const WIND_GAP = 20; // m Rückstand für den vollen Windschatten
const STAGE_POOL = ['gang', 'bayram', 'drogerie', 'xmas', 'aktion'];
const BAGS = 7; // Säckli auf der Strecke, jedes zweite sieht nur, wer hinten liegt

let foe = null; // das andere Wägeli: { dist, goal, v, lane, vy, st, trouble }
let wind = 0;
let bags = [];
let tellT = 0;
let told = '';
let limit = 0; // Zeit, mit der das Gegenüber im Ziel war

function raceState(stage, rule) {
  const st = Object.assign(newRunState(), {
    race: true,
    from: FROM,
    segs: [{ s: 0, e: 9999, k: stage, i: 0 }],
    nextEv: Infinity,
    mile: Infinity,
    lastRain: Infinity,
    det: -9,
  });
  if (EVENT_RULES[rule]) {
    const [s, e] = EVENT_RULES[rule];
    st.ev = { k: rule, s, e, warned: true, on: false, machine: false, duck: false, same: 0 };
  }
  return st;
}

// Sonderregeln, die im normalen Spiel Überraschungen sind: von wo bis wo sie gelten
const EVENT_RULES = { putz: [40, 9999], rabatt: [40, 9999], schluss: [40, 430] };

// ---------- Strecke auslosen (Gastgeber) ----------

function plan({ rule }) {
  const keep = run;
  const stage = rule === 'nacht' ? 'nacht' : randomOf(rule === 'rabatt' ? ['gang', 'aktion'] : STAGE_POOL);
  setRun(raceState(stage, rule));
  buildTrack(LENGTH - 14);
  const { obs, cns, clouds } = run;
  const round = {
    stage,
    obs: obs
      .filter(o => o.t !== 'melone')
      .map(o => [o.t, round2(o.z), o.l, round2(Math.min(o.len, LENGTH - 2 - o.z)), o.to ?? -1]),
    cns: cns.filter(k => k.z < LENGTH - 1).map(k => [round2(k.z), k.l, round2(k.y)]),
    clouds: clouds.map(k => [round2(k.z), k.l]),
    bags: planBags(obs, rule),
  };
  setRun(keep);
  return round;
}

function planBags(obs, rule) {
  // nachts ist es schon dunkel, auf frisch geputztem Boden schon rutschig
  const kinds = ['joghurt', 'seife', 'karton', 'einkauf', 'licht'].filter(
    k => !(k === 'licht' && rule === 'nacht') && !(k === 'seife' && rule === 'putz'),
  );
  const free = (z, l) => !obs.some(o => (o.l === l || o.wide) && z > o.z - 5 && z < o.z + o.len + 3);
  const first = Math.floor(Math.random() * kinds.length);
  const list = [];
  for (let i = 0; i < BAGS; i++) {
    const at = 70 + i * 74;
    for (let z = at; z < at + 40; z += 2) {
      const lanes = [0, 1, 2].filter(l => free(z, l));
      if (!lanes.length) continue;
      list.push([z, randomOf(lanes), kinds[(i + first) % kinds.length], i % 2]);
      break;
    }
  }
  return list;
}

// ---------- Rennen ----------

const wide = new Set(['gitter', 'sperre']);

function start({ stage, obs, cns, clouds, bags: spots }, rule) {
  setRun(raceState(stage, rule));
  run.nextZ = Infinity;
  for (const [t, z, l, len, to] of obs) {
    if (wide.has(t)) run.obs.push(wideObstacle(z, t));
    else Object.assign(addObstacle(z, l, t, STAGES[stage]), { len }, t === 'kunde' ? { to } : null);
  }
  run.cns = cns.map(([z, l, y]) => ({ z, l, y }));
  run.clouds = clouds.map(([z, l]) => ({ z, l, ph: z }));
  bags = spots.map(([z, l, k, behind]) => ({ z, l, k, behind, seen: false, gone: false, draw: drawTrackBag }));
  const st = Object.assign(newRunState(), {
    phase: 'play',
    char: battle.foe.c,
    look: battle.foe.l,
    other: battle.foe.w,
  });
  foe = { z: 0, dist: 0, goal: 0, v: 0, vy: 0, st, trouble: 0, draw: drawFoe };
  run.extras = [{ z: LENGTH, flat: true, draw: drawFinish }, foe, ...bags];
  tellT = limit = wind = 0;
  told = '';
  resetNasty();
  resetTrouble();
}

function go() {
  run.phase = 'play';
  run.t = 0;
  honk(myCart().m);
}

function finish(time) {
  run.phase = 'over';
  tellFoe(true);
  report({ time, n: Math.min(LENGTH, Math.floor(run.dist)) });
}

function update(dt) {
  // Anfahren am Start und nach einem Unfall, Rappen und Windschatten geben etwas Schub
  const roll = run.grace > 1 ? (2.2 - run.grace) / 1.2 : run.t / 1.1;
  const lee = MAX_WIND * clamp((foe.dist - run.dist) / WIND_GAP, 0, 1);
  wind += (lee - wind) * Math.min(1, dt * 3);
  run.pace = (0.35 + 0.65 * clamp(roll, 0, 1)) * (1 + boost() + wind);
  const crashed = run.phase === 'dead';
  runGame.update(dt);
  if (!crashed && run.phase === 'dead') run.coins = Math.floor(run.coins / 2);
  if (crashed && run.phase === 'play') breakWheel();
  updateTrouble(dt);
  updateNasty(dt);
  updateFoe(dt);
  if (battle.phase !== 'spiel' || reported()) return;
  collectBags();
  tellFoe(false, dt);
  if (run.dist >= LENGTH) {
    arpeggio([784, 988, 1175, 1568], 80, 0.06);
    finish(clock());
  } else if ((limit && clock() >= limit) || clock() > MAX_TIME) finish(0);
}

const boost = () => Math.min(MAX_BOOST, run.coins * COIN_PACE);

function collectBags() {
  for (const b of bags) {
    const zr = b.z - run.dist;
    // Säckli für die Person, die hinten liegt: entscheidet sich, sobald es ins Bild kommt
    if (!b.seen && zr < VIEW_FAR - 4) {
      b.seen = true;
      if (b.behind && foe.dist < run.dist + 4) b.gone = true;
    }
    if (b.gone || Math.abs(zr) > 0.7 || Math.abs(run.x - (b.l - 1) * LANE_W) > LANE_W * 0.6 || run.y > 1.3) continue;
    b.gone = true;
    sendNasty(b.k);
    runText('Gemeinheit!', '#e0448f');
  }
}

// Karton in der eigenen Spur, mindestens 1,3 Sekunden voraus
function dropBox() {
  for (let z = run.dist + Math.max(22, run.v * 1.5); z < LENGTH - 12; z += 3) {
    if (run.obs.some(o => !o.gone && (o.l === run.lane || o.wide) && z > o.z - 7 && z < o.z + o.len + 7)) continue;
    addObstacle(z, run.lane, 'karton', STAGES[run.segs[0].k]);
    runText('Achtung, Karton!', '#e63946');
    return;
  }
}

// ---------- Das andere Wägeli ----------

// Meldung: regelmässig und sofort, wenn sich etwas Sichtbares ändert
function tellFoe(now, dt = 0) {
  tellT -= dt;
  const jump = run.vy > 0;
  const seen = [+jump, +(run.phase === 'dead'), +(run.duck > 0), troubleNr()];
  const state = [run.lane, ...seen].join();
  if (!now && tellT > 0 && state === told) return;
  tellT = TELL_EVERY;
  told = state;
  quick({ o: [round2(run.dist), run.lane, round2(run.v), round2(run.gnd), ...seen] });
}

function receive({ o, g }) {
  if (KINDS.includes(g)) takeTrouble(g);
  else if (g) {
    takeNasty(g, dropBox);
    if (g === 'licht') run.lightsOff = dark;
  }
  if (!o) return;
  const [dist, lane, v, gnd, jump, dead, duck, trouble] = o.map(Number);
  const { st } = foe;
  Object.assign(foe, { goal: dist, v: dead ? 0 : v, trouble });
  if (jump && st.y <= st.gnd + 0.05) foe.vy = 8.2;
  Object.assign(st, { lane, gnd, duck: duck ? 0.5 : 0 });
  if (dead && !st.dead) Object.assign(st, { dead: 'x', deadT: 0, phase: 'dead' });
  if (!dead && st.dead) Object.assign(st, { dead: '', phase: 'play' });
}

function updateFoe(dt) {
  const { st } = foe;
  foe.goal += foe.v * dt;
  foe.dist += foe.v * dt + (foe.goal - foe.dist) * Math.min(1, dt * 5);
  foe.z = foe.dist;
  st.t += dt;
  st.deadT += dt;
  st.x += ((st.lane - 1) * LANE_W - st.x) * Math.min(1, dt * 13);
  foe.vy -= 26 * dt;
  st.y = Math.max(st.gnd, st.y + foe.vy * dt);
  if (st.y === st.gnd) foe.vy = 0;
  st.duck = Math.max(0, st.duck - dt);
  st.dk += ((st.duck > 0 ? 1 : 0) - st.dk) * Math.min(1, dt * 22);
  st.wob = foe.trouble ? 0.3 : 0;
}

function drawFoe(c, zr) {
  if (zr < 1.1) return; // gleichauf: dort fährt das eigene Wägeli
  foe.st.z = zr;
  drawCart(c, foe.st);
  const p = project(foe.st.x, foe.st.y + 2.15, zr);
  if (!p) return;
  const size = clamp(p[2] * 0.3, 10, 20);
  drawNameTag(c, battle.foe.n, p[0], p[1], size);
  if (foe.trouble) drawTroubleIcon(c, foe.trouble, p[0], p[1] - size * 1.9, size * 0.95);
}

// ---------- Zeichnen ----------

function drawTrackBag(c, zr) {
  if (this.gone || (this.behind && !this.seen)) return;
  const p = project((this.l - 1) * LANE_W, 0.72 + 0.06 * Math.sin(run.t * 4 + this.z), zr);
  if (!p || zr < -0.6) return;
  c.save();
  c.globalAlpha = clamp((VIEW_FAR - zr) / 12, 0, 1);
  c.translate(p[0], p[1]);
  c.scale(p[2], p[2]);
  drawBag(c, run.t + this.z);
  c.restore();
}

// Ziel: kariertes Band am Boden und darüber das grosse Kassenschild
function drawFinish(c, zr) {
  c.globalAlpha = clamp((VIEW_FAR - zr) / 12, 0, 1);
  const n = 12;
  const w = (2 * AISLE_HALF) / n;
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < 3; j++) {
      const x = -AISLE_HALF + k * w;
      floorQuad(c, x, x + w, 0, zr + j * 0.4, zr + (j + 1) * 0.4, (k + j) % 2 ? '#14213d' : '#ffffff');
    }
  }
  const A = project(-AISLE_HALF + 0.1, 3.9, zr);
  const B = project(AISLE_HALF - 0.1, 2.75, zr);
  if (A && B && zr > 0.8) {
    const [bw, bh] = [B[0] - A[0], B[1] - A[1]];
    const foot = project(0, 0, zr)[1];
    const top = project(0, CEILING_H, zr)[1];
    c.fillStyle = '#ff8c1a';
    for (const x of [A[0], B[0] - bw * 0.05]) c.fillRect(x, top, bw * 0.05, foot - top);
    c.fillStyle = '#14213d';
    roundRect(c, A[0], A[1], bw, bh, bh * 0.16);
    c.fill();
    c.fillStyle = '#ffd23f';
    for (const y of [0.06, 0.86]) c.fillRect(A[0] + bw * 0.03, A[1] + bh * y, bw * 0.94, bh * 0.08);
    drawSignText(c, 'KASSE', A[0] + bw / 2, A[1] + bh / 2, bh * 0.42, bw * 0.8, '#ffffff');
  }
  c.globalAlpha = 1;
}

function draw() {
  runGame.draw();
  if (battle.phase === 'spiel') drawTrouble();
  drawRaceBar(run.dist / LENGTH, foe.dist / LENGTH, 'Kasse');
  // Rappen und Windschatten machen schneller. Auf kleinen Bildschirmen steht das unter den Meldungen, quer unten links
  const news = newsY(0.22);
  const wide = isWide();
  let y = news - TOP - 52 < 32 ? news + 82 : TOP + 52;
  if (wide) y = H - 24;
  drawSpeed(12, y, `+${Math.round(boost() * 100)} %`, 92, () => drawPickup(ctx, 'coin', run.t * 3));
  if (wind > 0.02) drawSpeed(wide ? 12 : 110, wide ? y - 34 : y, 'Windschatten', 146, drawBreeze);
  drawSplats(news);
}

function drawSpeed(x, y, txt, w, icon) {
  ctx.fillStyle = 'rgba(20,33,61,.8)';
  roundRect(ctx, x, y - 14, w, 28, 14);
  ctx.fill();
  ctx.save();
  ctx.translate(x + 16, y);
  ctx.scale(26, 26);
  icon();
  ctx.restore();
  drawText(txt, x + 30 + (w - 38) / 2, y + 1, 16, '#ffffff');
}

// drei Striche, die nach hinten wehen
function drawBreeze() {
  ctx.strokeStyle = '#9be7ff';
  ctx.lineWidth = 0.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [k, dy] of [-0.2, 0, 0.2].entries()) {
    const u = 0.1 * Math.sin(run.t * 9 + k * 2);
    ctx.moveTo(-0.34 + u, dy);
    ctx.lineTo(0.14 + u + 0.12 * (k % 2), dy);
  }
  ctx.stroke();
}

const swipe = dir => steerTrouble(dir, runGame.swipe);

export const wagenrennen = {
  name: 'Wägelirase',
  goal: 'Wer ist zuerst an der Kasse?',
  how: ['Wischen: ausweichen, springen, ducken', 'Rappen machen dich schneller', 'Säckli holen und den anderen ärgern'],
  rules: {
    nacht: { n: 'Night Shopping', t: 'Nur dein Scheinwerfer leuchtet' },
    putz: { n: 'Frisch geputzt', t: 'Der Boden ist rutschig' },
    rabatt: { n: 'Ausverkauf', t: 'Viele Kunden, viele Rappen' },
    schluss: { n: 'Ladenschluss', t: 'Unter Gittern ducken, über Bänder springen' },
  },
  icon(c) {
    c.save();
    c.scale(24, 24);
    c.translate(0, 0.75);
    drawSideCart(c, { c: ['#ffa53a', '#e8730a', '#14213d'] }, false, { stick: '' });
    drawSideCart(c, { c: ['#ffa53a', '#e8730a', '#14213d'] }, true, { stick: '' });
    c.restore();
  },
  swipes: true,
  ownFx: true,
  plan,
  start,
  go,
  update,
  draw,
  receive,
  foeDone: d => (limit = d.time),
  over: () => (run.phase = 'over'),
  swipe,
  tap: () => runGame.tap(),
  key: e => runGame.key(e, swipe),
  move: (x, y) => wipe(x, y),
  peek: () => ({ bags }),
  compare: compareRace,
  nothing: { time: 0, n: 0 },
  describe: d => (d.time ? seconds(d.time) : `${d.n} m`),
  track: () => runGame.track(),
  musicLevel: () => 7,
};
