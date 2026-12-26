// Bandgumper: zeichnen
import { REDUCED_MOTION } from '../kern/dom.js';
import { mod, clamp } from '../kern/helfer.js';
import { band } from '../kern/zustand.js';
import { ctx, U, W, H, dpr } from '../kern/leinwand.js';
import { shakeCanvas, drawBanner, drawConfetti, drawPops } from '../kern/effekte.js';
import { circle, ellipse, glow, roundRect, drawText, shieldRing } from '../zeichnen/formen.js';
import { drawItem, drawDivider } from '../zeichnen/artikel.js';
import { drawPickup } from '../zeichnen/muenzen.js';
import { drawTimer, powerCol, TIMER_R } from '../zeichnen/powerups.js';
import { drawChar } from '../zeichnen/figuren.js';
import {
  comboTime,
  boostTime,
  shieldHits,
  comboMin,
  BELT_W,
  PITCH,
  PLAYER_R,
  BELT_PAD,
  BELT_LEN,
  beltAt,
  beltSpeed,
  freeRanges,
  BELT_KINDS,
} from './baender.js';
import { theme, themeWeights, setTheme } from './welten.js';

// Zwischenbild für die eingefrorene (blaue) Figur
const iceCanvas = document.createElement('canvas');
const iceCtx = iceCanvas.getContext('2d');

function drawFlame(R, lv) {
  const t = band.t;
  const k = Math.min(lv, 6);
  const base = -R * 0.62;
  const tongue = (x0, w, h, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x0 - w, base);
    ctx.quadraticCurveTo(x0 - w * 1.05, base - h * 0.55, x0, base - h);
    ctx.quadraticCurveTo(x0 + w * 1.05, base - h * 0.55, x0 + w, base);
    ctx.arc(x0, base, w, 0, Math.PI);
    ctx.fill();
  };
  [-1, 0, 1].forEach(j => {
    const f = 1 + 0.18 * Math.sin(t * 17 + j * 2.3) + 0.08 * Math.sin(t * 29 + j);
    const h = R * (1 + 0.12 * k) * (j ? 0.7 : 1) * f;
    const x = j * R * 0.45 + Math.sin(t * 9 + j) * R * 0.04;
    tongue(x, R * (j ? 0.26 : 0.34), h, 'rgba(255,110,20,.55)');
    tongue(x, R * (j ? 0.14 : 0.2), h * 0.62, 'rgba(255,214,70,.75)');
  });
}

function drawFigure(type, dead, frozen, R) {
  if (!frozen) {
    ctx.save();
    ctx.scale(R, R);
    drawChar(ctx, type, dead);
    ctx.restore();
    return;
  }
  const s = Math.ceil(R * 3.8 * dpr);
  if (iceCanvas.width !== s) {
    iceCanvas.width = iceCanvas.height = s;
  }
  iceCtx.setTransform(1, 0, 0, 1, 0, 0);
  iceCtx.globalCompositeOperation = 'source-over';
  iceCtx.clearRect(0, 0, s, s);
  iceCtx.translate(s / 2, s / 2 + R * 0.3 * dpr);
  iceCtx.scale(R * dpr, R * dpr);
  drawChar(iceCtx, type, dead);
  iceCtx.setTransform(1, 0, 0, 1, 0, 0);
  iceCtx.globalCompositeOperation = 'source-atop';
  iceCtx.fillStyle = 'rgba(90,175,255,.68)';
  iceCtx.fillRect(0, 0, s, s);
  iceCtx.fillStyle = 'rgba(255,255,255,.55)';
  iceCtx.beginPath();
  iceCtx.ellipse(s * 0.38, s * 0.3, s * 0.09, s * 0.04, -0.6, 0, 7);
  iceCtx.fill();
  iceCtx.globalCompositeOperation = 'source-over';
  ctx.drawImage(iceCanvas, -s / 2 / dpr, -s / 2 / dpr - R * 0.3, s / dpr, s / dpr);
  ctx.strokeStyle = 'rgba(255,255,255,.9)';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 3; k++) {
    const a = band.t * 1.5 + k * 2.1;
    const x = Math.cos(a) * R * 1.15;
    const y = Math.sin(a) * R * 1.15;
    const q = R * 0.18;
    ctx.beginPath();
    for (let j = 0; j < 3; j++) {
      const b = (j * Math.PI) / 3;
      ctx.moveTo(x - Math.cos(b) * q, y - Math.sin(b) * q);
      ctx.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q);
    }
    ctx.stroke();
  }
}

export const beltY = i => H * 0.72 - (i * PITCH - band.cam) * U;

// Theke rund ums Band, im Weihnachts-Thema mit Lichterkette
function drawCounter(b, y, kd) {
  ctx.fillStyle = theme.ct;
  ctx.fillRect(-20, y - U * 0.66, W + 40, U * 1.32);
  ctx.fillStyle = kd ? kd.c : theme.ed;
  ctx.fillRect(-20, y + U * 0.56, W + 40, U * 0.1);
  if (b.kind === 'stop') {
    for (let x = 0; x < W; x += U * 0.4) {
      ctx.fillStyle = Math.round(x / (U * 0.4)) % 2 ? '#1d1d1d' : '#ffd23f';
      ctx.fillRect(x, y - U * 0.66, U * 0.4, U * 0.1);
    }
  } else if (kd) {
    ctx.fillStyle = kd.c;
    ctx.fillRect(-20, y - U * 0.66, W + 40, U * 0.1);
  }
  if (themeWeights[2] > 0.02) {
    const cols = ['#e63946', '#2ecc71', '#ffd23f', '#3a86ff'];
    for (let x = U * 0.3, k = 0; x < W; x += U * 0.6, k++) {
      ctx.globalAlpha = themeWeights[2] * (0.6 + 0.4 * Math.sin(band.t * 4 + k));
      ctx.fillStyle = cols[k % 4];
      circle(ctx, x, y - U * 0.61, U * 0.06);
    }
    ctx.globalAlpha = 1;
  }
}

// Gummiband mit laufenden Rillen, Pfeilen (Turbo) und Neonkanten (Nacht)
function drawBeltSurface(b, y) {
  ctx.fillStyle = theme.bl;
  ctx.fillRect(-20, y - U * 0.5, W + 40, U);
  ctx.strokeStyle = 'rgba(255,255,255,.07)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const st = U * 0.45;
  const o = mod(b.off * U, st);
  for (let x = o - st; x < W + st; x += st) {
    ctx.moveTo(x, y - U * 0.48);
    ctx.lineTo(x, y + U * 0.48);
  }
  ctx.stroke();
  if (b.kind === 'turbo') {
    ctx.strokeStyle = 'rgba(230,57,70,.35)';
    ctx.lineWidth = 3;
    const d = Math.sign(b.sp);
    const q = U * 0.9;
    const o2 = mod(b.off * U, q);
    ctx.beginPath();
    for (let x = o2 - q; x < W + q; x += q) {
      ctx.moveTo(x - d * U * 0.12, y - U * 0.2);
      ctx.lineTo(x + d * U * 0.08, y);
      ctx.lineTo(x - d * U * 0.12, y + U * 0.2);
    }
    ctx.stroke();
  }
  if (themeWeights[3] > 0.02) {
    ctx.strokeStyle = `rgba(0,216,240,${themeWeights[3] * 0.8})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y - U * 0.5);
    ctx.lineTo(W, y - U * 0.5);
    ctx.moveTo(0, y + U * 0.5);
    ctx.lineTo(W, y + U * 0.5);
    ctx.stroke();
    ctx.strokeStyle = `rgba(0,216,240,${themeWeights[3] * 0.2})`;
    ctx.lineWidth = 7;
    ctx.stroke();
  }
}

// Rollen an den Enden, rot sobald die Figur gleich herunterfällt
function drawBeltEnds(i, y, v) {
  const g1 = ctx.createLinearGradient(0, 0, U * 0.3, 0);
  g1.addColorStop(0, '#5a606b');
  g1.addColorStop(1, 'rgba(90,96,107,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, y - U * 0.5, U * 0.3, U);
  const g2 = ctx.createLinearGradient(W - U * 0.3, 0, W, 0);
  g2.addColorStop(0, 'rgba(90,96,107,0)');
  g2.addColorStop(1, '#5a606b');
  ctx.fillStyle = g2;
  ctx.fillRect(W - U * 0.3, y - U * 0.5, U * 0.3, U);
  if (i === band.p.i && band.phase === 'play' && band.p.jt < 0 && v) {
    const edge = v > 0 ? W : 0;
    const dist = Math.abs(edge - band.p.x * U) / U;
    if (dist < 1.8) {
      ctx.fillStyle = `rgba(230,57,70,${(1 - dist / 1.8) * 0.55 * (0.6 + 0.4 * Math.sin(band.t * 14))})`;
      ctx.fillRect(v > 0 ? W - U * 0.35 : 0, y - U * 0.5, U * 0.35, U);
    }
  }
}

// Bandnummer, Rekordlinie und Name besonderer Bänder
function drawBeltSigns(i, y, kd) {
  if (i % 10 === 0 && i !== band.recBand) {
    drawText(String(i), U * 0.12, y - U * 0.84, U * 0.32, theme.ed, null, 'left');
  }
  if (i === band.recBand && band.recBand >= 5) {
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(0, y - U * 0.6, W, U * 0.07);
    drawText(
      band.score >= band.recBand ? '★ Rekord geknackt' : '★ Rekord ' + band.recBand,
      U * 0.12,
      y - U * 0.84,
      U * 0.3,
      '#b37800',
      'rgba(255,255,255,.9)',
      'left',
    );
  }
  if (kd) drawText(kd.n, W - U * 0.12, y - U * 0.84, U * 0.28, kd.c, 'rgba(255,255,255,.85)', 'right');
}

// Lupe: freie Stellen leuchten grün, ein Lichtstreifen wandert darüber
function drawFreeSpots(b, y) {
  const fade = Math.min(1, band.lupe);
  const h = U * 0.88;
  ctx.save();
  for (const [a, c] of freeRanges(b)) {
    const x = a * U + 2;
    const w = (c - a) * U - 4;
    if (w < 6) continue;
    ctx.globalAlpha = fade * (0.8 + 0.2 * Math.sin(band.t * 6));
    ctx.fillStyle = 'rgba(46,224,124,.34)';
    roundRect(ctx, x, y - h / 2, w, h, U * 0.12);
    ctx.fill();
    ctx.strokeStyle = '#2fe07c';
    ctx.lineWidth = 3;
    ctx.stroke();
    const scan = x + mod(band.t * 0.9, 1) * w;
    ctx.fillStyle = `rgba(255,255,255,${0.55 * Math.sin(mod(band.t * 0.9, 1) * Math.PI)})`;
    ctx.fillRect(Math.max(x, scan - U * 0.05), y - h / 2 + 2, Math.min(U * 0.1, x + w - scan), h - 4);
  }
  ctx.restore();
}

// Artikel
function drawBeltItems(b, y) {
  for (const it of b.items) {
    const l = mod(it.p + b.off, BELT_LEN) - BELT_PAD;
    if (l > BELT_W || l + it.w < 0) continue;
    ctx.save();
    ctx.translate(l * U, y);
    ctx.scale(U, U);
    if (it.div) drawDivider(ctx, it.w);
    else {
      it.k.forEach((k, j) => {
        ctx.save();
        ctx.translate(0.36 + j * 0.72, 0);
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        ellipse(ctx, 0.03, 0.27, 0.26, 0.07);
        ctx.fill();
        ctx.scale(1.15, 1.15);
        drawItem(ctx, k);
        ctx.restore();
      });
    }
    ctx.restore();
  }
}

// Münzen und Power-ups
function drawBeltPickups(b, y) {
  for (const pk of b.pk) {
    const cx = mod(pk.p + b.off, BELT_LEN) - BELT_PAD;
    if (cx < -0.5 || cx > BELT_W + 0.5) continue;
    ctx.save();
    ctx.translate(cx * U, y);
    ctx.scale(U, U);
    drawPickup(ctx, pk.t, band.t * 3 + pk.p);
    ctx.restore();
  }
}

function drawBelt(b, i, y) {
  const v = beltSpeed(b);
  const kd = BELT_KINDS[b.kind]; // besonderes Band (Farbe, Name)
  drawCounter(b, y, kd);
  drawBeltSurface(b, y);
  drawBeltEnds(i, y, v);
  drawBeltSigns(i, y, kd);
  if (band.lupe > 0 && (i === band.p.i + 1 || i === band.p.i + 2) && band.phase === 'play') drawFreeSpots(b, y);
  drawBeltItems(b, y);
  if (b.pk) drawBeltPickups(b, y);
}

// Lage der Figur: Bildhöhe, Höhe des Schattens, Grösse, Drehung und Deckkraft (Sprung und Sturz)
function playerPose() {
  const p = band.p;
  const pose = { py: beltY(p.i), shy: beltY(p.i), sc: 1, rot: 0, alpha: 1 };
  if (p.jt >= 0) {
    const t = Math.min(1, p.jt);
    pose.shy = pose.py + (beltY(p.i + 1) - pose.py) * t;
    pose.sc = 1 + 0.45 * Math.sin(Math.PI * t);
    pose.py = pose.shy - Math.sin(Math.PI * t) * U * 0.35;
  }
  if (band.dead) {
    const t = Math.min(1, band.deadT);
    if (band.dead === 'fall') {
      pose.sc = 1 - 0.7 * t;
      pose.alpha = 1 - t * 0.8;
    } else {
      pose.rot = t * 6;
      pose.py += -Math.sin(Math.PI * t) * U * 0.5;
    }
  }
  return pose;
}

// Boden
function drawFloor() {
  const tile = U;
  const oy = mod(band.cam * U, tile * 2);
  for (let y = -tile * 2; y < H + tile * 2; y += tile) {
    for (let x = -tile; x < W + tile; x += tile) {
      const k = mod(Math.round(x / tile) + Math.round(y / tile), 2);
      ctx.fillStyle = k ? theme.fb : theme.fa;
      ctx.fillRect(x, y + oy, tile + 1, tile + 1);
    }
  }
}

// Effekte
function drawEffects() {
  for (const f of band.fx) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1.3);
    if (f.kind === 'fly') {
      ctx.save();
      ctx.translate(f.x * U, beltY(f.y));
      ctx.rotate(f.r);
      ctx.scale(U, U);
      if (f.div) drawDivider(ctx, 0.9);
      else drawItem(ctx, f.k);
      ctx.restore();
    } else if (f.kind === 'coinfly') {
      const k = Math.min(1, f.age / 0.25);
      if (k < 1) {
        ctx.save();
        ctx.translate((f.x + (band.p.x - f.x) * k) * U, beltY(f.y) + (beltY(band.p.i) - beltY(f.y)) * k);
        ctx.scale(U, U);
        drawPickup(ctx, 'coin', band.t * 12);
        ctx.restore();
      }
    } else if (f.kind === 'hype') {
      const pop = f.age < 0.15 ? 0.6 + (f.age / 0.15) * 0.4 : 1;
      const yy = beltY(f.y) - U * 0.8 - f.age * U * 0.5;
      ctx.save();
      ctx.translate(clamp(f.x * U, U * 1.4, W - U * 1.4), yy);
      ctx.scale(pop, pop);
      drawText(f.txt, 0, 0, U * 0.36, '#14213d', '#fff');
      ctx.restore();
    } else {
      ctx.lineWidth = 5;
      drawText(f.txt, f.x * U, beltY(f.y) - U * 0.8 - f.age * U, U * 0.45, f.col, '#fff');
    }
    ctx.globalAlpha = 1;
  }
}

// Weihnachtsschnee und Nachtstimmung
function drawAtmosphere() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (themeWeights[2] > 0.02 && !REDUCED_MOTION) {
    ctx.fillStyle = `rgba(255,255,255,${themeWeights[2] * 0.9})`;
    for (let k = 0; k < 45; k++) {
      const x = mod(k * 97.3 + Math.sin(band.t * 0.8 + k) * 20, W);
      const y = mod(k * 53.1 + band.t * (30 + (k % 5) * 8), H);
      circle(ctx, x, y, 1.5 + (k % 3));
    }
  }
  if (themeWeights[3] > 0.02) {
    const g = ctx.createRadialGradient(W / 2, H * 0.6, H * 0.25, W / 2, H * 0.6, H * 0.85);
    g.addColorStop(0, 'rgba(5,8,25,0)');
    g.addColorStop(1, `rgba(5,8,25,${themeWeights[3] * 0.45})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (band.slow > 0) {
    ctx.fillStyle = `rgba(123,79,208,${0.08 * Math.min(1, band.slow)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// aktive Power-ups oben links
function drawActivePowerups() {
  let hx = 10 + TIMER_R;
  for (const [t, v, max, soon] of [
    ['lupe', band.lupe, boostTime('lupe'), 1.5],
    ['uhr', band.slow, boostTime('uhr'), 1.5],
    ['magnet', band.magnet, boostTime('magnet'), 1.5],
    ['schild', band.shield, shieldHits(), 0],
  ]) {
    if (v <= 0) continue;
    drawTimer(ctx, hx, 10 + TIMER_R, t, v / max, v < soon, band.t);
    hx += TIMER_R * 2 + 7;
  }
}

// Eisring: so viele Freeze hat die Figur noch
function drawFreezeRing(px, py, sc) {
  ctx.strokeStyle = `rgba(143,216,255,${0.55 + 0.25 * Math.sin(band.t * 5)})`;
  ctx.lineWidth = 3 + band.freeze;
  ctx.beginPath();
  ctx.arc(px, py, PLAYER_R * U * 1.45 * sc, 0, 7);
  ctx.stroke();
}

// Magnet: Ringe ziehen sich um die Figur zusammen
function drawMagnetWaves(px, py) {
  const col = powerCol('magnet');
  const fade = Math.min(1, band.magnet);
  glow(ctx, px, py, PLAYER_R * U * 3.4, col, 0.4 * fade);
  for (let k = 0; k < 3; k++) {
    const f = mod(band.t * 1.1 + k / 3, 1);
    ctx.globalAlpha = Math.sin(f * Math.PI) * 0.8 * fade;
    for (const [stroke, w, d] of [
      [col, 4, 0],
      ['#ffffff', 1.5, 2],
    ]) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(px, py, PLAYER_R * U * (4.2 - 2.9 * f) - d, 0, 7);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// Zeitlupe: grosses Zifferblatt, dessen Zeiger langsam um die Figur läuft
function drawSlowClock(px, py) {
  const r = PLAYER_R * U * 2.3;
  const fade = Math.min(1, band.slow);
  const col = powerCol('uhr');
  ctx.save();
  ctx.translate(px, py);
  glow(ctx, 0, 0, r * 1.35, col, 0.45 * fade);
  ctx.globalAlpha = fade;
  ctx.lineCap = 'round';
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    const r0 = r * (k % 3 ? 0.92 : 0.84);
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.stroke();
  const at = band.t * 0.9;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, r, at - 1.1, at);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  circle(ctx, Math.cos(at) * r, Math.sin(at) * r, 5);
  ctx.restore();
}

// Combo-Anzeige mit ablaufendem Balken
function drawCombo(px, py, sc) {
  const by = py + PLAYER_R * U * sc * 1.75;
  const bw = U * 1.1;
  drawText('Combo', px, by, U * 0.34, '#f06a0a', '#fff');
  ctx.fillStyle = 'rgba(20,33,61,.25)';
  ctx.fillRect(px - bw / 2, by + U * 0.22, bw, 5);
  ctx.fillStyle = '#ff8c1a';
  ctx.fillRect(px - bw / 2, by + U * 0.22, bw * Math.max(0, band.comboT / comboTime()), 5);
}

// Figur mit Schatten, Ringen, Flamme und Combo
function drawPlayer() {
  const { py, shy, sc, rot, alpha } = playerPose();
  const px = band.p.x * U;
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ellipse(ctx, px, shy + U * 0.3, PLAYER_R * U * 0.9 * sc, PLAYER_R * U * 0.3 * sc);
  ctx.fill();
  if (band.freeze > 0 && band.phase !== 'over') drawFreezeRing(px, py, sc);
  if (band.shield && band.phase === 'play') {
    shieldRing(ctx, px, py, PLAYER_R * U * sc * 1.7, band.t);
  }
  if (band.magnet > 0 && band.phase === 'play') drawMagnetWaves(px, py);
  if (band.slow > 0 && band.phase === 'play') drawSlowClock(px, py);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(px, py);
  ctx.rotate(rot);
  const alive = !band.dead;
  const red = alive && band.combo >= comboMin() ? band.combo - comboMin() + 1 : 0;
  if (red) drawFlame(PLAYER_R * U * sc, red);
  drawFigure(band.char, !alive, band.freeze > 0 && alive, PLAYER_R * U * sc);
  ctx.restore();
  if (red) drawCombo(px, py, sc);
}

export function drawBand() {
  shakeCanvas();
  setTheme(band.themeF);
  drawFloor();
  const i0 = Math.max(band.belts[0].i, Math.floor((band.cam * U - H * 0.3) / (PITCH * U)) - 1);
  const i1 = Math.ceil((band.cam * U + H) / (PITCH * U)) + 1;
  for (let i = i0; i <= i1; i++) {
    const b = beltAt(i);
    const y = beltY(i);
    if (y < -U * 2 || y > H + U * 2 || b.floor) continue;
    drawBelt(b, i, y);
  }
  drawEffects();
  band.extras?.();
  drawPlayer();
  if (band.phase === 'play' && band.p.i === 0 && band.p.jt < 0) {
    drawText(
      'Tippen zum Springen',
      W / 2,
      beltY(0) + U * 1.25 + Math.sin(band.t * 4) * 3,
      U * 0.4,
      'rgba(20,33,61,.75)',
    );
  }
  drawAtmosphere();
  drawPops();
  drawActivePowerups();
  // Banner und Konfetti
  if (!band.race) drawBanner(H * 0.28); // im BeddlBattle zeichnet es das Rennen
  drawConfetti();
}
