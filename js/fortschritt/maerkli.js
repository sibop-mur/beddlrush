// Märkli-Karte: In jedem Spiel gibt es Märkli, eine volle Karte ist ein Harass
import { profile, saveProfile } from './profil.js';

export const CARD_SIZE = 10;
export const MAX_PER_ROUND = 5; // damit sich kein Spiel zum schnellen Sammeln lohnt
export const RECORD_BONUS = 2;

// Märkli aus dem Ergebnis der Runde: Bänder, Meter, richtige Antworten oder Siege
const PER_GAME = {
  band: { rate: b => b / 10, text: '1 pro 10 Bänder' },
  wagen: { rate: b => b / 150, text: '1 pro 150 Meter' },
  duell: { rate: b => b / 3, text: '1 pro 3 richtige Antworten' },
  kampf: { rate: b => b * 2, text: '2 pro gewonnenen Kampf' },
};
export const RULES = Object.entries(PER_GAME).map(([mode, { text }]) => ({ mode, text }));

// Rundenende: gibt zurück, wie voll die Karte vorher war und wie viele Märkli dazukommen
export function earnStamps(mode, b, { record, char }) {
  const before = profile.maerkli;
  let n = Math.min(MAX_PER_ROUND, Math.floor(PER_GAME[mode].rate(b)));
  if (n) n += (record ? RECORD_BONUS : 0) + (char === 'zett' ? 1 : 0);
  const total = before + n;
  profile.harass += Math.floor(total / CARD_SIZE);
  profile.maerkli = total % CARD_SIZE;
  saveProfile();
  return { before, n };
}
