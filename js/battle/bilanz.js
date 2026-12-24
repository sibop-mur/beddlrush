// BeddlBattle: Bilanz gegen jeden Namen, nur auf diesem Gerät. Eine Rangliste gibt es für dieses Spiel nicht.
import { loadJSON, storeJSON } from '../kern/speicher.js';

const KEY = 'beddlrush-bilanz';
const MAX = 40; // so viele Namen merkt sich das Gerät

const all = loadJSON(KEY, {}); // Name klein geschrieben -> { w: Siege, l: Niederlagen, t: zuletzt }
const keyOf = name => name.trim().toLowerCase();

// [Siege, Niederlagen] gegen diese Person
export function balance(name) {
  const e = all[keyOf(name)];
  return e ? [e.w, e.l] : [0, 0];
}

export const totalWins = () => Object.values(all).reduce((sum, e) => sum + e.w, 0);

export function addResult(name, won) {
  const [w, l] = balance(name);
  all[keyOf(name)] = { w: w + (won ? 1 : 0), l: l + (won ? 0 : 1), t: Date.now() };
  const names = Object.keys(all).sort((a, b) => all[b].t - all[a].t);
  for (const old of names.slice(MAX)) delete all[old];
  storeJSON(KEY, all);
}
