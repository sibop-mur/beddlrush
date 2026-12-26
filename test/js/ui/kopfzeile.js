// Kopfzeile: links der Weg zurück, rechts Shop und Ton. Während einer Runde stehen dort Punkte und Pause.
// Welche Knöpfe man sieht, regelt css/style.css über data-top (wahl, start, pause, spiel, battle) und die Klasse "fenster".
import { $ } from '../kern/dom.js';
import { games, mode } from '../kern/zustand.js';
import { soundOn } from '../ton/ton.js';
import { crateOpen } from '../kiste/ablauf.js';
import { showModes } from './auswahl.js';
import { closeRoom, closeMatchMenu } from './battlefenster.js';
import { INFO_WINDOWS, closeInfo } from './infofenster.js';
import { closeNews } from './neuigkeiten.js';
import { closeShop } from './shopfenster.js';
import { closeShareWindow } from './teilen.js';

const isOpen = id => !$(id).hidden;

// Fenster, aus denen der Zurück-Knopf (und Escape) einen Schritt zurück führt
export const CLOSE = {
  news: closeNews,
  shop: closeShop,
  shareW: closeShareWindow,
  ...Object.fromEntries(INFO_WINDOWS.map(id => [id, () => closeInfo(id)])),
  baM: closeMatchMenu,
  baW: closeRoom,
};
const openWindow = () => Object.keys(CLOSE).find(isOpen);

export function goBack() {
  const id = openWindow();
  if (id) CLOSE[id]();
  else showModes();
}

function place() {
  if (isOpen('modes')) return 'wahl';
  if (isOpen('baW')) return 'start';
  if (mode === 'battle') return 'battle';
  if (!isOpen('ov')) return 'spiel';
  return games[mode].paused() ? 'pause' : 'start';
}

// Musik zu dem, was gerade zu sehen ist: jedes Spiel hat seine eigene, im Menü läuft eine zum Schlendern, in der Pause keine
export function trackNow() {
  if (document.hidden || !$('intro').hidden || crateOpen()) return '';
  if (games[mode].playing()) return games[mode].track();
  return ['wahl', 'start'].includes(place()) ? 'menu' : '';
}

let shown = '';

// In jedem Bild: passt die Kopfzeile noch zu dem, was gerade offen ist?
export function updateTop() {
  const at = place();
  const win = !!openWindow();
  const now = [at, win, soundOn].join();
  if (now === shown) return;
  shown = now;
  const el = document.querySelector('header');
  el.dataset.top = at;
  el.classList.toggle('fenster', win);
  $('back').querySelector('span').textContent = win ? 'Zurück' : 'Spiele';
  $('back').setAttribute('aria-label', win ? 'Zurück' : 'Zurück zur Spielauswahl');
  $('sound').setAttribute('aria-pressed', soundOn);
}
