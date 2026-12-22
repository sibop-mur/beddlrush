// Fenster "Was ist neu"
import { $, focusSoon } from '../kern/dom.js';
import { store } from '../kern/speicher.js';

// erscheint einmal pro Version automatisch
export const NEWS_VERSION = '3.2';

// Versionsnummer an allen Stellen aus NEWS_VERSION, damit Link und Fenster nie auseinanderlaufen
$('newsLink').textContent = 'Was ist neu? · Version ' + NEWS_VERSION;
document.querySelector('#newsT .ver').textContent = NEWS_VERSION;

export function showNews() {
  $('news').hidden = false;
  $('news').scrollTop = 0; // oben anfangen, sonst springt der Fokus zum Knopf ganz unten
  focusSoon('newsOk', 50, { preventScroll: true });
}

export function closeNews() {
  $('news').hidden = true;
  store('beddlrush-news', NEWS_VERSION);
}
