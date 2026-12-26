// BeddlBattle: Ablauf einer Partie. Glücksrad, Erklärung, 3-2-1, Spiel, Ergebnis, bis jemand drei Runden gewonnen hat.
// Der Gastgeber schickt jede Runde fertig ausgelost (Spiel, Sonderregel, Strecke), damit beide Handys genau dasselbe zeigen.
// Gefällt jemandem das Spiel nicht, gibt es ein Veto pro Person und Partie: Dann dreht das Rad nochmals.
// Jedes Handy meldet sein eigenes Ergebnis, der Gastgeber vergleicht und gibt bekannt, wer gewonnen hat.
import { randomOf } from '../kern/helfer.js';
import { battle, setBattle } from '../kern/zustand.js';
import { clearFx, confetti } from '../kern/effekte.js';
import { arpeggio, beep } from '../ton/ton.js';
import { addStamps } from '../fortschritt/maerkli.js';
import { saveProfile } from '../fortschritt/profil.js';
import { addResult } from './bilanz.js';
import { net, roomView, setMatch } from './raum.js';
import { clock, isHost, setEnds } from './runde.js';
import { ALL_GAMES, GAMES } from './spiele.js';

export const WINS = 3;
const FINAL_SPEED = 1.15; // so viel schneller läuft im Finale alles
const RULE_CHANCE = 0.65; // so oft gibt es ab der zweiten Runde eine Sonderregel
const LOST_AFTER = 7000; // so lange nichts gehört: Hinweis anzeigen
const GONE_AFTER = 45; // s ohne Antwort: Partie beenden
const PATIENCE = 5; // s, die der Gastgeber auf das Ergebnis des anderen wartet, wenn das Spiel nichts anderes sagt
const AWAY_PATIENCE = 12; // s, höchstens so lange, wenn das Gegenüber gerade in einer anderen App ist

// Dauer der Abschnitte in Sekunden
export const TIMES = { veto: 1.7, rad: 3.4, karte: 12, kurz: 4, los: 2.1, fazit: 2.8, ende: 4 };

export const game = () => ALL_GAMES[battle.key];

const newMatch = () => ({
  phase: 'rad', // veto, rad, karte, los, spiel, fazit, ende; menu = keine Partie
  t: 0, // Sekunden in diesem Abschnitt
  nr: 0,
  draw: 0, // wie oft schon ausgelost wurde, jede Meldung gehört zu einer Auslosung
  wins: [0, 0],
  played: [],
  rounds: [], // { key, rule, won, mine, theirs }
  solo: false, // Einzeltest: nur eine Runde, ohne Rad, Veto, Märkli und Bilanz
  me: net.me,
  foe: { ...net.foe },
  key: '',
  rule: '',
  final: false,
  speed: 1,
  plan: null,
  ready: [false, false],
  reading: 0, // so lange bleibt die Erklärung offen
  veto: [true, true], // wer noch ein Spiel ablehnen darf: ich, das Gegenüber
  asked: false, // Veto ist beim Gastgeber angemeldet
  refused: null, // { key, rule, by } das zuletzt abgelehnte Spiel
  mine: null, // gemeldete Ergebnisse dieser Runde
  theirs: null,
  t0: 0, // Zeitpunkt des eigenen «Los!»
  clock: 0,
  won: false, // letzte Runde, am Schluss die Partie
  waitT: 0, // so lange wartet dieses Handy schon auf das andere
  lost: false, // Verbindung stockt
  away: false, // das Gegenüber ist gerade in einer anderen App
  reason: '',
  stamps: 0,
  shown: false, // Kassenzettel ist offen
});

const say = d => net?.line.send({ z: battle.draw, ...d });

function enter(phase) {
  battle.phase = phase;
  battle.t = battle.waitT = 0;
}

// ---------- Runde auslosen und erklären ----------

const drawn = {}; // so oft kam jedes Spiel schon, seit die Seite offen ist
const known = new Set(); // diese Erklärungen hat man schon gelesen

// Alle Spiele kommen einmal, bevor sich eines wiederholt, auch über mehrere Partien
function pickGame() {
  const open = Object.keys(GAMES).filter(k => !battle.played.includes(k));
  const least = Math.min(...open.map(k => drawn[k] || 0));
  const key = randomOf(open.filter(k => (drawn[k] || 0) === least));
  drawn[key] = least + 1;
  return key;
}

function draw(nr) {
  const key = pickGame();
  const rule = nr > 1 && Math.random() < RULE_CHANCE ? randomOf(Object.keys(GAMES[key].rules)) : '';
  return { key, rule, final: nr === 2 * WINS - 1 };
}

// by = wer das letzte Spiel abgelehnt hat (0 = Gastgeber, 1 = Gast), sonst kommt die nächste Runde
function nextRound(by = -1) {
  const nr = battle.nr + (by < 0 ? 1 : 0);
  const solo = !!net.only;
  const { key, rule, final } = net.only || draw(nr);
  const round = {
    t: 'runde',
    z: battle.draw + 1,
    nr,
    key,
    rule,
    final,
    by,
    veto: solo ? [false, false] : battle.veto,
    solo,
  };
  round.plan = ALL_GAMES[key].plan({ rule });
  net.line.send(round);
  openRound(round);
}

function openRound({ z, nr, key, rule, final, plan, by, veto, solo }) {
  clearFx();
  roomView().card?.(false);
  if (by >= 0) {
    battle.refused = { key: battle.key, rule: battle.rule, by: isHost() ? by : 1 - by };
    markPlayed();
  }
  Object.assign(battle, { draw: z, nr, key, rule, final, plan, solo: !!solo, speed: final ? FINAL_SPEED : 1 });
  Object.assign(battle, { ready: [false, false], mine: null, theirs: null, clock: 0, asked: false });
  battle.veto = isHost() ? veto : [veto[1], veto[0]];
  if (battle.solo) {
    explain();
    return;
  }
  if (by >= 0) beep(150, 0.5, 'sawtooth', 0.06, 85);
  enter(by >= 0 ? 'veto' : 'rad');
}

function markPlayed() {
  if (!battle.played.includes(battle.key)) battle.played.push(battle.key);
}

// Die Erklärung kommt nur beim ersten Mal in voller Länge. Wer sie kennt und kein Veto mehr hat, ist gleich bereit
function explain() {
  markPlayed();
  enter('karte');
  const card = battle.key + battle.rule;
  battle.reading = !known.has(card) ? TIMES.karte : battle.veto[0] ? TIMES.kurz : 0;
  if (battle.reading) roomView().card?.(true);
  else setPrepared();
  known.add(battle.key).add(card);
}

// «Anderes Spiel»: Der Gastgeber lost neu aus. Melden sich beide gleichzeitig, braucht nur einer sein Veto
export function refuse() {
  if (battle?.phase !== 'karte' || battle.ready[0] || battle.asked || !battle.veto[0]) return;
  if (isHost()) redraw(0);
  else {
    battle.asked = true;
    say({ t: 'veto' });
    roomView().card?.(true);
  }
}

function redraw(by) {
  markPlayed();
  battle.veto[by] = false;
  nextRound(by);
}

// Erklärung gelesen: Sind beide so weit, gibt der Gastgeber den Start frei
export function setPrepared() {
  if (battle?.phase !== 'karte' || battle.ready[0] || battle.asked) return;
  battle.ready[0] = true;
  say({ t: 'parat' });
  if (battle.t > 0) roomView().card?.(true);
  release();
}

function release() {
  if (!isHost() || battle.phase !== 'karte' || !battle.ready[0] || !battle.ready[1]) return;
  say({ t: 'los' });
  countDown();
}

function countDown() {
  roomView().card?.(false);
  clearFx();
  enter('los');
  game().start(battle.plan, battle.rule);
}

function go() {
  enter('spiel');
  battle.t0 = performance.now();
  battle.clock = 0;
  arpeggio([784, 1175], 60, 0.07);
  game().go?.();
}

// ---------- Ergebnis ----------

function report(d) {
  if (battle.phase !== 'spiel' || battle.mine) return;
  battle.mine = d;
  say({ t: 'fertig', d });
  settle();
}

function patience() {
  const s = game().patience ?? PATIENCE;
  return battle.away ? Math.min(s, AWAY_PATIENCE) : s;
}

function settle() {
  if (!isHost() || battle.phase !== 'spiel' || !battle.mine) return;
  // meldet sich das andere Handy nicht mehr, zählt, was vorliegt
  if (!battle.theirs && battle.waitT < patience()) return;
  const theirs = battle.theirs || game().nothing;
  const order = game().compare(battle.mine, theirs) || Math.random() - 0.5;
  decide(order < 0, battle.mine, theirs);
}

function decide(won, mine, theirs) {
  if (!isHost() || battle.phase !== 'spiel') return;
  say({ t: 'resultat', won: !won, mine: theirs, theirs: mine });
  showResult(won, mine, theirs);
}
setEnds({ report, decide });

function showResult(won, mine, theirs) {
  clock();
  battle.won = won;
  battle.wins[won ? 0 : 1]++;
  battle.rounds.push({ key: battle.key, rule: battle.rule, won, mine, theirs });
  enter('fazit');
  game().over?.(won);
  if (won || game().team) {
    confetti();
    arpeggio([523, 659, 784, 1047], 90, 0.06);
  } else arpeggio([392, 330, 262], 140, 0.06);
}

// reason: fertig, aufgegeben (das Gegenüber ist gegangen) oder weg (Verbindung)
function endMatch(reason) {
  const [mine, theirs] = battle.wins;
  roomView().card?.(false);
  roomView().menu?.(false);
  if (net) net.state = 'ende';
  if (reason === 'weg') net?.line.send({ t: 'schluss' });
  battle.reason = reason;
  battle.won = reason === 'aufgegeben' || mine > theirs;
  if (battle.solo) {
    enter('ende');
    openReceipt();
    return;
  }
  // 1 Märkli pro gewonnene Runde und 1 für den Sieg, der muss aber erspielt sein
  const victory = battle.won && reason !== 'weg' && battle.rounds.length > 1 ? 1 : 0;
  battle.stamps = mine + victory;
  addStamps(battle.stamps);
  saveProfile();
  if (reason === 'fertig' || victory) addResult(battle.foe.n, battle.won);
  enter('ende');
  if (reason === 'fertig') {
    arpeggio(battle.won ? [523, 659, 784, 1047, 1319] : [392, 330, 262, 196], 120, 0.06);
    if (battle.won) confetti();
  } else openReceipt();
}

export function openReceipt() {
  if (battle.phase !== 'ende' || battle.shown) return;
  battle.shown = true;
  roomView().end?.();
}

// Partie abbrechen. reason '' heisst: selber gegangen, mitten in der Partie zählt das als verloren
function stop(reason) {
  if (!battle) return;
  const running = battle.phase !== 'menu' && battle.phase !== 'ende';
  if (reason) {
    if (running) endMatch(reason);
    return;
  }
  if (running && battle.rounds.length && !battle.solo) addResult(battle.foe.n, false);
  roomView().card?.(false);
  roomView().menu?.(false);
  clearFx();
  battle.phase = 'menu';
}

// ---------- Nachrichten ----------

const HANDLERS = {
  runde: d => isHost() || !ALL_GAMES[d.key] || openRound(d),
  parat() {
    battle.ready[1] = true;
    if (battle.phase === 'karte' && !battle.ready[0]) roomView().card?.(true);
    release();
  },
  veto: () => isHost() && battle.veto[1] && ['rad', 'karte'].includes(battle.phase) && redraw(1),
  los: () => battle.phase === 'karte' && countDown(),
  fertig({ d }) {
    battle.theirs = d;
    game().foeDone?.(d);
    settle();
  },
  resultat(d) {
    if (battle.rounds.length >= battle.nr) return;
    // war so lange in einer anderen App, dass die Runde ohne dieses Handy gelaufen ist
    if (['veto', 'rad', 'karte'].includes(battle.phase)) countDown();
    showResult(d.won, d.mine, d.theirs);
  },
  spiel: ({ d }) => ['los', 'spiel'].includes(battle.phase) && game().receive?.(d),
  kurz: d => (battle.away = !!d.weg),
};

function receive(d) {
  if (d.t !== 'runde' && d.z !== battle.draw) return;
  try {
    HANDLERS[d.t]?.(d);
  } catch (e) {
    console.warn('BeddlBattle: Meldung passt nicht', d.t, e);
  }
}

// ---------- In jedem Bild ----------

const TICK = {
  veto: () => battle.t >= TIMES.veto && enter('rad'),
  rad: () => battle.t >= TIMES.rad && explain(),
  karte: () => battle.t >= battle.reading && setPrepared(),
  los() {
    const step = TIMES.los / 3;
    if (Math.floor(battle.t / step) !== Math.floor((battle.t - battle.dt) / step) || battle.t === battle.dt) {
      if (battle.t < TIMES.los) beep(520, 0.12, 'triangle', 0.07);
    }
    if (battle.t >= TIMES.los) go();
  },
  spiel: settle,
  fazit() {
    if (battle.t < TIMES.fazit) return;
    if (battle.solo || Math.max(...battle.wins) >= WINS) endMatch('fertig');
    else if (isHost()) nextRound();
  },
  ende: () => battle.t >= TIMES.ende && openReceipt(),
};

// Ohne das andere Handy geht es gerade nicht weiter
const waiting = () =>
  (battle.phase === 'karte' && (battle.ready[0] || battle.asked)) ||
  (battle.phase === 'spiel' && (!!battle.mine || !!game().waiting?.())) ||
  (battle.phase === 'fazit' && battle.t > TIMES.fazit);

export function updateMatch(dt) {
  battle.dt = dt;
  battle.t += dt;
  if (net?.state === 'spiel') {
    const silent = Date.now() - net.line.heard;
    battle.lost = !net.line.up || silent > LOST_AFTER;
    battle.waitT = waiting() ? battle.waitT + dt : 0;
    const slow = battle.phase === 'spiel' && battle.mine ? patience() : 0;
    if (silent > GONE_AFTER * 1000 || battle.waitT > GONE_AFTER + slow) {
      endMatch('weg');
      return;
    }
  }
  TICK[battle.phase]?.();
}

// kurz in einer anderen App: Das Gegenüber soll wissen, warum nichts kommt
document.addEventListener('visibilitychange', () => {
  if (net?.state === 'spiel') net.line.quick({ t: 'kurz', z: battle.draw, weg: document.hidden });
});

setMatch({
  begin() {
    setBattle(newMatch());
    if (isHost()) nextRound();
  },
  receive,
  stop,
});
