// Geheimes Spiel: Produkte, Stufen und die Wahl des nächsten Paars
import { randomOf } from '../kern/helfer.js';
import { duel } from '../kern/zustand.js';

// Zwei Produkte, nur eines mit Preis: Tipp auf das teurere. Je mehr richtige Antworten, desto näher liegen die Preise.
export const products = (Array.isArray(window.BEDDL_PRODUKTE) ? window.BEDDL_PRODUKTE : [])
  .filter(p => p && p.n && +p.p > 0)
  .map(p => ({ ...p, p: +p.p, g: p.g || '' }));

// Sorte -> Abteilung
const DEPARTMENTS = {
  kaffee: 'fr',
  kakao: 'fr',
  muesli: 'fr',
  aufstrich: 'fr',
  schoggi: 'su',
  guetzli: 'su',
  suess: 'su',
  chips: 'su',
  soft: 'ge',
  wasser: 'ge',
  saft: 'ge',
  milch: 'ku',
  kaese: 'ku',
  pasta: 'vo',
  sauce: 'vo',
  backen: 'vo',
  tkpizza: 'tk',
  glace: 'tk',
  tk: 'tk',
  wasch: 'ha',
  putz: 'ha',
  papier: 'ha',
  zahn: 'pf',
  pflege: 'pf',
  tier: 'ti',
};

const departmentOf = p => DEPARTMENTS[p.s] || p.s;

// Stufen: ab n richtigen Antworten; Preisverhältnis teuer zu günstig zwischen lo und hi; welche Produkte; Sekunden pro Frage
export const LEVELS = [
  { n: 0, lo: 2, hi: 99, cat: 'diff', t: 10, ban: '' },
  { n: 5, lo: 1.5, hi: 2, cat: 'any', t: 9, ban: 'Stufe 2: Näher dran!' },
  { n: 12, lo: 1.25, hi: 1.5, cat: 'abt', t: 8, ban: 'Stufe 3: Gleiche Abteilung!' },
  { n: 20, lo: 1.12, hi: 1.25, cat: 'sorte', t: 7, ban: 'Stufe 4: Es wird knapp!' },
  { n: 30, lo: 1.05, hi: 1.12, cat: 'sorte', t: 6, ban: 'Stufe 5: Profi-Einkauf!' },
];

export const levelAt = n => {
  let k = 0;
  LEVELS.forEach((s, i) => {
    if (n >= s.n) k = i;
  });
  return k;
};

// neues Produkt zum bekannten Produkt A: passend zur Stufe, zufällig teurer oder günstiger; wenn nichts passt, wird gelockert
export function pickRival(A) {
  const s = LEVELS[levelAt(duel.n)];
  const pool = products.filter(p => p !== A && !duel.used.has(p));
  const ratio = p => Math.max(p.p, A.p) / Math.min(p.p, A.p);
  const cats = {
    diff: p => departmentOf(p) !== departmentOf(A),
    any: () => true,
    abt: p => departmentOf(p) === departmentOf(A),
    sorte: p => p.s === A.s,
  };
  const relax = { sorte: ['sorte', 'abt', 'any'], abt: ['abt', 'any'], diff: ['diff', 'any'], any: ['any'] }[s.cat];
  const wins = [
    [s.lo, s.hi],
    [1 + (s.lo - 1) * 0.75, 1 + (s.hi - 1) * 1.35],
    [1.05, 99],
  ];
  const up = Math.random() < 0.5;
  // Reihenfolge: zuerst die passende Sorte/Abteilung (auch mit etwas lockererem Preisabstand), erst dann beliebige Produkte
  const order = [];
  for (const w of [0, 1]) for (const cat of relax) if (cat !== 'any' || s.cat === 'any') order.push([w, cat]);
  order.push([0, 'any'], [1, 'any'], [2, 'any']);
  for (const [w, cat] of order) {
    const [lo, hi] = wins[w];
    const c = pool.filter(p => {
      const r = ratio(p);
      return r >= lo && r <= hi && Math.abs(p.p - A.p) >= 0.2 && cats[cat](p);
    });
    if (!c.length) continue;
    const dir = c.filter(p => p.p > A.p === up);
    return randomOf(dir.length ? dir : c);
  }
  return null;
}
