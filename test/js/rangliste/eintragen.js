// Resultat eintragen: immer auf dem Gerät, bei einem neuen eigenen Rekord auch in der gemeinsamen Rangliste
import { load, store } from '../kern/speicher.js';
import { band, games, mode } from '../kern/zustand.js';
import { addTop, localTops, renameLast } from './geraet.js';
import { renameOnline, saveOnline } from './gemeinsam.js';
import { renderTop } from './anzeige.js';
import { nameProblem } from './namen.js';

const NAME = 'beddlrush-name';

export function savedName() {
  const n = (load(NAME) || load('kassensprung-name', '')).trim();
  return nameProblem(n) ? '' : n;
}

// Wer sich schon einmal eingetragen hat, wird wiedererkannt und muss den Namen nicht mehr eingeben
export const knownName = () => (Object.values(localTops).some(t => t.list.length) ? savedName() : '');

// Claude lädt die Seite nach einer Änderung neu und stellt Bandgumper samt Schlussfenster wieder her:
// dieselbe Runde darf dann nicht nochmals in die Rangliste
export const alreadyEntered = () => mode === 'band' && !!band.entered;

export function enterResult(n) {
  const res = games[mode].result();
  const entry = { n, s: res.s, c: band.char, d: Date.now() };
  store(NAME, n);
  addTop({ ...entry, b: res.b });
  if (mode === 'band') band.entered = true;
  saveOnline({ ...entry, b: res.onlineB ?? res.b });
  renderTop();
}

// Name nach dem Eintragen ändern: gilt für diesen Eintrag und alle künftigen
export function renameResult(n) {
  if (n === load(NAME)) return;
  store(NAME, n);
  renameLast(n);
  renameOnline(n);
  renderTop();
}
