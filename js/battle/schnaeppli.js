// BeddlBattle: Schnäppli. Förderbänder voller Produkte, oben steht, was gesucht ist. Wer es schneller antippt, holt den Punkt.
// Jedes Handy misst selber, wie lange man gebraucht hat, seit die Karte aufgedeckt ist. Eine langsame Verbindung zählt so nicht mit.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, mod, randomOf } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { burst } from '../kern/effekte.js';
import { arpeggio, beep } from '../ton/ton.js';
import { circle, ellipse, linearGradient, roundRect, drawText, drawTextOn } from '../zeichnen/formen.js';
import { COUNTRIES, countryKey } from '../priisduell/laender.js';
import { drawPack } from '../priisduell/packungen.js';
import { GREEN, NAVY, RED, TOP, drawPoints, drawRibbon, fitText, isWide, wrapText } from './bild.js';
import { drawRays } from './requisiten.js';
import { newBackdrop } from './arena.js';
import { clock, decide, isHost, seconds, send } from './runde.js';

const ITEMS = 24;
const GOAL = 5;
const LOCK = 1; // s Pause nach einem falschen Tipp
const RESULT = 1.7; // s, so lange sieht man, wer schneller war
const HINT = 8; // s, danach wackelt das gesuchte Produkt
const SPEED = { '': 0.62, blur: 0.55, turbo: 1.35 }; // Felder pro s
// Verschwommen: So oft ist das Bild am Anfang halbiert, und nach so vielen Sekunden ist es scharf
const BLUR = 4.6;
const SHARP = 9;
const SOFT_EDGE = 0.12; // so viel Rand bekommt das verschwommene Bild, damit es nicht abgeschnitten aussieht

let s = null;

const products = () => COUNTRIES[battle.plan.land].products;

// ---------- Auslosen (Gastgeber) ----------

// Zwei Produkte, die man auf dem Band verwechseln könnte, kommen nie zusammen vor
const looks = ({ f, m }) => [f, m[1], m[3]].join();

function plan() {
  const { products: all } = COUNTRIES[countryKey];
  const some = new Map();
  while (some.size < ITEMS) {
    const p = randomOf(all);
    const key = looks(p);
    if (!some.has(key)) some.set(key, all.indexOf(p));
  }
  const items = [...some.values()];
  const tasks = [];
  while (tasks.length < 2 * GOAL - 1) {
    const k = Math.floor(Math.random() * ITEMS);
    if (!tasks.includes(k)) tasks.push(k);
  }
  // so lange bleibt die Karte jeweils zu
  const waits = tasks.map(() => Math.round(9 + Math.random() * 14) / 10);
  return { land: countryKey, items, tasks, waits };
}

// ---------- Ablauf ----------

function start() {
  s = {
    n: 0, // im wievielten Durchgang sind wir
    state: 'zu', // zu (Karte verdeckt), sucht, gefunden (wartet auf das andere Handy), punkt
    wait: battle.plan.waits[0] + 0.3,
    from: 0, // eigene Uhr, als die Karte aufging
    lock: 0,
    wrong: { k: -1, t: 9 },
    mine: 0, // eigene Zeit in Millisekunden, 0 = noch nicht gefunden
    news: {}, // Durchgang -> Zeit vom anderen Handy, Infinity = es war langsamer
    told: false,
    won: false,
    shown: 9, // Sekunden, seit entschieden ist
    points: [0, 0],
    move: 0, // so weit sind die Bänder gelaufen (Felder)
    over: false,
    sprites: null,
    soft: null,
  };
}

const task = () => battle.plan.tasks[Math.min(s.n, battle.plan.tasks.length - 1)];
const elapsed = () => Math.round((clock() - s.from) * 1000);

function update(dt) {
  s.move += SPEED[battle.rule] * dt;
  s.lock -= dt;
  s.wrong.t += dt;
  s.shown += dt;
  if (battle.phase !== 'spiel') return;
  s.wait -= dt;
  if (s.state === 'zu' && s.wait <= 0) {
    s.state = 'sucht';
    s.from = clock();
    s.lock = 0;
    arpeggio([988, 1319], 50, 0.06);
  } else if (s.state === 'sucht' || s.state === 'gefunden') judge();
  else if (s.state === 'punkt' && s.wait <= 0) next();
}

// Die kleinere Zeit gewinnt. Beide Handys kennen beide Zeiten und kommen zum gleichen Schluss
function judge() {
  const theirs = s.news[s.n];
  if (s.mine) {
    if (theirs) score(s.mine < theirs || (s.mine === theirs && isHost()));
  } else if (theirs && elapsed() > theirs) {
    send({ v: s.n }); // hab es nicht schneller gefunden
    score(false);
  }
}

function score(won) {
  s.won = won;
  s.state = 'punkt';
  s.wait = RESULT;
  s.shown = 0;
  s.points[won ? 0 : 1]++;
  s.over = Math.max(...s.points) >= GOAL;
  if (won) arpeggio([784, 988, 1319], 60, 0.06);
  else beep(260, 0.25, 'triangle', 0.08, 170);
}

function next() {
  if (s.over) {
    if (isHost()) decide(s.points[0] > s.points[1], { n: s.points[0] }, { n: s.points[1] });
    return;
  }
  s.n++;
  s.mine = 0;
  s.state = 'zu';
  s.wait = battle.plan.waits[s.n];
}

function receive({ g, v }) {
  if (g) s.news[g[0]] = Math.max(1, +g[1] || 1);
  else if (v >= 0) s.news[v] = Infinity;
}

function down(x, y) {
  if (battle.phase !== 'spiel' || s.state !== 'sucht' || s.lock > 0) return;
  const { size } = layout();
  let best = -1;
  let far = size * 0.68;
  eachItem((k, ix, iy) => {
    const d = Math.hypot(ix - x, iy - y);
    if (d < far) [best, far] = [k, d];
  });
  if (best < 0) return;
  if (best === task()) {
    s.mine = Math.max(1, elapsed());
    s.state = 'gefunden';
    send({ g: [s.n, s.mine] });
    burst(x, y, ['#ffd23f', '#ffffff', GREEN], 10);
    beep(880, 0.08, 'triangle', 0.08, 1320);
    judge();
  } else {
    s.wrong = { k: best, t: 0 };
    s.lock = LOCK;
    beep(170, 0.25, 'sawtooth', 0.06, 90);
    buzz(60);
  }
}

// ---------- Zeichnen ----------

// Handy hoch: Karte oben, vier Bänder. Quer: Karte links, drei Bänder. Beide zeigen dieselben Produkte
function layout() {
  const wide = isWide();
  const rows = wide ? 3 : 4;
  const per = ITEMS / rows;
  const card = wide
    ? { x: 8, y: TOP + 44, w: 158, h: H - TOP - 52 }
    : { x: W / 2 - Math.min(W - 24, 380) / 2, y: TOP + 42, w: Math.min(W - 24, 380), h: clamp(H * 0.17, 84, 130) };
  const x = wide ? card.x + card.w + 10 : 0;
  const y = wide ? card.y : card.y + card.h + 10;
  const w = W - x;
  const rowH = (H - y - 6) / rows;
  const cell = Math.max(w / (per - 1), Math.min(rowH * 0.86, w / 4.6));
  return { rows, per, card, x, y, w, rowH, cell, size: Math.min(cell * 0.96, rowH * 0.86) };
}

const dirOf = row => (row % 2 ? -1 : 1);

// see(k, x, y, row) für jedes Produkt, das gerade zu sehen ist
function eachItem(see) {
  const { per, x, y, w, rowH, cell } = layout();
  for (let k = 0; k < ITEMS; k++) {
    const row = Math.floor(k / per);
    const at = mod((k % per) + dirOf(row) * s.move * (1 + 0.12 * row), per) - 0.5;
    const ix = x + at * cell;
    if (ix > x - cell * 0.6 && ix < x + w + cell * 0.6) see(k, ix, y + (row + 0.5) * rowH, row);
  }
}

function newPicture(px) {
  const c = document.createElement('canvas').getContext('2d');
  c.canvas.width = c.canvas.height = px;
  return c;
}

// Alle Produkte einmal als Bild, das spart beim Zeichnen viel Zeit
function spriteOf(k) {
  const px = Math.round(Math.max(layout().size, 96) * dpr);
  if (s.sprites?.px !== px) s.sprites = { px };
  if (!s.sprites[k]) {
    const c = newPicture(px);
    c.translate(px / 2, px / 2);
    c.scale(px, px);
    const p = products()[battle.plan.items[k] % products().length];
    drawPack(c, p.f, p.c || '#ff8c1a', p);
    s.sprites[k] = c.canvas;
  }
  return s.sprites[k];
}

// Dasselbe Bild auf Weiss, n-mal halbiert und wieder vergrössert. So wird es weich, auch in Safari ohne Weichzeichner
function soften(img, n) {
  const full = 256;
  const edge = full * SOFT_EDGE;
  const c = newPicture(full);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, full, full);
  c.drawImage(img, edge, edge, full - 2 * edge, full - 2 * edge);
  let last = c.canvas;
  for (let k = 1; k < 2 * n + 1; k++) {
    const px = full >> (k <= n ? k : 2 * n - k);
    const next = newPicture(px);
    next.drawImage(last, 0, 0, px, px);
    last = next.canvas;
  }
  return last;
}

function softOf(k, n) {
  if (s.soft?.k !== k) s.soft = { k };
  return (s.soft[n] ||= soften(spriteOf(k), n));
}

// Bild des gesuchten Produkts, Mitte bei (x, y). Verschwommen wird es langsam scharf
function drawPicture(x, y, size) {
  const k = task();
  const u = battle.rule === 'blur' && s.state !== 'punkt' ? (clock() - s.from) / SHARP : 1;
  if (u >= 1) {
    ctx.drawImage(spriteOf(k), x - size / 2, y - size / 2, size, size);
    return;
  }
  const blur = BLUR * (1 - u);
  const n = Math.ceil(blur);
  const all = size / (1 - 2 * SOFT_EDGE);
  ctx.drawImage(softOf(k, n), x - all / 2, y - all / 2, all, all);
  // das nächstschärfere Bild kommt langsam darüber
  ctx.globalAlpha = n - blur;
  ctx.drawImage(softOf(k, n - 1), x - all / 2, y - all / 2, all, all);
  ctx.globalAlpha = 1;
}

const drawHall = newBackdrop();

function paintHall(c) {
  c.fillStyle = linearGradient(c, 0, 0, 0, H, [
    [0, '#ffd98a'],
    [1, '#ffb347'],
  ]);
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.16)';
  for (let x = -H; x < W; x += 64) {
    c.beginPath();
    c.moveTo(x, H);
    c.lineTo(x + H, 0);
    c.lineTo(x + H + 30, 0);
    c.lineTo(x + 30, H);
    c.fill();
  }
}

function drawBelts() {
  const { rows, x, y, w, rowH, cell } = layout();
  for (let r = 0; r < rows; r++) {
    const top = y + r * rowH + 3;
    const h = rowH - 6;
    ctx.fillStyle = 'rgba(90,50,0,.28)';
    ctx.fillRect(x, top + 4, w, h);
    ctx.fillStyle = '#c4ccd8';
    ctx.fillRect(x, top, w, h);
    ctx.fillStyle = linearGradient(ctx, 0, top + 6, 0, top + h - 6, [
      [0, '#23272f'],
      [0.15, '#3a404b'],
      [0.85, '#3a404b'],
      [1, '#22262d'],
    ]);
    ctx.fillRect(x, top + 6, w, h - 12);
    // Rillen, die mitlaufen
    const gap = cell / 4;
    const off = mod(dirOf(r) * s.move * (1 + 0.12 * r) * cell, gap);
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    for (let q = x - gap + off; q < x + w; q += gap) ctx.fillRect(q, top + 6, gap * 0.42, h - 12);
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.fillRect(x, top, w, 2);
  }
}

function drawItems() {
  const { size, x, y, w } = layout();
  const goal = task();
  const seeking = s.state === 'sucht' || s.state === 'gefunden';
  const hint = s.state === 'sucht' && clock() - s.from > HINT;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, H - y);
  ctx.clip();
  eachItem((k, ix, iy) => {
    const found = k === goal && (s.state === 'punkt' || s.state === 'gefunden');
    const wrong = k === s.wrong.k && s.wrong.t < 0.7;
    ctx.save();
    ctx.translate(ix, iy);
    if (found) {
      drawRays(
        ctx,
        0,
        0,
        size * 0.62,
        s.state === 'punkt' && !s.won ? 'rgba(230,57,70,.85)' : 'rgba(255,210,63,.9)',
        battle.t,
      );
      ctx.scale(1.12, 1.12);
    }
    if (wrong && !REDUCED_MOTION) ctx.translate(Math.sin(s.wrong.t * 50) * 5 * (1 - s.wrong.t), 0);
    if (hint && k === goal) ctx.rotate(Math.sin(battle.t * 14) * 0.14);
    if (seeking && s.lock > 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ellipse(ctx, 0, size * 0.4, size * 0.34, size * 0.07);
    ctx.fill();
    ctx.drawImage(spriteOf(k), -size / 2, -size / 2, size, size);
    ctx.restore();
    if (wrong) drawCross(ix, iy, size * 0.3);
  });
  ctx.restore();
}

function drawCross(x, y, r) {
  ctx.lineCap = 'round';
  for (const [col, w] of [
    ['#ffffff', 0.5],
    [RED, 0.3],
  ]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = r * w;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
  }
}

// Karte mit dem gesuchten Produkt
function drawCard() {
  const { card } = layout();
  const { x, y, w, h } = card;
  const wide = isWide();
  const closed = s.state === 'zu';
  const open = closed ? 0 : clamp((clock() - s.from) / 0.16, 0, 1);
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  if (!REDUCED_MOTION && !closed) ctx.scale(1, Math.max(0.05, open));
  ctx.fillStyle = 'rgba(90,50,0,.3)';
  roundRect(ctx, -w / 2, -h / 2 + 4, w, h, 18);
  ctx.fill();
  ctx.fillStyle = closed ? NAVY : '#ffffff';
  roundRect(ctx, -w / 2, -h / 2, w, h, 18);
  ctx.fill();
  ctx.clip(); // das verschwommene Bild ragt sonst über den Rand
  if (closed) {
    // kurz bevor sie aufgeht, zittert das Fragezeichen
    const nervous = s.wait < 0.6 && !REDUCED_MOTION ? Math.sin(battle.t * 45) * 0.08 : 0;
    ctx.rotate(nervous);
    drawTextOn(ctx, '?', wide ? 0 : -w * 0.32, 2, h * (wide ? 0.4 : 0.72), '#ffd23f');
    ctx.rotate(-nervous);
    if (wide) fitText('Achtung …', 0, h * 0.34, 20, w - 20, '#ffffff');
    else fitText(s.n ? 'Gleich kommt das nächste' : 'Augen auf die Bänder!', w * 0.12, 2, 21, w * 0.68, '#ffffff');
    ctx.restore();
    return;
  }
  const p = products()[battle.plan.items[task()] % products().length];
  const name = p.m?.[1] || p.n;
  if (wide) {
    drawPicture(0, -h * 0.02, Math.min(w * 0.82, h * 0.5));
    drawTag(0, -h / 2 + 22);
    wrapText(name, 0, h * 0.35, 19, w - 26, NAVY, 1.1);
  } else {
    const pic = h * 0.92;
    const mid = pic / 2 + 4;
    drawPicture(-w / 2 + pic / 2 + 10, 0, pic);
    drawTag(mid, -h * 0.22);
    fitText(name, mid, h * 0.18, 27, w - pic - 26, NAVY);
  }
  ctx.restore();
}

function drawTag(x, y) {
  const [txt, col] =
    s.state === 'sucht' && s.lock > 0
      ? ['FALSCH!', RED]
      : s.state === 'punkt'
        ? ['GEFUNDEN', GREEN]
        : ['GESUCHT', '#ff8c1a'];
  const w = 108;
  ctx.fillStyle = col;
  roundRect(ctx, x - w / 2, y - 13, w, 26, 13);
  ctx.fill();
  drawText(txt, x, y + 1, 16, '#ffffff');
}

// Wer war schneller, und wie viel?
function drawResult() {
  const theirs = s.news[s.n];
  const time = s.won ? s.mine : theirs;
  const txt = `${s.won ? 'Du warst' : `${battle.foe.n} war`} schneller: ${seconds(time / 1000)}`;
  const { y, rowH, x, w } = layout();
  ctx.save();
  if (x) ctx.translate(x + w / 2 - W / 2, 0);
  drawRibbon(txt, y + rowH * 0.5 + 4, s.won ? GREEN : RED, { size: 23, age: s.shown, turn: -0.02 });
  ctx.restore();
}

function draw() {
  drawHall('', paintHall);
  drawBelts();
  drawItems();
  drawPoints(s.points, GOAL, TOP + 21);
  drawCard();
  if (s.state === 'punkt') drawResult();
}

export const schnaeppli = {
  name: 'Schnäppli',
  goal: 'Wer findet das Produkt schneller?',
  how: ['Oben siehst du, was gesucht ist', 'Tipp es auf dem Band an', 'Falsch getippt? Kurze Pause'],
  rules: {
    blur: { n: 'Verschwommen', t: 'Das gesuchte Bild wird erst langsam scharf' },
    turbo: { n: 'Turbo-Band', t: 'Die Bänder laufen doppelt so schnell' },
  },
  icon(c) {
    c.fillStyle = '#3a404b';
    roundRect(c, -31, 6, 62, 17, 6);
    c.fill();
    c.fillStyle = '#c4ccd8';
    for (const x of [-21, -7, 7, 21]) circle(c, x, 14.5, 4);
    c.save();
    c.translate(-9, -8);
    c.scale(32, 32);
    drawPack(c, 'milch', '#3a86ff', {});
    c.restore();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(13, -11, 11, 0, 7);
    c.moveTo(21, -3);
    c.lineTo(28, 4);
    c.stroke();
    c.strokeStyle = NAVY;
    c.lineWidth = 4.5;
    c.stroke();
  },
  plan,
  start,
  update,
  draw,
  receive,
  down,
  waiting: () => s.state === 'gefunden' && elapsed() - s.mine > 1500,
  compare: () => 0,
  nothing: { n: 0 },
  describe: d => `${d.n} Produkte`,
  brief: d => d.n,
  track: () => 'aktion',
  musicLevel: () => clamp(3 + Math.floor((s.points[0] + s.points[1]) / 2), 3, 8),
};
