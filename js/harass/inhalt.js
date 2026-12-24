// Was in einem Harass steckt. Er kostet nie echtes Geld, und doppelt bekommt man nichts
import { randomOf } from '../kern/helfer.js';
import { CHARS, profile, saveProfile, lockedChars, waitingChars, unlockChar } from '../fortschritt/profil.js';
import { SHOP, owns } from '../fortschritt/shop.js';

// Stufen: Licht, Chance, Preisspanne im Shop und Rappen, falls es dort nichts Neues mehr gibt
export const LEVELS = [
  { n: 'Alltagsware', col: '#ffffff', odds: 0.5 },
  { n: 'Aktion', col: '#4da3ff', odds: 0.3, from: 1, to: 500, coins: 120 },
  { n: 'Feinkost', col: '#b36bff', odds: 0.13, from: 501, to: 1900, coins: 300 },
  { n: 'Rarität', col: '#ffc62e', odds: 0.07, from: 1901, to: Infinity, coins: 800 },
];
export const TOP = LEVELS.length - 1;

const coins = (level, n) => ({ type: 'rappen', level, n });

function drawLevel() {
  let r = Math.random();
  const k = LEVELS.findIndex(l => (r -= l.odds) < 0);
  return k < 0 ? 0 : k;
}

function pickGift() {
  const level = drawLevel();
  if (!level) return coins(0, 20 + Math.floor(Math.random() * 41));
  const chars = lockedChars();
  if (level === TOP && chars.length && Math.random() < 0.5) return { type: 'figur', level, k: randomOf(chars) };
  const { from, to, coins: n } = LEVELS[level];
  const items = Object.entries(SHOP).flatMap(([slot, list]) =>
    list
      // was es nur in der Mystery-Box gibt (p < 0), gehört zu den Raritäten
      .filter(it => !owns(slot, it) && (it.p < 0 ? level === TOP : it.p >= from && it.p <= to))
      .map(it => ({ type: 'ware', level, slot, it })),
  );
  return items.length ? randomOf(items) : coins(level, n);
}

const isGolden = () => waitingChars().length > 0;
export const crateCount = () => profile.harass + waitingChars().length;

// Nimmt einen Harass weg und schreibt den Inhalt sofort gut, die Animation zeigt ihn nur noch
export function takeCrate() {
  const golden = isGolden();
  let gift;
  if (golden) gift = { type: 'figur', level: TOP, k: waitingChars()[0] };
  else {
    if (profile.harass < 1) return null;
    profile.harass--;
    gift = pickGift();
  }
  if (gift.type === 'figur') unlockChar(gift.k);
  else if (gift.type === 'ware') profile.own = (profile.own || []).concat(`${gift.slot}:${gift.it.k}`);
  else profile.bonus = (profile.bonus || 0) + gift.n;
  saveProfile();
  return { ...gift, golden };
}

export const giftName = g => (g.type === 'figur' ? CHARS[g.k].n : g.type === 'ware' ? g.it.n : `+${g.n} Rappen`);
