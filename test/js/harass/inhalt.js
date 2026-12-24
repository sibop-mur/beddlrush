// Was in einem Harass steckt. Er kostet nie echtes Geld, und doppelt bekommt man nichts
import { CHARS, profile, saveProfile, lockedChars, waitingChars, unlockChar } from '../fortschritt/profil.js';
import { addStamps } from '../fortschritt/maerkli.js';
import { MAX_SHIELDS, SHOP, owns } from '../fortschritt/shop.js';

// Stufen: Licht, Chance, Preisspanne im Shop und Rappen, falls es dort nichts Neues mehr gibt
export const LEVELS = [
  { n: 'Alltagsware', col: '#ffffff', odds: 0.5 },
  { n: 'Aktion', col: '#4da3ff', odds: 0.3, from: 1, to: 500, coins: 120 },
  { n: 'Feinkost', col: '#b36bff', odds: 0.13, from: 501, to: 1900, coins: 300 },
  { n: 'Rarität', col: '#ffc62e', odds: 0.07, from: 1901, to: Infinity, coins: 800 },
];
export const TOP = LEVELS.length - 1;
export const INNER_LEVEL = 2; // die Kiste in der Kiste ist mindestens so gut

const EVERYDAY = [
  { k: 'rappen', odds: 0.4 },
  { k: 'maerkli', odds: 0.25 },
  { k: 'schild', odds: 0.15 },
  { k: 'klein', odds: 0.1 },
  { k: 'nomol', odds: 0.07 },
  { k: 'kiste', odds: 0.03 },
];

const FIGURE_ODDS = 0.5; // so oft ist eine Rarität eine Figur
export const FIGURE_AFTER = 10; // spätestens so viele Harasse bis zur nächsten Figur
const ONLY_HERE = 3; // was es nur im Harass gibt, kommt so viel öfter dran als der Rest derselben Stufe

const coins = (level, n) => ({ type: 'rappen', level, n });

// Zufall nach Gewicht: w sagt, wie schwer jeder Eintrag zählt
function draw(list, w) {
  let r = Math.random() * list.reduce((sum, x) => sum + w(x), 0);
  return list.find(x => (r -= w(x)) < 0) ?? list[list.length - 1];
}

const drawLevel = from => LEVELS.indexOf(draw(LEVELS.slice(from), l => l.odds));

function pickItem(level) {
  const { from, to } = LEVELS[level];
  const fits = it => {
    if (it.p === -2) return it.h === level;
    // was es sonst nur in der Mystery-Box gibt, gehört zu den Raritäten
    return it.p < 0 ? level === TOP : it.p >= from && it.p <= to;
  };
  const items = Object.entries(SHOP).flatMap(([slot, list]) =>
    list.filter(it => !owns(slot, it) && fits(it)).map(it => ({ type: 'ware', level, slot, it })),
  );
  return items.length ? draw(items, g => (g.it.p === -2 ? ONLY_HERE : 1)) : null;
}

const pickFigure = () => ({
  type: 'figur',
  level: TOP,
  k: draw(lockedChars(), k => (CHARS[k].crate && !CHARS[k].rar ? ONLY_HERE : 1)),
});

function pickEveryday() {
  const few = () => coins(0, 20 + Math.floor(Math.random() * 41));
  switch (draw(EVERYDAY, x => x.odds).k) {
    case 'maerkli':
      return { type: 'maerkli', level: 0, n: 1 + Math.floor(Math.random() * 3) };
    case 'schild':
      return profile.startShield < MAX_SHIELDS ? { type: 'schild', level: 0 } : few();
    case 'klein':
      return pickItem(0) || few();
    case 'nomol':
      return { type: 'nomol', level: 0 };
    case 'kiste':
      return { type: 'kiste', level: 0, inner: pickGift(INNER_LEVEL) };
    default:
      return few();
  }
}

function pickGift(from = 0) {
  if (lockedChars().length && cratesToFigure() <= 1) return pickFigure();
  const level = drawLevel(from);
  if (!level) return pickEveryday();
  if (level === TOP && lockedChars().length && Math.random() < FIGURE_ODDS) return pickFigure();
  return pickItem(level) || coins(level, LEVELS[level].coins);
}

const isGolden = () => waitingChars().length > 0;
export const crateCount = () => profile.harass + waitingChars().length;
// so viele Harasse dauert es höchstens bis zur nächsten Figur, 0 = es sind schon alle da
export const cratesToFigure = () => (lockedChars().length ? Math.max(1, FIGURE_AFTER - profile.ohneFigur) : 0);

function credit(gift) {
  const { type, k, slot, it, n, inner } = gift;
  if (type === 'figur') unlockChar(k);
  else if (type === 'ware') profile.own = (profile.own || []).concat(`${slot}:${it.k}`);
  else if (type === 'maerkli') addStamps(n);
  else if (type === 'schild') profile.startShield++;
  else if (type === 'nomol') profile.harass++;
  else if (type === 'kiste') credit(inner);
  else profile.bonus = (profile.bonus || 0) + n;
}

let planned = null;
// nur zum Testen: Der nächste Harass enthält genau das
export function planGift(gift) {
  planned = gift;
}

// Nimmt einen Harass weg und schreibt den Inhalt sofort gut, die Animation zeigt ihn nur noch
export function takeCrate() {
  let gift;
  if (isGolden()) gift = { type: 'figur', level: TOP, k: waitingChars()[0], golden: true };
  else {
    if (profile.harass < 1) return null;
    profile.harass--;
    gift = planned || pickGift();
    planned = null;
    const figure = (gift.inner || gift).type === 'figur';
    profile.ohneFigur = figure ? 0 : profile.ohneFigur + 1;
  }
  credit(gift);
  saveProfile();
  return gift;
}

export function giftName({ type, k, it, n }) {
  switch (type) {
    case 'figur':
      return CHARS[k].n;
    case 'ware':
      return it.n;
    case 'maerkli':
      return `+${n} Märkli`;
    case 'schild':
      return 'Start-Schild';
    case 'nomol':
      return 'Nomol!';
    default:
      return `+${n} Rappen`;
  }
}
