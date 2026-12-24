// Bandgumper: Bänder erzeugen und bewegen
import { randomOf, mod, clamp } from '../kern/helfer.js';
import { band, mode } from '../kern/zustand.js';
import { playsAs } from '../fortschritt/talente.js';
import { clearRecent, pickType } from '../zeichnen/artikel.js';

// so lange (s) darf man für eine Combo warten, ab so vielen Sprüngen zählt sie
const COMBO_TIME = 1;
const COMBO_MIN = 4;
export const comboMin = () => (playsAs('chil') ? 3 : COMBO_MIN);
export const beltGrip = () => (playsAs('gipf') ? 0.88 : 1); // so stark nimmt das Band die Figur mit
export const coinReach = () => (playsAs('fond') ? 1.1 : 0.5);
export const comboTime = () => (playsAs('zitr') ? 1.35 : COMBO_TIME);

// Masse in Bandhöhen: sichtbare Breite, Abstand der Bänder, Radius der Figur, Rand ausserhalb des Bildes, ganze Länge
export const BELT_W = 7;
export const PITCH = 1.7;
export const PLAYER_R = 0.34;
export const BELT_PAD = 3;
export const BELT_LEN = BELT_W + 2 * BELT_PAD;

// Sprungdauer (s), alle so viele Bänder kommt eine neue Ladenwelt
const JUMP_TIME = 0.3;
export const jumpTime = () => (playsAs('mand') ? 0.24 : JUMP_TIME);
export const ZONE_BELTS = 25;

// Dauer der Hilfen (s)
const BOOST_TIME = { lupe: 6, uhr: 5, magnet: 8 };
export const boostTime = t => BOOST_TIME[t] * (playsAs('brok') ? 1.4 : 1);
export const shieldHits = () => (playsAs('nuss') ? 2 : 1);

// Bänder erzeugen
let genNext = 0;
let genDir = 1;
let genPrevSpecial = false;
let lucky = false; // Rüebli findet mehr Power-ups

const floorBelt = i => ({ i, floor: true, sp: 0, off: 0, items: [], pk: [] });

function resetGenerator() {
  genNext = 0;
  genPrevSpecial = false;
  clearRecent();
  genDir = Math.random() < 0.5 ? 1 : -1;
}

// lv: so schwer wie im normalen Spiel das Band mit dieser Nummer
function makeBelt(i, lv = i) {
  if (i >= genNext) {
    genNext = i + 1 + 5 + Math.floor(Math.random() * 6);
    genPrevSpecial = false;
    return floorBelt(i);
  }
  const d = Math.min(1, lv / 100);
  const minGap = 1.2 + (1 - d) * 1.3;
  genDir = -genDir;
  let kind = '';
  if (lv >= 15 && Math.random() < Math.min(0.35, 0.12 + (lv - 15) / 200) * (genPrevSpecial ? 0.2 : 1)) {
    const o = ['stop'];
    if (lv >= 20) o.push('turbo');
    if (lv >= 30) o.push('flip');
    kind = randomOf(o);
  }
  genPrevSpecial = !!kind;
  let sp = (0.3 + 0.9 * d + Math.random() * 0.15) * genDir;
  if (kind === 'turbo') sp *= 1.55;
  const items = [];
  let pos = Math.random() * minGap;
  for (;;) {
    const div = Math.random() < 0.04;
    const n = Math.random() < 0.12 + 0.45 * d ? 2 : 1;
    const w = div ? 0.9 : n * 0.72;
    if (pos + w + minGap > BELT_LEN) break;
    items.push({ p: pos, w, div, k: Array.from({ length: n }, pickType) });
    pos += w + minGap + Math.random() * (3 * (1 - d) + 0.5);
  }
  // Münzen und Power-ups in die Lücken legen
  const pk = [];
  items.forEach((it, k) => {
    const nx = items[(k + 1) % items.length];
    const end = it.p + it.w;
    const gap = items.length > 1 ? mod(nx.p - end, BELT_LEN) : BELT_LEN - it.w;
    if (gap < 1.1 || pk.length >= 2) return;
    const r = Math.random();
    const at = mod(end + gap / 2, BELT_LEN);
    if (i >= 5 && r < (lucky ? 0.11 : 0.07)) pk.push({ p: at, t: randomOf(['lupe', 'uhr', 'magnet', 'schild']) });
    else if (r < 0.38) pk.push({ p: at, t: 'coin' });
  });
  return { i, sp, off: Math.random() * BELT_LEN, items, pk, kind, ph: Math.random() * 10 };
}

const widthOf = k => (k.length ? k.length * 0.72 : 0.9); // ohne Produkte ist es ein Warentrenner

// Rennen zu zweit: n Bänder im Voraus auslosen, kurz verpackt, damit sie ins andere Handy passen.
// kind 'turbo': alle Bänder schneller, 'flip': jedes zweite wechselt die Richtung (bei allen könnten zwei Bänder ewig gleich laufen)
export function planBelts(n, lv, kind) {
  resetGenerator();
  lucky = false;
  const short = v => Math.round(v * 100) / 100;
  return Array.from({ length: n }, (_, i) => {
    const b = makeBelt(i, i + lv);
    if (b.floor) return 0;
    if (kind) {
      b.sp *= (b.kind === 'turbo' ? 1 / 1.55 : 1) * 1.35;
      b.kind = kind === 'flip' && i % 2 ? '' : kind;
    }
    return [short(b.sp), short(b.off), short(b.ph), b.kind, b.items.map(it => [short(it.p), ...(it.div ? [] : it.k)])];
  });
}

// so gepackte Bänder wieder aufbauen
export const unpackBelts = list =>
  list.map((q, i) => {
    if (!q) return floorBelt(i);
    const [sp, off, ph, kind, items] = q;
    return {
      i,
      sp,
      off,
      ph,
      kind,
      pk: [],
      items: items.map(([p, ...k]) => ({ p, w: widthOf(k), div: !k.length, k: k.length ? k : ['wc'] })),
    };
  });

// nach einem Neuladen mitten in der Runde: an den vorhandenen Bändern weiterbauen
export function continueBelts() {
  const b = band.belts[band.belts.length - 1];
  genNext = b.i + 3;
  genDir = Math.sign(b.sp) || 1;
}

export function newBandState(char) {
  const special = mode === 'battle' ? '' : char; // zu zweit sind alle Figuren gleich gut
  lucky = special === 'rueb';
  resetGenerator();
  return {
    phase: 'menu',
    char: char || 'nuss',
    score: 0,
    pts: 0,
    coins: 0,
    combo: 0,
    comboT: 0,
    streak: 0,
    freeze: 0,
    lupe: 0,
    slow: 0,
    magnet: 0,
    shield: 0, // so oft rettet das Schild noch
    ram: special === 'baum', // räumt den ersten Artikel weg
    core: special === 'avo', // steht einmal wieder auf
    half: false, // danach gibt es halbe Punkte
    belts: [makeBelt(0)],
    p: { i: 0, x: BELT_W / 2, jt: -1 },
    cam: 0,
    t: 0,
    fx: [],
    deadT: 0,
    dead: '',
    zone: 0,
    themeF: 0,
    // Rennen zu zweit im BeddlBattle, siehe battle/bandrennen.js
    race: false,
    theme: 0, // Ladenwelt im Rennen
    extras: null, // zeichnet zusätzliche Sachen auf die Bänder
    rec: false,
    recBase: 0,
  };
}

export const beltAt = i => {
  while (band.belts[band.belts.length - 1].i < i) {
    const n = band.belts[band.belts.length - 1].i + 1;
    band.belts.push(band.race ? floorBelt(n) : makeBelt(n)); // hinter dem Ziel eines Rennens kommt nur noch Boden
  }
  return band.belts[i - band.belts[0].i];
};

// aktuelles Tempo eines Bandes (Spezial-Bänder, Sanduhr)
export function beltSpeed(b) {
  if (!b || !b.sp) return 0;
  let f = 1;
  const t = band.t + (b.ph || 0);
  if (b.kind === 'stop') f = clamp(Math.sin((t * Math.PI * 2) / 3.6) * 3 + 1.3, 0, 1);
  else if (b.kind === 'flip') f = clamp(Math.sin((t * Math.PI * 2) / 7) * 3, -1, 1);
  if (band.slow > 0) f *= Math.min(1, 0.5 + Math.max(0, 0.5 - band.slow));
  return b.sp * f;
}

// freie Landestellen eines Bandes (für die Lupe)
export function freeRanges(b) {
  const bl = b.items
    .filter(it => !it.div)
    .map(it => {
      const l = mod(it.p + b.off, BELT_LEN) - BELT_PAD;
      return [l - PLAYER_R * 0.8, l + it.w + PLAYER_R * 0.8];
    })
    .sort((a, c) => a[0] - c[0]);
  const out = [];
  let x = 0.15;
  for (const [a, c] of bl) {
    if (a > x) out.push([x, Math.min(a, BELT_W - 0.15)]);
    x = Math.max(x, c);
  }
  if (x < BELT_W - 0.15) out.push([x, BELT_W - 0.15]);
  return out.filter(r => r[1] - r[0] > 0.02);
}

export const BELT_KINDS = {
  stop: { n: 'Stop & Go', c: '#e0a800' },
  turbo: { n: 'Turbo', c: '#e63946' },
  flip: { n: 'Wechsel', c: '#8f50d9' },
};
