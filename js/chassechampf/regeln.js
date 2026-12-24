// Chassechampf: Produkte, Figuren, Spezialattacken und Gegner
import { randomOf } from '../kern/helfer.js';
import { withEvent } from './durchsagen.js';

// Welt: 10 breit, Boden bei y = 0, y zeigt nach oben. Zeit in Sekunden.
export const WORLD_W = 10;
export const GRAVITY = 14;
export const MAX_SPEED = 15;
export const FULL_HP = 100;
export const TURN_TIME = 10;
export const BURN_DAMAGE = 10;
export const HAND_SIZE = 3;
export const LIVES = 2; // Herzen zu Beginn, jeder dritte Sieg gibt eins dazu
export const MAX_LIVES = 3;

// dmg = Schaden beim Volltreffer, splash = Umkreis, in dem es noch halb so stark wirkt, wumm = Kraft gegen Kartons und Kisten,
// speed = Wurftempo, r = Grösse, w = wie oft das Produkt in der Hand auftaucht.
// Freiwillig: grav (Schwerkraft), bounce (Anzahl Aufpraller), split (teilt sich ganz oben in so viele Teile), spread (Streuung dabei),
// burst (mehrere Würfe hintereinander), pierce (fliegt durch Kisten), blind (Runden ohne Zielhilfe), burn (Runden mit Nachbrennen),
// wrap (Gegner setzt aus), wall (baut eine Mauer), heal (heilt, statt zu fliegen), win (Zeit zum Fangen, anteilig),
// wind (seitlicher Schub)
export const ITEMS = {
  apfel: {
    n: 'Apfel',
    info: 'Springt einmal ab und trifft so auch hinter der Kasse',
    dmg: 18,
    splash: 0.9,
    wumm: 15,
    speed: 1,
    r: 0.32,
    w: 3,
    bounce: 1,
    col: '#e0302b',
  },
  melone: {
    n: 'Melone',
    info: 'Schwer, viel Schaden, schwierig zu fangen',
    win: 0.7,
    dmg: 30,
    splash: 1.8,
    wumm: 40,
    speed: 0.86,
    r: 0.52,
    w: 1.3,
    col: '#ff5a5f',
  },
  joghurt: {
    n: 'Joghurt',
    info: 'Spritzt weit und nimmt die Sicht zum Zielen und Fangen',
    dmg: 12,
    splash: 1.8,
    wumm: 9,
    speed: 1,
    r: 0.36,
    w: 2,
    blind: 1,
    col: '#fff4fa',
  },
  chili: {
    n: 'Chili',
    info: 'Brennt nach, auch wenn man sie nur knapp fängt',
    dmg: 12,
    splash: 1.2,
    wumm: 10,
    speed: 1.05,
    r: 0.3,
    w: 2,
    burn: 1,
    col: '#ff7a00',
  },
  eier: {
    n: 'Eier',
    info: 'Teilen sich in der Luft in drei Eier',
    dmg: 10,
    splash: 0.9,
    wumm: 9,
    speed: 1,
    r: 0.36,
    w: 2,
    split: 3,
    spread: 0.14,
    col: '#ffd23f',
  },
  wc: {
    n: 'WC-Papier',
    info: 'Baut dort eine Mauer, wo es landet: zieh nur kurz',
    dmg: 6,
    splash: 0.5,
    wumm: 0,
    speed: 0.9,
    r: 0.36,
    w: 1.4,
    wall: 3,
    col: '#ffffff',
  },
};

// Spezialattacke je Figur
export const SPECIALS = {
  nuss: {
    n: 'Nussregen',
    info: 'Fünf Erdnüsse prasseln von oben herab',
    dmg: 9,
    splash: 0.9,
    wumm: 12,
    speed: 1,
    r: 0.3,
    split: 5,
    spread: 0.1,
    col: '#d9a866',
  },
  mand: {
    n: 'Saftbombe',
    info: 'Riesiger Umkreis, da reicht auch knapp daneben',
    dmg: 28,
    splash: 3,
    wumm: 30,
    speed: 1,
    r: 0.45,
    col: '#ff8c1a',
  },
  baum: {
    n: 'Harte Nuss',
    info: 'Kracht mitten durch Kartons und Kisten',
    dmg: 30,
    splash: 0.9,
    wumm: 99,
    speed: 1.1,
    r: 0.42,
    pierce: true,
    col: '#a06d39',
  },
  zitr: {
    n: 'Säure-Blitz',
    info: 'Nimmt zwei Runden lang die Sicht',
    dmg: 20,
    splash: 2.1,
    wumm: 12,
    speed: 1,
    r: 0.4,
    blind: 2,
    col: '#ffe14d',
  },
  rueb: {
    n: 'Rüeblispeer',
    info: 'Fliegt fast gerade und sehr schnell',
    dmg: 30,
    splash: 0.7,
    wumm: 40,
    speed: 1.35,
    grav: 0.45,
    r: 0.32,
    col: '#f77f00',
  },
  chri: {
    n: 'Kerne-Salve',
    info: 'Drei Kerne direkt hintereinander',
    dmg: 12,
    splash: 0.7,
    wumm: 15,
    speed: 1.05,
    r: 0.24,
    burst: 3,
    col: '#d7263d',
  },
  brok: { n: 'Vitamine', info: 'Zieh und lass los: heilt dich um 30', heal: 30, speed: 1, r: 0.4, col: '#55a63a' },
  avo: {
    n: 'Hüpf-Kern',
    info: 'Springt bis zu dreimal weiter',
    dmg: 28,
    splash: 1,
    wumm: 26,
    speed: 1,
    r: 0.4,
    bounce: 3,
    col: '#8a5226',
  },
  zett: {
    n: 'Einwickeln',
    info: 'Ein Treffer, und der Gegner setzt eine Runde aus',
    dmg: 14,
    splash: 1.3,
    wumm: 5,
    speed: 1,
    r: 0.4,
    wrap: true,
    col: '#fffdf6',
  },
  gipf: {
    n: 'Znünisäckli',
    info: 'Zwei Gipfeli hintereinander, beide springen einmal weiter',
    dmg: 15,
    splash: 1,
    wumm: 14,
    speed: 1,
    r: 0.34,
    burst: 2,
    bounce: 1,
    col: '#e2923a',
  },
  fond: {
    n: 'Heisschäs',
    info: 'Spritzt weit und brennt zwei Runden nach',
    dmg: 12,
    splash: 2.1,
    wumm: 16,
    speed: 0.95,
    r: 0.44,
    burn: 2,
    col: '#ffd447',
  },
  chil: {
    n: 'Feuerspucke',
    info: 'Fliegt schnell und flach und brennt nach',
    dmg: 22,
    splash: 0.9,
    wumm: 24,
    speed: 1.25,
    grav: 0.6,
    r: 0.36,
    burn: 1,
    col: '#ff5a1f',
  },
  eili: {
    n: 'Goldregen',
    info: 'Teilt sich in der Luft in vier goldene Eier',
    dmg: 11,
    splash: 0.9,
    wumm: 12,
    speed: 1,
    r: 0.36,
    split: 4,
    spread: 0.12,
    col: '#ffd23f',
  },
};

export const kindOf = (id, char) => (id === 'spezial' ? SPECIALS[char] || SPECIALS.nuss : ITEMS[id]);

// Eigenschaft je Figur. Sie gilt auch, wenn der Gegner diese Figur ist.
export const TRAITS = {
  nuss: { n: 'Harte Schale', info: 'Der erste Treffer im Kampf macht nur halben Schaden' },
  mand: { n: 'Flinke Hände', info: 'Hat mehr Zeit zum Fangen' },
  baum: { n: 'Dicker Schädel', info: 'Jeder Treffer macht etwas weniger Schaden' },
  zitr: { n: 'Sauer', info: 'Retouren machen viel mehr Schaden' },
  rueb: { n: 'Gute Augen', info: 'Zielt weiter voraus, Spritzer machen nichts aus' },
  chri: { n: 'Zwillinge', info: 'Jeder dritte Wurf fliegt gleich zweimal' },
  brok: { n: 'Gesund', info: 'Erholt sich jede Runde um 3 Energie' },
  avo: { n: 'Zäher Kern', info: 'Steht einmal pro Kampf mit 10 Energie wieder auf' },
  zett: { n: 'Treuepunkte', info: 'Lädt die Spezialattacke viel schneller' },
  gipf: { n: 'Luftig', info: 'Spritzer und Streifschüsse machen nur halben Schaden' },
  fond: { n: 'Chäsfäde', info: 'Abgelaufene Produkte kleben fest und schaden nicht' },
  chil: { n: 'Scharf', info: 'Wirft stärker, sobald nur noch die Hälfte der Energie da ist' },
  eili: { n: 'Goldigi Schale', info: 'Nach einer Retoure schadet der nächste Treffer nicht' },
};
export const SHELL = 0.5;
export const SKULL = 0.85;
export const SOUR = 1.4;
export const FLUFFY = 0.5;
export const RAGE = 1.2;
export const TWIN = 3;
export const REGROW = 3;
export const CORE_HP = 10;
export const loadGain = (char, n) => Math.round(char === 'zett' ? n * 1.5 : n);

// Ablaufdatum: so viele eigene Würfe hält ein Produkt in der Hand. Am letzten Tag trägt es den 50%-Kleber und
// macht am meisten Schaden, danach platzt es. WC-Papier läuft nie ab.
export const SHELF_LIFE = [3, 4, 5];
export const SALE = 1.5;
export const SPOILED = 10;
export const MAX_HIT = 60; // mehr verliert man selbst nie auf einmal, auch nicht bei Happy Hour mit 50%-Kleber

// Haltbarkeit für ein neues Produkt; nie dieselbe wie bei einem anderen in der Hand, sonst liefe beides am gleichen Tag ab
export function freshDays(id, days, choices = SHELF_LIFE) {
  if (id === 'wc') return Infinity;
  const taken = Object.values(days);
  return randomOf(choices.filter(n => !taken.includes(n)));
}

const saleKind = kind => ({ ...kind, sale: true, dmg: Math.round(kind.dmg * SALE), base: Math.round(kind.dmg * SALE) });

// so wirkt das Produkt in dieser Hand jetzt gerade: mit Ablaufdatum und laufender Durchsage
export function kindIn(f, id, event) {
  const kind = kindOf(id, f.char);
  return withEvent(f.days[id] === 1 ? saleKind(kind) : kind, event);
}

// Spezialattacke laden: pro Wurf und pro Treffer, voll bei 100
export const LOAD_THROW = 22;
export const LOAD_HIT = 14;

// Fangen: Tippt man höchstens so viele Sekunden vor dem Aufprall, ist es perfekt (Retoure) oder gut (kein Schaden).
// Jede Retoure im selben Ballwechsel fliegt schneller, macht mehr Schaden und lässt weniger Zeit.
export const GRAB_PERFECT = 0.085;
export const GRAB_GOOD = 0.2;
export const GRAB_LOCK = 0.25; // zu früh getippt: so lange sind die Hände zu
export const RALLY_SHRINK = 0.86;
export const RETOUR_POINTS = 10;

// wie viel Zeit zum Fangen bleibt, anteilig (rally = bisherige Retouren in diesem Ballwechsel)
export const grabWindow = (char, kind, rally) => (kind.win ?? 1) * (char === 'mand' ? 1.35 : 1) * RALLY_SHRINK ** rally;

// Aus dem gefangenen Produkt wird eine Retoure: schneller und stärker (n = wievielte in diesem Ballwechsel)
export function retourKind(kind, n, char) {
  const heat = Math.min(2, 1.1 + 0.15 * n);
  return {
    ...kind,
    dmg: Math.round((kind.base ?? kind.dmg) * (1 + 0.25 * n) * (char === 'zitr' ? SOUR : 1)),
    base: kind.base ?? kind.dmg,
    speed: heat,
    grav: heat * heat * (kind.light ?? 1),
    bounce: 0,
    split: 0,
    burst: 0,
    wall: 0,
    pierce: false,
  };
}

// Gutscheine schweben über der Kasse. Wer hindurchwirft, löst sie ein.
export const COUPONS = {
  zwei: { n: '2 für 1', info: 'Aus einem Wurf werden zwei', col: '#e63946' },
  xxl: { n: 'XXL', info: 'Das Produkt wird riesig und macht anderthalbmal so viel Schaden', col: '#8f4fe0' },
  gratis: { n: '+15', info: 'Gibt dir 15 Energie zurück', col: '#1f9d55' },
  garantie: { n: 'Garantie', info: 'Der nächste Treffer schadet dir nicht', col: '#1f6fd1' },
};
export const COUPON_R = 0.45;
export const COUPON_HEAL = 15;

export const xxlKind = kind => ({
  ...kind,
  dmg: Math.round(kind.dmg * 1.5),
  base: Math.round((kind.base ?? kind.dmg) * 1.5),
  splash: kind.splash * 1.3,
  wumm: kind.wumm * 1.6,
});

// Gegner: hp = Energie, aim = Streuung beim Zielen (Winkel in Grad, Kraft anteilig), smart = wie oft er das beste Produkt wählt,
// grab = wie oft er fängt [gut, perfekt], rally = wie oft er eine Retoure zurückgibt, slow = Zeitlupe, wenn sein Wurf ankommt.
// hop = wie oft er nach einer Runde den Platz wechselt.
// Freiwillig: belt/roll = Kassenband läuft/Gegner rollt herum: [Weite, Tempo], note = Hinweis zu Beginn
const RIVALS = [
  {
    n: 'Lehrling',
    look: { hat: 'cap', wear: 'schuerze' },
    hp: 75,
    aim: [8, 0.11],
    smart: 0.2,
    grab: [0.05, 0.05],
    rally: 0.3,
    slow: 0.42,
    hop: 0.6,
  },
  {
    n: 'Filialleiter',
    look: { hat: 'zylinder', wear: 'fliege' },
    hp: 90,
    aim: [5, 0.07],
    smart: 0.6,
    grab: [0.1, 0.1],
    rally: 0.5,
    slow: 0.55,
    hop: 0.9,
    belt: [0.42, 1.3],
    note: 'Das Kassenband läuft!',
  },
  {
    n: 'Chef',
    look: { hat: 'krone', wear: 'smoking' },
    hp: 100,
    aim: [3.2, 0.045],
    smart: 0.9,
    grab: [0.14, 0.16],
    rally: 0.6,
    slow: 0.68,
    belt: [0.42, 1.7],
    roll: [0.45, 1.3],
    note: 'Der Chef rollt herum!',
  },
];

export const RIVAL_COUNT = RIVALS.length;

// ab dem vierten Kampf kommen Konzernchefs, jeder ist etwas besser und hat mehr Energie
export function rivalAt(wins) {
  if (wins < RIVALS.length) return RIVALS[wins];
  const k = wins - RIVALS.length + 1;
  const f = Math.max(0.3, 0.8 ** k);
  return {
    ...RIVALS[2],
    n: `Konzernchef ${k}`,
    look: { hat: 'krone', wear: 'pelz', gem: k % 2 ? 'goldzahn' : 'uhr' },
    hp: 100 + 15 * k,
    aim: [3.2 * f, 0.045 * f],
    smart: 1,
    grab: [0.15, Math.min(0.42, 0.17 + 0.06 * k)],
    rally: Math.min(0.88, 0.62 + 0.08 * k),
    slow: Math.min(0.95, 0.68 + 0.06 * k),
    roll: [0.45, 1.3 + 0.15 * k],
    note: '',
  };
}

// Punkte für einen Sieg: Stufe und übrige Energie zählen
export const winPoints = (wins, hp) => 50 * wins + Math.round(hp);
