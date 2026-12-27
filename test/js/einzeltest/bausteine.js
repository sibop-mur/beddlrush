// Einzeltest: Bausteine für seine Fenster, vor allem die Kacheln aller Mini-Spiele
import { loadJSON, storeJSON } from '../kern/speicher.js';
import { GOLD, NAVY, RED } from '../battle/bild.js';
import { colorOf } from '../battle/rad.js';
import { ALL_GAMES, GAMES } from '../battle/spiele.js';
import { circle, poly } from '../zeichnen/formen.js';

export const OWN_PAGE = !!window.BEDDL_CONFIG?.nurBattle; // Seite nur für BeddlBattle
export const WHOLE = 'partie'; // steht für die ganze Partie mit Glücksrad
export const KEYS = Object.keys(OWN_PAGE ? GAMES : ALL_GAMES); // «Zusammen fahren» gehört zum Wägelirase
export const titleOf = key => (key === WHOLE ? 'Ganze Partie' : ALL_GAMES[key].name);

// Die neusten Spiele stehen zuoberst und heissen «Neu», bis man sie gespielt hat
const FRESH = ['schlange', 'milch', 'bomber', 'curling', 'kunst', 'greif'];
const ORDER = [...FRESH, ...KEYS.filter(key => !FRESH.includes(key))];

const MEMORY = 'beddlrush-gespielt';
const SECTORS = 12; // Felder auf dem kleinen Glücksrad
const HALF = 39; // so weit reichen die Bilder der Spiele von der Mitte aus

const played = new Set(loadJSON(MEMORY, []));

// el('button.mini#etX', { type: 'button' }, ...Kinder)
export function el(what, props = {}, ...children) {
  const [, tag, classes = '', id = ''] = /^(\w+)((?:\.[\w-]+)*)(?:#(\w+))?$/.exec(what);
  const e = Object.assign(document.createElement(tag), props);
  if (classes) e.className = classes.slice(1).replaceAll('.', ' ');
  if (id) e.id = id;
  e.append(...children);
  return e;
}
export const button = (what, txt, onclick) => el(`button${what}`, { type: 'button', textContent: txt, onclick });

// Glücksrad, so gross wie die Bilder der Spiele
function drawWheel(c) {
  c.fillStyle = NAVY;
  circle(c, 0, 3, 33);
  for (let k = 0; k < SECTORS; k++) {
    const mid = ((k - SECTORS / 4) * 2 * Math.PI) / SECTORS;
    c.fillStyle = colorOf(k);
    c.beginPath();
    c.moveTo(0, 3);
    c.arc(0, 3, 28.5, mid - Math.PI / SECTORS, mid + Math.PI / SECTORS);
    c.fill();
  }
  c.fillStyle = NAVY;
  circle(c, 0, 3, 10);
  c.fillStyle = GOLD;
  circle(c, 0, 3, 7);
  poly(c, [
    [-8, -35],
    [8, -35],
    [0, -19],
  ]);
  c.lineJoin = 'round';
  c.lineWidth = 5;
  c.strokeStyle = '#ffffff';
  c.stroke();
  c.fillStyle = RED;
  c.fill();
}

// Jedes Spiel hat dieselbe Farbe wie auf dem Glücksrad
function colorFor(key) {
  if (key === WHOLE) return '#ffd76a';
  const col = colorOf(Object.keys(ALL_GAMES).indexOf(key));
  return col === '#ffffff' ? '#dfe6f4' : col;
}

// Bild eines Spiels auf farbigem Grund
export function icon(key, size) {
  const canvas = el('canvas.eticon');
  canvas.width = canvas.height = size * 3;
  canvas.style.width = canvas.style.height = `${size}px`;
  canvas.style.background = colorFor(key);
  const c = canvas.getContext('2d');
  c.scale((size * 1.5) / HALF, (size * 1.5) / HALF);
  c.translate(HALF, HALF);
  if (key === WHOLE) drawWheel(c);
  else ALL_GAMES[key].icon(c);
  return canvas;
}

// Häkchen, wenn man das Spiel auf diesem Handy schon gespielt hat, sonst vielleicht «Neu»
function showMark(tile) {
  const { key } = tile.dataset;
  const done = played.has(key);
  const fresh = !done && FRESH.includes(key);
  const mark = tile.querySelector('i');
  mark.hidden = !done && !fresh;
  mark.textContent = fresh ? 'Neu' : '✓';
  mark.classList.toggle('fresh', fresh);
  tile.setAttribute('aria-label', titleOf(key) + (done ? ', schon gespielt' : fresh ? ', neu' : ''));
}

// Auf schmalen Handys trennt der Browser lange Namen an dieser Stelle
const splittable = name => name.replace(/^(Wägeli|Taschen|Wackel)/, '$1\u00ad');

function tile(key, onPick) {
  const b = button('.ettile', '', () => onPick(key));
  b.dataset.key = key;
  b.append(icon(key, 62), el('b', { textContent: splittable(titleOf(key)) }), el('i'));
  showMark(b);
  return b;
}

// Raster mit allen Spielen
export const grid = onPick => el('div.etgrid', {}, ...ORDER.map(key => tile(key, onPick)));

export function markPlayed(keys) {
  for (const key of keys) played.add(key);
  storeJSON(MEMORY, [...played]);
  document.querySelectorAll('.ettile').forEach(showMark);
}
