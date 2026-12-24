// Start-, Pause- und Schlussfenster
import { $ } from '../kern/dom.js';
import { confetti } from '../kern/effekte.js';
import { band, games, mode } from '../kern/zustand.js';
import { waitingChars } from '../fortschritt/profil.js';
import { earnStamps } from '../fortschritt/maerkli.js';
import { shopGoal } from '../fortschritt/shop.js';
import { qualifies, currentBoard } from '../rangliste/gemeinsam.js';
import { renderTop, showEndRank } from '../rangliste/anzeige.js';
import { buildPick } from './figurenwahl.js';
import { hideName, offerEntry } from './namensfeld.js';
import { shopLabel } from './shopfenster.js';
import { prepareShare } from './teilen.js';
import { showGoal } from './forderung.js';
import { showCountries } from './laenderwahl.js';
import { refreshCrates, showRoundStamps } from './maerklikarte.js';

function renderRoundGoals(rec, win) {
  const g = shopGoal();
  const L = rec ? [[rec, win]] : [];
  if (g) L.push([g, g.startsWith('Im Shop')]);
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

// Rundenende in jedem Spiel: neue Figuren, Rangliste und das nächste Ziel anzeigen (detail: wie weit man kam)
export function endRound({ title, text = '', pts, detail, coins, goal, record }) {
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
  $('endPts').hidden = $('homeB').hidden = false;
  if (qual) offerEntry();
  // am Rundenende steht die Rangliste vor der Figur
  $('menu').before($('figB'));
  showEndRank(pts);
  renderRoundGoals(goal, record);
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
  $('share').hidden = $('homeB').hidden = $('endPts').hidden = true;
  $('duB').hidden = btn === 'Weiter' || !games[mode].canDuel?.();
  $('quit').hidden = $('duStop').hidden = true;
  showEndRank(-1);
  showRoundStamps(null);
  $('goRow').before($('figB'));
  $('ov').hidden = false;
  $('ov').scrollTop = 0;
  const g = currentBoard();
  if (g.refresh) g.refresh();
  renderTop();
}
