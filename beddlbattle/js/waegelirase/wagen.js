// Wägelirase: Einkaufswagen mit Figur und den Händen der Person, die schiebt
import { band } from '../kern/zustand.js';
import { myCart } from '../fortschritt/shop.js';
import { profile } from '../fortschritt/profil.js';
import { circle, ellipse, roundRect, linearGradient, drawSignText } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { drawChleber } from '../zeichnen/chleber.js';
import { camera, project, quad } from './kamera.js';
import { MODELS } from './modelle.js';
import { drawAbove, drawBelow } from './wirkung.js';

// Farben von Gitter und Gestell
const STEEL = {
  mesh: 'rgba(105,115,130,.75)',
  wall: 'rgba(182,191,204,.57)',
  rim: '#a9b2c0',
  leg: '#8f99a8',
  floor: 'rgba(95,105,120,.55)',
};

function drawWheel(c, q, r) {
  if (!q) return;
  c.fillStyle = '#262a31';
  ellipse(c, q[0], q[1], q[2] * r * 0.75, q[2] * r);
  c.fill();
  c.fillStyle = '#8a93a3';
  circle(c, q[0], q[1], q[2] * r * 0.32);
}

// Gitter zwischen vier Ecken mit nx × ny Feldern
function drawMesh(c, { lw, steel }, A, B, C, D, nx, ny) {
  c.strokeStyle = steel.mesh;
  c.lineWidth = lw(0.012);
  c.beginPath();
  for (let i = 1; i < nx; i++) {
    const u = i / nx;
    c.moveTo(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u);
    c.lineTo(D[0] + (C[0] - D[0]) * u, D[1] + (C[1] - D[1]) * u);
  }
  for (let i = 1; i < ny; i++) {
    const u = i / ny;
    c.moveTo(A[0] + (D[0] - A[0]) * u, A[1] + (D[1] - A[1]) * u);
    c.lineTo(B[0] + (C[0] - B[0]) * u, B[1] + (C[1] - B[1]) * u);
  }
  c.stroke();
}

function drawCartShadow(c, X, Y, G, Z) {
  const sh = project(X, G, Z);
  const k = 1 / (1 + (Y - G) * 0.7);
  if (sh) {
    c.fillStyle = 'rgba(0,0,0,.24)';
    ellipse(c, sh[0], sh[1], 0.55 * sh[2] * k, 0.15 * sh[2] * k);
    c.fill();
  }
}

// Beim Unfall kippt das Wägeli zur Seite, beim Stolpern wackelt es
function tiltCart(c, st, dead, dt, X, Y, Z) {
  if (dead) {
    const pv = project(X, Y, Z + 0.45);
    c.translate(pv[0], pv[1]);
    c.rotate((X >= 0 ? -1 : 1) * 0.22 * dt);
    c.translate(-pv[0], -pv[1]);
  } else if (st.wob > 0) {
    const pv = project(X, Y, Z);
    c.translate(pv[0], pv[1]);
    c.rotate((Math.sin(st.t * 38) * 0.1 * st.wob) / 0.5);
    c.translate(-pv[0], -pv[1]);
  }
}

// Vorderräder und Gestell
function drawChassis(c, { p, lw, steel }) {
  drawWheel(c, p(-0.33, 0.07, 0.42), 0.065);
  drawWheel(c, p(0.33, 0.07, 0.42), 0.065);
  c.strokeStyle = steel.leg;
  c.lineWidth = lw(0.028);
  c.beginPath();
  for (const [x, z] of [
    [-0.33, 0.42],
    [0.33, 0.42],
    [-0.35, -0.42],
    [0.35, -0.42],
  ]) {
    const a = p(x, 0.08, z);
    const b = p(x * 1.06, 0.44, z);
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
  }
  c.stroke();
  quad(c, [p(-0.34, 0.2, -0.4), p(0.34, 0.2, -0.4), p(0.34, 0.2, 0.4), p(-0.34, 0.2, 0.4)], 'rgba(125,135,150,.5)');
}

// Korb: Vorderwand, Boden, Seiten
function drawBasket(c, cart) {
  const { p, front, steel } = cart;
  quad(c, front, steel.wall);
  drawMesh(c, cart, ...front, 9, 5);
  quad(c, [p(-0.36, 0.44, -0.42), p(0.36, 0.44, -0.42), p(0.36, 0.44, 0.42), p(-0.36, 0.44, 0.42)], steel.floor);
  for (const sx of [-1, 1]) {
    const A = p(sx * 0.44, 1.02, -0.5);
    const B = p(sx * 0.44, 1.02, 0.5);
    const C = p(sx * 0.36, 0.44, 0.42);
    const D = p(sx * 0.36, 0.44, -0.42);
    quad(c, [A, B, C, D], steel.wall);
    drawMesh(c, cart, A, B, C, D, 8, 5);
  }
}

// Figur im Kindersitz (schaut zur Person, die schiebt)
function drawPassenger(c, { st, p, s0, char }) {
  const dk = st.dk || 0;
  const fy = 1.0 - 0.4 * dk;
  const q = p(0, fy, -0.08);
  c.save();
  c.translate(q[0], q[1]);
  c.scale(0.4 * s0, 0.4 * s0 * (1 - 0.12 * dk));
  drawChar(c, char, false, st.look);
  c.restore();
}

// Hinterwand (nah) mit Schild
function drawBackWall(c, cart) {
  const { p, lw, colors, front, back, steel, sign, stick } = cart;
  drawMesh(c, cart, ...back, 9, 5);
  const pl = p(-0.27, 0.76, -0.46);
  const pr = p(0.27, 0.48, -0.46);
  c.fillStyle = linearGradient(c, 0, pl[1], 0, pr[1], [
    [0, colors[0]],
    [1, colors[1]],
  ]);
  roundRect(c, pl[0], pl[1], pr[0] - pl[0], pr[1] - pl[1], (pr[1] - pl[1]) * 0.2);
  c.fill();
  const mx = (pl[0] + pr[0]) / 2;
  const my = (pl[1] + pr[1]) / 2;
  const h = pr[1] - pl[1];
  if (stick) drawChleber(c, stick, mx, my, h * 0.6);
  else drawSignText(c, sign, mx, my, h * 0.42, (pr[0] - pl[0]) * 0.8, '#fff');
  c.strokeStyle = steel.rim;
  c.lineWidth = lw(0.03);
  c.beginPath();
  for (const [A, B] of [
    [back[0], back[1]],
    [front[0], front[1]],
    [back[0], front[0]],
    [back[1], front[1]],
  ]) {
    c.moveTo(A[0], A[1]);
    c.lineTo(B[0], B[1]);
  }
  c.stroke();
}

// Arme der schiebenden Person
function drawArms(c, { Y, p, grab }) {
  for (const sx of [-1, 1]) {
    const h = p(sx * grab, 1.1, -0.66);
    const e = project(camera.camX + sx * 0.8, Y * 0.6 + 0.5, camera.n + 0.5); // Schultern der Person hinter der Kamera
    if (h && e) {
      const dx = e[0] - h[0];
      const dy = e[1] - h[1];
      const L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L;
      const ny = dx / L;
      const w1 = h[2] * 0.085;
      const w2 = e[2] * 0.2;
      c.fillStyle = '#1f2d52';
      c.beginPath();
      c.moveTo(h[0] + nx * w1, h[1] + ny * w1);
      c.lineTo(e[0] + nx * w2, e[1] + ny * w2);
      c.lineTo(e[0] - nx * w2, e[1] - ny * w2);
      c.lineTo(h[0] - nx * w1, h[1] - ny * w1);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.18)';
      c.lineWidth = Math.max(1, w1 * 0.5);
      c.beginPath();
      c.moveTo(h[0] + nx * w1 * 0.4, h[1] + ny * w1 * 0.4);
      c.lineTo(e[0] + nx * w2 * 0.4, e[1] + ny * w2 * 0.4);
      c.stroke();
    }
  }
}

// Griff; bei den schnellen Wägeli ist er ein Heckflügel
function drawHandle(c, { p, lw, colors, mount, grab, wing, tray, steel }) {
  const w = Math.max(0.47, grab + 0.12);
  const g1 = p(-w, 1.1, -0.64);
  const g2 = p(w, 1.1, -0.64);
  const [x, y, z] = mount;
  c.strokeStyle = wing ? wing[0] : steel.rim;
  c.lineWidth = lw(0.03);
  c.beginPath();
  for (const s of [-1, 1]) {
    const a = p(s * (wing ? x : w), 1.1, -0.64);
    const b = p(s * x, y, z);
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
  }
  c.stroke();
  // breiter Sockel unter dem Flügel
  if (tray) quad(c, [p(-w * 0.86, 1.1, -0.6), p(w * 0.86, 1.1, -0.6), p(x * 1.1, y, z), p(-x * 1.1, y, z)], tray);
  if (wing) {
    quad(c, [p(-w, 1.13, -0.54), p(w, 1.13, -0.54), g2, g1], wing[0]);
    // seitliche Platten, ausser bei einem Flügel mit Sockel
    for (const s of tray ? [] : [-1, 1]) {
      quad(c, [p(s * w, 1.17, -0.52), p(s * w, 1.17, -0.68), p(s * w, 1.03, -0.68), p(s * w, 1.03, -0.52)], wing[1]);
      c.strokeStyle = wing[1];
      c.lineWidth = lw(0.035);
      c.stroke();
    }
  }
  c.strokeStyle = wing ? wing[1] : colors[2];
  c.lineWidth = lw(wing ? 0.05 : 0.075);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(g1[0], g1[1]);
  c.lineTo(g2[0], g2[1]);
  c.stroke();
}

// Hände
function drawHands(c, { p, lw, grab }) {
  for (const sx of [-1, 1]) {
    const h = p(sx * grab, 1.1, -0.66);
    c.fillStyle = '#f1c27d';
    ellipse(c, h[0], h[1], h[2] * 0.075, h[2] * 0.06);
    c.fill();
    c.strokeStyle = '#d9a560';
    c.lineWidth = lw(0.012);
    c.beginPath();
    for (let f = -1; f <= 1; f++) {
      c.moveTo(h[0] + f * h[2] * 0.025, h[1] - h[2] * 0.05);
      c.lineTo(h[0] + f * h[2] * 0.025, h[1] + h[2] * 0.01);
    }
    c.stroke();
  }
}

// Figur fliegt beim Unfall heraus
function drawThrownFigure(c, { st, dt, X, Y, Z, char }) {
  const q = project(X, Y + 1 + 2.2 * dt - 1.4 * dt * dt, Z - 0.08 + dt * 2.6);
  if (q) {
    c.save();
    c.translate(q[0], q[1]);
    c.rotate(dt * 5);
    const s = 0.4 * q[2];
    c.scale(s, s);
    drawChar(c, char, true, st.look);
    c.restore();
  }
}

// Eigenes Wägeli, oder in einem Rennen das von jemand anderem: st.other = { item, stick }, st.look = Outfit, st.z = Meter voraus
export function drawCart(c, st) {
  const { other, z: Z = 0 } = st;
  const dead = !!st.dead;
  const dt = dead ? Math.min(1, st.deadT / 0.8) : 0;
  const X = st.x;
  const Y = st.y;
  const G = st.gnd || 0;
  const lift = st.feder > 0 && !dead ? 0.13 : 0;
  const item = other ? other.item : myCart();
  const model = MODELS[item.m] || {};
  const hover = model.hover ? model.hover + 0.03 * Math.sin(st.t * 3) : 0;
  const bob = (st.phase === 'play' && !hover ? Math.sin(st.t * 18) * 0.012 : 0) + lift + hover;
  const p = (dx, dy, dz) => project(X + dx, Y + dy + bob, dz + Z);
  drawCartShadow(c, X, Y, G, Z);
  c.save();
  tiltCart(c, st, dead, dt, X, Y, Z);
  const s0 = p(0, 0, 0)[2];
  const lw = v => Math.max(1, v * s0);
  const char = st.char || band.char;
  // Ecken des Korbs: vorne (weit weg) und hinten (nah), je oben links, oben rechts, unten rechts, unten links
  const front = [p(-0.44, 1.02, 0.5), p(0.44, 1.02, 0.5), p(0.36, 0.44, 0.42), p(-0.36, 0.44, 0.42)];
  const back = [p(-0.44, 1.02, -0.5), p(0.44, 1.02, -0.5), p(0.36, 0.44, -0.42), p(-0.36, 0.44, -0.42)];
  // alles, was die Teile des Wägelis zum Zeichnen brauchen; p: Punkt relativ zum Wägeli, lw: Strichbreite,
  // ground: Punkt am Boden darunter, grab: wie weit aussen die Hände greifen, mount: wo der Griff befestigt ist
  const cart = {
    st,
    p,
    lw,
    s0,
    X,
    Y,
    Z,
    dt,
    bob,
    front,
    back,
    char,
    t: st.t,
    lift,
    floor: G + 0.02,
    ground: project(X, G, Z),
    colors: item.c,
    grab: 0.27,
    mount: [0.44, 1.02, -0.5],
    sign: 'BR',
    stick: other ? other.stick : profile.stick,
    ...model,
    steel: model.steel || STEEL,
  };
  if (!dead) drawBelow(c, cart);
  if (model.far) model.far(c, cart);
  else {
    model.under?.(c, cart);
    drawChassis(c, cart);
    drawBasket(c, cart);
  }
  if (!dead) drawPassenger(c, cart);
  if (model.near) model.near(c, cart);
  else {
    drawBackWall(c, cart);
    // Hinterräder
    drawWheel(c, p(-0.36, 0.08, -0.42), 0.08);
    drawWheel(c, p(0.36, 0.08, -0.42), 0.08);
    model.after?.(c, cart);
  }
  if (!other) drawArms(c, cart);
  drawHandle(c, cart);
  if (!other) drawHands(c, cart);
  c.restore();
  if (dead) drawThrownFigure(c, cart);
  else drawAbove(c, cart);
}
