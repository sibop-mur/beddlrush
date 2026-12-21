// Gemeinsamer Zustand aller Spiele. Nur über die set-Funktionen ändern.

// gewähltes Spiel: band, wagen oder duell
export let mode = 'band';

// Spielstand von Bandgumper (enthält auch die gewählte Figur), Wägelirase und dem geheimen Spiel
export let band = null;
export let run = null;
export let duel = null;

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

// Jedes Spiel trägt sich in start.js hier ein. Es braucht: name, intro, help, before/after (Text um die mittlere Zahl oben),
// reset, start, update(dt), draw, pause, resume, playing, paused, key(e), result (s = Punkte, b = Bänder/Meter/Antworten),
// track und musicLevel (Musik). Freiwillig: tap, swipes + swipe(l/r/u/d), toast(text), available, watchFps, showsFreeze.
export const games = {};
