// «Schlag mich»-Link: Spiel, Name und Punkte stehen im Link. Wer ihn öffnet, landet direkt im Spiel und sieht das Ziel.
// Der Link ist nur zum Spass, in die Rangliste kommt dadurch nichts.
import { $ } from '../kern/dom.js';
import { confetti, showBanner } from '../kern/effekte.js';
import { champ, games, mode } from '../kern/zustand.js';
import { arpeggio } from '../ton/ton.js';
import { nameProblem } from '../rangliste/namen.js';
import { pickMode } from './auswahl.js';

const LIVE = 'https://sibop-mur.github.io/beddlrush/';
// bei Claude hat das Spiel keine eigene Adresse, die man verschicken könnte
const PAGE = /claude/.test(location.hostname) ? LIVE : location.href.split('#')[0];
const FORMAT = /^#ziel=(band|wagen|duell|kampf)-(.*)-(\d{1,7})$/;

let goal = null; // { m: Spiel, n: Name oder '', s: Punkte, hit: schon überholt }

export const challengeLink = (m, n, s) =>
  `${PAGE}#ziel=${m}-${encodeURIComponent(n).replace(/[!'()*.~]/g, x => '%' + x.charCodeAt(0).toString(16))}-${s}`;

// Der Name kommt von aussen: kürzen und prüfen wie jeden anderen
function cleanName(raw) {
  try {
    const n = [...decodeURIComponent(raw).replace(/\p{C}/gu, '').trim()].slice(0, 12).join('');
    return nameProblem(n) ? '' : n;
  } catch (e) {
    return '';
  }
}

// Seite wurde über einen «Schlag mich»-Link geöffnet
export function openChallenge() {
  const [, m, n, s] = FORMAT.exec(location.hash) || [];
  if (!m || !+s) return false;
  // nicht mitten in einer Runde oder in einem Duell
  const free = !$('modes').hidden || (!$('ov').hidden && !games[mode].paused());
  if (!free || !$('duW').hidden) return false;
  if (games[m].available && !games[m].available()) return false;
  goal = { m, n: cleanName(n), s: +s, hit: false };
  pickMode(m); // zeigt über showOverlay auch das Ziel
  return true;
}

// In jedem Bild: Ist das Ziel gerade überholt?
export function watchGoal() {
  if (!goal || goal.hit || goal.m !== mode || !games[mode].playing()) return;
  if ((mode === 'kampf' && champ.net) || games[mode].result().s <= goal.s) return;
  goal.hit = true;
  (games[mode].banner ?? showBanner)(goal.n ? `${goal.n} geschlagen!` : 'Ziel geschlagen!');
  confetti();
  arpeggio([659, 880, 1109, 1319], 90, 0.06);
}

function goalText(pts) {
  const { n, s } = goal;
  if (pts === undefined) {
    return n ? `${n} hat ${s} Punkte. Schaffst du mehr?` : `Schaffst du mehr als ${s} Punkte?`;
  }
  if (pts > s) return `${n || 'Ziel'} geschlagen (${s})! Schick den Link zurück.`;
  const more = s - pts + 1;
  return `Noch ${more} ${more === 1 ? 'Punkt' : 'Punkte'}, dann hast du ${n || 'das Ziel'} geschlagen (${s})`;
}

// Ziel im Start- oder Schlussfenster. pts: Punkte der Runde, am Start keine. Ergibt true, wenn es geschlagen ist
export function showGoal(pts) {
  const on = goal?.m === mode;
  $('goal').hidden = !on;
  if (!on) return false;
  const won = pts > goal.s;
  $('goal').textContent = goalText(pts);
  $('goal').className = won ? 'win' : '';
  if (won) {
    goal = null;
    if (FORMAT.test(location.hash)) history.replaceState(null, '', location.href.split('#')[0]);
  }
  return won;
}

// Text zum Verschicken, won: hat gerade selber ein Ziel geschlagen
export const challengeText = ({ pts, detail, won }, m, n) => {
  const what = `im ${games[m].name} ${pts} Punkte geholt (${detail})`;
  return `${won ? `Geschlagen! Ich habe ${what}. Und jetzt du:` : `Ich habe ${what}. Schaffst du mehr?`} ${challengeLink(m, n, pts)}`;
};
