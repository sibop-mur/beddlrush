// Gemeinsamer Zustand aller Spiele. Nur über die set-Funktionen ändern.

// gewähltes Spiel: band, wagen, duell oder battle
export let mode = 'band';

// Spielstand von Bandgumper (enthält auch die gewählte Figur), Wägelirase und Priis-Duell, dazu die Partie im BeddlBattle
export let band = null;
export let run = null;
export let duel = null;
export let battle = null;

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

export function setBattle(v) {
  battle = v;
}

// Jedes Spiel trägt sich in start.js hier ein. Es braucht: name, intro, help, best (eigener Rekord als Text, sonst leer), before/after (Text um die mittlere Zahl oben),
// reset, start, update(dt), draw, pause, resume, playing, paused, key(e), result (s = Punkte, b = Bänder/Meter/Antworten),
// track und musicLevel (Musik). Freiwillig: tap, swipes + swipe(l/r/u/d), touch (down/move mit x, y, finger und up(finger), für mehrere Finger), keyUp(e),
// open = eigenes Startfenster, toast(text), banner(text) = Meldung gross zeigen, available, watchFps, showsFreeze, charNote(figur) = was diese Figur im Spiel besonders kann.
export const games = {};
