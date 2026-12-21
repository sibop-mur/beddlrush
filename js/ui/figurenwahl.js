// Figur wählen
import { $ } from '../kern/dom.js';
import { band } from '../kern/zustand.js';
import { CHARS, isUnlocked } from '../fortschritt/profil.js';
import { drawCharIcon } from '../zeichnen/figuren.js';

export function buildPick() {
  const el = $('pick');
  el.textContent = '';
  for (const k of Object.keys(CHARS)) {
    const ch = CHARS[k];
    const ok = isUnlocked(k);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pc';
    b.dataset.c = k;
    b.disabled = !ok;
    b.setAttribute('aria-pressed', !!band && band.char === k);
    const c = document.createElement('canvas');
    c.width = c.height = 104;
    drawCharIcon(c, k, !ok);
    const n = document.createElement('span');
    n.textContent = ch.n;
    b.append(c, n);
    if (!ok) {
      const s = document.createElement('small');
      s.textContent = ch.req;
      b.append(s);
    }
    b.addEventListener('click', () => {
      if (isUnlocked(k)) setChar(k);
    });
    el.append(b);
  }
}

export function setChar(t) {
  if (!isUnlocked(t)) t = 'nuss';
  band.char = t;
  document.querySelectorAll('#pick .pc').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === t));
}
