// Wägelirase: Überraschungen. Ab 1500 m passiert ab und zu für etwa 12 Sekunden etwas Besonderes, immer mit Vorwarnung.
import { randomOf } from '../kern/helfer.js';
import { rideSpeed } from './regeln.js';
import { segmentAt, stageAt } from './welten.js';

const EVENT_TIME = 12; // s
const PAUSE = [450, 300]; // m bis zur nächsten: mindestens, dazu zufällig
export const WARN_TIME = 2.2; // so viele Sekunden vorher kommt die Vorwarnung

// n = Name, end = Meldung am Schluss, not = Themenbereiche, zu denen es nicht passt, music = eigene Musik
export const EVENTS = {
  schluss: { n: 'Ladenschluss!', end: 'Gerade noch geschafft!', not: [], music: '' },
  rabatt: { n: 'Ausverkauf!', end: 'Ausverkauf vorbei!', not: ['aktion'], music: 'aktion' },
  putz: { n: 'Frisch geputzt!', end: 'Wieder trocken!', not: ['kuehl', 'aktion'], music: '' },
};

// Die nächste Überraschung festlegen, sobald die Strecke bis dorthin gebaut ist (z = Ende der Strecke)
export function planEvent(st, z) {
  if (st.ev || z < st.nextEv) return;
  // genug Abstand zum Beginn eines Themenbereichs, damit sich die Meldungen nicht in die Quere kommen
  let s = z;
  let g = segmentAt(st, s);
  if (g.e - s < 20) {
    s = g.e;
    g = segmentAt(st, s);
  }
  s = Math.max(s, g.i > 0 ? g.s + 90 : s);
  const e = s + EVENT_TIME * rideSpeed(s);
  const stages = [stageAt(st, s), stageAt(st, e)];
  const fits = Object.keys(EVENTS).filter(k => k !== st.lastEv && !EVENTS[k].not.some(x => stages.includes(x)));
  if (!fits.length) return;
  st.lastEv = randomOf(fits);
  st.ev = { k: st.lastEv, s, e, warned: false, on: false, machine: false, duck: false, same: 0 };
}

// Welche Überraschung gilt an der Stelle z? Sonst ''
export const eventAt = (st, z) => (st.ev && z >= st.ev.s && z < st.ev.e ? st.ev.k : '');

export function finishEvent(st) {
  st.nextEv = st.ev.e + PAUSE[0] + Math.random() * PAUSE[1];
  st.ev = null;
}

// Wie weit ist sie? 1 = gerade begonnen, 0 = vorbei
export const eventLeft = st => (st.ev && st.ev.on ? Math.max(0, (st.ev.e - st.dist) / (st.ev.e - st.ev.s)) : 0);
