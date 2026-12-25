// Einzeltest: automatische Spieler für die Mini-Spiele von BeddlBattle, damit man sie allein ausprobieren kann.
// Sie sehen den Spielstand über peek und tippen, wischen und ziehen wie eine Person. skill: 0 = schusselig, 1 = fast perfekt
import { battle, band, run } from '../kern/zustand.js';
import { W, H } from '../kern/leinwand.js';
import { clamp, mod, randomOf } from '../kern/helfer.js';
import { fieldView } from '../battle/arena.js';
import { newFloor } from '../battle/laden.js';
import { clock, gameTime, isHost, reported } from '../battle/runde.js';
import { battleGame } from '../battle/spiel.js';
import { GAMES } from '../battle/spiele.js';
import { BELT_LEN, BELT_PAD, BELT_W, beltAt, beltSpeed, jumpTime } from '../bandgumper/baender.js';
import { COUNTRIES } from '../priisduell/laender.js';
import { CLEAR_HEIGHT, LANE_W } from '../waegelirase/regeln.js';

let skill = 0.7;
let m = {}; // was sich der Computer in dieser Runde merkt
let at = '';

// ---------- Hände ----------

const { touch } = battleGame;

const rand = (a, b) => a + Math.random() * (b - a);
const often = p => Math.random() < p;

// Streuung um null: meistens klein, selten gross
function slip() {
  let q = 0;
  for (let k = 0; k < 6; k++) q += Math.random();
  return (q - 3) / 0.707;
}

// Überlegen: true, wenn eine zufällige Zeit zwischen a und b vorbei ist
function thought(dt, a, b) {
  m.think = (m.think ?? rand(a, b)) - dt;
  if (m.think > 0) return false;
  m.think = null;
  return true;
}

function tapAt(x, y, finger = 1) {
  touch.down(x, y, finger);
  touch.up(finger);
}
const press = box => tapAt(box.x + box.w / 2, box.y + box.h / 2);

function tapField(x, y) {
  const v = fieldView();
  tapAt(v.x + x * v.k, v.y + y * v.k);
}

const hit = key => battleGame.key({ key, repeat: false, preventDefault() {} });

// Zieht den Finger in eine Richtung, wie auf dem Steuerkreis
function pull(x, y) {
  const [bx, by] = [W / 2, H - 90];
  const len = Math.max(1, Math.hypot(x, y));
  if (!m.stick) touch.down(bx, by, 5);
  m.stick = true;
  touch.move(bx, by, 5);
  touch.move(bx + (x / len) * 42, by + (y / len) * 42, 5);
}

function letGo() {
  if (m.stick) touch.up(5);
  m.stick = false;
}

// Fährt mit Schwung an einen Ort und bremst davor ab. Schusselige Spieler lenken ungenau
function driveTo(c, [x, y], brake = 0.35) {
  const [dx, dy] = [x - c.x - c.vx * brake, y - c.y - c.vy * brake];
  const power = Math.min(1, Math.hypot(dx, dy) / 26);
  const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * (1.1 - skill);
  pull(Math.cos(a) * power, Math.sin(a) * power);
}

// ---------- Wägelirase ----------

const LOOK = 30; // so viele Schritte zu 0,05 s schaut der Computer voraus
const TICK = 0.05;
const JUMP = 13; // so viele Schritte dauert ein Sprung
const CROUCH = 14;
const heightAt = k => Math.max(0, 8.2 * k * TICK - 13 * (k * TICK) ** 2);

// Was wann auf welcher Spur kommt: [von, bis, wie man daran vorbeikommt] in Sekunden. j = springen, d = ducken, p = nur in der Luft, x = gar nicht
function dangers() {
  const lanes = [[], [], []];
  const v = run.v || 1;
  for (const o of run.obs) {
    const z = o.z - run.dist;
    if (o.gone || z > v * 1.6 || z + o.len < -0.6) continue;
    const speed = o.t === 'kunde' ? Math.max(0.5, v - 1.3) : v;
    const from = (z - 0.55) / speed;
    const to = (z + o.len + 0.55) / speed;
    if (o.wide) {
      for (const lane of lanes) lane.push([from, to, o.t === 'gitter' ? 'd' : 'j']);
      continue;
    }
    const wet = o.t === 'pfuetze' || o.t === 'shampoo';
    const how = o.t === 'banner' ? 'd' : wet ? 'p' : CLEAR_HEIGHT[o.t] ? 'j' : 'x';
    lanes[o.l].push([from, to, how]);
    if (o.t === 'kunde' && o.warn > 0) lanes[o.tl].push([from, to, how]);
  }
  for (const c of run.clouds) {
    const z = c.z - run.dist;
    if (!c.hit && z > -0.6 && z < v * 1.6) lanes[c.l].push([(z - 0.6) / v, (z + 0.6) / v, 'd']);
  }
  return lanes;
}

function treats(bags) {
  const lanes = [[], [], []];
  const v = run.v || 1;
  const soon = (z, lane, worth) => {
    const t = (z - run.dist) / v;
    if (t > 0 && t < 1.5) lanes[lane].push([t, worth]);
  };
  for (const c of run.cns) if (c.y < 1) soon(c.z, c.l, 0.12);
  for (const b of bags) if (!b.gone && b.seen) soon(b.z, b.l, 1.5);
  return lanes;
}

// Alle Wege durchspielen und den besten ersten Zug nehmen: l, r, u, d oder nichts
function bestSwipe(bags) {
  const bad = dangers();
  const good = treats(bags);
  const safe = (lane, t, air, duck) =>
    bad[lane].every(([from, to, how]) => {
      if (t <= from - (how === 'j' ? 0.07 : 0.13) || t >= to + 0.03) return true;
      const y = air >= 0 ? heightAt(air) : 0;
      if (how === 'j') return y >= 0.78;
      if (how === 'p') return y >= 0.14;
      return how === 'd' && duck > 1 && y < 0.2;
    });
  const turning = run.ev?.on && run.ev.k === 'putz' ? 4 : 2; // Schritte für einen Spurwechsel
  const moving = Math.abs(run.x - (run.lane - 1) * LANE_W) > 0.35;
  const flying = run.y > run.gnd + 0.01;
  let ways = new Map([
    [
      '',
      {
        lane: run.lane,
        from: moving ? clamp(Math.round(run.x / LANE_W) + 1, 0, 2) : run.lane,
        turn: +moving,
        air: flying ? clamp(Math.round((8.2 - run.vy) / 26 / TICK), 0, JUMP - 1) : -1,
        duck: run.duck > 0 ? Math.round(run.duck / TICK) : 0,
        worth: 0,
        first: null,
      },
    ],
  ]);
  for (let n = 0; n < LOOK; n++) {
    const next = new Map();
    for (const way of ways.values()) {
      for (const move of n % 2 ? [''] : ['', 'l', 'r', 'u', 'd']) {
        const w = tryMove(way, move, turning);
        if (!w) continue;
        const t = (n + 1) * TICK;
        const air = w.air >= 0 ? w.air + 1 : -1;
        if (!safe(w.lane, t, air, w.duck) || (w.turn && !safe(w.from, t, air, w.duck))) continue;
        for (const [when, worth] of good[w.lane]) {
          if (when > n * TICK && when <= t && (w.air < 0 || heightAt(w.air) < 0.6)) w.worth += worth;
        }
        if (w.turn) w.turn--;
        if (w.air >= 0 && ++w.air > JUMP) w.air = -1;
        if (w.duck > 0) w.duck--;
        if (!n) w.first = move;
        const id = [w.lane, w.from, w.turn, w.air, w.duck].join();
        if (!(next.get(id)?.worth >= w.worth)) next.set(id, w);
      }
    }
    if (!next.size) break;
    ways = next;
  }
  return [...ways.values()].reduce((a, b) => (b.worth > a.worth ? b : a)).first || '';
}

function tryMove(way, move, turning) {
  const w = { ...way };
  if (!move) return w;
  w.worth -= 0.35;
  if (move === 'l' || move === 'r') {
    const lane = w.lane + (move === 'l' ? -1 : 1);
    if (w.turn || lane < 0 || lane > 2) return null;
    return Object.assign(w, { from: w.lane, lane, turn: turning });
  }
  if (move === 'u') return w.air >= 0 ? null : Object.assign(w, { air: 0, duck: 0 });
  if (w.duck > 8) return null;
  return Object.assign(w, { duck: CROUCH, air: w.air >= 0 ? Math.max(w.air, JUMP - 1) : -1 });
}

// ---------- Die Spiele ----------

const PLAYERS = {
  wagen({ bags }, dt) {
    if (run.phase !== 'play') return;
    if (!m.next) {
      m.n = (m.n || 0) + 1;
      if (m.n % 3) return;
      m.next = bestSwipe(bags);
      m.late = Math.abs(slip()) * (0.14 - 0.11 * skill);
    }
    if (!m.next) return;
    m.late -= dt;
    if (m.late > 0) return;
    battleGame.swipe(m.next);
    m.next = '';
  },

  band(_, dt) {
    const { p } = band;
    if (band.phase !== 'play' || p.jt >= 0 || (m.rest = (m.rest ?? 0.2) - dt) > 0) return;
    // Wo liegt nach dem Sprung etwas im Weg? Pro Band schätzt der Computer gleich falsch
    if (m.belt !== p.i) Object.assign(m, { belt: p.i, wrong: slip() * 0.35 * (1.3 - skill) });
    const x = p.x + m.wrong;
    const belt = beltAt(p.i + 1);
    let { off } = belt;
    const [now, T] = [band.t, jumpTime()];
    for (let k = 0; k < 10; k++) {
      band.t = now + ((k + 0.5) * T) / 10;
      off += (beltSpeed(belt) * T) / 10;
    }
    band.t = now;
    const free =
      belt.floor ||
      belt.items.every(it => {
        const from = mod(it.p + off, BELT_LEN) - BELT_PAD;
        return [from, from - BELT_LEN].every(q => x <= q - 0.36 || x >= q + it.w + 0.36);
      });
    const edge = p.x < 0.6 || p.x > BELT_W - 0.6;
    if (!free && !(edge && often(0.5))) return;
    battleGame.tap();
    m.rest = rand(0.15, 0.4 - 0.2 * skill);
  },

  priis({ s }, dt) {
    const { products } = COUNTRIES[battle.plan.land];
    if (s.show) {
      m.think = null;
      return;
    }
    if (s.guess ? s.tips[0][s.i] || s.i >= battle.plan.items.length : s.i >= battle.plan.pairs.length) return;
    if (!thought(dt, 0.8, 2.6 - 1.2 * skill)) return;
    if (s.guess) {
      const real = Math.log(products[battle.plan.items[s.i]].p / 0.5) / Math.log(120);
      s.v = clamp(real + (Math.random() - 0.5) * (0.5 - 0.4 * skill), 0, 1);
      hit('Enter');
      return;
    }
    const [a, b] = battle.plan.pairs[s.i].map(n => products[n].p);
    const right = b > a === (battle.rule !== 'guenstig');
    hit(right === often(0.5 + 0.45 * skill) ? 'ArrowRight' : 'ArrowLeft');
  },

  fangen({ s }) {
    const mine = (s.n % 2 === 0) === (battle.plan.host === isHost());
    if (s.state !== 'flug' || !mine) return;
    if (m.throw !== s.n) Object.assign(m, { throw: s.n, off: slip() * (0.16 - 0.12 * skill), done: false });
    if (m.done || s.t < s.T + m.off) return;
    m.done = true;
    battleGame.tap();
  },

  muesterli({ s, buttons }, dt) {
    const now = gameTime();
    const [turn, warn] = battle.plan.turns.find(t => t[0] + 0.9 > now) || [1e9, 0];
    const danger = now >= turn - warn || !!s.extra?.me;
    m.seen = danger ? (m.seen || 0) + dt : 0;
    const { eat, psst } = buttons();
    if (m.holding) {
      if (m.seen <= rand(0.17, 0.4 - 0.15 * skill) && s.hand < m.max) return;
      touch.up(7);
      m.holding = false;
    } else if (!danger && s.state === 'frei' && thought(dt, 0.1, 0.4)) {
      m.max = Math.round(rand(4, 9 + 4 * skill));
      touch.down(eat.x + eat.w / 2, eat.y + eat.h / 2, 7);
      m.holding = true;
    }
    if (s.psst && s.foe.value >= 5 && often(dt)) press(psst);
  },

  papier({ s }, dt) {
    if (s.state !== 'zieht' || !thought(dt, 0.1, 0.24)) return;
    // Bei der falschen Farbe merkt er es erst mit etwas Verspätung
    const seen = battle.plan.lights[s.nr].filter(t => t <= s.t - rand(0.2, 0.45 - 0.2 * skill)).length;
    hit((seen + battle.plan.first[s.nr]) % 2 ? 'ArrowRight' : 'ArrowLeft');
  },

  putsch({ s, TILES, broken, tileAt }, dt) {
    const [me, foe] = s.carts;
    if (s.state !== 'faehrt' || me.down >= 0) return letGo();
    if (!thought(dt, 0.05, 0.3 - 0.22 * skill)) return;
    const holds = (x, y) => {
      const i = tileAt(x, y);
      return i >= 0 && broken(i) < -1.3;
    };
    let [x, y] = [0, 0];
    if (holds(me.x, me.y) && holds(me.x + me.vx * 0.55, me.y + me.vy * 0.55)) {
      // dem anderen in den Weg fahren
      const lead = Math.min(0.5, Math.hypot(foe.x - me.x, foe.y - me.y) / 320);
      x = foe.x + foe.vx * lead - me.x - me.vx * 0.12;
      y = foe.y + foe.vy * lead - me.y - me.vy * 0.12;
      if (often(0.5 - 0.5 * skill)) [x, y] = [rand(-1, 1), rand(-1, 1)];
    } else {
      // zurück dorthin, wo noch Eis ist
      const ice = TILES.filter((_, i) => broken(i) < -1.6);
      const list = ice.length ? ice : TILES;
      x = list.reduce((sum, t) => sum + t.x, 0) / list.length - me.x - me.vx * 0.5;
      y = list.reduce((sum, t) => sum + t.y, 0) / list.length - me.y - me.vy * 0.5;
    }
    const a = Math.atan2(y, x) + (Math.random() - 0.5) * (1.4 - 1.3 * skill);
    const power = Math.min(1, Math.hypot(x, y) / 30);
    pull(Math.cos(a) * power, Math.sin(a) * power);
  },

  paerli({ s, placeOf }, dt) {
    m.known ??= {};
    s.cards.forEach((c, i) => {
      if (c.open && c.turn > 0.9 && !(i in m.known) && often(0.02 + 0.12 * skill)) m.known[i] = c.k;
    });
    if (s.state !== 'frei' || s.who !== 0 || !thought(dt, 0.5, 1.6 - 0.6 * skill)) return;
    const free = [...s.cards.keys()].filter(i => s.cards[i].owner < 0 && !s.cards[i].open);
    const known = free.filter(i => m.known[i] && m.known[i] !== 'detektiv');
    const twin = s.open.length
      ? free.find(i => m.known[i] === s.cards[s.open[0]].k)
      : known.find(i => known.some(j => j !== i && m.known[j] === m.known[i]));
    const fresh = free.filter(i => !m.known[i]);
    press(placeOf(s.cards[twin ?? randomOf(fresh.length ? fresh : free)]));
  },

  schnaeppli({ s, eachItem, task }, dt) {
    if (s.state !== 'sucht') {
      m.think = null;
      return;
    }
    if (s.lock > 0 || !thought(dt, 0.7, 4.2 - 2.6 * skill)) return;
    const seen = [];
    eachItem((k, x, y) => x > 10 && x < W - 10 && seen.push([k, x, y]));
    const right = seen.find(([k]) => k === task());
    if (!right) return;
    const [, x, y] = often(0.06 + 0.14 * (1 - skill)) ? randomOf(seen) : right;
    tapAt(x, y);
  },

  ritter({ s, buttons }, dt) {
    const [first, second] = s.picks[0];
    if (s.state !== 'waehlt' || second >= 0 || !thought(dt, 0.4, 1.8)) return;
    const what = first < 0 ? 0 : 1;
    press(randomOf(buttons().filter(b => b.what === what)));
  },

  undercover({ s, buttonBox, zoneOf, goal, dealAt }, dt) {
    if (s.end) return;
    const me = s.people[s.me];
    const { theirs } = s;
    m.seen ??= {}; // wie oft jemand dort stand, wo gerade etwas verschwunden ist
    const at = k => {
      const [x0, y0, x1, y1] = zoneOf(k);
      const inside = p => !p.gone && p.x > x0 - 6 && p.x < x1 + 6 && p.y > y0 - 8 && p.y < y1 + 6;
      return [...s.people.keys()].filter(i => i !== s.me && inside(s.people[i]));
    };
    if (theirs.k >= 0 && theirs.n !== m.news) {
      // Es fehlt etwas: Bis er hinschaut, ist der Dieb vielleicht schon ein paar Schritte weiter
      m.news = theirs.n;
      m.look = rand(0.2, 1.3 - 0.8 * skill);
    }
    if (m.look > 0 && (m.look -= dt) <= 0) {
      for (const k of at(theirs.k)) m.seen[k] = (m.seen[k] || 0) + 1;
      const most = Math.max(...Object.values(m.seen));
      const list = [...s.people.keys()].filter(k => m.seen[k] === most);
      // nach dem ersten Mal ist er sich selten sicher
      const sure = most > 1 ? 0.15 + 0.5 * skill : 0.08 * skill;
      m.suspect = list.length && often(sure / list.length) ? randomOf(list) : -1;
      m.wait = rand(0.6, 2.4 - skill);
    }
    // Der andere hat alles: Wer steht an der Kasse und war schon einmal dabei?
    if (theirs.n >= 3 && !(m.suspect >= 0) && often(dt * 1.5 * skill)) {
      m.suspect = at(6).find(k => m.seen[k] > 0) ?? -1;
      m.wait = rand(0.2, 0.8);
    }
    if (m.suspect >= 0 && s.tries && s.cool <= 0 && (m.wait -= dt) < 0) {
      const p = s.people[m.suspect];
      m.wait = 0.35;
      if (p.gone) m.suspect = -1;
      else if (s.aim !== m.suspect) tapField(p.x, p.y - 19);
      else {
        press(buttonBox());
        m.seen[m.suspect] = -9;
        m.suspect = -1;
      }
      return;
    }
    if (me.path || s.hold > 0 || !thought(dt, 0.5, 2.6)) return;
    // Mal etwas holen, am liebsten dort, wo gerade viele sind, mal nur so tun
    const deal = dealAt(s.t + 1);
    const list = goal();
    const busy = list.includes(deal) || often(0.4) ? deal : randomOf(list);
    const to = often(0.62) ? (busy >= 0 ? busy : list[0]) : Math.floor(rand(0, 7));
    const [x0, y0, x1, y1] = zoneOf(to);
    tapField(rand(x0 + 8, x1 - 8), rand(y0 + 3, y1 - 6));
  },

  lampe({ s, floor, lights, range }, dt) {
    if (s.state !== 'sucht') {
      m.path = null;
      return;
    }
    const [me, foe] = s.men;
    const [dx, dy] = [foe.x - me.x, foe.y - me.y];
    const d = Math.hypot(dx, dy);
    const visible = lights(me, foe) || (foe.on && d < 260) || s.t > 22;
    m.stay = (m.stay ?? 0) - dt;
    m.fresh = (m.fresh ?? 0) - dt;
    m.sees = visible && d < range() * 1.15 && floor.clear([me.x, me.y], [foe.x, foe.y]) ? (m.sees || 0) + dt : 0;
    if (m.sees > 0.45 - 0.3 * skill) {
      const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * (0.5 - 0.4 * skill);
      return pull(Math.cos(a), Math.sin(a));
    }
    // manchmal im Dunkeln warten, sonst herumsuchen
    if (m.stay > 0) return letGo();
    if (!m.path || m.fresh < 0) {
      m.fresh = rand(1.5, 4);
      if (often(0.18) && s.t < 14) {
        m.stay = rand(0.6, 2);
        m.path = null;
        return;
      }
      const to = s.t > 18 ? [foe.x, foe.y] : floor.nearest(rand(20, 370), rand(70, 540));
      m.path = floor.route([me.x, me.y], to).slice(1);
    }
    while (m.path.length && Math.hypot(m.path[0][0] - me.x, m.path[0][1] - me.y) < 7) m.path.shift();
    if (m.path.length) pull(m.path[0][0] - me.x, m.path[0][1] - me.y);
    else m.path = null;
  },

  kasse({ s, TILLS, boxes, room }, dt) {
    const [me, foe] = s.pair.carts;
    m.floor ??= newFloor(boxes, room, 24);
    const open = s.state === 'offen' ? s.open : -1;
    if (open !== m.open) {
      // So lange dauert es, bis er merkt, welche Kasse offen ist
      const dark = battle.rule === 'lampe' ? 0.35 : 0;
      Object.assign(m, { open, late: rand(0.12, 0.6 - 0.35 * skill) + dark, idle: [rand(150, 240), rand(250, 420)] });
    }
    m.late -= dt;
    if (!thought(dt, 0.02, 0.12)) return;
    if (open < 0 || m.late > 0) return driveTo(me, m.idle);
    const [zx, zy] = TILLS[open].zone;
    const there = Math.hypot(foe.x - zx, foe.y - zy) < 60;
    const here = Math.hypot(me.x - zx, me.y - zy) < 60;
    // beide im Kreis: wegschubsen
    if (there && here && often(0.7)) return driveTo(me, [foe.x + foe.vx * 0.2, foe.y + foe.vy * 0.2], 0.05);
    const way = m.floor.route([me.x, me.y], [zx, zy]);
    const to = way.find(([x, y]) => Math.hypot(x - me.x, y - me.y) > 26) || [zx, zy];
    driveTo(me, to, to[0] === zx && to[1] === zy ? 0.45 : 0.15);
  },

  stich({ s, itemsOf, cards, readyButton, choices, lines, BULK, MOST }, dt) {
    if (s.state === 'packt') {
      if (s.packed) return;
      if (!m.want || m.nr !== s.nr) {
        const n = often(0.4) ? 0 : 1 + Math.floor(Math.random() * MOST[battle.rule]);
        const list = [...itemsOf(0).keys()].sort((a, b) => BULK[itemsOf(0)[a]] - BULK[itemsOf(0)[b]]);
        Object.assign(m, { nr: s.nr, want: list.slice(0, n) });
      }
      if (!thought(dt, 0.4, 1.5)) return;
      if (m.want.length) press(cards()[m.want.shift()]);
      else press(readyButton());
    } else if (s.state === 'prueft') {
      if (!thought(dt, 1, 4)) return;
      if (s.picks[0] >= 0) {
        if (often(0.4)) press(randomOf(lines()));
        return;
      }
      // Ist der Sack voller, als es zur Anzeige passt?
      const items = itemsOf(1);
      const bulk = items.reduce((sum, type) => sum + BULK[type], 0);
      const shown = items.filter((_, k) => !((s.masks[1] >> k) & 1)).length;
      const odd = battle.rule === 'sack' ? 0.4 : 0.15 + 0.13 * (bulk - 2 * shown);
      press(choices()[+often(clamp(odd, 0.08, 0.9))]);
    }
  },

  hockey({ s, toScreen, MID, END, SIDE, ABOVE }, dt) {
    // Er sieht alles etwas später, wie eine Person
    const late = 0.32 - 0.17 * skill;
    m.t = (m.t || 0) + dt;
    const now = s.ice.filter(p => p.mine && p.hold <= 0).map(({ x, y, vx, vy }) => ({ x, y, vx, vy }));
    m.film = [...(m.film || []), { t: m.t, ice: now }].filter(f => f.t > m.t - 0.5);
    const { ice } = m.film.findLast(f => f.t <= m.t - late) || m.film[0];
    // und denkt sich den Rest: Wo ist sie wohl jetzt?
    const guess = ({ x, y, vx, vy }) => ({ x: clamp(x + vx * late, 24, SIDE - 24), y: y + vy * late, vx, vy });
    const p = ice.map(guess).sort((a, b) => b.y + b.vy * 0.4 - a.y - a.vy * 0.4)[0];
    if (thought(dt, 0.2, 0.6)) {
      Object.assign(m, { wrong: slip() * 80 * (1.1 - skill), goal: randomOf([0.5, 0.5, -0.5, 1.5]) });
    }
    const wrong = m.wrong || 0;
    const [lid] = s.lids;
    let [x, y, hard] = [SIDE / 2 + (SIDE / 2 - s.lids[1].x) * 0.2, END - 96, 1];
    if (p && p.vy > 240) {
      // Schuss: dorthin, wo sie vor dem Tor durchkommt, auch über die Bande
      const to = p.x + (p.vx * (END - 96 - p.y)) / p.vy;
      const fold = Math.abs(mod(to - 24, 2 * (SIDE - 48)));
      x = 24 + (fold > SIDE - 48 ? 2 * (SIDE - 48) - fold : fold) + wrong;
      y = END - 80;
    } else if (p && lid.y < p.y + 34) {
      // zuerst dahinter kommen, ohne sie ins eigene Tor zu schieben
      const side = lid.x < p.x ? -1 : 1;
      [x, y] = Math.abs(lid.x - p.x) < 64 ? [p.x + side * 78, lid.y + 40] : [p.x + side * 72, p.y + 80];
    } else if (p && Math.hypot(lid.x - p.x, lid.y - p.y) > 108) [x, y] = [p.x + wrong * 0.3, p.y + 82];
    else if (p) {
      // durchziehen: direkt aufs Tor oder über die Bande
      const a = Math.atan2(MID - (END - MID) - p.y, (m.goal ?? 0.5) * SIDE + wrong * 1.5 - p.x);
      [x, y, hard] = [p.x + Math.cos(a) * 70, p.y + Math.sin(a) * 70, 2];
    }
    m.at ??= [lid.x, lid.y];
    const [dx, dy] = [x - m.at[0], y - m.at[1]];
    const go = Math.min(1, ((280 + 560 * skill) * hard * dt) / (Math.hypot(dx, dy) || 1));
    m.at = [clamp(m.at[0] + dx * go, 0, SIDE), clamp(m.at[1] + dy * go, MID, END)];
    const at = toScreen(m.at[0], m.at[1] + ABOVE);
    if (!m.down) touch.down(at.x, at.y, 4);
    m.down = true;
    touch.move(at.x, at.y, 4);
  },

  turm({ s, whose, weakest, pieceOf, nextKey, heightOf, sway, FALL }, dt) {
    if (s.state !== 'schwingt' || whose()) return;
    if (m.drops !== s.drops) {
      // Wo läge es gut? Manchmal lieber so, dass es für den anderen schwierig wird
      const p = pieceOf(nextKey());
      const rate = x => weakest([...s.stack, { ...p, x, y: 0 }]).u;
      const spots = Array.from({ length: 61 }, (_, k) => (k - 30) * 4);
      const mean = often(0.3) ? 0.35 + 0.3 * skill : 0;
      const best = spots.reduce((a, b) => (Math.abs(rate(b) - mean) < Math.abs(rate(a) - mean) ? b : a));
      Object.assign(m, {
        drops: s.drops,
        to: best + slip() * (6 + s.stack.length) * (1.45 - skill),
        wait: rand(0.7, 2.2),
      });
    }
    m.wait -= dt;
    const off = s.at - sway(heightOf(s.stack), s.t + FALL) - m.to;
    if (m.wait < 0 && (Math.abs(off) < 5 || off * (m.off ?? off) < 0)) tapAt(W / 2, H / 2);
    m.off = off;
  },

  blitz({ s, toPixels }, dt) {
    if (s.state !== 'spiel' || s.st.won !== null) {
      if (m.finger) touch.up(6);
      m.finger = false;
      return;
    }
    if (m.task !== s.n) {
      const think = ['rueckgeld', 'schlecht'].includes(battle.plan.tasks[s.n][0]) ? 0.5 : 0;
      const wrong = often(0.22 * (1 - skill));
      Object.assign(m, {
        task: s.n,
        t: 0,
        wrong,
        wait: rand(0.1, 0.45) + 0.6 * (1 - skill) + think,
        x: 195,
        y: 280,
        off: [0, 0],
      });
    }
    m.wait -= dt;
    if (m.wait > 0) return;
    if (m.wrong) {
      m.wrong = false;
      tapAt(...toPixels(rand(60, 330), rand(60, 240)), 6);
      return;
    }
    const hand = s.task.hand(s.st, m.t);
    if (!hand) return;
    // Der Finger braucht Zeit bis zum Ziel, erst dort geht es weiter
    const [gx, gy] = [hand[0] + m.off[0], hand[1] + m.off[1]];
    const far = Math.hypot(gx - m.x, gy - m.y);
    const step = (520 + 900 * skill) * dt;
    m.x += (gx - m.x) * Math.min(1, step / (far || 1));
    m.y += (gy - m.y) * Math.min(1, step / (far || 1));
    if (!m.finger && far > step + 12) return;
    m.t += dt * (0.7 + 0.4 * skill);
    const spot = toPixels(m.x, m.y);
    if (hand[2] && !m.finger) touch.down(...spot, 6);
    else if (hand[2]) touch.move(...spot, 6);
    else if (m.finger) {
      touch.up(6);
      m.off = [slip() * 15 * (1.15 - skill), slip() * 15 * (1.15 - skill)];
    }
    m.finger = hand[2];
  },

  beat({ notes, laneX, button }, dt) {
    const now = gameTime();
    if (m.notes !== notes) {
      // für jede Ware schon entscheiden, wann der Finger kommt
      const sure = 0.022 + 0.075 * (1 - skill);
      const taps = notes
        .filter(n => (n.bad ? often(0.3 * (1 - skill)) : !often(0.16 * (1 - skill))))
        .map(n => ({ lane: n.lane, at: n.at + 0.02 + slip() * sure }));
      Object.assign(m, { notes, taps: taps.sort((a, b) => a.at - b.at) });
    }
    while (m.taps[0]?.at <= now + dt / 2) {
      const { lane } = m.taps.shift();
      tapAt(laneX(lane), button, 7 + lane);
    }
  },

  meh({ s, job, gramsAt, layout, width }, dt) {
    if (s.state !== 'schneidet' || s.cuts[0]) return;
    const { want, total } = job();
    if (m.nr !== s.nr) {
      // sucht die Stelle und verschätzt sich dabei etwas
      const goal = clamp(want + slip() * total * 0.11 * (1.15 - skill), 8, total - 8);
      let [lo, hi] = [0.04, 0.96];
      for (let k = 0; k < 14; k++) {
        const mid = (lo + hi) / 2;
        if (gramsAt(mid) > goal) lo = mid;
        else hi = mid;
      }
      Object.assign(m, { nr: s.nr, to: lo, wait: rand(0.8, 2.4), t: 0 });
    }
    const { board } = layout();
    const x = board.x + (m.to - 0.5) * width() * board.k;
    m.t += dt;
    if (m.t < m.wait) return;
    if (battle.rule === 'messer') {
      if (Math.abs(s.at - m.to) < 0.03) tapAt(x, board.y);
      return;
    }
    if (s.finger === null) {
      touch.down(W * 0.5, board.y, 3);
      m.from = W * 0.5;
      m.drag = 0;
    }
    m.drag = Math.min(1, m.drag + dt / 0.9);
    touch.move(m.from + (x - m.from) * m.drag, board.y, 3);
    if (m.drag >= 1) touch.up(3);
  },

  putz({ s, OPEN, COLS, middle, SHELVES, room }, dt) {
    if (s.state !== 'putzt') return letGo();
    const [me, foe] = s.pair.carts;
    m.floor ??= newFloor(SHELVES, room, 25);
    // Wie viel gäbe es rund um einen Ort zu putzen?
    const worth = (x, y) => {
      let n = 0;
      for (let dy = -30; dy <= 30; dy += 10) {
        for (let dx = -30; dx <= 30; dx += 10) {
          const i = cellAt(x + dx, y + dy);
          if (i >= 0 && OPEN[i] && s.cells[i] !== 1) n += s.cells[i] ? 1.5 : 1;
        }
      }
      return n;
    };
    const cellAt = (x, y) => {
      const [x0, y0] = middle(0);
      const [q, r] = [Math.round((x - x0) / 10), Math.round((y - y0) / 10)];
      return q < 0 || r < 0 || q >= COLS || r * COLS + q >= OPEN.length ? -1 : r * COLS + q;
    };
    // Kommt er nicht vom Fleck, weil ihm jemand im Weg steht? Dann putzt er auf der anderen Seite weiter
    m.watch = (m.watch ?? 0) - dt;
    let stuck = false;
    if (m.watch <= 0) {
      stuck = !!m.was && Math.hypot(me.x - m.was[0], me.y - m.was[1]) < 30;
      Object.assign(m, { watch: 0.5, was: [me.x, me.y] });
    }
    const onward = ([x, y]) => (x - me.x) * (foe.x - me.x) + (y - me.y) * (foe.y - me.y) > 0;
    m.fresh = (m.fresh ?? 0) - dt;
    const near = m.to && Math.hypot(m.to[0] - me.x, m.to[1] - me.y) < 24;
    if (!m.to || near || stuck || m.fresh < 0) {
      const pot = !stuck && s.pots.find(p => p.by < 0 && gameTime() > p.t + 0.5);
      const all = Array.from({ length: Math.round(6 + 16 * skill) }, () => [rand(26, 364), rand(90, 570)]);
      const back = all.filter(p => !onward(p));
      const tries = stuck && back.length ? back : all;
      const rate = ([x, y]) => {
        const d = Math.hypot(x - me.x - me.vx * 0.3, y - me.y - me.vy * 0.3);
        const half = worth((x + me.x) / 2, (y + me.y) / 2);
        return (worth(x, y) + half) / (70 + d);
      };
      m.to = pot ? [pot.x, pot.y] : tries.reduce((a, b) => (rate(b) > rate(a) ? b : a));
      m.fresh = rand(0.9, 2);
    }
    if (!thought(dt, 0.02, 0.14)) return;
    const way = m.floor.route([me.x, me.y], m.to);
    driveTo(me, way.find(([x, y]) => Math.hypot(x - me.x, y - me.y) > 20) || m.to, 0.1);
  },
};

// Ein neuer Spieler. act(dt) nach jedem Schritt des Spiels aufrufen
export function newPlayer(level) {
  skill = level;
  return {
    act(dt) {
      const now = [battle.nr, battle.phase].join();
      if (now !== at) {
        if (m.stick) touch.up(5);
        [m, at] = [{}, now];
      }
      if (battle.phase === 'spiel' && !reported() && clock() > 0) PLAYERS[battle.key]?.(GAMES[battle.key].peek(), dt);
    },
  };
}
