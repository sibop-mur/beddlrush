// Einzeltest: Fenster mit der Liste aller Mini-Spiele und dem Blatt zu einem Spiel. Von dort geht es los, allein gegen den
// Computer oder mit jemandem am anderen Handy. Dazu die Zusätze im Warteraum und auf dem Kassenzettel.
// Die Testseite öffnet es über start.js, die Seite nur für BeddlBattle über seite.js. Das richtige Spiel kennt es nicht.
import { $ } from '../kern/dom.js';
import { randomOf } from '../kern/helfer.js';
import { load, loadJSON, store, storeJSON } from '../kern/speicher.js';
import { band, battle, setMode } from '../kern/zustand.js';
import { unlockAudio } from '../ton/ton.js';
import { CHARS } from '../fortschritt/profil.js';
import { lineAvailable } from '../battle/leitung.js';
import { net, openRoom, present, roomView, setReady, startMatch } from '../battle/raum.js';
import { battleGame } from '../battle/spiel.js';
import { GAMES } from '../battle/spiele.js';
import { pickMode, setModeUI } from '../ui/auswahl.js';
import { closeRoom, endText } from '../ui/battlefenster.js';
import { CLOSE } from '../ui/kopfzeile.js';
import { WHOLE, button, el, grid, icon, markPlayed, titleOf } from './bausteine.js';
import { computerSits, loadComputer, seatComputer, setLevel } from './gegner.js';

export const OWN_PAGE = !!window.BEDDL_CONFIG?.nurBattle; // Seite nur für BeddlBattle

const LEVELS = { leicht: ['Leicht', 0.35], mittel: ['Mittel', 0.65], stark: ['Stark', 0.92] };
const MEMORY = 'beddlrush-einzeltest';
const INVITED = 'beddlrush-eingeladen'; // { code, only }: dieses Spiel gilt für die letzte Einladung
const COMPUTER =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M16 8V4M5 17v5M27 17v5"/><circle cx="16" cy="3.6" r="2.1" fill="currentColor"/><rect x="7.500" y="8.500" width="17" height="19" rx="5" fill="currentColor"/><circle cx="12.600" cy="16" r="2.200" fill="var(--auge)"/><circle cx="19.400" cy="16" r="2.200" fill="var(--auge)"/><path fill="none" stroke="var(--auge)" stroke-width="2" stroke-linecap="round" d="M12.500 22h7"/></svg>';
const TWO_PHONES =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round"><rect x="3" y="7" width="10" height="18" rx="2.500"/><rect x="19" y="7" width="10" height="18" rx="2.500"/><path d="M7 21.500h2M23 21.500h2M16 12v.1M16 16v.1M16 20v.1"/></g></svg>';

const pick = { key: WHOLE, rule: '', level: 'mittel', final: false, ...remembered() };

function remembered() {
  const [level, final] = (load(MEMORY) || '').split(',');
  return LEVELS[level] ? { level, final: final === '1' } : {};
}

// ---------- Fenster bauen ----------

const bigButton = (what, picture, onclick) =>
  el(`button.etbig${what}`, { type: 'button', onclick }, el('span', { innerHTML: picture }), el('b'));

function build() {
  const list = el('div#etA', {}, el('h2#etAT'), el('p#etAP'));
  const sheet = el(
    'div#etD',
    { hidden: true },
    el('div#etK', {}, el('span#etI'), el('div', {}, el('h2#etT'), el('p#etP'))),
    el('div#etRules', {}, el('h3', { textContent: 'Sonderregel' }), el('div.etrow#etR'), el('p.ethint#etRT')),
    el('div#etSolo', {}, bigButton('#etAlone', COMPUTER, playAlone), el('div.etrow#etF')),
    bigButton('#etFriend', TWO_PHONES, playTogether),
    el('p.ethint#etFT'),
    el(
      'label#etS',
      {},
      el('input', { type: 'checkbox', onchange: e => choose({ final: e.target.checked }) }),
      'Finale-Tempo (etwas schneller)',
    ),
  );
  const win = el('div.info.modetest#etW', { hidden: true }, el('div.card', {}, list, sheet));
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-modal', 'true');
  $('baW').parentElement.append(win);

  // im Warteraum und nach der Partie auf dem Kassenzettel
  const choice = button('.modetest#etL', '', openList);
  choice.hidden = true;
  $('baL').prepend(choice);
  $('baAgain').after(
    el(
      'div.modetest#etE',
      { hidden: true },
      button('.ok#etAgain', 'Nochmal', () => again(net.only)),
      button('.ok.zwei', 'Anderes Spiel', openList),
    ),
  );
}

// ---------- Liste ----------

let scrolled = 0; // so weit unten war man in der Liste
let listed = false; // das Blatt kam aus der Liste, dorthin geht es auch zurück

const chosen = () => net?.only?.key ?? WHOLE; // dieses Spiel gilt im Warteraum

export function openList() {
  unlockAudio(); // das geht nur direkt beim Tippen
  if (!$('etA').querySelector('.etgrid')) {
    const all = button('.etwhole', '', () => fromList(WHOLE));
    all.append(icon(WHOLE, 46), el('b', { textContent: titleOf(WHOLE) }));
    $('etA').append(all, grid(fromList));
  }
  listed = true;
  $('etW').hidden = false;
  showList();
}

function fromList(key) {
  scrolled = $('etW').scrollTop;
  showSheet(key);
}

function showList() {
  const { foe } = (!computerSits() && net) || {};
  $('etAT').textContent = net ? 'Welches Spiel?' : 'Einzeltest';
  $('etAP').textContent = foe ? `Du spielst gegen ${foe.n}.` : 'Tipp auf ein Spiel. Es kommt nur dieses.';
  $('etW').setAttribute('aria-labelledby', 'etAT');
  $('etA').hidden = false;
  $('etD').hidden = true;
  $('etW').scrollTop = scrolled; // wer alle der Reihe nach spielt, findet gleich das nächste
}

// ---------- Blatt zu einem Spiel ----------

export function openGame(key) {
  unlockAudio();
  listed = false;
  $('etW').hidden = false;
  showSheet(key);
}

function showSheet(key) {
  loadComputer().catch(() => {}); // er braucht einen Moment
  Object.assign(pick, { key, rule: '' });
  $('etT').textContent = titleOf(key);
  $('etP').textContent = key === WHOLE ? 'Das Glücksrad lost die Spiele aus. Drei Siege gewinnen.' : GAMES[key].goal;
  $('etI').replaceChildren(icon(key, 72));
  $('etW').setAttribute('aria-labelledby', 'etT');
  $('etRules').hidden = $('etS').hidden = key === WHOLE;
  $('etA').hidden = true;
  $('etD').hidden = false;
  $('etW').scrollTop = 0;
  choose({});
}

// Knöpfe zum Auswählen, einer davon gilt
const chips = (list, now, set) =>
  list.map(([value, txt]) => {
    const b = button('', txt, () => choose(set(value)));
    b.setAttribute('aria-pressed', value === now);
    return b;
  });

// Wartet jemand am anderen Handy, oder ist der Raum für die Einladung schon offen? Dann geht es dort weiter
const together = () => !!net && !computerSits() && (net.state === 'warteraum' || !!net.foe);

function choose(change) {
  Object.assign(pick, change);
  store(MEMORY, `${pick.level},${pick.final ? 1 : 0}`);
  if (pick.key !== WHOLE) {
    const { rules } = GAMES[pick.key];
    const all = [['', 'Ohne'], ...Object.entries(rules).map(([k, r]) => [k, r.n])];
    $('etR').replaceChildren(...chips(all, pick.rule, rule => ({ rule })));
    $('etRT').textContent = rules[pick.rule]?.t || 'Das normale Spiel';
    $('etS').querySelector('input').checked = pick.final;
  }
  const levels = Object.entries(LEVELS).map(([k, [name]]) => [k, name]);
  $('etF').replaceChildren(...chips(levels, pick.level, level => ({ level })));
  showWho();
}

// Gegen wen? Solange jemand am anderen Handy sitzt, gibt es nur diesen einen Knopf
function showWho() {
  const same = together();
  const friend = $('etFriend');
  const name = net?.foe?.n;
  $('etSolo').hidden = same;
  $('etAlone').querySelector('b').textContent = 'Gegen Computer';
  friend.classList.toggle('zwei', !same);
  friend.querySelector('b').textContent = !same
    ? 'Freund einladen'
    : net.state === 'ende'
      ? `Gegen ${name} spielen`
      : 'Dieses Spiel nehmen';
  friend.disabled = !lineAvailable();
  $('etFT').textContent = lineAvailable()
    ? same
      ? ''
      : 'Du bekommst einen Link und einen Code für das andere Handy.'
    : 'Hier gibt es keine Verbindung zu anderen Handys.';
}

const close = () => ($('etW').hidden = true);

// Zurück-Knopf oben und Escape: vom Blatt zuerst zur Liste, dann hinaus
const back = () => (listed && $('etA').hidden ? showList() : close());

// ---------- Starten ----------

// was der Raum davon wissen muss, null = ganze Partie
const only = () => (pick.key === WHOLE ? null : { key: pick.key, rule: pick.rule, final: pick.final });

async function playAlone() {
  unlockAudio();
  const [, level] = LEVELS[pick.level];
  const b = $('etAlone');
  const wait = setTimeout(() => (b.querySelector('b').textContent = 'Computer kommt …'), 200);
  b.disabled = true;
  try {
    if (net?.state === 'ende' && computerSits()) {
      await setLevel(level);
      again(only());
      return;
    }
    if (net) closeRoom();
    const connect = await seatComputer({ level, char: randomOf(Object.keys(CHARS).filter(c => c !== band.char)) });
    setMode('battle');
    setModeUI();
    for (const id of ['modes', 'ov', 'duel', 'baW', 'etW']) $(id).hidden = true;
    battleGame.reset();
    const name = load('beddlrush-name') || '';
    $('baN').value = name; // von dort liest ihn die Revanche
    openRoom('h', 'test', name, { only: only(), connect });
  } catch (e) {
    $('etFT').textContent = 'Der Computer kommt nicht. Lade die Seite neu und versuch es nochmals.';
  } finally {
    clearTimeout(wait);
    b.disabled = false;
    b.querySelector('b').textContent = 'Gegen Computer';
  }
}

function playTogether() {
  unlockAudio();
  if (net && !together()) closeRoom(); // der Computer oder jemand, der schon gegangen ist
  close();
  if (net?.state === 'ende') {
    again(only());
    return;
  }
  if (!net) pickMode('battle');
  net.only = only();
  storeJSON(INVITED, { code: net.code, only: net.only });
  roomView().lobby();
}

// Wer den Link in einer anderen App verschickt hat, findet die Seite vielleicht neu geladen vor. Das Spiel soll dasselbe bleiben
function resumeInvite() {
  if (net?.role !== 'h') return;
  const { code, only: what } = loadJSON(INVITED, {});
  if (code === net.code && GAMES[what?.key]) net.only = what;
  roomView().lobby();
}

// dieselben zwei spielen weiter
function again(what) {
  if (!net?.foe || net.state !== 'ende') return;
  close();
  net.only = what;
  startMatch();
}

// ---------- Warteraum und Kassenzettel ----------

// Knopf im Warteraum: dieses Spiel kommt, antippen heisst ein anderes nehmen
function showChoice() {
  const b = $('etL');
  b.hidden = net?.role !== 'h';
  if (b.hidden || b.dataset.key === chosen()) return;
  b.dataset.key = chosen();
  b.replaceChildren(
    icon(chosen(), 44),
    el('b', { textContent: titleOf(chosen()) }),
    el('em', { textContent: 'Ändern' }),
  );
}

// Einzelne Spiele zählen nicht für die Bilanz. Dafür steht auf dem Zettel, wie es seit dem Öffnen der Seite steht
let tally = { id: '', wins: [0, 0] };

function countSolo() {
  if (tally.id !== battle.foe.id) tally = { id: battle.foe.id, wins: [0, 0] };
  if (battle.reason === 'fertig') tally.wins[battle.won ? 0 : 1]++;
  return `Stand gegen ${battle.foe.n}: ${tally.wins.join(' : ')}`;
}

function showEnd() {
  const { solo, foe, reason } = battle;
  const here = !!net?.foe && reason === 'fertig';
  const host = net?.role === 'h';
  if (OWN_PAGE) $('baB').textContent = ''; // hier gibt es keine Märkli-Karte
  if (computerSits()) [, $('baP').textContent] = endText(battle); // er will jedes Mal eine Revanche
  $('etE').hidden = !host || !here || (!solo && !OWN_PAGE);
  $('etAgain').hidden = !solo;
  if (!solo) return;
  $('baAgain').hidden = true;
  $('baRal').textContent = countSolo();
  if (!host && here) $('baP').textContent = `${foe.n} sucht das nächste Spiel aus. Lass diese Seite offen.`;
}

function watchRoom() {
  const view = roomView();
  const old = { ...view };
  Object.assign(view, {
    open() {
      $('etE').hidden = true; // steht vielleicht noch vom letzten Kassenzettel da
      old.open();
      resumeInvite();
    },
    lobby() {
      // Der Computer wartet nicht im Warteraum: Sobald er da ist, geht es los
      if (computerSits() && net?.state === 'warteraum' && present() && !net.ready[0]) {
        setReady(load('beddlrush-name') || '', band.char);
      }
      old.lobby();
      if (net?.state === 'warteraum') $('etE').hidden = true;
      showChoice();
      showWho();
    },
    start() {
      old.start();
      close(); // die andere Person war schneller, als man noch ein Spiel gesucht hat
    },
    end() {
      old.end();
      markPlayed(battle.rounds.map(r => r.key));
      showEnd();
    },
    left() {
      old.left();
      if (!net?.foe) $('etE').hidden = true;
      showWho();
    },
  });
}

build();
watchRoom();
resumeInvite(); // auf der Testseite ist der Raum schon offen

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
