// Märkli-Karte: am Rundenende, in der Spielauswahl und als eigenes Fenster, dazu der Weg zum Harass
import { $ } from '../kern/dom.js';
import { band, games } from '../kern/zustand.js';
import { CHARS, profile, saveProfile, waitingChars, lockedChars } from '../fortschritt/profil.js';
import { CARD_SIZE, MAX_PER_ROUND, RECORD_BONUS, RULES } from '../fortschritt/maerkli.js';
import { LEVELS, crateCount } from '../harass/inhalt.js';
import { openCrates } from '../harass/ablauf.js';
import { buildPick, setChar } from './figurenwahl.js';
import { shopLabel } from './shopfenster.js';
import { closeInfo, openInfo } from './infofenster.js';

// Reihe mit Märkli; ab Nummer "from" kleben sie eins nach dem anderen auf
function fillStamps(el, count, from = count) {
  el.textContent = '';
  for (let k = 0; k < CARD_SIZE; k++) {
    const i = document.createElement('i');
    if (k < count) i.className = 'on';
    if (k < count && k >= from) {
      i.classList.add('neu');
      i.style.animationDelay = `${0.35 + (k - from) * 0.16}s`;
    }
    el.append(i);
  }
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', `${count} von ${CARD_SIZE} Märkli`);
}

const crateLabel = () => {
  const n = crateCount();
  const golden = waitingChars().length > 0;
  return { n, golden, text: (golden ? 'Goldenen Harass öffnen' : 'Harass öffnen') + (n > 1 ? ` (${n})` : '') };
};

// Knöpfe und Zähler überall auf den neusten Stand bringen
export function refreshCrates() {
  const { n, golden, text } = crateLabel();
  for (const id of ['haGo', 'maGo']) {
    $(id).hidden = !n;
    $(id).classList.toggle('gold', golden);
    $(id).querySelector('span').textContent = text;
  }
  $('maC').classList.toggle('voll', n > 0);
  $('maC').querySelector('span').textContent = n
    ? n > 1
      ? `${n} Harasse warten!`
      : 'Ein Harass wartet!'
    : `Märkli-Karte ${profile.maerkli}/${CARD_SIZE}`;
  fillStamps($('maS'), profile.maerkli);
}

// Rundenende: earned = { before, n } aus earnStamps, null = nicht zeigen
export function showRoundStamps(earned) {
  $('maR').hidden = !earned;
  $('haGo').hidden = !earned || !crateCount();
  if (!earned) return;
  const { before, n } = earned;
  const full = before + n >= CARD_SIZE;
  fillStamps($('maRS'), full ? CARD_SIZE : before + n, before);
  $('maRT').textContent = full
    ? 'Karte voll!'
    : n
      ? `+${n} Märkli · noch ${CARD_SIZE - before - n} bis zum Harass`
      : `Noch ${CARD_SIZE - before} Märkli bis zum Harass`;
}

function open() {
  openCrates(() => {
    refreshCrates();
    shopLabel();
    buildPick();
    setChar(band.char);
    $('haGo').hidden = $('maR').hidden || !crateCount();
  });
}

function buildRules() {
  const list = $('maL');
  for (const { mode, text } of RULES) {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = games[mode].name;
    li.append(b, ` ${text}`);
    list.append(li);
  }
  $('maX').textContent =
    `Höchstens ${MAX_PER_ROUND} pro Runde, ein neuer Rekord gibt ${RECORD_BONUS} dazu. ${CARD_SIZE} Märkli sind ein Harass.`;
  $('maO').textContent =
    LEVELS.map(l => `${l.n} ${Math.round(l.odds * 100)} %`).join(' · ') +
    '. Drin sind Rappen, Sachen aus dem Shop oder ganz selten eine Figur. Harasse kosten nie echtes Geld.';
}

// Nur auf Testseiten (probeHarass in config.js): Harasse zum Ausprobieren
function bindTest() {
  $('maTest').hidden = !window.BEDDL_CONFIG?.probeHarass;
  $('maT1').addEventListener('click', () => {
    profile.harass++;
    saveProfile();
    open();
  });
  $('maT2').addEventListener('click', () => {
    // sind schon alle da, kommen die Figuren einfach nochmals
    if (!lockedChars().length) profile.known = ['nuss', 'mand'];
    const k = lockedChars()[0];
    CHARS[k].test = () => true;
    open();
  });
}

export function bindStamps() {
  buildRules();
  bindTest();
  const show = () => {
    refreshCrates();
    openInfo('maW');
  };
  $('maC').addEventListener('click', () => (crateCount() ? open() : show()));
  $('maR').addEventListener('click', show);
  $('haGo').addEventListener('click', open);
  $('maGo').addEventListener('click', () => {
    closeInfo('maW');
    open();
  });
  refreshCrates();
}
