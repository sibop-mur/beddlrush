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
  // crate = steckt nur in der Kiste; rar = kommt noch seltener
  gipf: { n: 'Gipfeli', crate: true },
  fond: { n: 'Fonduechäsli', crate: true },
  chil: { n: 'Chili', crate: true },
  eili: { n: 'Goldigs Eili', crate: true, rar: true },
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
  spur: '', // Sprungspur
  stick: '', // Chläber auf dem Wägeli
  maerkli: 0, // auf der angefangenen Karte
  rest: {}, // angefangenes Märkli je Spiel
  harass: 0, // volle Karten = Kisten, noch nicht geöffnet (heisst im Spielstand weiter so, damit nichts verloren geht)
  ohneFigur: 0, // Kisten seit der letzten Figur
};

Object.assign(profile, loadJSON('beddlrush-stats', {}));

localTops.band.list.forEach(e => {
  profile.bestPts = Math.max(profile.bestPts, +e.s || 0);
  profile.bestBand = Math.max(profile.bestBand, +e.b || 0);
});

const reached = k => !CHARS[k].crate && (!CHARS[k].test || CHARS[k].test(profile));

// Figuren, die man schon ausgepackt hat. Beim ersten Mal sind es alle, die man vor den Kisten freigespielt hat
profile.known ??= Object.keys(CHARS).filter(reached);

export const saveProfile = () => storeJSON('beddlrush-stats', profile);
export const isUnlocked = k => !!CHARS[k] && profile.known.includes(k);
export const lockedChars = () => Object.keys(CHARS).filter(k => !isUnlocked(k));
// Ziel geschafft: Die Figur wartet in der goldenen Kiste
export const waitingChars = () => lockedChars().filter(reached);

export function unlockChar(k) {
  if (!isUnlocked(k)) profile.known.push(k);
}

export const wallet = () => Math.max(0, (profile.coins || 0) + (profile.bonus || 0) - (profile.spent || 0));

export function spend(n) {
  if (wallet() < n) return false;
  profile.spent = (profile.spent || 0) + n;
  saveProfile();
  return true;
}
