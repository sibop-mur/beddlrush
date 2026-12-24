// Fenster Rangliste, Anleitung, Märkli-Karte und Figur: halten das Startmenü kurz
import { $, focusSoon } from '../kern/dom.js';

export const INFO_WINDOWS = ['rankW', 'helpW', 'maW', 'figW'];

const okButton = id => $(id).querySelector('.ok');

export function openInfo(id) {
  $(id).hidden = false;
  $(id).scrollTop = 0; // oben anfangen, sonst springt der Fokus zum Knopf ganz unten
  setTimeout(() => okButton(id).focus({ preventScroll: true }), 50);
}

export function closeInfo(id) {
  $(id).hidden = true;
  focusSoon($('modes').hidden ? 'go' : 'maC', 0, { preventScroll: true });
}

// Anleitung: Abschnitte als [Titel, [Zeilen]]; eine Zeile ist Text oder ein Link { text, href }
export function renderHelp(name, sections) {
  $('helpT').textContent = name;
  const el = $('help');
  el.textContent = '';
  for (const [title, lines] of sections) {
    const h = document.createElement('h3');
    h.textContent = title;
    const ul = document.createElement('ul');
    for (const line of lines) {
      const li = document.createElement('li');
      if (line.href) {
        const a = document.createElement('a');
        a.href = line.href;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = line.text;
        li.append(a);
      } else li.textContent = line;
      ul.append(li);
    }
    el.append(h, ul);
  }
}
