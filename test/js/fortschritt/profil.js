// Dauerhafter Fortschritt auf diesem Gerät: Rekorde, Rappen, Figuren
import { loadJSON, storeJSON } from '../kern/speicher.js';
import { localTops } from '../rangliste/geraet.js';

// Figuren und Freischalten
export const CHARS = {
  nuss: { n: 'Erdnüssli' },
  mand: { n: 'Mandarinli' },
  baum: { n: 'Baumnüssli', req: '500 Punkte im Bandgumper', test: s => s.bestPts >= 500 },
  zitr: { n: 'Zitröneli', req: 'Band 50 erreichen', test: s => s.bestBand >= 50 },
  rueb: { n: 'Rüebli', req: '150 Rappen sammeln', test: s => s.coins >= 150 },
  // diese gibt es nur in ihrem eigenen Spiel
  chri: { n: 'Chriesi', req: 'Combo 12 im Bandgumper', test: s => s.bestCombo >= 12 },
  brok: { n: 'Brokkoli', req: '100 Rappen in einer Wägelirase-Runde', test: s => s.bestRunCoins >= 100 },
  avo: { n: 'Avocädeli', req: '15 richtige Antworten im Priis-Duell', test: s => s.bestDuel >= 15 },
  zett: { n: 'Kassezetteli', req: 'Serie 10 im Priis-Duell', test: s => s.bestDuelSerie >= 10 },
};

export const profile = {
  bestPts: 0,
  bestBand: 0,
  coins: 0,
  bestCombo: 0,
  bestRunCoins: 0,
  spent: 0,
  own: ['cart:orange', 'hat:'],
  cart: 'orange',
  hat: '',
  wear: '',
  face: '',
  gem: '',
  skin: '',
  startShield: 0,
  bonus: 0,
  bestWDist: 0,
  bestDuel: 0,
  bestDuelSerie: 0,
  bestKampf: 0,
};

Object.assign(profile, loadJSON('beddlrush-stats', {}));

localTops.band.list.forEach(e => {
  profile.bestPts = Math.max(profile.bestPts, +e.s || 0);
  profile.bestBand = Math.max(profile.bestBand, +e.b || 0);
});

export const saveProfile = () => storeJSON('beddlrush-stats', profile);
export const isUnlocked = k => !!CHARS[k] && (!CHARS[k].test || CHARS[k].test(profile));
export const openChars = () => Object.keys(CHARS).filter(isUnlocked);

// Namen der Figuren, die seit Rundenbeginn dazugekommen sind
export const newChars = before =>
  before.length
    ? openChars()
        .filter(k => !before.includes(k))
        .map(k => CHARS[k].n)
    : [];
export const wallet = () => Math.max(0, (profile.coins || 0) + (profile.bonus || 0) - (profile.spent || 0));

export function spend(n) {
  if (wallet() < n) return false;
  profile.spent = (profile.spent || 0) + n;
  saveProfile();
  return true;
}
