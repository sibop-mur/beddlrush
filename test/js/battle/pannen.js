// BeddlBattle, Wägelirase: Pannen beim Lenken. Nach einem Unfall klemmt ein Rad, Seifenboden und Grosseinkauf schickt
// das Gegenüber. Es gibt nie zwei auf einmal, und keine hält einen auf: Sie machen es nur schwerer, keinen Fehler zu machen.
import { REDUCED_MOTION, buzz } from '../kern/dom.js';
import { clamp } from '../kern/helfer.js';
import { battle, run } from '../kern/zustand.js';
import { ctx, W, H } from '../kern/leinwand.js';
import { burst, shakeBy, showBanner } from '../kern/effekte.js';
import { beep } from '../ton/ton.js';
import { circle, ellipse, poly, roundRect, textWidth } from '../zeichnen/formen.js';
import { LANE_W } from '../waegelirase/regeln.js';
import { project } from '../waegelirase/kamera.js';
import { runText } from '../waegelirase/spiel.js';
import { RED, drawPill, isWide, newsY } from './bild.js';
import { drawStar } from './requisiten.js';

const TIME = { rad: 4.2, seife: 5, einkauf: 5.5 }; // s
const PULL = 1.05; // s, dann hat einen das klemmende Rad eine Spur weiter gezogen
const LEAN = 0.27; // so weit zieht es vorher schon, in Spuren
const SLIP = 0.32; // s nach dem Spurwechsel rutscht man auf Seife noch eine Spur weiter
export const KINDS = ['rad', 'seife', 'einkauf'];

let now = null; // { k, left, dir, pull, slide }
let queue = []; // kommt danach
let squeak = 0;

export function resetTrouble() {
  now = null;
  queue = [];
}

// Welche Panne läuft gerade? Fürs andere Handy: 0 = keine
export const troubleNr = () => (now ? KINDS.indexOf(now.k) + 1 : 0);

// steht in dieser Spur bis so viele Meter weiter vorn etwas im Weg?
const isFree = (l, ahead) =>
  !run.obs.some(
    o => !o.gone && !o.wide && (o.l === l || o.tl === l) && o.z < run.dist + ahead && o.z + o.len > run.dist - 1,
  );

// vom Gegenüber geschickt: kommt sofort, oder sobald die letzte Panne vorbei ist
export function takeTrouble(k) {
  queue.push(k);
}

// nach einem Unfall
export function breakWheel() {
  end();
  now = { k: 'rad', left: TIME.rad, dir: 1 - run.lane || (Math.random() < 0.5 ? 1 : -1), pull: 0 };
  showBanner('Dein Rad klemmt!');
  beep(420, 0.3, 'sawtooth', 0.05, 180);
}

function begin(k) {
  now = { k, left: TIME[k], slide: null };
  showBanner(`${k === 'seife' ? 'Seifenboden' : 'Grosseinkauf'} von ${battle.foe.n}!`);
  buzz(60);
  if (k === 'seife') {
    run.soap = { s: run.dist + 1.5, e: run.dist + 1.5 + run.v * TIME.seife };
    beep(700, 0.3, 'sine', 0.08, 1500);
  } else {
    run.heavy = TIME.einkauf;
    beep(120, 0.25, 'square', 0.08, 60);
    shakeBy(0.25);
  }
}

function end() {
  if (now?.k === 'einkauf') splashAt(run.x, 1.4, ['#a9defa', '#7cc4ee', '#1f6fd1'], 18);
  now = null;
  run.drift = run.heavy = 0;
  run.soap = null;
}

// Teilchen beim Wägeli, x und y in Metern
function splashAt(x, y, cols, n) {
  const p = project(x, run.y + y, 0.2);
  if (p) burst(p[0], p[1], cols, n);
}

// Es geht nicht weiter: am Regal entlangschrammen
function scrape(dir) {
  splashAt(run.x + dir * 0.6, 0.35, ['#ffd23f', '#ff8c1a', '#ffffff'], 5);
  beep(190, 0.07, 'square', 0.04, 120);
}

export function updateTrouble(dt) {
  if (run.phase !== 'play') {
    // ein Unfall beendet, was der andere geschickt hat
    if (now && run.phase === 'dead') end();
    return;
  }
  if (!now) {
    if (queue.length) begin(queue.shift());
    return;
  }
  now.left -= dt;
  if (now.k === 'rad') pullAside(dt);
  else if (now.k === 'seife') slip(dt);
  if (now.left <= 0) end();
}

// Das klemmende Rad zieht zur Seite. In eine Spur, in der gleich etwas kommt, zieht es nicht
function pullAside(dt) {
  const { dir } = now;
  const nl = run.lane + dir;
  const edge = nl < 0 || nl > 2;
  now.pull = Math.min(1, now.pull + dt / PULL);
  if (edge && now.pull >= 0.7) {
    now.pull = 0.35;
    scrape(dir);
  } else if (now.pull >= 1 && isFree(nl, run.v * 0.8)) {
    run.lane = nl;
    now.pull = 0;
  }
  run.drift = dir * LANE_W * LEAN * now.pull;
  run.wob = Math.max(run.wob, 0.16);
  squeak -= dt;
  if (squeak > 0) return;
  squeak = 0.3;
  beep(1500 + Math.random() * 500, 0.07, 'triangle', 0.025, 1100);
}

// Auf Seife rutscht man nach jedem Spurwechsel weiter
function slip(dt) {
  const { slide } = now;
  if (!slide || (slide.t -= dt) > 0) return;
  now.slide = null;
  const nl = run.lane + slide.dir;
  run.wob = 0.45;
  if (nl < 0 || nl > 2 || !isFree(nl, run.v * 0.3)) {
    scrape(slide.dir);
    return;
  }
  run.lane = nl;
  splashAt(run.x, 0.1, ['#ffffff', '#d9f2ff', '#bfe6ff'], 14);
  beep(500, 0.3, 'sine', 0.07, 1300);
}

// Wischen während einer Panne. go = normal lenken
export function steerTrouble(d, go) {
  const dir = { l: -1, r: 1 }[d];
  const before = run.lane;
  if (dir && now?.slide?.dir === -dir) {
    // rechtzeitig gegengelenkt: Man bleibt in dieser Spur
    now.slide = null;
    runText('Gut gelenkt!', '#1f9d55');
    beep(660, 0.08, 'triangle', 0.06, 880);
    return;
  }
  go(d);
  if (!dir || !now) return;
  if (now.k === 'rad') now.pull = 0;
  else if (now.k === 'seife' && run.lane !== before && run.dist > run.soap.s) now.slide = { dir, t: SLIP };
}

// ---------- Zeichnen ----------

const TEXT = {
  rad: () => `Zieht nach ${now.dir < 0 ? 'links' : 'rechts'}: Lenk dagegen!`,
  seife: () => 'Du rutschst eine Spur zu weit',
  einkauf: () => 'Lenkt schwer, springt kaum',
};

// Das Rad macht, was es will
function drawWheel(x, y, s) {
  const { dir } = now;
  const jump = REDUCED_MOTION ? 0 : Math.abs(Math.sin(run.t * 17)) * 0.06;
  const [wx, wy] = [x + dir * s * 0.8, y - s * (0.36 + jump)];
  const turn = dir * (0.5 + (REDUCED_MOTION ? 0 : 0.18 * Math.sin(run.t * 23)));
  ctx.strokeStyle = 'rgba(255,255,255,.95)';
  ctx.lineWidth = Math.max(2, s * 0.028);
  ctx.lineCap = 'round';
  for (const [r, a] of [
    [0.3, 0.9],
    [0.41, 0.65],
  ]) {
    const mid = dir > 0 ? 0 : Math.PI;
    ctx.beginPath();
    ctx.arc(wx, wy, r * s, mid - a, mid + a);
    ctx.stroke();
  }
  ctx.fillStyle = '#22252c';
  ellipse(ctx, wx, wy, s * 0.12, s * 0.2, turn);
  ctx.fill();
  ctx.fillStyle = '#aab3c2';
  ellipse(ctx, wx, wy, s * 0.05, s * 0.09, turn);
  ctx.fill();
  for (const k of [0, 1, 2]) {
    const u = (run.t * 1.7 + k / 3) % 1;
    const r = s * 0.085 * (1 - u);
    drawStar(
      ctx,
      wx - dir * s * (0.1 + 0.35 * u),
      wy - s * (0.15 + 0.4 * u) + k * s * 0.14,
      r,
      5,
      '#ffd23f',
      0.45,
      run.t * 5 + k,
    );
  }
  // Pfeil über dem Wägeli, auf einem quer gehaltenen Handy kleiner und daneben
  const wide = isWide();
  const long = s * (0.24 + 0.16 * now.pull) * (wide ? 0.7 : 1);
  const [ax, ay] = wide ? [x + dir * s * 1.6, H * 0.6] : [x + dir * s * 0.25, y - s * 2];
  drawArrow(clamp(ax, long + 8, W - long - 8), ay, long, dir);
}

function drawArrow(x, y, s, dir) {
  const at = [
    [-1, -0.32],
    [0.1, -0.32],
    [0.1, -0.75],
    [1, 0],
    [0.1, 0.75],
    [0.1, 0.32],
    [-1, 0.32],
  ];
  poly(
    ctx,
    at.map(([px, py]) => [x + dir * s * px, y + s * py]),
  );
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawBubble(x, y, r) {
  ctx.fillStyle = 'rgba(190,235,255,.35)';
  circle(ctx, x, y, r);
  ctx.strokeStyle = 'rgba(255,255,255,.95)';
  ctx.lineWidth = Math.max(1.2, r * 0.13);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  circle(ctx, x - r * 0.35, y - r * 0.38, r * 0.2);
}

// Schaum unter den Rädern, dazu steigen Blasen auf
function drawFoam(x, y, s) {
  const foam = [
    [-0.62, 0.02, 0.17],
    [-0.42, 0.12, 0.13],
    [0.55, 0.04, 0.17],
    [0.34, 0.13, 0.12],
    [-0.82, 0.12, 0.1],
    [0.78, 0.13, 0.09],
  ];
  foam.forEach(([dx, dy, r], k) => {
    const grow = 1 + (REDUCED_MOTION ? 0 : 0.12 * Math.sin(run.t * 9 + k * 2));
    ctx.fillStyle = 'rgba(255,255,255,.93)';
    circle(ctx, x + dx * s, y + dy * s, r * s * grow);
    circle(ctx, x + (dx + r * 0.8) * s, y + (dy + r * 0.3) * s, r * s * 0.7 * grow);
    circle(ctx, x + (dx - r * 0.8) * s, y + (dy + r * 0.35) * s, r * s * 0.62 * grow);
  });
  for (let k = 0; k < 6; k++) {
    const u = REDUCED_MOTION ? 0.5 : (run.t * 0.55 + k * 0.17) % 1;
    const side = k % 2 ? 1 : -1;
    const dx = side * (0.72 + 0.1 * (k % 3) + 0.05 * Math.sin(run.t * 3 + k));
    ctx.globalAlpha = Math.min(1, (1 - u) * 3);
    drawBubble(x + dx * s, y - u * 1.9 * s, s * (0.05 + 0.02 * (k % 3)));
  }
  ctx.globalAlpha = 1;
}

// Sechserpack Wasser, Mitte unten bei (x, y)
function drawPack(x, y, s, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  for (const [dx, dy, col] of [
    [-0.24, -0.1, '#7cc4ee'],
    [0, -0.1, '#7cc4ee'],
    [0.24, -0.1, '#7cc4ee'],
    [-0.27, 0, '#a9defa'],
    [0, 0, '#a9defa'],
    [0.27, 0, '#a9defa'],
  ]) {
    ctx.fillStyle = col;
    roundRect(ctx, dx - 0.13, dy - 0.62, 0.26, 0.62, 0.08);
    ctx.fill();
    ctx.fillRect(dx - 0.045, dy - 0.69, 0.09, 0.09);
    ctx.fillStyle = '#1f6fd1';
    roundRect(ctx, dx - 0.055, dy - 0.78, 0.11, 0.1, 0.03);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-0.4, -0.42, 0.8, 0.2);
  ctx.fillStyle = '#1f6fd1';
  ctx.fillRect(-0.4, -0.36, 0.8, 0.08);
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  roundRect(ctx, -0.43, -0.64, 0.86, 0.66, 0.07);
  ctx.fill();
  ctx.strokeStyle = '#2d6ea3';
  ctx.lineWidth = 0.035;
  ctx.stroke();
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.arc(0, -0.7, 0.2, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.restore();
}

// Der ganze Korb voll Wasser, rund um die Figur gestapelt
function drawLoad(x, y, s) {
  const age = TIME.einkauf - now.left;
  const q = s * 0.62;
  const down = 0.22 * run.dk;
  const sway = REDUCED_MOTION ? 0 : Math.sin(run.t * 11) * 0.03;
  const packs = [
    [-0.47, 0.72, -0.05],
    [0.47, 0.72, 0.05],
    [-0.45, 1.13, -0.13],
    [0.46, 1.13, 0.1],
    [0.01, 1.53, 0.06],
  ];
  // quer gehalten ist über dem Wägeli kein Platz für den ganzen Turm
  packs.slice(0, isWide() ? 2 : 5).forEach(([dx, dy, a], k) => {
    // sie plumpsen nacheinander in den Korb
    const fall = clamp((age - k * 0.07) / 0.18, 0, 1);
    if (!fall) return;
    ctx.save();
    if (k < 4) {
      // was unter dem Rand liegt, sieht man nicht
      ctx.beginPath();
      ctx.rect(0, 0, W, y - s * 0.62);
      ctx.clip();
    }
    drawPack(x + s * dx, y - s * (dy - down + (1 - fall) * 1.2), q, a + sway * (1 + k * 0.3));
    ctx.restore();
  });
}

const PAINT = { rad: drawWheel, seife: drawFoam, einkauf: drawLoad };

export function drawTrouble() {
  if (!now || run.phase !== 'play') return;
  const at = project(run.x, run.y, 0);
  if (at) PAINT[now.k](...at);
  // Was ist los, und wie lange noch?
  const txt = TEXT[now.k]();
  const y = isWide() ? H - 32 : newsY(0.22) + 38;
  const size = Math.min(16, (W - 60) / textWidth(txt, 1));
  drawPill(txt, y, { size });
  const w = textWidth(txt, size) * 0.9;
  ctx.fillStyle = 'rgba(255,255,255,.3)';
  roundRect(ctx, W / 2 - w / 2, y + size + 4, w, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  roundRect(ctx, W / 2 - w / 2, y + size + 4, Math.max(5, w * clamp(now.left / TIME[now.k], 0, 1)), 5, 2.5);
  ctx.fill();
}

// kleines Zeichen neben dem Namen des Gegenübers
export function drawTroubleIcon(c, nr, x, y, r) {
  c.fillStyle = '#ffffff';
  circle(c, x, y, r);
  if (nr === 1) {
    c.fillStyle = '#22252c';
    ellipse(c, x, y, r * 0.48, r * 0.72, 0.5);
    c.fill();
    c.fillStyle = '#aab3c2';
    ellipse(c, x, y, r * 0.2, r * 0.32, 0.5);
    c.fill();
  } else if (nr === 2) {
    c.fillStyle = '#7ccdf5';
    circle(c, x - r * 0.22, y + r * 0.15, r * 0.46);
    circle(c, x + r * 0.38, y - r * 0.3, r * 0.3);
  } else {
    c.fillStyle = '#58b4ea';
    roundRect(c, x - r * 0.32, y - r * 0.35, r * 0.64, r * 1.05, r * 0.2);
    c.fill();
    c.fillStyle = '#1f6fd1';
    c.fillRect(x - r * 0.16, y - r * 0.72, r * 0.32, r * 0.3);
  }
}
