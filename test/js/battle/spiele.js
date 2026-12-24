// BeddlBattle: die sechs Spiele auf dem Glücksrad.
// Jedes hat: name, label (auf dem Rad), goal, how (drei Zeilen Erklärung), rules (Sonderregeln), icon(c),
// plan({ rule }) = alles Zufällige auslosen (nur beim Gastgeber), start(plan, rule), update(dt), draw,
// receive(d) = Nachricht vom anderen Handy, compare(a, b) = unter null: a ist besser, nothing = Ergebnis ohne Meldung, describe(d), brief(d) = kurz für den Kassenzettel.
// Freiwillig: go (beim «Los!»), over(won), foeDone(d), waiting(), patience, swipes + swipe, tap,
// down/move(x, y, finger) und up(finger), key, keyUp, track, musicLevel, ownFx (ruft updateFx selber auf).
import { bandrennen } from './bandrennen.js';
import { fangen } from './fangen.js';
import { muesterli } from './muesterli.js';
import { priis } from './priis.js';
import { wagenrennen } from './wagenrennen.js';
import { wcpapier } from './wcpapier.js';

export const GAMES = {
  wagen: wagenrennen,
  band: bandrennen,
  priis,
  fangen,
  muesterli,
  papier: wcpapier,
};
