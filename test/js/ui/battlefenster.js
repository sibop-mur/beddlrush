// BeddlBattle: Warteraum mit Einladung, Karte vor jeder Runde, kleines Fenster zum Aufgeben und Kassenzettel am Schluss
import { $ } from '../kern/dom.js';
import { load, loadJSON, store, storeJSON } from '../kern/speicher.js';
import { band, battle, games, mode } from '../kern/zustand.js';
import { lineAvailable, onlyCodeChars } from '../battle/leitung.js';
import { balance } from '../battle/bilanz.js';
import { game, refuse, setPrepared } from '../battle/partie.js';
import {
  CODE_LENGTH,
  backToLobby,
  knock,
  leaveRoom,
  net,
  newCode,
  openRoom,
  present,
  rename,
  setReady,
  setRoomView,
} from '../battle/raum.js';
import { ALL_GAMES, COUNT } from '../battle/spiele.js';
import { tidiesUp } from '../battle/szenen.js';
import { isRude } from '../rangliste/namen.js';
import { pickMode, showModes } from './auswahl.js';
import { openInfo } from './infofenster.js';

const PAGE = location.href.split('#')[0];
const setHash = h => history.replaceState(null, '', h ? PAGE + h : PAGE);
const show = (id, on) => ($(id).hidden = !on);

let opened = 0; // seit wann der Warteraum offen ist
let shown = ''; // zuletzt gezeigter Zustand
let typed = false; // Code eingetippt statt Link geöffnet
let invite = null; // [Rolle, Code, eingetippt] aus einem Link oder von joinRoom
let wish = null; // nur dieses Spiel, siehe inviteTo

const INVITED = 'beddlrush-eingeladen'; // { code, only }: dieses Spiel gilt für die letzte Einladung

// ---------- Warteraum ----------

function open() {
  const [role, code, byHand] = invite || ['h', newCode()];
  invite = null;
  openLobby(role, code, byHand);
}

function openLobby(role, code, byHand = false) {
  typed = byHand;
  $('baN').value = load('beddlrush-name') || '';
  if (lineAvailable()) {
    // Wer den Link in einer anderen App verschickt hat, findet die Seite vielleicht neu geladen vor: Das Spiel bleibt dasselbe
    const last = loadJSON(INVITED, {});
    const only = wish || (role === 'h' && last.code === code && ALL_GAMES[last.only?.key] ? last.only : null);
    openRoom(role, code, $('baN').value, { only });
    if (role === 'h') chooseGame(only);
    // Die Seite kann im Hintergrund neu geladen werden: mit dem Link findet sie zurück in den gleichen Raum
    setHash(`#${role === 'h' ? 'einladung' : 'duell'}=${code}`);
  }
  showLobby();
}

// Im Warteraum des Gastgebers: only = nur dieses Spiel { key, rule, final }, null = ganze Partie
export function chooseGame(only) {
  net.only = only;
  storeJSON(INVITED, { code: net.code, only });
}

// Jemanden zu einem einzelnen Spiel einladen
export function inviteTo(key) {
  wish = { key, rule: '', final: false };
  pickMode('battle');
  wish = null;
}

const roomName = () => (net?.only ? ALL_GAMES[net.only.key].name : 'BeddlBattle');
const isTeam = () => !!net?.only && !!ALL_GAMES[net.only.key].team;

const bigCode = () => net.code.toUpperCase();

function showLobby() {
  opened = Date.now();
  shown = '';
  $('baPick').append($('figB'));
  show('figB', true); // die Pause blendet sie aus
  show('baL', true);
  for (const id of ['baR', 'baAgain', 'baLobby', 'baK', 'baM']) show(id, false);
  $('baCopy').textContent = 'Link kopieren';
  setCodeInput('');
  $('baX').textContent = 'Abbrechen';
  if (net) {
    $('baCode').textContent = bigCode();
    $('baCode').setAttribute('aria-label', [...bigCode()].join(' '));
  }
  show('ov', false);
  show('baW', true);
  $('baW').scrollTop = 0;
  if (net) renderLobby();
  else showOffline();
}

// ohne Verbindung zu Supabase, zum Beispiel auf einer Kopie der Seite, geht dieses Spiel nicht
function showOffline() {
  $('baT').textContent = 'BeddlBattle';
  $('baP').textContent =
    'Hier gibt es keine Verbindung zu anderen Handys. Das geht nur auf sibop\u2011mur.github.io/beddlrush.';
  show('baL', false);
  $('baX').textContent = 'Zurück';
}

// Titel, Text und ob der Knopf «Bereit!» zu sehen ist
function lobbyState() {
  const { role, line, foe, ready, problem } = net;
  const name = isTeam() ? roomName() : 'BeddlBattle';
  if (problem) return ['Das klappt nicht', problem, false];
  if (!line.up) return [name, 'Verbinde …', false];
  if (!present()) {
    if (role === 'h') {
      const what = net.only
        ? isTeam()
          ? ALL_GAMES[net.only.key].how[0] + '.'
          : `Ihr spielt «${roomName()}».`
        : `${COUNT} Mini-Spiele zu zweit, drei Siege gewinnen.`;
      const text = foe
        ? `${foe.n} ist kurz weg. Lass diese Seite offen.`
        : `${what} Schick den Link oder gib den Code durch und lass diese Seite offen.`;
      return [name, text, false];
    }
    const late = Date.now() - opened > 5000;
    if (typed) {
      return [
        name,
        late ? `Unter ${bigCode()} wartet gerade niemand. Stimmt der Code?` : `Suche ${bigCode()} …`,
        false,
      ];
    }
    const text = late
      ? 'Auf der anderen Seite ist gerade niemand. Gib kurz Bescheid, das BeddlBattle zu öffnen.'
      : 'Verbinde …';
    return ['Du bist herausgefordert!', text, false];
  }
  const title = role === 'h' ? `${foe.n} ist da!` : `${foe.n} fordert dich heraus!`;
  if (ready[0]) return [title, `Warte, bis ${foe.n} bereit ist …`, false];
  return [title, ready[1] ? `${foe.n} ist bereit. Und du?` : 'Wähl deine Figur und mach dich bereit.', true];
}

// So steht es gegen diese Person, leer beim ersten Mal
function balanceText(name) {
  const [won, lost] = balance(name);
  return won + lost ? `Bilanz gegen ${name}: ${won} : ${lost}` : '';
}

function renderLobby() {
  if (!net || net.state !== 'warteraum' || $('baL').hidden) return;
  const [title, text, go] = lobbyState();
  const here = present();
  const join = !net.foe && !here && (net.role === 'h' || typed);
  const against = here && !net.problem ? balanceText(net.foe.n) : '';
  const key = [title, text, go, join, against].join('|');
  if (key === shown) return;
  shown = key;
  $('baT').textContent = title;
  $('baP').textContent = text;
  $('baB').textContent = against;
  show('baGo', go);
  show('baLink', net.role === 'h' && !net.problem && !here);
  show('baJoin', join);
  show('baMe', !net.problem);
  $('baMe').inert = net.ready[0];
}

const myName = () => {
  const n = $('baN').value.trim();
  if (isRude(n)) {
    $('baN').value = '';
    $('baN').placeholder = 'Anderer Name bitte';
    return '';
  }
  if (n) store('beddlrush-name', n);
  return n;
};

function inviteText() {
  const where = `Tipp auf den Link oder gib im Spiel den Code ${bigCode()} ein: ${PAGE}#duell=${net.code}`;
  if (isTeam()) return `Fährst du mit mir Wägelirase? Wir fahren zusammen, wer kommt weiter? ${where}`;
  const what = net.only ? ` in «${roomName()}»` : `: ${COUNT} Mini-Spiele, drei Siege gewinnen`;
  return `Traust du dich? BeddlBattle, du gegen mich${what}. ${where}`;
}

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
    $('baCopy').textContent = 'Kopiert ✓';
  } catch (e) {
    // Zwischenablage gesperrt: Link zum Abschreiben zeigen
    prompt('Link zum BeddlBattle', inviteText());
  }
}

// ---------- Code eintippen ----------

function setCodeInput(txt) {
  $('baIn').value = txt;
  $('baJoin').querySelector('button').disabled = txt.length < CODE_LENGTH;
}

// Kleinbuchstaben, Leerzeichen und sogar ein eingefügter Einladungstext sind in Ordnung
export function readCode(raw) {
  const link = /#(?:duell|einladung)=(\w+)/.exec(raw);
  return onlyCodeChars(link ? link[1] : raw).slice(0, CODE_LENGTH);
}

const cleanInput = () => setCodeInput(readCode($('baIn').value).toUpperCase());

// Mit einem Code beitreten, ohne vorher selber einen Raum zu öffnen (js/einzeltest/seite.js)
export function joinRoom(code) {
  invite = ['g', code, true];
  pickMode('battle');
}

function joinByCode() {
  const code = $('baIn').value.toLowerCase();
  if (code.length < CODE_LENGTH) return;
  if (net.role === 'h' && code === net.code) {
    setCodeInput('');
    $('baP').textContent = 'Das ist dein eigener Code. Den muss dein Gegenüber eintippen.';
    return;
  }
  myName();
  $('baIn').blur();
  openLobby('g', code, true);
}

// Zurück zur Spielauswahl, eine laufende Partie ist damit aufgegeben
export function closeRoom() {
  leaveRoom();
  battle.phase = 'menu';
  setHash('');
  for (const id of ['baW', 'baK', 'baM']) show(id, false);
  showModes();
}

// Seite wurde über einen Einladungslink geöffnet
export function openInvite() {
  const m = /^#(duell|einladung)=([a-z0-9]{5})$/.exec(location.hash);
  if (!m || !lineAvailable() || games[mode].playing()) return false;
  if (net?.code === m[2]) return true;
  invite = [m[1] === 'duell' ? 'g' : 'h', m[2]];
  pickMode('battle');
  return true;
}

// ---------- Während der Partie ----------

function setText(id, txt) {
  if ($(id).textContent !== txt) $(id).textContent = txt;
}

// Karte vor der Runde: Worum geht es, wie steuert man, gilt eine Sonderregel?
function showCard(open) {
  if (!open) {
    show('baK', false);
    return;
  }
  const g = game();
  const rule = g.rules[battle.rule];
  const [me, other] = battle.ready;
  setText('baKT', g.name);
  setText('baKG', battle.final ? `Finale! ${g.goal}` : g.goal);
  show('baKR', !!rule);
  if (rule) {
    setText('baKN', rule.n);
    setText('baKI', rule.t);
  }
  const lines = rule?.how || g.how;
  if ($('baKL').textContent !== lines.join('')) {
    $('baKL').textContent = '';
    for (const line of lines) {
      const li = document.createElement('li');
      li.textContent = line;
      $('baKL').append(li);
    }
  }
  const left = Math.max(1, Math.ceil(battle.reading - battle.t));
  const { n } = battle.foe;
  const { asked } = battle;
  setText('baKB', me ? 'Bereit ✓' : asked ? 'Bereit!' : `Bereit! (${left})`);
  $('baKB').disabled = me || asked;
  $('baKB').classList.toggle('done', me);
  show('baVeto', battle.veto[0] && !me);
  $('baVeto').disabled = asked;
  let status = me ? `Warte auf ${n} …` : other ? `${n} ist bereit` : ' ';
  if (asked) status = 'Neues Spiel kommt …';
  setText('baKS', battle.away ? `${n} ist kurz weg …` : status);
  if ($('baK').hidden) {
    show('baK', true);
    $('baK').scrollTop = 0;
  }
}

function showMenu(open) {
  show('baM', open);
  if (open) setText('baMP', `Die Partie läuft weiter, ${battle.foe.n} wartet nicht.`);
}
export const closeMatchMenu = () => showMenu(false);

// ---------- Kassenzettel ----------

function addRow(label, a, b, cls = '') {
  const tr = document.createElement('tr');
  tr.className = cls;
  const cells = [label, a, b].map((t, i) => {
    const td = document.createElement(i && !cls.includes('head') ? 'td' : 'th');
    td.textContent = t;
    return td;
  });
  // Zusammen gibt es nur ein Total, es hat Platz über beide Spalten
  if (a === '' && cls === 'total') cells.splice(1, 1);
  if (cells.length === 2) cells[1].colSpan = 2;
  tr.append(...cells);
  $('baTab').append(tr);
}

// Titel und Satz dazu, passend zur Schlussszene
export function endText({ reason, won, rounds, foe }) {
  if (reason === 'fertig' && game().team) {
    const { title, text } = game().summary(battle);
    return [title, text];
  }
  if (reason === 'weg') return ['Verbindung weg', `Von ${foe.n} kommt nichts mehr an.`];
  if (reason === 'aufgegeben' && game().team) return ['Schon vorbei', `${foe.n} ist gegangen.`];
  if (reason === 'aufgegeben') return [rounds.length ? 'Du gewinnst!' : 'Schon vorbei', `${foe.n} ist gegangen.`];
  if (won) return ['Du gewinnst!', tidiesUp() ? `${foe.n} räumt die Wägeli auf.` : `${foe.n} steckt im WC-Papier.`];
  return [
    `${foe.n} gewinnt!`,
    `Du ${tidiesUp() ? 'räumst die Wägeli auf' : 'steckst im WC-Papier'}. Zeit für eine Revanche!`,
  ];
}

function showEnd() {
  const { reason, wins, rounds, foe, stamps } = battle;
  show('ov', false);
  [$('baT').textContent, $('baP').textContent] = endText(battle);
  const team = reason === 'fertig' && game().team ? game().summary(battle) : null;
  $('baTab').textContent = '';
  addRow('', 'Du', foe.n, 'head');
  for (const r of rounds) {
    const g = ALL_GAMES[r.key];
    const text = d => (g.brief || g.describe)(d);
    addRow(team?.label || g.name, text(r.mine), text(r.theirs), r.won ? 'mine' : 'theirs');
  }
  if (team) addRow('TOTAL', '', `${team.total} m`, 'total');
  else addRow('TOTAL', wins[0], wins[1], 'total');
  $('baRal').textContent = team?.note || balanceText(foe.n) || 'Umtausch nur gegen Revanche';
  $('baB').textContent = team?.reward || (stamps ? `${stamps} Märkli für deine Karte` : '');
  show('baL', false);
  show('baR', rounds.length > 0);
  show('baAgain', reason === 'fertig');
  $('baAgain').disabled = false;
  $('baAgain').textContent = team ? 'Nochmal fahren' : 'Revanche!';
  show('baLobby', reason !== 'fertig');
  $('baLobby').textContent = net?.role === 'h' ? 'Nochmal einladen' : 'Zum Warteraum';
  $('baX').textContent = 'Fertig';
  show('baW', true);
  $('baW').scrollTop = 0;
  if (net?.state === 'ende') {
    if (!net.foe) foeGone();
    else if (net.ready[1]) $('baP').textContent = wantsMore();
  }
}

const wantsMore = () => `${net.foe.n} will ${game().team ? 'nochmal fahren' : 'Revanche'}!`;

function again() {
  setReady(myName(), band.char);
  if (net.state === 'spiel') return;
  $('baAgain').disabled = true;
  $('baAgain').textContent = 'Warte auf Antwort …';
}

// nach der Partie gegangen: Revanche geht nicht mehr, neu einladen schon
function foeGone() {
  if (battle.reason === 'fertig') $('baP').textContent = 'Dein Gegenüber ist gegangen.';
  show('baAgain', false);
  show('baLobby', true);
}

setRoomView({
  open,
  lobby() {
    if (net?.state === 'ende' && net.ready[1] && !net.ready[0]) $('baP').textContent = wantsMore();
    renderLobby();
  },
  start: () => show('baW', false),
  left() {
    if (net.state !== 'ende') renderLobby();
    else if (battle.shown) foeGone();
  },
  card: showCard,
  menu: showMenu,
  end: showEnd,
});

export function bindRoom() {
  const onClick = (id, fn) => $(id).addEventListener('click', fn);
  $('baIn').addEventListener('input', cleanInput);
  $('baJoin').addEventListener('submit', e => {
    e.preventDefault();
    joinByCode();
  });
  onClick('baShare', shareInvite);
  onClick('baCopy', copyInvite);
  onClick('baGo', () => {
    setReady(myName(), band.char);
    renderLobby();
    $('baW').scrollTop = 0;
  });
  onClick('duoB', () => inviteTo('duo'));
  onClick('baAgain', again);
  onClick('baLobby', () => {
    backToLobby();
    showLobby();
  });
  onClick('baX', closeRoom);
  onClick('baH', () => openInfo('helpW'));
  onClick('baKB', setPrepared);
  onClick('baVeto', refuse);
  onClick('baMOk', closeMatchMenu);
  onClick('baMX', closeRoom);
  $('baN').addEventListener('change', () => net && rename(myName()));
  setInterval(renderLobby, 1000);
  setInterval(() => battle.phase === 'karte' && battle.t > 0.4 && showCard(true), 500);
  setInterval(knock, 4000);
  addEventListener('hashchange', openInvite);
}
