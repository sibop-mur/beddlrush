// Fenster Rangliste, Tagesaufgaben und Anleitung: halten das Startmenü kurz
import { $, focusSoon } from '../kern/dom.js';

export const INFO_WINDOWS = ['rankW', 'taskW', 'helpW'];

const okButton = id => $(id).querySelector('.ok');

export function openInfo(id) {
  $(id).hidden = false;
  $(id).scrollTop = 0; // oben anfangen, sonst springt der Fokus zum Knopf ganz unten
  setTimeout(() => okButton(id).focus({ preventScroll: true }), 50);
}

export function closeInfo(id) {
  $(id).hidden = true;
  focusSoon('go', 0, { preventScroll: true });
}

// Anleitung: Abschnitte als [Titel, [Zeilen]]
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
      li.textContent = line;
      ul.append(li);
    }
    el.append(h, ul);
  }
}
