// Fenster "Was ist neu"
import { $, focusSoon } from '../kern/dom.js';
import { store } from '../kern/speicher.js';

// erscheint einmal pro Version automatisch
export const NEWS_VERSION = '2.5';

// Versionsnummer an allen Stellen aus NEWS_VERSION, damit Link und Fenster nie auseinanderlaufen
$('newsLink').textContent = 'Was ist neu? · Version ' + NEWS_VERSION;
document.querySelector('#newsT .ver').textContent = NEWS_VERSION;

export function showNews() {
  $('news').hidden = false;
  focusSoon('newsOk');
}

export function closeNews() {
  $('news').hidden = true;
  store('beddlrush-news', NEWS_VERSION);
}
