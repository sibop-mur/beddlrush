// BeddlBattle: Bandgumper zu zweit. Beide haben dieselben Bänder, zuerst auf Band 25 gewinnt.
import { clamp, mod, randomOf } from '../kern/helfer.js';
import { band, battle, setBand } from '../kern/zustand.js';
import { ctx, H, U, W } from '../kern/leinwand.js';
import { arpeggio } from '../ton/ton.js';
import { drawText } from '../zeichnen/formen.js';
import { drawItem } from '../zeichnen/artikel.js';
import {
  BELT_LEN,
  BELT_PAD,
  BELT_W,
  PLAYER_R,
  beltAt,
  beltSpeed,
  jumpTime,
  newBandState,
  planBelts,
  unpackBelts,
} from '../bandgumper/baender.js';
import { beltY } from '../bandgumper/bild.js';
import { bandGame } from '../bandgumper/spiel.js';
import { TOP, charOf, drawFigure, drawNameTag, drawPill, drawRaceBar, newsY } from './bild.js';
import { drawDark, drawSplats, resetNasty, sendNasty, takeNasty, updateNasty, wipe } from './gemein.js';
import { drawBag } from './requisiten.js';
import { clock, compareRace, quick, report, reported, round2, seconds } from './runde.js';

const GOAL = 25;
const LEVEL = 12; // die Bänder sind so schwer wie im normalen Spiel so viele Bänder weiter
const MAX_TIME = 60; // s, danach gewinnt, wer weiter ist
const TELL_EVERY = 0.5; // s zwischen zwei Meldungen, wo man gerade ist
const VIEW = 5; // so viele Bänder voraus sieht man
const BAG_BELTS = [3, 6, 9, 12, 15, 18, 21]; // hier liegen Säckli, jedes zweite nur für die Person, die hinten liegt

let foe = null; // { i, x, jt, dead, deadT }
let bags = [];
let tellT = 0;
let told = 0;
let limit = 0; // Zeit, mit der das Gegenüber im Ziel war

// Lücken zwischen den Artikeln eines Bandes: { at: Anfang, len: Länge }
const gapsOf = b =>
  b.items.map((it, k) => {
    const next = b.items[(k + 1) % b.items.length];
    return { at: it.p + it.w, len: b.items.length > 1 ? mod(next.p - it.p - it.w, BELT_LEN) : BELT_LEN - it.w };
  });
// Stelle auf dem Band -> Stelle im Bild, in Bandhöhen
const seenAt = (p, b) => mod(p + b.off, BELT_LEN) - BELT_PAD;

// ---------- Auslosen (Gastgeber) ----------

function plan({ rule }) {
  const belts = planBelts(GOAL, LEVEL, { turbo: 'turbo', wechsel: 'flip' }[rule] || '');
  const kinds = ['joghurt', 'karton', 'licht'];
  const first = Math.floor(Math.random() * 3);
  const list = unpackBelts(belts);
  const spots = BAG_BELTS.map((n, k) => {
    const i = list[n].floor ? n + 1 : n;
    const gap = gapsOf(list[i]).sort((a, b) => b.len - a.len)[0];
    return gap ? [i, round2(gap.at + gap.len / 2), kinds[(first + k) % 3], k % 2] : null;
  });
  return { belts, bags: spots.filter(Boolean), theme: randomOf([0, 0, 1, 2, 3]) };
}

// ---------- Rennen ----------

function start({ belts, bags: spots, theme }) {
  setBand(newBandState(charOf(0)));
  Object.assign(band, {
    race: true,
    theme,
    themeF: theme,
    belts: unpackBelts(belts),
    extras: drawExtras,
    phase: 'ready',
  });
  foe = { i: 0, x: BELT_W / 2, jt: -1, dead: false, deadT: 0 };
  bags = spots.map(([i, p, k, behind]) => ({ i, p, k, behind, seen: false, gone: false }));
  tellT = limit = told = 0;
  resetNasty();
}

function go() {
  band.phase = 'play';
}

function finish(time) {
  band.phase = 'over';
  tellFoe(true);
  report({ time, n: Math.min(GOAL, band.p.i) });
}

function update(dt) {
  const before = band.p.i;
  bandGame.update(dt);
  updateNasty(dt);
  updateFoe(dt);
  if (battle.phase !== 'spiel' || reported()) return;
  if (band.phase === 'play' && band.p.i > before) collectBags();
  tellFoe(false, dt);
  if (band.phase === 'play' && band.p.i >= GOAL) {
    arpeggio([784, 988, 1175, 1568], 80, 0.06);
    finish(clock());
  } else if ((limit && clock() >= limit) || clock() > MAX_TIME) finish(0);
}

function collectBags() {
  for (const b of bags) {
    if (b.gone || b.i !== band.p.i || Math.abs(seenAt(b.p, beltAt(b.i)) - band.p.x) > 0.8) continue;
    b.gone = true;
    sendNasty(b.k);
  }
}

// Karton in eine grosse Lücke auf einem der nächsten Bänder, möglichst nahe bei der Figur
function dropBox() {
  for (const i of [band.p.i + 2, band.p.i + 3, band.p.i + 4]) {
    if (i >= GOAL) return;
    const b = beltAt(i);
    const mid = g => seenAt(g.at + g.len / 2, b);
    const gaps = gapsOf(b).filter(g => g.len >= 2.4);
    if (!gaps.length) continue;
    const { at, len } = gaps.sort((q, r) => Math.abs(mid(q) - band.p.x) - Math.abs(mid(r) - band.p.x))[0];
    const box = { p: mod(at + len / 2 - 0.36, BELT_LEN), w: 0.72, div: false, k: ['karton'] };
    b.items = [...b.items, box].sort((q, r) => q.p - r.p);
    return;
  }
}

// ---------- Die andere Figur ----------

const doing = () => (band.phase === 'dead' ? 2 : band.p.jt >= 0 ? 1 : 0); // 0 steht, 1 springt ab, 2 hat es erwischt

function tellFoe(now, dt = 0) {
  tellT -= dt;
  const what = doing();
  if (!now && tellT > 0 && (what === told || (!what && told === 1))) {
    told = what;
    return;
  }
  tellT = TELL_EVERY;
  told = what;
  // mitten im Sprung genügt die erste Meldung
  if (what === 1 && band.p.jt > 0.4) return;
  quick({ o: [band.p.i, round2(band.p.x), what] });
}

function receive({ o, g }) {
  if (g) takeNasty(g, dropBox);
  if (!o) return;
  const [i, x, what] = o.map(Number);
  Object.assign(foe, { i, x, jt: what === 1 ? 0 : -1 });
  if (what === 2 && !foe.dead) foe.deadT = 0;
  foe.dead = what === 2;
}

function updateFoe(dt) {
  foe.deadT += dt;
  if (foe.jt >= 0) {
    foe.jt += dt / jumpTime();
    if (foe.jt >= 1) {
      foe.i++;
      foe.jt = -1;
    }
  } else if (!foe.dead) foe.x = clamp(foe.x + beltSpeed(beltAt(foe.i)) * dt, 0, BELT_W);
}

function drawFoe() {
  const up = clamp(foe.jt, 0, 1);
  const x = clamp(foe.x, 0.3, BELT_W - 0.3) * U;
  const y = beltY(foe.i) + (beltY(foe.i + 1) - beltY(foe.i)) * up - Math.sin(Math.PI * up) * U * 0.35;
  const more = foe.i - band.p.i;
  if (y < TOP + 36 && more > 0) drawPill(`▲ ${battle.foe.n} +${more}`, TOP + 56, { size: 14 });
  else if (y > H + 10 && more < 0) drawPill(`▼ ${battle.foe.n} ${-more} zurück`, H - 26, { size: 14 });
  else {
    const t = foe.dead ? Math.min(1, foe.deadT) : 0;
    ctx.globalAlpha = 0.85;
    drawFigure(1, x, y - Math.sin(Math.PI * t) * U * 0.5, PLAYER_R * U * (1 + 0.45 * Math.sin(Math.PI * up)), {
      turn: t * 6,
      sad: foe.dead,
      shadow: y + U * 0.3,
    });
    ctx.globalAlpha = 1;
    drawNameTag(ctx, battle.foe.n, x, y - U * 0.72, 12);
  }
}

// ---------- Zeichnen ----------

// Ziel: kariertes Band über die ganze Breite
function drawGoal() {
  const y = beltY(GOAL);
  if (y < -2 * U || y > H + 2 * U) return;
  const q = W / 14;
  for (let k = 0; k < 14; k++) {
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = (k + j) % 2 ? '#14213d' : '#ffffff';
      ctx.fillRect(k * q, y - U * 0.5 + (j * U) / 3, q + 1, U / 3 + 1);
    }
  }
  ctx.fillStyle = '#ff8c1a';
  ctx.fillRect(0, y - U * 0.62, W, U * 0.12);
  ctx.fillRect(0, y + U * 0.5, W, U * 0.12);
  drawText(`Band ${GOAL}`, W / 2, y - U * 0.98, U * 0.5, '#ff8c1a', '#ffffff');
}

function drawBags() {
  for (const b of bags) {
    if (b.gone) continue;
    if (!b.seen && b.i <= band.p.i + VIEW) {
      b.seen = true;
      if (b.behind && foe.i <= band.p.i) b.gone = true;
    }
    if (!b.seen || b.gone) continue;
    const x = seenAt(b.p, beltAt(b.i));
    if (x < -0.6 || x > BELT_W + 0.6) continue;
    ctx.save();
    ctx.translate(x * U, beltY(b.i) - U * 0.06);
    ctx.scale(U * 0.78, U * 0.78);
    drawBag(ctx, band.t + b.i);
    ctx.restore();
  }
}

function drawExtras() {
  drawGoal();
  drawBags();
  drawFoe();
}

function draw() {
  bandGame.draw();
  drawDark(band.p.x * U, beltY(band.p.i), U * 3);
  drawSplats(newsY(0.28));
  drawRaceBar(band.p.i / GOAL, foe.i / GOAL, `Band ${GOAL}`);
}

export const bandrennen = {
  name: 'Bandgumper',
  goal: 'Wer ist zuerst auf Band 25?',
  how: [
    'Tippen: aufs nächste Band springen',
    'Ein Fehler wirft dich 3 Bänder zurück',
    'Säckli holen und den anderen ärgern',
  ],
  rules: {
    turbo: { n: 'Turbo-Bänder', t: 'Alle Bänder laufen schneller' },
    wechsel: { n: 'Hin und her', t: 'Jedes zweite Band wechselt ständig die Richtung' },
  },
  icon(c) {
    c.fillStyle = '#c3cad6';
    c.fillRect(-32, -4, 64, 24);
    c.fillStyle = '#2a2d34';
    c.fillRect(-32, -1, 64, 18);
    c.save();
    c.scale(52, 52);
    drawItem(c, 'banane');
    c.restore();
  },
  ownFx: true,
  plan,
  start,
  go,
  update,
  draw,
  receive,
  foeDone: d => (limit = d.time),
  over: () => (band.phase = 'over'),
  tap: () => bandGame.tap(),
  key: e => bandGame.key(e),
  move: (x, y) => wipe(x, y),
  peek: () => ({ bags }),
  compare: compareRace,
  nothing: { time: 0, n: 0 },
  describe: d => (d.time ? seconds(d.time) : `Band ${d.n}`),
  track: () => 'gang',
  musicLevel: () => 5,
};
