// Wägelirase: Themenbereiche und ihre Reihenfolge
import { shade, mixColor, luminance } from '../kern/farben.js';

const AISLE_SIGNS = [
  'Getränke',
  'Süsses',
  'Frischprodukte',
  'Haushalt',
  'Znüni',
  'Brot & Gebäck',
  'Milchprodukte',
  'Kaffee & Tee',
];

const SHELF_COLORS = [
  '#e63946',
  '#3a86ff',
  '#ffd23f',
  '#06d6a0',
  '#ff8c1a',
  '#8f50d9',
  '#f4a261',
  '#2a9d8f',
  '#ef476f',
  '#118ab2',
  '#fdfdfd',
  '#7cb518',
];

// Welten (Stages): 350 m Hauptgang zum Einfahren, dann ein Themenbereich (300 m), danach 200 m Hauptgang usw.
// Mit 30 % folgt direkt ein zweiter Themenbereich (nie mehr als zwei hintereinander). Weihnachtsmarkt nur im Dezember.
const THEME_LEN = 300;
const MAIN_AISLE_LEN = 200;
const THEME_CHAIN_CHANCE = 0.3;
const IS_DECEMBER = new Date().getMonth() === 11;

// goods: Produkte in den Regalen (siehe ware.js), '' = Kartons
// floorKind: Art des Bodens (siehe boden.js), oak: wie hell das Holz ist (0 bis 1)
export const STAGES = {
  gang: {
    n: 'Hauptgang',
    welcome: 'Zurück im Hauptgang',
    bg: '#dfe4ec',
    back: '#cfd6e1',
    ceil: '#d3dae5',
    lamp: '#fffdf2',
    floor: '#efe9de',
    floorKind: 'eiche',
    wall: '#cdd4de',
    upper: '#e4e9f0',
    stripe: '#ff8c1a',
    edge: '#eef1f5',
    pcol: SHELF_COLORS,
    goods: ['flasche', 'dose', '', 'glas', 'milch', 'beutel', ''],
    banner: 'AKTION',
    bcol: ['#f04a52', '#c81d2b'],
    aisles: AISLE_SIGNS,
  },
  kuehl: {
    n: 'Kühlecke',
    welcome: 'Brrr, die Kühlecke!',
    bg: '#e2eef8',
    back: '#cddff0',
    ceil: '#d6e4f0',
    lamp: '#f4fbff',
    floor: '#eef6fb',
    floorKind: 'platten',
    wall: '#c3d8ea',
    upper: '#dde9f4',
    stripe: '#2f9fe0',
    edge: '#f4f9fd',
    pcol: [
      '#3a86ff',
      '#ffffff',
      '#8ecae6',
      '#e63946',
      '#ffd23f',
      '#219ebc',
      '#f4a6c8',
      '#a7c957',
      '#023e8a',
      '#fdfdfd',
    ],
    goods: ['', 'milch', '', 'glas', 'beutel'],
    banner: '-18 °C',
    bcol: ['#4aa8ec', '#1f6fb8'],
    glass: true,
    tall: ['pizza', 'pizza', 'wagen'],
    low: ['truhe', 'truhe', 'banner'],
    aisles: ['Glacé', 'Tiefkühl', 'Pizza', 'Gefrorenes'],
  },
  nacht: {
    n: 'Night Shopping',
    welcome: 'Night Shopping!',
    bg: '#dfe4ec',
    back: '#cfd6e1',
    ceil: '#c9d0dc',
    lamp: '#8d95a3',
    floor: '#efe9de',
    floorKind: 'beton',
    wall: '#cdd4de',
    upper: '#e4e9f0',
    stripe: '#8f50d9',
    edge: '#eef1f5',
    pcol: SHELF_COLORS,
    goods: ['flasche', 'dose', 'dose', 'beutel', ''],
    banner: 'NACHT',
    bcol: ['#8f50d9', '#5b2a9e'],
    dark: true,
    aisles: ['Mitternacht', 'Spätverkauf', 'Nachtschicht', 'Schlaflos'],
  },
  markt: {
    n: 'Gemüse-Markt',
    welcome: 'Frisch vom Markt!',
    bg: '#efe7da',
    back: '#e2d6c3',
    ceil: '#e5dccd',
    lamp: '#fff8e6',
    floor: '#efe2cc',
    floorKind: 'eiche',
    oak: 0.62,
    wall: '#a8794a',
    upper: '#ece3d4',
    stripe: '#3f9b45',
    edge: '#c99a62',
    pcol: [
      '#3f9b45',
      '#7cb518',
      '#e63946',
      '#ff8c1a',
      '#ffd23f',
      '#2e6b1f',
      '#f77f00',
      '#9ccc65',
      '#c8102e',
      '#8bc34a',
    ],
    goods: [],
    banner: 'FRISCH',
    bcol: ['#4caf50', '#2e7d32'],
    crate: true,
    mist: true,
    tall: ['kisten', 'kisten', 'wagen'],
    low: ['melone', 'melone', 'pfuetze', 'banner'],
    aisles: ['Früchte', 'Gemüse', 'Salat', 'Kräuter'],
  },
  aktion: {
    n: 'Aktionstag',
    welcome: 'Aktionstag!',
    bg: '#f2e4e4',
    back: '#e8d3d5',
    ceil: '#ecdcdc',
    lamp: '#fffdf2',
    floor: '#f6ecd9',
    floorKind: 'beton',
    wall: '#d9c9cd',
    upper: '#f1e4e6',
    stripe: '#e63946',
    edge: '#ffd23f',
    pcol: SHELF_COLORS,
    goods: ['', 'flasche', 'dose', 'beutel', ''],
    banner: '-50%',
    bcol: ['#ffd23f', '#f0a500'],
    btxt: '#c81d2b',
    tags: true,
    tall: ['palette', 'kunde', 'kunde', 'wagen'],
    low: ['karton', 'banner', 'banner'],
    aisles: ['Aktion', 'Tiefpreis', 'Multipack', 'Sale'],
  },
  xmas: {
    n: 'Weihnachtsmarkt',
    welcome: 'Frohe Weihnachten!',
    bg: '#e4e9f0',
    back: '#d3dbe6',
    ceil: '#d9e0ea',
    lamp: '#fff3d6',
    floor: '#f3efe8',
    floorKind: 'eiche',
    wall: '#cfd7e1',
    upper: '#e8edf3',
    stripe: '#c81d2b',
    edge: '#f4f7fb',
    pcol: [
      '#c81d2b',
      '#2e9b4a',
      '#ffd23f',
      '#ffffff',
      '#e63946',
      '#1d6b33',
      '#d4a017',
      '#f4f1ea',
      '#8e0e1d',
      '#3f9b45',
    ],
    goods: ['blech', '', 'flasche', 'blech', 'beutel'],
    banner: 'X-MAS',
    bcol: ['#2e9b4a', '#1d6b33'],
    lights: true,
    tall: ['baum', 'baum', 'wagen'],
    low: ['geschenk', 'geschenk', 'banner'],
    aisles: ['Guetzli', 'Lebkuchen', 'Deko', 'Grittibänz'],
  },
  bayram: {
    n: 'Bayram-Basar',
    welcome: 'İyi Bayramlar!',
    bg: '#f1e6d6',
    back: '#e6d6bf',
    ceil: '#eadcc8',
    lamp: '#fff1d0',
    floor: '#f4ead8',
    floorKind: 'fisch',
    oak: 0.6,
    wall: '#c9b79c',
    upper: '#efe3d0',
    stripe: '#14918c',
    edge: '#d4a017',
    pcol: [
      '#d4a017',
      '#c8102e',
      '#14918c',
      '#7cb518',
      '#f4a6c8',
      '#f4f1ea',
      '#a0521b',
      '#e9c46a',
      '#8e0e1d',
      '#2a9d8f',
    ],
    goods: ['blech', 'glas', '', 'blech', 'beutel'],
    banner: 'BAYRAM',
    bcol: ['#c8102e', '#8e0e1d'],
    btxt: '#ffd23f',
    lights: ['#ffd23f', '#ffb703', '#fff1b8', '#ff8c1a'],
    lstrip: '#d4a017',
    fener: true,
    tall: ['baklava', 'baklava', 'wagen'],
    low: ['lokum', 'schwein', 'schwein', 'banner'],
    aisles: ['Baklava', 'Lokum', 'Çay & Kahve', 'Süssigkeiten'],
  },
  drogerie: {
    n: 'Drogerie & Apotheke',
    welcome: 'Frisch gepudert!',
    bg: '#f1f6f5',
    back: '#e1edeb',
    ceil: '#edf4f3',
    lamp: '#ffffff',
    floor: '#fbfbfb',
    floorKind: 'platten',
    wall: '#d6e6e2',
    upper: '#f2f7f6',
    stripe: '#2fb38a',
    edge: '#f6c9da',
    pcol: [
      '#f4a6c8',
      '#ffffff',
      '#8fd3c1',
      '#e0559a',
      '#c7b8ea',
      '#2fb38a',
      '#ffd6e5',
      '#9ad0ec',
      '#ff8fab',
      '#f4f1ea',
    ],
    goods: ['spray', 'flacon', '', 'glas', 'flacon'],
    banner: 'BEAUTY\n-30%',
    bcol: ['#e0559a', '#b8336a'],
    btxt: '#ffffff',
    kreuz: true,
    tall: ['parfum', 'parfum', 'wagen'],
    low: ['watte', 'shampoo', 'banner'],
    aisles: ['Parfum', 'Pflege', 'Apotheke', 'Make-up'],
  },
};

// pcold/pcoll: dunkler für Seitenflächen, heller für Etiketten; board: Oberseite der Regalböden
for (const k in STAGES) {
  STAGES[k].pcold = STAGES[k].pcol.map(c => shade(c, 0.72));
  STAGES[k].pcoll = STAGES[k].pcol.map(c => mixColor(c, '#fffaf0', luminance(c) > 0.8 ? 0.2 : 0.55));
  STAGES[k].board = mixColor(STAGES[k].edge, shade(STAGES[k].wall, 0.9), 0.7);
}

// Welt an der Stelle zw (Meter seit Start). Die Reihenfolge wird pro Runde ausgelost, nie zweimal dieselbe hintereinander.
// Abschnitt an der Stelle zw (Meter seit Start): {s: Anfang, e: Ende, k: Welt, i: Nummer}. Die Abschnitte werden pro Runde bei Bedarf ausgelost.
export function segmentAt(st, zw) {
  const g = st.segs;
  if (!g) return null;
  while (g[g.length - 1].e <= zw) {
    const l = g[g.length - 1];
    if (l.k === 'gang' || (!l.chain && Math.random() < THEME_CHAIN_CHANCE)) {
      if (!st.deck || !st.deck.length) {
        st.deck = ['kuehl', 'nacht', 'markt', 'aktion', 'bayram', 'drogerie']
          .concat(IS_DECEMBER ? ['xmas'] : [])
          .sort(() => Math.random() - 0.5);
      }
      let j = st.deck.findIndex(x => x !== st.lastTh);
      if (j < 0) j = 0;
      const k = st.deck.splice(j, 1)[0];
      st.lastTh = k;
      g.push({ s: l.e, e: l.e + THEME_LEN, k, i: g.length, chain: l.k !== 'gang' });
    } else g.push({ s: l.e, e: l.e + MAIN_AISLE_LEN, k: 'gang', i: g.length });
  }
  for (let j = g.length - 1; j > 0; j--) if (g[j].s <= zw) return g[j];
  return g[0];
}

export function stageAt(st, zw) {
  const g = segmentAt(st, zw);
  return g ? g.k : 'gang';
}
