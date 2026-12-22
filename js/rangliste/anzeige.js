// Rangliste anzeigen: gemeinsame oder dieses Gerät
import { $ } from '../kern/dom.js';
import { mode, band } from '../kern/zustand.js';
import { CHARS } from '../fortschritt/profil.js';
import { lastEntry, localTops } from './geraet.js';
import { currentBoard } from './gemeinsam.js';
import { drawCharIcon } from '../zeichnen/figuren.js';

// Anzahl Zeilen: im Fenster und im Ausschnitt am Rundenende
const FULL_ROWS = 20;
const END_ROWS = 5;

function rankRow(i, e, me) {
  const li = document.createElement('li');
  if (me) li.className = 'me';
  const r = document.createElement('span');
  r.textContent = i + 1 + '.';
  const c = document.createElement('canvas');
  c.width = c.height = 44;
  drawCharIcon(c, CHARS[e.c] ? e.c : 'nuss', false, {}); // ohne eigenes Outfit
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

// Ausschnitt am Rundenende: die besten 5 und der eigene Platz, dazu wen man als Nächstes schlagen kann
let roundPts = -1; // Punkte der letzten Runde, -1 = kein Rundenende

export function showEndRank(pts) {
  roundPts = pts;
  renderEndRank();
}

function renderEndRank() {
  $('endR').hidden = roundPts < 0;
  if (roundPts < 0) return;
  const ol = $('endTop');
  const hint = $('endHint');
  const g = currentBoard();
  ol.textContent = hint.textContent = '';
  $('endNote').textContent = g.on ? g.saved : '';
  $('endAll').textContent = g.on ? `Top ${FULL_ROWS} ansehen` : 'Ganze Rangliste ansehen';
  if (g.on && !g.rows) {
    addNote(ol, g.state === 'loading' ? 'Rangliste lädt …' : 'Die gemeinsame Rangliste ist gerade nicht erreichbar.');
    return;
  }
  const others = g.on ? g.rows.filter(e => e.id !== g.me) : localTops[mode].list.filter((e, i) => i !== lastEntry);
  const best = g.on ? Math.max(g.mine, roundPts) : roundPts;
  const place = others.filter(e => e.s >= best).length;
  const me = { n: 'Du', s: best, c: band.char };
  const list = best > 0 ? [...others.slice(0, place), me, ...others.slice(place)] : others;
  if (!list.length) addNote(ol, 'Noch niemand eingetragen. Sei die erste Person!');
  list.slice(0, END_ROWS).forEach((e, i) => ol.append(rankRow(i, e, e === me)));
  if (best <= 0) return;
  if (place >= END_ROWS) ol.append(rankRow(place, me, true));
  const next = others[place - 1];
  hint.textContent = next ? `Schlag ${next.n} (${next.s}) für Platz ${place}!` : 'Platz 1! Kannst du ihn verteidigen?';
}

export function renderTop() {
  renderFullRank();
  renderEndRank();
}

function renderFullRank() {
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
    else g.rows.slice(0, FULL_ROWS).forEach((e, i) => ol.append(rankRow(i, e, e.id === g.me)));
    if (g.rows && g.me && !g.rows.slice(0, FULL_ROWS).some(e => e.id === g.me)) {
      const k = g.rows.findIndex(e => e.id === g.me);
      if (k >= FULL_ROWS) ol.append(rankRow(k, g.rows[k], true));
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
  loc.forEach((e, i) => ol.append(rankRow(i, e, i === lastEntry)));
}

// angezeigte Liste: all = gemeinsame, dev = dieses Gerät
let rankView = 'dev';

export function setView(v) {
  rankView = v;
  $('tAll').setAttribute('aria-pressed', v === 'all');
  $('tDev').setAttribute('aria-pressed', v === 'dev');
  renderTop();
}
