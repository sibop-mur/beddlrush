// Chassechampf im Duell: Spielstand verschicken. Jeder sieht sich selbst links, deshalb wird er beim Empfang gespiegelt.
import { WORLD_W } from './regeln.js';

const FIGHTER = ['char', 'hat', 'hp', 'max', 'x', 'load', 'burn', 'blind', 'blindCol', 'wrap', 'guarantee', 'shell'];
FIGHTER.push('core', 'thrown', 'hurt', 'hand');
const SHARED = ['beltT', 'event', 'events', 'quiet', 'zug', 'sel'];
const FOREVER = 99; // Unendlich lässt sich nicht verschicken

export const packHand = f => ({
  hand: [...f.hand],
  days: Object.fromEntries(f.hand.map(id => [id, Math.min(FOREVER, f.days[id])])),
});
export const unpackHand = ({ hand, days }) => ({
  hand: [...hand],
  days: Object.fromEntries(hand.map(id => [id, days[id] === FOREVER ? Infinity : days[id]])),
});

export function packState(champ) {
  const m = { phase: champ.phase, turn: champ.turn, starter: champ.starter };
  for (const k of SHARED) m[k] = champ[k];
  m.f = champ.f.map(f => ({ ...Object.fromEntries(FIGHTER.map(k => [k, f[k]])), ...packHand(f) }));
  m.blocks = champ.blocks;
  m.coupons = champ.coupons;
  m.stat = champ.stat;
  m.rec = champ.rec || [];
  return m;
}

// denselben Stand aus Sicht des anderen
export function mirrorState(m) {
  const flip = x => WORLD_W - x;
  return {
    ...m,
    turn: 1 - m.turn,
    starter: 1 - m.starter,
    event: m.event && { ...m.event, dir: -m.event.dir },
    f: [m.f[1], m.f[0]].map(f => ({ ...f, ...unpackHand(f), x: flip(f.x) })),
    blocks: m.blocks.map(b => ({ ...b, x: flip(b.x) })),
    coupons: m.coupons.map(c => ({ ...c, home: flip(c.home), x: flip(c.x), dir: -c.dir })),
    stat: [m.stat[1], m.stat[0]],
    rec: m.rec.map(([what, a, b, ...rest]) =>
      what === 'say' ? [what, a, 1 - b, ...rest] : [what, flip(a), b, ...rest],
    ),
    shared: SHARED,
  };
}
