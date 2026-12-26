// Einzeltest: automatischer Spieler für Käse-Curling. Er zieht zurück, lässt los und wischt, wenn der Laib zu kurz käme
import { toScreen } from '../battle/arena.js';
import { m, often, rand, skill, slip, touch } from './haende.js';

const FINGER = 3;

// Wohin soll der Laib? Meistens zur Mitte, sonst den besten vom Gegenüber wegräumen
function choose({ s, HOUSE, distance, nearest }) {
  const [mine, theirs] = [nearest(0), nearest(1)];
  const behind = theirs && (!mine || distance(theirs) < distance(mine));
  if (behind && distance(theirs) < 70 && often(0.6)) return { x: theirs.x, y: theirs.y, on: 130 };
  return { x: HOUSE[0], y: HOUSE[1], on: s.nr % 3 === 2 ? -10 : -25 };
}

// So ziehen, dass er dort liegen bleibt. In der Kurve hilft nur probieren
function plan(game) {
  const { LAUNCH, PULL, current, launch, foresee } = game;
  const goal = choose(game);
  const way = Math.hypot(goal.x - LAUNCH[0], goal.y - LAUNCH[1]);
  const far = (way + goal.on) / way;
  const want = [LAUNCH[0] + (goal.x - LAUNCH[0]) * far, LAUNCH[1] + (goal.y - LAUNCH[1]) * far];
  let [tx, ty] = want;
  let pull = [0, 60];
  for (let k = 0; k < 7; k++) {
    const [dx, dy] = [LAUNCH[0] - tx, ty - LAUNCH[1]];
    const len = Math.min(PULL, (Math.hypot(dx, dy) / 500) * PULL);
    const a = Math.atan2(dx, -dy);
    pull = [Math.sin(a) * len, Math.cos(a) * len];
    const go = launch(pull);
    const end = foresee({ ...current(0), vx: Math.sin(go.a) * go.v, vy: -Math.cos(go.a) * go.v });
    tx += want[0] - end.x;
    ty += want[1] - end.y;
  }
  // Ganz genau trifft niemand
  const [a, len] = [
    Math.atan2(...pull) + slip() * 0.05 * (1.1 - skill),
    Math.hypot(...pull) + slip() * 11 * (1.1 - skill),
  ];
  Object.assign(m, { pull: [Math.sin(a) * len, Math.cos(a) * len], goal, blur: slip() * 30 * (1.1 - skill) });
}

const point = u => toScreen(195 + m.pull[0] * u, 470 + m.pull[1] * u);

export function playCurling(game, dt) {
  const { s, current, foresee } = game;
  if (s.state === 'zielt') {
    if (s.mine) return;
    if (m.nr !== s.nr) Object.assign(m, { nr: s.nr, wait: rand(0.8, 2.6 - skill), u: null, rubs: false });
    m.wait -= dt;
    if (m.wait > 0) return;
    if (m.u === null) {
      plan(game);
      m.u = 0;
      touch.down(...point(0), FINGER);
    }
    m.u += dt / 0.7;
    touch.move(...point(Math.min(1, m.u)), FINGER);
    if (m.u > 1.3) touch.up(FINGER);
    return;
  }
  const q = current(0);
  const busy = s.state === 'gleitet' && (q.vx || q.vy) && !q.out;
  m.look = (m.look ?? 0) - dt;
  if (busy && m.look <= 0) {
    m.look = 0.25 - 0.15 * skill;
    m.want = !q.hit && foresee(q).y > m.goal.y - Math.max(0, m.goal.on) + 6 + m.blur;
  }
  if (!busy || !m.want) {
    if (m.rubs) touch.up(FINGER);
    m.rubs = false;
    return;
  }
  // reiben, mal schneller, mal langsamer
  const [x, y] = toScreen(195, 470);
  if (!m.rubs) touch.down(x, y, FINGER);
  m.rubs = true;
  m.way = ((m.way ?? 0) + dt * (500 + 450 * skill)) % 240;
  touch.move(x - 60 + Math.abs(m.way - 120), y, FINGER);
}
