// Wägelirase: Masse, Hindernisse und Power-ups
// Welt: x quer (3 Spuren), y Höhe, z nach vorn (Meter). z ist relativ zum Wagen (0 = Wagen).

import { clamp } from '../kern/helfer.js';
import { playsAs } from '../fortschritt/talente.js';

// Meter: Breite einer Spur, Abstand der Kamera zum Wägeli, Sichtweite, halbe Gangbreite, Regalhöhe, Deckenhöhe, Länge eines Regals
export const LANE_W = 1.15;
export const CAM_DIST = 3.4;
export const VIEW_FAR = 64;
export const AISLE_HALF = LANE_W * 1.5 + 0.45;
export const SHELF_H = 3.62;
export const CEILING_H = 4.7;
export const SHELF_LEN = 2.6;

// Schwierigkeit an der Stelle d (Meter seit Start). Ab HARDER_FROM wird es bis HARDEST_AT langsam nochmals schneller und dichter.
const HARDER_FROM = 2500;
const HARDEST_AT = 6000;
const lateness = d => clamp((d - HARDER_FROM) / (HARDEST_AT - HARDER_FROM), 0, 1);
const FIRST_EVENT_AT = 1500; // hier kommt die erste Überraschung
export const DOUBLE_FROM = HARDER_FROM; // ab hier zählt jeder Meter doppelt

// Tempo in m/s: 9 am Start, ca. 13 bei 700 m, 16 bei 1500 m, 18 bei 2500 m, 22 bei 6000 m
export const rideSpeed = d => 9 + 11 * (1 - Math.exp(-d / 1500)) + 2.5 * lateness(d);

// Zeit (s) bis zur nächsten Hindernis-Reihe: im Mittel 1,2 am Start, 0,9 bei 2500 m, 0,8 bei 6000 m, nie unter 0,62
export function rowTime(d) {
  const f = 1 - 0.25 * Math.min(1, d / HARDER_FROM) - 0.1 * lateness(d);
  return Math.max(0.62, (0.95 + Math.random() * 0.55) * f);
}

// Zweite Chance: pro volle 100 m etwa so viel, wie man auf 100 m einsammelt, am Anfang mindestens 50 Rp
export const chancePrice = d => Math.max(50, 15 * Math.floor(d / 100));

// Text am Rundenende, je nach Hindernis
export const DEATH_TEXTS = {
  regal: 'Ins Regal gekracht!',
  wagen: 'In die Wägeli gekracht!',
  karton: 'Über Kartons gestolpert!',
  banner: 'Kopf einziehen!',
  erwischt: 'Vom Detektiv erwischt!',
  pizza: 'Pizza-Turm umgefahren!',
  truhe: 'Glacé-Truhe erwischt!',
  kisten: 'In die Kisten gekracht!',
  melone: 'Von der Melone erwischt!',
  palette: 'Palettenberg gerammt!',
  kunde: 'Kunde angefahren!',
  baum: 'Weihnachts\u00adbaum gerammt!',
  geschenk: 'Über Geschenke gestolpert!',
  baklava: 'In die Baklava gekracht!',
  lokum: 'Über Lokum gestolpert!',
  schwein: 'Haram! Ins Schwein gefahren!',
  parfum: 'Parfum-Turm umgeworfen!',
  watte: 'Über Watte gestolpert!',
  putzer: 'In die Putzmaschine gekracht!',
  warnschild: 'Übers Warnschild gestolpert!',
  gitter: 'Ins Rollgitter gekracht!',
  sperre: 'Im Absperrband hängen geblieben!',
};

// hohe und niedrige Hindernisse im Hauptgang (Themenbereiche haben eigene), doppelt = häufiger
export const TALL_DEFAULT = ['regal', 'regal', 'wagen'];
export const LOW_DEFAULT = ['karton', 'pfuetze', 'banner'];

// Länge der Hindernisse in Metern
export const OBSTACLE_LEN = {
  regal: 0.8,
  wagen: 3.4,
  karton: 0.9,
  pfuetze: 2.2,
  banner: 0.25,
  pizza: 0.8,
  truhe: 1.5,
  kisten: 0.9,
  melone: 0.8,
  palette: 1,
  kunde: 1.2,
  baum: 0.8,
  geschenk: 0.9,
  baklava: 0.85,
  lokum: 0.9,
  schwein: 0.9,
  parfum: 0.85,
  watte: 0.9,
  shampoo: 2.2,
  putzer: 1.7,
  warnschild: 0.5,
  gitter: 0.25,
  sperre: 0.25,
};

// Höhe, ab der man über ein Hindernis hinweg ist (alles andere: hoch, ausweichen oder Sprungfedern)
export const CLEAR_HEIGHT = {
  karton: 0.7,
  truhe: 0.75,
  geschenk: 0.7,
  melone: 0.7,
  lokum: 0.7,
  schwein: 0.75,
  watte: 0.7,
  warnschild: 0.7,
  sperre: 0.7,
};
export const TALL_TYPES = new Set([
  'regal',
  'wagen',
  'pizza',
  'kisten',
  'palette',
  'baum',
  'kunde',
  'baklava',
  'parfum',
  'putzer',
]);
export const obstacleX = o => (o.x != null ? o.x : (o.l - 1) * LANE_W);

// Dachhöhe der Wägeli-Schlangen, Rampenlänge, Flughöhe der Rakete (m), so lange jagt der Detektiv (s)
export const ROOF_H = 1.13;
export const RAMP_LEN = 2.4;
export const FLY_H = 2.2;
const CHASE_TIME = 6.5;
export const chaseTime = () => (playsAs('zitr') ? 4 : CHASE_TIME);

// Power-ups: d = Dauer (s), w = Gewicht beim Auslosen, col = Farbe, n = Meldung
export const POWERUPS = {
  magnet: { d: 8, w: 26, col: '#d62828', n: 'Magnet!' },
  schild: { d: 10, w: 20, col: '#0fa08c', n: 'Schutzschild!' },
  x2: { d: 10, w: 20, col: '#e8a000', n: 'Doppelte Punkte!' },
  feder: { d: 10, w: 20, col: '#2f9fe0', n: 'Sprungfedern!' },
  rakete: { d: 6, w: 14, col: '#ff6b1a', n: 'Rakete!' },
  pflaster: { d: 1, w: 0, col: '#e0559a', n: 'Pflaster!' },
};

// Was eine Figur an den Power-ups ändert: Erdnüssli das Schild, Brokkoli alle anderen
export function powerupTime(t) {
  const { d } = POWERUPS[t];
  if (t === 'schild') return playsAs('nuss') ? d + 5 : d;
  return playsAs('brok') ? d * 1.4 : d;
}

// Chance auf ein Power-up pro Hindernis-Reihe ab 120 m
const POWERUP_CHANCE = 0.1;
export const powerupChance = () => POWERUP_CHANCE * (playsAs('rueb') ? 1.4 : 1);
export const CLOUD_GAP = 55; // so viele Meter liegen mindestens zwischen zwei Parfumwolken

export function newRunState() {
  return {
    phase: 'menu',
    t: 0,
    dist: 0,
    v: 9,
    lane: 1,
    x: 0,
    y: 0,
    vy: 0,
    gnd: 0,
    duck: 0,
    dk: 0,
    coins: 0,
    pts: 0,
    ptsF: 0,
    obs: [],
    cns: [],
    pks: [],
    nextZ: 28,
    shield: 0,
    ram: playsAs('baum'), // rammt ein niedriges Hindernis weg
    core: playsAs('avo'), // steht einmal wieder auf
    tired: false, // danach gibt es viel weniger Punkte
    magnet: 0,
    x2: 0,
    feder: 0,
    rakete: 0,
    fly: [], // vom Magnet angezogene Rappen unterwegs ins Wägeli
    waves: [], // Druckwellen der Sprungfedern
    grace: 0,
    camUp: 0,
    chase: 0,
    intro: 0,
    stT: 0,
    stum: 0,
    wob: 0,
    det: -6,
    detX: 1,
    detSide: 1,
    halt: 0,
    lastPu: '',
    deadT: 0,
    dead: '',
    camX: 0,
    cam: 0,
    fx: [],
    mile: 500,
    segs: [{ s: 0, e: 350, k: 'gang', i: 0 }],
    deck: [],
    lastTh: '',
    stI: 0,
    recD: 0,
    recHit: false,
    signs: [], // Namensschilder der anderen, vom nächsten zum fernsten
    signNr: 0, // das nächste davon
    tkD: 50,
    lastBox: 0,
    lastCloud: 0,
    twin: 0, // gezählte Rappen fürs Chriesi
    cStr: 0,
    cLast: -9,
    rain: 0,
    rainT: 0,
    lastRain: -999,
    ev: null, // geplante oder laufende Überraschung, siehe ueberraschung.js
    nextEv: FIRST_EVENT_AT,
    lastEv: '',
    clouds: [],
    sneeze: 0,
    pflaster: 0,
    // Pannen im Rennen zu zweit, siehe battle/pannen.js
    drift: 0, // so weit zieht es zur Seite
    heavy: 0, // so lange lenkt es noch schwer und springt kaum
    soap: null, // Seifenboden von s bis e
    stamps: 0,
    vx: 0,
    dark: 0,
    cold: 0,
    snow: 0,
    br: [],
    brT: 0,
    // Rennen zu zweit im BeddlBattle, siehe battle/wagenrennen.js
    race: false,
    ally: false, // zusammen unterwegs mit nur einem Leben, siehe battle/duo.js
    from: 0, // Tempo und Dichte wie so viele Meter weiter
    pace: 1, // Faktor aufs Tempo
    lightsOff: 0, // so lange ist das Licht aus
    extras: [], // zusätzliche Sachen auf der Strecke: { z, draw(c, z relativ) }
  };
}
