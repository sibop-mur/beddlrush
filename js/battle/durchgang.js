// BeddlBattle: Durchgänge, die verliert, wer zuerst raus ist: Wägelischlange, Milchflut und Popcorn-Bomber.
// Jedes Handy meldet selber, wann die eigene Figur raus ist. Der Gastgeber vergleicht und verteilt den Punkt.
import { battle } from '../kern/zustand.js';
import { W, H } from '../kern/leinwand.js';
import { arpeggio } from '../ton/ton.js';
import { headStart, lag, silence } from './arena.js';
import { BLUE, GREEN, RED, TOP, drawRibbon, isWide } from './bild.js';
import { clock, decide, isHost, round2, send } from './runde.js';

export const GOAL = 2; // so viele Durchgänge muss man gewinnen
const READY = 1.1; // s vor jedem weiteren Durchgang
const SHOW = 2.1; // s nach einem Punkt
const LISTEN = 0.4; // s, so lange wartet der Gastgeber, ob sich auch der andere meldet

// open(nr) stellt das Feld neu auf, onFall(extra) = das Gegenüber ist raus.
// Liegen die beiden Meldungen höchstens tie Sekunden auseinander, sagt even(), wer gewinnt: 0 = ich, 1 = das Gegenüber, 2 = niemand
export function newBout({ open, onFall, tie, even = () => 2 }) {
  const bout = {
    state: 'bereit', // bereit, laeuft, punkt
    wait: 0,
    nr: 0,
    t: 0, // Sekunden seit dem Start des Durchgangs
    points: [0, 0],
    last: -1, // wer den letzten Punkt holte, 2 = niemand
    both: false, // beide gleichzeitig raus
    live: () => bout.state === 'laeuft' && battle.phase === 'spiel',
    // Meldet sich das Gegenüber nicht mehr? Zwischen den Durchgängen ist es ohnehin still
    waiting: () => bout.state === 'laeuft' && bout.t > 1.2 && silence() > 2.5,
    start,
    go,
    tick,
    fall,
    hear,
    drawNews,
  };
  const fell = [0, 0];
  let since = 0; // erste Meldung

  function begin(nr, wait) {
    Object.assign(bout, { state: 'bereit', wait, nr, t: 0 });
    fell.fill(0);
    since = 0;
    open(nr);
  }

  function start() {
    Object.assign(bout, { points: [0, 0], last: -1, both: false });
    begin(0, 0);
  }

  function go() {
    bout.wait = headStart();
  }

  // Ganz am Anfang von update
  function tick(dt) {
    if (bout.state !== 'bereit') bout.t += dt;
    if (bout.state === 'laeuft') {
      if (isHost() && battle.phase === 'spiel') judge();
      return;
    }
    bout.wait -= dt;
    if (bout.wait > 0 || battle.phase !== 'spiel') return;
    if (bout.state === 'bereit') bout.state = 'laeuft';
    else next();
  }

  // Ich bin raus. extra = Zahlen, die das Gegenüber dazu braucht
  function fall(...extra) {
    fell[0] = clock();
    send({ f: [bout.nr, round2(fell[0]), ...extra] });
  }

  function judge() {
    const [a, b] = fell;
    if (!a && !b) return;
    since ||= clock();
    if (clock() - since < LISTEN) return;
    const both = !!a && !!b && Math.abs(a - b) < tie;
    const who = both ? even() : !b || (a && a < b) ? 1 : 0;
    send({ p: [bout.nr, who, +both] });
    score(who, both);
  }

  function score(who, both) {
    if (bout.state === 'punkt') return;
    Object.assign(bout, { state: 'punkt', wait: SHOW, last: who, both });
    if (who < 2) bout.points[who]++;
    if (who === 0) arpeggio([660, 880, 1175], 70, 0.05);
    if (isOver() && isHost()) bout.wait = 1.4;
  }

  const isOver = () => Math.max(...bout.points) >= GOAL;

  function next() {
    const [mine, theirs] = bout.points;
    if (!isOver()) begin(bout.nr + 1, READY + headStart());
    else if (isHost()) decide(mine > theirs, { n: mine }, { n: theirs });
  }

  // Nachricht vom anderen Handy. true = sie war für den Durchgang
  function hear({ f, p }) {
    if (p) {
      if (+p[0] === bout.nr) score(+p[1] === 2 ? 2 : 1 - p[1], !!p[2]);
      return true;
    }
    if (!f) return false;
    if (+f[0] === bout.nr && !fell[1]) {
      // die Uhr des Gasts läuft um einen Weg hinterher
      fell[1] = +f[1] + lag();
      onFall(...f.slice(2).map(Number));
    }
    return true;
  }

  // Band mit dem Ergebnis. none = Text, wenn niemand gewinnt
  function drawNews(none, { x = W / 2, y = TOP + (H - TOP) * 0.27, size = isWide() ? 24 : 28 } = {}) {
    const ribbon = (txt, col, age) => drawRibbon(txt, y, col, { x, size, age: Math.max(0, age) });
    if (bout.state === 'punkt') {
      const txt = ['Punkt für dich!', `Punkt für ${battle.foe.n}!`, none][bout.last];
      ribbon(txt, [GREEN, RED, '#69738a'][bout.last], SHOW - bout.wait);
    } else if (bout.state === 'bereit' && bout.nr) ribbon('Nächste Runde!', BLUE, READY - bout.wait);
  }

  return bout;
}
