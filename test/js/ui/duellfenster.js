// Chassechampf-Duell: Einladung, Warteraum, Anzeigen während des Kampfs und Kassenzettel am Schluss
import { $ } from '../kern/dom.js';
import { load, store } from '../kern/speicher.js';
import { band, mode, games } from '../kern/zustand.js';
import { drawWare } from '../chassechampf/ware.js';
import { wareOf } from '../chassechampf/bild.js';
import { lineAvailable, onlyCodeChars } from '../chassechampf/leitung.js';
import {
  net,
  PHRASES,
  setDuelView,
  openRoom,
  leaveRoom,
  backToLobby,
  setReady,
  rename,
  present,
  sayPhrase,
  knock,
  newCode,
  CODE_LENGTH,
} from '../chassechampf/duell.js';
import { isRude } from '../rangliste/namen.js';
import { pickMode } from './auswahl.js';
import { showOverlay } from './fenster.js';

const PAGE = location.href.split('#')[0];
const setHash = h => history.replaceState(null, '', h ? PAGE + h : PAGE);

let opened = 0; // seit wann der Warteraum offen ist
let shown = ''; // zuletzt gezeigter Zustand
let typed = false; // Code eingetippt statt Link geöffnet
let phraseT = 0;

// ---------- Warteraum ----------

function openLobby(role, code, byHand = false) {
  typed = byHand;
  $('duN').value = load('beddlrush-name') || '';
  openRoom(role, code, $('duN').value);
  // Die Seite kann im Hintergrund neu geladen werden: mit dem Link findet sie zurück ins gleiche Duell
  setHash(`#${role === 'h' ? 'einladung' : 'duell'}=${code}`);
  showLobby();
}

const bigCode = () => net.code.toUpperCase();

function showLobby() {
  opened = Date.now();
  shown = '';
  $('duPick').append($('pick'), $('pickN'));
  $('pick').hidden = $('pickN').hidden = false; // die Pause blendet sie aus
  $('duL').hidden = false;
  $('duR').hidden = $('duAgain').hidden = $('duLobby').hidden = true;
  $('duCopy').textContent = 'Link kopieren';
  $('duCode').textContent = bigCode();
  $('duCode').setAttribute('aria-label', [...bigCode()].join(' '));
  setCodeInput('');
  $('duX').textContent = 'Abbrechen';
  $('ov').hidden = true;
  $('duW').hidden = false;
  $('duW').scrollTop = 0;
  renderLobby();
}

function lobbyState() {
  const { role, line, foe, ready, problem } = net;
  if (problem) return ['Das klappt nicht', problem, ''];
  if (!line.up) return ['Duell gegen Freunde', 'Verbinde …', ''];
  if (!present()) {
    if (role === 'h') {
      const text = foe
        ? `${foe.n} ist kurz weg. Lass diese Seite offen.`
        : 'Schick den Link oder gib den Code durch. Lass diese Seite offen, bis dein Gegenüber da ist.';
      return ['Duell gegen Freunde', text, ''];
    }
    const late = Date.now() - opened > 5000;
    if (typed) {
      const text = late ? `Unter ${bigCode()} wartet gerade niemand. Stimmt der Code?` : `Suche ${bigCode()} …`;
      return ['Duell gegen Freunde', text, ''];
    }
    const text = late
      ? 'Auf der anderen Seite ist gerade niemand. Gib kurz Bescheid, das Duell zu öffnen.'
      : 'Verbinde …';
    return ['Du bist herausgefordert!', text, ''];
  }
  const title = role === 'h' ? `${foe.n} ist da!` : `${foe.n} fordert dich heraus!`;
  if (ready[0]) return [title, `Warte, bis ${foe.n} bereit ist …`, ''];
  return [title, ready[1] ? `${foe.n} ist bereit. Und du?` : 'Wähl deine Figur und mach dich bereit.', 'Bereit!'];
}

function renderLobby() {
  if (!net || net.state !== 'warteraum' || $('duL').hidden) return;
  const [title, text, go] = lobbyState();
  const alone = !net.foe && !present();
  const join = alone && (net.role === 'h' || typed);
  const key = [title, text, go, join].join('|');
  if (key === shown) return;
  shown = key;
  $('duT').textContent = title;
  $('duP').textContent = text;
  $('duGo').hidden = !go;
  $('duLink').hidden = net.role !== 'h' || !!net.problem || present();
  $('duJoin').hidden = !join;
  $('duMe').hidden = !!net.problem;
  $('duMe').inert = net.ready[0];
}

const myName = () => {
  const n = $('duN').value.trim();
  if (isRude(n)) {
    $('duN').value = '';
    $('duN').placeholder = 'Anderer Name bitte';
    return '';
  }
  if (n) store('beddlrush-name', n);
  return n;
};

const inviteText = () =>
  `Ich fordere dich zum Chassechampf heraus! Tipp auf den Link oder gib im Spiel den Code ${bigCode()} ein: ${PAGE}#duell=${net.code}`;

async function shareInvite() {
  rename(myName());
  try {
    if (navigator.share) {
      await navigator.share({ text: inviteText() });
      return;
    }
  } catch (e) {
    if (e?.name === 'AbortError') return; // Person hat das Menü geschlossen
  }
  copyInvite();
}

async function copyInvite() {
  rename(myName());
  try {
    await navigator.clipboard.writeText(inviteText());
    $('duCopy').textContent = 'Kopiert ✓';
  } catch (e) {
    // Zwischenablage gesperrt: Link zum Abschreiben zeigen
    prompt('Link zum Duell', inviteText());
  }
}

// ---------- Code eintippen ----------

function setCodeInput(txt) {
  $('duIn').value = txt;
  $('duJoin').querySelector('button').disabled = txt.length < CODE_LENGTH;
}

// Kleinbuchstaben, Leerzeichen und sogar ein eingefügter Einladungstext sind in Ordnung
function cleanInput() {
  const raw = $('duIn').value;
  const link = /#(?:duell|einladung)=(\w+)/.exec(raw);
  setCodeInput(
    onlyCodeChars(link ? link[1] : raw)
      .slice(0, CODE_LENGTH)
      .toUpperCase(),
  );
}

function joinByCode() {
  const code = $('duIn').value.toLowerCase();
  if (code.length < CODE_LENGTH) return;
  if (net.role === 'h' && code === net.code) {
    setCodeInput('');
    $('duP').textContent = 'Das ist dein eigener Code. Den muss dein Gegenüber eintippen.';
    return;
  }
  myName();
  $('duIn').blur();
  openLobby('g', code, true);
}

export function closeDuel() {
  leaveRoom();
  setHash('');
  $('duW').hidden = true;
  pickMode('kampf');
}

// Seite wurde über einen Duell-Link geöffnet
export function openInvite() {
  const m = /^#(duell|einladung)=([a-z0-9]{5})$/.exec(location.hash);
  if (!m || !lineAvailable() || games[mode].playing()) return false;
  if (net?.code === m[2]) return true;
  pickMode('kampf');
  openLobby(m[1] === 'duell' ? 'g' : 'h', m[2]);
  return true;
}

// ---------- Während des Kampfs ----------

// Produkte des Gegenübers samt Ablaufdatum, und Sprüche, solange man nur zuschaut
let packKey = '';
function renderHand(champ) {
  const f = champ.f[1];
  const key = JSON.stringify([f.hand, f.days]);
  if (key !== packKey) {
    packKey = key;
    [...$('chPack').children].forEach((el, i) => {
      const id = f.hand[i];
      const d = f.days[id];
      const cv = el.querySelector('canvas');
      cv.width = cv.height = 72;
      const art = wareOf(id, f.char);
      drawWare(cv.getContext('2d'), art, 36, 36, { chili: 21, melone: 28 }[art] || 25);
      const tag = el.querySelector('em');
      tag.textContent = d === Infinity ? '' : d;
      tag.className = d <= 1 ? 'last' : '';
    });
  }
  $('chPack').hidden = champ.phase === 'start' || champ.phase === 'durchsage'; // dort liegt die Karte
  $('chSay').hidden = champ.phase !== 'denkt' && champ.phase !== 'warten';
}

function showMenu(open) {
  if (!open) {
    $('ov').hidden = true;
    return;
  }
  showOverlay('Kurz weg?', 'Das Duell läuft weiter, die Uhr auch.', 'Weiter', false);
  $('duStop').hidden = false;
}

function hideExtras() {
  $('chPack').hidden = $('chSay').hidden = $('chLost').hidden = true;
}

// ---------- Kassenzettel ----------

const LINES = [
  ['Volltreffer', 'treffer'],
  ['Retouren', 'retouren'],
  ['Melone ins Gesicht', 'melonen'],
  ['Stärkster Wurf', 'max'],
  ['Abgelaufenes', 'pfui'],
];

function addRow(label, a, b, cls = '') {
  const tr = document.createElement('tr');
  tr.className = cls;
  const cells = [label, a, b].map((t, i) => {
    const td = document.createElement(i && !cls.includes('head') ? 'td' : 'th');
    td.textContent = t;
    return td;
  });
  tr.append(...cells);
  $('duTab').append(tr);
}

function showEnd({ reason, won, score, stat, rally, name }) {
  $('ov').hidden = true;
  hideExtras();
  $('duT').textContent = reason === 'weg' ? 'Verbindung weg' : won ? 'Du gewinnst!' : `${name} gewinnt!`;
  $('duP').textContent = {
    fertig: won ? `${name} landet im Wägeli.` : 'Du landest im Wägeli. Zeit für eine Revanche!',
    aufgegeben: `${name} ist gegangen.`,
    weg: `Von ${name} kommt nichts mehr an.`,
  }[reason];
  $('duTab').textContent = '';
  addRow('', 'Du', name, 'head');
  for (const [label, k] of LINES) if (stat[0][k] || stat[1][k]) addRow(label, stat[0][k], stat[1][k]);
  addRow('TOTAL', score[0], score[1], 'total');
  $('duRal').textContent = rally > 1 ? `Längster Ballwechsel: ${rally} Retouren` : 'Umtausch nur gegen Revanche';
  $('duL').hidden = true;
  $('duR').hidden = false;
  $('duAgain').hidden = reason !== 'fertig';
  $('duAgain').disabled = false;
  $('duAgain').textContent = 'Revanche!';
  $('duLobby').hidden = reason === 'fertig';
  $('duX').textContent = 'Fertig';
  $('duW').hidden = false;
  $('duW').scrollTop = 0;
}

function again() {
  setReady(myName(), band.char);
  if (net.state === 'spiel') return;
  $('duAgain').disabled = true;
  $('duAgain').textContent = 'Warte auf Antwort …';
}

setDuelView({
  lobby() {
    if (net?.state === 'ende' && net.ready[1] && !net.ready[0]) $('duP').textContent = `${net.foe.n} will Revanche!`;
    renderLobby();
  },
  start: () => ($('duW').hidden = true),
  // im Warteraum oder nach dem Duell gegangen
  left() {
    if (net.state === 'ende') {
      $('duP').textContent = 'Dein Gegenüber ist gegangen.';
      $('duAgain').hidden = true;
      $('duLobby').hidden = false;
    } else renderLobby();
  },
  end: showEnd,
  menu: showMenu,
  lost: lost => ($('chLost').hidden = !lost),
  hand: renderHand,
});

export function bindDuelWindow() {
  const onClick = (id, fn) => $(id).addEventListener('click', fn);
  onClick('duB', () => openLobby('h', newCode()));
  $('duIn').addEventListener('input', cleanInput);
  $('duJoin').addEventListener('submit', e => {
    e.preventDefault();
    joinByCode();
  });
  onClick('duShare', shareInvite);
  onClick('duCopy', copyInvite);
  onClick('duGo', () => {
    setReady(myName(), band.char);
    renderLobby();
    $('duW').scrollTop = 0;
  });
  onClick('duAgain', again);
  onClick('duLobby', () => {
    backToLobby();
    showLobby();
  });
  onClick('duX', closeDuel);
  onClick('duStop', () => {
    hideExtras();
    closeDuel();
  });
  $('duN').addEventListener('change', () => net && rename(myName()));
  PHRASES.forEach((txt, n) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = txt;
    b.addEventListener('click', () => {
      b.blur();
      if (Date.now() - phraseT < 1500) return;
      phraseT = Date.now();
      sayPhrase(n);
    });
    $('chSay').append(b);
  });
  setInterval(renderLobby, 1000);
  setInterval(knock, 4000);
  addEventListener('hashchange', openInvite);
}
