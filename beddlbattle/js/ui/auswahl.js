// Spielauswahl
import { $ } from '../kern/dom.js';
import { mode, setMode, games } from '../kern/zustand.js';
import { unlockAudio } from '../ton/ton.js';
import { clearLastEntry } from '../rangliste/geraet.js';
import { drawModePreviews } from './vorschau.js';
import { showOverlay } from './fenster.js';
import { renderHelp } from './infofenster.js';
import { refreshCrates } from './maerklikarte.js';
import { buildPick } from './figurenwahl.js';
import { shopLabel } from './shopfenster.js';

export function setModeUI() {
  const g = games[mode];
  $('scoreL').textContent = g.before;
  $('scoreU').textContent = g.after;
  $('frzStat').hidden = !g.showsFreeze;
  renderHelp(g.name, g.help);
}

// Unter jedem Spiel steht der eigene Rekord, vor der ersten Runde worum es geht
function showRecords() {
  for (const el of document.querySelectorAll('#mgrid small')) {
    const best = games[el.parentElement.dataset.m].best();
    el.textContent = best ? `Rekord: ${best}` : el.dataset.text;
    el.classList.toggle('best', !!best);
  }
}

export function showModes() {
  if (games[mode].playing()) return;
  $('ov').hidden = true;
  $('duel').hidden = true;
  $('modes').hidden = false;
  $('modes').scrollTop = 0;
  showRecords();
  drawModePreviews();
  refreshCrates();
  shopLabel();
}

export function pickMode(m) {
  const g = games[m];
  if (g.available && !g.available()) return;
  unlockAudio();
  setMode(m);
  setModeUI();
  $('modes').hidden = true;
  $('duel').hidden = true;
  clearLastEntry();
  g.reset();
  buildPick();
  // eigenes Startfenster (Warteraum im BeddlBattle)
  if (g.open) {
    g.open();
    return;
  }
  showOverlay(g.name, g.intro, "Los geht's", true);
}
