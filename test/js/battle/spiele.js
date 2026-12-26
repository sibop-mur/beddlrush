// BeddlBattle: alle Spiele auf dem Glücksrad.
// Jedes hat: name, goal, how (drei Zeilen Erklärung), rules (Sonderregeln), icon(c),
// plan({ rule }) = alles Zufällige auslosen (nur beim Gastgeber), start(plan, rule), update(dt), draw,
// receive(d) = Nachricht vom anderen Handy, compare(a, b) = unter null: a ist besser, nothing = Ergebnis ohne Meldung, describe(d), brief(d) = kurz für den Kassenzettel.
// Freiwillig: go (beim «Los!»), over(won), foeDone(d), waiting(), patience, swipes + swipe, tap,
// down/move(x, y, finger) und up(finger), key, keyUp, track, musicLevel, ownFx (ruft updateFx selber auf),
// peek = Einblick in den Spielstand für den Computer im Einzeltest,
// team = zusammen statt gegeneinander, dazu drawTop (statt Punktestand) und summary (Kassenzettel).
import { bandrennen } from './bandrennen.js';
import { beat } from './beat.js';
import { bitzeli } from './bitzeli.js';
import { blitz } from './blitz.js';
import { bomber } from './bomber.js';
import { curling } from './curling.js';
import { duo } from './duo.js';
import { fangen } from './fangen.js';
import { greifarm } from './greifarm.js';
import { hockey } from './hockey.js';
import { kasse } from './kasse.js';
import { kunst } from './kunst.js';
import { milchflut } from './milchflut.js';
import { muesterli } from './muesterli.js';
import { paerli } from './paerli.js';
import { pfanne } from './pfanne.js';
import { priis } from './priis.js';
import { putschauto } from './putschauto.js';
import { ritter } from './ritter.js';
import { schlange } from './schlange.js';
import { schnaeppli } from './schnaeppli.js';
import { taschenlampe } from './taschenlampe.js';
import { tomaten } from './tomaten.js';
import { turm } from './turm.js';
import { undercover } from './undercover.js';
import { wagenrennen } from './wagenrennen.js';
import { wcpapier } from './wcpapier.js';

export const GAMES = {
  wagen: wagenrennen,
  band: bandrennen,
  priis,
  fangen,
  muesterli,
  papier: wcpapier,
  putsch: putschauto,
  paerli,
  schnaeppli,
  ritter,
  undercover,
  lampe: taschenlampe,
  kasse,
  hockey,
  turm,
  meh: bitzeli,
  blitz,
  beat,
  pfanne,
  tomaten,
  schlange,
  milch: milchflut,
  bomber,
  curling,
  kunst,
  greif: greifarm,
};
export const COUNT = Object.keys(GAMES).length;

// dazu, was es nicht auf dem Glücksrad gibt
export const ALL_GAMES = { ...GAMES, duo };
