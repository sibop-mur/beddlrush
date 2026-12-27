// Wägelirase: Strecke erzeugen
import { randomOf, clamp } from '../kern/helfer.js';
import { run } from '../kern/zustand.js';
import { pickType } from '../zeichnen/artikel.js';
import {
  LANE_W,
  VIEW_FAR,
  TALL_DEFAULT,
  LOW_DEFAULT,
  OBSTACLE_LEN,
  ROOF_H,
  RAMP_LEN,
  FLY_H,
  POWERUPS,
  powerupChance,
  CLOUD_GAP,
  rideSpeed,
  rowTime,
} from './regeln.js';
import { STAGES, stageAt } from './welten.js';
import { eventAt, planEvent } from './ueberraschung.js';

// Power-up auslosen (nie zweimal dasselbe hintereinander). Zusammen zählen nur die Meter, dort bringt x2 nichts
function pickPowerup() {
  const ks = Object.keys(POWERUPS).filter(k => k !== run.lastPu && POWERUPS[k].w > 0 && !(run.ally && k === 'x2'));
  let x = Math.random() * ks.reduce((a, k) => a + POWERUPS[k].w, 0);
  for (const k of ks) {
    x -= POWERUPS[k].w;
    if (x < 0) return (run.lastPu = k);
  }
  return (run.lastPu = ks[0]);
}

// ein Hindernis in Spur l, passend zur Welt S
export function addObstacle(z, l, t, S) {
  const o = {
    z,
    l,
    t,
    len: OBSTACLE_LEN[t],
    h: t === 'karton' ? 0.8 : t === 'wagen' ? ROOF_H : 0,
    it: t === 'regal' ? Array.from({ length: 12 }, pickType) : null,
  };
  if (t === 'banner') {
    o.txt = S.banner;
    o.bc = S.bcol;
    o.btc = S.btxt;
  } else if (t === 'melone') {
    o.x = (Math.random() < 0.5 ? -1 : 1) * LANE_W;
    o.vx = (o.x > 0 ? -1 : 1) * (2 + Math.random() * 0.8);
    o.rot = 0;
  } else if (t === 'kunde') {
    o.x = (l - 1) * LANE_W;
    o.col = randomOf(['#3a86ff', '#e63946', '#2a9d8f', '#ff8c1a', '#8f50d9', '#06d6a0']);
    o.hair = randomOf(['#3b2412', '#d4a017', '#1d1d1d', '#8e3b1f', '#9aa3b2']);
    o.wk = 0;
  } else if (t === 'kisten') o.fc = randomOf(['#e63946', '#ff8c1a', '#ffd23f', '#7cb518']);
  else if (t === 'schwein') o.dir = Math.random() < 0.5 ? -1 : 1;
  else if (t === 'geschenk') {
    o.col = randomOf(['#c81d2b', '#2e9b4a', '#3a86ff', '#8f50d9']);
    o.col2 = randomOf(['#ffd23f', '#e63946', '#2e9b4a', '#f4f1ea']);
  }
  run.obs.push(o);
  return o;
}

// In welche Spur wechselt dieser Kunde? -1 = er bleibt, wo er ist
export function shopperLane(o) {
  if (Math.random() >= 0.55) return -1;
  const free = [o.l - 1, o.l + 1].filter(
    l => l >= 0 && l <= 2 && !run.obs.some(q => q !== o && !q.gone && q.l === l && Math.abs(q.z - o.z) < 5),
  );
  return free.length ? randomOf(free) : -1;
}

// Rollgitter oder Absperrband über die ganze Breite
export const wideObstacle = (z, t) => ({ z, l: 1, x: 0, t, len: OBSTACLE_LEN[t], h: 0, wide: true });

// Ladenschluss: Rollgitter (ducken) und Absperrbänder (springen) über die ganze Breite, höchstens zweimal dasselbe
function addClosingRow(z) {
  const { ev } = run;
  const duck = ev.same >= 2 ? !ev.duck : Math.random() < 0.5;
  ev.same = duck === ev.duck ? ev.same + 1 : 1;
  ev.duck = duck;
  const t = duck ? 'gitter' : 'sperre';
  run.obs.push(wideObstacle(z, t));
  const l = Math.floor(Math.random() * 3);
  if (duck) coinLine(z - 3, l, 5);
  else {
    // im Bogen über das Band
    for (let k = 0; k < 5; k++) run.cns.push({ z: z - 2.4 + k * 1.2, l, y: 0.6 + 1.05 * Math.sin((Math.PI * k) / 4) });
  }
  return OBSTACLE_LEN[t];
}

// niedrige Hindernisse in der Welt S, auf frisch geputztem Boden Warnschilder statt Pfützen
const WET_LOW = ['warnschild', 'warnschild', 'karton', 'banner'];
const lowTypes = (z, S) => (eventAt(run, z) === 'putz' ? WET_LOW : S.low || LOW_DEFAULT);

// Reihe mit gelber Rampe: hinauf aufs Dach einer langen Wägeli-Schlange, oben liegen Rappen
function addRampRow(z) {
  const L3 = [0, 1, 2].sort(() => Math.random() - 0.5);
  const A = L3[0];
  const B = L3[1];
  const C = L3[2];
  const lc = 7 + 2 * Math.floor(Math.random() * 3);
  const w0 = z + RAMP_LEN;
  let maxLen = RAMP_LEN + lc;
  run.obs.push({ z, l: A, t: 'rampe', len: RAMP_LEN, h: 0 });
  run.obs.push({ z: w0, l: A, t: 'wagen', len: lc, h: ROOF_H });
  for (let q = w0 + 0.7; q < w0 + lc - 0.3; q += 1.4) run.cns.push({ z: q, l: A, y: ROOF_H + 0.6 });
  // oft daneben eine zweite Schlange ohne Rampe: oben kann man hinüberwechseln
  if (Math.random() < 0.6) {
    const off = Math.random() < 0.5 ? 0 : 1.5;
    const lb = lc + 2 + 2 * Math.floor(Math.random() * 2);
    run.obs.push({ z: w0 + off, l: B, t: 'wagen', len: lb, h: ROOF_H });
    maxLen = Math.max(maxLen, RAMP_LEN + off + lb);
  }
  if (Math.random() < 0.5) {
    const at = w0 + lc * 0.45;
    const S = STAGES[stageAt(run, z)];
    addObstacle(at, C, randomOf(lowTypes(at, S).filter(t => t !== 'melone')), S);
  }
  if (run.dist > 120 && Math.random() < 0.3) {
    run.pks.push({ z: w0 + lc * 0.55, l: A, t: pickPowerup(), y: ROOF_H + 0.7 });
  }
  return maxLen;
}

// Rappen hintereinander in Spur l
function coinLine(z, l, n) {
  for (let k = 0; k < n; k++) run.cns.push({ z: z + k * 1.4, l, y: 0.6 });
}

// Ausverkauf: viele Kunden, manchmal ein Rabatt-Schild, dazwischen viele Rappen. Mindestens eine Spur ist immer frei.
function addSaleRow(z) {
  const S = STAGES.aktion;
  const [a, b, c] = [0, 1, 2].sort(() => Math.random() - 0.5);
  const r = Math.random();
  addObstacle(z, a, 'kunde', S);
  if (r < 0.35) addObstacle(z, b, 'kunde', S);
  else if (r < 0.6) addObstacle(z, b, 'banner', S).txt = randomOf(['-50%', '-70%', 'ALLES\nMUSS WEG']);
  else coinLine(z - 3, b, 5);
  coinLine(z - 4, c, 7);
  return OBSTACLE_LEN.kunde;
}

// Putzmaschine am Anfang des nassen Bodens, die beiden anderen Spuren sind frei
function addMachineRow(z) {
  const l = Math.floor(Math.random() * 3);
  run.obs.push({ z, l, t: 'putzer', len: OBSTACLE_LEN.putzer, h: 0 });
  coinLine(z - 3, (l + 1 + Math.floor(Math.random() * 2)) % 3, 6);
  return OBSTACLE_LEN.putzer;
}

function addRow(z, lv) {
  const event = eventAt(run, z);
  if (event === 'rabatt') return addSaleRow(z);
  if (event === 'schluss') return addClosingRow(z);
  if (event === 'putz' && !run.ev.machine) {
    run.ev.machine = true;
    return addMachineRow(z);
  }
  if (z >= 150 && Math.random() < 0.17) return addRampRow(z);
  const L3 = [0, 1, 2].sort(() => Math.random() - 0.5);
  const r = Math.random();
  const free = [];
  let maxLen = 1;
  const S = STAGES[stageAt(run, z)];
  const TL = S.tall || TALL_DEFAULT;
  const LW = lowTypes(z, S);
  const noRoll = () => {
    const t = randomOf(LW);
    return t === 'melone' ? 'pfuetze' : t;
  };
  const add = (l, t) => {
    const o = addObstacle(z, l, t, S);
    maxLen = Math.max(maxLen, o.len);
  };
  if (z < 70 || r < 0.32 - 0.2 * lv) {
    add(L3[0], randomOf(Math.random() < 0.5 ? TL : LW));
    free.push(L3[1], L3[2]);
  } else if (r < 0.62) {
    add(L3[0], randomOf(TL));
    add(L3[1], randomOf(TL));
    free.push(L3[2]);
  } else if (r < 0.86) {
    add(L3[0], randomOf(TL));
    add(L3[1], randomOf(TL));
    add(L3[2], noRoll());
  } else {
    const t = randomOf(LW);
    add(L3[0], t);
    add(L3[1], Math.random() < 0.6 ? t : randomOf(LW));
    add(L3[2], randomOf(LW));
  }
  // Melonen rollen ohnehin über alle Spuren: höchstens eine pro Reihe
  let melons = 0;
  for (const o of run.obs) {
    if (o.z === z && o.t === 'melone' && melons++ > 0) {
      o.t = 'pfuetze';
      o.len = OBSTACLE_LEN.pfuetze;
      delete o.x;
    }
  }
  if (free.length && Math.random() < 0.6) {
    const l = randomOf(free);
    const b = (S === STAGES.xmas || S === STAGES.bayram || S === STAGES.drogerie) && Math.random() < 0.5;
    const bk = S === STAGES.bayram ? 'h' : S === STAGES.drogerie ? 's' : 1;
    for (let k = 0; k < 6; k++) run.cns.push({ z: z - 4 + k * 1.4, l, y: 0.6, b: b && k === 3 ? bk : 0 });
  } else if (Math.random() < 0.45) {
    const o = run.obs.find(
      o =>
        o.z === z &&
        o.x == null &&
        (o.t === 'karton' ||
          o.t === 'pfuetze' ||
          o.t === 'truhe' ||
          o.t === 'geschenk' ||
          o.t === 'lokum' ||
          o.t === 'schwein' ||
          o.t === 'watte' ||
          o.t === 'warnschild' ||
          o.t === 'shampoo'),
    );
    if (o) {
      for (let k = 0; k < 5; k++) {
        const u = k / 4;
        run.cns.push({ z: z - 2.6 + u * (o.len + 4.4), l: o.l, y: 0.6 + 1.05 * Math.sin(Math.PI * u) });
      }
    }
  }
  // Drogerie: ab und zu eine Parfumwolke in einer freien Spur (Niesen), Pflaster als eigenes Power-up
  if (S === STAGES.drogerie && free.length && z - run.lastCloud > CLOUD_GAP && Math.random() < 0.3) {
    run.lastCloud = z;
    run.clouds.push({ z, l: randomOf(free), ph: Math.random() * 6 });
  }
  if (free.length && run.dist > 120 && Math.random() < powerupChance() * (S === STAGES.drogerie ? 1.4 : 1)) {
    run.pks.push({
      z: z + maxLen + 3,
      l: randomOf(free),
      t: S === STAGES.drogerie && Math.random() < 0.55 ? 'pflaster' : pickPowerup(),
      y: 0.7,
    });
  } else if (free.length && z > 200 && z - run.lastBox > 350 && Math.random() < 0.045) {
    run.lastBox = z;
    run.pks.push({ z: z + maxLen + 3, l: randomOf(free), t: 'box', y: 0.75 });
  }
  return maxLen;
}

// nächste Reihe anhängen: je weiter, desto dichter. Bei einer Überraschung gibt es dafür etwas mehr Platz.
function addNextRow() {
  const d = run.dist + run.from;
  const room = eventAt(run, run.nextZ) ? 1.15 : 1;
  const used = addRow(run.nextZ, Math.min(1, d / 2500));
  run.nextZ += used + Math.max(9, run.v * rowTime(d) * room);
}

export function extendTrack() {
  while (run.nextZ < run.dist + VIEW_FAR) {
    planEvent(run, run.nextZ);
    addNextRow();
  }
}

// Zu zweit: die Strecke bis zur Stelle end im Voraus bauen, ohne dass jemand fährt
export function buildFurther(end) {
  while (run.nextZ < end) {
    run.dist = Math.max(0, run.nextZ - VIEW_FAR);
    run.v = rideSpeed(run.dist + run.from);
    addNextRow();
  }
  for (const o of run.obs) if (o.t === 'kunde') o.to = shopperLane(o);
}

// dasselbe für ein Rennen mit Ziel: Danach kommt nichts mehr dazu
export function buildTrack(end) {
  buildFurther(end);
  run.dist = 0;
  run.nextZ = Infinity;
}

// Rappen-Spur in der Luft für die Rakete
export function addAirCoins(d) {
  let l = run.lane;
  let z = run.dist + 7;
  const end = run.dist + (d - 0.5) * run.v;
  while (z < end) {
    for (let k = 0; k < 7 && z < end; k++, z += 1.3) run.cns.push({ z, l, y: FLY_H + 0.6 });
    l = clamp(l + (Math.random() < 0.5 ? -1 : 1), 0, 2);
    z += 2.5;
  }
}
