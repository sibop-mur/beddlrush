// Wägelirase: ganzes Bild zusammensetzen
import { REDUCED_MOTION } from '../kern/dom.js';
import { mod, clamp } from '../kern/helfer.js';
import { run } from '../kern/zustand.js';
import { ctx, U, W, H, dpr, quality } from '../kern/leinwand.js';
import { shakeCanvas, drawBanner, drawConfetti, drawPops } from '../kern/effekte.js';
import { circle, roundRect, drawText, drawSignText } from '../zeichnen/formen.js';
import { drawTimer, TIMER_R } from '../zeichnen/powerups.js';
import { LANE_W, VIEW_FAR, AISLE_HALF, powerupTime } from './regeln.js';
import { STAGES, segmentAt, stageAt } from './welten.js';
import { camera, setCamera, project, zoomBelow } from './kamera.js';
import { drawNameSign } from './namensschilder.js';
import { drawSurroundings, drawGate, drawRecordLine, drawAisleSign, drawPennants } from './umgebung.js';
import { EVENTS, eventLeft } from './ueberraschung.js';
import { drawObstacle, drawCloud } from './hindernisse.js';
import { drawCoin, drawPowerup } from './sammeln.js';
import { drawCart } from './wagen.js';
import { drawFlying, drawWaves, drawWind } from './wirkung.js';
import { drawDetective } from './detektiv.js';

// ganze Szene zeichnen (auch für das Vorschaubild)
export function renderRun(c, w, h, st, cartY, horY, zoom, camMax, dz = 0) {
  setCamera(w, h, cartY, horY, st.camX, zoom, camMax, dz);
  camera.camY += st.camUp || 0;
  drawSurroundings(c, st);
  // [Sortier-z, Art, Objekt, z relativ, vor dem Wägeli zeichnen?] Was hinter dem Wägeli noch weitergeht (z. B. das Dach, auf dem es fährt), kommt zuerst
  const list = [];
  for (const o of st.obs) {
    if (!o.gone) {
      const zr = o.z - st.dist;
      if (zr < VIEW_FAR && zr + o.len > camera.n + 0.35) list.push([zr + o.len / 2, 0, o, zr, zr + o.len > 0.15]);
    }
  }
  for (const k of st.cns) {
    if (!k.got) {
      const zr = k.z - st.dist;
      if (zr < VIEW_FAR && zr > camera.n + 0.5) list.push([zr, 1, k, zr, zr > 0.15]);
    }
  }
  for (const k of st.pks) {
    if (!k.got) {
      const zr = k.z - st.dist;
      if (zr < VIEW_FAR && zr > camera.n + 0.5) list.push([zr, 2, k, zr, zr > 0.15]);
    }
  }
  for (let z = Math.ceil(st.dist / 45) * 45 + 20 - st.dist - 45; z < VIEW_FAR; z += 45) {
    const zw = z + st.dist;
    const g = segmentAt(st, zw);
    if (z <= camera.n + 0.6 || (g && ((zw - g.s < 30 && g.i > 0) || g.e - zw < 30))) continue;
    const al = STAGES[stageAt(st, zw)].aisles;
    list.push([z, 3, al[mod(Math.round((zw - 20) / 45), al.length)], z, z > 0.15]);
  }
  if (st.segs) {
    segmentAt(st, st.dist + VIEW_FAR);
    for (const g of st.segs) {
      const z = g.s - st.dist;
      if (g.i > 0 && z > camera.n + 0.6 && z < VIEW_FAR) list.push([z, 4, g.k, z, z > 0.15]);
    }
  }
  for (const k of st.clouds || []) {
    if (!k.hit) {
      const zr = k.z - st.dist;
      if (zr < VIEW_FAR && zr > camera.n + 0.3) list.push([zr, 6, k, zr, zr > 0.15]);
    }
  }
  if (st.recD >= 50 && !st.recHit) {
    const z = st.recD - st.dist;
    if (z > camera.n + 0.4 && z < VIEW_FAR) list.push([z, 5, st.recD, z, z > 0.15]);
  }
  if (st.ev?.k === 'rabatt') {
    for (let zw = st.ev.s, nr = 0; zw < st.ev.e; zw += 9, nr++) {
      const z = zw - st.dist;
      if (z > camera.n + 0.6 && z < VIEW_FAR) list.push([z, 8, nr, z, z > 0.15]);
    }
  }
  for (const s of st.signs) {
    const z = s.b - st.dist;
    if (z > 0.6 && z < VIEW_FAR) list.push([z, 7, s, z, true]);
  }
  for (const x of st.extras || []) {
    const z = x.z - st.dist;
    if (z > camera.n + 0.6 && z < VIEW_FAR) list.push([z, 9, x, z, x.flat || z > 0.15]); // flat: liegt am Boden
  }
  list.sort((a, b) => b[0] - a[0]);
  const one = e => {
    if (e[1] === 0) drawObstacle(c, e[2], e[3]);
    else if (e[1] === 1) drawCoin(c, e[2], e[3], st.t, st);
    else if (e[1] === 2) drawPowerup(c, e[2], e[3], st.t);
    else if (e[1] === 3) drawAisleSign(c, e[2], e[3]);
    else if (e[1] === 4) drawGate(c, e[2], e[3]);
    else if (e[1] === 5) drawRecordLine(c, e[2], e[3]);
    else if (e[1] === 7) drawNameSign(c, e[2], e[3]);
    else if (e[1] === 8) drawPennants(c, e[2], e[3]);
    else if (e[1] === 9) e[2].draw(c, e[3]);
    else drawCloud(c, e[2], e[3], st.t);
  };
  for (const e of list) if (e[4]) one(e);
  drawWaves(c, st);
  drawCart(c, st);
  for (const e of list) if (!e[4]) one(e);
  drawFlying(c, st);
  drawDetective(c, st);
}

// Effekte der Welten: Kälte, Atemwölkchen, Schnee, Dunkelheit mit Scheinwerfer
const SNOWFLAKES = Array.from({ length: 70 }, () => ({
  x: Math.random(),
  y: Math.random(),
  s: Math.random(),
  v: 0.04 + Math.random() * 0.07,
}));

let darkCanvas = null;

// Lichtkegel nach vorne; k: Breite, al: wie stark er aufhellt
function lightCone(d, X, Y, k, al) {
  const pts = [
    project(X - 1.3 * k, Y, 0.35),
    project(X - 2.6 * k, 0, 26),
    project(X - 2.6 * k, 3.4 * k, 26),
    project(X + 2.6 * k, 3.4 * k, 26),
    project(X + 2.6 * k, 0, 26),
    project(X + 1.3 * k, Y, 0.35),
  ];
  if (pts.some(q => !q)) return;
  const g = d.createLinearGradient(0, pts[0][1], 0, pts[2][1]);
  g.addColorStop(0, `rgba(0,0,0,${al})`);
  g.addColorStop(0.8, `rgba(0,0,0,${al * 0.7})`);
  g.addColorStop(1, `rgba(0,0,0,${al * 0.3})`);
  d.fillStyle = g;
  d.beginPath();
  pts.forEach((q, i) => (i ? d.lineTo(q[0], q[1]) : d.moveTo(q[0], q[1])));
  d.closePath();
  d.fill();
}

// Dunkelheit auf einem eigenen Bild, aus dem die Lichtkegel herausgeschnitten werden
function paintDarkness() {
  const w = Math.round(W * dpr);
  const h = Math.round(H * dpr);
  if (!darkCanvas) darkCanvas = document.createElement('canvas');
  if (darkCanvas.width !== w || darkCanvas.height !== h) {
    darkCanvas.width = w;
    darkCanvas.height = h;
  }
  const d = darkCanvas.getContext('2d');
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, w, h);
  d.fillStyle = 'rgba(8,12,32,.93)';
  d.fillRect(0, 0, w, h);
  d.setTransform(dpr, 0, 0, dpr, 0, 0);
  d.globalCompositeOperation = 'destination-out';
  const X = run.x;
  const Y = run.y;
  lightCone(d, X, Y, 1.25, 0.45);
  lightCone(d, X, Y, 1, 0.95);
  const q = project(X, Y + 0.55, 0);
  if (q) {
    const r = q[2] * 1.9;
    const g = d.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
    g.addColorStop(0, 'rgba(0,0,0,.95)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g;
    d.fillRect(q[0] - r, q[1] - r, 2 * r, 2 * r);
  }
}

function drawGlow(x, y, z, col, f) {
  const p = project(x, y, z);
  if (!p) return;
  const r = p[2] * f;
  const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
  g.addColorStop(0, col.replace('A', (0.55 * run.dark).toFixed(2)));
  g.addColorStop(1, col.replace('A', '0'));
  ctx.fillStyle = g;
  ctx.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r);
}

// grüne Notausgang-Schilder
function drawExitSigns() {
  for (let zw = Math.ceil((run.dist + 2) / 35) * 35; zw < run.dist + 55; zw += 35) {
    if (stageAt(run, zw) !== 'nacht') continue;
    const side = (zw / 35) % 2 ? 1 : -1;
    const p = project(side * (AISLE_HALF - 0.3), 3.95, zw - run.dist);
    if (!p) continue;
    const w2 = p[2] * 0.6;
    const h2 = p[2] * 0.26;
    ctx.globalAlpha = run.dark;
    ctx.shadowColor = '#4ade80';
    ctx.shadowBlur = quality > 0 ? 14 : 0;
    ctx.fillStyle = '#16a34a';
    roundRect(ctx, p[0] - w2 / 2, p[1] - h2 / 2, w2, h2, h2 * 0.15);
    ctx.fill();
    ctx.shadowBlur = 0;
    drawSignText(ctx, 'EXIT', p[0], p[1], h2 * 0.46, w2 * 0.84, '#fff');
    ctx.globalAlpha = 1;
  }
}

// Night Shopping: alles dunkel bis auf den Scheinwerfer
function drawNight() {
  paintDarkness();
  ctx.globalAlpha = run.dark;
  ctx.drawImage(darkCanvas, 0, 0, W, H);
  ctx.globalAlpha = 1;
  // Rappen und Power-ups leuchten im Dunkeln
  ctx.globalCompositeOperation = 'lighter';
  for (const k of run.cns) {
    const zr = k.z - run.dist;
    if (!k.got && zr > -0.5 && zr < 40) drawGlow((k.l - 1) * LANE_W, k.y, zr, 'rgba(255,205,60,A)', 0.42);
  }
  for (const k of run.pks) {
    const zr = k.z - run.dist;
    if (!k.got && zr > -0.5 && zr < 45) drawGlow((k.l - 1) * LANE_W, k.y || 0.7, zr, 'rgba(255,255,255,A)', 0.6);
  }
  ctx.globalCompositeOperation = 'source-over';
  drawExitSigns();
}

// Kühlecke: blauer Schimmer und Atemwölkchen
function drawCold() {
  ctx.fillStyle = `rgba(140,190,255,${0.12 * run.cold})`;
  ctx.fillRect(0, 0, W, H);
  if (run.phase !== 'over') {
    for (const b of run.br) {
      const q = project(run.x, run.y + 1.08 + b.a * 0.25, -0.15 - b.a * 0.7);
      if (!q) continue;
      ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - b.a / 1.2) * run.cold})`;
      circle(ctx, q[0], q[1], q[2] * (0.04 + b.a * 0.12));
    }
  }
}

function drawSnow() {
  ctx.fillStyle = '#fff';
  for (const f of quality > 1 ? SNOWFLAKES : SNOWFLAKES.slice(0, 25)) {
    ctx.globalAlpha = 0.8 * run.snow;
    circle(ctx, (f.x + Math.sin(run.t * 0.7 + f.y * 10) * 0.03) * W, ((f.y + run.t * f.v) % 1) * H, 1.2 + f.s * 1.8);
  }
  ctx.globalAlpha = 1;
}

function drawStageFx() {
  if (run.cold > 0.02) drawCold();
  if (run.snow > 0.02) drawSnow();
  if (run.dark > 0.02) drawNight();
}

// so viele Meter fährt die Kamera nach dem Start näher ans Wägeli
const CAM_ZOOM_IN = 0.8;

// Oben rechts: welche Überraschung gerade läuft und wie lange noch
const EVENT_COLOR = { schluss: '#ffd23f', rabatt: '#ff6b6b', putz: '#5bc8ff' };
function drawEventTimer() {
  const left = eventLeft(run);
  if (!left || run.phase === 'over') return;
  const w = 132;
  const x = W - 10 - w;
  ctx.fillStyle = 'rgba(20,33,61,.82)';
  roundRect(ctx, x, 10, w, 36, 12);
  ctx.fill();
  drawText(EVENTS[run.ev.k].n.replace('!', ''), x + w / 2, 23, 15, '#fff');
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  roundRect(ctx, x + 12, 35, w - 24, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = EVENT_COLOR[run.ev.k];
  roundRect(ctx, x + 12, 35, Math.max(5, (w - 24) * left), 5, 2.5);
  ctx.fill();
}

// Zu zweit steht oben noch eine Tafel, im BeddlBattle dazu die Rennleiste. Wer das Handy quer hält, soll die Strecke
// darunter trotzdem bis zum Horizont sehen
const zoomNow = () => (run.race ? Math.min(1.25, zoomBelow(run.ally ? 16 : 98, W, H * 0.83)) : 1.25);

export function drawRun() {
  shakeCanvas();
  renderRun(ctx, W, H, run, H * 0.83, H * 0.36, zoomNow(), undefined, run.cam * CAM_ZOOM_IN);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawStageFx();
  if (run.rakete > 0 && run.phase === 'play' && !REDUCED_MOTION) drawWind(ctx, W, H, run.t, run.rakete);
  if (run.sneeze > 0) {
    ctx.fillStyle = `rgba(255,160,205,${0.3 * Math.min(1, run.sneeze)})`;
    ctx.fillRect(0, 0, W, H);
  }
  for (const f of run.fx) {
    ctx.globalAlpha = clamp(1 - f.age, 0, 1);
    ctx.lineWidth = 5;
    drawText(f.txt, W / 2, H * 0.48 - Math.max(0, f.age) * 40 + (f.dy || 0) * U, U * 0.45, f.col, '#fff');
    ctx.globalAlpha = 1;
  }
  drawPops();
  // aktive Power-ups mit Restzeit
  let hx = 10 + TIMER_R;
  const hy = (run.race ? 66 : 10) + TIMER_R; // zu zweit steht oben noch der Punktestand
  for (const t of ['rakete', 'feder', 'x2', 'magnet', 'schild', 'pflaster']) {
    const v = run[t === 'schild' ? 'shield' : t];
    if (!(v > 0)) continue;
    drawTimer(ctx, hx, hy, t, v / powerupTime(t), t !== 'pflaster' && v < 2, run.t);
    hx += TIMER_R * 2 + 7;
  }
  if (!run.race) drawEventTimer();
  if (run.phase === 'play' && run.t < 4 && !run.race) {
    ctx.globalAlpha = Math.min(1, (4 - run.t) / 0.6);
    ctx.fillStyle = 'rgba(20,33,61,.72)';
    roundRect(ctx, 20, H * 0.55 - 21, W - 40, 42, 21);
    ctx.fill();
    drawText('← → ausweichen · ↑ springen · ↓ ducken', W / 2, H * 0.55, Math.min(16, (W - 60) / 21), '#fff');
    ctx.globalAlpha = 1;
  }
  if (!run.race) drawBanner(H * 0.22); // im BeddlBattle steht oben noch der Punktestand, dort zeichnet es das Rennen
  drawConfetti();
}
