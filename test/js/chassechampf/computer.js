// Chassechampf: So denkt der Computergegner
import { randomOf } from '../kern/helfer.js';
import { SPOILED, kindOf, kindIn, grabWindow } from './regeln.js';
import { predict, slingAt } from './physik.js';

const DEG = Math.PI / 180;
export const THINK_TIME = 1.2;
// ungefähr normalverteilt, meistens zwischen -1 und 1
const wobble = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;

// bester Wurf mit diesem Produkt: viele Winkel und Kräfte ausprobieren
export function bestThrow(champ, kind, by, from, delay = 0) {
  const foe = champ.f[1 - by];
  let best = null;
  const attempt = (deg, p) => {
    const e = predict(champ, kind, by, from, deg * DEG, p, delay);
    // trifft nichts, dann zählt wenigstens die Nähe
    const score = e.dmg * 10 - Math.hypot(e.x - foe.x, e.y - foe.y) + Math.random() * 0.5;
    if (!best || score > best.score) best = { deg, a: deg * DEG, p, dmg: e.dmg, score };
  };
  for (let deg = 28; deg <= 80; deg += 8) {
    for (let p = 0.5; p <= 1; p += 0.08) attempt(deg, p);
  }
  // rund um den besten Versuch genauer suchen
  const { deg, p } = best;
  for (const da of [-4, 0, 4]) {
    for (const dp of [-0.04, 0, 0.04]) attempt(deg + da, Math.min(1, p + dp));
  }
  return best;
}

// Zielfehler dazu, k = 1 normal, kleiner = genauer
const withError = (t, aim, k) => ({
  angle: t.a + wobble() * aim[0] * DEG * k,
  power: Math.min(1, t.p * (1 + wobble() * aim[1] * k)),
});

const wallNear = (me, blocks) => blocks.some(b => b.kind === 'wc' && Math.abs(b.x - me.x) < 2.6);

// gibt { id, angle, power } zurück; misses = Würfe ohne Treffer, danach zielt er besser
export function planThrow(champ, by) {
  const me = champ.f[by];
  const { smart } = me.rival;
  const aim = me.rival.aim.map(a => (me.char === 'rueb' ? a * 0.8 : a) * (champ.event?.id === 'strom' ? 1.6 : 1));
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
    const kind = kindIn(me, id, champ.event);
    const t = bestThrow(champ, kind, by, slingAt(me, by), by ? THINK_TIME : 0);
    // läuft heute ab: lieber werfen, als es platzen zu lassen
    const last = me.days[id] === 1 ? SPOILED : 0;
    const extra = (kind.burn ? 10 : 0) + (kind.blind || 0) * 8 + last;
    return { id, ...t, worth: t.dmg * (kind.split || kind.burst || 1) + extra };
  });
  const best = plans.reduce((x, y) => (y.worth > x.worth ? y : x));
  const plan = Math.random() < smart ? best : randomOf(plans);
  return { id: plan.id, ...withError(plan, aim, 0.8 ** me.misses * (me.blind ? 2.6 : 1)) };
}

// Fängt der Computer? Gibt 'perfekt', 'gut' oder '' zurück. rally = bisherige Retouren in diesem Ballwechsel
export function decideGrab(f, shot, rally) {
  if (f.blind || f.wrap) return '';
  const win = grabWindow(f.char, shot.kind, 0);
  const [good, perfect] = f.rival.grab;
  const p = (rally ? f.rival.rally * 0.9 ** (rally - 1) : perfect) * win;
  const r = Math.random();
  return r < p ? 'perfekt' : r < p + good * win ? 'gut' : '';
}

// Retoure zielen: die Spielerin oder der Spieler trifft immer, der Computer meistens
export function aimRetour(champ, kind, by, from) {
  const t = bestThrow(champ, kind, by, from);
  return by ? withError(t, champ.f[1].rival.aim, 0.45) : { angle: t.a, power: t.p };
}
