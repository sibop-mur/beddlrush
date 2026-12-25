// BeddlBattle: Wägeli von oben, mit Schwung und Zusammenstössen. Für Putschauto, Kasse offen! und Putzete.
// Jedes Handy rechnet das eigene Wägeli genau und das andere so weit voraus, wie die Meldungen brauchen.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx } from '../kern/leinwand.js';
import { shakeBy } from '../kern/effekte.js';
import { audio, beep, noiseHit } from '../ton/ton.js';
import { ellipse, drawTextOn } from '../zeichnen/formen.js';
import { hear, lag, steer, tell } from './arena.js';
import { GREEN, NAVY, drawRider } from './bild.js';
import { drawBang, drawSpeedLines } from './requisiten.js';
import { round2, send } from './runde.js';

export const R = 23; // halbe Breite eines Wägelis
const KICK = 1.18; // so viel vom Schwung geht beim Putsch auf den anderen über
const STUN = 0.42; // s, so lange lenkt man nach einem Putsch kaum
const STEP = 0.012; // s, in so kleinen Schritten: Sonst fährt bei einem Ruckler jemand durch den anderen hindurch

// ---------- Ein Wägeli ----------

export const newCart = (x, y, dir) => ({
  x,
  y,
  vx: 0,
  vy: 0,
  ix: 0, // dorthin wird gerade gelenkt
  iy: 0,
  dir, // 1 = schaut nach rechts
  roll: 0,
  stun: 0,
  ex: 0, // Abstand zwischen gezeichnetem und gerechnetem Ort, geht schnell gegen null
  ey: 0,
});

// push = Einheiten pro s², drag = wie stark es bremst
export function drive(c, dt, push, drag) {
  c.stun = Math.max(0, c.stun - dt);
  const pull = push * (c.stun > 0 ? 0.25 : 1);
  const slow = Math.exp(-drag * dt);
  c.vx = (c.vx + c.ix * pull * dt) * slow;
  c.vy = (c.vy + c.iy * pull * dt) * slow;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  c.roll += (Math.hypot(c.vx, c.vy) * dt) / 4;
  if (Math.abs(c.ix) > 0.25) c.dir = Math.sign(c.ix);
}

// Der gezeichnete Ort holt den gerechneten ein
export function smooth(c, dt) {
  c.ex *= Math.exp(-11 * dt);
  c.ey *= Math.exp(-11 * dt);
}

// Meldung vom anderen Handy: Dort war es vor kurzem. Mit derselben Rechnung geht es bis jetzt weiter
export function follow(c, [x, y, vx, vy, ix, iy], step) {
  const [ox, oy] = [c.x + c.ex, c.y + c.ey];
  Object.assign(c, { x, y, vx, vy, ix, iy });
  for (let t = lag() * battle.speed; t > 0; t -= 0.02) step(c, Math.min(t, 0.02));
  c.ex = clamp(ox - c.x, -60, 60);
  c.ey = clamp(oy - c.y, -60, 60);
}

// ---------- Zusammenstoss ----------

// Zwei gleich schwere Wägeli tauschen beim Putsch ihren Schwung, dazu gibt es etwas obendrauf.
// Zurück kommt, wie schnell sie aufeinander zu fuhren
export function bump(a, b, r = R) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const d = Math.hypot(dx, dy) || 1;
  if (d >= 2 * r) return 0;
  const [nx, ny] = [dx / d, dy / d];
  const over = (2 * r - d) / 2;
  a.x -= nx * over;
  a.y -= ny * over;
  b.x += nx * over;
  b.y += ny * over;
  const va = a.vx * nx + a.vy * ny;
  const vb = b.vx * nx + b.vy * ny;
  if (va - vb <= 0) return 0;
  const toA = Math.min(vb, 0) * KICK - 45;
  const toB = Math.max(va, 0) * KICK + 45;
  a.vx += (toA - va) * nx;
  a.vy += (toA - va) * ny;
  b.vx += (toB - vb) * nx;
  b.vy += (toB - vb) * ny;
  return va - vb;
}

export const dazed = power => STUN * clamp(power / 260, 0.2, 1);

export const newBang = () => ({ t: 9, x: 0, y: 0, r: 0, loud: false });

// Knall mit Ton in der Mitte zwischen den beiden
export function crash(bang, a, b, power) {
  const strong = clamp(power / 330, 0.25, 1);
  Object.assign(bang, { t: 0, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: 26 + 40 * strong, loud: strong > 0.55 });
  shakeBy(0.4 * strong);
  buzz(20 + 60 * strong);
  beep(170 - 50 * strong, 0.16 + 0.1 * strong, 'square', 0.05 + 0.04 * strong, 60);
  if (audio) noiseHit(audio.currentTime + 0.005, 1400, 0.08, 0.1 * strong, 'bandpass');
}

export const banging = bang => bang.t < 0.45;

export function drawCrash(bang) {
  if (!banging(bang)) return;
  drawBang(ctx, bang.x, bang.y - 24, bang.r, bang.t / 0.45);
  if (!bang.loud) return;
  ctx.save();
  ctx.translate(bang.x, bang.y - 84);
  ctx.rotate(-0.1);
  drawTextOn(ctx, 'Putsch!', 0, 0, 34, '#ffffff', NAVY);
  ctx.restore();
}

// ---------- Hindernisse ----------

// Prallt an festen Kästen [x, y, Breite, Höhe] und an den Wänden [x0, y0, x1, y1] leicht ab
function bounce(c, boxes, [x0, y0, x1, y1], r) {
  for (const [x, y, w, h] of boxes) {
    const near = [clamp(c.x, x, x + w), clamp(c.y, y, y + h)];
    let [dx, dy] = [c.x - near[0], c.y - near[1]];
    let d = Math.hypot(dx, dy);
    if (d >= r) continue;
    if (d < 0.01) {
      // mitten drin: auf dem kürzesten Weg hinaus
      const ways = [
        [x - c.x, -1, 0],
        [c.x - x - w, 1, 0],
        [y - c.y, 0, -1],
        [c.y - y - h, 0, 1],
      ].sort((a, b) => b[0] - a[0]);
      [d, dx, dy] = ways[0];
      near[0] -= d * dx;
      near[1] -= d * dy;
      d = 1;
    }
    const [nx, ny] = [dx / d, dy / d];
    c.x = near[0] + nx * r;
    c.y = near[1] + ny * r;
    const v = c.vx * nx + c.vy * ny;
    if (v < 0) {
      c.vx -= 1.35 * v * nx;
      c.vy -= 1.35 * v * ny;
    }
  }
  if (c.x < x0 || c.x > x1) c.vx *= -0.35;
  if (c.y < y0 || c.y > y1) c.vy *= -0.35;
  c.x = clamp(c.x, x0, x1);
  c.y = clamp(c.y, y0, y1);
}

// ---------- Zwei Wägeli im gleichen Raum ----------

// spots: Startplätze [x, y, Richtung] für mich und das Gegenüber. onBump(power) nach jedem Putsch
export function newPair(spots, { push, drag, boxes, room, onBump }) {
  const carts = spots.map(p => newCart(...p));
  const [me, foe] = carts;
  const bang = newBang();
  const step = (c, dt) => {
    drive(c, dt, push, drag);
    bounce(c, boxes, room, R);
  };

  function meet(power) {
    crash(bang, me, foe, power);
    me.stun = foe.stun = dazed(power);
    onBump?.(power);
  }

  return {
    carts,
    bang,
    // free = false: niemand kann lenken
    update(dt, free) {
      bang.t += dt;
      for (const c of carts) smooth(c, dt);
      me.ix = free ? steer.x : 0;
      me.iy = free ? steer.y : 0;
      if (!free) foe.ix = foe.iy = 0;
      const steps = Math.ceil(dt / STEP);
      for (let k = 0; k < steps; k++) {
        for (const c of carts) step(c, dt / steps);
        const power = bump(me, foe);
        if (!power || bang.t <= 0.2) continue;
        meet(power);
        // hat das andere Handy den Putsch nicht gesehen, übernimmt es diesen Schwung
        send({ b: [round2(foe.vx), round2(foe.vy), Math.round(power)] });
      }
      if (free) tell([me.x, me.y, me.vx, me.vy, me.ix, me.iy], dt);
    },
    receive({ o, z, b }) {
      if (b) {
        if (bang.t < 0.35) return;
        [me.vx, me.vy] = [+b[0] || 0, +b[1] || 0];
        meet(+b[2] || 0);
      } else if (o && hear(z)) follow(foe, o.map(Number), step);
    },
  };
}

// ---------- Zeichnen ----------

// Wägeli von i samt Figur, unter dem eigenen leuchtet ein Ring
export function drawCartAt(i, c, size = 25, { sad = false } = {}) {
  const [x, y] = [c.x + c.ex, c.y + c.ey];
  if (!i) {
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 3;
    ellipse(ctx, x, y + 2, 36, 13);
    ctx.stroke();
  }
  const fast = Math.hypot(c.vx, c.vy);
  if (fast > 190) {
    const a = Math.atan2(c.vy, c.vx);
    drawSpeedLines(ctx, x - Math.cos(a) * 32, y - 18 - Math.sin(a) * 20, fast * 0.09, 3, '#ffffff', 13, a);
  }
  const tilt = c.stun > 0 && !REDUCED_MOTION ? Math.sin(c.stun * 34) * 0.16 : 0;
  const lean = clamp(-c.vx * c.dir * 0.0012, -0.3, 0.3);
  drawRider(i, x, y, size, { dir: c.dir, turn: c.roll * 0.35, sad: sad || c.stun > 0.12, tilt, lean });
}
