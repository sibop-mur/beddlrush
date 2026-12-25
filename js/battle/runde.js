// BeddlBattle: Was ein Spiel von der laufenden Runde braucht. Uhr, Nachrichten ans andere Handy und das Ergebnis melden.
import { battle } from '../kern/zustand.js';
import { net } from './raum.js';

export const isHost = () => net?.role === 'h';

// Sekunden seit dem eigenen «Los!», nach dem Spiel bleibt die Uhr stehen
export function clock() {
  if (battle.phase === 'spiel') battle.clock = (performance.now() - battle.t0) / 1000;
  return battle.clock;
}
// dasselbe in Spielzeit: im Finale läuft alles schneller
export const gameTime = () => clock() * battle.speed;

const pack = d => ({ t: 'spiel', z: battle.draw, d });
export const send = d => net?.line.send(pack(d)); // kommt sicher an
export const quick = d => net?.line.quick(pack(d)); // darf verloren gehen

let ends = {};
export const setEnds = e => (ends = e);
// eigenes Ergebnis ist fertig, der Gastgeber vergleicht die beiden
export const report = d => ends.report(d);
// nur beim Gastgeber: Die Runde ist entschieden. won = selber gewonnen, dann die Ergebnisse von beiden
export const decide = (won, mine, theirs) => ends.decide(won, mine, theirs);
export const reported = () => !!battle.mine;

// Rennen: time = Sekunden bis ins Ziel (0 = nicht angekommen), n = so weit ist man gekommen. Unter null: a ist besser
export function compareRace(a, b) {
  if (a.time && b.time) return a.time - b.time;
  if (a.time || b.time) return a.time ? -1 : 1;
  return b.n - a.n || (a.at || 0) - (b.at || 0);
}

// mit Hundertsteln, damit man auch ein knappes Rennen versteht
export const seconds = s => `${s.toFixed(2).replace('.', ',')} s`;
export const asPoints = ({ n }) => `${n} ${n === 1 ? 'Punkt' : 'Punkte'}`;
export const round2 = v => Math.round(v * 100) / 100;
