// Chassechampf: Duell gegen Freunde per Link oder Code.
// Beide Handys rechnen jeden Wurf mit denselben Zeitschritten nach. Wer beworfen wird, entscheidet auf dem eigenen Handy,
// ob gefangen wird, und meldet es; das andere wartet kurz vor dem Aufprall auf diesen Bescheid.
// Wer als Nächstes wirft, würfelt alles aus (Gutscheine, Durchsagen, neue Kisten) und schickt den ganzen Spielstand.
import { champ } from '../kern/zustand.js';
import { showBanner, confetti } from '../kern/effekte.js';
import { arpeggio } from '../ton/ton.js';
import { CHARS, profile, saveProfile } from '../fortschritt/profil.js';
import { myLook, cleanLook } from '../fortschritt/shop.js';
import { isRude } from '../rangliste/namen.js';
import { FULL_HP, GRAB_GOOD, grabWindow } from './regeln.js';
import { STEP, timeToGrab } from './physik.js';
import { aimRetour } from './computer.js';
import { openLine, randomCode } from './leitung.js';
import { packState, mirrorState, packHand, unpackHand } from './spiegel.js';
import { showEventCard, hideCard } from './karte.js';
import {
  KO_TIME,
  newChampState,
  newFighter,
  newBlocks,
  openField,
  startFight,
  beginTurn,
  nextTurn,
  startKo,
  throwItem,
  caught,
  sendBack,
  handOf,
  moveTo,
  say,
  sparks,
  champHud,
} from './spiel.js';

const VERSION = 1; // bei Änderungen am Ablauf erhöhen, damit nicht verschiedene Versionen gegeneinander spielen
const WIN_FIGHTS = 2;
const AIM_EVERY = 0.25; // Sekunden zwischen zwei Meldungen beim Zielen
const LOST_AFTER = 7000; // so lange nichts gehört: Hinweis anzeigen
const GONE_AFTER = 45000; // so lange nichts gehört: Duell beenden
const HOLD_MAX = 7000; // so lange höchstens auf einen Bescheid warten

export const PHRASES = ['Macht 5 Franken!', 'Kasse 4, bitte!', 'Schön frisch!', 'Müde?'];

export let net = null; // laufendes Duell, auch im Warteraum
let view = {}; // Fenster dazu, siehe ui/duellfenster.js
export const setDuelView = v => (view = v);

const cleanName = n => {
  const name = String(n ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);
  return !name || isRude(name) ? 'Gegenüber' : name;
};
const cleanChar = c => (Object.hasOwn(CHARS, c) ? c : 'nuss');
const now = () => Date.now();

// ---------- Warteraum ----------

// Ist das Gegenüber im Warteraum gerade da?
export const present = () => !!net?.foe && now() - net.line.heard < 10000;

// role: 'h' hat eingeladen, 'g' hat den Link geöffnet oder den Code eingetippt
export function openRoom(role, code, name) {
  leaveRoom();
  net = {
    role,
    code,
    name: cleanName(name),
    state: 'warteraum', // warteraum, spiel, ende
    foe: null, // { id, n, c, l }: Kennung, Name, Figur, Outfit
    pairing: '', // Kennung dieser Paarung: ändert sie sich, zählen die Nachrichten von vorn
    ready: [false, false],
    score: [0, 0],
    fight: 0,
    loser: -1, // wer das letzte Duell verloren hat, beginnt das nächste
    problem: '',
    menuOpen: false,
    ...matchState(),
    ...gameHooks,
  };
  net.line = openLine(code, {
    message: (d, from) => net && receive(d, from),
    open() {
      net.line.quick(hello());
      view.lobby?.();
    },
    close: () => view.lobby?.(),
  });
}

const matchState = () => ({
  inbox: [],
  verdicts: new Map(),
  retours: new Map(),
  waves: 0,
  target: null, // so zielt das Gegenüber gerade
  aimT: 0,
  aimKey: '',
  holdSince: 0,
  waitSince: 0,
  askT: 0,
  lastNews: now(),
  turns: 0,
  lost: false,
  drift: [], // Abweichungen zwischen den beiden Handys, sollte leer bleiben
});

export function leaveRoom() {
  if (!net) return;
  net.line.quick({ t: 'tschuess' });
  net.line.close();
  if (champ?.net === net) {
    champ.net = null;
    champ.phase = 'menu';
    hideCard();
  }
  net = null;
}

export function rename(name) {
  if (cleanName(name) === net.name) return;
  net.name = cleanName(name);
  net.line.quick(hello(net.foe?.id));
}

// "Bereit" im Warteraum und "Revanche" am Schluss
export function setReady(name, char) {
  net.name = cleanName(name);
  net.me = { n: net.name, c: char, l: myLook() };
  net.ready[0] = true;
  net.line.send({ t: 'bereit', ...net.me });
  view.lobby?.();
  startWhenReady();
}

function startWhenReady() {
  if (net.role !== 'h' || net.state === 'spiel' || !net.ready[0] || !net.ready[1] || !present()) return;
  newMatch();
  openFight(net.loser < 0 ? (Math.random() < 0.5 ? 0 : 1) : net.loser);
  sendState();
}

function foeLeft() {
  net.foe = null;
  net.ready = [false, false];
  net.line.partner = net.pairing = '';
}

// nach dem Duell mit demselben Link auf jemand Neues warten
export function backToLobby() {
  Object.assign(net, { state: 'warteraum', problem: '', loser: -1, ready: [false, false] });
  net.line.quick(hello());
  view.lobby?.();
}

// Gast klopft an, bis jemand antwortet
export function knock() {
  if (net?.role === 'g' && net.state === 'warteraum' && !present()) net.line.quick(hello());
}

const hello = to => ({ t: 'hallo', r: net.role, n: net.name, version: VERSION, an: to, paar: net.pairing });

function receive(d, from) {
  if (d.t === 'hallo') {
    greet(d, from);
    return;
  }
  if (d.t === 'voll') {
    if (d.an === net.line.me && !net.foe) net.problem = 'In diesem Duell spielen schon zwei.';
    view.lobby?.();
    return;
  }
  if (from !== net.line.partner) return;
  HANDLERS[d.t]?.(d);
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
  // Wer die Seite neu geladen hat, kennt die Paarung nicht mehr: ein laufendes Duell ist damit vorbei
  const forgot = from === line.partner && d.paar !== net.pairing && (net.role === 'h' || !d.paar);
  if (forgot) {
    const playing = net.state === 'spiel';
    foeLeft();
    if (playing) endMatch('aufgegeben');
    else if (net.state === 'ende') view.left?.();
  }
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
  net.foe = { c: 'nuss', l: {}, ...(known ? net.foe : null), id: from, n: cleanName(d.n) };
  view.lobby?.();
  startWhenReady();
}

const HANDLERS = {
  bereit(d) {
    net.foe ||= { id: net.line.partner };
    Object.assign(net.foe, { n: cleanName(d.n), c: cleanChar(d.c), l: cleanLook(d.l) });
    net.ready[1] = true;
    view.lobby?.();
    startWhenReady();
  },
  stand(d) {
    net.lastNews = now();
    if (net.state !== 'spiel') {
      if (d.phase !== 'start') return;
      newMatch();
    }
    net.inbox.push(d);
  },
  wurf: d => net.inbox.push(d),
  zeitum: d => net.inbox.push(d),
  fang(d) {
    net.lastNews = now();
    net.verdicts.set(`${d.z}:${d.n}`, d);
  },
  retour(d) {
    net.lastNews = now();
    net.retours.set(`${d.z}:${d.w}`, d);
  },
  ziel(d) {
    net.lastNews = now();
    if (net.state === 'spiel' && d.z === champ.zug) net.target = d;
  },
  spruch(d) {
    if (net.state === 'spiel' && PHRASES[d.n]) champ.f[1].talk = { txt: PHRASES[d.n], age: 0 };
  },
  // das Gegenüber wartet auch: dann übernimmt, wer eingeladen hat
  wo() {
    if (net.state !== 'spiel' || net.role !== 'h' || champ.phase !== 'warten') return;
    champ.turn = 1;
    champ.phase = 'ruhe';
    champ.wait = 0;
  },
  tschuess() {
    const playing = net.state === 'spiel';
    foeLeft();
    if (playing) endMatch('aufgegeben');
    else view.left?.();
  },
  // das andere Handy hat das Warten aufgegeben
  schluss() {
    if (net.state === 'spiel') endMatch('weg');
  },
};

// ---------- Kämpfe ----------

function newMatch() {
  Object.assign(net, matchState(), { state: 'spiel', ready: [false, false], score: [0, 0], fight: 0, menuOpen: false });
  openField({ ...newChampState(), net, learn: false });
  view.start?.();
}

// neuer Kampf: beide mit voller Energie und neuen Kisten. Ab dem zweiten läuft das Kassenband.
function openFight(starter) {
  const { me, foe, fight, role } = net;
  const rival = { n: foe.n, slow: 0.6, hop: 0.8 };
  if (fight) rival.belt = [role === 'h' ? 0.42 : -0.42, 1.5];
  champ.f = [newFighter(0, me.c, FULL_HP, me.l), newFighter(1, foe.c, FULL_HP, foe.l, rival)];
  champ.blocks = newBlocks();
  champ.starter = starter;
  champ.shots = [];
  champ.queue = [];
  startFight();
}

function sendState() {
  net.line.send({ t: 'stand', ...packState(champ), score: net.score, fight: net.fight });
  champ.rec = null;
}

// eigenen Zug vorbereiten und dabei festhalten, was eingeblendet wird
function myTurn(prepare) {
  champ.rec = [];
  prepare();
  if (champ.phase === 'aim') net.turns++;
  sendState();
}

function adopt(state) {
  const m = mirrorState(state);
  const before = champ.f.map(f => f.hp);
  net.target = null;
  if (m.phase === 'start') {
    net.score = [state.score[1], state.score[0]];
    net.fight = state.fight;
    openFight(m.starter);
  } else if (m.zug === champ.zug && m.phase !== 'ko' && m.f.some((f, i) => f.hp > before[i] + 4)) {
    net.drift.push(`Energie ${before} statt ${m.f.map(f => f.hp)}`);
  }
  for (const k of m.shared) champ[k] = m[k];
  champ.turn = m.turn;
  champ.starter = m.starter;
  champ.blocks = m.blocks;
  champ.coupons = m.coupons;
  champ.stat = m.stat;
  m.f.forEach(({ x, ...rest }, i) => {
    const f = champ.f[i];
    Object.assign(f, rest);
    if (Math.abs(f.x - x) > 0.01) moveTo(f, x);
    f.x = f.home = x;
  });
  for (const [what, ...a] of m.rec) {
    if (what === 'say') say(a[0], champ.f[a[1]], a[2], a[3]);
    else sparks(...a);
  }
  ENTER[m.phase]?.();
  champHud();
}

// so geht es auf der Seite weiter, die gerade zuschaut
const ENTER = {
  aim() {
    hideCard();
    champ.phase = 'denkt';
    champ.pull = null;
  },
  durchsage() {
    champ.phase = 'durchsage';
    champ.wait = 2.1;
    showEventCard(champ.event);
    arpeggio([659, 523, 784], 240, 0.08);
  },
  ruhe() {
    champ.phase = 'ruhe';
    champ.wait = 1.3;
  },
  ko: startKo,
};

const canAdopt = () => ['warten', 'durchsage', 'start', 'denkt'].includes(champ.phase);

// nächste Meldung verarbeiten; false = dafür ist es noch zu früh
function process(d) {
  if (d.t === 'stand') {
    // der allererste Stand kommt, bevor es überhaupt einen Kampf gibt
    if (d.phase !== 'start' && !canAdopt()) return false;
    if (d.phase === 'start' && !['menu', 'warten'].includes(champ.phase)) return false;
    adopt(d);
    return true;
  }
  if (champ.phase !== 'denkt') return false;
  const f = champ.f[1];
  if (d.t === 'wurf') {
    if (d.id !== 'spezial' && !f.hand.includes(d.id)) net.drift.push('Produkt ' + d.id);
    champ.beltT = d.b;
    champ.coupons.forEach((c, i) => (c.t = d.c[i] ?? c.t));
    champ.zug = d.z - 1;
    newThrow();
    champ.sel = d.id;
    throwItem(1, d.id, +d.a, Math.min(1, +d.p), unpackHand(d));
  } else {
    Object.assign(f, unpackHand(d));
    say('Zeit um!', f, '#ffb35c');
    champ.pull = null;
    champ.phase = 'ruhe';
    champ.wait = 0.9;
  }
  return true;
}

// Bescheide zum letzten Wurf braucht niemand mehr. Wer beworfen wird, bekommt nur die eigenen Retouren gemeldet.
function newThrow() {
  net.waves = 0;
  net.holdSince = 0;
  for (const map of [net.verdicts, net.retours]) {
    for (const k of map.keys()) if (parseInt(k) < champ.zug) map.delete(k);
  }
}

function launch(aims) {
  const list = champ.bagged;
  champ.bagged = [];
  net.waves++;
  list.forEach((b, i) => sendBack(b, { angle: +aims[i].a, power: +aims[i].p }, i * 0.15));
}

function endMatch(reason) {
  champ.phase = 'over';
  net.state = 'ende';
  net.menuOpen = false;
  hideCard();
  const won = reason === 'aufgegeben' || net.score[0] > net.score[1];
  net.loser = reason === 'weg' ? -1 : won ? 1 : 0;
  if (reason === 'weg') net.line.send({ t: 'schluss' });
  view.end?.({ reason, won, score: net.score, stat: champ.stat, rally: champ.bestRally, name: champ.f[1].rival.n });
}

// ---------- Das ruft der Kampf auf (spiel.js) ----------

const gameHooks = {
  turnTime: () => (net.turns ? 12 : 20),
  hud: () => view.hand?.(champ),

  begin() {
    if (champ.turn === 0) myTurn(beginTurn);
    else net.wait();
  },

  // ein Wurf oder eine ausgesetzte Runde ist vorbei
  calm() {
    if (champ.turn === 0) {
      net.wait();
      return;
    }
    const [a, b] = champ.f;
    if (a.hp <= 0 && b.hp <= 0) (a.hp >= b.hp ? a : b).hp = 1; // beide am Boden: wer mehr übrig hatte, steht noch
    myTurn(a.hp <= 0 || b.hp <= 0 ? startKo : nextTurn);
  },

  wait() {
    hideCard();
    champ.phase = 'warten';
    net.waitSince = now();
    champHud();
  },

  threw(id, a, p) {
    newThrow();
    const c = champ.coupons.map(o => o.t);
    net.line.send({ t: 'wurf', z: champ.zug, id, a, p, b: champ.beltT, c, ...packHand(champ.f[0]) });
  },

  timedOut: () => net.line.send({ t: 'zeitum', ...packHand(champ.f[0]) }),

  // eigener Entscheid beim Fangen: perfekt, gut oder '' (nicht gefangen)
  judged: (s, how) => net.line.send({ t: 'fang', z: champ.zug, n: s.n, k: champ.step, how }),

  // Darf der nächste Zeitschritt gerechnet werden, oder fehlt noch ein Bescheid vom anderen Handy?
  mayStep() {
    // Kommt schon die nächste Meldung an, gibt es zu diesem Wurf keinen Bescheid mehr
    const giveUp = net.inbox.length > 0 || (net.holdSince && now() - net.holdSince > HOLD_MAX && !net.lost);
    const hold = () => {
      net.holdSince ||= now();
      return false;
    };
    const foe = champ.f[1];
    for (const s of champ.shots.filter(o => o.by === 0)) {
      const v = net.verdicts.get(`${champ.zug}:${s.n}`);
      if (v?.how && v.k <= champ.step) {
        if (v.k < champ.step) net.drift.push(`Fang ${champ.step - v.k} zu spät`);
        caught(s, v.how === 'perfekt');
      } else if (!v && !s.free) {
        if (giveUp) s.free = true;
        const window = GRAB_GOOD * grabWindow(foe.char, s.kind, champ.rally) + 2 * STEP;
        if (!s.free && timeToGrab(champ, s) <= window) return hold();
      }
    }
    if (champ.bagged.length && !champ.queue.length && !champ.shots.length) {
      const wave = `${champ.zug}:${net.waves}`;
      if (champ.bagged[0].by === 0) {
        const aims = champ.bagged.map(b => aimRetour(champ, b.kind, 0, handOf(0)));
        const a = aims.map(t => ({ a: t.angle, p: t.power }));
        net.line.send({ t: 'retour', z: champ.zug, w: net.waves, k: champ.step, a });
        launch(a);
      } else {
        const r = net.retours.get(wave);
        if (!r && !giveUp) return hold();
        if (!r) champ.bagged = [];
        else {
          if (r.k !== champ.step) net.drift.push(`Retoure ${champ.step - r.k} verschoben`);
          launch(r.a);
        }
      }
    }
    net.holdSince = 0;
    return true;
  },

  // Schleuder des Gegenübers sanft nachführen
  follow(dt) {
    const t = net.target;
    if (!t) return;
    if (t.s === 'spezial' || champ.f[1].hand.includes(t.s)) champ.sel = t.s;
    if (!t.p) {
      champ.pull = null;
      return;
    }
    const p = champ.pull || { angle: +t.a, power: 0 };
    const k = Math.min(1, dt * 9);
    champ.pull = { angle: p.angle + (t.a - p.angle) * k, power: p.power + (Math.min(1, t.p) - p.power) * k };
  },

  tick(dt) {
    try {
      while (net.inbox.length && process(net.inbox[0])) net.inbox.shift();
    } catch (e) {
      console.warn('Duell: Meldung passt nicht', e);
      endMatch('weg');
    }
    if (net.state !== 'spiel') return;
    if (champ.phase === 'aim') {
      net.aimT -= dt;
      const { pull, sel } = champ;
      const key = pull ? `${sel} ${pull.angle.toFixed(2)} ${pull.power.toFixed(2)}` : sel;
      if (net.aimT <= 0 && key !== net.aimKey) {
        net.aimT = AIM_EVERY;
        net.aimKey = key;
        net.line.quick({ t: 'ziel', z: champ.zug, s: sel, a: pull?.angle ?? 0, p: pull?.power ?? 0 });
      }
    }
    net.watch();
  },

  // Ist das Gegenüber noch da?
  watch() {
    const t = now();
    const silent = t - net.line.heard;
    const lost = !net.line.up || silent > LOST_AFTER;
    if (lost !== net.lost) {
      net.lost = lost;
      view.lost?.(lost);
    }
    const waiting = champ.phase === 'warten' || champ.phase === 'denkt' || champ.hold;
    if (!waiting) net.lastNews = Math.max(net.lastNews, t - LOST_AFTER);
    if (silent > GONE_AFTER || (waiting && t - net.lastNews > GONE_AFTER)) endMatch('weg');
    else if (champ.phase === 'warten' && t - net.waitSince > 8000 && t - net.askT > 4000 && !lost) {
      net.askT = t;
      net.line.quick({ t: 'wo' });
    }
  },

  fightOver(won) {
    net.score[won ? 0 : 1]++;
    net.fight++;
    champ.wins = net.score[0];
    const over = Math.max(...net.score) >= WIN_FIGHTS;
    if (won) {
      champ.pts += 50 + Math.round(champ.f[0].hp);
      champ.coins += 5;
      profile.coins += 5;
      showBanner(over ? 'Du gewinnst!' : 'Ab ins Wägeli!');
      confetti();
      arpeggio([523, 659, 784, 1047, 1319], 90, 0.06);
    } else {
      showBanner(over ? `${champ.f[1].rival.n} gewinnt!` : 'Kampf verloren!');
      arpeggio([392, 330, 262, 196], 140, 0.06);
    }
    saveProfile();
  },

  // wer verloren hat, beginnt den nächsten Kampf
  afterKo() {
    champ.ko = KO_TIME;
    if (Math.max(...net.score) >= WIN_FIGHTS) endMatch('fertig');
    else if (champ.f[0].hp <= 0) {
      openFight(0);
      sendState();
    } else net.wait();
  },

  menu(open) {
    if (open && document.hidden) return; // nur kurz in einer anderen App
    net.menuOpen = open;
    view.menu?.(open);
  },
};

export function sayPhrase(n) {
  if (net?.state !== 'spiel') return;
  champ.f[0].talk = { txt: PHRASES[n], age: 0 };
  net.line.quick({ t: 'spruch', n });
}

export const CODE_LENGTH = 5;
export const newCode = () => randomCode(CODE_LENGTH);

// Seite wird geschlossen oder neu geladen
addEventListener('pagehide', () => net?.line.quick({ t: 'tschuess' }));
