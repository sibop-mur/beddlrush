// BeddlBattle: Vorlagen für die Kühlschrank-Kunst und die Note dafür. Alles in einem Kasten von 100 × 100.
// Eine Vorlage ist eine Liste von Strichen, ein Strich eine Liste von Punkten [x, y].
import { clamp } from '../kern/helfer.js';

// ---------- Striche ----------

// Kreis, Ellipse oder nur ein Stück davon. 0 Grad = rechts, dann im Uhrzeigersinn
function ring(x, y, rx, ry = rx, from = 0, to = 360) {
  const n = Math.max(6, Math.ceil(Math.abs(to - from) / 15));
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = ((from + ((to - from) * k) / n) * Math.PI) / 180;
    return [x + rx * Math.cos(a), y + ry * Math.sin(a)];
  });
}

const line = (...pts) => pts;

// Weiche Linie durch alle Punkte. Sind der erste und der letzte gleich, ist sie rundherum weich
function curve(...pts) {
  const n = pts.length - 1;
  const closed = pts[0][0] === pts[n][0] && pts[0][1] === pts[n][1];
  const get = k => (closed ? pts[(k + n) % n] : pts[clamp(k, 0, n)]);
  const out = [];
  for (let k = 0; k < n; k++) {
    const [a, b, c, d] = [get(k - 1), get(k), get(k + 1), get(k + 2)];
    for (let q = 0; q < 8; q++) {
      const t = q / 8;
      out.push(
        [0, 1].map(
          i =>
            0.5 *
            (2 * b[i] +
              (c[i] - a[i]) * t +
              (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t +
              (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t),
        ),
      );
    }
  }
  return [...out, pts[n]];
}

const dot = (x, y) => ring(x, y, 2.6);

const petals = Array.from({ length: 101 }, (_, k) => {
  const a = (k / 100) * 2 * Math.PI - Math.PI / 2;
  const r = 21 + 8 * Math.cos(5 * (a + Math.PI / 2));
  return [50 + r * Math.cos(a), 33 + r * Math.sin(a)];
});

const shell = Array.from({ length: 46 }, (_, k) => {
  const a = (k / 45) * 4.4 * Math.PI + 0.3;
  const r = 3 + (k / 45) * 26;
  return [58 + r * Math.cos(a), 57 + r * Math.sin(a)];
});

// n = Name, a = so sagt es das Grosi
export const SKETCHES = {
  buesi: {
    n: 'Büsi',
    a: 'es Büsi',
    lines: [
      ring(50, 60, 33, 29),
      line([24, 43], [22, 12], [44, 32]),
      line([56, 32], [78, 12], [76, 43]),
      dot(38, 54),
      dot(62, 54),
      curve([40, 70], [45, 76], [50, 69], [55, 76], [60, 70]),
      line([4, 60], [26, 64]),
      line([96, 60], [74, 64]),
    ],
  },
  huus: {
    n: 'Haus',
    a: 'es Huus',
    lines: [
      line([20, 50], [20, 94], [80, 94], [80, 50]),
      line([8, 52], [50, 12], [92, 52], [8, 52]),
      line([68, 28], [68, 8], [80, 8], [80, 40]),
      line([30, 94], [30, 66], [46, 66], [46, 94]),
      line([58, 64], [58, 78], [72, 78], [72, 64], [58, 64]),
    ],
  },
  fisch: {
    n: 'Fisch',
    a: 'en Fisch',
    lines: [
      curve([6, 58], [28, 36], [56, 34], [78, 56], [56, 80], [28, 78], [6, 58]),
      line([76, 56], [96, 34], [90, 56], [96, 80], [76, 56]),
      dot(25, 52),
      curve([42, 41], [49, 57], [42, 73]),
      ring(12, 26, 5),
      ring(25, 11, 7),
    ],
  },
  baum: {
    n: 'Baum',
    a: 'en Baum',
    lines: [
      curve(
        [30, 60],
        [13, 54],
        [12, 36],
        [26, 29],
        [32, 13],
        [54, 8],
        [69, 18],
        [86, 26],
        [88, 46],
        [76, 59],
        [54, 62],
        [30, 60],
      ),
      line([42, 62], [40, 95], [62, 95], [59, 62]),
      ring(32, 42, 4.5),
      ring(55, 27, 4.5),
      ring(68, 45, 4.5),
    ],
  },
  waegeli: {
    n: 'Wägeli',
    a: 'es Wägeli',
    lines: [
      line([3, 14], [18, 14], [32, 68], [84, 68], [95, 28], [22, 28]),
      line([28, 48], [89, 48]),
      line([47, 28], [51, 68]),
      line([71, 28], [69, 68]),
      ring(42, 84, 7),
      ring(75, 84, 7),
    ],
  },
  blueme: {
    n: 'Blume',
    a: 'e Blueme',
    lines: [
      petals,
      ring(50, 33, 9),
      curve([50, 62], [47, 78], [52, 97]),
      curve([49, 86], [60, 70], [82, 68], [72, 84], [49, 86]),
    ],
  },
  schneemaa: {
    n: 'Schneemann',
    a: 'en Schneemaa',
    lines: [
      ring(50, 75, 22, 21),
      ring(50, 39, 16, 15),
      line([30, 25], [70, 25]),
      line([38, 25], [38, 4], [62, 4], [62, 25]),
      dot(44, 35),
      dot(56, 35),
      line([50, 41], [70, 45]),
      line([29, 68], [6, 50]),
      line([71, 68], [94, 50]),
    ],
  },
  glace: {
    n: 'Glace',
    a: 'e Glace',
    lines: [
      line([28, 52], [50, 97], [72, 52], [28, 52]),
      ring(50, 41, 23, 18, 142, 398),
      ring(50, 20, 15, 13, 142, 398),
      line([38, 72], [58, 52]),
      line([62, 72], [42, 52]),
    ],
  },
  pilz: {
    n: 'Pilz',
    a: 'en Pilz',
    lines: [
      [...ring(50, 52, 41, 42, 180, 360), [9, 52]],
      line([38, 52], [35, 94], [65, 94], [62, 52]),
      ring(30, 38, 5.5),
      ring(52, 25, 6.5),
      ring(71, 40, 5),
    ],
  },
  schirm: {
    n: 'Schirm',
    a: 'en Schirm',
    lines: [
      ring(50, 50, 42, 38, 180, 360),
      [...ring(22, 50, 14, 8, 180, 360), ...ring(50, 50, 14, 8, 180, 360), ...ring(78, 50, 14, 8, 180, 360)],
      [[50, 42], ...ring(41, 86, 9, 9, 0, 180)],
      line([50, 12], [50, 3]),
    ],
  },
  chrone: {
    n: 'Krone',
    a: 'e Chrone',
    lines: [
      line([16, 84], [8, 34], [30, 56], [50, 22], [70, 56], [92, 34], [84, 84], [16, 84]),
      line([14, 71], [86, 71]),
      ring(8, 27, 5),
      ring(50, 14, 5),
      ring(92, 27, 5),
    ],
  },
  schiff: {
    n: 'Schiff',
    a: 'es Schiff',
    lines: [
      line([6, 70], [94, 70], [78, 94], [22, 94], [6, 70]),
      line([48, 70], [48, 6]),
      line([54, 14], [88, 60], [54, 60], [54, 14]),
      line([42, 28], [18, 60], [42, 60], [42, 28]),
      line([48, 6], [30, 11], [48, 17]),
    ],
  },
  bruelle: {
    n: 'Brille mit Schnauz',
    a: 'e Brülle',
    lines: [
      ring(27, 34, 19),
      ring(73, 34, 19),
      curve([46, 32], [50, 28], [54, 32]),
      curve(
        [50, 70],
        [34, 62],
        [22, 70],
        [8, 68],
        [18, 86],
        [38, 88],
        [50, 78],
        [62, 88],
        [82, 86],
        [92, 68],
        [78, 70],
        [66, 62],
        [50, 70],
      ),
    ],
  },
  tassli: {
    n: 'Tasse',
    a: 'es Tassli',
    lines: [
      line([16, 42], [22, 84], [64, 84], [70, 42], [16, 42]),
      curve([69, 50], [88, 46], [92, 62], [84, 74], [66, 74]),
      curve([32, 33], [26, 25], [36, 15], [30, 6]),
      curve([54, 33], [48, 25], [58, 15], [52, 6]),
      line([6, 94], [82, 94]),
    ],
  },
  cherze: {
    n: 'Kerze',
    a: 'e Cherze',
    lines: [
      line([36, 42], [36, 88], [62, 88], [62, 42], [36, 42]),
      curve([49, 4], [59, 22], [49, 32], [39, 22], [49, 4]),
      line([49, 32], [49, 42]),
      curve([12, 82], [20, 95], [49, 97], [76, 95], [84, 82]),
      ring(90, 74, 7),
    ],
  },
  schluessel: {
    n: 'Schlüssel',
    a: 'en Schlüssel',
    lines: [
      ring(23, 44, 19),
      ring(23, 44, 6),
      line([42, 44], [96, 44]),
      line([96, 44], [96, 66]),
      line([82, 44], [82, 60]),
      line([68, 44], [68, 66]),
    ],
  },
  oepfel: {
    n: 'Apfel mit Wurm',
    a: 'en Öpfel',
    lines: [
      curve(
        [48, 34],
        [30, 25],
        [10, 40],
        [13, 68],
        [32, 93],
        [48, 87],
        [64, 93],
        [82, 68],
        [85, 40],
        [66, 25],
        [48, 34],
      ),
      curve([48, 34], [48, 20], [55, 8]),
      curve([54, 18], [66, 5], [84, 8], [73, 20], [54, 18]),
      curve([58, 64], [67, 54], [76, 63], [85, 54], [96, 58]),
    ],
  },
  gipfeli: {
    n: 'Gipfeli',
    a: 'es Gipfeli',
    lines: [
      [
        ...curve([4, 86], [12, 44], [50, 20], [88, 44], [96, 86]),
        ...curve([96, 86], [74, 63], [50, 57], [26, 63], [4, 86]),
      ],
      line([19, 36], [31, 60]),
      line([41, 21], [43, 58]),
      line([60, 21], [57, 58]),
      line([81, 36], [69, 60]),
    ],
  },
  rageete: {
    n: 'Rakete',
    a: 'e Rageete',
    lines: [
      curve([50, 3], [64, 20], [68, 44], [64, 68], [50, 70], [36, 68], [32, 44], [36, 20], [50, 3]),
      ring(50, 31, 8),
      line([33, 50], [15, 76], [37, 68]),
      line([67, 50], [85, 76], [63, 68]),
      line([41, 72], [43, 92], [50, 82], [57, 92], [59, 72]),
    ],
  },
  aentli: {
    n: 'Ente',
    a: 'es Äntli',
    lines: [
      ring(66, 26, 17),
      line([82, 20], [98, 28], [82, 34]),
      dot(70, 22),
      curve([54, 38], [34, 50], [6, 40], [10, 70], [34, 90], [66, 88], [84, 68], [76, 40]),
      curve([28, 62], [42, 78], [60, 62]),
    ],
  },
  chaes: {
    n: 'Käse',
    a: 'en Chäs',
    lines: [
      line([5, 56], [70, 16], [95, 46], [5, 56]),
      line([5, 56], [5, 88], [95, 88], [95, 46]),
      ring(27, 72, 7),
      ring(56, 68, 9),
      ring(80, 76, 5),
    ],
  },
  schnaegg: {
    n: 'Schnecke',
    a: 'en Schnägg',
    lines: [
      shell,
      curve([97, 86], [60, 88], [24, 86], [10, 70], [12, 48]),
      line([12, 48], [3, 32]),
      line([12, 48], [21, 32]),
    ],
  },
  haerz: {
    n: 'Herz mit Pfeil',
    a: 'es Härz',
    lines: [
      [
        ...curve([50, 34], [40, 16], [22, 14], [12, 34], [24, 62], [50, 92]),
        ...curve([50, 92], [76, 62], [88, 34], [78, 14], [60, 16], [50, 34]),
      ],
      line([2, 78], [25, 63]),
      line([80, 34], [98, 20]),
      line([84, 18], [98, 20], [94, 34]),
    ],
  },
  gspaenscht: {
    n: 'Gespenst',
    a: 'es Gspänscht',
    lines: [
      [
        ...curve([17, 94], [17, 50], [26, 18], [50, 5], [74, 18], [83, 50], [83, 94]),
        [72, 80],
        [61, 94],
        [50, 80],
        [39, 94],
        [28, 80],
        [17, 94],
      ],
      ring(38, 38, 5),
      ring(62, 38, 5),
      ring(50, 60, 6, 9),
    ],
  },
  raege: {
    n: 'Regenwolke',
    a: 'e Rägewulche',
    lines: [
      curve(
        [22, 58],
        [6, 48],
        [14, 30],
        [28, 30],
        [38, 10],
        [62, 8],
        [72, 26],
        [90, 28],
        [95, 46],
        [80, 58],
        [50, 59],
        [22, 58],
      ),
      line([26, 70], [20, 92]),
      line([46, 70], [40, 92]),
      line([66, 70], [60, 92]),
      line([86, 70], [80, 92]),
    ],
  },
};

// ---------- Note ----------

// Punkte im gleichen Abstand: Ort, zu welchem Strich er gehört und in welche Richtung der Strich dort läuft
function sample(lines, gap = 2.5) {
  const out = [];
  lines.forEach((pts, i) => {
    out.push([...pts[0], i, null]);
    let rest = gap;
    for (let k = 1; k < pts.length; k++) {
      let [x, y] = pts[k - 1];
      let d = Math.hypot(pts[k][0] - x, pts[k][1] - y);
      const a = Math.atan2(pts[k][1] - y, pts[k][0] - x);
      while (d >= rest && d > 0) {
        x += Math.cos(a) * rest;
        y += Math.sin(a) * rest;
        out.push([x, y, i, a]);
        d -= rest;
        rest = gap;
      }
      rest -= d;
    }
  });
  return out;
}

function nearest([x, y], list) {
  let best = Infinity;
  let at = null;
  for (const p of list) {
    const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
    if (d < best) [best, at] = [d, p];
  }
  return [Math.sqrt(best), at];
}

const FINE = 2.5; // so genau muss man nicht sein
const OFF = 11; // so weit daneben zählt nichts mehr

// Was ist ein Punkt wert, neben dem in der anderen Zeichnung etwas liegt? Quer dazu zählt es nur halb
function worth(p, list) {
  const [d, q] = nearest(p, list);
  const along = p[3] === null || q[3] === null ? 1 : Math.abs(Math.cos(p[3] - q[3]));
  return clamp((OFF - d) / (OFF - FINE), 0, 1) * (0.4 + 0.6 * along);
}

// Wie gut sind die Punkte a durch b gedeckt? Halb zählt die Länge, halb jeder Strich gleich viel: So kostet auch ein vergessenes Auge
function cover(a, b) {
  const strokes = new Map();
  let all = 0;
  for (const p of a) {
    const w = worth(p, b);
    all += w;
    const q = strokes.get(p[2]) || [0, 0];
    strokes.set(p[2], [q[0] + w, q[1] + 1]);
  }
  const each = [...strokes.values()].reduce((n, [w, k]) => n + w / k, 0) / strokes.size;
  return (all / a.length + each) / 2;
}

const move = (pts, [k, x, y]) => pts.map(([px, py, i, a]) => [px * k + x, py * k + y, i, a]);

// Verschiebung und Grösse, mit der die Zeichnung am besten auf die Vorlage passt
function better(pts, target, [k, x, y]) {
  const pairs = [...pts.map(p => [p, nearest(p, target)[1]]), ...target.map(t => [nearest(t, pts)[1], t])];
  const mean = (i, q) => pairs.reduce((n, pair) => n + pair[i][q], 0) / pairs.length;
  const [ax, ay, bx, by] = [mean(0, 0), mean(0, 1), mean(1, 0), mean(1, 1)];
  let [up, low] = [0, 0.001];
  for (const [[px, py], [tx, ty]] of pairs) {
    up += (px - ax) * (tx - bx) + (py - ay) * (ty - by);
    low += (px - ax) ** 2 + (py - ay) ** 2;
  }
  const size = clamp((up / low) * k, 0.6, 1.7) / k;
  return [k * size, bx + (x - ax) * size, by + (y - ay) * size];
}

function frame(pts) {
  const [xs, ys] = [0, 1].map(i => pts.map(p => p[i]));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, size: Math.max(x1 - x0, y1 - y0, 1) };
}

const [LOW, HIGH] = [0.34, 0.98]; // hier beginnen 0 und 100 Prozent

// Note für eine Zeichnung: { p: Prozent, fit: [Grösse, x, y] }. loose = Verbindungslinien sind erlaubt, sie kosten weniger
export function rateSketch(drawn, lines, loose = false) {
  if (!drawn.some(l => l.length)) return { p: 0, fit: [1, 0, 0] };
  const target = sample(lines);
  const mine = sample(drawn);
  const [a, b] = [frame(mine), frame(target)];
  const k = clamp(b.size / a.size, 0.6, 1.7);
  let best = { note: -1, fit: [1, 0, 0] };
  for (const first of [
    [1, 0, 0],
    [k, b.x - a.x * k, b.y - a.y * k],
  ]) {
    let fit = first;
    for (let n = 0; n < 7; n++) {
      const pts = move(mine, fit);
      const [full, clean] = [cover(target, pts), cover(pts, target)];
      const note = loose ? full ** 0.75 * clean ** 0.25 : Math.sqrt(full * clean);
      if (note > best.note) best = { note, fit };
      fit = better(pts, target, fit);
    }
  }
  // Wer alles vollkritzelt, trifft zwar auch, aber mit viel zu viel Farbe
  const ink = mine.length / target.length;
  const spill = Math.min(1, (loose ? 2 : 1.45) / ink) ** 0.8;
  return { p: Math.round(100 * clamp((best.note * spill - LOW) / (HIGH - LOW), 0, 1)), fit: best.fit };
}
