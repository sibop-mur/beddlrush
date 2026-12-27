// Start-, Pause- und Schlussfenster
import { $ } from '../kern/dom.js';
import { confetti } from '../kern/effekte.js';
import { band, games, mode } from '../kern/zustand.js';
import { waitingChars } from '../fortschritt/profil.js';
import { earnStamps } from '../fortschritt/maerkli.js';
import { lineAvailable } from '../battle/leitung.js';
import { shopGoal } from '../fortschritt/shop.js';
import { qualifies, currentBoard } from '../rangliste/gemeinsam.js';
import { renderTop, showBest } from '../rangliste/anzeige.js';
import { buildPick } from './figurenwahl.js';
import { hideName, offerEntry } from './namensfeld.js';
import { shopLabel } from './shopfenster.js';
import { prepareShare } from './teilen.js';
import { showGoal } from './forderung.js';
import { showCountries } from './laenderwahl.js';
import { refreshCrates, showRoundStamps } from './maerklikarte.js';

function renderRoundGoals(rec, win, money) {
  const L = rec ? [[rec, win]] : [];
  if (money) L.push([money, money.startsWith('Im Shop')]);
  renderGoals(L);
}

function renderGoals(lines) {
  const el = $('prog');
  el.textContent = '';
  for (const [t, win] of lines) {
    const d = document.createElement('div');
    if (win) d.className = 'win';
    d.textContent = t;
    el.append(d);
  }
  el.hidden = !lines.length;
}

// Rundenende in jedem Spiel: neue Figuren, Rangliste und das nächste Ziel anzeigen
// detail: wie weit man kam, money: Zeile zu den Rappen, sonst das nächste Ziel im Shop
export function endRound({ title, text = '', pts, detail, coins, goal, record, money = shopGoal() }) {
  const { b } = games[mode].result();
  const stamps = earnStamps(mode, b, { record, char: band.char });
  const qual = qualifies(pts);
  currentBoard().saved = '';
  const lines = [text];
  if (qual) lines.push('Das reicht für die Rangliste!');
  if (waitingChars().length) {
    lines.push('Ziel geschafft: Eine goldene Kiste wartet auf dich!');
    confetti();
  }
  buildPick();
  showOverlay(title, lines.join(' ').trim(), 'Nochmal', true);
  $('endPts').querySelector('b').textContent = pts;
  $('endPts').querySelector('span').textContent = `${detail} · ${coins} Rp`;
  $('endPts').hidden = false;
  if (qual) offerEntry();
  // am Rundenende steht die Rangliste vor der Figur
  $('menu').before($('figB'));
  showBest(pts);
  renderRoundGoals(goal, record, money);
  refreshCrates();
  showRoundStamps(stamps);
  prepareShare({ pts, detail, record, won: showGoal(pts) });
}

export function showPause(text) {
  showOverlay('Pause', text, 'Weiter', false);
  $('quit').hidden = false;
}

export function showOverlay(t, p, btn, pick) {
  shopLabel();
  renderGoals([]);
  $('ovT').textContent = t;
  $('ovP').textContent = p;
  if (btn === 'Weiter') $('goal').hidden = true;
  else showGoal();
  $('go').textContent = btn;
  $('figB').hidden = !pick;
  hideName();
  showCountries(btn !== 'Weiter');
  // nur am Rundenende, siehe endRound
  $('share').hidden = $('endPts').hidden = true;
  $('quit').hidden = true;
  $('duoB').hidden = mode !== 'wagen' || btn === 'Weiter' || !lineAvailable();
  showBest(-1);
  showRoundStamps(null);
  $('goRow').before($('figB'));
  $('ov').hidden = false;
  $('ov').scrollTop = 0;
  const g = currentBoard();
  if (g.refresh) g.refresh();
  renderTop();
}
