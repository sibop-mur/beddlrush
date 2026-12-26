// Einzeltest: automatischer Spieler für Kühlschrank-Kunst. Er zeichnet die Vorlage so nach, wie man sie sich gemerkt hätte: ungefähr
import { battle } from '../kern/zustand.js';
import { m, often, press, rand, skill, slip, touch } from './haende.js';

const FINGER = 4;

// Verschoben, verzogen, zittrig, und manchmal fehlt etwas
function remember(lines) {
  const e = 0.8 + 2.6 * (1 - skill) * rand(0.6, 1.4);
  const [gx, gy, size] = [slip() * 3, slip() * 3, 0.95 + slip() * 0.06];
  const known = lines.filter((_, k) => !k || !often(0.24 * (1 - skill)));
  return known.map(l => {
    const [cx, cy] = [0, 1].map(i => l.reduce((n, p) => n + p[i], 0) / l.length);
    const [dx, dy, k, turn] = [slip() * 2.6 * e, slip() * 2.6 * e, 1 + slip() * 0.06 * e, slip() * 0.06 * e];
    const [a, b, f, g] = [slip() * 1.7 * e, slip() * 1.7 * e, rand(0, 7), rand(0, 7)];
    let way = 0;
    return l.map((p, n) => {
      if (n) way += Math.hypot(p[0] - l[n - 1][0], p[1] - l[n - 1][1]);
      const [x, y] = [(p[0] - cx) * k, (p[1] - cy) * k];
      return [
        (x * Math.cos(turn) - y * Math.sin(turn) + cx + dx + Math.sin(way / 9 + f) * a - 50) * size + 50 + gx,
        (x * Math.sin(turn) + y * Math.cos(turn) + cy + dy + Math.sin(way / 11 + g) * b - 50) * size + 50 + gy,
      ];
    });
  });
}

export function playKunst({ s, sketch, spot, buttons }, dt) {
  if (s.state !== 'malt') {
    if (m.down) touch.up(FINGER);
    m.down = false;
    return;
  }
  if (m.nr !== s.nr || m.t > s.t) {
    const lines = remember(sketch().lines);
    Object.assign(m, {
      nr: s.nr,
      lines: battle.rule === 'strich' ? [lines.flat()] : lines,
      i: 0,
      k: 0,
      wait: rand(0.2, 0.7),
      speed: rand(75, 105),
    });
  }
  m.t = s.t;
  m.wait -= dt;
  if (m.wait > 0) return;
  const l = m.lines[m.i];
  if (!l) {
    press(buttons().ready);
    m.wait = 1;
    return;
  }
  if (!m.down) {
    m.down = true;
    m.k = 0;
    touch.down(...spot(l[0]), FINGER);
  }
  let way = m.speed * dt;
  while (way > 0 && m.k < l.length - 1) {
    m.k++;
    way -= Math.hypot(l[m.k][0] - l[m.k - 1][0], l[m.k][1] - l[m.k - 1][1]);
    touch.move(...spot(l[m.k]), FINGER);
  }
  m.wait = -way / m.speed;
  if (m.k < l.length - 1) return;
  touch.up(FINGER);
  Object.assign(m, { down: false, i: m.i + 1, wait: rand(0.1, 0.24) });
}
