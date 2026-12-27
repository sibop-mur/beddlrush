// Wägelirase zusammen: Beide fahren dieselbe endlose Strecke nebeneinander, vom Start weg und durch alle Themenbereiche.
// Jede Person hat ein Leben. Wer einen Unfall baut, schaut der anderen zu und kann sie anfeuern, bis auch sie es nicht mehr schafft.
// Dieses Spiel kommt nicht aufs Glücksrad, man startet es im Wägelirase.
// Die Strecke lost der Gastgeber in Stücken aus und schickt sie weit im Voraus, damit beide dasselbe vor sich haben.
import { REDUCED_MOTION } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { loadJSON, storeJSON } from '../kern/speicher.js';
import { battle, run, setRun } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { drawBanner } from '../kern/effekte.js';
import { arpeggio, beep } from '../ton/ton.js';
import { honk } from '../ton/hupe.js';
import { profile, saveProfile } from '../fortschritt/profil.js';
import { myCart } from '../fortschritt/shop.js';
import { drawText, poly, roundRect, textWidth } from '../zeichnen/formen.js';
import { drawSideCart } from '../zeichnen/wagenseite.js';
import { DEATH_TEXTS, FLY_H, LANE_W, newRunState } from '../waegelirase/regeln.js';
import { addObstacle, buildFurther } from '../waegelirase/strecke.js';
import { STAGES, segmentAt, stageAt } from '../waegelirase/welten.js';
import { camera, project } from '../waegelirase/kamera.js';
import { drawCart } from '../waegelirase/wagen.js';
import { runGame, watchRide } from '../waegelirase/spiel.js';
import {
  GREEN,
  NAVY,
  RED,
  drawButton,
  drawPill,
  drawRibbon,
  drawStartName,
  fitText,
  iconOf,
  inside,
  isWide,
  nameOf,
  newsY,
} from './bild.js';
import { decide, isHost, quick, round2, send } from './runde.js';

const FIRST = 800; // m, die schon in der Auslosung stecken
const PART = 400; // m pro weiteres Stück
const AHEAD = 450; // m, so weit im Voraus ist immer gebaut
const TELL_EVERY = 0.25; // s zwischen zwei Meldungen, wo man gerade ist
const CRASH_TIME = 1.6; // s, bis man nach dem eigenen Unfall zuschaut
const LAST_TIME = 1.8; // s nach dem letzten Unfall
const TRUST = 1.2; // s ohne Meldung fährt das andere Wägeli noch weiter
// Wer hinten liegt, rollt etwas schneller, damit man beieinander bleibt
const MAX_WIND = 0.08;
const WIND_GAP = 20; // m Rückstand für den vollen Windschatten
// m, so viel weiter vorne sieht man das andere Wägeli. Sonst verschwindet unten im Bild, wer nur knapp zurückliegt
const SHOWN_AHEAD = 1.4;
const RECORDS = 'beddlrush-zusammen'; // so weit kam man mit wem: { Name: Meter }

const CHEERS = ['Hopp hopp!', 'Achtung!', 'Stark!'];
const CALL_TIME = 1.8; // s, so lange steht da, was die andere Person ruft
const SEEN_TIME = 4; // s nach ihrem Unfall steht da, dass sie jetzt zuschaut

let s = null;
let foe = null; // das andere Wägeli: { dist, goal, heard, v, vy, st }

// ---------- Strecke ----------

let site = null; // Baustelle, nur beim Gastgeber: Zustand wie bei einer Fahrt, aber niemand fährt

function build(end) {
  const keep = run;
  const from = site.built;
  setRun(site);
  Object.assign(site, { obs: [], cns: [], pks: [], clouds: [] });
  buildFurther(end);
  segmentAt(site, end + 100);
  const segs = site.segs.filter(g => g.i >= site.sent);
  site.sent = site.segs.length;
  site.built = end;
  setRun(keep);
  return {
    from,
    end,
    segs: segs.map(g => [g.s, g.k]),
    // Melonen rollen auf jedem Handy anders, darum liegt dort eine Pfütze
    obs: site.obs.map(o => [
      o.t === 'melone' ? 'pfuetze' : o.t,
      round2(o.z),
      o.l,
      round2(o.len),
      o.to ?? -1,
      o.txt || 0,
    ]),
    cns: site.cns.map(k => [round2(k.z), k.l, round2(k.y), k.b || 0]),
    pks: site.pks.filter(k => k.t !== 'box').map(k => [round2(k.z), k.l, k.t, round2(k.y || 0.7)]),
    clouds: site.clouds.map(k => [round2(k.z), k.l]),
  };
}

function plan() {
  site = Object.assign(newRunState(), { ally: true, built: 0, sent: 0 });
  return build(FIRST);
}

// Der Gastgeber baut weiter, sobald jemand in die Nähe des Endes kommt, auch wenn er selber nur noch zuschaut
function buildMore() {
  if (!isHost() || !site || Math.max(run.dist, foe.dist) < site.built - AHEAD) return;
  const part = build(site.built + PART);
  send({ part });
  addPart(part);
}

function addPart(part) {
  s.parts.push(part);
  lay(part, run.dist);
}

// Ein Stück der Strecke hinlegen, ab der Stelle from
function lay({ segs, obs, cns, pks, clouds }, from) {
  for (const [z, k] of segs) {
    const last = run.segs.at(-1);
    if (last) last.e = z;
    run.segs.push({ s: z, e: Infinity, k, i: run.segs.length });
  }
  const ahead = z => z > from - 3;
  for (const [t, z, l, len, to, txt] of obs) {
    if (!ahead(z + len)) continue;
    const o = addObstacle(z, l, t, STAGES[stageAt(run, z)]);
    Object.assign(o, { len }, t === 'kunde' ? { to } : null, txt ? { txt } : null);
  }
  run.cns.push(...cns.filter(k => ahead(k[0])).map(([z, l, y, b]) => ({ z, l, y, b })));
  run.pks.push(...pks.filter(k => ahead(k[0])).map(([z, l, t, y]) => ({ z, l, t, y })));
  run.clouds.push(...clouds.filter(k => ahead(k[0])).map(([z, l]) => ({ z, l, ph: z })));
}

// Neue Fahrt an der Stelle from, mit allem, was dort schon gebaut ist
function newRide(from) {
  setRun(
    Object.assign(newRunState(), { race: true, ally: true, segs: [], nextZ: Infinity, nextEv: Infinity, det: -9 }),
  );
  run.dist = from;
  for (const part of s.parts) lay(part, from);
  run.stI = segmentAt(run, from).i;
  run.mile = 500 * Math.ceil((from + 1) / 500);
}

// ---------- Ablauf ----------

function start(first) {
  s = {
    parts: [first],
    out: [0, 0], // so weit kam, wer schon draussen ist: ich, das Gegenüber
    outT: 0, // Zeit seit dem letzten Unfall
    watching: false,
    coins: 0,
    call: null, // { txt, bg, t }: das ruft die andere Person gerade, oder ihr Unfall
    said: 9, // Zeit seit dem eigenen Zuruf
    done: false,
  };
  newRide(0);
  const st = Object.assign(newRunState(), {
    phase: 'play',
    char: battle.foe.c,
    look: battle.foe.l,
    other: battle.foe.w,
  });
  // nebeneinander losfahren, nicht ineinander
  const lane = isHost() ? 0 : 2;
  Object.assign(run, { lane, x: (lane - 1) * LANE_W });
  Object.assign(st, { lane: 2 - lane, x: (1 - lane) * LANE_W });
  foe = { z: 0, dist: 0, goal: 0, heard: 0, v: 0, vy: 0, st, draw: drawFoe };
  run.extras = [foe];
  tellT = 0;
  told = '';
}

function go() {
  run.phase = 'play';
  run.t = 0;
  honk(myCart().m);
}

const allOut = () => s.out[0] > 0 && s.out[1] > 0;

function update(dt) {
  s.said += dt;
  if (s.call) s.call.t += dt;
  updateFoe(dt);
  if (s.watching) watch(dt);
  else ride(dt);
  if (battle.phase !== 'spiel') return;
  buildMore();
  if (!allOut()) return;
  s.outT += dt;
  if (s.outT > LAST_TIME && !s.done) finish();
}

function ride(dt) {
  const wind = s.out[1] ? 0 : MAX_WIND * clamp((foe.dist - run.dist) / WIND_GAP, 0, 1);
  run.pace = (0.35 + 0.65 * clamp(run.t / 1.1, 0, 1)) * (1 + wind);
  runGame.update(dt);
  if (battle.phase !== 'spiel') return;
  tellFoe(dt);
  if (run.phase !== 'dead') return;
  if (!s.out[0]) {
    s.out[0] = Math.max(1, Math.floor(run.dist));
    s.coins = run.coins;
    s.dead = run.dead;
    send({ out: s.out[0] });
  } else if (run.deadT > CRASH_TIME && !s.out[1]) startWatching();
}

function finish() {
  s.done = true;
  const [mine, theirs] = s.out;
  if (isHost()) decide(mine >= theirs, { n: mine }, { n: theirs });
}

// ---------- Zuschauen ----------

function startWatching() {
  s.watching = true;
  newRide(foe.dist);
  Object.assign(run, { phase: 'play', char: battle.foe.c, look: battle.foe.l, other: battle.foe.w, t: 9, cam: 0.4 });
  arpeggio([523, 659], 90, 0.05);
}

// Das Bild folgt dem anderen Wägeli
function watch(dt) {
  const { st } = foe;
  const { x, y, gnd, lane, dk, stum, rakete, feder, shield, magnet, dead, deadT, phase } = st;
  Object.assign(run, { x, y, gnd, lane, dk, stum, rakete, feder, shield, magnet, dead, deadT, phase });
  Object.assign(run, { dist: foe.dist, v: Math.max(9, foe.v), duck: st.duck });
  watchRide(dt);
}

const cheerButtons = () => {
  const w = Math.min((W - 40) / 3, 130);
  const h = isWide() ? 40 : 50;
  return CHEERS.map((_, k) => ({ x: W / 2 + (k - 1) * (w + 8) - w / 2, y: H - h - 14, w, h }));
};

function down(x, y) {
  if (!s.watching || s.out[1] || s.said < 0.7) return;
  const k = cheerButtons().findIndex(b => inside(b, x, y));
  if (k < 0) return;
  s.said = 0;
  s.saidK = k;
  send({ cheer: k });
  beep(700, 0.09, 'triangle', 0.06, 930);
}

// ---------- Das andere Wägeli ----------

let tellT = 0;
let told = '';

const POWERS = ['rakete', 'feder', 'shield', 'magnet'];

// Meldung: regelmässig und sofort, wenn sich etwas Sichtbares ändert
function tellFoe(dt) {
  tellT -= dt;
  const bits = POWERS.reduce((sum, k, i) => sum + (run[k] > 0 ? 1 << i : 0), 0);
  const jump = run.vy > 6 ? round2(run.vy > 9 ? 11.5 : 8.2) : 0;
  const seen = [jump, +(run.duck > 0), +(run.stum > 0), bits];
  const state = [run.lane, run.phase, ...seen].join();
  if (run.phase === 'dead' && state === told) return; // danach sagt schon «out» alles
  if (tellT > 0 && state === told) return;
  tellT = TELL_EVERY;
  told = state;
  quick({ o: [round2(run.dist), run.lane, round2(run.v), round2(run.gnd), ...seen] });
}

function receive({ o, out, part, cheer }) {
  if (part) addPart(part);
  else if (out) foeOut(Math.max(1, Math.floor(+out)));
  else if (CHEERS[cheer]) {
    s.call = { txt: CHEERS[cheer], bg: GREEN, t: 0 };
    beep(880, 0.09, 'triangle', 0.06, 1175);
  }
  if (!o || s.out[1]) return;
  const [dist, lane, v, gnd, jump, duck, stum, bits] = o.map(Number);
  const { st } = foe;
  Object.assign(foe, { goal: dist, v, heard: 0 });
  if (jump && st.y <= st.gnd + 0.05) foe.vy = jump;
  Object.assign(st, { lane, gnd, duck: duck ? 0.5 : 0, stum: stum ? 0.4 : 0 });
  POWERS.forEach((k, i) => (st[k] = (bits >> i) & 1 ? 5 : 0));
}

function foeOut(dist) {
  if (s.out[1]) return;
  s.out[1] = dist;
  Object.assign(foe, { goal: dist, dist, v: 0 });
  Object.assign(foe.st, { dead: 'x', deadT: 0, phase: 'dead', rakete: 0 });
  beep(160, 0.45, 'sawtooth', 0.05, 60);
  s.call = { txt: 'Unfall!', bg: RED, t: 0 };
}

function updateFoe(dt) {
  const { st } = foe;
  foe.heard += dt;
  st.t += dt;
  if (st.dead) st.deadT += dt;
  // Kommt nichts mehr an, bleibt es nach einem Moment stehen
  const v = foe.heard < TRUST ? foe.v : 0;
  foe.goal += v * dt;
  foe.dist = Math.max(foe.dist, foe.dist + v * dt + (foe.goal - foe.dist) * Math.min(1, dt * 5));
  foe.z = foe.dist + SHOWN_AHEAD;
  st.x += ((st.lane - 1) * LANE_W - st.x) * Math.min(1, dt * 13);
  if (st.rakete) {
    st.y += (FLY_H - st.y) * Math.min(1, dt * 4);
    foe.vy = 0;
  } else {
    foe.vy -= 26 * dt;
    st.y = Math.max(st.gnd, st.y + foe.vy * dt);
    if (st.y === st.gnd) foe.vy = 0;
  }
  st.duck = Math.max(0, st.duck - dt);
  st.stum = Math.max(0, st.stum - dt);
  st.wob = st.stum;
  st.dk += ((st.duck > 0 ? 1 : 0) - st.dk) * Math.min(1, dt * 22);
}

// Meistens fährt man nebeneinander. In derselben Spur ist das andere Wägeli durchsichtig, damit man sieht, was dahinter kommt
function drawFoe(c, zr) {
  if (s.watching || zr < camera.n + 1.1) return; // schon halb hinter der Kamera
  const { st } = foe;
  const same = clamp(1.25 - Math.abs(st.x - run.x) / (LANE_W * 0.75), 0, 1);
  const thin = zr < -0.2 ? 0.88 : 0.7 - 0.5 * clamp((zr - 2.5) / 14, 0, 1);
  c.save();
  c.globalAlpha = 1 - thin * same;
  st.z = zr;
  drawCart(c, st);
  c.restore();
  const p = project(st.x, st.y + 2.15, zr);
  if (p && !st.dead) drawStartName(c, p[0], p[1], clamp(p[2] * 0.3, 10, 15));
}

// ---------- Zeichnen ----------

const metres = i => s.out[i] || Math.floor(i ? foe.dist : s.watching ? 0 : run.dist);

// linker Rand und Breite der Tafel oben
function board() {
  const w = isWide() ? W - 16 : Math.min(W - 16, 520);
  return [(W - w) / 2, w];
}

// Statt des Punktestands steht oben, wie weit beide sind. Quer liegt dort in der Mitte schon die Strecke,
// darum steht es dann in den Ecken
function drawTop() {
  const [x, w] = board();
  const wide = isWide();
  const room = wide ? 72 : w * 0.24;
  const boxes = wide
    ? [
        [x, 206],
        [x + w - 134, 134],
      ]
    : [[x, w]];
  ctx.fillStyle = 'rgba(20,33,61,.94)';
  for (const [left, width] of boxes) {
    roundRect(ctx, left, 8, width, 50, 16);
    ctx.fill();
  }
  for (const i of [0, 1]) {
    const [at, align] = i ? [x + w - 50, 'right'] : [x + 50, 'left'];
    ctx.globalAlpha = s.out[i] ? 0.45 : 1;
    ctx.drawImage(iconOf(i), i ? x + w - 46 : x + 4, 12, 42, 42);
    ctx.globalAlpha = 1;
    fitText(nameOf(i), at, 25, 15, room, '#ffffff', { align });
    fitText(`${metres(i)} m`, at, 45, 18, room, s.out[i] ? '#ff9aa2' : '#ffb35c', { align });
  }
  const mid = wide ? x + 162 : W / 2;
  drawText('Zusammen', mid, 25, 14, '#c9d6f2');
  fitText(`${metres(0) + metres(1)} m`, mid, 45, 19, room, '#ffffff');
}

// Zurufe und der Unfall der anderen Person stehen klein bei ihrem Bild oben rechts, nicht mitten in der Strecke
function drawCall({ txt, bg, t }) {
  const [x, w] = board();
  const wide = textWidth(txt, 17) + 26;
  ctx.save();
  ctx.globalAlpha = clamp((CALL_TIME - t) / 0.3, 0, 1);
  ctx.translate(x + w - 25, 61);
  if (!REDUCED_MOTION) ctx.scale(Math.min(1, t / 0.14), Math.min(1, t / 0.14));
  ctx.fillStyle = bg;
  poly(ctx, [
    [0, 0],
    [-10, 13],
    [10, 13],
  ]);
  ctx.fill();
  roundRect(ctx, 21 - wide, 10, wide, 32, 14);
  ctx.fill();
  drawText(txt, 21 - wide / 2, 27, 17, '#ffffff');
  ctx.restore();
}

function draw() {
  runGame.draw();
  const news = newsY(0.22);
  drawBanner(news);
  if (battle.phase !== 'spiel') return;
  const foeName = battle.foe.n;
  if (s.out[0] && !s.watching) {
    drawRibbon(DEATH_TEXTS[s.dead]?.replaceAll('\u00ad', '') || 'Autsch!', H * 0.42, '#e63946', {
      size: 26,
      age: run.deadT,
    });
    if (run.deadT > 0.4) drawPill(`Du bist ${s.out[0]} m weit gekommen`, H * 0.42 + 46, { size: 17 });
  } else if (s.watching && !s.out[1]) {
    drawPill(`Du schaust ${foeName} zu. Feuer an!`, cheerButtons()[0].y - 26, { size: 16 });
    cheerButtons().forEach((b, k) =>
      drawButton(b, CHEERS[k], '#ffffff', '#8a93a5', {
        size: Math.min(17, b.w / 6.6),
        ink: NAVY,
        down: s.said < 0.2 && s.saidK === k,
      }),
    );
  } else if (s.watching) drawRibbon(`Unfall bei ${foeName}!`, H * 0.42, '#e63946', { size: 26, age: foe.st.deadT });
  else if (s.out[1] && foe.st.deadT < SEEN_TIME) drawPill(`${foeName} schaut dir zu`, H - 26, { size: 14 });
  if (s.call?.t < CALL_TIME && !s.out[0]) drawCall(s.call);
}

// ---------- Kassenzettel ----------

let record = null; // { best, broken } für die letzte Fahrt

function over() {
  run.phase = 'over';
  const { mine, theirs } = battle.rounds.at(-1);
  const total = mine.n + theirs.n;
  const all = loadJSON(RECORDS, {});
  const best = +all[battle.foe.n] || 0;
  record = { total, best, broken: total > best };
  profile.coins += s.coins;
  saveProfile();
  if (record.broken) storeJSON(RECORDS, { ...all, [battle.foe.n]: total });
}

// Titel, Satz darunter, Zeile auf dem Zettel und Belohnung
function summary({ foe: { n }, rounds }) {
  const { total, best, broken } = record;
  const gap = rounds[0].mine.n - rounds[0].theirs.n;
  return {
    title: `Zusammen ${total}\u00a0m!`,
    text: broken ? (best ? `Neuer Rekord mit ${n}!` : `Euer erster Rekord, ${n} und du.`) : `Euer Rekord: ${best} m`,
    note: gap ? `${gap > 0 ? 'Du kamst' : `${n} kam`} ${Math.abs(gap)} m weiter` : 'Genau gleich weit!',
    reward: s.coins ? `+${s.coins} Rp für dich` : '',
    total,
    label: 'Weg', // «Zusammen fahren» ist zu lang für den Zettel
  };
}

const asMetres = d => `${d.n} m`;

export const duo = {
  name: 'Zusammen fahren',
  goal: 'Wie weit kommt ihr zusammen?',
  how: [
    'Ihr fahrt gleichzeitig dieselbe Strecke, jede Person hat ein Leben',
    'Wischen: ausweichen, springen, ducken',
    'Nach einem Unfall schaust du zu und feuerst die andere Person an',
  ],
  rules: {},
  icon(c) {
    for (const [x, y, colors] of [
      [-7, 1, ['#5fb0ff', '#1f6fd1', '#14213d']],
      [7, 13, ['#ffa53a', '#e8730a', '#14213d']],
    ]) {
      c.save();
      c.translate(x, y);
      c.scale(19, 19);
      drawSideCart(c, { c: colors }, false, { stick: '' });
      drawSideCart(c, { c: colors }, true, { stick: '' });
      c.restore();
    }
  },
  team: true, // beide gehören zusammen: niemand gewinnt oder verliert
  swipes: true,
  ownFx: true,
  plan,
  start,
  go,
  update,
  draw,
  drawTop,
  receive,
  over,
  summary,
  down,
  swipe: dir => s.watching || runGame.swipe(dir),
  tap: () => s.watching || runGame.tap(),
  key: e => s.watching || runGame.key(e),
  waiting: () => (allOut() ? s.outT > LAST_TIME + 2 : s.watching && foe.heard > 3),
  peek: () => ({ s, foe, bags: [], cheerButtons }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asMetres,
  track: () => runGame.track(),
  musicLevel: () => runGame.musicLevel(),
};
