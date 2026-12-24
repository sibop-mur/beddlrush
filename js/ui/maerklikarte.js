// Märkli-Karte: am Rundenende, in der Spielauswahl und als eigenes Fenster, dazu der Weg zum Harass
import { $ } from '../kern/dom.js';
import { band, games } from '../kern/zustand.js';
import { CHARS, profile, saveProfile, waitingChars } from '../fortschritt/profil.js';
import { CARD_SIZE, MAX_PER_ROUND, RECORD_BONUS, RULES } from '../fortschritt/maerkli.js';
import { SHOP } from '../fortschritt/shop.js';
import { FIGURE_AFTER, LEVELS, TOP, crateCount, cratesToFigure, planGift } from '../harass/inhalt.js';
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
  const left = cratesToFigure();
  $('maF').hidden = !left;
  $('maF').textContent =
    left > 1
      ? `Spätestens in ${left} Harassen ist eine neue Figur dabei.`
      : 'Im nächsten Harass ist sicher eine neue Figur!';
}

// Rundenende: earned = { before, n, next } aus earnStamps, null = nicht zeigen
export function showRoundStamps(earned) {
  $('maR').hidden = !earned;
  $('haGo').hidden = !earned || !crateCount();
  if (!earned) return;
  const { before, n, next } = earned;
  const full = before + n >= CARD_SIZE;
  fillStamps($('maRS'), full ? CARD_SIZE : before + n, before);
  $('maRT').textContent = full
    ? 'Karte voll!'
    : n
      ? `+${n} Märkli · noch ${CARD_SIZE - before - n} bis zum Harass`
      : `Noch ${next} bis zum nächsten Märkli`;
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

// Sachen, die man nicht kaufen kann, ohne die Kleinigkeiten
function exclusive() {
  const items = Object.values(SHOP).flat();
  const big = items.filter(it => it.p === -2 && it.h).map(it => it.n);
  const small = slot => SHOP[slot].filter(it => it.p === -2).length;
  return `${big.join(', ')} sowie ${small('spur')} Sprungspuren und ${small('stick')} Chläber fürs Wägeli`;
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
    `Was übrig bleibt, zählt in der nächsten Runde weiter. Höchstens ${MAX_PER_ROUND} pro Runde, mit neuem Rekord ${MAX_PER_ROUND + RECORD_BONUS}. ${CARD_SIZE} Märkli sind ein Harass.`;
  $('maO').textContent =
    LEVELS.map(l => `${l.n} ${Math.round(l.odds * 100)} %`).join(' · ') +
    `. In der Alltagsware sind Rappen, Märkli, Start-Schilder, Sprungspuren und Chläber, manchmal sogar noch ein Harass. In den anderen sind Sachen aus dem Shop und ganz selten eine Figur, spätestens nach ${FIGURE_AFTER} Harassen. Harasse kosten nie echtes Geld.`;
  const secret = Object.values(CHARS).filter(ch => ch.crate);
  $('maN').textContent =
    `Die Figuren ${secret.map(ch => ch.n).join(', ')}, ${exclusive()}. Im Shop steht dort «Nur im Harass».`;
}

// Nur auf Testseiten (probeHarass in config.js): Harasse zum Ausprobieren, dort kommt alles der Reihe nach
function bindTest() {
  $('maTest').hidden = !window.BEDDL_CONFIG?.probeHarass;
  const figure = k => ({ type: 'figur', level: TOP, k });
  const wares = Object.entries(SHOP).flatMap(([slot, list]) =>
    list.filter(it => it.p === -2).map(it => ({ type: 'ware', level: it.h, slot, it })),
  );
  const small = wares.filter(g => !g.level);
  const crates = Object.keys(CHARS).filter(k => CHARS[k].crate);
  const others = Object.keys(CHARS).filter(k => CHARS[k].test);
  const series = {
    maT1: [null],
    maT2: crates.map(figure),
    maT3: [
      { type: 'nomol', level: 0 },
      { type: 'maerkli', level: 0, n: 3 },
      small[0],
      { type: 'schild', level: 0 },
      small[5],
    ],
    maT4: [figure(crates[3]), ...wares.filter(g => g.level >= 2)].map(inner => ({ type: 'kiste', level: 0, inner })),
    maT5: wares.filter(g => g.level),
  };
  for (const [id, gifts] of Object.entries(series)) {
    let k = 0;
    $(id).addEventListener('click', () => {
      profile.harass++;
      planGift(gifts[k++ % gifts.length]);
      saveProfile();
      open();
    });
  }
  let k = 0;
  $('maT6').addEventListener('click', () => {
    const c = others[k++ % others.length];
    profile.known = profile.known.filter(x => x !== c);
    CHARS[c].test = () => true;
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
