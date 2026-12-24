// Sortiment im Rappen-Shop
import { profile, wallet } from './profil.js';

// p = Preis in Rappen, 0 = gehört allen, -1 = nur aus der Mystery-Box, -2 = nur in der Kiste (h = Stufe dort). Guthaben = gesammelte minus ausgegebene Rappen.
export const SHOP = {
  hat: [
    { k: '', n: 'Kein Hut', p: 0 },
    { k: 'cap', n: 'Cap', p: 150 },
    { k: 'zipfel', n: 'Zipfelmütze', p: 200 },
    { k: 'krone', n: 'Krone', p: 400 },
    { k: 'cowboy', n: 'Cowboyhut', p: 600 },
    { k: 'zylinder', n: 'Zylinder', p: 1200 },
    { k: 'wcrolle', n: 'WC-Rolle 2020', p: 2020 },
    { k: 'heilig', n: 'Heiligenschein', p: 3500 },
    { k: 'party', n: 'Partyhut', p: -1 },
    { k: 'koch', n: 'Kochmütze', p: -1 },
    { k: 'harass', n: 'Kisten-Hut', p: -2, h: 1 },
    { k: 'caquelon', n: 'Caquelon', p: -2, h: 2 },
  ],
  wear: [
    { k: '', n: 'Nichts', p: 0 },
    { k: 'schal', n: 'Fan-Schal', p: 150 },
    { k: 'fliege', n: 'Fliege', p: 200 },
    { k: 'schuerze', n: 'Kassenschürze', p: 350 },
    { k: 'hawaii', n: 'Hawaiihemd', p: 500 },
    { k: 'trainer', n: 'Trainerjacke', p: 800 },
    { k: 'umhang', n: 'Heldenumhang', p: 1500 },
    { k: 'smoking', n: 'Smoking', p: 2500 },
    { k: 'pelz', n: 'Kunstpelz', p: 4500 },
    { k: 'edelweiss', n: 'Edelweisshemd', p: -2, h: 2 },
  ],
  face: [
    { k: '', n: 'Natürlich', p: 0 },
    { k: 'clown', n: 'Clownnase', p: 120 },
    { k: 'kaugummi', n: 'Kaugummi', p: 150 },
    { k: 'nuggi', n: 'Nuggi', p: 180 },
    { k: 'schnauz', n: 'Schnauz', p: 250 },
    { k: 'gurke', n: 'Gurkenmaske', p: 300 },
    { k: 'herz', n: 'Herzlibrille', p: 400 },
    { k: 'klappe', n: 'Augenklappe', p: 500 },
    { k: 'cervelat', n: 'Cervelat im Mund', p: 650 },
    { k: 'pixel', n: 'Pixelbrille', p: 700 },
    { k: 'bart', n: 'Langer Bart', p: 900 },
    { k: 'sonne', n: 'Sonnenbrille', p: 1000 },
    { k: 'chlaus', n: 'Samichlaus-Bart', p: 1200 },
    { k: 'taucher', n: 'Taucherbrille', p: 1500 },
    { k: 'monokel', n: 'Monokel', p: 1800 },
    { k: 'laser', n: 'Laseraugen', p: -2, h: 3 },
  ],
  gem: [
    { k: '', n: 'Kein Schmuck', p: 0 },
    { k: 'ohrring', n: 'Ohrringe', p: 600 },
    { k: 'kette', n: 'Goldkette', p: 1500 },
    { k: 'goldzahn', n: 'Goldzähne', p: 2200 },
    { k: 'uhr', n: 'Wanduhr am Kettli', p: 3000 },
    { k: 'filet', n: 'Rindsfilet am Kettli', p: 4900 },
    { k: 'brillant', n: 'Brillantzähne', p: 7500 },
    { k: 'glogge', n: 'Chueglogge', p: -2, h: 1 },
  ],
  skin: [
    { k: '', n: 'Natur', p: 0 },
    { k: 'schoggi', n: 'Schoggiguss', p: 900 },
    { k: 'frost', n: 'Tiefgekühlt', p: 1300 },
    { k: 'zebra', n: 'Zebra', p: 2000 },
    { k: 'galaxie', n: 'Galaxie', p: 5000 },
    { k: 'gold', n: 'Pures Gold', p: 9999 },
    { k: 'regenbogen', n: 'Regenbogen', p: -2, h: 3 },
  ],
  cart: [
    { k: 'orange', n: 'Orange', p: 0, c: ['#ffa53a', '#e8730a', '#ff8c1a'] },
    { k: 'blau', n: 'Blau', p: 80, c: ['#6cb4ff', '#1f6fd1', '#3a86ff'] },
    { k: 'gruen', n: 'Grün', p: 80, c: ['#74d982', '#2e9b4a', '#3fb35a'] },
    { k: 'pink', n: 'Pink', p: 120, c: ['#ff9acb', '#e0448f', '#f06aa8'] },
    { k: 'schwarz', n: 'Schwarz', p: 150, c: ['#5b6473', '#1f2937', '#3b4451'] },
    { k: 'gold', n: 'Gold', p: 300, c: ['#ffe58a', '#d4a017', '#f2c230'] },
    { k: 'rose', n: 'Roségold', p: 900, c: ['#ffd9cf', '#c9776a', '#eba698'] },
    { k: 'diamant', n: 'Diamant', p: 2800, c: ['#f2fdff', '#7cc7e6', '#b9ecff'] },
  ],
  // Kleinigkeiten aus der Alltagsware
  spur: [
    { k: '', n: 'Normal', p: 0 },
    { k: 'herz', n: 'Herzli', p: -2, h: 0 },
    { k: 'stern', n: 'Sternli', p: -2, h: 0 },
    { k: 'bluemli', n: 'Blüemli', p: -2, h: 0 },
    { k: 'blitz', n: 'Blitzli', p: -2, h: 0 },
    { k: 'noetli', n: 'Nötli', p: -2, h: 0 },
  ],
  stick: [
    { k: '', n: 'BR', p: 0 },
    { k: 'smile', n: 'Smiley', p: -2, h: 0 },
    { k: 'flamme', n: 'Flamme', p: -2, h: 0 },
    { k: 'edelweiss', n: 'Edelweiss', p: -2, h: 0 },
    { k: 'chue', n: 'Chue', p: -2, h: 0 },
    { k: 'prozent', n: '50%-Chläber', p: -2, h: 0 },
  ],
};

export const START_SHIELD_PRICE = 30;
export const MAX_SHIELDS = 5;
export const CHANCE_PRICE = 50;

// 9999 -> 9'999
export const rappen = n => String(n).replace(/\B(?=(\d{3})+$)/g, "'");

export const owns = (slot, it) => it.p === 0 || (profile.own || []).includes(slot + ':' + it.k);

// was eine Figur anhat
const LOOK = ['hat', 'wear', 'face', 'gem', 'skin'];
export const myLook = () => Object.fromEntries(LOOK.map(slot => [slot, profile[slot] || '']));
// Outfit vom anderen Handy: nur, was es im Shop wirklich gibt
export const cleanLook = l =>
  Object.fromEntries(LOOK.map(slot => [slot, SHOP[slot].find(x => x.k === l?.[slot])?.k || '']));

// nächstes Ziel im Shop für die Fortschrittsanzeige nach der Runde
export function shopGoal() {
  const items = Object.entries(SHOP)
    .flatMap(([slot, list]) => list.filter(x => x.p > 0 && !owns(slot, x)))
    .sort((a, b) => a.p - b.p);
  if (!items.length) return null;
  const w = wallet();
  const best = items.filter(x => x.p <= w).pop();
  return best
    ? `Im Shop kannst du dir jetzt etwas leisten: ${best.n} (${rappen(best.p)} Rp)!`
    : `Noch ${items[0].p - w} Rp bis: ${items[0].n}`;
}

export const cartColors = () => (SHOP.cart.find(x => x.k === profile.cart) || SHOP.cart[0]).c;
