// Einzeltest: automatischer Spieler für Popcorn-Bomber. Er rechnet aus, wo wann Popcorn fliegt, und sucht seinen Weg dazwischen
import { pickSome } from '../kern/helfer.js';
import { hit, letGo, m, often, pullField, rand, skill, slip, thought } from './haende.js';

const WAYS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

// Wo knallt es wann? Feld -> Zeiten. more = ein Sack, den er sich erst überlegt
function fires({ s, bout, forecast, LIVE }, more = []) {
  const hot = new Map();
  for (const b of [...forecast(more), ...s.blasts.filter(q => bout.t - q.at < LIVE)]) {
    for (const i of b.cells) hot.set(i, [...(hot.get(i) || []), b.at]);
  }
  return hot;
}

// Alle Felder, die eine Figur ab Feld i erreicht, ohne getroffen zu werden: Feld -> { n: Schritte, from, rest: kann man dort bleiben? }
function reachable({ cellOf, at, isOpen, CLOSES, LIVE }, hot, i, now, step) {
  const calm = (q, from, to) =>
    CLOSES.get(q) > to + 0.2 && !(hot.get(q) || []).some(t => t - 0.07 < to && t + LIVE + 0.17 > from);
  const seen = new Map([[i, { n: 0, from: -1, rest: calm(i, now, now + 3.2) }]]);
  const queue = [i];
  const ways = pickSome(WAYS, 4); // jedes Mal in anderer Reihenfolge, sonst hat eine Ecke einen Vorteil
  while (queue.length) {
    const q = queue.shift();
    const { n } = seen.get(q);
    const [k, r] = cellOf(q);
    for (const [dk, dr] of ways) {
      const next = at(k + dk, r + dr);
      if (!isOpen(k + dk, r + dr) || seen.has(next)) continue;
      const t = now + (n + 1) * step;
      if (!calm(next, t - 0.6 * step, t + 0.6 * step)) continue;
      seen.set(next, { n: n + 1, from: q, rest: calm(next, t - 0.6 * step, t + 3.2) });
      queue.push(next);
    }
  }
  return seen;
}

const canRest = seen => [...seen.values()].some(q => q.n && q.rest);

function think(game) {
  const { s, bout, cellOf, at, armsOf, isOpen, rangeOf, speedOf, CLOSES, FUSE } = game;
  const [me, foe] = s.men;
  const range = rangeOf(me);
  const [here, target] = [me, foe].map(q => at(Math.round(q.x), Math.round(q.y)));
  const step = 1.08 / speedOf(me);
  const ready = s.sacks.filter(b => !b.by).length < me.sack;
  if (!(m.until > bout.t)) {
    Object.assign(m, { until: bout.t + rand(3, 7), hunt: often(0.25 + 0.5 * skill) && bout.t > 6 });
  }
  m.careless ??= often(0.2 * (1 - skill)); // Schusselige sperren sich ab und zu selber ein

  // Was brächte ein Sack auf diesem Feld?
  const gain = i => {
    const cells = [i, ...armsOf(i, range).flat()];
    return cells.filter(q => s.boxes.has(q)).length + (cells.includes(target) ? 3 : 0);
  };
  // Käme er nachher wieder weg? Und käme das Gegenüber weg?
  const sack = (i, t) => fires(game, [{ i, at: t + FUSE, range }]);
  const getsAway = ({ i, n }) => {
    const t = bout.t + n * step;
    return m.careless || canRest(reachable(game, sack(i, t), i, t, step));
  };
  const trapped = () => skill > 0.5 && !canRest(reachable(game, sack(here, bout.t), target, bout.t, 1 / speedOf(foe)));

  const seen = reachable(game, fires(game), here, bout.t, step);
  const [fk, fr] = cellOf(target);
  const list = [];
  for (const [i, { n, rest }] of seen) {
    if (!rest) continue;
    const [k, r] = cellOf(i);
    const far = Math.abs(k - fk) + Math.abs(r - fr);
    const plain =
      (s.items.has(i) ? 60 : 0) +
      (i === m.goal ? 8 : 0) -
      5 * n -
      far * (m.hunt ? 6 : 1.2) +
      Math.min(12, CLOSES.get(i) - bout.t) * (bout.t > 18 ? 4 : 0) +
      slip() * 9 * (1.1 - skill);
    let plus = ready ? 13 * gain(i) : 0;
    if (i === here && ready && far < 5 && trapped()) plus += 80;
    list.push({ i, n, plain, plus });
  }
  // kein sicherer Ort: dorthin, wo es noch am ehesten geht
  if (!list.length) {
    const [k, r] = cellOf(here);
    const open = WAYS.filter(([dk, dr]) => isOpen(k + dk, r + dr)).map(([dk, dr]) => at(k + dk, r + dr));
    m.path = pickSome([here, ...open], 1);
    return;
  }
  const best = () => list.sort((a, b) => b.plain + b.plus - a.plain - a.plus)[0];
  for (let k = 0; k < 8 && best().plus && !getsAway(best()); k++) best().plus = 0;
  const { i: goal, plus } = best();
  if (goal === here && plus) {
    hit(' ');
    Object.assign(m, { think: 0, goal: null, careless: null });
    return;
  }
  Object.assign(m, { goal, path: [] });
  for (let i = goal; i >= 0; i = seen.get(i).from) m.path.unshift(i);
  if (m.path.length > 1) m.path.shift(); // nicht zuerst zurück in die Mitte
}

export function playBomber(game, dt) {
  const { s, bout, cellOf } = game;
  const [me] = s.men;
  if (!bout.live() || me.out >= 0) return letGo();
  if (thought(dt, 0.04, 0.36 - 0.28 * skill)) think(game);
  const next = m.path?.[0];
  if (next === undefined) return letGo();
  const [k, r] = cellOf(next);
  const [dx, dy] = [k - me.x, r - me.y];
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.09) {
    m.path.shift();
    if (!m.path.length) letGo();
    return;
  }
  if (Math.abs(dx) > Math.abs(dy)) pullField(Math.sign(dx), 0);
  else pullField(0, Math.sign(dy));
}
