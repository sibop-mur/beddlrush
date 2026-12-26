// Märkli-Karte: In jedem Spiel gibt es Märkli, eine volle Karte ist eine Kiste
import { profile, saveProfile } from './profil.js';

export const CARD_SIZE = 10;
export const MAX_PER_ROUND = 5;
export const RECORD_BONUS = 1;

// per = so viel braucht es für ein Märkli, etwa eine knappe Minute Spielzeit. Angefangenes zählt in der nächsten Runde weiter
const PER_GAME = {
  band: { per: 40, one: 'Band', many: 'Bänder' },
  wagen: { per: 800, one: 'Meter', many: 'Meter' },
  duell: { per: 8, one: 'richtige Antwort', many: 'richtige Antworten' },
};
export const RULES = [
  ...Object.entries(PER_GAME).map(([mode, { per, many }]) => ({ mode, text: `1 pro ${per} ${many}` })),
  { mode: 'battle', text: '1 pro gewonnene Runde, 1 für den Sieg' }, // siehe battle/partie.js
];

const LOYAL = 4 / 3; // Kassezetteli kommt schneller dazu

// Märkli aufkleben, eine volle Karte wird eine Kiste
export function addStamps(n) {
  const total = profile.maerkli + n;
  profile.harass += Math.floor(total / CARD_SIZE);
  profile.maerkli = total % CARD_SIZE;
}

// Rundenende: gibt zurück, wie voll die Karte vorher war, wie viele Märkli dazukommen und was bis zum nächsten fehlt.
// b = Bänder, Meter oder richtige Antworten
export function earnStamps(mode, b, { record, char }) {
  const { per, one, many } = PER_GAME[mode];
  const before = profile.maerkli;
  const speed = char === 'zett' ? LOYAL : 1;
  // ganz kleine Reste verschwinden, sonst fehlt wegen der Rundung am Schluss ein Hauch
  const sum = (+profile.rest[mode] || 0) + b * speed + 1e-6;
  const full = Math.floor(sum / per);
  const rest = sum - full * per;
  profile.rest[mode] = rest;
  let n = Math.min(MAX_PER_ROUND, full);
  if (n && record) n += RECORD_BONUS;
  addStamps(n);
  saveProfile();
  const missing = Math.max(1, Math.ceil((per - rest) / speed));
  return { before, n, next: `${missing} ${missing === 1 ? one : many}` };
}
