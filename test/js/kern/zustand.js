// Gemeinsamer Zustand aller Spiele. Nur über die set-Funktionen ändern.

// gewähltes Spiel: band, wagen, duell oder kampf
export let mode = 'band';

// Spielstand von Bandgumper (enthält auch die gewählte Figur), Wägelirase, Priis-Duell und Chassechampf
export let band = null;
export let run = null;
export let duel = null;
export let champ = null;

export function setMode(m) {
  mode = m;
}

export function setBand(v) {
  band = v;
}

export function setRun(v) {
  run = v;
}

export function setDuel(v) {
  duel = v;
}

export function setChamp(v) {
  champ = v;
}

// Jedes Spiel trägt sich in start.js hier ein. Es braucht: name, intro, help, best (eigener Rekord als Text, sonst leer), before/after (Text um die mittlere Zahl oben),
// reset, start, update(dt), draw, pause, resume, playing, paused, key(e), result (s = Punkte, b = Bänder/Meter/Antworten/Siege),
// track und musicLevel (Musik). Freiwillig: tap, swipes + swipe(l/r/u/d), drag (down/move mit x, y, up, cancel), toast(text), banner(text) = Meldung gross zeigen, available, watchFps, showsFreeze,
// charNote(figur) = was diese Figur im Spiel besonders kann.
export const games = {};
