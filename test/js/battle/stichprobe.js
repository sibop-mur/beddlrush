// BeddlBattle: Stichprobe. Beide stehen an der Selbstbedienungskasse und «vergessen» vielleicht, etwas zu scannen.
// Danach sieht jede Person nur den Sack der anderen und wie viel die Kasse gezählt hat: durchwinken oder nachschauen?
// Was gepackt ist, kommt sofort beim anderen Handy an, gezeigt wird es erst, wenn beide entschieden haben.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp, pickSome } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy } from '../kern/effekte.js';
import { arpeggio, audio, beep, noiseHit } from '../ton/ton.js';
import { circle, ellipse, drawSignText, drawText, drawTextOn, linearGradient, roundRect } from '../zeichnen/formen.js';
import { drawItem } from '../zeichnen/artikel.js';
import {
  BLUE,
  GREEN,
  NAVY,
  RED,
  TOP,
  drawButton,
  drawFigure,
  drawPill,
  drawPoints,
  drawRibbon,
  drawShop,
  drawTimeBar,
  inside,
  isWide,
  nameOf,
} from './bild.js';
import { drawDrop, drawNote, drawSpeech, drawStar } from './requisiten.js';
import { asPoints, decide, isHost, send } from './runde.js';

const GOAL = { '': 5, gross: 8, hast: 5, sack: 5 };
const LOAD = { '': [3, 6], gross: [5, 8], hast: [3, 6], sack: [3, 6] }; // so viele Sachen hat man
const MOST = { '': 3, gross: 5, hast: 3, sack: 3 }; // so viele darf man höchstens vergessen
const PACK = { '': 10, gross: 13, hast: 5, sack: 10 }; // s zum Packen
const CHECK = { '': 9, gross: 9, hast: 4.5, sack: 9 }; // s zum Entscheiden
const ALARM = 2; // Punkte für die ehrliche Person, wenn jemand vergeblich nachschaut
const SHOW = 2.6; // s pro Sack beim Auflösen
const OPEN = 0.55; // s, dann ist er offen
const COUNT = 1.35; // s, dann gibt es Punkte
const DOUBLE = 4; // ab diesem Durchgang (von 0 an gezählt) gibt es doppelte Punkte
const RUNS = 10; // so viele Durchgänge höchstens

// So viel Platz braucht eine Sache im Sack
const BULK = {
  apfel: 1,
  banane: 1,
  joghurt: 1,
  schoggi: 1,
  kaese: 2,
  kaffee: 2,
  milch: 2,
  ruebli: 2,
  brot: 3,
  eier: 3,
  wasser: 3,
  wc: 3,
};

// Damit kann man die andere Person verunsichern, während sie noch überlegt: Knopf und Spruch
const LINES = [
  ['Ehrlich!', 'Alles bezahlt, ehrlich!'],
  ['Schau nach!', 'Schau doch nach!'],
  ['Beeil dich!', 'Meine Glace schmilzt!'],
];

let s = null;

// ---------- Ablauf ----------

function plan({ rule }) {
  const [few, many] = LOAD[rule];
  const load = () => pickSome(Object.keys(BULK), few + Math.floor(Math.random() * (many - few + 1)));
  return { bags: Array.from({ length: RUNS }, () => [load(), load()]) };
}

const newRun = nr => ({
  nr,
  state: 'packt', // packt, prueft, zeigt
  t: 0, // seit Beginn dieses Zustands
  left: PACK[battle.rule],
  masks: [0, 0], // was vergessen ging, je Person: ein Bit pro Sache
  packed: false,
  picks: [-1, -1], // 0 = durchwinken, 1 = nachschauen
  owner: 1, // wessen Sack gerade aufgeht: zuerst der andere
  counted: false,
  said: [null, null], // letzter Spruch: { k, t }
});

function start() {
  s = { points: [0, 0], news: { w: {}, c: {} }, ...newRun(0) };
}

const itemsOf = i => battle.plan.bags[s.nr][(i === 0) === isHost() ? 0 : 1];
const forgotten = (i, k) => (s.masks[i] >> k) & 1;
const missing = i => itemsOf(i).filter((_, k) => forgotten(i, k)).length;
const goal = () => GOAL[battle.rule];
// Sind beide immer ehrlich, ist nach dem letzten Durchgang trotzdem Schluss
const isOver = () => (Math.max(...s.points) >= goal() && s.points[0] !== s.points[1]) || s.nr >= RUNS - 1;

function set(state) {
  s.state = state;
  s.t = 0;
}

function update(dt) {
  s.t += dt;
  for (const said of s.said) if (said) said.t += dt;
  if (battle.phase !== 'spiel') return;
  if (s.state !== 'zeigt') {
    // überlegen darf man auch im schnelleren Finale gleich lang
    const before = Math.ceil(s.left);
    s.left -= dt / battle.speed;
    const free = s.state === 'packt' ? !s.packed : s.picks[0] < 0;
    if (free && s.left > 0 && s.left < 3 && Math.ceil(s.left) < before) beep(880, 0.06, 'square', 0.04);
  }
  if (s.state === 'packt') {
    if (s.left <= 0) pack();
    const theirs = s.news.w[s.nr];
    if (!s.packed || theirs === undefined) return;
    s.masks[1] = theirs;
    set('prueft');
    s.left = CHECK[battle.rule];
  } else if (s.state === 'prueft') {
    if (s.left <= 0) judge(0);
    const theirs = s.news.c[s.nr];
    if (s.picks[0] < 0 || theirs === undefined) return;
    s.picks[1] = theirs;
    set('zeigt');
    rustle();
  } else reveal();
}

function pack() {
  if (s.packed) return;
  s.packed = true;
  send({ w: [s.nr, s.masks[0]] });
  arpeggio([659, 880], 60, 0.06);
}

function judge(v) {
  if (s.picks[0] >= 0) return;
  s.picks[0] = v;
  send({ c: [s.nr, v] });
  beep(v ? 330 : 620, 0.12, v ? 'square' : 'triangle', 0.06);
}

function rustle() {
  if (audio) for (const q of [0, 0.09, 0.2]) noiseHit(audio.currentTime + q + 0.01, 3200, 0.07, 0.07, 'highpass');
}

// Was bringt der Sack von i? who = wer die Punkte bekommt
function outcome(i) {
  const n = missing(i);
  const checked = s.picks[1 - i] === 1;
  const times = s.nr >= DOUBLE ? 2 : 1;
  if (!n) return { who: i, n: checked ? ALARM * times : 0, checked };
  return { who: checked ? 1 - i : i, n: n * times, checked };
}

function reveal() {
  if (s.t >= COUNT && !s.counted) {
    s.counted = true;
    const { who, n } = outcome(s.owner);
    s.points[who] += n;
    if (!n) beep(520, 0.15, 'triangle', 0.06);
    else if (who) {
      beep(230, 0.35, 'sawtooth', 0.06, 110);
      buzz(90);
      shakeBy(0.25);
    } else arpeggio([784, 988, 1319], 65, 0.06);
    const { x, y } = seat();
    if (n) burst(x, y, ['#2fb36d', '#3a86ff', '#e0559a'], 6 + 4 * n, 'noetli');
  }
  if (s.t < SHOW) return;
  if (s.owner) {
    Object.assign(s, { owner: 0, counted: false, t: 0 });
    rustle();
  } else if (!isOver()) Object.assign(s, newRun(s.nr + 1));
  else if (isHost()) {
    const [a, b] = s.points;
    decide(a === b ? Math.random() < 0.5 : a > b, { n: a }, { n: b });
  }
}

function receive({ w, c, m }) {
  if (w) s.news.w[w[0]] = w[1] | 0;
  else if (c) s.news.c[c[0]] = c[1] ? 1 : 0;
  else if (LINES[m]) speak(1, m);
}

function speak(i, k) {
  s.said[i] = { k, t: 0 };
  beep(i ? 560 : 700, 0.08, 'triangle', 0.06, i ? 760 : 900);
}

// ---------- Tippen ----------

function down(x, y) {
  if (battle.phase !== 'spiel') return;
  const hit = list => list.findIndex(b => inside(b, x, y));
  if (s.state === 'packt' && !s.packed) {
    if (inside(readyButton(), x, y)) return pack();
    const k = hit(cards());
    if (k < 0) return;
    if (!forgotten(0, k) && missing(0) >= MOST[battle.rule]) {
      beep(200, 0.12, 'square', 0.05);
      return;
    }
    s.masks[0] ^= 1 << k;
    // gescannt piepst, vergessen raschelt nur
    if (!forgotten(0, k)) beep(1250, 0.09, 'square', 0.05);
    else if (audio) noiseHit(audio.currentTime + 0.005, 2600, 0.09, 0.08, 'highpass');
  } else if (s.state === 'prueft') {
    const k = hit(s.picks[0] < 0 ? choices() : lines());
    if (k < 0) return;
    if (s.picks[0] < 0) judge(k);
    else if (!s.said[0] || s.said[0].t > 0.8) {
      speak(0, k);
      send({ m: k });
    }
  }
}

// ---------- Aufteilung ----------

// Oben steht jemand an der Kasse, unten sind die Knöpfe. Quer liegen sie nebeneinander
function layout() {
  if (isWide()) {
    const gy = H - 44;
    return {
      gy,
      k: Math.min((gy - TOP) / 250, W / 720),
      x: W * 0.26,
      px: W * 0.52,
      py: TOP + 6,
      pw: W * 0.48 - 10,
      ph: H - TOP - 16,
    };
  }
  const ph = clamp(H * 0.35, 186, 270);
  const pw = Math.min(W - 20, 440);
  const gy = H - ph - 66;
  return { gy, k: Math.min(W / 390, (gy - TOP - 40) / 270), x: W / 2, px: (W - pw) / 2, py: H - ph - 10, pw, ph };
}

// Hier steht die Figur, in Pixeln
function seat() {
  const { x, gy, k } = layout();
  return { x: x - 60 * k, y: gy - 70 * k };
}

const grid = (n, cols, box, gap = 8) => {
  const rows = Math.ceil(n / cols);
  const [w, h] = [(box.w - gap * (cols - 1)) / cols, (box.h - gap * (rows - 1)) / rows];
  return Array.from({ length: n }, (_, k) => ({
    x: box.x + (k % cols) * (w + gap),
    y: box.y + Math.floor(k / cols) * (h + gap),
    w,
    h,
  }));
};

const READY = 50; // Höhe des Knopfs «Fertig»

function cards() {
  const { px, py, pw, ph } = layout();
  const n = itemsOf(0).length;
  return grid(n, n > 6 ? 4 : 3, { x: px, y: py, w: pw, h: ph - READY - 12 });
}

function readyButton() {
  const { px, py, pw, ph } = layout();
  const w = Math.min(pw, 240);
  return { x: px + (pw - w) / 2, y: py + ph - READY, w, h: READY - 6 };
}

function choices() {
  const { px, py, pw, ph } = layout();
  if (isWide()) return grid(2, 1, { x: px, y: py + 52, w: pw, h: ph - 66 }, 16);
  return grid(2, 2, { x: px, y: py + 34, w: pw, h: Math.min(72, ph - 90) }, 10);
}

function lines() {
  const { px, py, pw, ph } = layout();
  if (isWide()) return grid(3, 1, { x: px, y: py + 52, w: pw, h: ph - 66 }, 12);
  return grid(3, 3, { x: px, y: py + 38, w: pw, h: 52 });
}

// ---------- Zeichnen ----------

// Papiersack, (x, y) = Mitte unten. fill: 0 = fast leer, 1 = zum Platzen voll. Offen klappt der Rand auf
function drawSack(c, x, y, fill, { size = 1, open = 0, mark = '?' } = {}) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  const w = 74 + 30 * fill;
  const h = 74 + 46 * fill;
  const out = 7 * fill; // so stark wölbt er sich
  c.fillStyle = 'rgba(20,33,61,.2)';
  ellipse(c, 0, 2, w * 0.62, 9);
  c.fill();
  const teeth = 7;
  const edge = Array.from({ length: teeth + 1 }, (_, k) => {
    const u = k / teeth - 0.5;
    return [u * w * (1 + 0.22 * open), -h + (k % 2 ? 7 : 0) + 10 * open * Math.abs(u)];
  });
  c.fillStyle = '#9a6a35';
  ellipse(c, 0, -h + 5, w * 0.48, 7 + 5 * open);
  c.fill();
  c.fillStyle = linearGradient(c, -w / 2, 0, w / 2, 0, [
    [0, '#d9a566'],
    [0.5, '#e8bf87'],
    [1, '#c48d4d'],
  ]);
  c.beginPath();
  c.moveTo(-w * 0.45, 0);
  c.quadraticCurveTo(-w * 0.5 - out * 1.6, -h * 0.45, ...edge[0]);
  for (const p of edge.slice(1)) c.lineTo(...p);
  c.quadraticCurveTo(w * 0.5 + out * 1.6, -h * 0.45, w * 0.45, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = '#8f5f2a';
  c.lineWidth = 2.5;
  c.lineJoin = 'round';
  c.stroke();
  c.strokeStyle = 'rgba(120,76,30,.35)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-w * 0.26, -h + 14);
  c.lineTo(-w * 0.2, -8);
  c.moveTo(w * 0.28, -h + 16);
  c.lineTo(w * 0.22, -7);
  c.stroke();
  drawSignText(c, mark, 0, -h * 0.46, 40, w * 0.6, NAVY);
  c.restore();
}

// 0 = drei kleine Sachen, 1 = sechs grosse
function fillOf(i) {
  if (battle.rule === 'sack') return 0.75;
  const bulk = itemsOf(i).reduce((sum, type) => sum + BULK[type], 0);
  const most = battle.rule === 'gross' ? 20 : 15;
  return clamp((bulk - 3) / (most - 3), 0, 1);
}

// Selbstbedienungskasse, Ursprung = Boden darunter
function drawTerminal(n) {
  ctx.fillStyle = 'rgba(20,33,61,.2)';
  ellipse(ctx, 1, -2, 58, 10);
  ctx.fill();
  ctx.fillStyle = '#5b6475';
  roundRect(ctx, -13, -176, 26, 172, 6);
  ctx.fill();
  ctx.fillStyle = '#c9d2de';
  roundRect(ctx, -45, -68, 92, 62, 9);
  ctx.fill();
  ctx.fillStyle = '#ff8c1a';
  ctx.fillRect(-45, -36, 92, 12);
  ctx.fillStyle = '#2c313a';
  roundRect(ctx, -37, -62, 76, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#ff5b66';
  ctx.fillRect(-29, -56, 60, 3);
  ctx.fillStyle = NAVY;
  roundRect(ctx, -59, -262, 118, 98, 12);
  ctx.fill();
  ctx.fillStyle = '#eaf6ff';
  roundRect(ctx, -53, -256, 106, 86, 8);
  ctx.fill();
  drawSignText(ctx, 'Gescannt', 0, -238, 10, 90, '#5b6475');
  drawSignText(ctx, `${n} Artikel`, 0, -217, 15, 94, NAVY);
  ctx.fillStyle = GREEN;
  roundRect(ctx, -44, -201, 88, 22, 8);
  ctx.fill();
  drawSignText(ctx, 'Bezahlt', 0, -190, 10, 80, '#ffffff');
}

// Person i mit Sack und Kasse
function drawScene(i) {
  const view = layout();
  drawShop(view);
  const { x, gy, k } = view;
  const showing = s.state === 'zeigt';
  const { who, n } = outcome(i);
  const sad = showing && s.counted && n > 0 && who !== i;
  const u = showing ? clamp((s.t - 0.2) / (OPEN - 0.2), 0, 1) : 0;
  const shiver = showing && s.t < OPEN && !REDUCED_MOTION ? Math.sin(s.t * 60) * 0.05 : 0;
  const bob = REDUCED_MOTION ? 0 : Math.sin(battle.t * 2.4) * 2;
  ctx.save();
  ctx.translate(x, gy + 34 * k);
  ctx.scale(k, k);
  ctx.save();
  ctx.translate(126, 0);
  drawTerminal(itemsOf(i).length - missing(i));
  ctx.restore();
  drawFigure(i, -86, -92 + bob, 72, { sad, shadow: -8, turn: sad ? 0.08 : 0 });
  if (!showing) {
    // pfeift unschuldig vor sich hin und schwitzt dabei. Ob das etwas heisst?
    drawDrop(ctx, -22, -146 + bob, 8);
    drawDrop(ctx, -151, -134 + bob, 6);
    const up = REDUCED_MOTION ? 0 : (battle.t * 14) % 12;
    drawNote(ctx, -166, -170 - up, 24, -0.15);
    drawNote(ctx, -138, -204 - up, 18, 0.12);
  }
  ctx.save();
  ctx.translate(18, 0);
  ctx.rotate(shiver);
  drawSack(ctx, 0, 0, fillOf(i), { open: u, mark: u > 0.5 ? '' : '?' });
  ctx.restore();
  if (showing) drawContents(i);
  ctx.restore();
}

// Was wirklich im Sack war: Eines nach dem anderen hüpft heraus
function drawContents(i) {
  const items = itemsOf(i);
  const gap = Math.min(54, 330 / items.length);
  items.forEach((type, q) => {
    const u = clamp((s.t - OPEN - q * 0.07) / 0.3, 0, 1);
    if (u <= 0) return;
    const bad = forgotten(i, q);
    const [x1, y1] = [(q - (items.length - 1) / 2) * gap, -250 + (q % 2) * 16];
    const x = 18 + (x1 - 18) * u;
    const y = -110 + (y1 + 110) * u - Math.sin(u * Math.PI) * 34;
    const mark = clamp((s.t - 1.05) / 0.2, 0, 1);
    ctx.save();
    ctx.translate(x, y);
    if (bad && mark > 0) drawStar(ctx, 0, 0, 33 * mark, 12, '#e63946', 0.78, s.t);
    else {
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      circle(ctx, 0, 0, 25 * Math.min(1, u * 1.4));
    }
    ctx.scale(gap * 0.9, gap * 0.9);
    drawItem(ctx, type);
    ctx.restore();
    if (mark > 0) {
      drawTextOn(
        ctx,
        bad ? 'vergessen' : '✓',
        x,
        y + 34,
        bad ? 11 : 15,
        bad ? '#ffffff' : GREEN,
        bad ? RED : '#ffffff',
      );
    }
  });
}

// Das sagt die Person an der Kasse
function drawWords(i) {
  const { x, gy, k } = layout();
  const said = s.said[i];
  const fresh = said && said.t < 2.6;
  const txt = fresh ? LINES[said.k][1] : 'Habe alles gescannt!';
  const pop = fresh && !REDUCED_MOTION ? 1 + 0.18 * Math.max(0, 1 - said.t / 0.25) : 1;
  ctx.save();
  ctx.translate(x, gy + 34 * k);
  ctx.scale(k * pop, k * pop);
  drawSpeech(ctx, txt, -52, -306, 21, -72, -170);
  ctx.restore();
}

function drawCards() {
  const items = itemsOf(0);
  const done = s.packed;
  if (done) ctx.globalAlpha = 0.55;
  cards().forEach((b, k) => {
    const bad = forgotten(0, k);
    ctx.fillStyle = bad ? '#8d1420' : '#0f5a31';
    roundRect(ctx, b.x, b.y + 4, b.w, b.h, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, b.x, b.y, b.w, b.h, 14);
    ctx.fill();
    const strip = Math.min(22, b.h * 0.34);
    ctx.save();
    roundRect(ctx, b.x, b.y, b.w, b.h, 14);
    ctx.clip();
    ctx.fillStyle = bad ? RED : GREEN;
    ctx.fillRect(b.x, b.y + b.h - strip, b.w, strip);
    ctx.restore();
    const txt = bad ? 'vergessen' : 'gescannt';
    drawSignText(ctx, txt, b.x + b.w / 2, b.y + b.h - strip / 2, strip * 0.5, b.w - 10, '#ffffff');
    const size = Math.min(b.w * 0.8, (b.h - strip) * 1.18);
    ctx.save();
    ctx.translate(b.x + b.w / 2, b.y + (b.h - strip) / 2);
    ctx.scale(size, size);
    drawItem(ctx, items[k]);
    ctx.restore();
  });
  ctx.globalAlpha = 1;
  const b = readyButton();
  if (done) drawPill(`${nameOf(1)} packt noch …`, b.y + b.h / 2, { x: b.x + b.w / 2, size: 17 });
  else drawButton(b, 'Fertig gepackt', '#ff8c1a', '#a85200', { size: 21 });
}

// Zeitbalken und Text darüber
function drawAsk(txt, total) {
  const { px, py, pw } = layout();
  const x = px + pw / 2;
  const wide = isWide();
  const y = wide ? py + 18 : py + 8;
  drawPill(txt, y, { x, size: 17 });
  if (total) drawTimeBar(x, y + 22, Math.min(pw * 0.7, 260), s.left / total, { h: 6, bg: 'rgba(20,33,61,.3)' });
}

function drawChoices() {
  if (s.picks[0] < 0) {
    drawAsk(`Glaubst du ${nameOf(1)}?`, CHECK[battle.rule]);
    const [go, look] = choices();
    const size = Math.min(23, go.w / 7.2);
    drawButton(go, 'Durchwinken', GREEN, '#13683a', { size });
    drawButton(look, 'Stichprobe!', RED, '#8d1420', { size });
    return;
  }
  drawAsk(`${nameOf(1)} überlegt noch …`, 0);
  lines().forEach((b, k) =>
    drawButton(b, LINES[k][0], '#ffffff', '#8a93a5', { size: Math.min(18, b.w / 6), ink: NAVY }),
  );
}

// Auflösung: Was ist mit dem Sack von i?
function verdict(i) {
  const { who, n, checked } = outcome(i);
  const foe = nameOf(1);
  if (!n) return [i ? `${foe} hat alles bezahlt` : 'Durchgewunken', BLUE];
  const col = who ? RED : GREEN;
  if (!missing(i)) return [who ? `Falscher Alarm! +${n} für ${foe}` : `Falscher Alarm! +${n} für dich`, col];
  if (i) return [checked ? `Erwischt! +${n} für dich` : `Reingefallen! +${n} für ${foe}`, col];
  return [checked ? `Aufgeflogen! +${n} für ${foe}` : `Nichts gemerkt! +${n} für dich`, col];
}

function draw() {
  const { state } = s;
  const { px, py, pw, ph, x } = layout();
  const wide = isWide();
  // Beim Packen sieht man sich selbst: genau so, wie es gleich die andere Person sieht
  const who = state === 'packt' ? 0 : state === 'zeigt' ? s.owner : 1;
  drawScene(who);
  drawPoints(s.points, goal(), TOP + (wide ? 22 : 19), wide ? x : W / 2);
  if (state === 'packt') {
    if (!s.packed) {
      const n = missing(0);
      const hint = s.nr === DOUBLE ? 'Ab jetzt zählt alles doppelt!' : 'Antippen = nicht scannen';
      drawAskAbove(n ? `${n} vergessen: So sieht es ${nameOf(1)}` : hint);
    }
    drawCards();
  } else if (state === 'prueft') {
    drawWords(1);
    drawChoices();
  } else {
    const at = wide ? py + ph / 2 : py + ph * 0.42;
    const [txt, col] = verdict(s.owner);
    if (s.counted) drawResult(txt, col, at, { x: px + pw / 2, w: pw });
    else drawText(s.owner ? `Der Sack von ${nameOf(1)} …` : 'Und dein Sack …', px + pw / 2, at, 24, '#ffffff', NAVY);
  }
}

// Hinweis über den Karten, mit der restlichen Zeit
function drawAskAbove(txt) {
  const { px, py, pw } = layout();
  const wide = isWide();
  const x = wide ? layout().x : px + pw / 2;
  const y = wide ? H - 18 : py - 24;
  drawPill(txt, y, { x, size: wide ? 13 : 16 });
  if (!wide) {
    drawTimeBar(x, py - 6 - 1, Math.min(pw * 0.6, 220), s.left / PACK[battle.rule], { h: 4, bg: 'rgba(20,33,61,.3)' });
  }
}

function drawResult(txt, col, y, { x, w }) {
  if (!isWide()) {
    drawRibbon(txt, y, col, { size: 25, age: s.t - COUNT });
    return;
  }
  ctx.save();
  ctx.translate(x - W / 2, 0);
  drawRibbon(txt, y, col, { size: Math.min(25, w / 13), age: s.t - COUNT });
  ctx.restore();
}

export const stichprobe = {
  name: 'Stichprobe',
  goal: 'Wer blufft besser an der Kasse?',
  how: [
    'Tipp an, was du zu scannen «vergisst»: 1 Punkt pro Sache',
    'Dann der Sack der anderen Person: durchwinken oder nachschauen?',
    `Erwischt: Die Punkte gehören dir. Falscher Alarm: ${ALARM} für die andere Person`,
  ],
  rules: {
    gross: { n: 'Grosseinkauf', t: 'Volle Säcke, bis zu 5 Sachen vergessen, 8 Punkte gewinnen' },
    sack: { n: 'Riesensack', t: 'Alle Säcke sind gleich gross: Man sieht nicht, wie viel drin ist' },
    hast: { n: 'Schlange hinter dir', t: 'Nur 5 Sekunden zum Packen und zum Entscheiden' },
  },
  icon(c) {
    drawSack(c, 0, 27, 0.35, { size: 0.62 });
  },
  plan,
  start,
  update,
  draw,
  receive,
  down,
  waiting: () => s.state !== 'zeigt' && (s.state === 'packt' ? s.packed : s.picks[0] >= 0) && s.left < -1.5,
  peek: () => ({ s, itemsOf, cards, readyButton, choices, lines, BULK, MOST }),
  compare: () => 0,
  nothing: { n: 0 },
  describe: asPoints,
  brief: d => d.n,
  track: () => 'gang',
  musicLevel: () => clamp(2 + Math.floor((s.points[0] + s.points[1]) / 2), 2, 7),
};
