// Chassechampf: Produkte, Spezialattacken und Gegner

// Welt: 10 breit, Boden bei y = 0, y zeigt nach oben. Zeit in Sekunden.
export const WORLD_W = 10;
export const GRAVITY = 14;
export const MAX_SPEED = 15;
export const FULL_HP = 100;
export const TURN_TIME = 10;
export const BURN_DAMAGE = 10;
export const HAND_SIZE = 3;

// dmg = Schaden beim Volltreffer, splash = Umkreis, in dem es noch halb so stark wirkt, wumm = Kraft gegen Kartons und Kisten,
// speed = Wurftempo, r = Grösse, w = wie oft das Produkt in der Hand auftaucht.
// Freiwillig: grav (Schwerkraft), bounce (Anzahl Aufpraller), split (teilt sich ganz oben in so viele Teile), spread (Streuung dabei),
// burst (mehrere Würfe hintereinander), pierce (fliegt durch Kisten), blind (Runden ohne Zielhilfe), burn (Runden mit Nachbrennen),
// wrap (Gegner setzt aus), wall (baut eine Mauer), heal (heilt, statt zu fliegen)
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
    info: 'Schwer, fliegt weniger weit, macht viel Schaden',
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
    info: 'Spritzt weit und nimmt die Sicht zum Zielen',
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
    info: 'Brennt in der nächsten Runde nach',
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
};

export const kindOf = (id, char) => (id === 'spezial' ? SPECIALS[char] || SPECIALS.nuss : ITEMS[id]);

// Spezialattacke laden: pro Wurf und pro Treffer, voll bei 100
export const LOAD_THROW = 22;
export const LOAD_HIT = 14;

// Gegner: hp = Energie, aim = Streuung beim Zielen (Winkel in Grad, Kraft anteilig), smart = wie oft er das beste Produkt wählt
const RIVALS = [
  { n: 'Lehrling', hat: 'cap', hp: 70, aim: [10.5, 0.14], smart: 0.2 },
  { n: 'Filialleiter', hat: 'koch', hp: 100, aim: [5.5, 0.075], smart: 0.6 },
  { n: 'Chef', hat: 'krone', hp: 110, aim: [3.4, 0.045], smart: 0.9 },
];

// ab dem vierten Kampf kommen Konzernchefs, jeder zielt etwas besser und hat mehr Energie
export function rivalAt(wins) {
  if (wins < RIVALS.length) return RIVALS[wins];
  const k = wins - RIVALS.length + 1;
  const f = Math.max(0.35, 0.88 ** k);
  return { n: `Konzernchef ${k}`, hat: 'krone', hp: 110 + 10 * k, aim: [3.4 * f, 0.045 * f], smart: 1 };
}

// Punkte für einen Sieg: Stufe und übrige Energie zählen
export const winPoints = (wins, hp) => 50 * wins + Math.round(hp);
