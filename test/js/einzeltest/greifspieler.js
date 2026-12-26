// Einzeltest: automatischer Spieler für den Greifarm. Er zielt aufs nächste Gold, bringt es heim und rammt, wenn es sich lohnt
import { battle } from '../kern/zustand.js';
import { toScreen } from '../battle/arena.js';
import { m, often, rand, skill, slip, touch } from './haende.js';

const FINGER = 6;

function hold(x) {
  const [px, py] = toScreen(x, 240);
  if (m.down) touch.move(px, py, FINGER);
  else touch.down(px, py, FINGER);
  m.down = true;
}

function letGo() {
  if (m.down) touch.up(FINGER);
  m.down = false;
  m.release = 0;
}

export function playGreif({ s, GAP, CATCH, LOADED, slipAt, isFirm, locked }, dt) {
  const [me, foe] = s.arms;
  if (locked(me) || s.wait > 0) {
    m.pace = 0;
    m.goal = null;
    return;
  }
  // Zwischen zwei Handgriffen braucht es einen Moment
  if (m.seen !== me.drops) {
    Object.assign(m, { seen: me.drops, pause: rand(0.1, 0.75 - 0.6 * skill), miss: slip() * 13 * (1.1 - skill) });
  }
  m.pause -= dt;
  if (m.pause > 0) return;
  if (m.release > 0) {
    m.release -= dt;
    if (m.release <= 0) letGo();
    return;
  }

  if (me.held?.stink) {
    hold(me.x);
    m.release = 0.16;
    return;
  }
  if (me.held) {
    // Schief gepacktes Gold trägt nur sanft, wer aufpasst
    const careful =
      isFirm(me) || Math.abs(me.off) < 4 || slipAt(me) > 30
        ? 1100
        : 150 + 700 * (1 - skill) * (m.rush ??= rand(0.3, 1.2));
    m.pace = Math.min(LOADED, (m.pace || 0) + careful * dt);
    hold(me.x - m.pace / 8 - 1);
    return;
  }
  m.rush = null;

  const room = foe.x - me.x - GAP;
  if (foe.held && !foe.held.stink && !isFirm(foe)) {
    if (m.prey !== foe.held.id + foe.drops * 100) {
      Object.assign(m, { prey: foe.held.id + foe.drops * 100, ram: often(0.2 + 0.6 * skill), back: 0 });
    }
    if (m.ram && (room < 130 || locked(foe))) {
      // Ohne Anlauf gibt es keinen richtigen Putsch
      if (room < 14 && !m.back) m.back = 0.3;
      m.back -= dt;
      hold(m.back > 0 ? me.x - 60 : foe.x + 60);
      return;
    }
  }

  const known = g => (m[`k${g.id}`] ??= !g.stink || often(0.4 - 0.4 * skill));
  const lying = s.gold.filter(g => g.state === 'liegt' && known(g));
  const reach = foe.x - GAP + 10;
  const near = list => list.sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0];
  const goal = near(lying.filter(g => g.x < reach)) ?? near(lying);
  if (!goal) {
    hold(130);
    return;
  }
  if (goal.x > reach) {
    // Der andere steht im Weg: nochmals mit Anlauf
    m.stuck = (m.stuck || 0) + dt;
    if (m.stuck > (m.temper ??= rand(0.3, 1.6))) {
      m.away = rand(0.2, 0.55);
      m.stuck = 0;
      m.temper = null;
    }
    m.away = (m.away || 0) - dt;
    hold(m.away > 0 ? me.x - 70 : foe.x + 40);
    return;
  }
  hold(goal.x + m.miss * 0.5);
  const off = me.x + me.q - goal.x;
  const calm = battle.rule === 'seil' ? 60 : 22;
  // Wer lange wartet, nimmt es nicht mehr so genau
  m.eager = Math.abs(me.x - goal.x) < CATCH ? (m.eager || 0) + dt : 0;
  const fine = CATCH * (0.62 - 0.35 * skill) + m.eager * 5;
  if (Math.abs(off - m.miss) < fine && Math.abs(me.u) < calm * (2 - skill + m.eager)) {
    m.release = rand(0.03, 0.2 - 0.13 * skill);
  }
}
