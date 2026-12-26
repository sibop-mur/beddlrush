// Einzeltest, nur auf der Testseite: Knopf in der Spielauswahl, mit dem man jedes Mini-Spiel von BeddlBattle direkt starten kann.
// js/start.js lädt diese Datei nur, wenn in config.js einzeltest: true steht
import { $ } from '../kern/dom.js';
import { battle } from '../kern/zustand.js';
import { KEYS, button, el } from './bausteine.js';
import { openList } from './fenster.js';

document.head.append(el('link', { rel: 'stylesheet', href: 'css/einzeltest.css' }));

const enter = button('.modetest#etB', '', openList);
enter.append(el('b', { textContent: 'Einzeltest' }), `Jedes der ${KEYS.length} Mini-Spiele direkt starten`);
$('mgrid').after(enter);

// Wer ein Spiel gegen den Computer aufgibt, will vermutlich ein anderes testen
$('baMX').addEventListener('click', () => battle.solo && openList());
