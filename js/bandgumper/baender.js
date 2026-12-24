// Bandgumper: Bänder erzeugen und bewegen
import { randomOf, mod, clamp } from '../kern/helfer.js';
import { band } from '../kern/zustand.js';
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

function makeBelt(i) {
  if (i >= genNext) {
    genNext = i + 1 + 5 + Math.floor(Math.random() * 6);
    genPrevSpecial = false;
    return { i, floor: true, sp: 0, off: 0, items: [], pk: [] };
  }
  const d = Math.min(1, i / 100);
  const minGap = 1.2 + (1 - d) * 1.3;
  genDir = -genDir;
  let kind = '';
  if (i >= 15 && Math.random() < Math.min(0.35, 0.12 + (i - 15) / 200) * (genPrevSpecial ? 0.2 : 1)) {
    const o = ['stop'];
    if (i >= 20) o.push('turbo');
    if (i >= 30) o.push('flip');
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

// nach einem Neuladen mitten in der Runde: an den vorhandenen Bändern weiterbauen
export function continueBelts() {
  const b = band.belts[band.belts.length - 1];
  genNext = b.i + 3;
  genDir = Math.sign(b.sp) || 1;
}

export function newBandState(char) {
  lucky = char === 'rueb';
  genNext = 0;
  genPrevSpecial = false;
  clearRecent();
  genDir = Math.random() < 0.5 ? 1 : -1;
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
    ram: char === 'baum', // räumt den ersten Artikel weg
    core: char === 'avo', // steht einmal wieder auf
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
    rec: false,
    recBase: 0,
  };
}

export const beltAt = i => {
  while (band.belts[band.belts.length - 1].i < i) band.belts.push(makeBelt(band.belts[band.belts.length - 1].i + 1));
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
