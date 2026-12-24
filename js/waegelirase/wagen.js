// Wägelirase: Einkaufswagen mit Figur und den Händen der Person, die schiebt
import { mod } from '../kern/helfer.js';
import { band } from '../kern/zustand.js';
import { cartColors } from '../fortschritt/shop.js';
import { profile } from '../fortschritt/profil.js';
import { circle, ellipse, poly, roundRect, linearGradient, drawSignText, shieldRing } from '../zeichnen/formen.js';
import { drawChar } from '../zeichnen/figuren.js';
import { drawChleber } from '../zeichnen/chleber.js';
import { camera, project, quad } from './kamera.js';

function drawWheel(c, q, r) {
  if (!q) return;
  c.fillStyle = '#262a31';
  ellipse(c, q[0], q[1], q[2] * r * 0.75, q[2] * r);
  c.fill();
  c.fillStyle = '#8a93a3';
  circle(c, q[0], q[1], q[2] * r * 0.32);
}

// Gitter zwischen vier Ecken mit nx × ny Feldern
function drawMesh(c, lw, A, B, C, D, nx, ny) {
  c.strokeStyle = 'rgba(105,115,130,.75)';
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

function drawCartShadow(c, X, Y, G) {
  const sh = project(X, G, 0);
  const k = 1 / (1 + (Y - G) * 0.7);
  if (sh) {
    c.fillStyle = 'rgba(0,0,0,.24)';
    ellipse(c, sh[0], sh[1], 0.55 * sh[2] * k, 0.15 * sh[2] * k);
    c.fill();
  }
}

// Beim Unfall kippt das Wägeli zur Seite, beim Stolpern wackelt es
function tiltCart(c, st, dead, dt, X, Y) {
  if (dead) {
    const pv = project(X, Y, 0.45);
    c.translate(pv[0], pv[1]);
    c.rotate((X >= 0 ? -1 : 1) * 0.22 * dt);
    c.translate(-pv[0], -pv[1]);
  } else if (st.wob > 0) {
    const pv = project(X, Y, 0);
    c.translate(pv[0], pv[1]);
    c.rotate((Math.sin(st.t * 38) * 0.1 * st.wob) / 0.5);
    c.translate(-pv[0], -pv[1]);
  }
}

// Sprungfedern unter den Rädern
function drawSprings(c, { X, Y, bob, lw }) {
  c.strokeStyle = '#2f9fe0';
  c.lineWidth = lw(0.022);
  for (const [x, z] of [
    [-0.33, 0.42],
    [0.33, 0.42],
    [-0.36, -0.42],
    [0.36, -0.42],
  ]) {
    const a = project(X + x, Y, z);
    const b = project(X + x, Y + bob - 0.02, z);
    if (!a || !b) continue;
    const w = a[2] * 0.05;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    for (let i = 1; i <= 6; i++) {
      const u = i / 7;
      c.lineTo(a[0] + (i % 2 ? w : -w), a[1] + (b[1] - a[1]) * u);
    }
    c.lineTo(b[0], b[1]);
    c.stroke();
  }
}

// Vorderräder und Gestell
function drawChassis(c, { p, lw }) {
  drawWheel(c, p(-0.33, 0.07, 0.42), 0.065);
  drawWheel(c, p(0.33, 0.07, 0.42), 0.065);
  c.strokeStyle = '#8f99a8';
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
function drawBasket(c, { p, lw, front }) {
  quad(c, front, 'rgba(190,198,211,.6)');
  drawMesh(c, lw, ...front, 9, 5);
  quad(
    c,
    [p(-0.36, 0.44, -0.42), p(0.36, 0.44, -0.42), p(0.36, 0.44, 0.42), p(-0.36, 0.44, 0.42)],
    'rgba(95,105,120,.55)',
  );
  for (const sx of [-1, 1]) {
    const A = p(sx * 0.44, 1.02, -0.5);
    const B = p(sx * 0.44, 1.02, 0.5);
    const C = p(sx * 0.36, 0.44, 0.42);
    const D = p(sx * 0.36, 0.44, -0.42);
    quad(c, [A, B, C, D], 'rgba(178,187,201,.55)');
    drawMesh(c, lw, A, B, C, D, 8, 5);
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
  drawChar(c, char, false);
  c.restore();
}

// Hinterwand (nah) mit Schild
function drawBackWall(c, { p, lw, colors, front, back }) {
  drawMesh(c, lw, ...back, 9, 5);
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
  if (profile.stick) drawChleber(c, profile.stick, mx, my, h * 0.6);
  else drawSignText(c, 'BR', mx, my, h * 0.42, (pr[0] - pl[0]) * 0.8, '#fff');
  c.strokeStyle = '#a9b2c0';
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
function drawArms(c, { Y, p }) {
  for (const sx of [-1, 1]) {
    const h = p(sx * 0.27, 1.1, -0.66);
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

// Griff
function drawHandle(c, { p, lw, colors, back }) {
  const g1 = p(-0.47, 1.1, -0.64);
  const g2 = p(0.47, 1.1, -0.64);
  c.strokeStyle = '#9aa3b2';
  c.lineWidth = lw(0.03);
  c.beginPath();
  c.moveTo(g1[0], g1[1]);
  c.lineTo(back[0][0], back[0][1]);
  c.moveTo(g2[0], g2[1]);
  c.lineTo(back[1][0], back[1][1]);
  c.stroke();
  c.strokeStyle = colors[2];
  c.lineWidth = lw(0.075);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(g1[0], g1[1]);
  c.lineTo(g2[0], g2[1]);
  c.stroke();
}

// Hände
function drawHands(c, { p, lw }) {
  for (const sx of [-1, 1]) {
    const h = p(sx * 0.27, 1.1, -0.66);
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
function drawThrownFigure(c, { dt, X, Y, char }) {
  const q = project(X, Y + 1 + 2.2 * dt - 1.4 * dt * dt, -0.08 + dt * 2.6);
  if (q) {
    c.save();
    c.translate(q[0], q[1]);
    c.rotate(dt * 5);
    const s = 0.4 * q[2];
    c.scale(s, s);
    drawChar(c, char, true);
    c.restore();
  }
}

// Raketen links und rechts am Korb
function drawRockets(c, { st, p }) {
  for (const sx of [-1, 1]) {
    const tp = p(sx * 0.55, 1.05, -0.25);
    const bt = p(sx * 0.55, 0.38, -0.25);
    if (!tp || !bt) continue;
    const w = bt[2] * 0.085;
    const fl = bt[2] * (0.32 + 0.12 * Math.sin(st.t * 47 + sx * 2));
    c.fillStyle = 'rgba(255,140,26,.85)';
    c.beginPath();
    c.moveTo(bt[0] - w * 0.9, bt[1]);
    c.quadraticCurveTo(bt[0], bt[1] + fl * 1.25, bt[0] + w * 0.9, bt[1]);
    c.fill();
    c.fillStyle = 'rgba(255,226,90,.95)';
    c.beginPath();
    c.moveTo(bt[0] - w * 0.5, bt[1]);
    c.quadraticCurveTo(bt[0], bt[1] + fl * 0.7, bt[0] + w * 0.5, bt[1]);
    c.fill();
    c.fillStyle = '#c81d2b';
    poly(c, [
      [bt[0] - w, bt[1] - w * 0.2],
      [bt[0] - w * 1.8, bt[1] + w * 0.3],
      [bt[0] - w, bt[1] - w * 1.4],
    ]);
    c.fill();
    poly(c, [
      [bt[0] + w, bt[1] - w * 0.2],
      [bt[0] + w * 1.8, bt[1] + w * 0.3],
      [bt[0] + w, bt[1] - w * 1.4],
    ]);
    c.fill();
    c.fillStyle = linearGradient(c, bt[0] - w, 0, bt[0] + w, 0, [
      [0, '#cfd5de'],
      [0.45, '#ffffff'],
      [1, '#a9b2c0'],
    ]);
    roundRect(c, bt[0] - w, tp[1] + w, w * 2, bt[1] - tp[1] - w, w * 0.3);
    c.fill();
    c.fillStyle = '#e63946';
    c.beginPath();
    c.moveTo(bt[0] - w, tp[1] + w * 1.1);
    c.quadraticCurveTo(bt[0], tp[1] - w * 1.2, bt[0] + w, tp[1] + w * 1.1);
    c.closePath();
    c.fill();
    c.fillStyle = '#ff8c1a';
    c.fillRect(bt[0] - w, bt[1] - w * 0.9, w * 2, w * 0.45);
  }
}

// Magnet: rote Wellen
function drawCartMagnet(c, { st, p }) {
  const q = p(0, 0.75, 0);
  c.strokeStyle = 'rgba(214,40,40,.3)';
  c.lineWidth = 2;
  for (let k = 0; k < 2; k++) {
    const f = mod(st.t * 2 + k * 0.5, 1);
    c.globalAlpha = 1 - f;
    c.beginPath();
    c.arc(q[0], q[1], q[2] * (0.6 + f * 0.9), 0, 7);
    c.stroke();
  }
  c.globalAlpha = 1;
}

export function drawCart(c, st) {
  const dead = !!st.dead;
  const dt = dead ? Math.min(1, st.deadT / 0.8) : 0;
  const X = st.x;
  const Y = st.y;
  const G = st.gnd || 0;
  const lift = st.feder > 0 && !dead ? 0.13 : 0;
  const bob = (st.phase === 'play' ? Math.sin(st.t * 18) * 0.012 : 0) + lift;
  const p = (dx, dy, dz) => project(X + dx, Y + dy + bob, dz);
  drawCartShadow(c, X, Y, G);
  c.save();
  tiltCart(c, st, dead, dt, X, Y);
  const s0 = p(0, 0, 0)[2];
  const lw = v => Math.max(1, v * s0);
  const char = st.char || band.char;
  const colors = cartColors();
  // Ecken des Korbs: vorne (weit weg) und hinten (nah), je oben links, oben rechts, unten rechts, unten links
  const front = [p(-0.44, 1.02, 0.5), p(0.44, 1.02, 0.5), p(0.36, 0.44, 0.42), p(-0.36, 0.44, 0.42)];
  const back = [p(-0.44, 1.02, -0.5), p(0.44, 1.02, -0.5), p(0.36, 0.44, -0.42), p(-0.36, 0.44, -0.42)];
  // alles, was die Teile des Wägelis zum Zeichnen brauchen; p: Punkt relativ zum Wägeli, lw: Strichbreite
  const cart = { st, p, lw, s0, X, Y, dt, bob, front, back, colors, char };
  if (lift) drawSprings(c, cart);
  drawChassis(c, cart);
  drawBasket(c, cart);
  if (!dead) drawPassenger(c, cart);
  drawBackWall(c, cart);
  // Hinterräder
  drawWheel(c, p(-0.36, 0.08, -0.42), 0.08);
  drawWheel(c, p(0.36, 0.08, -0.42), 0.08);
  drawArms(c, cart);
  drawHandle(c, cart);
  drawHands(c, cart);
  c.restore();
  if (dead) drawThrownFigure(c, cart);
  if (st.rakete > 0 && !dead) drawRockets(c, cart);
  // Schutzschild und Magnet
  if (st.shield > 0 && !dead && (st.shield > 1.2 || Math.sin(st.t * 22) > 0)) {
    const q = p(0, 0.75, 0);
    shieldRing(c, q[0], q[1], q[2] * 0.78, st.t);
  }
  if (st.magnet > 0 && !dead) drawCartMagnet(c, cart);
}
