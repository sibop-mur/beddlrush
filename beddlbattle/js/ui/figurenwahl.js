// Figur wählen
import { $ } from '../kern/dom.js';
import { band, games, mode } from '../kern/zustand.js';
import { CHARS, isUnlocked, waitingChars } from '../fortschritt/profil.js';
import { drawCharIcon } from '../zeichnen/figuren.js';

const howTo = k => {
  if (CHARS[k].crate) return 'steckt nur in der Kiste';
  return waitingChars().includes(k) ? 'wartet in der goldenen Kiste' : CHARS[k].req;
};

const noteOf = k => games[mode]?.charNote?.(k) || '';

// Knopf im Startfenster: die gewählte Figur, was sie kann und wie viele man schon hat
function showChosen() {
  const el = $('figB');
  const all = Object.keys(CHARS);
  const mine = all.filter(isUnlocked).length;
  drawCharIcon(el.querySelector('canvas'), band.char, false);
  el.querySelector('span b').textContent = CHARS[band.char].n;
  el.querySelector('span small').textContent = noteOf(band.char);
  el.querySelector('em small').textContent = `${mine} von ${all.length}`;
  el.setAttribute('aria-label', `Figur wechseln, gewählt: ${CHARS[band.char].n}`);
  $('figC').textContent = `${mine} von ${all.length} gesammelt`;
}

// Zeile unter den Figuren: Name, bei gesperrten auch, wie man sie bekommt, sonst was sie in diesem Spiel besonders kann
function showCharName(k) {
  const el = $('pickN');
  const b = document.createElement('b');
  b.textContent = CHARS[k].n;
  el.textContent = '';
  el.append(b);
  const note = isUnlocked(k) ? noteOf(k) : howTo(k);
  if (note) el.append(': ' + note);
}

export function buildPick() {
  const el = $('pick');
  el.textContent = '';
  for (const k of Object.keys(CHARS)) {
    const ch = CHARS[k];
    const ok = isUnlocked(k);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = ok ? 'pc' : 'pc locked';
    b.dataset.c = k;
    b.setAttribute('aria-label', ok ? ch.n : `${ch.n}, gesperrt: ${howTo(k)}`);
    b.setAttribute('aria-pressed', !!band && band.char === k);
    const c = document.createElement('canvas');
    c.width = c.height = 104;
    drawCharIcon(c, k, !ok);
    b.append(c);
    b.addEventListener('click', () => {
      if (isUnlocked(k)) setChar(k);
      else showCharName(k);
    });
    el.append(b);
  }
  if (!band) return;
  showCharName(band.char);
  showChosen();
}

export function setChar(t) {
  if (!isUnlocked(t)) t = 'nuss';
  band.char = t;
  document.querySelectorAll('#pick .pc').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === t));
  showCharName(t);
  showChosen();
}
