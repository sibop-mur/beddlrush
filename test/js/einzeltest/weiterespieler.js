// Einzeltest: automatische Spieler für die acht Mini-Spiele von «Schäri, Stei, Pfanne!» bis «Tomatenschlacht»
import { clamp, randomOf } from '../kern/helfer.js';
import { W, H } from '../kern/leinwand.js';
import { playBomber } from './bomberspieler.js';
import { playCurling } from './curlingspieler.js';
import { playGreif } from './greifspieler.js';
import { playKunst } from './kunstspieler.js';
import { letGo, m, often, press, pull, pullField, rand, skill, slip, thought, touch } from './haende.js';

export const MORE_PLAYERS = {
  bomber: playBomber,
  curling: playCurling,
  greif: playGreif,
  kunst: playKunst,

  pfanne({ s, signBoxes, actionBoxes, right }, dt) {
    if (s.state === 'waehlt') {
      if (s.picks[0] < 0 && thought(dt, 0.5, 1.8)) press(randomOf(signBoxes()));
      return;
    }
    if (s.state !== 'zeigt' || s.mine) return;
    if (m.nr !== s.nr) {
      // Bei Gleichstand zuckt man manchmal, sonst greift man ab und zu daneben
      const what = right();
      const slipped = often((what ? 0.2 : 0.42) * (1.1 - skill));
      const other = randomOf(actionBoxes().filter(b => b.what !== what)).what;
      Object.assign(m, { nr: s.nr, t: 0, at: 1.22 - 0.62 * skill + slip() * 0.13, press: slipped ? other : what });
    }
    m.t += dt;
    if (!m.press || m.t < m.at) return;
    press(actionBoxes().find(b => b.what === m.press));
    m.press = right();
    m.at = m.t + 0.75;
  },

  tomaten({ s, heightOf, strike, MIN_AIM }, dt) {
    const [me, foe] = s.side;
    const drop = () => {
      touch.up(3);
      m.on = false;
    };
    const standing = { ...me, rise: 1 };
    // Sieht er eine Tomate kommen, die ihn im Stehen trifft, duckt er sich, aber nicht immer rechtzeitig
    const coming = s.shots.filter(q => q.from && q.t > 0.36 - 0.17 * skill + (m.dull ?? 0));
    if (!m.on) {
      if (s.state !== 'spiel' || s.load > 0 || coming.length || !thought(dt, 0.05, 1.1 - 0.4 * skill)) return;
      touch.down(W / 2, H - 60, 3);
      Object.assign(m, {
        on: true,
        goal: rand(0.35, 1.5),
        dull: Math.abs(slip()) * 0.1,
        err: slip() * 0.06 * (1.25 - skill),
        low: often(foe.planks < 3 ? 0.6 : 0.35),
      });
      return;
    }
    if (s.state !== 'spiel' || !me.up) return;
    if (coming.some(q => strike(standing, q.h, q.big) === 2)) return drop();
    if (me.aim < Math.max(MIN_AIM, m.low ? 0.3 : m.goal)) return;
    const h = heightOf(me.aim + m.err);
    const fits = foe.up || !m.low ? foe.up && strike({ ...foe, rise: 1 }, h) === 2 : strike({ ...foe, rise: 0 }, h) > 0;
    if (fits || me.aim > 2.3) drop();
  },

  schlange({ s, bout, bodyOf, freeCarts, carHits, speedAt, ROOM, TURN }, dt) {
    const [me, foe] = s.snakes;
    if (!bout.live() || me.out >= 0) return letGo();
    if (!thought(dt, 0.04, 0.4 - 0.33 * skill)) return;
    // Wohin? Entweder zum nächsten Wägeli oder dem anderen vor die Nase
    if (!(m.until > bout.t)) {
      Object.assign(m, { until: bout.t + rand(1.5, 4), hunt: often(0.3 + 0.3 * skill) && bout.t > 5 });
    }
    const v = speedAt(bout.t);
    const lead = 60 + 40 * skill;
    const carts = freeCarts().sort(
      (a, b) => Math.hypot(a[1] - me.x, a[2] - me.y) - Math.hypot(b[1] - me.x, b[2] - me.y),
    );
    const goal =
      m.hunt || !carts.length
        ? [foe.x + Math.cos(foe.a) * lead, foe.y + Math.sin(foe.a) * lead]
        : [carts[0][1], carts[0][2]];
    const body = bodyOf(foe);
    const far = 0.25 + 1.25 * skill * skill; // so viele Sekunden schaut er voraus
    const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
    let best = [-Infinity, 0];
    for (let k = 0; k < 16; k++) {
      const want = (k / 16) * 2 * Math.PI;
      let [x, y, a, t] = [me.x, me.y, me.a, 0];
      for (; t < far; t += 0.07) {
        a += clamp(turn(want - a), -TURN * 0.07, TURN * 0.07);
        x = clamp(x + Math.cos(a) * v * 0.07, ROOM[0], ROOM[2]);
        y = clamp(y + Math.sin(a) * v * 0.07, ROOM[1], ROOM[3]);
        // Das Ende der anderen Schlange zieht weiter, vorne kommt sie dazu
        const left = body.slice(0, Math.max(1, Math.round(foe.len - (v * t) / 18)));
        const [fx, fy] = [foe.x + Math.cos(foe.a) * v * t, foe.y + Math.sin(foe.a) * v * t];
        if (left.some(p => Math.hypot(p[0] - x, p[1] - y) < 27) || Math.hypot(fx - x, fy - y) < 30) break;
        if (carHits(x, y, 14, bout.t + t)) break;
      }
      const value = Math.min(t, far) * 260 - Math.hypot(goal[0] - x, goal[1] - y) + slip() * 40 * (1.1 - skill);
      if (value > best[0]) best = [value, want];
    }
    pullField(Math.cos(best[1]), Math.sin(best[1]));
  },

  milch({ s, bout, shelves, isGone, GRAVITY, RUN }, dt) {
    const [me, foe] = s.men;
    if (!bout.live() || me.out >= 0) return letGo();
    if (thought(dt, 0.05, 0.42 - 0.3 * skill)) {
      const top = me.y + Math.max(0, me.vy) ** 2 / (2 * GRAVITY);
      // So lange dauert es, bis er auf dieser Höhe landet
      const until = y => (me.vy + Math.sqrt(Math.max(0, me.vy ** 2 + 2 * GRAVITY * (me.y - y)))) / GRAVITY;
      let best = [-Infinity, me.x];
      shelves().forEach(([x, y, w], i) => {
        if (y > top - 6 || y < me.y - 260 || y > me.through || isGone(i)) return;
        const far = Math.max(0, Math.abs(x - me.x) - w / 2);
        if (far > RUN * until(y) * 0.8) return;
        const value = y - far * 0.12 - Math.abs(y - me.ground) * 0.01 + slip() * 26 * (1.1 - skill);
        if (value > best[0]) best = [value, x, w];
      });
      // Ist der andere gerade unter ihm, zielt er auf den Kopf
      const above = me.y - foe.y;
      if (
        above > 50 &&
        above < 170 &&
        me.vy < 120 &&
        foe.dazed < 0 &&
        Math.abs(me.x - foe.x) < 110 &&
        often(0.25 + 0.6 * skill)
      ) {
        best = [0, foe.x + foe.vx * 0.12, 30];
      }
      m.to = best[1] + slip() * (best[2] ?? 60) * 0.42 * (1.15 - skill);
    }
    pull(clamp(((m.to ?? me.x) - me.x - me.vx * 0.07) / 34, -1, 1), 0);
  },
};
