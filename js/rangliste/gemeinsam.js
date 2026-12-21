// Gemeinsame Rangliste: bei Claude über db, auf der eigenen Website über Supabase
import { mode } from '../kern/zustand.js';
import { CHARS } from '../fortschritt/profil.js';
import { localTops } from './geraet.js';
import { renderTop } from './anzeige.js';

// reichen die Punkte für die Rangliste auf dem Gerät oder für die gemeinsame?
export function qualifies(pts) {
  const l = localTops[mode].list;
  const g = currentBoard();
  return pts > 0 && (l.length < 10 || pts > l[l.length - 1].s || (g.on && g.write && pts > g.mine));
}

const newBoard = write => ({
  on: false,
  me: null,
  write,
  rows: null,
  state: 'off',
  mine: 0,
  saved: '',
  save: null,
  refresh: null,
});

// Wägelirase hat eine eigene Tabelle (nur auf der eigenen Website), das geheime Spiel noch keine gemeinsame Rangliste
export const boards = { band: newBoard(true), wagen: newBoard(true), duell: newBoard(false) };
export const currentBoard = () => boards[mode];

export const cleanRow = (id, x) => ({
  id: String(id),
  n: String(x.n || 'Anonym').slice(0, 12),
  s: Math.max(0, Math.floor(+x.s || 0)),
  b: Math.floor(+x.b || 0),
  c: CHARS[x.c] ? x.c : 'nuss',
});

export function setRows(list, g) {
  g.rows = list.filter(e => e.s > 0).sort((a, b) => b.s - a.s);
  const m = g.rows.find(e => e.id === g.me);
  if (m) g.mine = Math.max(g.mine, m.s);
  renderTop();
}

export function saveOnline(entry) {
  const g = currentBoard();
  if (!g.on || !g.write) return;
  if (entry.s <= g.mine) {
    g.saved = `In der gemeinsamen Rangliste zählt dein bester Score (${g.mine}).`;
    return;
  }
  if (!g.save) return;
  g.mine = entry.s;
  g.saved = 'Wird gespeichert …';
  g.save(entry)
    .then(() => {
      g.saved = 'Dein Score ist in der gemeinsamen Rangliste.';
      renderTop();
    })
    .catch(err => {
      if (err && err.code === 'invalid_argument') g.write = false;
      g.saved = 'Speichern hat nicht geklappt. Dein Score ist auf diesem Gerät gespeichert.';
      renderTop();
    });
}
