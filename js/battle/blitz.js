// BeddlBattle: Blitz-Stress. Zwölf Mini-Aufgaben am Stück, und die Zündschnur brennt immer schneller.
// Beide lösen gleichzeitig dieselben Aufgaben. Jedes Handy misst selber und schickt nach jeder Aufgabe, ob es geklappt hat und wie lange es ging.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, pickSome } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst } from '../kern/effekte.js';
import { arpeggio, beep } from '../ton/ton.js';
import { circle, drawText, poly, textWidth } from '../zeichnen/formen.js';
import { TASKS } from './aufgaben.js';
import { GOLD, GREEN, NAVY, RED, TOP, drawCount, drawRibbon, isWide, nameOf } from './bild.js';
import { drawFinger, drawRays, drawStar } from './requisiten.js';
import { asPoints, decide, gameTime, isHost, send } from './runde.js';

const COUNT = 12; // so viele Aufgaben, bei Gleichstand kommen noch welche dazu
const TIME = 4.4; // s für die erste Aufgabe
const FASTER = 0.027; // um so viel wird es jedes Mal kürzer
const TITLE = 0.95; // s, so lange liest man, was zu tun ist
const RESULT = 1.15; // s, bis die nächste kommt
const GRACE = 1.3; // s, die man auf das andere Handy wartet, dann geht es ohne weiter
const TURBO = 0.72;

const AREA = { w: 390, h: 300 };
const COLORS = ['#e8345a', '#1f6fd1', '#7b3fc4', '#0f8f7f', '#e06a00', '#c2297e'];

let s = null;

function plan({ rule }) {
  const keys = pickSome(Object.keys(TASKS));
  // «Drücken!» und «Nicht drücken!» sehen gleich aus und kommen nie gleich nacheinander
  const [a, b] = [keys.indexOf('nicht'), keys.indexOf('druck')];
  if (Math.abs(a - b) === 1) keys.push(...keys.splice(Math.min(a, b), 1));
  return {
    rule,
    tasks: keys.map(key => [key, ...Array.from({ length: 3 }, () => Math.round(Math.random() * 999) / 1000)]),
  };
}

function start() {
  s = {
    n: 0, // die wievielte Aufgabe
    state: 'titel', // titel, spiel, fazit, warten (die Meldungen vom anderen Handy fehlen noch)
    from: 0, // Spielzeit, als dieser Abschnitt anfing
    task: null,
    st: null, // Stand der Aufgabe
    touched: false,
    mine: [], // je Aufgabe [geschafft, Millisekunden]
    theirs: [],
    points: [0, 0],
    drawn: 0,
  };
  open(0);
}

const timeOf = (key, n) => TIME * (1 - FASTER * n) * (TASKS[key].time || 1) * (battle.rule === 'turbo' ? TURBO : 1);

function open(n) {
  const [key, ...luck] = battle.plan.tasks[n];
  s.task = TASKS[key];
  s.st = { ...s.task.begin(luck), t: 0, T: timeOf(key, n), won: null, since: 0 };
  Object.assign(s, { n, touched: false });
  enter('titel');
}

function enter(state) {
  s.state = state;
  s.from = gameTime();
}

function update(dt) {
  if (battle.phase !== 'spiel') return;
  const { st, task } = s;
  const t = gameTime() - s.from;
  if (s.state === 'titel') {
    if (t < TITLE) return;
    enter('spiel');
    beep(980, 0.09, 'square', 0.05);
    return;
  }
  if (s.state === 'warten') {
    if (complete()) next();
    return;
  }
  if (st.won === null) {
    const before = st.t;
    st.t = t;
    task.step?.(st, dt, end);
    if (st.won === null && t >= st.T) end(!!task.calm);
    // die letzte Sekunde tickt
    else if (st.T - t < 1.1 && Math.floor((st.T - t) * 4) !== Math.floor((st.T - before) * 4)) {
      beep(1250, 0.03, 'square', 0.03);
    }
    return;
  }
  st.since += dt;
  if (s.state === 'spiel' && (s.theirs[s.n] || t > st.T + GRACE)) showWinner();
  else if (s.state === 'fazit' && t >= RESULT) next();
}

// Diese Aufgabe ist für mich fertig
function end(ok) {
  const { st } = s;
  if (st.won !== null) return;
  st.won = ok;
  const ms = Math.max(1, Math.round((gameTime() - s.from) * 1000));
  s.mine[s.n] = [ok, ms];
  send({ r: [s.n, ok ? 1 : 0, ms] });
  count();
  if (ok) {
    arpeggio([1047, 1568], 55, 0.06);
    const { x, y, k } = layout();
    burst(x + 195 * k, y + 150 * k, [GOLD, '#ffffff', '#7dffb0'], 12, 'stern');
  } else {
    beep(200, 0.3, 'sawtooth', 0.06, 90);
    buzz(80);
  }
}

// Geschafft = 1 Punkt, wer schneller war oder es als Einziger schafft, bekommt 2
function worth(n) {
  const [mine, theirs] = [s.mine[n], s.theirs[n]];
  if (!mine || !theirs) return [0, 0];
  if (!mine[0] || !theirs[0]) return [mine[0] ? 2 : 0, theirs[0] ? 2 : 0];
  if (TASKS[battle.plan.tasks[n][0]].even || mine[1] === theirs[1]) return [1, 1];
  return mine[1] < theirs[1] ? [2, 1] : [1, 2];
}

function count() {
  s.points = [0, 0];
  s.mine.forEach((_, n) => worth(n).forEach((p, i) => (s.points[i] += p)));
}
const complete = () => s.mine.every((_, n) => s.theirs[n]);

function showWinner() {
  enter('fazit');
  const [mine, theirs] = worth(s.n);
  if (mine > theirs) arpeggio([784, 1047, 1319], 55, 0.05);
}

function next() {
  const n = s.n + 1;
  if (n < COUNT) {
    open(n);
    return;
  }
  // Am Schluss muss man alles wissen, sonst zählen die beiden Handys verschieden
  if (!complete()) {
    if (s.state !== 'warten') enter('warten');
    return;
  }
  const [a, b] = s.points;
  if (a === b && n < battle.plan.tasks.length) {
    open(n);
    return;
  }
  if (s.state !== 'warten') enter('warten');
  if (!isHost()) return;
  const slow = list => list.reduce((sum, [ok, ms]) => sum + (ok ? ms : 9999), 0);
  decide(a === b ? slow(s.mine) < slow(s.theirs) : a > b, { n: a }, { n: b });
}

function receive({ r }) {
  if (!r) return;
  s.theirs[+r[0]] = [!!r[1], Math.max(1, +r[2] || 1)];
  count();
}

// ---------- Finger ----------

function touch(what, px, py) {
  if (battle.phase !== 'spiel' || s.state !== 'spiel' || s.st.won !== null) return;
  s.touched = true;
  s.st.t = gameTime() - s.from;
  s.task[what]?.(s.st, ...toArea(px, py), end);
}

// ---------- Ansicht ----------

// Hoch: Zündschnur, Aufgabe und darunter die Fläche. Quer: Schrift links, Fläche rechts. x/y = Ecke der Fläche, k = Massstab
function layout() {
  if (isWide()) {
    const k = Math.min((H - TOP - 12) / AREA.h, (W * 0.58) / AREA.w);
    const x = W - AREA.w * k - 6;
    return {
      k,
      x,
      y: TOP + (H - TOP - AREA.h * k) / 2,
      mid: x / 2,
      room: x - 20,
      size: Math.min(40, x / 6.4),
      top: TOP + 24,
    };
  }
  const z = clamp((H - TOP) / 520, 0.62, 1.15);
  const [from, to] = [TOP + 116 * z, H - 50 * z];
  const k = Math.min((W - 8) / AREA.w, (to - from) / AREA.h);
  return {
    k,
    x: (W - AREA.w * k) / 2,
    y: (from + to - AREA.h * k) / 2,
    mid: W / 2,
    room: W - 26,
    size: 50 * z,
    top: TOP + 18 * z,
  };
}

// «Kopfüber» dreht alles um, die «Zappelkiste» schaukelt: Drehung und Verschiebung der Fläche
function twist() {
  if (battle.rule === 'kopf') return [Math.PI, 0, 0];
  if (battle.rule !== 'zappel') return [0, 0, 0];
  const t = gameTime() * 2.6;
  return [0.17 * Math.sin(t), 13 * Math.sin(t * 0.71 + 1), 9 * Math.sin(t * 1.3)];
}

function toArea(px, py) {
  const { k, x, y } = layout();
  const [a, dx, dy] = twist();
  const [ox, oy] = [(px - x) / k - 195 - dx, (py - y) / k - 150 - dy];
  return [195 + ox * Math.cos(a) + oy * Math.sin(a), 150 + oy * Math.cos(a) - ox * Math.sin(a)];
}

// Gegenstück dazu, für den Computergegner
function toPixels(ax, ay) {
  const { k, x, y } = layout();
  const [a, dx, dy] = twist();
  const [ox, oy] = [ax - 195, ay - 150];
  return [
    x + k * (195 + dx + ox * Math.cos(a) - oy * Math.sin(a)),
    y + k * (150 + dy + oy * Math.cos(a) + ox * Math.sin(a)),
  ];
}

function draw() {
  const { k, x, y } = layout();
  const col = COLORS[s.n % COLORS.length];
  ctx.fillStyle = col;
  ctx.fillRect(0, 0, W, H);
  drawRays(ctx, x + 195 * k, y + 150 * k, W + H, 'rgba(255,255,255,.13)', REDUCED_MOTION ? 0 : battle.t * 0.25, 13);

  const title = s.state === 'titel';
  const t = gameTime() - s.from;
  const [a, dx, dy] = twist();
  ctx.save();
  ctx.translate(x + k * (195 + dx), y + k * (150 + dy));
  ctx.rotate(a);
  ctx.scale(k, k);
  ctx.translate(-195, -150);
  // bevor es losgeht, sieht man alles schon blass
  if (title) ctx.globalAlpha = 0.35;
  s.task.draw(ctx, s.st);
  if (s.task.show && !title && !s.touched && s.st.won === null && s.st.t < 2) {
    const hand = s.task.hand(s.st, s.st.t);
    if (hand) drawFinger(ctx, hand[0], hand[1], hand[2] ? 44 : 52, hand[2]);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  drawTop(title, t);
  if (s.state !== 'titel' && s.st.won !== null) drawVerdict();
}

function drawTop(title, t) {
  const { mid, room, size, top, y, k } = layout();
  const wide = isWide();
  drawFuse(mid, top, room, title ? 1 : Math.max(0, 1 - s.st.t / s.st.T));
  const extra = s.n >= COUNT;
  drawText(
    extra ? 'Stechen!' : `Aufgabe ${s.n + 1} von ${COUNT}`,
    mid,
    top + (wide ? 27 : 0.48 * size),
    Math.max(14, size * 0.32),
    '#ffffff',
  );
  // Der Titel knallt gross in die Mitte und rutscht dann nach oben. Quer bleibt er links auf zwei Zeilen
  const txt = s.task.txt(s.st).toUpperCase();
  const pop = title && !REDUCED_MOTION ? 1 + Math.max(0, 1 - t / 0.16) * 0.9 : 1;
  if (wide) drawHeadline(halves(txt), mid, top + 92, size * pop, room);
  else if (title) drawHeadline(halves(txt), mid, y + 150 * k, size * 1.3 * pop, room);
  else {
    const u = REDUCED_MOTION ? 1 : clamp(t / 0.16, 0, 1);
    drawHeadline([txt], mid, top + 1.4 * size + (1 - u) * 60, size, room);
  }
  const low = wide ? H - 30 : H - 25;
  drawCount(s.points, low, mid);
}

// Schnur mit Funken, links hängt die Bombe
function drawFuse(mid, y, room, u) {
  const [from, to] = [mid - room / 2 + 16, mid + room / 2 - 12];
  const at = from + (to - from) * u;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(20,33,61,.35)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(from, y);
  ctx.lineTo(to, y);
  ctx.stroke();
  ctx.strokeStyle = '#ffe9c6';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(from, y);
  ctx.lineTo(at, y);
  ctx.stroke();
  const out = s.st.won === null && u <= 0;
  if (s.st.won === null && !out) {
    const flick = REDUCED_MOTION ? 0 : battle.t * 21;
    drawStar(ctx, at, y, 16 + 3 * Math.sin(flick), 9, '#ff8c1a', 0.5, flick * 0.3);
    drawStar(ctx, at, y, 10, 8, GOLD, 0.5, -flick * 0.2);
  }
  const shake = u < 0.3 && s.st.won === null && !REDUCED_MOTION ? Math.sin(battle.t * 60) * 1.6 : 0;
  ctx.fillStyle = '#23262d';
  circle(ctx, from + shake, y + 1, 13);
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  circle(ctx, from - 4 + shake, y - 4, 3.5);
}

// auf zwei Zeilen verteilt, möglichst gleich lang
function halves(txt) {
  const words = txt.split(' ');
  if (words.length < 2) return [txt];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  return cuts.reduce((a, b) => (Math.max(b[0].length, b[1].length) < Math.max(a[0].length, a[1].length) ? b : a));
}

// Schrift mit dickem Rand und farbiger Tiefe, (x, y) = Mitte aller Zeilen
function drawHeadline(lines, x, y, size, room) {
  const widest = Math.max(...lines.map(line => textWidth(line, size)));
  const fit = Math.min(size, (size * room) / (widest + size * 0.3));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.025);
  ctx.font = `800 ${Math.round(fit)}px "Baloo 2",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = fit * 0.28;
  const each = see => lines.forEach((line, i) => see(line, (i - (lines.length - 1) / 2) * fit * 0.94));
  for (const [col, dy] of [
    ['#ff8c1a', fit * 0.09],
    [NAVY, 0],
  ]) {
    ctx.strokeStyle = col;
    each((line, at) => ctx.strokeText(line, 0, at + dy));
  }
  ctx.fillStyle = '#ffffff';
  each((line, at) => ctx.fillText(line, 0, at));
  ctx.restore();
}

// Was die Aufgabe gebracht hat, solange das andere Handy noch rechnet '' und danach der Vergleich
function verdict() {
  const { won } = s.st;
  const foe = nameOf(1);
  if (s.state !== 'fazit') return s.st.since > 0.4 ? [`${foe} ist noch dran …`, NAVY] : ['', NAVY];
  if (!s.theirs[s.n]) return won ? ['Geschafft!', GREEN] : ['Verpasst!', RED];
  const [a, b] = worth(s.n);
  if (a === b) return a ? ['Beide +1', GREEN] : ['Keiner schafft es!', NAVY];
  if (a > b) return [b ? 'Schneller! +2' : 'Nur du! +2', GREEN];
  return [a ? `+1, ${foe} war schneller` : `${foe} holt 2 Punkte`, a ? '#d97706' : RED];
}

function drawVerdict() {
  const { k, x, y } = layout();
  const { won, since } = s.st;
  const mx = x + 195 * k;
  const size = Math.max(16, 24 * k);
  const [txt, col] = verdict();
  const half = txt ? Math.min(textWidth(txt, size) + 44, W - 16) / 2 : 0;
  if (txt) {
    const age = s.state === 'fazit' ? gameTime() - s.from : since - 0.4;
    drawRibbon(txt, y + 252 * k, col, { x: mx + 12 * k, size, age, turn: -0.02 });
  }
  // Das Zeichen knallt zuerst gross in die Mitte und sitzt dann links an der Schleife
  const u = REDUCED_MOTION ? 1 : clamp((since - 0.3) / 0.14, 0, 1);
  drawMark(mx - u * (half + 2 * k), y + (150 + 102 * u) * k, (54 - 28 * u) * k, won, since);
}

// Häkchen oder Kreuz
function drawMark(x, y, r, ok, age) {
  const pop = REDUCED_MOTION ? 1 : Math.min(1, age / 0.1) * (1 + 0.25 * Math.max(0, 1 - Math.abs(age - 0.13) / 0.09));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pop, pop);
  ctx.fillStyle = '#ffffff';
  circle(ctx, 0, 0, r);
  ctx.fillStyle = ok ? GREEN : RED;
  circle(ctx, 0, 0, r * 0.88);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = r * 0.24;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  if (ok) {
    ctx.moveTo(-r * 0.42, r * 0.04);
    ctx.lineTo(-r * 0.1, r * 0.36);
    ctx.lineTo(r * 0.44, -r * 0.32);
  } else {
    ctx.moveTo(-r * 0.34, -r * 0.34);
    ctx.lineTo(r * 0.34, r * 0.34);
    ctx.moveTo(r * 0.34, -r * 0.34);
    ctx.lineTo(-r * 0.34, r * 0.34);
  }
  ctx.stroke();
  ctx.restore();
}

export const blitz = {
  name: 'Blitz-Stress',
  goal: 'Zwölf Mini-Aufgaben am Stück!',
  how: [
    'Lies oben, was zu tun ist, und mach es sofort',
    'Geschafft, bevor die Zündschnur abbrennt: 1 Punkt',
    'Wer schneller ist, bekommt 2 Punkte',
  ],
  rules: {
    turbo: { n: 'Kurze Zündschnur', t: 'Für jede Aufgabe bleibt viel weniger Zeit' },
    kopf: { n: 'Kopfüber', t: 'Alle Aufgaben stehen auf dem Kopf' },
    zappel: { n: 'Zappelkiste', t: 'Alles schaukelt hin und her' },
  },
  icon(c) {
    // Bombe mit Zündschnur und Blitz
    c.strokeStyle = '#ffe9c6';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(6, -14);
    c.quadraticCurveTo(12, -28, 22, -22);
    c.stroke();
    c.fillStyle = '#23262d';
    circle(c, -2, 5, 23);
    c.fillStyle = 'rgba(255,255,255,.35)';
    circle(c, -11, -5, 5);
    drawStar(c, 24, -22, 11, 8, '#ff8c1a', 0.5, 0.2);
    drawStar(c, 24, -22, 6, 8, GOLD, 0.5, 0.4);
    c.fillStyle = GOLD;
    poly(c, [
      [4, -10],
      [-12, 8],
      [-3, 8],
      [-8, 22],
      [9, 2],
      [0, 2],
    ]);
    c.fill();
  },
  plan,
  start,
  update,
  draw,
  receive,
  down: (x, y) => touch('down', x, y),
  move: (x, y) => touch('move', x, y),
  up: () => touch('up', 0, 0),
  key(e) {
    if (s.state !== 'spiel' || s.st.won !== null) return;
    s.touched = true;
    if (s.task.key) s.task.key(s.st, e.key, end);
    else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && s.task.one) s.task.down(s.st, 195, 150, end);
  },
  waiting: () => s.state === 'warten',
  peek: () => ({ s, toPixels }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'aktion',
  musicLevel: () => clamp(3 + Math.floor(s.n / 2), 3, 9),
};
