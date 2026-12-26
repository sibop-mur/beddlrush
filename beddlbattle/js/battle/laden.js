// BeddlBattle: Laden von oben, für Undercover und Taschenlampe. Regale stehen im Weg, beim Gehen und fürs Licht.
import { shade } from '../kern/farben.js';
import { clamp, hash, mod } from '../kern/helfer.js';
import { linearGradient, poly, roundRect, drawTextOn } from '../zeichnen/formen.js';
import { drawItem } from '../zeichnen/artikel.js';
import { drawGoods, goodsSize } from '../waegelirase/ware.js';

// ---------- Wege ----------

const E = 0.01;

// Schneidet die Strecke das Rechteck? Dem Rand entlang ist erlaubt
function cuts([x0, y0, x1, y1], ax, ay, bx, by) {
  let from = 0;
  let to = 1;
  for (const [a, d, lo, hi] of [
    [ax, bx - ax, x0 + E, x1 - E],
    [ay, by - ay, y0 + E, y1 - E],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (a <= lo || a >= hi) return false;
      continue;
    }
    const [q, r] = [(lo - a) / d, (hi - a) / d];
    from = Math.max(from, Math.min(q, r));
    to = Math.min(to, Math.max(q, r));
    if (from >= to) return false;
  }
  return true;
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// blocks: Regale als [x, y, Breite, Höhe], room: [x0, y0, x1, y1] für die Füsse, margin: so viel Abstand hält man
export function newFloor(blocks, room, margin) {
  const fat = blocks.map(([x, y, w, h]) => [x - margin, y - margin, x + w + margin, y + h + margin]);
  const holds = ([x0, y0, x1, y1], x, y) => x > x0 + E && x < x1 - E && y > y0 + E && y < y1 - E;
  const free = (x, y) => !fat.some(r => holds(r, x, y));
  const clear = (a, b) => !fat.some(r => cuts(r, ...a, ...b));
  const inRoom = ([x, y]) => x >= room[0] && x <= room[2] && y >= room[1] && y <= room[3];
  const nodes = fat
    .flatMap(([x0, y0, x1, y1]) => [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ])
    .filter(p => inRoom(p) && free(...p));
  const links = nodes.map(a => nodes.map(b => (clear(a, b) ? dist(a, b) : Infinity)));

  // nächster Ort, an dem man stehen kann
  function nearest(px, py) {
    const [x, y] = [clamp(px, room[0], room[2]), clamp(py, room[1], room[3])];
    const r = fat.find(f => holds(f, x, y));
    if (!r) return [x, y];
    const spots = [
      [r[0], y],
      [r[2], y],
      [x, r[1]],
      [x, r[3]],
    ].filter(p => inRoom(p) && free(...p));
    return spots.sort((a, b) => dist(a, [x, y]) - dist(b, [x, y]))[0] || [x, y];
  }

  // kürzester Weg um die Regale herum, als Liste von Punkten
  function route(a, b) {
    if (clear(a, b)) return [a, b];
    const cost = nodes.map(n => (clear(a, n) ? dist(a, n) : Infinity));
    const prev = nodes.map(() => -1);
    const open = new Set(nodes.keys());
    while (open.size) {
      let at = -1;
      for (const i of open) if (at < 0 || cost[i] < cost[at]) at = i;
      open.delete(at);
      if (cost[at] === Infinity) break;
      for (const i of open) {
        const c = cost[at] + links[at][i];
        if (c < cost[i]) [cost[i], prev[i]] = [c, at];
      }
    }
    let end = -1;
    let least = Infinity;
    nodes.forEach((n, i) => {
      const c = clear(n, b) ? cost[i] + dist(n, b) : Infinity;
      if (c < least) [end, least] = [i, c];
    });
    const path = [b];
    for (let i = end; i >= 0; i = prev[i]) path.unshift(nodes[i]);
    return [a, ...path];
  }

  // Schritt mit dem Steuerkreis: An Regalen und Wänden gleitet man entlang
  function slide(x, y, dx, dy) {
    let nx = clamp(x + dx, room[0], room[2]);
    if (!free(nx, y)) nx = x;
    let ny = clamp(y + dy, room[1], room[3]);
    if (!free(nx, ny)) ny = y;
    return [nx, ny];
  }

  return { blocks, room, free, clear, nearest, route, slide };
}

// So weit kommt das Licht von (x, y) aus in Richtung a, bis ein Regal im Weg steht
export function reach(blocks, x, y, a, max) {
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  let far = max;
  for (const [bx, by, w, h] of blocks) {
    let from = -Infinity;
    let to = Infinity;
    for (const [o, d, lo, hi] of [
      [x, dx, bx, bx + w],
      [y, dy, by, by + h],
    ]) {
      // fast parallel zur Kante: rechnet sich ohne Sonderfall, wenn man nicht durch null teilt
      const e = Math.abs(d) < 1e-6 ? 1e-6 : d;
      from = Math.max(from, Math.min((lo - o) / e, (hi - o) / e));
      to = Math.min(to, Math.max((lo - o) / e, (hi - o) / e));
    }
    if (to > 0 && from < to && from < far) far = Math.max(0, from);
  }
  return far;
}

// Alles, was man von (x, y) aus sieht, als Liste von Eckpunkten: knapp neben jeder Regalecke ein Blick, dazu rundherum einige.
// into = so weit reicht der Blick noch ins Regal hinein, damit man seine Vorderseite sieht
export function sight(blocks, x, y, max, into = 0) {
  const views = Array.from({ length: 24 }, (_, q) => (q / 24) * 2 * Math.PI);
  for (const [bx, by, w, h] of blocks) {
    for (const px of [bx, bx + w]) {
      for (const py of [by, by + h]) {
        const a = mod(Math.atan2(py - y, px - x), 2 * Math.PI);
        views.push(a - 0.002, a + 0.002);
      }
    }
  }
  return views
    .sort((a, b) => a - b)
    .map(a => {
      const d = reach(blocks, x, y, a, max) + into;
      return [x + Math.cos(a) * d, y + Math.sin(a) * d];
    });
}

export const lengthOf = path => path.slice(1).reduce((n, p, i) => n + dist(path[i], p), 0);

// Punkt nach so vielen Einheiten auf dem Weg, dazu die Richtung
export function along(path, d) {
  let left = Math.max(0, d);
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const len = dist(a, b);
    if (left < len) {
      const u = left / len;
      return {
        x: a[0] + (b[0] - a[0]) * u,
        y: a[1] + (b[1] - a[1]) * u,
        dx: (b[0] - a[0]) / len,
        dy: (b[1] - a[1]) / len,
      };
    }
    left -= len;
  }
  const [x, y] = path[path.length - 1];
  return { x, y, dx: 0, dy: 0, done: true };
}

// ---------- Zeichnen ----------

// Plattenboden, in Feld-Einheiten von x0/y0 bis x1/y1
export function paintTiles(c, [x0, y0, x1, y1], light, dark, line) {
  const [w, h] = [48, 40];
  c.fillStyle = light;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  const cols = [Math.floor(x0 / w), Math.ceil(x1 / w)];
  const rows = [Math.floor(y0 / h), Math.ceil(y1 / h)];
  c.fillStyle = dark;
  for (let r = rows[0]; r < rows[1]; r++) {
    for (let q = cols[0]; q < cols[1]; q++) if ((q + r) % 2) c.fillRect(q * w, r * h, w, h);
  }
  c.strokeStyle = line;
  c.lineWidth = 1.2;
  c.beginPath();
  for (let q = cols[0]; q <= cols[1]; q++) {
    c.moveTo(q * w, y0);
    c.lineTo(q * w, y1);
  }
  for (let r = rows[0]; r <= rows[1]; r++) {
    c.moveTo(x0, r * h);
    c.lineTo(x1, r * h);
  }
  c.stroke();
}

function floorShadow(c, x, y, w, h) {
  c.fillStyle = 'rgba(20,33,61,.2)';
  roundRect(c, x - 4, y + h - 9, w + 11, 17, 8);
  c.fill();
}

// Marktstand mit einem Produkt, [x, y, w, h] ist alles, was man davon sieht
export function paintStand(c, [x, y, w, h], type, col) {
  floorShadow(c, x, y, w, h);
  // Kiste mit schräger Auslage
  c.fillStyle = shade(col, 0.72);
  roundRect(c, x, y + 8, w, h - 8, 6);
  c.fill();
  c.fillStyle = '#7a4a22';
  roundRect(c, x + 5, y + 4, w - 10, h - 20, 4);
  c.fill();
  const n = 4;
  const step = (w - 18) / n;
  for (const [r, dy] of [
    [0, 12],
    [1, 27],
  ]) {
    for (let q = 0; q < n - r; q++) {
      c.save();
      c.translate(x + 9 + step * (q + 0.5 + r * 0.5), y + dy);
      c.scale(39, 39);
      c.rotate(((hash(q + r * 9, w) % 9) - 4) * 0.03);
      drawItem(c, type);
      c.restore();
    }
  }
  // Front mit Streifen
  c.fillStyle = linearGradient(c, 0, y + h - 18, 0, y + h, [
    [0, col],
    [1, shade(col, 0.82)],
  ]);
  roundRect(c, x, y + h - 18, w, 18, 5);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.85)';
  roundRect(c, x + w / 2 - 25, y + h - 15, 50, 12, 6);
  c.fill();
  c.fillStyle = shade(col, 0.6);
  roundRect(c, x + w / 2 - 17, y + h - 10.5, 34, 3, 1.5);
  c.fill();
}

const KINDS = ['flasche', 'dose', 'glas', 'milch', 'beutel', 'spray', 'flacon'];
const COLS = ['#e63946', '#3a86ff', '#ffc233', '#2fb36d', '#8f4fe0', '#ff8c1a', '#e0559a'];

// Regal mit gemischter Ware
export function paintShelf(c, [x, y, w, h], seed) {
  floorShadow(c, x, y, w, h);
  c.fillStyle = '#a86f38';
  roundRect(c, x, y + 14, w, h - 14, 4);
  c.fill();
  c.fillStyle = '#d9a566';
  poly(c, [
    [x, y + 15],
    [x + 7, y],
    [x + w - 7, y],
    [x + w, y + 15],
  ]);
  c.fill();
  const rows = Math.max(1, Math.round((h - 16) / 38));
  const row = (h - 18) / rows;
  const m = row * 1.9;
  let pick = 0;
  const next = list => list[hash(seed, pick++) % list.length];
  for (let r = 0; r < rows; r++) {
    const top = y + 16 + r * row;
    c.fillStyle = '#6d4420';
    c.fillRect(x + 4, top + 2, w - 8, row - 5);
    for (let px = x + 7; px < x + w - 14; px += 3) {
      const kind = next(KINDS);
      const col = next(COLS);
      const gw = goodsSize(kind).w * m;
      if (px + gw > x + w - 5) break;
      for (let k = 0; k < 3 && px + gw < x + w - 5; k++, px += gw * 1.08) {
        drawGoods(c, kind, col, px + gw / 2, top + row - 5, m, 2);
      }
    }
    c.fillStyle = '#e8bf87';
    c.fillRect(x + 2, top + row - 5, w - 4, 4.5);
  }
}

// Kasse mit Band
export function paintTill(c, [x, y, w, h]) {
  floorShadow(c, x, y, w, h);
  c.fillStyle = '#c9d2de';
  roundRect(c, x, y, w, h, 7);
  c.fill();
  c.fillStyle = '#2c313a';
  roundRect(c, x + 6, y + 5, w * 0.62, h - 20, 4);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.1)';
  for (let q = x + 12; q < x + w * 0.62; q += 11) c.fillRect(q, y + 5, 4, h - 20);
  c.fillStyle = '#5b6475';
  roundRect(c, x + w * 0.72, y + 3, w * 0.22, h - 17, 4);
  c.fill();
  c.fillStyle = '#9be7ff';
  roundRect(c, x + w * 0.75, y + 6, w * 0.16, (h - 17) * 0.5, 2);
  c.fill();
  c.fillStyle = linearGradient(c, 0, y + h - 14, 0, y + h, [
    [0, '#ff9d3a'],
    [1, '#e8730a'],
  ]);
  roundRect(c, x, y + h - 14, w, 14, 5);
  c.fill();
  drawTextOn(c, 'KASSE', x + w / 2, y + h - 6.5, 11, '#ffffff');
}
