// Gemeinsame Rangliste: bei Claude über db, auf der eigenen Website über Supabase
import { loadJSON, storeJSON } from '../kern/speicher.js';
import { mode } from '../kern/zustand.js';
import { CHARS } from '../fortschritt/profil.js';
import { localTops } from './geraet.js';
import { renderTop } from './anzeige.js';
import { isRude } from './namen.js';

// reichen die Punkte für die Rangliste auf dem Gerät oder für die gemeinsame?
export function qualifies(pts) {
  const l = localTops[mode].list;
  const g = currentBoard();
  return pts > 0 && (l.length < 10 || pts > l[l.length - 1].s || (g.on && g.write && pts > g.mine));
}

const newBoard = () => ({
  on: false,
  me: null,
  write: true,
  rows: null,
  state: 'off',
  mine: 0,
  saved: '',
  save: null,
  rename: null,
  sending: false,
  timer: 0,
  refresh: null,
});

// Jedes Spiel hat eine eigene Tabelle. Bei Claude gibt es nur jene vom Bandgumper,
// Chassechampf hat vorerst nur die Liste auf dem Gerät.
export const boards = { band: newBoard(), wagen: newBoard(), duell: newBoard(), kampf: newBoard() };
export const currentBoard = () => boards[mode];

export const cleanRow = (id, x) => ({
  id: String(id),
  n: isRude(x.n) ? 'Anonym' : String(x.n || 'Anonym').slice(0, 12),
  s: Math.max(0, Math.floor(+x.s || 0)),
  b: Math.floor(+x.b || 0),
  c: CHARS[x.c] ? x.c : 'nuss',
});

export function setRows(list, g) {
  g.rows = list.filter(e => e.s > 0).sort((a, b) => b.s - a.s);
  const m = g.rows.find(e => e.id === g.me);
  if (m) g.mine = Math.max(g.mine, m.s);
  // Rekord von früher, der nicht durchkam: jetzt nachholen
  const k = Object.keys(boards).find(b => boards[b] === g);
  if (pending[k] && m && m.s >= pending[k].s) setPending(k, null);
  else send(k);
  renderTop();
}

// Rekorde, die noch nicht in der gemeinsamen Rangliste stehen, je Spiel höchstens einer.
// Sie bleiben auch nach dem Schliessen erhalten und werden beim nächsten Besuch nachgeholt.
const PENDING = 'beddlrush-offen';
const pending = loadJSON(PENDING, {});
// Was noch wartet, zählt schon als eigener Rekord: ein schlechterer Score darf es nicht ersetzen
for (const m in pending) if (boards[m]) boards[m].mine = +pending[m].s || 0;
const RETRY = 32000; // die Datenbank nimmt pro Spieler alle 30 Sekunden einen Eintrag an
const MAX_TRIES = 4;

function setPending(m, entry) {
  if (entry) pending[m] = entry;
  else delete pending[m];
  storeJSON(PENDING, pending);
}

export function saveOnline(entry) {
  const g = currentBoard();
  if (!g.write || !g.save) return;
  if (entry.s <= g.mine) {
    g.saved = g.on ? `In der gemeinsamen Rangliste zählt dein bester Score (${g.mine}).` : '';
    return;
  }
  g.mine = entry.s;
  setPending(mode, entry);
  if (g.on) send(mode);
}

// Name in der gemeinsamen Rangliste ändern
export async function renameOnline(n) {
  const g = currentBoard();
  for (const m in pending) setPending(m, { ...pending[m], n }); // auch was noch wartet, in allen Spielen
  if (!g.on || !g.write || !g.rename) return;
  const ok = await g.rename(n).catch(() => false);
  if (!ok) g.saved = 'In der gemeinsamen Rangliste erscheint der neue Name mit deinem nächsten Rekord.';
  renderTop();
}

function sendLater(m, tries) {
  const g = boards[m];
  clearTimeout(g.timer);
  g.timer = setTimeout(() => {
    g.timer = 0;
    send(m, tries);
  }, RETRY);
}

async function send(m, tries = 1) {
  const g = boards[m];
  const entry = pending[m];
  if (!entry || g.sending || g.timer) return;
  g.sending = true;
  g.saved = 'Wird gespeichert …';
  try {
    await g.save(entry);
    g.saved = 'Dein Score ist in der gemeinsamen Rangliste.';
    // inzwischen noch ein Rekord oder ein neuer Name?
    if (pending[m] === entry) setPending(m, null);
    else sendLater(m, 1);
  } catch (err) {
    if (err?.code === 'invalid_argument') g.write = false;
    const final = err?.final || !g.write;
    if (final) setPending(m, null);
    if (final || tries >= MAX_TRIES) {
      g.saved = 'Speichern hat nicht geklappt. Dein Score ist auf diesem Gerät gespeichert.';
    } else {
      g.saved = 'Dein Score wird gleich in die gemeinsame Rangliste eingetragen.';
      sendLater(m, tries + 1);
    }
  }
  g.sending = false;
  renderTop();
}
