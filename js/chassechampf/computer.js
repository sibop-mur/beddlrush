// Chassechampf: So denkt der Computergegner
import { randomOf } from '../kern/helfer.js';
import { kindOf } from './regeln.js';
import { predict, slingAt } from './physik.js';

const DEG = Math.PI / 180;
// ungefähr normalverteilt, meistens zwischen -1 und 1
const wobble = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;

// bester Wurf mit diesem Produkt: viele Winkel und Kräfte ausprobieren
function bestThrow(kind, by, me, foe, blocks) {
  const from = slingAt(me, by);
  let best = null;
  for (let a = 28; a <= 80; a += 5) {
    for (let p = 0.5; p <= 1; p += 0.05) {
      const e = predict(kind, by, from, a * DEG, p, foe, blocks);
      // trifft nichts, dann zählt wenigstens die Nähe
      const score = e.dmg * 10 - Math.hypot(e.x - foe.x, e.y - foe.y) + Math.random() * 0.5;
      if (!best || score > best.score) best = { a: a * DEG, p, dmg: e.dmg, score };
    }
  }
  return best;
}

const wallNear = (me, blocks) => blocks.some(b => b.kind === 'wc' && Math.abs(b.x - me.x) < 2.6);

// gibt { id, angle, power } zurück; tries = Würfe ohne Treffer, danach zielt er besser
export function planThrow(champ, by) {
  const me = champ.f[by];
  const foe = champ.f[1 - by];
  const { aim, smart } = me.rival;
  const special = kindOf('spezial', me.char);
  if (me.load >= 100 && special.heal && me.hp <= me.max - special.heal) {
    return { id: 'spezial', angle: 1.2, power: 0.6 };
  }
  if (me.hand.includes('wc') && !wallNear(me, champ.blocks) && Math.random() < 0.25 + smart * 0.2) {
    return { id: 'wc', angle: 50 * DEG, power: 0.24 + Math.random() * 0.05 };
  }
  const ids = me.hand.filter(id => id !== 'wc');
  if (me.load >= 100 && !special.heal) ids.push('spezial');
  const plans = ids.map(id => {
    const kind = kindOf(id, me.char);
    const t = bestThrow(kind, by, me, foe, champ.blocks);
    return { id, ...t, worth: t.dmg * (kind.split || kind.burst || 1) + (kind.burn ? 10 : 0) + (kind.blind || 0) * 8 };
  });
  const best = plans.reduce((x, y) => (y.worth > x.worth ? y : x));
  const plan = Math.random() < smart ? best : randomOf(plans);
  const k = 0.8 ** me.misses * (me.blind ? 2.6 : 1);
  return {
    id: plan.id,
    angle: plan.a + wobble() * aim[0] * DEG * k,
    power: Math.min(1, plan.p * (1 + wobble() * aim[1] * k)),
  };
}
