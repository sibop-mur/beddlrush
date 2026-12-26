// BeddlBattle: Spielfeld von oben für Spiele, in denen sich beide frei bewegen.
// Dazu gehören der Steuerkreis unter dem Finger und die Meldungen, wo man gerade ist.
import { clamp } from '../kern/helfer.js';
import { battle } from '../kern/zustand.js';
import { ctx, W, H, dpr } from '../kern/leinwand.js';
import { circle } from '../zeichnen/formen.js';
import { TOP, drawNote, drawPill, drawPoints, isWide } from './bild.js';
import { drawFinger } from './requisiten.js';
import { clock, isHost, quick, round2 } from './runde.js';

// ---------- Feld ----------

// Das Feld ist auf jedem Handy gleich gross, nur anders vergrössert. k = Pixel pro Einheit
export const FIELD = { w: 390, h: 600 };

// Quer ist wenig Platz: Dann zeigt man nur diesen Teil des Feldes, von oben bis unten
let part = [0, FIELD.h];
let lies = false; // oder man legt das ganze Feld auf die Seite

// Beim Start jedes Spiels
export function openField(from = 0, to = FIELD.h, lie = false) {
  part = [from, to];
  lies = lie;
  resetStick();
}

// Liegt das Feld auf der Seite? Dann ist sein oberer Rand links
export const isLying = () => lies && isWide();

export function fieldView() {
  if (isLying()) {
    const k = Math.min((W - SIDE - 10) / FIELD.h, (H - TOP - 6) / FIELD.w);
    return { k, x: beside(FIELD.h * k), y: TOP + (H - TOP - FIELD.w * k) / 2 };
  }
  const [from, to] = isWide() ? part : [0, FIELD.h];
  const k = Math.min(W / FIELD.w, (H - TOP) / (to - from));
  const w = FIELD.w * k;
  return { k, x: isWide() ? beside(w) : (W - w) / 2, y: TOP + (H - TOP - (to + from) * k) / 2 };
}

// Quer liegt das Feld in der Mitte, aber links bleibt Platz für Punkte und Hinweis
const SIDE = 166;
const beside = w => Math.max((W - w) / 2, Math.min(W - w - 8, SIDE));

// draw zeichnet in Feld-Einheiten
export function inField(draw, c = ctx) {
  const { k, x, y } = fieldView();
  c.save();
  c.translate(x, y);
  if (isLying()) {
    c.translate(0, FIELD.w * k);
    c.rotate(-Math.PI / 2);
  }
  c.scale(k, k);
  draw(c);
  c.restore();
}

export function toField(px, py) {
  const { k, x, y } = fieldView();
  if (isLying()) return [FIELD.w - (py - y) / k, (px - x) / k];
  return [(px - x) / k, (py - y) / k];
}

export function toScreen(fx, fy) {
  const { k, x, y } = fieldView();
  if (isLying()) return [x + fy * k, y + (FIELD.w - fx) * k];
  return [x + fx * k, y + fy * k];
}

// Im Feld etwas zeichnen, das immer aufrecht steht. draw zeichnet um 0/0
export function upright(x, y, draw, c = ctx) {
  c.save();
  c.translate(x, y);
  if (isLying()) c.rotate(Math.PI / 2);
  draw(c);
  c.restore();
}

// Punkte und Hinweis: über dem Feld, quer links daneben. low = Hinweis unten, wenn er oben die eigene Figur verdeckt
export function drawHud(points, goal, hint, low = false) {
  if (!isWide()) {
    drawPoints(points, goal);
    if (hint) drawPill(hint, low ? H - 140 : TOP + 58, { size: Math.min(16, W / 25) });
    return;
  }
  const x = fieldView().x / 2;
  drawPoints(points, goal, TOP + 28, x);
  if (hint) drawNote(hint, x, TOP + 60, 2 * x - 16);
}

// Hintergrund, der stehen bleibt: Wird nur neu gemalt, wenn sich Grösse oder key ändern
export function newBackdrop() {
  let cv = null;
  let last = '';
  return (key, paint) => {
    const now = [W, H, dpr, key].join();
    if (now !== last) {
      last = now;
      cv ||= document.createElement('canvas');
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      const c = cv.getContext('2d');
      c.scale(dpr, dpr);
      paint(c);
    }
    ctx.drawImage(cv, 0, 0, W, H);
  };
}

// Dunkelheit über dem ganzen Bild. holes(c) malt in Feld-Einheiten, wo es hell bleibt: je deckender, desto heller
let night = null;
const SOFT = 0.6; // kleinere Auflösung, das gibt weiche Ränder
export function drawDarkness(dark, holes) {
  night ||= document.createElement('canvas');
  const [w, h] = [Math.ceil(W * SOFT), Math.ceil(H * SOFT)];
  if (night.width !== w || night.height !== h) [night.width, night.height] = [w, h];
  const c = night.getContext('2d');
  c.setTransform(SOFT, 0, 0, SOFT, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, W, H);
  c.fillStyle = `rgba(6,9,28,${dark})`;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'destination-out';
  inField(holes, c);
  ctx.drawImage(night, 0, 0, W, H);
}

// ---------- Steuerkreis: Finger irgendwo aufsetzen und ziehen ----------

const REACH = 42; // Pixel bis Vollgas
const DEAD = 0.18; // so wenig ziehen zählt noch nicht

export const steer = { x: 0, y: 0 }; // Richtung, höchstens 1 lang
let finger = null;
let base = [0, 0];
let tip = [0, 0];
let used = false; // schon einmal gesteuert: Hinweis braucht es nicht mehr
const keys = new Set();

function point(x, y) {
  const len = Math.hypot(x, y);
  const pull = len < DEAD ? 0 : Math.min(1, len) / len;
  steer.x = x * pull;
  steer.y = y * pull;
}

function resetStick() {
  finger = null;
  used = false;
  keys.clear();
  point(0, 0);
}

function press(x, y, id) {
  finger = id;
  base = [x, y];
  tip = [x, y];
  point(0, 0);
}

const ARROWS = {
  ArrowLeft: [-1, 0],
  a: [-1, 0],
  ArrowRight: [1, 0],
  d: [1, 0],
  ArrowUp: [0, -1],
  w: [0, -1],
  ArrowDown: [0, 1],
  s: [0, 1],
};

function pressKey(e, down) {
  if (!ARROWS[e.key]) return;
  e.preventDefault();
  used = true;
  keys[down ? 'add' : 'delete'](e.key);
  const all = [...keys].map(k => ARROWS[k]);
  point(
    clamp(
      all.reduce((n, [x]) => n + x, 0),
      -1,
      1,
    ),
    clamp(
      all.reduce((n, [, y]) => n + y, 0),
      -1,
      1,
    ),
  );
}

// Eingaben für ein Spiel mit Steuerkreis
export const STICK = {
  down(x, y, id) {
    if (finger === null) press(x, y, id);
  },
  move(x, y, id) {
    // wer den Finger schon vor dem Start aufgesetzt hat, soll ihn nicht heben müssen
    if (finger === null) press(x, y, id);
    if (finger !== id) return;
    tip = [x, y];
    const [dx, dy] = [x - base[0], y - base[1]];
    const far = Math.hypot(dx, dy) / REACH;
    // Der Kreis kommt mit, damit man sofort in die andere Richtung ziehen kann
    if (far > 1) base = [x - dx / far, y - dy / far];
    if (far > DEAD) used = true;
    point(dx / REACH, dy / REACH);
  },
  up(id) {
    if (finger !== id) return;
    finger = null;
    point(0, 0);
  },
  key: e => pressKey(e, true),
  keyUp: e => pressKey(e, false),
};

export function drawStick(col = 'rgba(20,33,61,.34)') {
  const on = finger !== null;
  if (!on && used) return;
  // vor dem ersten Ziehen zeigt eine Hand, wie es geht: unten in der Mitte, quer rechts neben dem Feld
  const a = battle.t * 2.2;
  const [x, y] = on ? base : [isWide() ? W - fieldView().x / 2 : W / 2, H - 74];
  const [kx, ky] = on ? [steer.x, steer.y] : [Math.cos(a) * 0.7, Math.sin(a) * 0.7];
  ctx.fillStyle = col;
  circle(ctx, x, y, REACH);
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, REACH, 0, 7);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  circle(ctx, x + kx * 25, y + ky * 25, 17);
  if (!on) drawFinger(ctx, x + kx * 25 + 3, y + ky * 25 + 4, 32);
}
export const touching = () => (finger === null ? null : tip);

// Wohin man im Feld steuert, auch wenn es auf der Seite liegt
export const fieldSteer = () => (isLying() ? { x: -steer.y, y: steer.x } : steer);

// ---------- Wo sind wir? ----------

// Wohin jemand steuert, sagt am meisten: Ändert sich das, geht die Meldung sofort weg, sonst reicht es ab und zu
const EVERY = 0.16; // s zwischen zwei Meldungen
const SOONEST = 0.07;

let link = null;

export function resetLink() {
  link = { t: EVERY, lag: 0.06, first: true, seen: 0, at: 0, sx: 0, sy: 0 };
}

// So alt ist eine Meldung, wenn sie ankommt (s)
export const lag = () => link.lag;
// So viel später beginnt der Gastgeber eine Runde: Sein «Los!» braucht so lange zum anderen, so starten beide im selben Moment
export const headStart = () => (isHost() ? lag() : 0);
// So lange hat man nichts mehr gehört (s)
export const silence = () => clock() - link.at;

// o = Zahlen über mich. Geht verloren, was unterwegs hängen bleibt: Die nächste Meldung kommt gleich.
// now = es ist gerade etwas passiert, das der andere sofort sehen soll
export function tell(o, dt, now = false) {
  link.t += dt;
  const turned = now || Math.hypot(steer.x - link.sx, steer.y - link.sy) > 0.3;
  if (link.t < (turned ? SOONEST : EVERY)) return;
  Object.assign(link, { t: 0, sx: steer.x, sy: steer.y });
  // dazu die eigene Uhr und die des anderen, so weit man sie kennt: Daraus ergibt sich, wie lange Meldungen brauchen
  quick({ o: o.map(round2), z: [round2(clock()), link.seen && round2(link.seen + clock() - link.at)] });
}

// false = überholt von einer neueren Meldung
export function hear([theirs, mine]) {
  if (!(theirs > link.seen)) return false;
  link.seen = +theirs;
  link.at = clock();
  if (mine > 0) {
    const way = clamp((link.at - mine) / 2, 0.01, 0.35);
    link.lag += (way - link.lag) * (link.first ? 1 : 0.15);
    link.first = false;
  }
  return true;
}
