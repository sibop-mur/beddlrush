// Rangliste anzeigen: gemeinsame oder dieses Gerät
import { $ } from '../kern/dom.js';
import { mode } from '../kern/zustand.js';
import { CHARS } from '../fortschritt/profil.js';
import { lastEntry, localTops } from './geraet.js';
import { currentBoard } from './gemeinsam.js';
import { drawCharIcon } from '../zeichnen/figuren.js';

function rankRow(i, e, me) {
  const li = document.createElement('li');
  if (me) li.className = 'me';
  const r = document.createElement('span');
  r.textContent = i + 1 + '.';
  const c = document.createElement('canvas');
  c.width = c.height = 44;
  drawCharIcon(c, e.c, false);
  const n = document.createElement('span');
  n.textContent = e.n;
  const b = document.createElement('b');
  b.textContent = e.s;
  li.append(r, c, n, b);
  return li;
}

function addNote(ol, t) {
  const li = document.createElement('li');
  li.className = 'empty';
  li.style.display = 'block';
  li.textContent = t;
  ol.append(li);
}

export function renderTop() {
  const ol = $('top');
  const note = $('gNote');
  const g = currentBoard();
  const loc = localTops[mode].list;
  ol.textContent = '';
  note.hidden = true;
  $('tabs').hidden = !g.on;
  if (rankView === 'all' && g.on) {
    if (g.state === 'loading' && !g.rows) addNote(ol, 'Rangliste lädt …');
    else if ((g.state === 'slow' || g.state === 'err') && !g.rows) {
      addNote(ol, 'Die gemeinsame Rangliste ist gerade nicht erreichbar.');
    } else if (!g.rows || !g.rows.length) addNote(ol, 'Noch niemand eingetragen. Sei die erste Person!');
    else g.rows.slice(0, 10).forEach((e, i) => ol.append(rankRow(i, e, e.id === g.me)));
    if (g.rows && g.me && !g.rows.slice(0, 10).some(e => e.id === g.me)) {
      const k = g.rows.findIndex(e => e.id === g.me);
      if (k >= 10) ol.append(rankRow(k, g.rows[k], true));
    }
    if (!g.write) {
      note.textContent =
        'Du kannst die Rangliste ansehen, aber nicht eintragen. Deine Scores landen unter „Dieses Gerät“.';
      note.hidden = false;
    } else if (g.saved) {
      note.textContent = g.saved;
      note.hidden = false;
    }
    return;
  }
  if (!loc.length) {
    addNote(ol, 'Noch keine Einträge. Spiel die erste Runde!');
    return;
  }
  loc.forEach((e, i) => ol.append(rankRow(i, { ...e, c: CHARS[e.c] ? e.c : 'nuss' }, i === lastEntry)));
}

// angezeigte Liste: all = gemeinsame, dev = dieses Gerät
let rankView = 'dev';

export function setView(v) {
  rankView = v;
  $('tAll').setAttribute('aria-pressed', v === 'all');
  $('tDev').setAttribute('aria-pressed', v === 'dev');
  renderTop();
}
