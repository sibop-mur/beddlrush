// BeddlBattle: Warteraum. Einladen per Link oder Code, sehen, wer da ist, und gemeinsam starten.
// Wer einlädt, ist der Gastgeber: Sein Handy lost die Spiele aus und entscheidet, wer eine Runde gewonnen hat.
import { CHARS } from '../fortschritt/profil.js';
import { cleanCart, cleanLook, myLook, packCart } from '../fortschritt/shop.js';
import { isRude } from '../rangliste/namen.js';
import { openLine, randomCode } from './leitung.js';

const VERSION = 13; // bei Änderungen am Ablauf erhöhen, damit nicht verschiedene Versionen gegeneinander spielen

export let net = null; // offener Raum samt Partie

let view = {}; // Fenster dazu: lobby, start, left, end, lost (siehe ui/battlefenster.js)
export const setRoomView = v => (view = v);
export const roomView = () => view;

let match = {}; // Ablauf der Partie: begin, receive, stop (siehe partie.js)
export const setMatch = m => (match = m);

// leer, wenn jemand keinen Namen hat: Dann heisst er im Warteraum «Jemand» und in der Partie wie seine Figur
const cleanName = n => {
  const name = String(n ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);
  return isRude(name) ? '' : name;
};
const cleanChar = c => (Object.hasOwn(CHARS, c) ? c : 'nuss');
const now = () => Date.now();

// Ist das Gegenüber im Warteraum gerade da?
export const present = () => !!net?.foe && now() - net.line.heard < 10000;

// role: 'h' hat eingeladen, 'g' hat den Link geöffnet oder den Code eingetippt.
// Für den Einzeltest (js/einzeltest): only = nur dieses Spiel { key, rule, final }, connect = andere Leitung als über Supabase
export function openRoom(role, code, name, { only = null, connect = openLine } = {}) {
  leaveRoom();
  net = {
    only,
    role,
    code,
    name: cleanName(name),
    state: 'warteraum', // warteraum, spiel, ende
    me: null, // { n, c, l, w }: Name, Figur, Outfit, Wägeli
    foe: null, // dasselbe vom Gegenüber, dazu id = Kennung
    pairing: '', // Kennung dieser Paarung: ändert sie sich, zählen die Nachrichten von vorn
    ready: [false, false],
    problem: '',
  };
  net.line = connect(code, {
    message: (d, from) => net && receive(d, from),
    open() {
      net.line.quick(hello());
      view.lobby?.();
    },
    close: () => view.lobby?.(),
  });
}

export function leaveRoom() {
  if (!net) return;
  net.line.quick({ t: 'tschuess' });
  net.line.close();
  const playing = net.state !== 'warteraum';
  net = null;
  if (playing) match.stop?.('');
}

export function rename(name) {
  if (cleanName(name) === net.name) return;
  net.name = cleanName(name);
  net.line.quick(hello(net.foe?.id));
}

// "Bereit" im Warteraum und "Revanche" am Schluss
export function setReady(name, char) {
  net.name = cleanName(name);
  net.me = { n: net.name, c: char, l: myLook(), w: packCart() };
  net.ready[0] = true;
  net.line.send({ t: 'bereit', ...net.me });
  view.lobby?.();
  startWhenReady();
}

function startWhenReady() {
  if (net.role !== 'h' || net.state === 'spiel' || !net.ready[0] || !net.ready[1] || !present()) return;
  startMatch();
}

export function startMatch() {
  net.state = 'spiel';
  net.ready = [false, false];
  view.start?.();
  match.begin();
}

function foeLeft() {
  net.foe = null;
  net.ready = [false, false];
  net.line.partner = net.pairing = '';
}

// nach der Partie mit demselben Link auf jemand Neues warten
export function backToLobby() {
  match.stop?.('');
  // ist schon jemand Neues da und bereit, gilt das weiterhin: gemeldet wird es nur einmal
  Object.assign(net, { state: 'warteraum', problem: '', ready: [false, net.ready[1]] });
  net.line.quick(hello());
  view.lobby?.();
}

// Gast klopft an, bis jemand antwortet
export function knock() {
  if (net?.role === 'g' && net.state === 'warteraum' && !present()) net.line.quick(hello());
}

const hello = to => ({ t: 'hallo', r: net.role, n: net.name, version: VERSION, an: to, paar: net.pairing });

function receive(d, from) {
  if (d.t === 'hallo') greet(d, from);
  else if (d.t === 'voll') {
    if (d.an === net.line.me && !net.foe) net.problem = 'In dieser Partie spielen schon zwei.';
    view.lobby?.();
  } else if (from === net.line.partner) {
    if (HANDLERS[d.t]) HANDLERS[d.t](d);
    else {
      // die erste Runde eröffnet beim Gast die Partie
      if (d.t === 'runde' && d.nr === 1 && net.role === 'g' && net.state !== 'spiel') startMatch();
      if (net.state === 'spiel') match.receive(d);
    }
  }
}

function greet(d, from) {
  const { line } = net;
  if (d.r === net.role) return;
  if (d.version !== VERSION) {
    if (!d.an) line.quick(hello(from));
    net.problem = 'Ihr habt verschiedene Versionen. Ladet beide die Seite neu.';
    view.lobby?.();
    return;
  }
  // Wer die Seite neu geladen hat, kennt die Paarung nicht mehr: eine laufende Partie ist damit vorbei
  const forgot = from === line.partner && d.paar !== net.pairing && (net.role === 'h' || !d.paar);
  if (forgot) goneFor('aufgegeben');
  const known = from === line.partner && (net.role === 'h' || d.paar === net.pairing);
  if (net.role === 'h') {
    if (!known && (present() || net.state === 'spiel')) {
      line.quick({ t: 'voll', an: from });
      return;
    }
    if (!known) {
      line.pair(from);
      net.pairing = randomCode(6);
      net.ready = [false, false];
    }
    line.heard = now();
    line.quick(hello(from));
  } else {
    // die einladende Person ist (wieder) da: melden, damit sie antwortet
    if (d.an !== line.me) {
      if (!d.an) line.quick(hello());
      return;
    }
    if (!known) {
      if (net.state === 'spiel') return;
      line.pair(from);
      net.pairing = d.paar;
      net.ready = [false, false];
    }
    line.heard = now();
  }
  net.problem = '';
  const before = known ? net.foe : null;
  const n = cleanName(d.n) || before?.n || 'Jemand';
  net.foe = { c: 'nuss', l: {}, w: cleanCart(), ...before, id: from, n };
  view.lobby?.();
  startWhenReady();
}

// Das Gegenüber ist weg, eine laufende Partie endet damit
function goneFor(reason) {
  const { state } = net;
  foeLeft();
  if (state === 'spiel') match.stop(reason);
  else view.left?.();
}

const HANDLERS = {
  bereit(d) {
    net.foe ||= { id: net.line.partner };
    const c = cleanChar(d.c);
    Object.assign(net.foe, { n: cleanName(d.n) || CHARS[c].n, c, l: cleanLook(d.l), w: cleanCart(d.w) });
    net.ready[1] = true;
    view.lobby?.();
    startWhenReady();
  },
  tschuess: () => goneFor('aufgegeben'),
  // das andere Handy hat das Warten aufgegeben
  schluss() {
    if (net.state === 'spiel') match.stop('weg');
  },
};

export const CODE_LENGTH = 5;
export const newCode = () => randomCode(CODE_LENGTH);

// Seite wird geschlossen oder neu geladen
addEventListener('pagehide', () => net?.line.quick({ t: 'tschuess' }));
