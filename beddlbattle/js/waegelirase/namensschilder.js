// Wägelirase: Schilder mit Name und Bestweite der anderen aus der Rangliste, genau dort, wo ihr bester Lauf endete
import { clamp } from '../kern/helfer.js';
import { boards } from '../rangliste/gemeinsam.js';
import { savedName } from '../rangliste/eintragen.js';
import { localTops } from '../rangliste/geraet.js';
import { CHARS } from '../fortschritt/profil.js';
import { drawCharIcon } from '../zeichnen/figuren.js';
import { roundRect, drawSignText } from '../zeichnen/formen.js';
import { AISLE_HALF, CEILING_H, VIEW_FAR } from './regeln.js';
import { project } from './kamera.js';

const FIRST = 60; // näher am Start hängt keines
const GAP = 60; // Mindestabstand, sonst wird es unlesbar
const RECORD_GAP = 20; // Abstand zum eigenen Rekord-Banner

// Schilder für eine Runde, vom nächsten zum fernsten. Liegen zwei zu nah beisammen, zählt der bessere Platz
export function nameSigns(ownRecord) {
  const { rows, me } = boards.wagen;
  // ohne gemeinsame Rangliste: andere Namen auf diesem Gerät (probeSchilder: Beispiele auf Testseiten)
  const list = rows?.length ? rows : (window.BEDDL_CONFIG?.probeSchilder ?? localTops.wagen.list);
  const own = rows?.length ? e => e.id === me : e => e.n === savedName();
  const signs = [];
  list.forEach((e, i) => {
    if (own(e) || e.n === 'Anonym' || !(e.b >= FIRST) || Math.abs(e.b - ownRecord) < RECORD_GAP) return;
    if (signs.some(s => s.n === e.n || Math.abs(s.b - e.b) < GAP)) return;
    signs.push({ n: e.n, b: e.b, c: CHARS[e.c] ? e.c : 'nuss', place: i + 1 });
  });
  signs.sort((a, b) => a.b - b.b);
  signs.forEach((s, i) => (s.side = i % 2 ? -1 : 1));
  return signs;
}

const icons = {};
function iconOf(char) {
  if (!icons[char]) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    drawCharIcon(cv, char, false, {}); // ohne Outfit, wie in der Rangliste
    icons[char] = cv;
  }
  return icons[char];
}

// hängt seitlich von der Decke, damit die Fahrbahn frei bleibt
export function drawNameSign(c, sign, zr) {
  const mid = sign.side * (AISLE_HALF - 1.35);
  const A = project(mid - 1.35, 3.82, zr);
  const B = project(mid + 1.35, 2.87, zr);
  if (!A || !B) return;
  const alpha = Math.min(clamp((VIEW_FAR - zr) / 12, 0, 1), clamp((zr - 0.6) / 1.5, 0, 1));
  if (alpha <= 0) return;
  c.globalAlpha = alpha;
  const w = B[0] - A[0];
  const h = B[1] - A[1];
  const top = project(mid, CEILING_H, zr)[1];
  c.strokeStyle = '#8a93a3';
  c.lineWidth = Math.max(1, A[2] * 0.014);
  c.beginPath();
  for (const x of [A[0] + w * 0.15, B[0] - w * 0.15]) {
    c.moveTo(x, top);
    c.lineTo(x, A[1]);
  }
  c.stroke();
  c.fillStyle = '#1f6fd1';
  roundRect(c, A[0], A[1], w, h, h * 0.2);
  c.fill();
  c.fillStyle = '#ffffff';
  roundRect(c, A[0] + h * 0.07, A[1] + h * 0.07, w - h * 0.14, h * 0.86, h * 0.15);
  c.fill();
  const icon = h * 0.84;
  c.drawImage(iconOf(sign.c), A[0] + h * 0.1, A[1] + (h - icon) / 2, icon, icon);
  const left = A[0] + h * 0.98;
  const room = B[0] - h * 0.16 - left;
  drawSignText(c, sign.n, left + room / 2, A[1] + h * 0.34, h * 0.26, room, '#14213d');
  drawSignText(c, `Platz ${sign.place} · ${sign.b} m`, left + room / 2, A[1] + h * 0.7, h * 0.18, room, '#1f6fd1');
  c.globalAlpha = 1;
}
