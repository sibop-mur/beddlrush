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

export function setModeUI() {
  const g = games[mode];
  $('scoreL').textContent = g.before;
  $('scoreU').textContent = g.after;
  $('frzStat').hidden = !g.showsFreeze;
  renderHelp(g.name, g.help);
}

export function showModes() {
  if (games[mode].playing()) return;
  $('ov').hidden = true;
  $('duel').hidden = $('champ').hidden = true;
  $('modes').hidden = false;
  drawModePreviews();
  refreshCrates();
}

export function pickMode(m) {
  const g = games[m];
  if (g.available && !g.available()) return;
  unlockAudio();
  setMode(m);
  setModeUI();
  $('modes').hidden = true;
  $('duel').hidden = $('champ').hidden = true;
  clearLastEntry();
  g.reset();
  buildPick();
  showOverlay(g.name, g.intro, "Los geht's", true);
}
