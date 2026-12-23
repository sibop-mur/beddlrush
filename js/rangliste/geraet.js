// Rangliste auf diesem Gerät
import { loadJSON, storeJSON } from '../kern/speicher.js';
import { mode } from '../kern/zustand.js';

// Platz des letzten Eintrags in der Rangliste auf dem Gerät (wird hervorgehoben), -1 = keiner
export let lastEntry = -1;

export function clearLastEntry() {
  lastEntry = -1;
}

// Ranglisten auf diesem Gerät, je Spiel die besten 10: {n: Name, s: Punkte, b: Bänder/Meter/Antworten/Siege, c: Figur, d: Zeitpunkt}
export const localTops = {
  band: {
    key: 'beddlrush-top',
    list: loadJSON('beddlrush-top') || loadJSON('kassensprung-top', []).map(e => ({ ...e, b: e.s, s: e.s * 10 })),
  },
  wagen: { key: 'beddlrush-top-wagen', list: loadJSON('beddlrush-top-wagen', []) },
  duell: { key: 'beddlrush-top-duell', list: loadJSON('beddlrush-top-duell', []) },
  kampf: { key: 'beddlrush-top-kampf', list: loadJSON('beddlrush-top-kampf', []) },
};

// Name des letzten Eintrags ändern
export function renameLast(n) {
  const t = localTops[mode];
  if (!t.list[lastEntry]) return;
  t.list[lastEntry].n = n;
  storeJSON(t.key, t.list);
}

export function addTop(entry) {
  const t = localTops[mode];
  t.list.push(entry);
  t.list.sort((a, b) => b.s - a.s || a.d - b.d);
  t.list = t.list.slice(0, 10);
  lastEntry = t.list.indexOf(entry);
  storeJSON(t.key, t.list);
}
