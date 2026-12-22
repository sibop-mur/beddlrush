// Start-, Pause- und Schlussfenster
import { $, focusSoon } from '../kern/dom.js';
import { confetti } from '../kern/effekte.js';
import { newChars } from '../fortschritt/profil.js';
import { shopGoal } from '../fortschritt/shop.js';
import { dailyTasks, renderTasks } from '../fortschritt/aufgaben.js';
import { qualifies, currentBoard } from '../rangliste/gemeinsam.js';
import { renderTop } from '../rangliste/anzeige.js';
import { buildPick } from './figurenwahl.js';
import { shopLabel } from './shopfenster.js';
import { prepareShare } from './teilen.js';

function renderRoundGoals(rec, win) {
  const D = dailyTasks();
  const n = D.tasks.filter(t => t.done).length;
  const g = shopGoal();
  const L = rec ? [[rec, win]] : [];
  if (g) L.push([g, g.startsWith('Im Shop')]);
  L.push([n === 3 ? 'Alle Tagesaufgaben erledigt!' : `Tagesaufgaben: ${n}/3 erledigt`, n === 3]);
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

// Rundenende in jedem Spiel: neue Figuren, Rangliste und das nächste Ziel anzeigen (detail: kurzer Text fürs Teilen)
export function endRound({ title, text, pts, detail, before = [], goal, record }) {
  const neu = newChars(before);
  const qual = qualifies(pts);
  currentBoard().saved = '';
  if (qual) text += ' Das reicht für die Rangliste!';
  if (neu.length) {
    text += ` Neu freigeschaltet: ${neu.join(', ')}!`;
    confetti();
  }
  buildPick();
  showOverlay(title, text, 'Nochmal', true, qual);
  renderRoundGoals(goal, record);
  prepareShare({ pts, detail, record });
}

export function showPause(text) {
  showOverlay('Pause', text, 'Weiter', false, false);
}

export function showOverlay(t, p, btn, pick, name) {
  shopLabel();
  renderGoals([]);
  renderTasks();
  $('ovT').textContent = t;
  $('ovP').textContent = p;
  $('go').textContent = btn;
  $('pick').hidden = !pick;
  $('nameF').hidden = !name;
  $('share').hidden = true; // nur am Rundenende, siehe endRound
  $('back').hidden = btn === 'Weiter';
  $('ov').hidden = false;
  const g = currentBoard();
  if (g.refresh) g.refresh();
  renderTop();
  if (name) focusSoon('name');
}
