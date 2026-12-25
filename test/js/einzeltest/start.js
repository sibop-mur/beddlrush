// Einzeltest, nur auf der Testseite: jedes Mini-Spiel von BeddlBattle direkt starten, allein gegen den Computer oder mit einem
// zweiten Handy. js/start.js lädt diese Datei nur, wenn in config.js einzeltest: true steht. Das richtige Spiel kennt sie nicht.
import { $ } from '../kern/dom.js';
import { randomOf } from '../kern/helfer.js';
import { load, store } from '../kern/speicher.js';
import { band, battle, setMode } from '../kern/zustand.js';
import { arpeggio, unlockAudio } from '../ton/ton.js';
import { CHARS } from '../fortschritt/profil.js';
import { lineAvailable } from '../battle/leitung.js';
import { net, openRoom, present, roomView, setReady, startMatch } from '../battle/raum.js';
import { battleGame } from '../battle/spiel.js';
import { GAMES } from '../battle/spiele.js';
import { pickMode, setModeUI } from '../ui/auswahl.js';
import { closeRoom } from '../ui/battlefenster.js';
import { CLOSE } from '../ui/kopfzeile.js';
import { computerSits, loadComputer, seatComputer, setLevel } from './gegner.js';

const NEW = ['kasse', 'stich', 'putz', 'hockey', 'turm', 'meh', 'blitz', 'beat'];
// Gegner: [Name, Stärke], ohne Stärke ist es ein zweites Handy
const FOES = {
  leicht: ['Leicht', 0.35],
  mittel: ['Mittel', 0.65],
  stark: ['Stark', 0.92],
  handy: ['Zweites Handy', 0],
};
const MEMORY = 'beddlrush-einzeltest';

const pick = { key: '', rule: '', foe: 'mittel', final: false, ...remembered() };

function remembered() {
  const [foe, final] = (load(MEMORY) || '').split(',');
  return FOES[foe] ? { foe, final: final === '1' } : {};
}

// ---------- Fenster bauen ----------

// el('button.mini#etX', { type: 'button' }, ...Kinder)
function el(what, props = {}, ...children) {
  const [, tag, classes = '', id = ''] = /^(\w+)((?:\.[\w-]+)*)(?:#(\w+))?$/.exec(what);
  const e = Object.assign(document.createElement(tag), props);
  if (classes) e.className = classes.slice(1).replaceAll('.', ' ');
  if (id) e.id = id;
  e.append(...children);
  return e;
}
const button = (what, txt, onclick) => el(`button${what}`, { type: 'button', textContent: txt, onclick });

function icon(key, size) {
  const c = el('canvas');
  c.width = c.height = size * 3;
  c.style.width = c.style.height = `${size}px`;
  const g = c.getContext('2d');
  g.scale((size * 3) / 76, (size * 3) / 76);
  g.translate(38, 38);
  GAMES[key].icon(g);
  return c;
}

function tile(key) {
  const b = button('.ettile', '', () => openGame(key));
  b.append(icon(key, 58), el('b', { textContent: GAMES[key].name }));
  if (NEW.includes(key)) b.append(el('i', { textContent: 'Neu' }));
  return b;
}

function build() {
  document.head.append(el('link', { rel: 'stylesheet', href: 'css/einzeltest.css' }));
  const keys = Object.keys(GAMES);
  const sorted = [...keys.filter(k => NEW.includes(k)), ...keys.filter(k => !NEW.includes(k))];
  const card = el(
    'div.card',
    {},
    el('h2#etT', { textContent: 'Einzeltest' }),
    el(
      'div#etA',
      {},
      el('p', { textContent: 'Tipp auf ein Spiel. Es kommt nur dieses, ohne Glücksrad.' }),
      el('div#etG', {}, ...sorted.map(tile)),
    ),
    el(
      'div#etD',
      { hidden: true },
      el('div#etI'),
      el('p#etP'),
      el('h3', { textContent: 'Sonderregel' }),
      el('div.etrow#etR'),
      el('p.ethint#etRT'),
      el('h3', { textContent: 'Gegen wen?' }),
      el('div.etrow#etF'),
      el('p.ethint#etFT'),
      el(
        'label#etS',
        {},
        el('input', { type: 'checkbox', onchange: e => choose({ final: e.target.checked }) }),
        'Finale-Tempo (etwas schneller)',
      ),
      button('.ok#etGo', 'Starten', go),
      button('.mini', 'Anderes Spiel', showGrid),
    ),
    button('.mini#etX', 'Schliessen', close),
  );
  const win = el('div.info.modetest#etW', { hidden: true }, card);
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-modal', 'true');
  win.setAttribute('aria-labelledby', 'etT');
  $('baW').parentElement.append(win);

  // Eingänge: Spielauswahl, Warteraum und nach einer Runde auf dem Kassenzettel
  const enter = button('.modetest#etB', '', open);
  enter.append(el('b', { textContent: 'Einzeltest' }), `Jedes der ${keys.length} Mini-Spiele direkt starten`);
  $('mgrid').after(enter);
  $('baL').prepend(button('.mini.modetest#etL', '', open));
  $('baAgain').before(
    el(
      'div.modetest#etE',
      { hidden: true },
      button('.ok', 'Nochmal', again),
      button('.ok.zwei', 'Anderes Spiel', openNext),
    ),
  );
}

// ---------- Auswahl ----------

let scrolled = 0; // so weit unten war man in der Liste

function open() {
  loadComputer().catch(() => {}); // er braucht einen Moment
  $('etW').hidden = false;
  showGrid();
}

const openNext = () => {
  open();
  arpeggio([660, 880], 50, 0.05);
};

function showGrid() {
  $('etT').textContent = 'Einzeltest';
  $('etA').hidden = false;
  $('etD').hidden = true;
  $('etX').hidden = false;
  $('etW').scrollTop = scrolled; // wer alle der Reihe nach testet, findet gleich das nächste
}

function openGame(key) {
  scrolled = $('etW').scrollTop;
  Object.assign(pick, { key, rule: '' });
  // im Warteraum und nach einer Runde mit einem zweiten Handy bleibt es dabei
  if (net && !computerSits()) pick.foe = 'handy';
  const g = GAMES[key];
  $('etT').textContent = g.name;
  $('etP').textContent = g.goal;
  $('etI').replaceChildren(icon(key, 74));
  $('etA').hidden = $('etX').hidden = true;
  $('etD').hidden = false;
  $('etW').scrollTop = 0;
  choose({});
}

function choose(change) {
  Object.assign(pick, change);
  store(MEMORY, `${pick.foe},${pick.final ? 1 : 0}`);
  const { rules } = GAMES[pick.key];
  const chips = (list, now, set) =>
    list.map(([value, txt, off]) => {
      const b = button('', txt, () => choose(set(value)));
      b.setAttribute('aria-pressed', value === now);
      b.disabled = !!off;
      return b;
    });
  const all = [['', 'Ohne'], ...Object.entries(rules).map(([k, r]) => [k, r.n])];
  $('etR').replaceChildren(...chips(all, pick.rule, rule => ({ rule })));
  $('etRT').textContent = rules[pick.rule]?.t || 'Das normale Spiel';
  const foes = Object.entries(FOES).map(([k, [name, level]]) => [
    k,
    level ? `Computer ${name.toLowerCase()}` : name,
    !level && !lineAvailable(),
  ]);
  $('etF').replaceChildren(...chips(foes, pick.foe, foe => ({ foe })));
  $('etFT').textContent = FOES[pick.foe][1]
    ? 'Du spielst allein, das andere Handy spielt der Computer.'
    : 'Du bekommst einen Link und einen Code für das andere Handy.';
  $('etS').firstChild.checked = pick.final;
}

function close() {
  $('etW').hidden = true;
}

// Zurück-Knopf oben und Escape: zuerst zu den Spielen, dann hinaus
const back = () => ($('etA').hidden ? showGrid() : close());

// ---------- Starten ----------

const only = () => ({ key: pick.key, rule: pick.rule, final: pick.final });

function go() {
  unlockAudio(); // das geht nur direkt beim Tippen
  if (FOES[pick.foe][1]) playAlone();
  else playTogether();
}

async function playAlone() {
  const level = FOES[pick.foe][1];
  const wait = setTimeout(() => ($('etGo').textContent = 'Computer kommt …'), 200);
  $('etGo').disabled = true;
  try {
    if (net?.state === 'ende' && computerSits()) {
      await setLevel(level);
      again();
      return;
    }
    if (net) closeRoom();
    const connect = await seatComputer({ level, char: randomOf(Object.keys(CHARS).filter(c => c !== band.char)) });
    setMode('battle');
    setModeUI();
    for (const id of ['modes', 'ov', 'duel', 'baW', 'etW']) $(id).hidden = true;
    battleGame.reset();
    openRoom('h', 'test', load('beddlrush-name') || '', { only: only(), connect });
  } catch (e) {
    $('etFT').textContent = 'Der Computer kommt nicht. Lade die Seite neu und versuch es nochmals.';
  } finally {
    clearTimeout(wait);
    $('etGo').disabled = false;
    $('etGo').textContent = 'Starten';
  }
}

function playTogether() {
  if (net && (computerSits() || (net.state === 'ende' && !net.foe))) closeRoom();
  close();
  if (net?.state === 'ende') again();
  else {
    if (!net) pickMode('battle');
    if (net) net.only = only();
    showChoice();
  }
}

// dieselben zwei nochmals, mit dem Spiel, das gerade ausgewählt ist
function again() {
  if (!net?.foe || net.state !== 'ende') return;
  close();
  net.only = only();
  startMatch();
}

// ---------- Warteraum und Kassenzettel ----------

function showChoice() {
  const b = $('etL');
  b.hidden = net?.role !== 'h';
  b.textContent = net?.only ? `Einzeltest: ${GAMES[net.only.key].name} (ändern)` : 'Nur ein einzelnes Spiel testen';
}

function showEnd() {
  const host = net?.role === 'h';
  $('etE').hidden = !host || !net.foe;
  $('baAgain').hidden = true;
  $('baRal').textContent = 'Einzeltest: Diese Runde zählt nicht';
  if (!host && net?.foe) $('baP').textContent = `${net.foe.n} sucht das nächste Spiel aus. Lass diese Seite offen.`;
}

function watchRoom() {
  const view = roomView();
  const old = { ...view };
  Object.assign(view, {
    lobby() {
      // Der Computer wartet nicht im Warteraum: Sobald er da ist, geht es los
      if (computerSits() && net?.state === 'warteraum' && present() && !net.ready[0]) {
        setReady(load('beddlrush-name') || '', band.char);
      }
      old.lobby();
      showChoice();
    },
    end() {
      $('etE').hidden = true;
      old.end();
      if (battle.solo) showEnd();
    },
    left() {
      old.left();
      if (!net?.foe) $('etE').hidden = true;
    },
  });
}

build();
watchRoom();

const rest = { ...CLOSE };
for (const id of Object.keys(CLOSE)) delete CLOSE[id];
Object.assign(CLOSE, { etW: back, ...rest }); // liegt zuoberst, darum zuerst

// Tasten gehören dem Fenster, solange es offen ist
addEventListener(
  'keydown',
  e => {
    if ($('etW').hidden) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') back();
  },
  true,
);

// Wer ein Spiel gegen den Computer aufgibt, will vermutlich ein anderes testen
$('baMX').addEventListener('click', () => battle.solo && open());
