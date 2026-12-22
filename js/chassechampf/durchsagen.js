// Chassechampf: Durchsagen. Ab und zu ändert der Lautsprecher für eine Runde (ein eigener Wurf, ein Wurf des Gegners) die Regeln.
import { randomOf } from '../kern/helfer.js';

// n = Titel, info = Erklärung, chip = Hinweis, solange es gilt. once = passiert einmal, statt eine Runde lang zu gelten
export const EVENTS = {
  doppelt: { n: 'Happy Hour!', info: 'Eine Runde lang zählt jeder Schaden doppelt', chip: 'Doppelter Schaden' },
  strom: { n: 'Stromausfall!', info: 'Eine Runde lang ist das Licht weg', chip: 'Stromausfall' },
  wind: { n: 'Durchzug!', info: 'Die Tür ist offen, der Wind bläst alles nach', chip: 'Wind nach' },
  nass: { n: 'Frisch geputzt!', info: 'Eine Runde lang springt alles zweimal weiter', chip: 'Alles springt' },
  leicht: { n: 'Leichtprodukte!', info: 'Eine Runde lang fliegt alles höher und weiter', chip: 'Alles ist leicht' },
  umtausch: { n: 'Umtausch!', info: 'Ihr tauscht eure Produkte', once: true },
  lieferung: { n: 'Neue Lieferung!', info: 'Es regnet Kisten aufs Kassenband', once: true },
};

export const WIND = 2.2;
const sideOf = dir => (dir > 0 ? 'rechts' : 'links');

// Erklärung und Hinweis; beim Wind gehört die Richtung dazu
export const infoOf = ev => EVENTS[ev.id].info + (ev.id === 'wind' ? ` ${sideOf(ev.dir)}` : '');
export const chipOf = ev =>
  !ev || EVENTS[ev.id].once ? '' : EVENTS[ev.id].chip + (ev.id === 'wind' ? ` ${sideOf(ev.dir)}` : '');

// so fliegt und wirkt ein Produkt unter der laufenden Durchsage
export function withEvent(kind, ev) {
  if (!ev || kind.heal) return kind;
  if (ev.id === 'doppelt') return { ...kind, dmg: kind.dmg * 2, base: (kind.base ?? kind.dmg) * 2 };
  if (ev.id === 'wind') return { ...kind, wind: WIND * ev.dir };
  if (ev.id === 'nass' && !kind.wall) return { ...kind, bounce: (kind.bounce || 0) + 2 };
  if (ev.id === 'leicht') return { ...kind, light: 0.6, grav: (kind.grav ?? 1) * 0.6 };
  return kind;
}

// Kommt jetzt eine Durchsage? Nie zwei Runden nacheinander, danach wird es immer wahrscheinlicher.
// bag = noch nicht gehörte Durchsagen, quiet = Runden seit der letzten
export function nextEvent(bag, quiet) {
  if (quiet < 2 || Math.random() > 0.3 * (quiet - 1)) return null;
  if (!bag.length) bag.push(...Object.keys(EVENTS));
  const id = randomOf(bag);
  bag.splice(bag.indexOf(id), 1);
  return { id, dir: Math.random() < 0.5 ? -1 : 1 };
}
