// Chassechampf: Flug, Aufprall und Kisten. Rechnet ohne Zufall und mit festen Zeitschritten,
// damit derselbe Wurf auf jedem Gerät gleich fliegt.
import { clamp } from '../kern/helfer.js';
import { GRAVITY, MAX_SPEED, WORLD_W } from './regeln.js';

export const STEP = 1 / 120;
export const COUNTER = { x: 5, w: 3.1, h: 1.2 }; // Kasse in der Mitte: x = Mitte, steht auf dem Boden
export const BOX = 0.8;

// Startpunkt des Wurfs: oben an der Steinschleuder
export const slingAt = (f, by) => ({ x: f.x + (by ? -1.05 : 1.05), y: 1.7 });

// Wurf anlegen. angle in Radiant (0 = nach vorn, positiv = nach oben), power 0 bis 1
export function newShot(kind, by, from, angle, power) {
  const v = MAX_SPEED * kind.speed * power;
  return {
    kind,
    by,
    x: from.x,
    y: from.y,
    vx: Math.cos(angle) * v * (by ? -1 : 1),
    vy: Math.sin(angle) * v,
    r: kind.r,
    age: 0,
    bounced: 0,
    split: false,
  };
}

// Kassenband: so weit sind die Kisten darauf gerade verschoben (t = Sekunden in die Zukunft)
export function beltAt(champ, t = 0) {
  const b = champ.f[1].rival.belt;
  return b ? b[0] * Math.sin((champ.beltT + t) * b[1]) : 0;
}

// Gegner auf dem Rolli: Position in t Sekunden
export function rollAt(champ, t = 0) {
  const f = champ.f[1];
  const m = f.rival.roll;
  return m ? f.home + m[0] * Math.sin((champ.rollT + t) * m[1]) : f.home;
}

// berührt der Kreis das Rechteck (x = Mitte, y = Unterkante)? Gibt die Richtung des Aufpralls zurück
function touchBox(s, b, shift = 0) {
  const bx = b.x + shift;
  if (Math.abs(s.x - bx) > b.w / 2 + s.r) return null;
  const px = clamp(s.x, bx - b.w / 2, bx + b.w / 2);
  const py = clamp(s.y, b.y, b.y + b.h);
  const dx = s.x - px;
  const dy = s.y - py;
  const d = Math.hypot(dx, dy);
  if (d >= s.r) return null;
  if (d > 1e-6) return { nx: dx / d, ny: dy / d, deep: s.r - d };
  return { nx: 0, ny: 1, deep: s.r };
}

// einen Zeitschritt weiterfliegen; gibt den Aufprall zurück oder null (belt = Verschiebung der Kisten auf dem Band)
export function advance(s, foe, blocks, belt = 0) {
  s.vy -= GRAVITY * (s.kind.grav ?? 1) * STEP;
  s.vx += (s.kind.wind || 0) * STEP;
  s.x += s.vx * STEP;
  s.y += s.vy * STEP;
  s.age += STEP;
  if (s.x < -1.5 || s.x > WORLD_W + 1.5) return { what: 'weg' };
  if (Math.hypot(s.x - foe.x, s.y - foe.y) < s.r + foe.r) return { what: 'gegner' };
  for (const b of blocks) {
    const t = touchBox(s, b, b.belt ? belt : 0);
    if (t) return { what: 'block', block: b, ...t };
  }
  const t = touchBox(s, { x: COUNTER.x, y: 0, w: COUNTER.w, h: COUNTER.h });
  if (t) return { what: 'kasse', ...t };
  if (s.y < s.r) return { what: 'boden', nx: 0, ny: 1, deep: s.r - s.y };
  return null;
}

// vom Hindernis abspringen
export function bounceOff(s, hit) {
  s.x += hit.nx * hit.deep;
  s.y += hit.ny * hit.deep;
  const vn = s.vx * hit.nx + s.vy * hit.ny;
  if (vn < 0) {
    s.vx -= 1.6 * vn * hit.nx;
    s.vy -= 1.6 * vn * hit.ny;
  }
  s.vx *= 0.88;
  s.bounced++;
}

// durch eine Kiste hindurch: etwas langsamer weiter
export function pierced(s) {
  s.vx *= 0.94;
}

// Schaden am Gegner: voll beim Volltreffer, sonst je nach Abstand
export function damageAt(kind, hit, x, y, foe) {
  if (hit.what === 'gegner') return kind.dmg;
  if (hit.what === 'weg') return 0;
  const d = Math.max(0, Math.hypot(x - foe.x, y - foe.y) - foe.r);
  return d < kind.splash ? Math.round(kind.dmg * 0.6 * (1 - d / kind.splash)) : 0;
}

// Kisten in der Nähe treffen; gibt die zerstörten zurück
export function smash(blocks, kind, hit, x, y, belt = 0) {
  const gone = [];
  for (const b of blocks) {
    let f = b === hit.block ? 1 : 0;
    if (!f) {
      const bx = b.x + (b.belt ? belt : 0);
      const dx = x - clamp(x, bx - b.w / 2, bx + b.w / 2);
      const dy = y - clamp(y, b.y, b.y + b.h);
      f = Math.max(0, 1 - Math.hypot(dx, dy) / kind.splash) * 0.8;
    }
    b.hp -= kind.wumm * f;
    if (b.hp <= 0) gone.push(b);
  }
  return gone;
}

// worauf die Kiste liegt: Boden, Kasse oder andere Kisten
function floorUnder(b, blocks) {
  let y = Math.abs(b.x - COUNTER.x) < (b.w + COUNTER.w) / 2 - 0.05 && b.y > COUNTER.h - 0.3 ? COUNTER.h : 0;
  for (const o of blocks) {
    if (o !== b && o.y < b.y && Math.abs(o.x - b.x) < (o.w + b.w) / 2 - 0.05) y = Math.max(y, o.y + o.h);
  }
  return y;
}

// Kisten fallen lassen; gibt true zurück, solange sich noch etwas bewegt
export function settle(blocks, dt) {
  let moving = false;
  for (const b of [...blocks].sort((p, q) => p.y - q.y)) {
    const y = floorUnder(b, blocks);
    if (b.y > y + 1e-4) {
      b.vy = (b.vy || 0) - GRAVITY * dt;
      b.y = Math.max(y, b.y + b.vy * dt);
      moving = true;
    } else {
      b.y = Math.max(b.y, y);
      b.vy = 0;
    }
  }
  return moving;
}

// freier Platz, an den eine Figur hüpfen kann: nicht zu nah am alten, nicht in einer Mauer. Findet sich keiner, bleibt sie stehen.
export function freeSpot(f, by, blocks) {
  const [lo, hi] = !by ? [1, 2] : f.rival.roll ? [8.3, 8.6] : [7.9, 9];
  const margin = f.r + 0.45 + (f.rival?.roll?.[0] || 0);
  for (let k = 0; k < 12; k++) {
    const x = lo + Math.random() * (hi - lo);
    if (Math.abs(x - f.home) < (hi - lo) * 0.35) continue;
    if (!blocks.some(b => !b.belt && Math.abs(b.x - x) < margin)) return x;
  }
  return f.home;
}

// Mauer aus WC-Papier dort, wo die Rolle gelandet ist
export function wallAt(x, y, n, avoid) {
  for (const f of avoid) {
    const free = f.r + 0.4;
    if (Math.abs(x - f.x) < free) x = f.x + (f.x < WORLD_W / 2 ? free : -free);
  }
  // nicht in der Kasse stehen
  const side = x < COUNTER.x ? -1 : 1;
  if (y < COUNTER.h - 0.3) x = side * Math.max(side * (x - COUNTER.x), COUNTER.w / 2 + 0.33) + COUNTER.x;
  return Array.from({ length: n }, (_, k) => ({ kind: 'wc', x, y: y + k * 0.62, w: 0.66, h: 0.6, hp: 12, vy: 0 }));
}

// Flug vorausrechnen, ohne etwas zu verändern. delay = Sekunden bis zum Abwurf, max = so weit vorausschauen.
// Gibt zurück, wo, wann und wie stark es einschlägt.
export function trace(champ, shot, delay = 0, max = 4) {
  const s = { ...shot };
  const { kind } = s;
  const foe = { ...champ.f[1 - s.by] };
  let { blocks } = champ;
  const steps = Math.round(max / STEP);
  for (let k = 1; k <= steps; k++) {
    const t = delay + k * STEP;
    // der Rolli fährt nur, solange die Spielerin oder der Spieler am Zug ist
    if (s.by === 0) foe.x = rollAt(champ, champ.turn === 0 ? k * STEP : 0);
    const hit = advance(s, foe, blocks, beltAt(champ, t));
    if (!hit) continue;
    if (kind.pierce && hit.what === 'block') {
      blocks = blocks.filter(b => b !== hit.block);
      pierced(s);
      continue;
    }
    if (hit.what !== 'gegner' && hit.what !== 'weg' && s.bounced < (kind.bounce || 0)) {
      bounceOff(s, hit);
      continue;
    }
    const gap = Math.max(0, Math.hypot(s.x - foe.x, s.y - foe.y) - foe.r - s.r);
    return { x: s.x, y: s.y, what: hit.what, time: k * STEP, gap, dmg: damageAt(kind, hit, s.x, s.y, foe) };
  }
  return { x: s.x, y: s.y, what: 'weg', time: Infinity, gap: Infinity, dmg: 0 };
}

export const predict = (champ, kind, by, from, angle, power, delay) =>
  trace(champ, newShot(kind, by, from, angle, power), delay);

// Sekunden, bis das Geschoss beim Gegenüber ankommt und gefangen werden kann (Infinity = verfehlt oder noch weit weg)
export function timeToGrab(champ, s) {
  if (s.kind.split && !s.split) return Infinity;
  const e = trace(champ, s, 0, 0.6);
  return e.dmg > 0 && e.gap < 0.7 ? e.time : Infinity;
}
